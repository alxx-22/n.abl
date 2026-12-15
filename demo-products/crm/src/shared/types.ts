// The shapes everything shares: what the scout found about a business, the
// CRM's configuration, and the records the demo fills it with. Pure types,
// imported by the scout and CLI (Node) and by the web app (the browser).

export type PresetId = 'saas' | 'msp' | 'recruitment' | 'agency' | 'hospitality' | 'events' | 'realestate' | 'services';

/** Where a value came from, so the demo can say "from your website" or "an example: check it". */
export type Source = 'website' | 'guessed' | 'example' | 'edited';

export interface Theme {
  accent: string | null;
  primary: string | null;
  /** The page's own ground: light or dark, it decides the CRM's mode. */
  background: string | null;
  font_heading: string | null;
  font_body: string | null;
  /** The site loads these from Google Fonts, so the demo can load the same font. */
  heading_google?: boolean;
  body_google?: boolean;
  /** Other strong colours the site uses, most used first: the mesh behind the glass. */
  palette?: string[];
}

/** `item` is a price for each thing hired or made: a chair, a table, a centrepiece. */
export type PriceUnit = 'month' | 'year' | 'user_month' | 'one_off' | 'hour' | 'day' | 'project' | 'night' | 'person' | 'item' | null;

export interface Offering {
  name: string;
  description: string | null;
  /** As the site writes it: "£49 per user / month", "from £1,200". */
  price_text: string | null;
  /** Pounds, the lowest stated price; null when the site gives none. */
  price: number | null;
  unit: PriceUnit;
  category: string | null;
  source: Source;
  url?: string | null;
}

export type PolicyKind =
  | 'terms' | 'privacy' | 'refunds' | 'cancellation' | 'sla' | 'delivery' | 'payment'
  | 'warranty' | 'complaints' | 'cookies' | 'accessibility' | 'security' | 'modern_slavery' | 'other';

export interface Policy {
  kind: PolicyKind;
  title: string;
  url: string | null;
  /** A line or two on what it says, only where the page says it. */
  summary: string | null;
  source: Source;
}

export interface BrandProfile {
  site: string | null;
  url: string | null;
  scanned_at: string | null;
  name: string;
  tagline: string | null;
  description: string | null;
  /** A data: URL, so it renders inside an artifact. */
  logo: string | null;
  address: string | null;
  town: string | null;
  phone: string | null;
  email: string | null;
  company_number: string | null;
  socials: { kind: string; url: string }[];
  theme: Theme | null;
  industry: PresetId;
  industry_signals: string[];
  /** The niche within that kind of business ("venue styling"), and the site's words that showed it. Older profiles have none. */
  niche?: string | null;
  niche_signals?: string[];
  /** Who they sell to, in a few words: "UK accountancy firms". */
  audience: string | null;
  offering: Offering[];
  pricing_url: string | null;
  policies: Policy[];
  faqs: { q: string; a: string }[];
  /** How they write: "plain, warm, confident". Feeds the AI's drafts. */
  tone: string | null;
  /** Tools their site shows they use (HubSpot, Calendly, Stripe…). */
  tools_seen: string[];
  /** What the scout could not do, in plain words. */
  notes: string[];
  pages_read: string[];
}

// ── Configuration ────────────────────────────────────────────────────────

export interface Stage {
  id: string;
  label: string;
  /** Per cent. */
  probability: number;
  kind: 'open' | 'won' | 'lost';
}

export interface Pipeline {
  id: string;
  label: string;
  /** new: winning new business; renewal: keeping customers; project: delivery after the sale. */
  kind: 'new' | 'renewal' | 'project';
  stages: Stage[];
}

export interface TicketStage {
  id: string;
  label: string;
  kind: 'open' | 'waiting' | 'closed';
}

export type ObjectType = 'contacts' | 'companies' | 'deals' | 'tickets';

export type PropType = 'text' | 'textarea' | 'number' | 'currency' | 'percent' | 'date' | 'select' | 'multi' | 'checkbox' | 'email' | 'phone' | 'owner';

/** A property of a record. System ones are defined in shared/objects.ts; custom ones live in the config. */
export interface PropDef {
  id: string;
  label: string;
  type: PropType;
  options?: string[];
  group: string;
  custom?: boolean;
  readonly?: boolean;
  required?: boolean;
  description?: string;
}

