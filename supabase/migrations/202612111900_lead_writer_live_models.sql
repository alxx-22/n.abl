-- The lead writer on the Gemini Live models (11 December 2026).
--
-- On the free tier the Flash models give each key about a dozen calls
-- per model per day: on 10 December the writer's key was spent by 09:44,
-- eleven emails in. The Live models (gemini-3.8-live-extended-thinking,
-- gemini-4-live, gemini-3.8-live) have no requests-per-day cap, only
-- tokens per minute (65,000 for gemini-4-live), so they go to the front
-- of each lead_ chain and the Flash models stay behind them as the
-- fallback.
--
-- The Live models are reached over a WebSocket and answer only in
-- speech; the writer reads the transcript of what they say, which holds
-- the JSON (supabase/functions/lead-writer/live.mjs). rpd is set high
-- because there is no daily cap to track; a tokens-per-minute refusal
-- rests the model for two minutes, not the day.
--
-- Thinking now has a per-model setting, because the Live models differ:
-- tried on 11 December on the same qualify brief, gemini-4-live answered
-- in about 5 seconds at "low" and took 40 to 80 at "medium" or "high",
-- saying filler first; 3.8 Live Extended Thinking wrote an email in about
-- 5 seconds at "high"; plain 3.8 Live takes no thinking setting at all.
-- NULL keeps the role's writer_thinking setting; 'none' sends none.

alter table public.outreach_model add column if not exists thinking text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'outreach_model_thinking_level'
                   and conrelid = 'public.outreach_model'::regclass) then
    alter table public.outreach_model add constraint outreach_model_thinking_level
      check (thinking is null or thinking in ('none', 'minimal', 'low', 'medium', 'high'));
  end if;
end $$;

comment on column public.outreach_model.thinking is
  'Thinking level for this model in this role: none, minimal, low, medium or high. NULL uses the role''s writer_thinking setting.';

create or replace function public.lead_writer_config()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_catalog
as $$
  select jsonb_build_object(
    'models', coalesce((select jsonb_object_agg(role, chain) from (
        select role, jsonb_agg(jsonb_build_object('model', model, 'rpd', rpd, 'gap_ms', gap_ms, 'temperature', temperature,
                                                  'key_secret', key_secret, 'thinking', thinking)
                               order by priority) as chain
          from public.outreach_model where active and role like 'lead\_%' group by role) m), '{}'::jsonb),
    'prompts', coalesce((select jsonb_object_agg(key, jsonb_build_object('body', body, 'temperature', temperature))
                           from public.prospect_prompt where key like 'lead\_%'), '{}'::jsonb),
    'settings', coalesce((select jsonb_object_agg(key, value) from public.prospect_setting
                           where key like 'writer\_%' or key in ('user_agent', 'fetch_timeout_ms', 'claim_ttl_seconds', 'max_attempts')), '{}'::jsonb))
$$;

revoke all on function public.lead_writer_config() from public, anon, authenticated;
grant execute on function public.lead_writer_config() to service_role;

-- The Live models at the front of each chain. The Flash rows start at
-- priority 10, so these sit at 2, 4 and 6 and the Flash order is kept.
insert into public.outreach_model (role, model, priority, rpd, gap_ms, temperature, active, note, key_secret, thinking) values
  ('lead_qualify', 'gemini-4-live',                     2, 5000, 4000, null, true,
   'Live: no daily cap. Thinking low: about 5 s on a qualify brief, where medium and high said filler and took 40 to 80 s.', 'GEMINI_DISCOVERY_API_KEY', 'low'),
  ('lead_qualify', 'gemini-3.8-live-extended-thinking', 4, 5000, 4000, null, true,
   'Live: no daily cap. Low thinking, for the same reason.', 'GEMINI_DISCOVERY_API_KEY', 'low'),
  ('lead_qualify', 'gemini-3.8-live',                   6, 5000, 4000, null, true,
   'Live: no daily cap. Takes no thinking setting.', 'GEMINI_DISCOVERY_API_KEY', 'none'),
  ('lead_email',   'gemini-3.8-live-extended-thinking', 2, 5000, 4000, null, true,
   'Live: no daily cap. High thinking wrote an email in about 5 s.', 'GEMINI_API_KEY', 'high'),
  ('lead_email',   'gemini-4-live',                     4, 5000, 4000, null, true,
   'Live: no daily cap. Low thinking: medium and high took 40 s and more.', 'GEMINI_API_KEY', 'low'),
  ('lead_email',   'gemini-3.8-live',                   6, 5000, 4000, null, true,
   'Live: no daily cap. Takes no thinking setting.', 'GEMINI_API_KEY', 'none'),
  ('lead_critic',  'gemini-3.8-live-extended-thinking', 2, 5000, 4000, null, true,
   'Live: no daily cap. Medium thinking: a critique is short.', 'GEMINI_API_KEY', 'medium'),
  ('lead_critic',  'gemini-4-live',                     4, 5000, 4000, null, true,
   'Live: no daily cap. Low thinking.', 'GEMINI_API_KEY', 'low'),
  ('lead_critic',  'gemini-3.8-live',                   6, 5000, 4000, null, true,
   'Live: no daily cap. Takes no thinking setting.', 'GEMINI_API_KEY', 'none')
on conflict (role, model) do nothing;
