// A walk through the built demo in headless Chromium, as a prospect would:
// the door, the key, the setup wizard, every page, dragging a deal, filing a
// call, approving a draft, a test form entry, a workflow and a report from
// plain words, settings, dark mode, the AI path and the phone layout. Saves a
// screenshot of each step to eval-results/ and fails on any page error.
// Each part runs on its own, so one failure does not hide the rest.
//
//   npm run build && npm run e2e

import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright-core';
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
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, `${String(step).padStart(2, '0')}-${name}.png`), fullPage: false });
  console.log(`  · ${name}`);
}

function check(ok: unknown, what: string) {
  if (!ok) problems.push(what);
  console.log(`  ${ok ? '✓' : '✗'} ${what}`);
}

async function part(name: string, fn: () => Promise<void>) {
  console.log(`\n${name}`);
  try {
    await fn();
  } catch (err) {
    problems.push(`${name} stopped: ${(err as Error).message.split('\n').slice(0, 2).join(' ')}`);
    console.log(`  ✗ stopped: ${(err as Error).message.split('\n')[0]}`);
  }
}

const num = async (page: Page, selector: string) => Number(((await page.locator(selector).first().textContent()) ?? '').replace(/[^\d]/g, '') || 0);
const nav = (page: Page, to: string) => page.click(`.side a[href="#/${to}"]`);

