// A walk through the built demo in headless Chromium, as a prospect would:
// the door, the key, every page, dragging a deal, logging a call, approving a
// draft, undo, a branding change, the phone layout and dark mode. Saves a
// screenshot of each step to eval-results/ and fails on any page error.
//
//   npm run build && npm run e2e

import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from 'playwright-core';
import { compileConfig } from '../src/shared/compile.ts';
import { formatKey, generateKey, normaliseKey, prefixOf, workspaceId } from '../src/shared/keys.ts';
import { hashSeed } from '../src/shared/random.ts';
import type { WorkspaceFile } from '../src/shared/types.ts';
import { serveDir } from '../src/build/serve.ts';
import { chromiumPath } from '../src/scout/render.ts';
import { toProfile } from '../src/scout/profile.ts';
import { scan } from '../src/scout/scan.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'eval-results/walkthrough');
const SITE = join(ROOT, 'eval-results/walkthrough-site');

const problems: string[] = [];
let step = 0;

async function shot(page: Page, name: string) {
  step++;
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(OUT, `${String(step).padStart(2, '0')}-${name}.png`), fullPage: false });
  console.log(`  ✓ ${name}`);
}

function check(ok: unknown, what: string) {
  if (!ok) problems.push(what);
  console.log(`  ${ok ? '✓' : '✗'} ${what}`);
}

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  // A workspace for this run, from the fictional site, under a fresh key.
  const fixture = await serveDir(join(ROOT, 'fixtures/site'));
  const profile = toProfile(await scan(fixture.url, { allowPrivate: true, paceMs: 0, noModel: true }));
  await fixture.close();
  const n = normaliseKey(generateKey())!;
  const id = await workspaceId(n);
  const ws: WorkspaceFile = {
    v: 1, id, kind: 'private', for: { name: 'Alex Morgan', company: profile.name }, issued: new Date().toISOString(),
    expires: new Date(Date.now() + 14 * 86400000).toISOString(), key_prefix: `DEMO-${prefixOf(n)}`, profile, config: compileConfig(profile, 'Alex Morgan'), seed: hashSeed(id),
  };
  await rm(SITE, { recursive: true, force: true });
  await cp(join(ROOT, 'web/dist'), SITE, { recursive: true });
  await mkdir(join(SITE, 'w'), { recursive: true });
  await writeFile(join(SITE, 'w', `${id}.json`), JSON.stringify(ws));
  const server = await serveDir(SITE);

  const exe = chromiumPath();
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
    // Fonts are blocked here on purpose, Chromium always asks for a favicon and the wrong key's lookup 404s by design.
    page.on('console', (m) => m.type() === 'error' && !/fonts\.(googleapis|gstatic)|favicon|\/w\/[0-9a-f]+\.json/.test(m.location().url) && problems.push(`console: ${m.text()} ${m.location().url}`));
    // Google Fonts are not reachable from the test container; the page must cope.
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

    await page.goto(server.url);
    await shot(page, 'door');
    await page.fill('#key', 'DEMO-AAAA-BBBB-CCCC');
    await page.click('button[type=submit]');
    await page.waitForSelector('.door-error:not(:empty)');
    check(/does not open/.test(await page.textContent('.door-error') ?? ''), 'a wrong key is refused plainly');
    await page.fill('#key', formatKey(n).toLowerCase().replace(/-/g, ' '));
    await page.click('button[type=submit]');
    await page.waitForSelector('.app');
    check(true, 'the right key opens the demo, typed loosely');
    await shot(page, 'today');
    check((await page.textContent('.side') ?? '').includes('Alex Morgan'), 'the sidebar says who the demo is for');
    const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
    check(accent.toLowerCase() !== '#0e7490', `the accent comes from the website (${accent})`);

    for (const p of ['pipeline', 'deals', 'contacts', 'companies', 'tasks', 'approvals', 'reports', 'business', 'setup']) {
      await page.click(`.nav a[href="#${p}"]`);
      await page.waitForTimeout(150);
      await shot(page, p);
    }

    // Drag a deal to the next stage.
    await page.click('.nav a[href="#pipeline"]');
    const firstCol = page.locator('.column').first();
    const card = firstCol.locator('.deal-card').first();
    const dealName = (await card.locator('.name').textContent()) ?? '';
    const before = await page.locator('.column').nth(1).locator('.deal-card').count();
    await card.dragTo(page.locator('.column').nth(1));
    await page.waitForTimeout(200);
    check((await page.locator('.column').nth(1).locator('.deal-card').count()) === before + 1, `dragging ${dealName} moves it a stage`);
    await shot(page, 'after-drag');
    await page.click('.toast button');
    await page.waitForTimeout(200);
    check((await page.locator('.column').nth(1).locator('.deal-card').count()) === before, 'undo puts it back');

    // A deal's drawer: log a call from rough notes.
    await page.locator('.deal-card').first().click();
    await page.waitForSelector('.drawer');
    await shot(page, 'deal-drawer');
    await page.click('.drawer button:has-text("Log a call")');
    await page.click('.drawer button:has-text("Try an example")');
    await page.click('.drawer button:has-text("Next")');
    await page.waitForSelector('.drawer button:has-text("Save")');
    await shot(page, 'log-call-plan');
    await page.click('.drawer button:has-text("Save")');
    await page.waitForTimeout(150);
    const firstItem = (await page.locator('.drawer .tl-item').first().textContent()) ?? '';
    check(firstItem.includes('split over two quarters'), `the call is on the timeline (${firstItem.slice(0, 60)})`);
    await page.click('.drawer button:has-text("Draft follow-up")');
    await page.waitForTimeout(150);
    check(await page.locator('.drawer .approval, .drawer .mail').count() > 0, 'a drafted follow-up waits for approval on the deal');
    await page.keyboard.press('Escape');

    // Approvals: approve an email and see it logged, not sent.
    await page.click('.nav a[href="#approvals"]');
    const pending = await page.locator('.approval').count();
    check(pending > 0, `the agents have ${pending} proposals waiting`);
    const email = page.locator('.approval:has(textarea)').first();
    await email.locator('textarea').fill('Hi,\n\nA short note from the walkthrough.\n\nBest,\nAlex');
    await email.locator('button:has-text("Approve email")').click();
    await page.waitForTimeout(150);
    check((await page.textContent('.toasts'))?.includes('nothing is sent'), 'approving says nothing is sent');
    check((await page.locator('.approval').count()) === pending - 1, 'the approved one leaves the queue');
    await shot(page, 'approved');

    // Settings: bold branding and a new accent change the look at once.
    await page.click('.nav a[href="#setup"]');
    await page.click('.seg button:has-text("Bold")');
    await page.waitForTimeout(150);
    const side = await page.evaluate(() => getComputedStyle(document.querySelector('.side')!).backgroundColor);
    await shot(page, 'setup-bold');
    check(side !== 'rgb(255, 255, 255)', `bold branding colours the sidebar (${side})`);
    await page.click('.tabs button:has-text("Pipeline")');
    await shot(page, 'setup-pipeline');
    await page.click('.tabs button:has-text("Products")');
    await shot(page, 'setup-products');
    await page.click('.tabs button:has-text("Agents")');
    await shot(page, 'setup-agents');

    // Copilot without AI: answers from the rules.
    await page.click('.top button:has-text("Ask")');
    await page.click('.copilot .chip >> nth=1');
    await page.waitForTimeout(200);
    check(((await page.locator('.msg-assistant').last().textContent()) ?? '').length > 20, 'the Copilot answers without AI');
    await shot(page, 'copilot-offline');
    await page.keyboard.press('Escape');

    // It persists: reload and the approval is still approved.
    await page.reload();
    await page.waitForSelector('.app');
    await page.click('.nav a[href="#approvals"]');
    check((await page.locator('.approval').count()) === pending - 1, 'changes survive a reload');

    // Dark mode follows the viewer.
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.click('.nav a[href="#setup"]');
    await page.click('.seg button:has-text("Balanced")');
    await page.click('.nav a[href="#"]');
    await page.click('.nav a[href="#pipeline"]');
    await shot(page, 'pipeline-dark');
    const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check(/rgb\((\d+), (\d+), (\d+)\)/.exec(ground)!.slice(1).every((x) => Number(x) < 60), `dark mode has a dark ground (${ground})`);
    await page.click('.nav a[href="#"]');
    await shot(page, 'today-dark');

    // AI on, with a stand-in for claude.ai's host: it calls the Copilot's real tools the way Claude would.
    const aiCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await aiCtx.addInitScript(() => {
      const sample = async (input: unknown, opts: any = {}) => {
        const tools = Object.fromEntries((opts.tools ?? []).map((t: any) => [t.name, t]));
        const risky = await tools.list_deals.execute({ health: 'risk' }, {});
        const deal = await tools.get_deal.execute({ id: risky[0].id }, {});
        await tools.update_deal.execute({ id: deal.id, next_step: 'Call to agree scope' }, {});
        await tools.draft_email.execute({ contact_id: deal.contact.id, deal_id: deal.id, subject: 'Scope', body: 'Hi, a short note.' }, {});
        const text = `Updated ${deal.name} and drafted an email to ${deal.contact.name}. It waits in Approvals.`;
        opts.onText?.({ text: text.slice(0, 20), delta: text.slice(0, 20) });
        opts.onText?.({ text, delta: text.slice(20) });
        return { text, truncated: false };
      };
      (sample as any).json = async () => ({ summary: 'Agreed scope.', next_step: 'Send revised pricing', next_date: null, stage: null, tasks: [{ title: 'Send revised pricing', due: '2099-01-01' }] });
      (window as any).claude = { use: async (name: string) => (name === 'sample' ? sample : null) };
    });
    const ai = await aiCtx.newPage();
    ai.on('pageerror', (e) => problems.push(`AI page error: ${e.message}`));
    await ai.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await ai.goto(server.url);
    await ai.fill('#key', formatKey(n));
    await ai.click('button[type=submit]');
    await ai.waitForSelector('.app');
    const before2 = await ai.locator('.nav a[href="#approvals"] .count').textContent();
    await ai.click('.top button:has-text("Ask")');
    await ai.fill('.copilot-form input', 'Tidy my riskiest deal and draft them a note');
    await ai.click('.copilot-form button[type=submit]');
    await ai.waitForSelector('.msg-assistant:has-text("waits in Approvals")');
    const said = (await ai.locator('.msg-assistant').last().textContent()) ?? '';
    check(!/(Updated.*){2}/.test(said), 'streamed text is shown once, not repeated');
    await shot(ai, 'copilot-ai');
    await ai.keyboard.press('Escape');
    await ai.click('.nav a[href="#approvals"]');
    // Setting the next step can also clear the hygiene agent's own proposal, so look for the draft itself.
    check(await ai.locator('.approval:has-text("Drafted by the Copilot") input[value="Scope"]').count() === 1, `the Copilot's email waits in Approvals (${before2} waiting before)`);
    await ai.click('.toast button:has-text("Undo")').catch(() => {});
    await ai.close();

    // Phone.
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: 'light', isMobile: true, hasTouch: true });
    const mob = await phone.newPage();
    mob.on('pageerror', (e) => problems.push(`phone page error: ${e.message}`));
    await mob.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await mob.goto(server.url);
    await mob.fill('#key', formatKey(n));
    await mob.click('button[type=submit]');
    await mob.waitForSelector('.app');
    await shot(mob, 'phone-today');
    const overflow = await mob.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(overflow <= 1, `no sideways scroll on a phone (${overflow}px)`);
    await mob.click('.menu-btn button');
    await shot(mob, 'phone-menu');
    await mob.click('.nav a[href="#deals"]');
    await shot(mob, 'phone-deals');
    await mob.locator('tbody tr').first().click();
    await shot(mob, 'phone-deal');
  } catch (err) {
    problems.push(`stopped: ${(err as Error).message.split('\n').slice(0, 3).join(' ')}`);
  } finally {
    await browser.close();
    await server.close();
  }
  console.log(problems.length ? `\n${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}` : '\nAll good.');
  console.log(`Screenshots in ${OUT}`);
  process.exit(problems.length ? 1 : 0);
}

void main();
