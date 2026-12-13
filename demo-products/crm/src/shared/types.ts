// The shapes everything shares: what the scout found about a business, the
// CRM's configuration, and the records the demo fills it with. Pure types,
// imported by the scout and CLI (Node) and by the web app (the browser).

export type PresetId = 'saas' | 'msp' | 'recruitment' | 'agency' | 'services';

/** Where a value came from, so the demo can say "from your website" or "an example: check it". */
export type Source = 'website' | 'guessed' | 'example' | 'edited';

export interface Theme {
  accent: string | null;
  primary: string | null;
  background: string | null;
  font_heading: string | null;
  font_body: string | null;
  /** The site loads these from Google Fonts, so the demo can load the same font. */
  heading_google?: boolean;
  body_google?: boolean;
}

export type PriceUnit = 'month' | 'year' | 'user_month' | 'one_off' | 'hour' | 'day' | 'project' | null;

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

export interface Stage {
  id: string;
  label: string;
  /** Per cent. */
  probability: number;
  kind: 'open' | 'won' | 'lost';
}

export interface CustomField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'date';
  options?: string[];
  on: 'deal' | 'contact';
}

export interface Member {
  id: string;
  name: string;
  role: string;
  colour: string;
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unit: PriceUnit;
  category: string | null;
  source: Source;
}

export interface AgentSettings {
  chaser: { on: boolean; quiet_days: number };
  hygiene: { on: boolean; stuck_days: number };
  logger: { on: boolean };
  scorer: { on: boolean };
  briefing: { on: boolean };
}

export interface BrandSettings {
  strength: 'subtle' | 'balanced' | 'bold';
  mode: 'auto' | 'light' | 'dark';
  show_logo: boolean;
  accent: string | null;
  primary: string | null;
  font_heading: string | null;
}

export interface CrmConfig {
  preset: PresetId;
  currency: 'GBP';
  terms: { deal: string; deals: string; company: string; companies: string; contact: string; contacts: string; value: string };
  stages: Stage[];
  sources: string[];
  lost_reasons: string[];
  fields: CustomField[];
  team: Member[];
  /** The signed-in person in the demo: one of team. */
  me: string;
  products: Product[];
  agents: AgentSettings;
  brand: BrandSettings;
  /** Who a good customer is, for lead scoring. */
  icp: { sectors: string[]; min_staff: number; max_staff: number };
}

// ── Records ──────────────────────────────────────────────────────────────

export interface Company {
  id: string;
  name: string;
  domain: string;
  sector: string;
  staff: number;
  town: string;
  owner: string;
  source: string;
  created: string;
  notes: string;
}

export interface Contact {
  id: string;
  company: string;
  first: string;
  last: string;
  title: string;
  email: string;
  phone: string;
  owner: string;
  created: string;
  custom: Record<string, string | number>;
}

export interface LineItem {
  product: string;
  qty: number;
  price: number;
}

export interface Deal {
  id: string;
  name: string;
  company: string;
  contact: string;
  owner: string;
  stage: string;
  value: number;
  close: string;
  created: string;
  stage_since: string;
  source: string;
  next_step: string;
  next_date: string | null;
  lost_reason: string | null;
  items: LineItem[];
  custom: Record<string, string | number>;
}

export type ActivityKind = 'call' | 'email' | 'meeting' | 'note' | 'stage' | 'agent';

export interface Activity {
  id: string;
  kind: ActivityKind;
  at: string;
  /** A member id, or "agent:<name>". */
  by: string;
  company: string | null;
  contact: string | null;
  deal: string | null;
  subject: string;
  body: string;
  direction?: 'in' | 'out';
  minutes?: number;
}

export interface Task {
  id: string;
  title: string;
  due: string;
  done: boolean;
  owner: string;
  deal: string | null;
  contact: string | null;
  by_agent: string | null;
}

export type AgentName = 'chaser' | 'hygiene' | 'logger' | 'copilot' | 'briefing';

/** Something an agent wants to do and waits for a person to approve. */
export interface Approval {
  id: string;
  agent: AgentName;
  kind: 'send_email' | 'move_stage' | 'set_close' | 'create_task' | 'set_next_step';
  deal: string | null;
  contact: string | null;
  title: string;
  why: string;
  /** For an email: to, subject, body. For a change: the fields. */
  payload: Record<string, string | number | null>;
  created: string;
  status: 'pending' | 'approved' | 'dismissed';
  /** The draft came from the AI, not the template. */
  ai?: boolean;
}

export interface Data {
  companies: Company[];
  contacts: Contact[];
  deals: Deal[];
  activities: Activity[];
  tasks: Task[];
  approvals: Approval[];
}

export type Kind = keyof Data;

/** One prospect's demo, as the door fetches it: w/<id>.json. */
export interface WorkspaceFile {
  v: 1;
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
