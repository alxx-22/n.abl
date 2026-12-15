// The CRM demo on the demo service, through a real browser, with a stand-in
// for Gemini. The team issues a code from the console with the prospect's
// website and gets the email to send; the prospect opens the one-click link,
// says who they are, reads their website again in the set-up and builds the
// CRM; a colleague opens the same code, sees them here, joins, and sees their
// change arrive; the Copilot answers through the server; a reset on one page
// reaches the other; closing the demo needs the code again. Fails on any page
// error, a blocked style or script included.
//
//   npm run e2e:crm          (builds both apps first)
//
// Writes screenshots to eval-results/crm-ui/.

import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import { loadConfig } from '../src/config.ts';
import { startServer } from '../src/server/main.ts';
import { chromiumPath } from '../src/scout/render.ts';
import { serveDir } from '../../crm/src/build/serve.ts';

const OUT = 'eval-results/crm-ui';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// Gemini, stood in for: the Copilot looks at the riskiest deals with its tool, then answers.
const real = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes('generativelanguage.googleapis.com')) return real(input, init);
  const body = JSON.parse(String(init?.body ?? '{}'));
  const answered = body.contents?.some((c: { parts: { functionResponse?: unknown }[] }) => c.parts.some((p) => p.functionResponse));
  const wantsTools = Boolean(body.tools?.[0]?.functionDeclarations?.some((f: { name: string }) => f.name === 'list_deals'));
  const json = body.generationConfig?.responseMimeType === 'application/json';
  const parts = json ? [{ text: '{}' }]
    : wantsTools && !answered ? [{ functionCall: { name: 'list_deals', args: { health: 'risk' } } }]
      : [{ text: answered ? 'I looked at the deals at risk: the riskiest has gone quiet, so a call this week is the next step.' : 'A short answer from the stand-in.' }];
  return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
}) as typeof fetch;

const site = await serveDir(join(import.meta.dirname, '..', '..', 'crm', 'fixtures', 'site'));
const dir = mkdtempSync(join(tmpdir(), 'va-crm-ui-'));
const base = loadConfig();
const app = await startServer(
  { ...base, port: 0, pgliteDir: dir, databaseUrl: undefined, consolePassword: 'team', sessionSecret: 'crm-ui', twilio: undefined, keys: { ...base.keys, text: 'stand-in-key' }, textModel: ['stand-in-model'] },
  { web: 'dist', sweep: false, scoutTest: { allowPrivate: true, paceMs: 0, render: true } },
);
const origin = `http://localhost:${app.port}`;

const exe = chromiumPath();
if (!exe) throw new Error('No Chromium found: install it (sudo apt-get install chromium) or set CHROME_PATH.');
const browser = await chromium.launch({ executablePath: exe });
const errors: string[] = [];
let step = 0;
const shot = async (page: Page, name: string) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  return page.screenshot({ path: join(OUT, `${String(++step).padStart(2, '0')}-${name}.png`) });
};
const check = (ok: boolean, what: string) => {
  if (!ok) throw new Error(`not so: ${what}`);
  console.log(`  ✓ ${what}`);
};
/** A browser of its own: another person on the prospect's team. Errors from Google Fonts (not reachable here) are not the page's. */
const person = async (): Promise<{ ctx: BrowserContext; page: Page }> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    // A failed request is reported below, with its address.
    if (/fonts\.(googleapis|gstatic)\.com|ERR_TUNNEL|ERR_NAME_NOT_RESOLVED|^Failed to load resource/.test(t + (m.location().url ?? ''))) return;
    errors.push(`console: ${t}`);
  });
  if (process.env.DEBUG_CRM) page.on('requestfinished', async (r) => {
    if (!r.url().includes('/crm/changes')) return;
    const res = await r.response();
    const raw = r.method() === 'GET' ? await res?.text() : r.postData();
    let body = raw?.slice(0, 160);
    try {
      const j = JSON.parse(raw ?? '{}');
      body = `by ${j.by ?? '-'}: ${(j.changes ?? []).map((c: { k: string; v: { stage?: string } }) => `${c.k}${c.v?.stage ? `→${c.v.stage}` : ''}`).join(', ')}`;
    } catch { /* as it came */ }
    console.log(`    [${new Date().toISOString().slice(17, 23)}] ${r.method()} ${r.url().replace(origin, '').slice(0, 90)} ${res?.status()} ${body}`);
  });
  // 401 is the door doing its job; 409 a page told to load the team's data afresh.
  page.on('response', (r) => {
    if (r.status() >= 400 && ![401, 409].includes(r.status()) && !/fonts\.(googleapis|gstatic)/.test(r.url())) errors.push(`${r.status()} ${r.request().method()} ${r.url().replace(origin, '')}`);
  });
  return { ctx, page };
};
const until = async (fn: () => Promise<unknown>, what: string, ms = 20_000) => {
  const end = Date.now() + ms;
  for (;;) {
    if (await fn().catch(() => false)) return;
    if (Date.now() > end) throw new Error(`timed out: ${what}`);
    await new Promise((r) => setTimeout(r, 200));
  }
};

