#!/usr/bin/env node

/**
 * check-liveness.mjs — Playwright job link liveness checker
 *
 * Tests whether job posting URLs are still active or have expired.
 * Uses the same detection logic as scan.md step 7.5.
 * Zero Claude API tokens — pure Playwright.
 *
 * Usage:
 *   node check-liveness.mjs <url1> [url2] ...
 *   node check-liveness.mjs --file urls.txt
 *   node check-liveness.mjs --isolated --file urls.txt
 *
 * Flags:
 *   --file <path>   read newline-delimited URLs from a file (# lines ignored)
 *   --isolated      use a fresh page per URL (avoids the "interrupted by
 *                   another navigation" artifact some SPAs trigger on a reused
 *                   page); slightly slower. Default reuses one page.
 *
 * Exit code: 0 if all active, 1 if any expired or uncertain
 */

import { launchSandboxedChromium } from './lib/sandboxed-chromium.mjs';
import { readFile } from 'fs/promises';
import { classifyLiveness, parseWorkdayUrl, checkWorkdayLiveness } from './liveness-core.mjs';
import { isSafeLivenessUrl } from './lib/safe-url.mjs';

// Navigate to a URL and classify it. Shared by both the reused-page and
// isolated (fresh-page) modes so the detection logic exists in one place.
async function probePage(page, url) {
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
  const status = response?.status() ?? 0;

  // Playwright routes each redirected request as a new request. Check the
  // response chain and final page URL too, before reading page content, as a
  // defense if browser routing behavior changes or a request bypasses routing.
  for (let request = response?.request(); request; request = request.redirectedFrom()) {
    if (!isSafeLivenessUrl(request.url())) return { result: 'expired', reason: 'refused: redirect to a non-public URL' };
  }

  // Give SPAs (Ashby, Lever, Workday) time to hydrate
  await page.waitForTimeout(2000);

  const finalUrl = page.url();
  if (!isSafeLivenessUrl(finalUrl)) return { result: 'expired', reason: 'refused: final URL is non-public' };
  const bodyText = await page.evaluate(() => document.body?.innerText ?? '');
  const applyControls = await page.evaluate(() => {
    const candidates = Array.from(
      document.querySelectorAll('a, button, input[type="submit"], input[type="button"], [role="button"]')
    );

    return candidates
      .filter((element) => {
        // No aria-hidden exclusion: a sign-in modal (LinkedIn) marks the whole
        // page aria-hidden, which hid a visible Apply button and discarded live
        // jobs. The size and style checks below already drop hidden elements.
        if (element.closest('nav, header, footer')) return false;

        const style = window.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        if (!element.getClientRects().length) return false;

        return Array.from(element.getClientRects()).some((rect) => rect.width > 0 && rect.height > 0);
      })
      .map((element) => {
        const label = [
          element.innerText,
          element.value,
          element.getAttribute('aria-label'),
          element.getAttribute('title'),
        ]
          .filter(Boolean)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

        return label;
      })
      .filter(Boolean);
  });

  return classifyLiveness({ status, finalUrl, bodyText, applyControls });
}

// Check one URL. In isolated mode, use a fresh page (closed afterwards);
// otherwise reuse the shared page. The SSRF guard (isSafeLivenessUrl) lives in
// lib/safe-url.mjs so the actual shipped function is unit tested; this file pulls
// in Playwright and cannot be imported by a test.
async function checkUrl(browser, sharedPage, url, isolated) {
  if (!isSafeLivenessUrl(url)) {
    return { result: 'expired', reason: 'refused: non-public / loopback / metadata URL' };
  }
  // Workday job pages 404 / time out on a raw Playwright load even when live, so
  // resolve them via the CXS JSON API first. Only a definitive verdict short-
  // circuits; an inconclusive API result (null) falls through to Playwright.
  if (parseWorkdayUrl(url)) {
    const verdict = await checkWorkdayLiveness(url);
    if (verdict) return verdict;
  }

  const page = isolated ? await browser.newPage() : sharedPage;
  let blockedRequest = '';
  try {
    await page.route('**/*', async route => {
      const request = route.request();
      const requestUrl = request.url();
      if (!isSafeLivenessUrl(requestUrl) && !/^(?:data|blob|about):/i.test(requestUrl)) {
        // A blocked tracker or image says nothing about the posting; only the page itself does.
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) blockedRequest = requestUrl;
        await route.abort('blockedbyclient');
      } else {
        await route.continue();
      }
    });
    return await probePage(page, url);
  } catch (err) {
    if (blockedRequest) return { result: 'expired', reason: 'refused: request to a non-public URL' };
    // A timeout or network error says nothing about the posting.
    return { result: 'uncertain', reason: `navigation error: ${err.message.split('\n')[0]}` };
  } finally {
    await page.unroute('**/*').catch(() => {}); // the page may already be gone
    if (isolated) await page.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const isolated = args.includes('--isolated') || args.includes('--fresh-page');
  const rest = args.filter((a) => a !== '--isolated' && a !== '--fresh-page');

  if (rest.length === 0) {
    console.error('Usage: node check-liveness.mjs <url1> [url2] ...');
    console.error('       node check-liveness.mjs --file urls.txt');
    console.error('       node check-liveness.mjs --isolated --file urls.txt');
    process.exit(1);
  }

  let urls;
  if (rest[0] === '--file') {
    const text = await readFile(rest[1], 'utf-8');
    urls = text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  } else {
    urls = rest;
  }

  console.log(`Checking ${urls.length} URL(s)${isolated ? ' (isolated)' : ''}...\n`);

  const browser = await launchSandboxedChromium();
  const sharedPage = isolated ? null : await browser.newPage();

  let active = 0, expired = 0, uncertain = 0;

  // Sequential — project rule: never Playwright in parallel
  for (const url of urls) {
    const { result, reason } = await checkUrl(browser, sharedPage, url, isolated);
    const icon = { active: '✅', expired: '❌', uncertain: '⚠️' }[result];
    console.log(`${icon} ${result.padEnd(10)} ${url}`);
    if (result !== 'active') console.log(`           ${reason}`);
    if (result === 'active') active++;
    else if (result === 'expired') expired++;
    else uncertain++;
  }

  await browser.close();

  console.log(`\nResults: ${active} active  ${expired} expired  ${uncertain} uncertain`);
  if (expired > 0 || uncertain > 0) process.exit(1);
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
