# Bringing the demo server back with Claude in Chrome (17 December)

The Oracle server exists, but the demo on it isn't running. Use this
prompt, not `CHROME-SETUP-PROMPT.md`, which makes a server from scratch.
(Used on 18 December: step 5's `sudo nabl deploy` brought it up. The
checks it lists are dated 17 December. Since then the console password has
gone: the team signs in through the portal at `nabl.agency/crm`, so step 7
below is out of date.)

Before you start, sign in to Oracle Cloud, Supabase and Cloudflare in the
same Chrome, and find the SSH private key saved in October (a file named
like `ssh-key-2026-10-….key`). Then paste everything below the line into
Claude in Chrome. It does the clicking; you type every password and key
yourself. About 30 to 60 minutes. It ends with the demo answering at
`demo-origin.nabl.agency` and a short report to paste back into Claude
Code, where the rest of the go-live (merging, the CRM demo, the Demo tab)
carries on.

If it gets as far as step 6, Claude Code goes onto the server and follows
[`SERVER-CLAUDE-PROMPT.md`](SERVER-CLAUDE-PROMPT.md).

---

You're helping me bring my company's AI receptionist demo server back to
life. Work in this browser, one step at a time, and after each step tell me
briefly what you did and what you saw.

**What's there already (checked 17 December)**

- An Oracle Cloud server, `nabl-reception` (Ubuntu 24.04, Arm, Always
  Free), set up from this guide, which explains how it works:
  https://github.com/alxx-22/n.abl/blob/voice-agent-DEV/demo-products/voice-agent/deploy/oracle/README.md
  Open it in a tab.
- `demo-origin.nabl.agency` points to it (132.145.70.89). Its web front
  (Caddy) answers with a valid certificate, but
  https://demo-origin.nabl.agency/demo/healthz returns **502**: the demo
  app behind it isn't running.
- The demo's database, the Supabase project **Persian Persuasion**, is
  hibernated. Its logs show no connection from the server for at least a
  day, so the app isn't even trying to reach it. Most likely its last
  deploy failed, or a setting is missing.

**The goal:** https://demo-origin.nabl.agency/demo/healthz shows
`{"ok":true,…}`, I can sign in to the team console, and you finish with a
short report I can paste back into Claude Code.

**Rules for the whole job**

- **Secrets are mine to type.** Never type, copy, paste or repeat in chat
  any password, API key, private key, database address with a password in
  it, or card detail, and don't read them back from the screen. When one is
  needed, put the cursor in the right place, tell me what to type, and wait
  for me to say "done". On the server, never show what's in
  `/opt/nabl/secrets.env` or `/opt/nabl/app.env`: list setting names only.
- **Nothing paid.** Never upgrade an account, open billing, or choose
  anything that isn't Always Free or free. If a page asks for payment,
  shows a price or says something will be charged, stop and ask me. Create
  no new Oracle resource (the one exception is the fallback at the end, and
  only once I say so).
- **Accounts and identity checks are mine:** sign-ins, card checks, phone
  codes and captchas. Hand over to me and wait.
- **Ask before anything that can't be undone:** deleting or terminating
  anything, resetting a password, changing an existing DNS record. Never
  reset the Supabase database password: other things use it.
- **Today is only the server.** Don't merge, push or open anything on
  GitHub, and don't change the site's Worker, Supabase tables or anything
  else not in these steps. That's the go-live, which comes later.
- If something looks different from these steps, describe what you see and
  ask me.

**Step 1. Wake the database (Supabase)**

1. Open https://supabase.com/dashboard and choose **Persian Persuasion**
   (project `auivrancfnrdwyiqoakt`), not the site's other project.
2. If it says paused, hibernated or inactive, press **Restore** (or
   **Resume**) and wait until it says it's healthy. Refresh every minute or
   so; it can take a few minutes.
3. Open **SQL Editor**, run `select 1;` and tell me whether it answers. Run
   nothing else there.

**Step 2. Check the server (Oracle console)**

1. Open https://cloud.oracle.com and hand over to me to sign in. Check the
   region in the top bar is the home region (the October guide used
   Germany Central (Frankfurt)): Always Free resources only exist there.
2. **☰ → Compute → Instances** (the root compartment, named after the
   account). Find `nabl-reception`, or failing that the instance with
   public IP 132.145.70.89. Tell me its state, its shape (it should be
   VM.Standard.A1.Flex, Always Free) and its public IP (not a secret).
3. If it's **Stopped**, press **Start** and wait until it's **Running**. If
   its public IP isn't 132.145.70.89, tell me: the DNS record would need
   changing, which I decide.
4. If there's no such instance, stop and tell me.

**Step 3. Check the web address and the Worker secret (Cloudflare, look
only)**

