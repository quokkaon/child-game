import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// 환경에 미리 설치된 Playwright를 사용합니다 (전역 설치 경로).
const { chromium } = require('playwright');
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../../tools/dev-server.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
export const SHOTS = path.resolve(here, '../../test-results');
fs.mkdirSync(SHOTS, { recursive: true });
const mocks = fs.readFileSync(path.join(here, 'mocks.js'), 'utf8');

export async function setup() {
  const server = await startServer(0);
  const port = server.address().port;
  const browser = await chromium.launch();
  return { server, browser, base: `http://127.0.0.1:${port}/` };
}
// opts: { viewport, parent: {...parentSettings}, props: {...blockProps}, noSTT, init }
export async function open(env, opts = {}) {
  const context = await env.browser.newContext({ viewport: opts.viewport || { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: true, locale: 'ko-KR' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const pre = `window.__noSTT = ${!!opts.noSTT}; ${opts.init || ''}`;
  await page.addInitScript(pre + '\n' + mocks);
  if (opts.parent) {
    await page.addInitScript((ps) => { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('bm:harness-block-1:kx.parentSettings.v1', JSON.stringify(ps)); sessionStorage.setItem('__seeded', '1'); } }, opts.parent);
  }
  const q = opts.props ? `?props=${encodeURIComponent(JSON.stringify(opts.props))}` : '';
  await page.goto(env.base + q);
  await page.waitForFunction(() => window.__harnessReady || window.__harnessError);
  const herr = await page.evaluate(() => window.__harnessError);
  if (herr) throw new Error(herr);
  return { page, context, errors };
}
export async function wake(page) {
  await page.locator('.kx-wake-char').click({ force: true });
  await page.waitForSelector('.kx-app[data-screen="home"]');
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function waitSpoken(page, re, timeout = 15000) {
  await page.waitForFunction((src) => window.__spoken.some((t) => new RegExp(src).test(t)), re.source, { timeout });
}
export async function say(page, text) {
  await page.evaluate((t) => window.__sttQueue.push(t), text);
  await page.locator('.kx-hud-mic').click({ force: true });
}
export const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
// 애니메이션 중인 요소도 아이처럼 바로 누릅니다.
export const tap = (page, sel) => page.locator(sel).first().click({ force: true });