let failed = false;
try {
  // ── The team issues a CRM code, with the prospect's website ─────────────
  const team = await person();
  let page = team.page;
  await page.goto(`${origin}/`);
  await page.fill('#password', 'team');
  await page.click('.signin button[type=submit]');
  await page.waitForSelector('#k-name');
  await page.click('.key-kind label:has-text("AI CRM") input');
  await page.fill('#k-name', 'Sam Carter');
  await page.fill('#k-company', 'Quillfield IT');
  await page.fill('#k-email', 'sam@quillfield-it.example');
  await page.fill('#k-site', site.url);
  await page.click('.key-form button[type=submit]');
  await page.waitForSelector('.issued code');
  const code = (await page.textContent('.issued code'))!.trim();
  check(/^DEMO-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), `a code is issued (${code.slice(0, 9)}…)`);
  const mail = (await page.getAttribute('.issued a:has-text("Open the email in my mail")', 'href')) ?? '';
  const text = decodeURIComponent(mail);
  check(mail.startsWith('mailto:sam@quillfield-it.example?'), 'the email is addressed to the prospect, as a draft in our own mail');
  check(text.includes(`/demo/crm/#key=${code}`) && text.includes('/demo/reception#key=') && text.includes(`Your code: ${code}`), 'it carries both one-click links and the code');
  check(await page.locator('.issued:has-text("Reading their website now")').count() === 1, 'the website is being read before they open it');
  await shot(page, 'console-code-issued');
  // The CRM is built from the website while the email is on its way.
  await until(async () => (await app.demo.db.query<{ site: string | null }>("select profile->>'site' as site from public.voice_crm_workspaces"))[0]?.site, 'the CRM built from the website');

  // ── The prospect opens the one-click link ───────────────────────────────
  const sam = await person();
  page = sam.page;
  await page.goto(`${origin}/demo/crm/#key=${code}`);
  await page.waitForSelector('.who');
  check(!(await page.evaluate(() => location.hash)).includes('key='), 'the code is wiped from the address bar');
  check(await page.locator('.who-item:has-text("Sam Carter")').count() === 1, 'the person the code is for is on the team list');
  await shot(page, 'who-are-you');
  await page.click('.who-item:has-text("Sam Carter")');
  await page.waitForSelector('.wizard');
  check(await page.locator('.wiz-main h1:has-text("Welcome to your CRM, Sam")').count() === 1, 'the set-up opens on what was found, in their name');
  check(await page.locator('.wiz-steps .wiz-step:has-text("Your website")').count() === 1, 'the set-up has the website step');
  await shot(page, 'setup-found');
  // Reading the website again, from the set-up.
  await page.click('.wiz-steps .wiz-step:has-text("Your website")');
  await page.waitForSelector('#site-url');
  await page.fill('#site-url', site.url);
  await page.click('.wiz-main button:has-text("Read it")');
  await page.waitForSelector('button:has-text("That is us: build from it")', { timeout: 30_000 });
  check(await page.locator('.wiz-main b:has-text("Quillfield IT")').count() >= 1, 'the read shows the business it found');
  await shot(page, 'setup-website-read');
  await page.click('button:has-text("That is us: build from it")');
  await page.waitForSelector('.wiz-main h1:has-text("Welcome to your CRM")');
  check(await page.locator('.who').count() === 0, 'rebuilding from the website keeps who you are');
  for (let i = 0; i < 6; i++) {
    if (await page.locator('button:has-text("Build my CRM")').count()) break;
    await page.click('.wiz-foot button:has-text("Next")');
  }
  await shot(page, 'setup-build');
  await page.click('button:has-text("Build my CRM")');
  await page.waitForSelector('.app .team-line');
  await until(async () => (await page.textContent('.team-line'))?.includes('Saved'), 'the team line says saved');
  await shot(page, 'home-sam');

  // ── A colleague opens the same code ─────────────────────────────────────
  const jo = await person();
  const page2 = jo.page;
  await page2.goto(`${origin}/demo/crm/#key=${code}`);
  await page2.waitForSelector('.who');
  await until(async () => (await page2.locator('.who-item:has-text("Sam Carter") .badge:has-text("Here now")').count()) === 1, 'Sam shows as here now');
  await page2.fill('#who-new', 'Jordan');
  await page2.click('.who button[type=submit]');
  await page2.waitForSelector('.app .team-line');
  check(await page2.locator('.wizard').count() === 0, 'the set-up Sam finished is the team’s: Jordan goes straight in');
  await until(async () => (await page2.getAttribute('.team-line', 'title'))?.includes('Sam Carter'), 'Jordan sees Sam here');
  await until(async () => (await page.getAttribute('.team-line', 'title'))?.includes('Jordan'), 'Sam sees Jordan here');
  await shot(page2, 'home-jordan');

  // Sam moves a deal on the board; Jordan's board follows.
  const board = async (p: Page) => {
    await p.click('.side a[href="#/deals"]');
    await p.waitForSelector('.page-inner');
    if (await p.locator('.view-tab:has-text("Board")').count()) await p.click('.view-tab:has-text("Board")');
    await p.waitForSelector('.lane');
  };
  await board(page);
  await board(page2);
  const lane = (p: Page, i: number) => p.locator('.lane').nth(i);
  const hrefs = (p: Page, i: number) => lane(p, i).locator('a.bcard').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
  const before = new Set(await hrefs(page, 1));
  const card = lane(page, 0).locator('.bcard').first();
  const dragged = await card.getAttribute('href');
  // Dropped near the top of the next lane: a drop point below the fold would scroll the page under the pressed mouse.
  await card.dragTo(lane(page, 1), { targetPosition: { x: 60, y: 40 } });
  let href = '';
  await until(async () => (href = (await hrefs(page, 1)).find((h) => !before.has(h)) ?? ''), 'a deal moved on Sam’s board');
  check(href === dragged, 'the deal Sam dragged is the one that moved');
  const name = ((await page.locator(`a.bcard[href="${href}"] h5`).textContent()) ?? '').trim();
  const moved = (p: Page) => lane(p, 1).locator(`a.bcard[href="${href}"]`).count();
  await until(async () => (await page.textContent('.team-line'))?.includes('Saved'), 'Sam’s move is saved');
  await until(async () => (await moved(page2)) === 1, `Jordan sees ${name} move`, 15_000);
  check(true, `a deal Sam moved shows on Jordan’s board (${name})`);
  await shot(page2, 'board-jordan-sees-move');

  // ── The Copilot, through the server ─────────────────────────────────────
  await page2.click('.topbar button.btn-ai');
  await page2.fill('.copilot textarea[aria-label="Message"]', 'Which deals are at risk?');
  await page2.press('.copilot textarea[aria-label="Message"]', 'Enter');
  await page2.waitForSelector('.copilot .msg.ai:has-text("a call this week")', { timeout: 20_000 });
  check(true, 'the Copilot answers through the demo service, after using its tool');
  await shot(page2, 'copilot');
  await page2.keyboard.press('Escape');

  // ── Settings: whose changes, and a reset for everyone ───────────────────
  await page2.goto(`${origin}/demo/crm/#/settings/data`);
  await page2.waitForSelector('.page-inner');
  check(await page2.locator('.badge:has-text("Shared with your team")').count() === 1, 'Settings says the changes are shared with the team');
  await page2.click('button:has-text("Reset the data")');
  await page2.click('.modal button:has-text("Reset")');
  await until(async () => (await page.locator('.toast:has-text("Someone on your team replaced the demo data")').count()) === 1, 'Sam is told the data was replaced');
  await until(async () => (await page.locator('.lane').count()) === 0 || (await moved(page)) === 0, 'Sam’s move is gone after the reset');
  check(true, 'a reset on Jordan’s page reaches Sam’s');
  await shot(page, 'sam-after-reset');

  // ── Closing it needs the code again ─────────────────────────────────────
  await page.click('button[aria-label="Your account"]');
  await page.click('.menu-item:has-text("Close this demo")');
  await page.waitForSelector('#key');
  await page.reload();
  await page.waitForSelector('#key');
  check(true, 'after closing, the code is needed again');
  await page.fill('#key', 'DEMO-AAAA-BBBB-CCCC');
  await page.click('.door-form button[type=submit]');
  await page.waitForSelector('.door-error');
  check(true, 'a wrong code is refused with a reason');
  await shot(page, 'door-wrong-code');

  // ── A code for the receptionist only is sent there ──────────────────────
  page = team.page;
  await page.click('.key-kind label:has-text("AI CRM") input');
  await page.fill('#k-name', 'Robin Hale');
  await page.click('.key-form button[type=submit]');
  await until(async () => (await page.textContent('.issued code'))?.trim() !== code, 'a second code');
  const other = (await page.textContent('.issued code'))!.trim();
  const robin = await person();
  await robin.page.goto(`${origin}/demo/crm/#key=${other}`);
  await robin.page.waitForSelector('a:has-text("Open the receptionist demo")');
  check(true, 'a receptionist-only code opening the CRM is pointed to the receptionist');

  if (errors.length) throw new Error(errors.join('\n'));
  console.log(`CRM on the demo service: all steps passed. Screenshots in ${OUT}/`);
} catch (err) {
  failed = true;
  console.error(`CRM on the demo service: failed after screenshot ${step}: ${(err as Error).message}`);
  if (errors.length) console.error(errors.join('\n'));
} finally {
  await browser.close();
  await app.close();
  await site.close();
  globalThis.fetch = real;
  rmSync(dir, { recursive: true, force: true });
  process.exit(failed ? 1 : 0);
}