1. Open https://dash.cloudflare.com → **nabl.agency → DNS → Records**. Tell
   me where the `demo-origin` A record points and whether its proxy is off
   (grey cloud, DNS only). Change nothing.
2. **Workers & Pages → n-abl → Settings → Variables and Secrets.** Tell me
   whether a secret named `DEMO_PROXY_SECRET` is listed. Don't open or
   change it. If it's missing, we add it during the go-live.

**Step 4. A terminal on the server**

1. In the Oracle console, open **Cloud Shell** (the `>_` icon in the top
   bar, or **Developer tools → Cloud Shell**) and wait for its prompt.
2. Ask me to upload my SSH private key with Cloud Shell's own menu (top
   right of the Cloud Shell window → **Upload**). If I can't find the key,
   stop and see the fallback at the end.
3. Type these one at a time (answer `yes` if it asks about the host's
   fingerprint; use the IP from step 2 if it's different):

   ```
   chmod 600 ssh-key-*.key
   ssh -i ssh-key-*.key ubuntu@132.145.70.89
   ```

4. On the server, run these and tell me in plain words what they say (none
   of them shows a secret):

   ```
   sudo nabl status
   sudo cat /opt/nabl/deployed /opt/nabl/failed
   sudo grep -c PASTE /opt/nabl/secrets.env
   sudo grep -oE '^[A-Z_]+=' /opt/nabl/secrets.env
   sudo tail -n 40 /var/log/nabl-install.log
   ```

**Step 5. Fix the simple cases**

- **The database was asleep (step 1) and nothing else looks wrong:** run
  `sudo nabl deploy` and wait. It builds, then starts the app (up to ten
  minutes). Then run `sudo nabl status` again.
- **A setting still says PASTE, or one of the four is missing**
  (`GEMINI_API_KEY`, `DATABASE_URL`, `CONSOLE_PASSWORD`,
  `DEMO_PROXY_SECRET`): run `sudo nano /opt/nabl/secrets.env` and hand over
  to me to type it. Then `sudo nabl deploy`.
- **Anything else, or `sudo nabl deploy` fails:** go to step 6. Don't try
  other fixes yourself.

**Step 6. Claude Code on the server** (only if step 5 didn't fix it, or if
I ask for it anyway)

Ask me first. This puts Claude Code on the server, signed in to my Claude
account, so it can work on the problem with a proper terminal and help with
the go-live later. If I say yes, type these on the server, one at a time:

```
sudo apt-get install -y tmux
tmux new -s nabl
curl -fsSL https://claude.ai/install.sh | bash
export PATH="$HOME/.local/bin:$PATH"
mkdir -p ~/nabl-ops && cd ~/nabl-ops
curl -fsSLO https://raw.githubusercontent.com/alxx-22/n.abl/refs/heads/claude/dreamy-goldberg-8adcbv/demo-products/voice-agent/deploy/oracle/SERVER-CLAUDE-PROMPT.md
claude
```

Then hand over to me to sign in (it shows a link to open and a code to
paste back). When it's ready, type into it:
`Read SERVER-CLAUDE-PROMPT.md in this folder and follow it.` From then on I
work with it directly. You stay on hand for anything it needs in the
browser (Supabase, Cloudflare, Oracle).

If Cloud Shell disconnects, open it again, `ssh` in as in step 4, and run
`tmux attach -t nabl` to get back to the same Claude Code.

**Step 7. Check it works**

1. Open https://demo-origin.nabl.agency/demo/healthz. It should show
   `{"ok":true,"calls":0,"version":"…"}`.
2. Open https://demo-origin.nabl.agency/demo/admin and hand over to me to
   sign in with the console password. Help me issue myself a key (name,
   company, **Issue a private key**) and open the receptionist demo with
   it. Then tell me to try a call on my phone.

**Step 8. The report**

Finish with a short report in a code block, for me to paste into Claude
Code. No secrets in it.

- What was wrong, and what fixed it.
- The `Running`, `Code`, `App`, `Health` and `Caddy` lines from
  `sudo nabl status`.
- The instance's state and public IP, and where the `demo-origin` DNS
  record points.
- Whether `DEMO_PROXY_SECRET` is set in the Worker.
- Whether Claude Code is on the server, and anything left undone.

**Fallback: the SSH key is lost**

Without it nobody can get onto the server. Nothing on it needs keeping,
though: the data lives in Supabase and the server sets itself up from
scratch. Stop and tell me. I'll decide whether to make a new server with
the October prompt (`CHROME-SETUP-PROMPT.md`, steps 3 to 8, with a new key
pair), then terminate the old one and point the `demo-origin` DNS record at
the new IP.

**Not today** (the go-live, later in Claude Code): merging branches, the
CRM demo on this server, the Demo tab's secret, and the site forwarding
nabl.agency/demo.
