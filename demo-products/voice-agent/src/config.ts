// Every setting, read once from the environment. See .env.example.

import { randomBytes } from 'node:crypto';
import { parseDemoCards, type DemoCard } from './domain/payments.ts';
import type { TeamAuth } from './server/team.ts';

/** The jobs that call Gemini. Each can have its own key (and so its own project and quota). */
export type GeminiJob = 'calls' | 'scout' | 'text';

export interface Config {
  /** The main key: every job uses it unless it has its own. */
  geminiApiKey: string;
  /**
   * A key per job: GEMINI_API_KEY_CALLS (live calls, voice previews, the
   * turn-taking listener), GEMINI_API_KEY_SCOUT (reading prospects' websites),
   * GEMINI_API_KEY_TEXT (summaries, menu and FAQ drafts). Each falls back to
   * GEMINI_API_KEY, so one key is enough until a job needs its own quota.
   */
  keys: Record<GeminiJob, string>;
  /** Primary first; the rest are fallbacks, tried in order if a session will not open. */
  liveModels: string[];
  /** Tried in order; see generateText(). */
  textModel: string[];
  callerModel: string;
  ttsModel: string;
  /** The parallel listener that gives the turn manager the caller's words; '' turns it off. */
  transcribeModel: string;
  databaseUrl: string | undefined;
  pgliteDir: string;
  port: number;
  publicBaseUrl: string | undefined;
  /** n.abl's own site login, which the team's side trusts in place of a password (server/team.ts). */
  teamAuth: TeamAuth;
  /** The team's side needs no sign-in: a laptop or a Codespace, never the public server. */
  adminOpen: boolean;
  /** Where the team's tools are now (the site's internal portal): /demo/admin sends people there. */
  teamPortalUrl: string;
  sessionSecret: string;
  /** Shared with the site's Worker: its X-Nabl-Client-Ip header is believed only with this beside it. */
  demoProxySecret: string | undefined;
  /** A header the server's own front proxy sets and a client cannot (x-real-ip behind the Oracle deploy's Caddy). Unset: the socket address. */
  clientIpHeader: string | undefined;
  demoCards: DemoCard[];
  maxCallSeconds: number;
  vadSilenceMs: number;
  compressAt: number;
  compressTo: number;
  summaries: boolean;
  twilio:
    | { accountSid: string; authToken: string; apiKey?: string; apiSecret?: string; smsFrom?: string }
    | undefined;
}

// n.abl's site login, which the team signs in with (server/team.ts).
const SITE_AUTH_URL = 'https://rrkcoqopcqtowbyismcq.supabase.co/auth/v1';
// The site's anon key. It is public (it is in the site's own pages); Supabase's
// gateway wants one on every Auth call.
const SITE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJya2NvcW9wY3F0b3dieWlzbWNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxNjE1NTksImV4cCI6MjA5NTczNzU1OX0.p8Hj0sULNLos0_nZhJ_OyYyfiqfmAspwFxtLBdoK4R0';

function list(v: string | undefined, fallback: string[]): string[] {
  const out = (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return out.length ? out : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  // 3 Flash Live first: it behaved identically in every spike run, where 3.8
  // Live was faster at its best but went silent once. docs/spike-results.md.
  const primary = env.LIVE_MODEL_PRIMARY?.trim() || 'gemini-3.1-flash-live-preview';
  const fallbacks = list(env.LIVE_MODEL_FALLBACKS, ['gemini-3.8-live']);
  const teamAuthUrl = (env.TEAM_AUTH_URL?.trim() || SITE_AUTH_URL).replace(/\/$/, '');
  const sid = env.TWILIO_ACCOUNT_SID?.trim();
  const token = env.TWILIO_AUTH_TOKEN?.trim();
  return {
    geminiApiKey: env.GEMINI_API_KEY ?? '',
    keys: {
      calls: env.GEMINI_API_KEY_CALLS?.trim() || env.GEMINI_API_KEY || '',
      scout: env.GEMINI_API_KEY_SCOUT?.trim() || env.GEMINI_API_KEY || '',
      text: env.GEMINI_API_KEY_TEXT?.trim() || env.GEMINI_API_KEY || '',
    },
    liveModels: [primary, ...fallbacks.filter((m) => m !== primary)],
    textModel: list(env.TEXT_MODELS ?? env.TEXT_MODEL, ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3.8-flash']),
    // The simulated caller in evaluation runs on the other model's quota, so test
    // calls never use up the receptionist's 65K tokens a minute.
    callerModel: env.CALLER_MODEL?.trim() || 'gemini-3.8-live',
    ttsModel: env.TTS_MODEL?.trim() || 'gemini-2.5-flash-preview-tts',
    transcribeModel: env.TRANSCRIBE_MODEL === undefined ? 'gemini-3.5-transcribe-live' : env.TRANSCRIBE_MODEL.trim() === 'off' ? '' : env.TRANSCRIBE_MODEL.trim(),
    databaseUrl: env.DATABASE_URL?.trim() || undefined,
    pgliteDir: env.PGLITE_DIR?.trim() || '.data/pglite',
    port: Number(env.PORT ?? 8787),
    publicBaseUrl: env.PUBLIC_BASE_URL?.trim().replace(/\/$/, '') || undefined,
    teamAuth: {
      url: teamAuthUrl,
      emails: (env.TEAM_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean),
      apiKey: env.TEAM_AUTH_APIKEY?.trim() || (teamAuthUrl === SITE_AUTH_URL ? SITE_ANON_KEY : undefined),
    },
    // Open only off the public server: the image sets NODE_ENV=production, and
    // an https PUBLIC_BASE_URL means people can reach it whatever NODE_ENV says.
    adminOpen: env.NODE_ENV !== 'production' && !env.PUBLIC_BASE_URL?.trim().startsWith('https') && env.ADMIN_OPEN !== 'off',
    teamPortalUrl: env.TEAM_PORTAL_URL?.trim() || 'https://nabl.agency/crm?view=demos',
    sessionSecret: env.SESSION_SECRET?.trim() || randomBytes(32).toString('hex'),
    demoProxySecret: env.DEMO_PROXY_SECRET?.trim() || undefined,
    clientIpHeader: env.CLIENT_IP_HEADER?.trim().toLowerCase() || undefined,
    demoCards: parseDemoCards(env.DEMO_CARDS),
    maxCallSeconds: Number(env.MAX_CALL_SECONDS ?? 720),
    vadSilenceMs: Number(env.VAD_SILENCE_MS ?? 600),
    compressAt: Number(env.COMPRESS_AT_TOKENS ?? 12000),
    compressTo: Number(env.COMPRESS_TO_TOKENS ?? 7000),
    summaries: env.CALL_SUMMARIES !== 'off',
    twilio: sid && token
      ? {
          accountSid: sid,
          authToken: token,
          apiKey: env.TWILIO_API_KEY?.trim() || undefined,
          apiSecret: env.TWILIO_API_SECRET?.trim() || undefined,
          smsFrom: env.TWILIO_SMS_FROM?.trim() || undefined,
        }
      : undefined,
  };
}
