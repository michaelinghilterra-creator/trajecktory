#requires -Version 5.1
<#
  launch-trajecktory.ps1 — start the dashboard from an installed bundle.

  Installed at <InstallDir>\launch-trajecktory.ps1, with <InstallDir>\node and
  <InstallDir>\trajecktory as siblings. The Start Menu / desktop shortcut points
  here (run via: powershell -ExecutionPolicy Bypass -WindowStyle Hidden -File ...).

  Built + smoke-tested; the launch flow is pending clean-VM verification.
#>
$ErrorActionPreference = 'Stop'

$InstallDir = $PSScriptRoot

# Log everything to the install dir so a failed launch leaves a diagnostic the
# user can share (the shortcut runs this hidden, so console errors are otherwise
# invisible). Best-effort: never let logging itself break startup.
try { Start-Transcript -Path (Join-Path $InstallDir 'launch-log.txt') -Force | Out-Null } catch {}

$NodeDir    = Join-Path $InstallDir 'node'
$AppRoot    = Join-Path $InstallDir 'trajecktory'
$WebDir     = Join-Path $AppRoot 'dashboard-web'

# Pick a port: prefer 3333, but fall back to an OS-assigned free port if 3333 is
# already taken, so a double-click never collides with another local service.
function Get-FreePort([int]$Preferred) {
  $loopback = [System.Net.IPAddress]::Loopback
  # Prefer 3333, retrying briefly: on a self-update restart the previous server
  # was just killed and the port can linger for a moment, so a couple of retries
  # let the new server reclaim the SAME port the user's browser tab is on (so it
  # auto-reloads cleanly) instead of jumping to a random one.
  for ($i = 0; $i -lt 10; $i++) {
    try {
      $l = [System.Net.Sockets.TcpListener]::new($loopback, $Preferred)
      $l.Start(); $l.Stop(); return $Preferred
    } catch { Start-Sleep -Milliseconds 300 }
  }
  $l = [System.Net.Sockets.TcpListener]::new($loopback, 0)
  $l.Start(); $p = ([System.Net.IPEndPoint]$l.LocalEndpoint).Port; $l.Stop(); return $p
}
if ($env:TJK_FORCE_PORT) {
  # A self-update restart pins the port (TJK_FORCE_PORT) so the user's browser tab
  # — already on that port — reconnects after the relaunch. Wait briefly for the
  # previous server to release it before binding.
  $Port = [int]$env:TJK_FORCE_PORT
  for ($i = 0; $i -lt 20; $i++) {
    try { $t = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port); $t.Start(); $t.Stop(); break }
    catch { Start-Sleep -Milliseconds 300 }
  }
} else {
  $Port = Get-FreePort 3333
}
$Url       = "http://localhost:$Port"
$env:PORT  = "$Port"   # the server honors this (config.mjs: process.env.PORT || 3333)

# 1. Put the bundled Node + Claude Code on PATH for this process. The server
#    shells out to bare `node ...` and spawns `claude`, so both must resolve
#    from the bundle, never from the user's system.
$env:Path = "$NodeDir;$env:Path"

# 1b. Ensure git is on PATH for this process. The setup installs Git for Windows
#     and adds it to the PERSISTENT PATH, but on the very first launch (right
#     after install) that change hasn't propagated to this process tree yet — so
#     the server, and update-system.mjs's `git fetch` update check, can't find
#     git and the self-update check silently reports "offline". Resolve git's
#     known install locations explicitly when it isn't already visible.
if (-not (Get-Command git.exe -ErrorAction SilentlyContinue)) {
  $gitCmd = $null
  # Most reliable: Git for Windows records its install path in the registry, so we
  # find it even before its PATH entry has propagated to this process.
  foreach ($hive in 'HKCU:\SOFTWARE\GitForWindows', 'HKLM:\SOFTWARE\GitForWindows') {
    try {
      $ip = (Get-ItemProperty -Path $hive -Name InstallPath -ErrorAction Stop).InstallPath
      if ($ip -and (Test-Path (Join-Path $ip 'cmd\git.exe'))) { $gitCmd = (Join-Path $ip 'cmd'); break }
    } catch {}
  }
  if (-not $gitCmd) {
    foreach ($g in @((Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd'), (Join-Path $env:ProgramFiles 'Git\cmd'), (Join-Path ${env:ProgramFiles(x86)} 'Git\cmd'))) {
      if ($g -and (Test-Path (Join-Path $g 'git.exe'))) { $gitCmd = $g; break }
    }
  }
  if ($gitCmd) { $env:Path = "$gitCmd;$env:Path" }
}

# 2. Point Playwright at the bundled Chromium (offline, no global cache).
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $AppRoot 'ms-playwright'

# 3. No interactive `claude auth login` here. It would hang this launcher when run
#    hidden (the desktop shortcut), and the bundled CLI does not inherit the
#    Claude Desktop sign-in anyway. The dashboard and all data views start fine
#    without it; Evaluate / Scan need a one-time bundled sign-in, surfaced in the
#    dashboard when first used.

# 4. Build the front-end bundle, then start the server (single Express process).
Push-Location $WebDir
& (Join-Path $NodeDir 'node.exe') 'build.mjs'
if ($LASTEXITCODE -ne 0) { Write-Warning "UI build failed (exit $LASTEXITCODE); starting with the existing bundle." }
$server = Start-Process -FilePath (Join-Path $NodeDir 'node.exe') `
  -ArgumentList 'server\index.mjs' -PassThru -WindowStyle Hidden `
  -RedirectStandardOutput (Join-Path $InstallDir 'server-out.log') `
  -RedirectStandardError  (Join-Path $InstallDir 'server-err.log')
Pop-Location

# Record the port + PID so "Stop trajecktory" finds this exact server, whatever
# port it landed on.
Set-Content -Path (Join-Path $InstallDir '.tjk-port') -Value "$Port" -NoNewline
Set-Content -Path (Join-Path $InstallDir '.tjk-pid')  -Value "$($server.Id)" -NoNewline

# 5. Wait for the server to answer. The server opens the dashboard in the bundled
#    Chromium app window itself (openDashboardWindow in server/index.mjs), so it
#    lands in the same window whether started here or by Claude Code directly —
#    never Edge. We just confirm it came up.
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2 | Out-Null; break }
  catch { Start-Sleep -Milliseconds 500 }
}

# Flush the launch log now that startup is done (the server keeps writing its own
# server-out.log / server-err.log while it runs).
try { Stop-Transcript | Out-Null } catch {}

# 6. Keep this process tied to the server so "Stop trajecktory" (or ending this
#    process) takes the server down with it.
Wait-Process -Id $server.Id