async function open(browser: Browser, url: string, key: string, opts: { phone?: boolean; dark?: boolean; init?: () => void } = {}) {
  const ctx = await browser.newContext(opts.phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: 'light', isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: opts.dark ? 'dark' : 'light' });
  if (opts.init) await ctx.addInitScript(opts.init);
  const page = await ctx.newPage();
  const where = opts.phone ? 'phone ' : opts.init ? 'AI ' : '';
  page.on('pageerror', (e) => problems.push(`${where}page error: ${e.message}`));
  // Fonts are blocked here on purpose, Chromium always asks for a favicon and the wrong key's lookup 404s by design.
  page.on('console', (m) => m.type() === 'error' && !/fonts\.(googleapis|gstatic)|favicon|\/w\/[0-9a-f]+\.json/.test(m.location().url) && problems.push(`${where}console: ${m.text()} ${m.location().url}`));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto(url);
  await page.fill('#key', key);
  await page.click('button[type=submit]');
  await page.waitForSelector('.wizard, .app');
  return page;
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
    v: 2, id, kind: 'private', for: { name: 'Alex Morgan', company: profile.name }, issued: new Date().toISOString(),
    expires: new Date(Date.now() + 14 * 86400000).toISOString(), key_prefix: `DEMO-${prefixOf(n)}`, profile, config: compileConfig(profile, 'Alex Morgan'), seed: hashSeed(id),
  };
  await rm(SITE, { recursive: true, force: true });
  await cp(join(ROOT, 'web/dist'), SITE, { recursive: true });
  await mkdir(join(SITE, 'w'), { recursive: true });
  await writeFile(join(SITE, 'w', `${id}.json`), JSON.stringify(ws));
  const server = await serveDir(SITE);
  const key = formatKey(n);

  const exe = chromiumPath();
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  let page!: Page;
  let dealHash = '';
  let approvedTitle = '';
  try {
    await part('The door', async () => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light' });
      const door = await ctx.newPage();
      await door.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
      await door.goto(server.url);
      await shot(door, 'door');
      await door.fill('#key', 'DEMO-AAAA-BBBB-CCCC');
      await door.click('button[type=submit]');
      await door.waitForSelector('.door-error:not(:empty)');
      check(/does not open/.test(await door.textContent('.door-error') ?? ''), 'a wrong key is refused plainly');
      await ctx.close();
    });

    await part('The setup wizard', async () => {
      // Typed loosely: lower case, spaces for dashes.
      page = await open(browser, server.url, key.toLowerCase().replace(/-/g, ' '));
      check(await page.locator('.wizard').count() === 1, 'the right key opens the demo, typed loosely, at the setup wizard');
      await shot(page, 'setup-found');
      check(/We read \d+ pages? of/.test(await page.textContent('.wiz-main') ?? ''), 'it says what was read on the website');
      // The niche: the scout's guess is picked, and picking another rebuilds the draft for it.
      const niches = page.locator('.wiz-main [aria-label="Your niche"] button');
      const picked = async () => (await page.locator('.wiz-main [aria-label="Your niche"] button[aria-pressed="true"]').textContent()) ?? '';
      check(await niches.count() >= 3 && /Managed IT support/.test(await picked()), 'the wizard offers the niches of its kind, with the one the scout found picked');
      await niches.filter({ hasText: 'Cyber security' }).click();
      await page.waitForTimeout(150);
      check(/Cyber security/.test(await picked()), 'picking another niche switches to it');
      await shot(page, 'setup-niche');
      await niches.filter({ hasText: 'Managed IT support' }).click();
      await page.waitForTimeout(150);
      await page.click('.wiz-foot button:has-text("Next")');
      const before = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
      const swatches = page.locator('.wiz-main button.swatch');
      if (await swatches.count() > 1) {
        await swatches.nth(1).click();
        await page.waitForTimeout(150);
        const after = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
        check(after !== before, `picking another brand colour changes the look at once (${before} → ${after})`);
        await swatches.nth(0).click();
      }
      await shot(page, 'setup-look');
      await page.click('.wiz-foot button:has-text("Next")');
      await shot(page, 'setup-sell');
      check(await page.locator('.wiz-main tbody tr').count() >= 2, 'the products from the website are listed');
      await page.click('.wiz-foot button:has-text("Next")');
      const stage = page.locator('.wiz-main input[aria-label="Stage name"]').first();
      await stage.fill('First chat');
      await stage.press('Tab');
      await shot(page, 'setup-process');
      await page.click('.wiz-foot button:has-text("Next")');
      await shot(page, 'setup-team');
      await page.click('.wiz-foot button:has-text("Next")');
      await shot(page, 'setup-ai');
      await page.click('.wiz-foot button:has-text("Next")');
      await shot(page, 'setup-build');
      await page.click('button:has-text("Build my CRM")');
      await page.waitForSelector('.app');
      await shot(page, 'home');
      const accent = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
      check(accent.toLowerCase() !== '#0e7490', `the accent comes from the website (${accent})`);
    });

    await part('Every page', async () => {
      for (const p of ['inbox', 'approvals', 'tasks', 'contacts', 'companies', 'deals', 'tickets', 'meetings', 'quotes', 'products', 'agents', 'workflows', 'sequences', 'campaigns', 'forms', 'lists', 'reports', 'forecast', 'knowledge', 'business', 'settings']) {
        await nav(page, p);
        await page.waitForSelector('.page-inner');
        await shot(page, p);
      }
      check(true, 'every page opens');
    });

    await part('The pipeline board', async () => {
      await nav(page, 'deals');
      await page.click('.view-tab:has-text("Board")');
      await page.waitForSelector('.lane');
      const heads = await page.locator('.lane-head h4').allTextContents();
      check(heads[0] === 'First chat', `the stage renamed in setup is on the board (${heads[0]})`);
      const count = (i: number) => num(page, `.lane >> nth=${i} >> .lane-head .badge`);
      const before = await count(1);
      const card = page.locator('.lane').nth(0).locator('.bcard').first();
      const name = (await card.textContent())?.slice(0, 40);
      await card.dragTo(page.locator('.lane').nth(1));
      await page.waitForTimeout(250);
      check(await count(1) === before + 1, `dragging a deal moves it a stage (${name})`);
      await shot(page, 'board-after-drag');
      await page.click('.toast button:has-text("Undo")');
      await page.waitForTimeout(250);
      check(await count(1) === before, 'undo puts it back');
    });

    await part('A deal: file a call from rough notes', async () => {
      await page.locator('.lane').nth(1).locator('.bcard').first().click();
      await page.waitForSelector('.g-record');
      dealHash = await page.evaluate(() => location.hash);
      await shot(page, 'deal-record');
      await page.click('[aria-label="Add"] button:has-text("Call")');
      await page.fill('textarea[aria-label="Body"]', 'Spoke to their finance lead. Happy with the scope but want the cost split over two quarters.\nNext: send revised pricing by Friday');
      await page.click('button:has-text("File it for me"), button:has-text("Let AI file it")');
      await page.waitForSelector('.ai-card button:has-text("Log it")');
      await shot(page, 'deal-call-plan');
      await page.click('.ai-card button:has-text("Log it")');
      await page.waitForTimeout(250);
      const recent = (await page.locator('.timeline .tl-item').allTextContents()).slice(0, 3).join(' | ');
      check(recent.includes('two quarters'), 'the call is on the timeline');
      check(/Next step set/.test(recent), 'and the next step it found is set on the deal');
      await page.click('[aria-label="Add"] button:has-text("Email")');
      await page.click('button:has-text("Draft a follow-up")');
      await page.waitForTimeout(250);
      const drafted = await page.inputValue('input[aria-label="Subject"]');
      check(drafted.length > 3, `a follow-up is drafted in the composer (${drafted})`);
      await shot(page, 'deal-draft');
    });

    await part('Approvals', async () => {
      await nav(page, 'approvals');
      await page.waitForSelector('.approval');
      const pending = await page.locator('.approval').count();
      check(pending > 0, `the agents have ${pending} proposals waiting`);
      // An email draft: its note says approving only logs it.
      const email = page.locator('.approval').filter({ hasText: 'Approving logs it on the record' }).first();
      approvedTitle = (await email.locator('b.small').first().textContent()) ?? '';
      await email.locator('button:has-text("Edit")').click();
      await email.locator('textarea').fill('Hi,\n\nA short note from the walkthrough.\n\nBest,\nAlex');
      await email.locator('button:has-text("Approve edit")').click();
      await page.waitForTimeout(250);
      check((await page.textContent('.toasts'))?.includes('nothing was sent'), 'approving an email says nothing was sent');
      check((await page.locator('.approval').count()) === pending - 1, 'the approved one leaves the queue');
      await shot(page, 'approved');
    });

    await part('The inbox', async () => {
      await nav(page, 'inbox');
      await page.waitForSelector('.inbox');
      await page.locator('.inbox .conv').first().click().catch(() => {});
      await shot(page, 'inbox-open');
      check(/Sales enquiry|Support|Billing|Partnership|Spam|Other/.test(await page.textContent('.inbox') ?? ''), 'each message is read for what it is');
    });

    await part('A form entry, sent through', async () => {
      await nav(page, 'contacts');
      await page.waitForSelector('.page-inner');
      await nav(page, 'forms');
      await page.locator('.page-inner button:has-text("Open")').first().click();
      await page.click('.tabs button:has-text("Preview and test")');
      await page.click('button:has-text("Fill with a test person")');
      await page.click('.paper button[type=submit]');
      await page.waitForSelector('text=What it made');
      await shot(page, 'form-test');
      const made = page.locator('.inset:has-text("What it made") a[href^="#/contacts/"]');
      check(await made.count() === 1 && /\S+ \S+/.test(await made.textContent() ?? ''), 'a test entry makes a contact you can open, named');
      check(!(await page.isVisible('text=Save your changes first')), 'a test entry does not leave the form looking unsaved');
    });

    await part('A workflow and a report from plain words', async () => {
      await nav(page, 'workflows');
      await page.fill('input[aria-label="Describe the workflow"]', 'When a deal has gone quiet for 10 days, draft a follow-up and remind the owner to call');
      await page.click('button:has-text("Draft it")');
      await page.waitForSelector('.flow');
      check(await page.locator('.flow .flow-node').count() >= 2, 'the workflow is drafted as a trigger and steps');
      await shot(page, 'workflow-drafted');
      await nav(page, 'reports');
      await page.fill('input[aria-label="Question"]', 'How much revenue did each owner win this quarter?');
      await page.click('form button:has-text("Ask")');
      await page.waitForTimeout(400);
      check(/Built by the (rules|AI)/.test(await page.textContent('.ai-card') ?? ''), 'a question becomes a report');
      await shot(page, 'report-asked');
    });

    await part('Settings', async () => {
      await nav(page, 'settings');
      await page.click('[aria-label="Colour strength"] button:has-text("Bold")');
      await page.waitForTimeout(200);
      const side = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--side').trim());
      check(/^#/.test(side), `bold branding gives the sidebar a solid brand colour (${side})`);
      await shot(page, 'settings-bold');
      await page.click('[aria-label="Colour strength"] button:has-text("Balanced")');
      for (const s of ['pipelines', 'properties', 'products', 'scoring', 'ai', 'integrations', 'data']) {
        await page.click(`.settings-nav a[href="#/settings/${s}"]`);
        await shot(page, `settings-${s}`);
      }
      // The demo's own build plan: their name, and the stage renamed in the wizard.
      const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.card', { hasText: 'Your build plan' }).locator('button:has-text("Download")').first().click()]);
      const plan = await readFile((await file.path())!, 'utf8');
      check(plan.startsWith('# Quillfield IT: CRM blueprint') && plan.includes('| First chat |') && plan.includes('## Questions for the client'), 'Settings downloads the demo as a build plan, with its changes');
    });

    await part('The Copilot, without AI', async () => {
      await page.click('.topbar button.btn-ai');
      await page.waitForSelector('.copilot');
      await page.locator('.copilot .suggest .chip').first().click();
      await page.waitForFunction(() => (document.querySelector('.copilot .msg.ai:last-of-type, .copilot .msg.ai')?.textContent ?? '').length > 20);
      check(true, 'the Copilot answers from the rules');
      await shot(page, 'copilot-offline');
      await page.keyboard.press('Escape');
      await page.click('.copilot button[title^="Close"]').catch(() => {});
    });

    await part('It keeps your changes', async () => {
      await page.reload();
      await page.waitForSelector('.app');
      check(await page.locator('.wizard').count() === 0, 'setup is not shown again');
      await nav(page, 'approvals');
      await page.waitForSelector('.approval');
      check(await page.locator('.approval').filter({ hasText: approvedTitle }).count() === 0, `an approval stays approved after a reload (${approvedTitle})`);
      await page.goto(`${server.url}${dealHash}`);
      await page.waitForSelector('.timeline');
      check((await page.textContent('.timeline'))?.includes('two quarters'), 'the logged call is still on the deal');
    });

    await part('Dark', async () => {
      await page.goto(`${server.url}#/settings/branding`);
      await page.click('[aria-label="Light or dark"] button:has-text("Dark")');
      await page.waitForTimeout(200);
      const ground = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ground').trim());
      const rgb = [1, 3, 5].map((i) => parseInt(ground.slice(i, i + 2), 16));
      check(rgb.every((x) => x < 60), `dark has a dark ground (${ground})`);
      await nav(page, 'home');
      await shot(page, 'home-dark');
      await nav(page, 'deals');
      await shot(page, 'deals-dark');
      await page.goto(`${server.url}#/settings/branding`);
      await page.click('[aria-label="Light or dark"] button:has-text("As my site")');
    });

    // AI on, with a stand-in for claude.ai's host: it calls the Copilot's real tools the way Claude would.
    await part('The Copilot, with AI', async () => {
      const ai = await open(browser, server.url, key, {
        init: () => {
          const sample = async (_input: unknown, opts: any = {}) => {
            const tools = Object.fromEntries((opts.tools ?? []).map((t: any) => [t.name, t]));
            if (!tools.list_deals) {
              const text = 'A short answer.';
              opts.onText?.({ text, delta: text });
              return { text, truncated: false };
            }
            const risky = await tools.list_deals.execute({ health: 'risk' }, {});
            const deal = await tools.get_record.execute({ object: 'deals', id: risky[0].id }, {});
            await tools.update_record.execute({ object: 'deals', id: deal.id, changes: { next_step: 'Call to agree scope' } }, {});
            await tools.draft_email.execute({ contact_id: deal.contact.id, deal_id: deal.id, subject: 'Scope', body: 'Hi, a short note.' }, {});
            const text = `Updated ${deal.name} and drafted an email to ${deal.contact.name}. It waits in Approvals.`;
            opts.onText?.({ text: text.slice(0, 20), delta: text.slice(0, 20) });
            opts.onText?.({ text, delta: text.slice(20) });
            return { text, truncated: false };
          };
          (sample as any).json = async () => ({ summary: 'Agreed scope.', next_step: 'Send revised pricing', next_date: null, stage: null, tasks: [{ title: 'Send revised pricing', due: '2099-01-01' }] });
          (window as any).claude = { use: async (name: string) => (name === 'sample' ? sample : null) };
        },
      });
      await ai.click('button:has-text("Skip setup")');
      await ai.waitForSelector('.app');
      await ai.click('.topbar button.btn-ai');
      await ai.fill('.copilot textarea[aria-label="Message"]', 'Tidy my riskiest deal and draft them a note');
      await ai.press('.copilot textarea[aria-label="Message"]', 'Enter');
      await ai.waitForSelector('.copilot .msg.ai:has-text("waits in Approvals")');
      const said = (await ai.locator('.copilot .msg.ai').last().textContent()) ?? '';
      check(!/(Updated.*){2}/.test(said), 'streamed text is shown once, not repeated');
      check(await ai.locator('.copilot .msg.tool').count() >= 3, 'the tools it used are shown as steps');
      await shot(ai, 'copilot-ai');
      await ai.keyboard.press('Escape');
      await ai.goto(`${server.url}#/approvals?agent=copilot`);
      await ai.waitForSelector('.approval');
      check(await ai.locator('.approval:has-text(": Scope")').count() === 1, 'the Copilot’s email waits in Approvals');
      await ai.context().close();
    });

    await part('On a phone', async () => {
      const mob = await open(browser, server.url, key, { phone: true });
      await mob.click('.wiz-foot button:has-text("Skip")');
      await mob.waitForSelector('.app');
      await shot(mob, 'phone-home');
      const overflow = await mob.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(overflow <= 1, `no sideways scroll on a phone (${overflow}px)`);
      await mob.click('.topbar button[title="Menu"]');
      await shot(mob, 'phone-menu');
      await nav(mob, 'deals');
      await shot(mob, 'phone-deals');
      await mob.locator('tbody tr, .bcard').first().click();
      await shot(mob, 'phone-deal');
      const overflow2 = await mob.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(overflow2 <= 1, `a record fits a phone too (${overflow2}px)`);
      await mob.context().close();
    });
  } finally {
    await browser.close();
    await server.close();
  }
  console.log(problems.length ? `\n${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}` : '\nAll good.');
  console.log(`Screenshots in ${OUT}`);
  process.exit(problems.length ? 1 : 0);
}

void main();
