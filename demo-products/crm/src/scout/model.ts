// The scout's one model call, optional: when a Gemini key and a model list
// are set (.env.example), a digest of the pages read (at most about 4,000
// tokens) becomes what the business sells and at what price, who it sells to,
// how it writes, and what its policies say. The model fills only gaps and is
// told to state only what the pages say. Without a key the scout's code-only
// reading stands. Same free-tier setup as the voice agent (its D13).

import { NICHES } from '../shared/niches/index.ts';
import type { PolicyKind, PresetId } from '../shared/types.ts';

export interface ModelOut {
  name: string;
  tagline: string;
  summary: string;
  audience: string;
  industry: PresetId;
  /** The niche within the industry, by id: "styling" for a venue stylist. */
  niche?: string;
  tone: string;
  offering: { name: string; description: string; price_text: string; category: string }[];
  policies: { kind: PolicyKind; summary: string }[];
  faqs: { q: string; a: string }[];
}

const S = { type: 'STRING' };
/** Each industry's niches, as the model chooses between them: "events: planner (Wedding and event planners), styling (Venue styling and decor)". */
const NICHE_HINT = [...new Set(NICHES.map((n) => n.preset))].map((p) => `${p}: ${NICHES.filter((n) => n.preset === p).map((n) => `${n.id} (${n.label})`).join(', ')}`).join('; ');
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: S,
    tagline: { type: 'STRING', description: 'Their own one-line description, as on the site. Empty if none.' },
    summary: { type: 'STRING', description: 'One sentence: what they do and for whom, in their terms.' },
    audience: { type: 'STRING', description: 'Who they sell to, in under 8 words, e.g. "UK accountancy and law firms".' },
    industry: { type: 'STRING', enum: ['saas', 'msp', 'recruitment', 'agency', 'hospitality', 'events', 'realestate', 'services'], description: 'saas: sells software; msp: IT services or managed IT; recruitment: a recruitment agency; agency: a marketing, creative or lead-generation agency; hospitality: a hotel, a wedding or event venue, or a restaurant; events: a wedding or event planner, venue stylist, marquee or furniture hire firm, AV and production company or event caterer; realestate: an estate agent, letting agent or property manager; services: anything else.' },
    niche: { type: 'STRING', description: `Within the industry chosen, the closest niche id. ${NICHE_HINT}` },
    tone: { type: 'STRING', description: 'How the site writes, in three or four plain words, e.g. "plain, warm, confident".' },
    offering: {
      type: 'ARRAY',
      description: 'What they sell: plans, packages, products or services, at most 8.',
      items: { type: 'OBJECT', properties: { name: S, description: { type: 'STRING', description: 'Under 15 words.' }, price_text: { type: 'STRING', description: 'The price exactly as written with what it is per, e.g. "£49 per user per month". Empty if the pages give none.' }, category: S }, required: ['name', 'price_text'] },
    },
    policies: {
      type: 'ARRAY',
      items: { type: 'OBJECT', properties: { kind: { type: 'STRING', enum: ['terms', 'privacy', 'refunds', 'cancellation', 'sla', 'delivery', 'payment', 'warranty', 'complaints', 'security', 'other'] }, summary: { type: 'STRING', description: 'What it says that a customer would ask about (notice periods, refunds, response times), under 30 words.' } }, required: ['kind', 'summary'] },
    },
    faqs: { type: 'ARRAY', items: { type: 'OBJECT', properties: { q: S, a: S }, required: ['q', 'a'] } },
  },
  required: ['name', 'summary', 'industry', 'offering', 'policies', 'faqs'],
};

const RULES = 'Use ONLY what these pages state. Never invent prices, products, policies or customers. Leave a field empty when the pages do not say.';

/** A key and the models to try in order. The demo server passes its own; the CLI reads .env.local. */
export interface ModelConfig {
  key: string;
  models: string[];
}

function fromEnv(): ModelConfig {
  return {
    key: process.env.GEMINI_API_KEY_SCOUT || process.env.GEMINI_API_KEY || '',
    models: (process.env.TEXT_MODELS ?? '').split(',').map((m) => m.trim()).filter(Boolean),
  };
}

export function modelConfigured(conf: ModelConfig = fromEnv()): boolean {
  return Boolean(conf.key && conf.models.length);
}

export async function askProfile(digest: string, conf: ModelConfig = fromEnv()): Promise<ModelOut> {
  const { key, models } = conf;
  if (!key || !models.length) throw new Error('No model configured.');
  const prompt = `A UK business's website, read for a demo of a CRM set up for them. ${RULES}\nFAQs: questions a customer asks that these pages answer, in their words, at most eight.\n\n${digest}`;
  let last: Error | null = null;
  for (const model of models) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1, responseMimeType: 'application/json', responseSchema: SCHEMA } }),
        signal: AbortSignal.timeout(90000),
      });
      if (!res.ok) {
        last = new Error(`HTTP ${res.status}`);
        if (res.status === 404 || res.status === 429 || res.status >= 500) continue;
        throw last;
      }
      const json = (await res.json()) as any;
      const text = (json.candidates?.[0]?.content?.parts ?? []).filter((p: any) => typeof p.text === 'string' && !p.thought).map((p: any) => p.text).join('');
      return JSON.parse(text) as ModelOut;
    } catch (err) {
      last = err as Error;
    }
  }
  throw last ?? new Error('No model answered.');
}
