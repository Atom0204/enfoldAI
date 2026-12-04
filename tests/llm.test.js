import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRequest, callModel, _setClient } from '../server/llm.js';
import { SCHEMA } from '../server/partA.js';
import { FACTS_SCHEMA } from '../server/partB.js';

const base = { system: 'sys', messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'q' }, { role: 'user', content: 'a' }], schema: { type: 'object' } };
const fake = (response) => {
  const calls = [];
  _setClient({ models: { generateContent: async (req) => { calls.push(req); if (response instanceof Error) throw response; return response; } } });
  return calls;
};

test('request shape: systemInstruction, JSON schema, role mapping, minimal thinking on flash', () => {
  const r = buildRequest(base, { MODEL: 'gemini-3.6-flash' });
  assert.equal(r.model, 'gemini-3.6-flash');
  assert.equal(r.config.systemInstruction, 'sys');
  assert.equal(r.config.responseMimeType, 'application/json');
  assert.deepEqual(r.config.responseJsonSchema, { type: 'object' });
  assert.equal(r.config.maxOutputTokens, 1024);
  assert.deepEqual(r.config.thinkingConfig, { thinkingLevel: 'MINIMAL' });
  assert.deepEqual(r.contents.map((c) => c.role), ['user', 'model', 'user']);
  assert.deepEqual(r.contents[0].parts, [{ text: 'hi' }]);
});

test('default model; no thinkingConfig on a non-flash model; image becomes inlineData', () => {
  assert.equal(buildRequest(base, {}).model, 'gemini-3.6-flash');
  const r = buildRequest(
    { ...base, messages: [{ role: 'user', content: [{ image: { mimeType: 'image/png', data: 'QUJD' } }, { text: 'what is this' }] }] },
    { MODEL: 'gemini-3.6-pro' },
  );
  assert.ok(!('thinkingConfig' in r.config));
  assert.deepEqual(r.contents[0].parts, [{ inlineData: { mimeType: 'image/png', data: 'QUJD' } }, { text: 'what is this' }]);
});

test('callModel passes the request to the client and returns response.text', async () => {
  const calls = fake({ candidates: [{ finishReason: 'STOP' }], text: '{"ok":true}' });
  assert.equal(await callModel(base), '{"ok":true}');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].config.systemInstruction, 'sys');
  assert.ok(calls[0].config.abortSignal instanceof AbortSignal);
});

test("blocked prompt, finishReason SAFETY, and empty text all return ''", async () => {
  fake({ promptFeedback: { blockReason: 'SAFETY' }, candidates: [], text: undefined });
  assert.equal(await callModel(base), '');
  fake({ candidates: [{ finishReason: 'SAFETY' }], text: '{"a":1}' });
  assert.equal(await callModel(base), '');
  fake({ candidates: [{ finishReason: 'MAX_TOKENS' }], text: '{"a":' });
  assert.equal(await callModel(base), '');
  fake({ candidates: [{ finishReason: 'STOP' }], text: '' });
  assert.equal(await callModel(base), '');
  fake({ candidates: [{ finishReason: 'STOP' }], text: undefined });
  assert.equal(await callModel(base), '');
});

test('400 safety errors become ""; other errors are rethrown', async () => {
  fake(Object.assign(new Error('Request blocked for safety reasons'), { status: 400 }));
  assert.equal(await callModel(base), '');
  fake(Object.assign(new Error('Invalid argument'), { status: 400 }));
  await assert.rejects(callModel(base));
  fake(Object.assign(new Error('Unavailable'), { status: 503 }));
  await assert.rejects(callModel(base));
});

test('missing GEMINI_API_KEY throws NO_API_KEY', async () => {
  _setClient(undefined);
  const saved = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(callModel(base), { code: 'NO_API_KEY' });
  } finally {
    if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
  }
});

test('schemas only use keywords Gemini keeps (type, properties, required, enum, items, additionalProperties)', () => {
  const allowed = new Set(['type', 'properties', 'required', 'enum', 'items', 'additionalProperties']);
  const walk = (s, path) => {
    for (const [k, v] of Object.entries(s)) {
      if (path.endsWith('properties')) { walk(v, path + '.' + k); continue; }
      assert.ok(allowed.has(k), `${path}.${k}`);
      if (k === 'properties') walk(v, path + '.properties');
      if (k === 'items') walk(v, path + '.items');
    }
  };
  walk(SCHEMA, 'A');
  walk(FACTS_SCHEMA, 'B');
});
