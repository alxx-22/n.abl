/* ============================================================
   crm-summarise — short written summaries in the CRM.

   One lead: who they are, where things stand, the next step and what
   to watch. The whole pipeline: a brief for the start of the day, with
   up to five leads worth time today. A person reads them; nothing is
   sent, moved or changed because of one.

   Called from the CRM by a signed-in team member:
     { action: 'status' }             switched on, and with which model
     { action: 'lead', lead_id }      one lead's summary
     { action: 'pipeline' }           the day's brief

   THE KEY is a secret of its own, CRM_AI_API_KEY, so it can be capped,
   rotated or revoked without touching outreach or the content engine.
   Until it holds a real key the CRM shows how to switch summaries on,
   and nothing else changes. A Google (AIza…), Anthropic (sk-ant-…) or
   OpenAI (sk-…) key is recognised by its shape.

   Deploy (needs Alex's OK):
     supabase functions deploy crm-summarise
   Then add the key in the dashboard (Edge Functions → Secrets), or:
     supabase secrets set CRM_AI_API_KEY=<the key>
   Optional: CRM_AI_PROVIDER (gemini, anthropic or openai) if the key's
   shape is not enough, and CRM_AI_MODEL to choose the model. A secret
   takes effect on the next call; no redeploy.

   Everything that decides anything is in handler.mjs and summarise.mjs,
   tested in Node by scripts/check-crm-summarise.mjs.
   ============================================================ */

import { handle } from './handler.mjs'

Deno.serve((req: Request) => handle(req, {
  SUPABASE_URL: Deno.env.get('SUPABASE_URL') ?? '',
  SUPABASE_ANON_KEY: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  CRM_AI_API_KEY: Deno.env.get('CRM_AI_API_KEY') ?? '',
  CRM_AI_PROVIDER: Deno.env.get('CRM_AI_PROVIDER') ?? '',
  CRM_AI_MODEL: Deno.env.get('CRM_AI_MODEL') ?? '',
}))
