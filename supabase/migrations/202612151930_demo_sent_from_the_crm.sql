-- Send demo: a lead can be sent a private demo code for the CRM or the
-- receptionist at nabl.agency/demo (demo-products/). The demo server issues
-- the code; the demo-keys function stores which code a lead has and, when
-- the team looks, what the prospect has done with it.
--
-- Following business/07-crm/pipeline-stages.md §2, the new stage goes in four
-- places in one change: this CHECK, STAGES and AFTER_CONTACT in
-- src/pages/Crm.jsx, and a badge colour in src/styles/crm.css. It sits
-- between Replied and Meeting Scheduled (DEMO-SERVICE-PLAN.md §9.1). It is not
-- in REPLIED_ON: a demo can be the first approach.
--
-- Safe to run twice, and safe before the CRM code that uses it is live:
-- nothing else writes 'Demo Sent' or the demo_ columns.

alter table public.sales_leads drop constraint if exists sales_leads_status_check;
alter table public.sales_leads add constraint sales_leads_status_check check (status in (
  'New Lead',
  'Researching',
  'Ready To Contact',
  'Contacted',
  'Follow Up Required',
  'Replied',
  'Demo Sent',
  'Meeting Scheduled',
  'Proposal Sent',
  'Won',
  'Lost'
));

-- Written only by the demo-keys function, with the service role. The CRM's
-- own save leaves them alone because leadToRow does not name them, so a stale
-- tab cannot wipe what the prospect did.
alter table public.sales_leads
  add column if not exists demo_key_id uuid,
  add column if not exists demo_product text,
  add column if not exists demo_key_prefix text,
  add column if not exists demo_sent_at timestamptz,
  add column if not exists demo_expires_at timestamptz,
  add column if not exists demo_first_opened_at timestamptz,
  add column if not exists demo_last_used_at timestamptz,
  add column if not exists demo_summary jsonb;

comment on column public.sales_leads.demo_key_id is
  'The code''s id on the demo server (voice_demo_keys.id in the demo project). The code itself is never stored here.';
comment on column public.sales_leads.demo_product is
  'Which demos the code opens, comma-separated: crm, reception.';
comment on column public.sales_leads.demo_key_prefix is
  'The code''s first four characters, so the team can tell codes apart.';
comment on column public.sales_leads.demo_summary is
  'What the prospect has done with the demo, as of the last check: counts and the business it was built for, never their data.';
