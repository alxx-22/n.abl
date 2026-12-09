-- The lead writer: qualify, write, critique (9 December 2026).
--
-- After the arguing agents score a company (prospect_candidate status
-- 'scored'), supabase/functions/lead-writer takes it through:
--   enrich   Companies House officers and filing history, and the open
--            roles on the company's own jobs board (Greenhouse, Lever,
--            Ashby, Workable, SmartRecruiters, Recruitee, Personio).
--   qualify  a sales manager's triage on Gemini 3.8 Flash with thinking:
--            fit, intent and access, P1/P2/P3/DQ, and up to three hooks,
--            each citing the evidence it rests on.
--   write    the first email, from the playbook, around the best hook.
--   critic   a second reading as the recipient would, marked 1 to 5 on
--            six things, with edits; one revision; a second critique.
-- Every draft is also held to lintEmail (outreach-writer/guards.mjs).
-- Nothing is sent: drafts wait for Alex, and lead_feedback holds what
-- he says about them, so the prompts can be tuned against it.

-- ---------- what is kept ----------

create table if not exists public.lead_draft (
  id            uuid primary key default gen_random_uuid(),
  candidate_id  uuid not null unique references public.prospect_candidate(id) on delete cascade,
  stage         text not null default 'enrich',
  status        text not null default 'working',
  priority      text,
  rule          jsonb,
  enrich        jsonb,
  pack          jsonb,
  qualify       jsonb,
  recipient     jsonb,
  drafts        jsonb not null default '[]'::jsonb,
  subject       text,
  body          text,
  critic_total  integer,
  models        jsonb not null default '{}'::jsonb,
  attempts      integer not null default 0,
  error         text,
  claimed_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint lead_draft_stage check (stage in ('enrich', 'qualify', 'write', 'critic', 'revise', 'critic2', 'done')),
  constraint lead_draft_status check (status in ('working', 'ready', 'needs_edit', 'not_written', 'dropped', 'failed')),
  constraint lead_draft_priority check (priority is null or priority in ('P1', 'P2', 'P3', 'DQ'))
);
comment on table public.lead_draft is
  'One per scored prospect: the lead writer''s qualification, evidence pack and email drafts. recipient holds a director''s name from the public register: team only, never sent to a model.';
create index if not exists lead_draft_open on public.lead_draft (created_at) where stage <> 'done';

create table if not exists public.lead_feedback (
  id          bigserial primary key,
  draft_id    uuid not null references public.lead_draft(id) on delete cascade,
  about       text not null,
  verdict     text,
  comment     text,
  by_user     uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  constraint lead_feedback_about check (about in ('assessment', 'hook', 'email', 'overall')),
  constraint lead_feedback_verdict check (verdict is null or verdict in ('good', 'ok', 'bad')),
  constraint lead_feedback_comment check (comment is null or char_length(comment) <= 4000)
);

alter table public.lead_draft enable row level security;
alter table public.lead_feedback enable row level security;
revoke all on public.lead_draft, public.lead_feedback from anon, authenticated;

-- ---------- the edge function's side (service role only) ----------

create or replace function public.lead_writer_config()
returns jsonb language sql stable security definer
set search_path = public, pg_catalog as $fn$
  select jsonb_build_object(
    'models', coalesce((select jsonb_object_agg(role, chain) from (
        select role, jsonb_agg(jsonb_build_object('model', model, 'rpd', rpd, 'gap_ms', gap_ms, 'temperature', temperature, 'key_secret', key_secret)
                               order by priority) as chain
          from public.outreach_model where active and role like 'lead\_%' group by role) m), '{}'::jsonb),
    'prompts', coalesce((select jsonb_object_agg(key, jsonb_build_object('body', body, 'temperature', temperature))
                           from public.prospect_prompt where key like 'lead\_%'), '{}'::jsonb),
    'settings', coalesce((select jsonb_object_agg(key, value) from public.prospect_setting
                           where key like 'writer\_%' or key in ('user_agent', 'fetch_timeout_ms', 'claim_ttl_seconds', 'max_attempts')), '{}'::jsonb))
