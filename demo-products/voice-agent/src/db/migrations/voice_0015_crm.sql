-- The CRM demo (demo-products/crm) on the same keys as the receptionist. A
-- key whose products include 'crm' opens one CRM, shared by everyone who has
-- the code: the prospect shows it to their team by passing the code on. A
-- shared key (one link for many people) gives each person their own.
--
-- The practice data is never stored. The browser makes it from the seed, the
-- day it was made (anchor) and the settings it was made from (seed_config);
-- only what people change is kept, one row per record they changed, so a
-- busy demo is hundreds of rows, not the thousands it shows. Deleting the
-- workspace deletes its changes; deleting the key deletes both.

create sequence if not exists public.voice_crm_change_seq;

create table if not exists public.voice_crm_workspaces (
  id uuid primary key default gen_random_uuid(),
  key_id uuid not null references public.voice_demo_keys (id) on delete cascade,
  -- Shared keys: the person (a random id in their session cookie) it belongs to.
  owner_visitor text,
  -- What the scout read from their website (or a blank one), and the CRM's
  -- settings compiled from it: the base every change applies to.
  profile jsonb not null,
  config jsonb not null,
  seed bigint not null,
  anchor text not null check (anchor ~ '^\d{4}-\d{2}-\d{2}$'),
  seed_config jsonb,
  -- Goes up when the whole team's data is replaced (a reset, new data, the set-up
  -- finished again): every open page then loads afresh.
  generation integer not null default 1,
  setup text not null default 'todo' check (setup in ('todo', 'done', 'skipped')),
  -- A website read in progress or done: { url, status, stage, error, at }.
  scan jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Shared keys' demos end a while after they start; null follows the key.
  expires_at timestamptz
);
create unique index if not exists voice_crm_workspaces_owner_idx on public.voice_crm_workspaces (key_id, coalesce(owner_visitor, ''));
create index if not exists voice_crm_workspaces_expires_idx on public.voice_crm_workspaces (expires_at) where expires_at is not null;

-- One row per record changed: k is 'config' or '<kind>:<id>', v the record
-- (null when deleted), t the browser's time of the change, by_name who made it.
-- seq orders every change, so an open page asks only for what is newer.
create table if not exists public.voice_crm_changes (
  workspace_id uuid not null references public.voice_crm_workspaces (id) on delete cascade,
  k text not null check (length(k) <= 120),
  v jsonb,
  t bigint not null,
  by_name text,
  seq bigint not null default nextval('public.voice_crm_change_seq'),
  at timestamptz not null default now(),
  primary key (workspace_id, k)
);
create index if not exists voice_crm_changes_seq_idx on public.voice_crm_changes (workspace_id, seq);

-- What prospects do in the CRM, beside what they do in the receptionist.
alter table public.voice_demo_usage drop constraint if exists voice_demo_usage_kind_check;
alter table public.voice_demo_usage add constraint voice_demo_usage_kind_check check (kind in (
  'opened', 'workspace_created', 'config_saved', 'scouted', 'started', 'reset', 'call', 'booking', 'order', 'menu_draft', 'faq_draft', 'staff_action',
  'crm_opened', 'crm_setup', 'crm_scouted', 'crm_reset', 'crm_changes', 'crm_ai'
));

-- Which products a key opens.
alter table public.voice_demo_keys drop constraint if exists voice_demo_keys_products_check;
alter table public.voice_demo_keys add constraint voice_demo_keys_products_check
  check (cardinality(products) >= 1 and products <@ array['reception', 'crm']::text[]);

alter table public.voice_crm_workspaces enable row level security;
alter table public.voice_crm_changes enable row level security;
