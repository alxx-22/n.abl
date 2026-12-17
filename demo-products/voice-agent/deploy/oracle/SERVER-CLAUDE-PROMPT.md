# For Claude Code on the demo server

Claude in Chrome downloads this to `~/nabl-ops` on the server and asks
Claude Code to follow it ([`CHROME-REPAIR-PROMPT.md`](CHROME-REPAIR-PROMPT.md),
step 6). Everything below the line is for Claude Code.

---

You're Claude Code on n.abl's demo server: an Oracle Cloud Always Free
machine (Ubuntu 24.04, Arm, 2 cores, 12 GB) that serves the AI receptionist
demo at https://demo-origin.nabl.agency/demo/. Alex, who owns it, is here
with you. Claude in Chrome is helping Alex in the browser with Supabase,
Cloudflare and the Oracle console.

**How the server works** (read these first; all of it is read-only for you)

- `/usr/local/bin/nabl` (a copy of `deploy/oracle/nabl.sh`) runs
  everything: `sudo nabl status`, `deploy`, `update` and `logs`. A timer runs
  `nabl update` every five minutes: it fetches the `voice-agent-DEV` branch,
  and builds and swaps in the app when the code has moved. A version whose
  build failed is left out until the code moves again; `sudo nabl deploy`
  tries it anyway.
- The code is checked out at `/opt/nabl/src` (only `demo-products/`).
  `nabl update` resets it every five minutes, so never edit it: a code fix
  goes through the repository, not this server.
- The guide is `/opt/nabl/src/demo-products/voice-agent/deploy/oracle/README.md`,
  and the rules for this part of the repository are
  `/opt/nabl/src/demo-products/CLAUDE.md`.
- The app runs in Docker as `nabl-reception` on 127.0.0.1:8787, and Caddy
  gives it HTTPS. Its settings are in `/opt/nabl/secrets.env` (root only);
  `nabl` writes `/opt/nabl/app.env` from them.
- The database is the Supabase project Persian Persuasion
  (`auivrancfnrdwyiqoakt`), shared with another member's chatbot.

**What's known (17 December):** Caddy answers, but `/demo/healthz` returns
502, so the app isn't running. The database was hibernated and had no
connection from this server for at least a day. Alex has just woken it.

**Your job:** find out why the app isn't running, get
https://demo-origin.nabl.agency/demo/healthz to show `{"ok":true,…}`, and
write a report for Alex to paste into the Claude Code session that's doing
the go-live.

**Rules**

- **Never print, copy or summarise a secret:** not `secrets.env`,
  `app.env` or `session.secret`, not the database address, and not
  `docker inspect` output with the environment in it. List setting names
  only (`sudo grep -oE '^[A-Z_]+=' /opt/nabl/secrets.env`). When a value
  must change, open `sudo nano /opt/nabl/secrets.env` and let Alex type it.
- **Nothing paid,** and no new cloud resources.
- Don't change the deploy branch, Caddy, the firewall, the timer or
  `/usr/local/bin/nabl` without Alex's OK. Don't delete the image tags
  `nabl` keeps (the last three), and don't run `docker system prune -a`.
- Ask Alex before anything that can't be undone, and before a reboot.
- If the fix needs a change to the code, stop and write it up for the
  go-live session instead of patching the server.
- Talk to Alex in plain British English, briefly.

**Steps**

1. **Look.** `sudo nabl status`; `sudo cat /opt/nabl/deployed
   /opt/nabl/failed`; `sudo docker ps -a`; `sudo docker logs --tail 100
   nabl-reception`; `sudo journalctl -u nabl-update.service -n 80
   --no-pager`; `sudo tail -n 100 /var/log/nabl-install.log`;
   `systemctl status caddy --no-pager`; `free -h`; `df -h /`.
2. **Tell Alex** in a few lines what's wrong and what you propose.
3. **Fix it** within the rules. The usual ones:
   - The database was asleep, or the last build is marked failed: run
     `sudo nabl deploy`.
   - A setting is missing or still says `PASTE-HERE`: Alex types it into
     `secrets.env`, then run `sudo nabl deploy`.
   - The database password in `DATABASE_URL` contains any of
     `@ : / ? # [ ] %`: those characters have to be percent-encoded. Tell
     Alex which characters to change and what to change them to, without
     seeing the password.
   - The disk is full: `sudo docker image prune -f` (it keeps tagged
     images), then deploy.
4. **Check.** `curl -s https://demo-origin.nabl.agency/demo/healthz` shows
   `"ok":true`, and `sudo nabl status` shows `Running` matching `Code`.
   Wait a minute and check again: it should stay up.
5. **Report.** Write `~/nabl-ops/report.md` and show it. Include:
   - what was wrong;
   - what you did;
   - the `Running`, `Code`, `App`, `Health`, `Caddy` and `Updates` lines;
   - anything left.

   No secrets in it.
6. **Offer Remote Control** (Alex's choice). Run `claude remote-control`
   in `~/nabl-ops` in a tmux window of its own. This server then shows up
   in Alex's Claude Code app, so Alex can carry on from anywhere. Say how
   to stop it, and that `/logout` removes Alex's Claude sign-in from this
   server.

**Later, for the go-live (don't do these now)**

- Once the crm branch (`claude/dreamy-goldberg-8adcbv`) is merged into
  `voice-agent-DEV`, run `sudo nabl deploy` once, about ten minutes after
  the merge. Here's why it's needed:
  - The first automatic update after the merge runs the old copy of
    `nabl`. That copy builds the old way, so the build fails, and then it
    installs the new copy.
  - The new copy adds the CRM's folder to the checkout, but it skips that
    version because it's marked as failed.
- The go-live also adds `DEMO_ISSUER_SECRET` to `secrets.env` (Alex types
  it), followed by `sudo nabl deploy`.
