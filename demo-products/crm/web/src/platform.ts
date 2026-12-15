// What the page can borrow from where it runs. As a claude.ai artifact it can
// ask Claude (sample: the AI layer and the Copilot's tools) and keep each
// visitor's changes (db, under their own private path). On n.abl's demo
// service (hosted.ts) the server does both: Gemini answers through the same
// sample shape, and the team's changes are kept there. Anywhere else, or for
// a visitor who is not signed in, both are absent: the CRM still works, its
// agents fall back to their rules and templates, and changes stay in this
// browser. Every capability is optional by design.

import { HOSTED, hostedSample } from './hosted.ts';

type Namespace = any;

interface ClaudeHost {
  use(name: string): Promise<Namespace | null>;
}

const host = (): ClaudeHost | null => ((window as unknown as { claude?: ClaudeHost }).claude ?? null);

function capability(name: string, waitMs = 0): Promise<Namespace | null> {
  const h = host();
  if (!h?.use) return Promise.resolve(null);
  const p = h.use(name).catch(() => null);
  if (!waitMs) return p;
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), waitMs))]);
}

let samplePromise: Promise<Namespace | null> | null = null;
let hostedAi: ((on: boolean) => void) | null = null;
/** Claude, if this view can ask it (on the demo service, the server's AI once it says it has one). Resolves late, or null. */
export function getSample(): Promise<Namespace | null> {
  samplePromise ??= HOSTED ? new Promise((resolve) => (hostedAi = (on) => resolve(on ? hostedSample() : null))) : capability('sample');
  return samplePromise;
}
/** The demo service says whether its AI is switched on, once the workspace has loaded. */
export function setHostedAi(on: boolean) {
  void getSample();
  hostedAi?.(on);
}

let dbPromise: Promise<{ db: Namespace; uid: string } | null> | null = null;
/** The visitor's private storage: data/users/<their id>/..., or null. */
export function getDb(): Promise<{ db: Namespace; uid: string } | null> {
  if (HOSTED) return Promise.resolve(null);
  dbPromise ??= (async () => {
    const [db, user] = await Promise.all([capability('db'), capability('user')]);
    if (!db || !user?.id) return null;
    const uid = await user.id().catch(() => null);
    return uid ? { db, uid: String(uid) } : null;
  })();
  return dbPromise;
}

export interface AiError {
  code: string;
  message: string;
  /** From the demo service, whose message says what happened in its own words. */
  hosted?: boolean;
  /** What streamed before the failure, which may stay on screen. */
  text?: string;
  reason?: string;
}

export const isAiError = (e: unknown): e is AiError => Boolean(e && typeof e === 'object' && 'code' in (e as object));

export function aiErrorText(e: unknown): string {
  // The demo service's own words: they name what happened there, not Claude.
  if (isAiError(e) && (e as { hosted?: boolean }).hosted) return e.message || 'The AI could not answer just now.';
  if (isAiError(e)) {
    if (e.code === 'not_granted') return 'The AI was not allowed in this view, so the CRM carries on with its rules and templates. Nothing was changed.';
    if (e.code === 'sampling_disabled') return 'Claude is not available on this account, so the CRM carries on with its rules and templates.';
    if (e.code === 'rate_limited') return e.reason === 'usage_limit' ? 'You have reached your Claude usage limit for now. The CRM still works without the AI.' : 'The AI is busy for a moment. Try again in a minute.';
    if (e.code === 'session_expired') return 'Sign in to Claude again to use the AI.';
    if (e.code === 'refused') return 'The AI would not answer that. Try asking another way.';
    if (e.code === 'invalid_json' || e.code === 'empty_completion') return 'The AI did not give a usable answer. Try again.';
    return e.message || 'The AI could not answer just now.';
  }
  return (e as Error)?.message || 'The AI could not answer just now.';
}