export type Lifecycle = 'subscriber' | 'lead' | 'mql' | 'sql' | 'opportunity' | 'customer' | 'evangelist' | 'other';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type AgentMode = 'suggest' | 'auto';

export interface Member {
  id: string;
  name: string;
  role: string;
  colour: string;
  team: string;
  permission: 'admin' | 'sales' | 'service' | 'marketing' | 'viewer';
  /** Revenue target a quarter, in pounds; 0 for people without one. */
  quota: number;
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unit: PriceUnit;
  category: string | null;
  source: Source;
  sku?: string;
  active?: boolean;
  /** The website wrote "from £2,950": the least it costs, not a fixed price. */
  from?: boolean;
}

export interface ScoreRule {
  id: string;
  label: string;
  points: number;
  on: boolean;
}

export interface AgentSettings {
  chaser: { on: boolean; mode: AgentMode; quiet_days: number };
  hygiene: { on: boolean; mode: AgentMode; stuck_days: number };
  qualifier: { on: boolean; mode: AgentMode; assign: 'round_robin' | 'me' };
  triage: { on: boolean; mode: AgentMode };
  renewals: { on: boolean; mode: AgentMode; days: number };
  steward: { on: boolean; mode: AgentMode };
  coach: { on: boolean; mode: AgentMode };
  logger: { on: boolean; mode: AgentMode };
  prep: { on: boolean; mode: AgentMode };
  forecaster: { on: boolean; mode: AgentMode };
}

export interface BrandSettings {
  /** site: light or dark as the business's own website is; viewer: as the person's device is. */
  theme: 'site' | 'light' | 'dark' | 'viewer';
  glass: 'frosted' | 'clear' | 'solid';
  backdrop: 'mesh' | 'aurora' | 'plain';
  strength: 'subtle' | 'balanced' | 'bold';
  density: 'comfortable' | 'compact';
  radius: 'soft' | 'round' | 'square';
  show_logo: boolean;
  accent: string | null;
  primary: string | null;
  font_heading: string | null;
}

export interface Terms {
  deal: string;
  deals: string;
  company: string;
  companies: string;
  contact: string;
  contacts: string;
  value: string;
  /** What the company record's sector is called: "Client type" where most clients are people. */
  sector?: string;
  /** What a customer is worth a year, and when it comes up again: "Fees a year", "Tenancy renewal". */
  annual?: string;
  renewal?: string;
}

export interface CrmConfig {
  v: 2;
  preset: PresetId;
  /** The niche within the kind of business, which shapes its stages, words, products and demo data. Older configs have none. */
  niche?: string | null;
  currency: 'GBP';
  terms: Terms;
  /** Deal pipelines; the first is the main one. */
  pipelines: Pipeline[];
  ticket_stages: TicketStage[];
  lifecycle_labels: Record<Lifecycle, string>;
  lead_statuses: string[];
  sources: string[];
  lost_reasons: string[];
  competitors: string[];
  /** Custom properties, per object. */
  properties: Record<ObjectType, PropDef[]>;
  team: Member[];
  teams: string[];
  /** The signed-in person in the demo: one of team. */
  me: string;
  products: Product[];
  tax_pct: number;
  quotes: { terms: string; valid_days: number; footer: string; max_discount: number };
  service: { categories: string[]; sla: Record<Priority, { first_hours: number; resolve_hours: number }>; hours: string; csat: boolean };
  scoring: { fit: ScoreRule[]; engagement: ScoreRule[]; mql: number; sql: number };
  agents: AgentSettings;
  ai: { on: boolean; voice: string; tier: 'quick' | 'default'; never_send: true; show_reasons: boolean };
  brand: BrandSettings;
  /** Who a good customer is, for lead scoring. */
  icp: { sectors: string[]; min_staff: number; max_staff: number; titles: string[] };
  integrations: Record<string, boolean>;
  notifications: Record<string, boolean>;
  modules: { service: boolean; marketing: boolean; quotes: boolean; sequences: boolean; renewals: boolean };
  volume: 'light' | 'standard' | 'busy';
  /** Month the financial year starts, 1 to 12. */
  fiscal_start: number;
}

