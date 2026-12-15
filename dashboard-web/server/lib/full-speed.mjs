import { spawn } from 'node:child_process';

const POWER_SCRIPT = pid => [
  "$src = 'using System; using System.Runtime.InteropServices; public static class Native { [StructLayout(LayoutKind.Sequential)] public struct PROCESS_POWER_THROTTLING_STATE { public uint Version; public uint ControlMask; public uint StateMask; } [DllImport(\"kernel32.dll\", SetLastError=true)] public static extern IntPtr OpenProcess(uint access, bool inherit, uint pid); [DllImport(\"kernel32.dll\", SetLastError=true)] public static extern bool SetProcessInformation(IntPtr handle, int infoClass, ref PROCESS_POWER_THROTTLING_STATE state, int size); [DllImport(\"kernel32.dll\")] public static extern bool CloseHandle(IntPtr handle); }'",
  'try {',
  'Add-Type -TypeDefinition $src -ErrorAction Stop',
  `$handle = [Native]::OpenProcess(0x1200, $false, ${pid})`,
  "if ($handle -eq [IntPtr]::Zero) { Write-Output 'FAIL'; exit }",
  '$state = New-Object Native+PROCESS_POWER_THROTTLING_STATE',
  '$state.Version = 1; $state.ControlMask = 1; $state.StateMask = 0',
  '$ok = [Native]::SetProcessInformation($handle, 4, [ref]$state, [Runtime.InteropServices.Marshal]::SizeOf($state))',
  '[void][Native]::CloseHandle($handle)',
  "if ($ok) { Write-Output 'OK' } else { Write-Output 'FAIL' }",
  "} catch { Write-Output 'FAIL' }",
].join('; ');

export function requestFullSpeed({
  pid = process.pid,
  platform = process.platform,
  spawnImpl = spawn,
  log = console.log,
} = {}) {
  if (platform !== 'win32') return;
  const numericPid = Number(pid);
  if (!Number.isSafeInteger(numericPid) || numericPid <= 0) {
    try { log('Full speed: could not be set'); } catch { /* logging is best effort */ }
    return;
  }

  let child;
  let timer;
  let settled = false;
  let output = '';
  const finish = enabled => {
    if (settled) return;
    settled = true;
    if (timer) clearTimeout(timer);
    try { log(enabled ? 'Full speed: on' : 'Full speed: could not be set'); } catch { /* logging is best effort */ }
  };

  try {
    child = spawnImpl('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      POWER_SCRIPT(numericPid),
    ], {
      detached: false, // Windows PowerShell exits at once, with no output, when it has no console to attach to.
      windowsHide: true,
      shell: false,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    child.unref?.();
    child.stdout?.unref?.();
    child.stdout?.setEncoding?.('utf8');
    child.stdout?.on?.('data', chunk => {
      output += String(chunk);
      if (/\bOK\b/.test(output)) finish(true);
      else if (/\bFAIL\b/.test(output)) finish(false);
    });
    child.on?.('error', () => finish(false));
    child.on?.('close', () => finish(/\bOK\b/.test(output)));
    timer = setTimeout(() => {
      try { child.kill?.(); } catch { /* the process may already be gone */ }
      finish(false);
    }, 20000);
    timer.unref?.();
  } catch {
    finish(false);
  }
}
