// Non-live Gemini calls: text generation (summaries, extraction, judging) and
// text-to-speech (evaluation fixtures). Plain fetch, no SDK.
//
// In the build sandbox, Node's fetch only uses the egress proxy when started
// with NODE_USE_ENV_PROXY=1. Production has no proxy and needs nothing.

import { base64ToPcm16 } from './audio.ts';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export class GeminiHttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function post(model: string, body: unknown, apiKey: string, timeoutMs = 60000): Promise<any> {
  const res = await fetch(`${BASE}/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  if (!res.ok) throw new GeminiHttpError(res.status, `${model} ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

export type KeyStatus = 'checking' | 'ok' | 'missing' | 'rejected' | 'unreachable';

/** Asks Google whether the API key works, by listing one model (no tokens spent). */
export async function checkApiKey(apiKey: string | undefined): Promise<{ status: KeyStatus; detail?: string }> {
  if (!apiKey) return { status: 'missing' };
  try {
    const res = await fetch(`${BASE}?pageSize=1`, { headers: { 'x-goog-api-key': apiKey }, signal: AbortSignal.timeout(10000) });
    if (res.ok) return { status: 'ok' };
    const body = await res.json().catch(() => ({}));
    const detail = String(body?.error?.message ?? `HTTP ${res.status}`);
    return { status: res.status === 400 || res.status === 401 || res.status === 403 ? 'rejected' : 'unreachable', detail };
  } catch (err) {
    return { status: 'unreachable', detail: (err as Error).message };
  }
}

export interface GenerateOptions {
  system?: string;
  /** A JSON schema (OpenAPI subset) for structured output. */
  schema?: Record<string, unknown>;
  temperature?: number;
  thinkingLevel?: string;
  /** How long one model may take before the next is tried (default two minutes). */
  timeoutMs?: number;
  /** A time (ms since the epoch) after which no model is tried: the website scout's prospect is waiting. */
  deadline?: number;
}

/**
 * Free-tier text models come and go: on 29 September gemini-3.8-flash was
 * answering 503 "high demand" and gemini-2.5-flash had been withdrawn. Pass a
 * list and the next model is tried on 404, 429 and 5xx.
 */
export async function generateText(
  model: string | string[],
  prompt: string | { text?: string; inlineData?: { mimeType: string; data: string } }[],
  apiKey: string,
  opts: GenerateOptions = {},
): Promise<string> {
  const models = Array.isArray(model) ? model : [model];
  let last: Error | undefined;
  for (const m of models) {
    const left = opts.deadline === undefined ? Infinity : opts.deadline - Date.now();
    // Too little time left for another model to answer.
    if (left < 2000) {
      last ??= new Error('timeout: no time left for a model to answer');
      break;
    }
    try {
      return await generateOnce(m, prompt, apiKey, { ...opts, timeoutMs: Math.min(opts.timeoutMs ?? 120000, left) });
    } catch (err) {
      last = err as Error;
      const status = err instanceof GeminiHttpError ? err.status : 0;
      if (status && status !== 404 && status !== 429 && status < 500) throw err;
    }
  }
  throw last ?? new Error('no text model configured');
}

async function generateOnce(
  model: string,
  prompt: string | { text?: string; inlineData?: { mimeType: string; data: string } }[],
  apiKey: string,
  opts: GenerateOptions,
): Promise<string> {
  const parts = typeof prompt === 'string' ? [{ text: prompt }] : prompt;
  const generationConfig: Record<string, unknown> = {};
  if (opts.temperature !== undefined) generationConfig.temperature = opts.temperature;
  if (opts.schema) {
    generationConfig.responseMimeType = 'application/json';
    generationConfig.responseSchema = opts.schema;
  }
  if (opts.thinkingLevel) generationConfig.thinkingConfig = { thinkingLevel: opts.thinkingLevel };
  const body: Record<string, unknown> = { contents: [{ role: 'user', parts }], generationConfig };
  if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };
  const json = await post(model, body, apiKey, opts.timeoutMs ?? 120000);
  const out = (json.candidates?.[0]?.content?.parts ?? [])
    .filter((p: any) => typeof p.text === 'string' && !p.thought)
    .map((p: any) => p.text)
    .join('');
  if (!out) throw new Error(`${model} returned no text: ${JSON.stringify(json).slice(0, 300)}`);
  return out;
}

export async function generateJson<T>(
  model: string | string[],
  prompt: Parameters<typeof generateText>[1],
  apiKey: string,
  schema: Record<string, unknown>,
  opts: Omit<GenerateOptions, 'schema'> = {},
): Promise<T> {
  const text = await generateText(model, prompt, apiKey, { ...opts, schema });
  return JSON.parse(text) as T;
}

/** Text to speech. Returns PCM16 at 24 kHz. */
export async function speak(model: string, text: string, voice: string, apiKey: string): Promise<Int16Array> {
  const json = await post(
    model,
    {
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
      },
    },
    apiKey,
  );
  const data = json.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData?.data)?.inlineData?.data;
  if (!data) throw new Error(`${model} returned no audio: ${JSON.stringify(json).slice(0, 300)}`);
  return base64ToPcm16(data);
}
