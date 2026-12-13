import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKey, generateKey, ID_PATTERN, KEY_ENTROPY_BITS, normaliseKey, workspaceId } from '../src/shared/keys.ts';

test('keys look like the voice agent\'s and carry enough randomness', () => {
  const k = generateKey();
  assert.match(k, /^DEMO-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  assert.ok(KEY_ENTROPY_BITS > 59);
  assert.notEqual(generateKey(), generateKey());
});

test('a key typed loosely still opens the same workspace', async () => {
  const n = normaliseKey(generateKey())!;
  const loose = formatKey(n).toLowerCase().replace(/-/g, ' ');
  assert.equal(normaliseKey(loose), n);
  assert.equal(normaliseKey(n), n);
  assert.equal(await workspaceId(normaliseKey(loose)!), await workspaceId(n));
});

test('mistyped keys are refused, never guessed at', () => {
  assert.equal(normaliseKey('DEMO-K7QX-M3RD-9WT'), null); // too short
  assert.equal(normaliseKey('DEMO-K7QX-M3RD-9WTO'), null); // O is not in the alphabet
  assert.equal(normaliseKey(''), null);
});

test('the workspace id is a stable 96-bit hash, different per key', async () => {
  const a = await workspaceId('K7QXM3RD9WTF');
  assert.match(a, ID_PATTERN);
  assert.equal(a, await workspaceId('K7QXM3RD9WTF'));
  assert.notEqual(a, await workspaceId('K7QXM3RD9WTG'));
});