$fn$;

-- One draft with the company it is about: what the function works on.
create or replace function public.lead_writer_row(p_id uuid)
returns jsonb language sql stable security definer
set search_path = public, pg_catalog as $fn$
  select to_jsonb(d) || jsonb_build_object('candidate', jsonb_build_object(
           'id', c.id, 'company_number', c.company_number, 'company_name', c.company_name, 'company_type', c.company_type,
           'website', c.website, 'incorporated_on', c.incorporated_on, 'sic_codes', c.sic_codes, 'town', c.town,
           'lead_score', c.lead_score, 'services', c.services, 'state', c.state, 'target', t.name))
    from public.lead_draft d join public.prospect_candidate c on c.id = d.candidate_id
    left join public.prospect_target t on t.id = c.target_id
   where d.id = p_id
$fn$;

create or replace function public.lead_writer_next()
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  v_id    uuid;
  v_min   integer := coalesce((select (value #>> '{}')::integer from public.prospect_setting where key = 'writer_min_score'), 40);
  v_since timestamptz := coalesce((select (value #>> '{}')::timestamptz from public.prospect_setting where key = 'writer_since'), '2026-12-09'::timestamptz);
  v_ttl   interval := make_interval(secs => coalesce((select (value #>> '{}')::integer from public.prospect_setting where key = 'claim_ttl_seconds'), 600));
  v_max   integer := coalesce((select (value #>> '{}')::integer from public.prospect_setting where key = 'max_attempts'), 3);
begin
  -- Companies the agents have just scored high enough come in.
  insert into public.lead_draft (candidate_id)
  select c.id from public.prospect_candidate c
   where c.status = 'scored' and coalesce(c.lead_score, 0) >= v_min and c.finished_at >= v_since
     and not exists (select 1 from public.lead_draft d where d.candidate_id = c.id)
   order by c.lead_score desc, c.finished_at
   limit 10
  on conflict (candidate_id) do nothing;

  select d.id into v_id from public.lead_draft d
   where d.stage <> 'done' and d.attempts < v_max and (d.claimed_at is null or d.claimed_at < now() - v_ttl)
   order by d.created_at
   limit 1 for update skip locked;
  if v_id is null then return null; end if;
  update public.lead_draft set claimed_at = now(), updated_at = now() where id = v_id;

  return public.lead_writer_row(v_id);
end
$fn$;

create or replace function public.lead_writer_save(p_id uuid, p_patch jsonb)
returns void language sql security definer
set search_path = public, pg_catalog as $fn$
  update public.lead_draft d set
    stage        = coalesce(p_patch ->> 'stage', d.stage),
    status       = coalesce(p_patch ->> 'status', d.status),
    priority     = coalesce(p_patch ->> 'priority', d.priority),
    rule         = coalesce(p_patch -> 'rule', d.rule),
    enrich       = coalesce(p_patch -> 'enrich', d.enrich),
    pack         = coalesce(p_patch -> 'pack', d.pack),
    qualify      = coalesce(p_patch -> 'qualify', d.qualify),
    recipient    = coalesce(p_patch -> 'recipient', d.recipient),
    drafts       = coalesce(p_patch -> 'drafts', d.drafts),
    subject      = coalesce(p_patch ->> 'subject', d.subject),
    body         = coalesce(p_patch ->> 'body', d.body),
    critic_total = coalesce((p_patch ->> 'critic_total')::integer, d.critic_total),
    models       = d.models || coalesce(p_patch -> 'models', '{}'::jsonb),
    attempts     = d.attempts + coalesce((p_patch ->> 'attempt')::integer, 0),
    error        = case when p_patch ? 'error' then p_patch ->> 'error' else d.error end,
    claimed_at   = case when coalesce((p_patch ->> 'release')::boolean, false) then null else d.claimed_at end,
    updated_at   = now()
  where d.id = p_id
$fn$;

-- ---------- the team's side ----------

create or replace function public.lead_writer_dashboard(p_limit integer default 300)
returns jsonb language sql stable security definer
set search_path = public, pg_catalog as $fn$
  select jsonb_build_object(
    'counts', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (
        select coalesce(priority, '-') || ':' || status as k, count(*) as n from public.lead_draft group by 1) x),
    'drafts', coalesce((select jsonb_agg(row order by sort_key, updated_at desc) from (
        select jsonb_build_object(
          'id', d.id, 'company', c.company_name, 'company_number', c.company_number, 'website', c.website,
          'target', t.name, 'agent_score', c.lead_score, 'services', c.services,
          'stage', d.stage, 'status', d.status, 'priority', d.priority, 'rule', d.rule,
          'qualify', d.qualify, 'pack', d.pack, 'recipient', d.recipient, 'subject', d.subject,
          'body', replace(coalesce(d.body, ''), '{first_name}', coalesce(d.recipient ->> 'first_name', 'there')),
          'drafts', d.drafts, 'critic_total', d.critic_total, 'models', d.models, 'error', d.error, 'updated_at', d.updated_at,
          'feedback', coalesce((select jsonb_agg(jsonb_build_object('about', f.about, 'verdict', f.verdict, 'comment', f.comment, 'at', f.created_at) order by f.created_at)
                                  from public.lead_feedback f where f.draft_id = d.id), '[]'::jsonb)) as row,
          array_position(array['P1', 'P2', 'P3', 'DQ'], d.priority) as sort_key, d.updated_at
        from public.lead_draft d join public.prospect_candidate c on c.id = d.candidate_id
        left join public.prospect_target t on t.id = c.target_id
        order by d.updated_at desc limit greatest(1, least(p_limit, 1000))) r), '[]'::jsonb))
$fn$;

create or replace function public.lead_feedback_add(p_draft uuid, p_about text, p_verdict text, p_comment text)
returns bigint language sql security definer
set search_path = public, pg_catalog as $fn$
  insert into public.lead_feedback (draft_id, about, verdict, comment)
  values (p_draft, p_about, nullif(p_verdict, ''), nullif(btrim(coalesce(p_comment, '')), ''))
  returning id
$fn$;

revoke all on function public.lead_writer_config(), public.lead_writer_next(), public.lead_writer_row(uuid), public.lead_writer_save(uuid, jsonb),
  public.lead_writer_dashboard(integer), public.lead_feedback_add(uuid, text, text, text) from anon, authenticated, public;
grant execute on function public.lead_writer_dashboard(integer), public.lead_feedback_add(uuid, text, text, text) to authenticated;

-- ---------- models: Gemini 3.8 Flash first, with thinking ----------
-- qualify spends the discovery project's Flash allowance (one call a
-- company, beside the sales pick); writing and critique spend the
-- writer's, which is what it is for.

insert into public.outreach_model (role, model, priority, rpd, gap_ms, key_secret, active, note) values
  ('lead_qualify', 'gemini-3.8-flash', 10, 20, 8000, 'GEMINI_DISCOVERY_API_KEY', true, 'lead writer: the triage, with thinking'),
  ('lead_qualify', 'gemini-3.7-flash', 12, 20, 8000, 'GEMINI_DISCOVERY_API_KEY', true, 'lead writer: a second Flash allowance'),
  ('lead_qualify', 'gemini-3.6-flash', 14, 20, 8000, 'GEMINI_DISCOVERY_API_KEY', true, 'lead writer: a third Flash allowance'),
  ('lead_qualify', 'gemini-3-flash-preview', 16, 20, 8000, 'GEMINI_DISCOVERY_API_KEY', true, 'lead writer: a fourth Flash allowance'),
  ('lead_qualify', 'gemini-flash-latest', 18, 20, 8000, 'GEMINI_DISCOVERY_API_KEY', true, 'lead writer: Google''s alias'),
  ('lead_email', 'gemini-3.8-flash', 10, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: the email, with thinking'),
  ('lead_email', 'gemini-3.7-flash', 12, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: a second Flash allowance'),
  ('lead_email', 'gemini-3.6-flash', 14, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: a third Flash allowance'),
  ('lead_email', 'gemini-3.5-flash', 16, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: a fourth Flash allowance'),
  ('lead_email', 'gemini-flash-latest', 18, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: Google''s alias'),
  ('lead_critic', 'gemini-3.8-flash', 10, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: the sales manager''s reading'),
  ('lead_critic', 'gemini-3.7-flash', 12, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: a second Flash allowance'),
  ('lead_critic', 'gemini-3.6-flash', 14, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: a third Flash allowance'),
  ('lead_critic', 'gemini-3.5-flash', 16, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: a fourth Flash allowance'),
  ('lead_critic', 'gemini-flash-latest', 18, 20, 6500, 'GEMINI_API_KEY', true, 'lead writer: Google''s alias')
on conflict (role, model) do nothing;

-- ---------- settings ----------

insert into public.prospect_setting (key, value, note) values
  ('writer_enabled', 'true', 'the lead writer qualifies and drafts for scored prospects; false stops it'),
  ('writer_min_score', '40', 'the agents'' agreed score a prospect needs before the lead writer spends a call on it'),
  ('writer_since', '"2026-12-09T00:00:00Z"', 'only prospects scored after this are taken (the old local leads are not)'),
  ('writer_thinking', '{"lead_qualify": "high", "lead_email": "high", "lead_critic": "medium"}', 'thinking level per role, for the Gemini 3 models'),
  ('writer_critic_rounds', '2', 'critiques per draft: 1 = critique, revise; 2 = critique, revise, critique again'),
  ('refuse_below_employees', '3', 'filed employees under this are refused before any agent (0 = off); 3 to 4 stay a caution')
on conflict (key) do nothing;

-- ---------- the prompts ----------

insert into public.prospect_prompt (key, temperature, body, note) values
('lead_qualify', 0.3, $p$You are the sales manager at n.abl, deciding which companies Alex emails this week and what about. n.abl builds AI for B2B sales teams in the UK: a sales co-pilot (account research before a call, call notes and the follow-up after it, the CRM updated), an agentic CRM that keeps itself up to date, a back-office agent (quotes, proposals, renewals, client reports), document AI (CVs, RFPs, tenders, questionnaires read and drafted) and fast replies to new inbound leads. Our only proof: Alex built an agentic CRM, reporting automation and an AI assistant for a 90-person sales team at HPE.

Who we want: a UK company that sells to other businesses, has people selling (or is hiring them), 5 to 150 staff, and a director who can say yes alone. Four niches show it most clearly: B2B SaaS (seed to Series B), IT services and managed service providers, tech recruitment agencies, and B2B marketing or lead-generation agencies. Others can fit.

You are given EVIDENCE: a numbered list of everything known about one company. Facts the research agents read on its website (with its own words), signals they agreed, open roles on its own jobs board, and lines from the company register. That is all that is true about them here. If it is not in the evidence, you do not know it, and you do not guess it into a fact.

Triage it the way a good sales manager triages a list. Rate each line strong, partial, miss or unknown, and cite evidence ids:
FIT
- sells_to_businesses: who are their customers?
- people_selling: sellers named, a sales team, a demo or "talk to sales" route, or selling roles open.
- size: 5 to 150 staff is the band. Filed headcount includes directors. Unknown is unknown, not small.
- decision_maker: a serving director we can write to.
INTENT
- trigger: a reason to talk now. A selling role open (posted in the last 45 days is strongest), new shares allotted, a new director, something new on their own site.
- timing: how fresh that is.

PRIORITY
- P1: fits, a trigger in the last 60 days, and a hook we can stand behind. Email this week.
- P2: fits and a hook we can stand behind, but no fresh trigger. Email; the hook carries it.
- P3: may fit, but nothing specific enough to write about yet. No email; wait for a signal.
- DQ: a hard disqualifier is in the evidence: sells only to consumers; nobody selling and no hiring; public sector; itself an AI or automation agency selling what we sell; dormant or not trading; over 250 staff. A software, IT or SaaS company is a customer, never a competitor.
Do not mark down for what you do not know. A company that sells software to businesses and has sales roles or a demo route is selling.

HOOKS: the reason a stranger reads past the first line. Give up to three, best first. A hook is:
- an observation only someone who looked at THIS company would make: the exact role they are hiring and how long it has been open, a phrase from their own page, the tool they run, the customers they name, a date on the register;
- joined to the problem it probably causes for the person we write to, said as an honest guess, in their world's words;
- something they would recognise as true in two seconds.
A hook is NOT: their sector ("as a SaaS company"), a compliment ("impressive growth"), their own product read back to them, or anything that would fit a hundred other companies. Strength 5: specific, recent, and the problem it implies is one we fix. Strength 1: it would fit anyone.

Also give: product (which of ours fits the best hook), angle (the problem in their words, one sentence), why_now (one sentence, or ""), reason (one sentence a busy founder would accept as why we picked them), risk (what would make an email to them land badly).

Answer with JSON only:
{
  "fit": {
    "sells_to_businesses": {"rating": "strong|partial|miss|unknown", "evidence": ["f1"], "note": "one line"},
    "people_selling": {"rating": "...", "evidence": [], "note": ""},
    "size": {"rating": "...", "evidence": [], "note": ""},
    "decision_maker": {"rating": "...", "evidence": [], "note": ""}
  },
  "intent": {
    "trigger": {"rating": "...", "evidence": [], "note": ""},
    "timing": {"rating": "...", "evidence": [], "note": ""}
  },
  "disqualifiers": [],
  "priority": "P1|P2|P3|DQ",
  "hooks": [{"observation": "the specific thing", "evidence": ["j1"], "problem": "what it probably causes, as a guess", "strength": 4}],
  "product": "", "angle": "", "why_now": "", "reason": "", "risk": ""
}$p$, 'lead writer: the sales manager''s triage'),

('lead_email', 0.7, $p$You write first cold emails for Alex, founder of n.abl (AI for B2B sales teams, UK). Alex writes like a person who knows their world, never like a sales tool. One busy person reads this on a phone, between two other things, and decides in two seconds whether it is worth a reply. They have seen a thousand AI-written emails this year and delete them on sight.

You are given the evidence about the company (numbered), the hook the sales manager chose with the problem it probably causes, the product that fits, and who you are writing to (by role only). Write {first_name} for their name. Use the short company name you are given, never with Ltd or Limited.

THE SHAPE: 50 to 90 words in the body.
1. "Hi {first_name}," then the hook, in one plain sentence: the specific thing about them, said the way a colleague would say it. Use their own words where you have them: the exact role title, their phrase, the tool. The fact itself is the opener.
2. An honest guess at what it probably causes, in one or two sentences, phrased as a guess, in the language of their job.
3. What we do about that, in their words, not ours. Add the one receipt only where it fits naturally: "I built the reporting automation and AI assistant for a 90-person sales team at HPE."
4. One question that is easy to say no to. Examples of the move, not lines to copy: "Would it be a bad idea to show you what that looks like for a team your size?" / "Is that already sorted, or worth a look?" / "Would it be unreasonable to try it on one of your own proposals?"

SUBJECT: 2 to 4 lower-case words about the hook, the way a colleague would title it: "your founding ae role", "the new data desk", "after the allotment". Never a pitch, never title case, never "re:".

THE OPENER IS EVERYTHING. Readers have learned the AI openers and delete them: "Saw you're hiring", "I noticed", "I came across", "Congrats on", "Hope you're well", "I was impressed by". Do not start with "Saw", "Noticed", "Congrats", "I" or "Hope". Start with the thing itself, for example "Two SDR roles and a RevOps lead on your jobs board since October." or "Your pricing page sends every plan above Starter to a call." Write the opener a human would write about THIS fact; do not reuse these examples.

RULES
- Plain British English: contractions, short words, about the reading age of a twelve-year-old. No hype.
- Be about them: more "you" and "your" than "I" and "we".
- Never praise them, never describe their own product back to them, never say "companies like yours" or "I speak to a lot of founders".
- A guess is phrased as a guess ("usually", "often", "the bit that tends to..."). Never state as fact what they feel, struggle with or plan.
- No number about them unless it is in the evidence. Our only numbers are the HPE ones: a 90-person sales team; 560 hours saved; $11.8m new revenue.
- Never: em dashes, exclamation marks, emojis, bold, links, more than one question mark; "I hope", "came across", "I noticed", "reaching out", "quick question", "following up", "touch base", "circle back", "I wanted to", "I'd love to"; leverage, streamline, seamless, game-changer, unlock, elevate, empower, robust, cutting-edge, revolutionise, supercharge, delve, landscape, synergy, transformative, harness, "in today's fast-paced", "not just X but Y", "it's not X, it's Y", three adjectives in a row.
- No sign-off and no footer: the template adds "Alex" and the opt-out.

WHEN REVISING: you get your last draft, the sales manager's critique and the linter's problems. Fix every problem and every edit; keep what was praised. Do not make it longer.

Answer with JSON only:
{"subject": "two to four words", "body": "Hi {first_name},\n\n...", "hook_used": "h1", "trigger": "the words in the body that carry the hook", "evidence": ["j1"]}$p$, 'lead writer: the first email, from the playbook'),

('lead_critic', 0.2, $p$You are a sales manager who has read ten thousand cold emails and replied to about twenty. You are reviewing a first email Alex is about to send to a stranger at a UK B2B company. You have the evidence about the company and the draft. Be blunt and specific. Your job is to stop a bad email going out and to make a good one better.

Read it as the recipient: on a phone, busy, thumb over delete, having seen a thousand AI-written emails this year. Then mark each from 1 to 5:
- specific: could this email go to another company with the name changed? 5 = only this company could receive it. 1 = anyone could.
- relevant: would the recipient recognise the problem guess as theirs, given the hook?
- human: does it read like a person who knows their world, or like an AI SDR tool? Mark down template openers ("Saw you're hiring", "I noticed", "Congrats on"), symmetrical sentences, filler, over-politeness, a pitch dressed as a question.
- brief: 50 to 90 words, one idea, read in fifteen seconds.
- easy_reply: one question, easy to say no to, no pressure, no meeting demanded.
- true: every claim about them is in the evidence, nothing invented or stretched, a guess phrased as a guess, numbers only from the evidence or the HPE proof (90-person sales team, 560 hours, $11.8m).

first_read: what the recipient thinks in the first two seconds, in their words.
spam_risk: what would make them delete it or mark it as spam, in one line.
verdict: "send" only if every mark is 4 or 5. "drop" if the hook itself is weak or untrue, so no edit can save it. Otherwise "revise".
edits: concrete changes, one line each, quoting what to change ("Open with the role title itself: ..."). None when the verdict is send.

Answer with JSON only:
{"scores": {"specific": 3, "relevant": 3, "human": 3, "brief": 3, "easy_reply": 3, "true": 3}, "first_read": "", "spam_risk": "", "verdict": "send|revise|drop", "edits": []}$p$, 'lead writer: the sales manager''s reading of a draft')
on conflict (key) do update set body = excluded.body, temperature = excluded.temperature, note = excluded.note, updated_at = now();

-- ---------- every five minutes, a minute after the lookup ----------
-- The same call as the prospector's, to the writer's URL: the cron
-- secret is read from the vault inside the job, never written here.
do $$
declare v_cmd text;
begin
  if to_regclass('cron.job') is null then return; end if;
  execute $q$select replace(command, '/functions/v1/lead-prospector', '/functions/v1/lead-writer') from cron.job
               where jobname = 'lead-prospector' and not exists (select 1 from cron.job where jobname = 'lead-writer')$q$ into v_cmd;
  if v_cmd is not null then
    perform cron.schedule('lead-writer', '4-59/5 * * * *', v_cmd);
  end if;
end
$$;