// ── Records ──────────────────────────────────────────────────────────────

export type Value = string | number | boolean | string[] | null;
export type Custom = Record<string, Value>;

export interface Company {
  id: string;
  name: string;
  domain: string;
  sector: string;
  staff: number;
  town: string;
  phone: string;
  owner: string | null;
  source: string;
  created: string;
  notes: string;
  lifecycle: Lifecycle;
  type: 'prospect' | 'customer' | 'partner' | 'churned';
  tier: 'A' | 'B' | 'C';
  /** What a customer pays a year; 0 for prospects. */
  arr: number;
  renewal: string | null;
  nps: number | null;
  tags: string[];
  custom: Custom;
  /** A person or household rather than a firm: a vendor, a landlord, a couple booking a wedding. No web address or staff. */
  private?: boolean;
}

export interface Contact {
  id: string;
  company: string | null;
  first: string;
  last: string;
  title: string;
  email: string;
  phone: string;
  owner: string | null;
  created: string;
  lifecycle: Lifecycle;
  lead_status: string | null;
  source: string;
  form: string | null;
  campaign: string | null;
  opt_in: boolean;
  tags: string[];
  custom: Custom;
}

export interface LineItem {
  product: string;
  qty: number;
  price: number;
  /** Per cent off this line. */
  discount?: number;
}

export type Forecast = 'pipeline' | 'best_case' | 'commit' | 'omitted';

export interface Deal {
  id: string;
  name: string;
  pipeline: string;
  stage: string;
  company: string;
  contact: string;
  /** The buying group: who is involved and how. Includes the main contact. */
  buyers: { id: string; role: string }[];
  owner: string;
  value: number;
  close: string;
  created: string;
  stage_since: string;
  source: string;
  type: 'new' | 'expansion' | 'renewal';
  /** null: worked out from the stage. */
  forecast: Forecast | null;
  priority: 'low' | 'medium' | 'high';
  competitors: string[];
  campaign: string | null;
  next_step: string;
  next_date: string | null;
  lost_reason: string | null;
  items: LineItem[];
  custom: Custom;
}

export type ActivityKind = 'call' | 'email' | 'meeting' | 'note' | 'stage' | 'agent' | 'workflow' | 'form' | 'sequence' | 'quote' | 'ticket';

export interface Activity {
  id: string;
  kind: ActivityKind;
  at: string;
  /** A member id, "agent:<name>" or "workflow:<id>". */
  by: string;
  company: string | null;
  contact: string | null;
  deal: string | null;
  ticket?: string | null;
  subject: string;
  body: string;
  direction?: 'in' | 'out';
  minutes?: number;
  /** For an email: opened, clicked, replied. */
  opened?: boolean;
}

export interface Task {
  id: string;
  title: string;
  due: string;
  done: boolean;
  owner: string;
  kind: 'todo' | 'call' | 'email' | 'linkedin';
  priority: 'low' | 'medium' | 'high';
  deal: string | null;
  contact: string | null;
  company: string | null;
  ticket: string | null;
  by_agent: string | null;
  notes?: string;
}

export interface Message {
  id: string;
  at: string;
  /** them: the customer; us: a reply; note: an internal note. */
  from: 'them' | 'us' | 'note';
  /** A member id, a contact id or "agent:<name>". */
  by: string;
  body: string;
  ai?: boolean;
  /** Written in the demo: the live CRM sends it, here it went nowhere. */
  demo?: boolean;
}

export type Channel = 'email' | 'chat' | 'phone' | 'form' | 'portal';

export interface Ticket {
  id: string;
  number: number;
  subject: string;
  company: string | null;
  contact: string | null;
  owner: string | null;
  stage: string;
  priority: Priority;
  category: string;
  channel: Channel;
  created: string;
  updated: string;
  first_response: string | null;
  closed: string | null;
  /** When the first reply is due, by the SLA for its priority. */
  sla_due: string;
  csat: number | null;
  messages: Message[];
  tags: string[];
  custom: Custom;
}

export interface Conversation {
  id: string;
  channel: 'email' | 'chat' | 'form';
  subject: string;
  name: string;
  email: string;
  contact: string | null;
  company: string | null;
  owner: string | null;
  status: 'open' | 'snoozed' | 'closed';
  created: string;
  updated: string;
  read: boolean;
  messages: Message[];
  ticket: string | null;
  deal: string | null;
  form: string | null;
}

