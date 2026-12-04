import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/index.js';

async function withServer(callModel, fn) {
  const server = createApp({ callModel }).listen(0);
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    await fn((path, body) => fetch(base + path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }));
  } finally {
    server.close();
  }
}
const ok = async () => JSON.stringify({
  kind: 'verdict', verdict: 'scam', reason_en: 'Strange link.', reason_hi: 'अजीब लिंक।', next_step: 'ASK_FAMILY_BEFORE_ACTING', warning_signs: [],
});

test('POST /api/check returns a verdict', () => withServer(ok, async (post) => {
  const res = await post('/api/check', { text: 'hi', lang: 'en' });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).verdict, 'scam');
}));

test('POST /api/check rejects bad input with 400', () => withServer(ok, async (post) => {
  for (const body of [{}, { text: '', lang: 'en' }, { text: 'x', lang: 'fr' }, { text: 'x', lang: 'en', followups: [{}, {}, {}] }]) {
    assert.equal((await post('/api/check', body)).status, 400);
  }
}));

test('model failure gives 502, missing key gives 503', async () => {
  await withServer(async () => { throw new Error('x'); }, async (post) => {
    assert.equal((await post('/api/check', { text: 'x', lang: 'en' })).status, 502);
  });
  await withServer(async () => { throw Object.assign(new Error('x'), { code: 'NO_API_KEY' }); }, async (post) => {
    assert.equal((await post('/api/check', { text: 'x', lang: 'en' })).status, 503);
  });
});

test('POST /api/drill starts, validates and plays a turn', () => withServer(async () => JSON.stringify({ outcome: 'REFUSED' }), async (post) => {
  assert.equal((await post('/api/drill', { lang: 'en', scenario_id: 'NOPE' })).status, 400);
  assert.equal((await post('/api/drill', { lang: 'en', scenario_id: 'KYC', step_id: 'S9', reply: 'no' })).status, 400);
  const start = await (await post('/api/drill', { lang: 'en', scenario_id: 'KYC' })).json();
  assert.equal(start.step.id, 'S1');
  assert.match(start.framing, /This is practice/);
  const turn = await (await post('/api/drill', { lang: 'en', scenario_id: 'KYC', step_id: 'S1', reply: 'no thanks', outcomes: [] })).json();
  assert.equal(turn.outcome, 'REFUSED');
  assert.equal(turn.next_step.id, 'S2');
}));

test('serves the static frontend', async () => {
  const server = createApp({ callModel: ok }).listen(0);
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const p of ['/', '/app.js', '/style.css']) assert.equal((await fetch(base + p)).status, 200, p);
  } finally {
    server.close();
  }
});

test('POST /api/report validates input and returns facts + next question', async () => {
  const model = async () => JSON.stringify({
    what_happened: 'A fake courier took money.', time_of_payment: null, amount: null, payment_method: null,
    app: null, fraud_type: null, scammer_details: null, transaction_ref: null,
  });
  await withServer(model, async (post) => {
    for (const body of [{}, { lang: 'en', answer: 'x', question_id: 'nope' }, { lang: 'en', answer: '', question_id: 'what' }]) {
      assert.equal((await post('/api/report', body)).status, 400);
    }
    const res = await post('/api/report', { lang: 'en', facts: {}, answer: 'I was cheated', question_id: 'what', steps: { called1930: true } });
    assert.equal(res.status, 200);
    const j = await res.json();
    assert.equal(j.next_question_id, 'clarify'); // no situation from the model: ask the clarify question
    assert.equal(j.facts.what_happened, 'A fake courier took money.');
    const r2 = await post('/api/report', { lang: 'en', facts: j.facts, answer: 'yesterday', question_id: 'time', situation: 'lost_money' });
    assert.equal((await r2.json()).next_question_id, 'amount'); // the client carries the situation back
  });
});

test('static files are no-cache and /api responses carry X-App-Version', async () => {
  const { APP_VERSION } = await import('../public/speech-utils.js');
  const server = createApp({ callModel: ok }).listen(0);
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    for (const p of ['/', '/app.js', '/speech-utils.js', '/style.css']) {
      assert.equal((await fetch(base + p)).headers.get('cache-control'), 'no-cache', p);
    }
    const res = await fetch(base + '/api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'x', lang: 'en' }) });
    assert.equal(res.headers.get('x-app-version'), APP_VERSION);
    const bad = await fetch(base + '/api/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(bad.headers.get('x-app-version'), APP_VERSION); // also on errors
  } finally {
    server.close();
  }
});
