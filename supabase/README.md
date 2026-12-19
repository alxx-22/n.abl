# n.abl — Supabase

Backend for the client portal, the internal team space and the sales CRM.

## Migrations

| File | What it does |
|---|---|
| `202606010001_sales_intelligence.sql` | Original CRM schema. **Already applied — do not edit.** |
| `202606010002_sales_research_form_runs.sql` | Research RPCs. **Already applied — superseded below.** |
| `202606020001_remove_sales_ai.sql` | Removes the AI layer from the CRM. **Destructive — read the header before running.** |

Apply a migration by pasting it into **Dashboard → SQL Editor**, or with the CLI:

```bash
supabase db push
```

### Removing the AI layer

`202606020001_remove_sales_ai.sql` drops `sales_research_runs`, the three
research RPCs, and the AI-authored columns on `sales_leads`.

It first promotes each lead's free-text **signals** into its own column.
That text used to live inside `research_json`, so running the drops without
this migration would destroy it. Take a backup before running.

Afterwards:

```bash
supabase functions delete sales-research      # source already removed from this repo
supabase secrets unset openai_api_key openai_model
```

## Edge functions

Each is in `supabase/functions/<name>/`, with its own header saying how it is
called and deployed. Callers are one of: the team (a session whose account is
on the team), a client (their access key), or a scheduled job (a secret from
Vault).

**Summaries in the CRM** (`crm-summarise`): the Summary card on a lead and
Today's brief on Home. The function has a key of its own, `CRM_AI_API_KEY`
(Edge Functions → Secrets), so its spending can be capped or stopped without
touching outreach or the content engine. The key's shape picks the company:
Google (`AIza…`), Anthropic (`sk-ant-…`) or OpenAI (`sk-…`); `CRM_AI_PROVIDER`
and `CRM_AI_MODEL` are optional. Until the key is there, the cards say how to
switch them on and nothing is sent anywhere. Email addresses and phone
numbers are masked before a record leaves, and each person gets 40 calls in
10 minutes.

Two functions deployed to the project are not in this repo and should be
deleted from the dashboard (Edge Functions → the function → Delete):

- `sales-research`: the old AI research function. Its source was removed in
  June but it was never deleted, and any signed-in account can use it.
- `bright-responder` (`create-auth-user.ts`): creates a confirmed account for
  any email and password, given only the site's public key. That gets round
  the sign-up switch. Accounts it makes are not the team, so they see nothing,
  but it should not exist.

## Not yet version-controlled

The **client-portal schema is not in this directory**. The `clients`, `quotes`,
`projects`, `meetings` and `documents` tables, the `quotes` and `documents`
storage buckets, and the `x-access-key` RLS policies that scope a client to
their own rows all exist only in the hosted project.

They should be introspected and committed as a migration so the backend can be
rebuilt from source:

```bash
supabase db pull
```

## Access model

Two independent auth paths share one project:

- **Team** — standard Supabase Auth (email/password). Sessions persist.
  Signed in is not enough: an account is the team only when its
  `app_metadata` says `{ "team": true }`, which only the service role can set
  (Authentication → Users in the dashboard). Sign-ups are off; add a team
  member there and set the flag. `202612152000_team_only.sql` enforces it
  three ways:
  - every rule for `authenticated` asks `(select public.is_team())`, which
    reads the flag from `auth.users`, so a change takes effect on the next
    request (a banned or deleted account is never the team);
  - the API runs `public.team_only_requests()` before every request
    (`pgrst.db_pre_request`), which turns away any other signed-in account.
    That covers the security-definer functions the CRM calls, which check
    nothing themselves;
  - a function that takes a session and then acts as the service role checks
    `user.app_metadata?.team === true` itself (demo-keys, tps-check,
    research-lead, content-engine, summarise-transcript, crm-summarise).

  New rules use `(select public.is_team())`, never `using (true)`, and new
  functions check the flag. `npm run test:security` fails otherwise, and
  `npm run test:team-only` checks the migration in a throwaway database.
  If the check before each request ever misbehaves, this turns it off and
  leaves the rules team-only:
  `alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';`
- **Client portal** — no Supabase user. The browser sends the client's access
  key as an `x-access-key` header and RLS scopes every row to that client.
  The key is held in memory only and never persisted.

Storage buckets `quotes` and `documents` are private. Files are always served
through short-lived signed URLs minted on demand — never stored in the database.