export interface Meeting {
  id: string;
  title: string;
  start: string;
  minutes: number;
  kind: 'discovery' | 'demo' | 'proposal' | 'review' | 'onboarding' | 'qbr' | 'call';
  where: 'video' | 'phone' | 'onsite';
  contact: string | null;
  company: string | null;
  deal: string | null;
  owner: string;
  status: 'scheduled' | 'done' | 'no_show' | 'cancelled';
  outcome: string | null;
}

export interface Quote {
  id: string;
  number: string;
  deal: string;
  contact: string | null;
  owner: string;
  title: string;
  status: 'draft' | 'sent' | 'viewed' | 'accepted' | 'declined' | 'expired';
  created: string;
  expires: string;
  items: LineItem[];
  discount_pct: number;
  tax_pct: number;
  terms: string;
  notes: string;
}

export interface SeqStep {
  id: string;
  kind: 'email' | 'call' | 'linkedin' | 'task';
  /** Days after the step before. */
  wait: number;
  subject: string;
  body: string;
  /** An email the live CRM sends on its own; otherwise a task for the rep. */
  auto: boolean;
}

export interface Sequence {
  id: string;
  name: string;
  goal: string;
  owner: string;
  steps: SeqStep[];
  on: boolean;
  created: string;
  ai: boolean;
}

export interface Enrollment {
  id: string;
  sequence: string;
  contact: string;
  /** Index of the next step. */
  step: number;
  status: 'active' | 'paused' | 'replied' | 'booked' | 'finished' | 'unenrolled' | 'bounced';
  started: string;
  updated: string;
  opened: number;
  clicked: number;
  by: string;
}

export type TriggerKind = 'created' | 'stage_is' | 'property_is' | 'no_activity' | 'form_submitted' | 'score_above' | 'renewal_within';

export interface Trigger {
  kind: TriggerKind;
  /** stage_is: stage id; property_is: property id; form_submitted: form id. */
  key?: string;
  value?: string | number;
  pipeline?: string;
}

export type WfStepKind = 'create_task' | 'set_property' | 'assign' | 'notify' | 'enrol' | 'draft_email' | 'create_ticket' | 'create_deal' | 'wait' | 'branch';

export interface WfStep {
  id: string;
  kind: WfStepKind;
  /** create_task, notify, draft_email, create_ticket, create_deal: the text. */
  text?: string;
  /** set_property and branch: which property and value. */
  prop?: string;
  value?: string | number;
  /** wait: days; create_task: due in days. */
  days?: number;
  /** enrol: sequence id; assign: member id or "round_robin"; create_deal: pipeline id. */
  target?: string;
  /** branch: steps when the condition holds, and when it does not. */
  yes?: WfStep[];
  no?: WfStep[];
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  object: ObjectType;
  trigger: Trigger;
  steps: WfStep[];
  on: boolean;
  created: string;
  runs: number;
  last_run: string | null;
  ai: boolean;
}

export interface Campaign {
  id: string;
  name: string;
  status: 'planned' | 'live' | 'done';
  channels: string[];
  start: string;
  end: string;
  budget: number;
  spend: number;
  owner: string;
  goal: string;
  audience: string;
  reach: number;
  clicks: number;
}

export interface FormField {
  id: string;
  label: string;
  type: 'text' | 'email' | 'phone' | 'textarea' | 'select';
  required: boolean;
  options?: string[];
}

export interface FormDef {
  id: string;
  name: string;
  fields: FormField[];
  /** What a submission makes in the CRM. */
  creates: 'contact' | 'conversation' | 'ticket';
  views: number;
  live: boolean;
  created: string;
  campaign: string | null;
  thank_you: string;
}

export interface Article {
  id: string;
  title: string;
  body: string;
  category: string;
  status: 'published' | 'draft';
  source: Source;
  url: string | null;
  views: number;
  /** Per cent who said it helped. */
  helpful: number;
  updated: string;
}

export type FilterOp = 'is' | 'is_not' | 'contains' | 'gt' | 'lt' | 'empty' | 'not_empty' | 'next_days' | 'last_days' | 'older_days';

