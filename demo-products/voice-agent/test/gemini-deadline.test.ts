// Gemini calls with a time limit: the website scout's prospect is watching a
// spinner, so a slow model is given up on and no model is tried after the
// deadline. No network: fetch is replaced by one that never answers.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateText } from '../src/core/gemini.ts';

test('gemini: a slow model is given up on, and none is tried once the deadline is near', async () => {
  const real = globalThis.fetch;
  const tried: string[] = [];
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    tried.push(/models\/([^:]+):generateContent/.exec(String(input))?.[1] ?? String(input));
    return new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)));
  }) as typeof fetch;
  const alive = setInterval(() => {}, 1000);
  try {
    const t = Date.now();
    // Each model gets 300ms. After two, 1.9s is left of 2.5s: too little for a third (under 2s).
    await assert.rejects(generateText(['first', 'second', 'third'], 'hello', 'test-key', { timeoutMs: 300, deadline: Date.now() + 2500 }), /abort|timeout/i);
    assert.deepEqual(tried, ['first', 'second']);
    assert.ok(Date.now() - t < 1500, `${Date.now() - t}ms`);
  } finally {
    clearInterval(alive);
    globalThis.fetch = real;
  }
});