export interface Filter {
  prop: string;
  op: FilterOp;
  value?: Value;
}

export interface ListDef {
  id: string;
  name: string;
  object: ObjectType;
  filters: Filter[];
  created: string;
  owner: string;
  pinned: boolean;
}

export type ReportSource = 'deals' | 'contacts' | 'companies' | 'tickets' | 'activities' | 'meetings';

export interface ReportSpec {
  title: string;
  source: ReportSource;
  measure: 'count' | 'sum' | 'avg';
  /** The number summed or averaged: value, staff, minutes, arr, csat. */
  field?: string;
  /** What the bars are: stage, owner, source, month, week, sector, lifecycle, priority, category, kind, status, type, pipeline, channel. */
  group: string;
  filter?: { status?: 'open' | 'won' | 'lost' | 'any'; pipeline?: string; range?: '30d' | '90d' | '12m' | 'all'; owner?: string };
  chart: 'bar' | 'column' | 'line' | 'number' | 'table' | 'funnel';
  ai?: boolean;
  /** The question asked, when the AI built it. */
  question?: string;
}

export interface Widget {
  id: string;
  report: ReportSpec;
  /** Columns of a three-column grid. */
  size: 1 | 2 | 3;
}

export interface Dashboard {
  id: string;
  name: string;
  widgets: Widget[];
  owner: string;
  created: string;
}

export interface Goal {
  id: string;
  member: string;
  metric: 'revenue' | 'deals_won' | 'calls' | 'meetings';
  period: 'month' | 'quarter';
  target: number;
}

/** What an agent or workflow did, for their activity feeds. */
export interface Log {
  id: string;
  at: string;
  actor: string;
  action: string;
  object: ObjectType | 'conversations' | null;
  record: string | null;
  detail: string;
}

export type AgentName = 'chaser' | 'hygiene' | 'qualifier' | 'triage' | 'renewals' | 'steward' | 'coach' | 'logger' | 'prep' | 'forecaster' | 'copilot' | 'workflow';

export type ApprovalKind = 'send_email' | 'reply' | 'update' | 'create_task' | 'create_deal' | 'merge' | 'enrol';

/** Something an agent wants to do and waits for a person to approve. */
export interface Approval {
  id: string;
  agent: AgentName;
  kind: ApprovalKind;
  /** What it changes: an object and record, for update and merge. */
  object: ObjectType | 'conversations' | null;
  record: string | null;
  deal: string | null;
  contact: string | null;
  title: string;
  why: string;
  /**
   * send_email: to, subject, body. reply: body (record is the ticket or conversation).
   * update: patch. create_task: title, due. create_deal: name, value, pipeline, stage, company.
   * merge: keep, drop. enrol: sequence.
   */
  payload: Record<string, unknown>;
  created: string;
  status: 'pending' | 'approved' | 'dismissed';
  /** The draft came from the AI, not the template. */
  ai?: boolean;
  /** Low-risk changes an agent may make on its own when set to act. */
  risk: 'low' | 'high';
}

export interface Data {
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  activities: Activity[];
  tasks: Task[];
  approvals: Approval[];
  tickets: Ticket[];
  conversations: Conversation[];
  meetings: Meeting[];
  quotes: Quote[];
  sequences: Sequence[];
  enrollments: Enrollment[];
  workflows: Workflow[];
  campaigns: Campaign[];
  forms: FormDef[];
  articles: Article[];
  lists: ListDef[];
  dashboards: Dashboard[];
  goals: Goal[];
  logs: Log[];
}

export type Kind = keyof Data;

export const KINDS: Kind[] = ['companies', 'contacts', 'deals', 'activities', 'tasks', 'approvals', 'tickets', 'conversations', 'meetings', 'quotes', 'sequences', 'enrollments', 'workflows', 'campaigns', 'forms', 'articles', 'lists', 'dashboards', 'goals', 'logs'];

/** One prospect's demo, as the door fetches it: w/<id>.json. */
export interface WorkspaceFile {
  v: 2;
  id: string;
  kind: 'private' | 'shared' | 'sample';
  for: { name: string | null; company: string | null };
  issued: string;
  expires: string;
  key_prefix: string;
  profile: BrandProfile;
  config: CrmConfig;
  seed: number;
}
