import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMessage } from '../server/partA.js';
import { FALLBACK_TEXT, NEXT_STEPS, FIXED_REASON } from '../server/content.js';

const stub = (obj) => {
  const calls = [];
  const fn = async (args) => {
    calls.push(args);
    return typeof obj === 'string' ? obj : JSON.stringify(obj);
  };
  fn.calls = calls;
  return fn;
};
const words = (t) => t.trim().split(/\s+/).length;
const verdict = (over = {}) => ({
  kind: 'verdict', verdict: 'scam', reason: 'It rushes you to pay on a strange link.',
  next_step: 'DONT_PAY_VERIFY_OFFICIAL_SITE', warning_signs: ['URGENCY'], ...over,
});

test('verdict is assembled from fixed phrases + reason + fixed next step', async () => {
  const r = await checkMessage({ text: 'hello', lang: 'en' }, { callModel: stub(verdict()) });
  assert.equal(r.verdict, 'scam');
  assert.equal(r.spoken, `This looks like a scam. It rushes you to pay on a strange link. ${NEXT_STEPS.DONT_PAY_VERIFY_OFFICIAL_SITE.en}`);
});

test('a question is passed on while follow-ups remain', async () => {
  const q = { kind: 'question', question: 'Did he ask for money?', warning_signs: [] };
  const r = await checkMessage({ text: 'x', lang: 'en', followups: [{ q: 'a?', a: 'b' }] }, { callModel: stub(q) });
  assert.equal(r.kind, 'question');
  assert.equal(r.followups_used, 1);
});

test('3rd follow-up is converted to not_sure + ASK_FAMILY, and the model is told to give a verdict', async () => {
  const q = { kind: 'question', question: 'One more thing?', warning_signs: [] };
  const model = stub(q);
  const followups = [{ q: 'a?', a: 'b' }, { q: 'c?', a: 'd' }];
  const r = await checkMessage({ text: 'x', lang: 'en', followups }, { callModel: model });
  assert.equal(r.kind, 'verdict');
  assert.equal(r.verdict, 'not_sure');
  assert.equal(r.next_step, 'ASK_FAMILY_BEFORE_ACTING');
  assert.match(model.calls[0].system, /MUST now answer with kind "verdict"/);
});

test('invalid JSON -> not_sure + ASK_FAMILY_BEFORE_ACTING', async () => {
  for (const bad of ['not json', '', '{"kind":"verdict"}', '{"kind":"weird"}', 'null']) {
    const r = await checkMessage({ text: 'x', lang: 'hi' }, { callModel: stub(bad) });
    assert.equal(r.verdict, 'not_sure', bad);
    assert.equal(r.next_step, 'ASK_FAMILY_BEFORE_ACTING');
    assert.equal(r.spoken, FALLBACK_TEXT.hi);
  }
});

test('assembled answer over 40 words is trimmed to <= 40', async () => {
  const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
  for (const lang of ['en', 'hi']) {
    const r = await checkMessage({ text: 'x', lang }, { callModel: stub(verdict({ reason: long })) });
    assert.ok(words(r.spoken) <= 40, `${lang}: ${words(r.spoken)}`);
    assert.ok(r.spoken.includes('word0'));
  }
});

test('help kind has no verdict', async () => {
  const h = { kind: 'help', help_text: 'Do not worry. Visit your bank branch.', warning_signs: [] };
  const r = await checkMessage({ text: 'My account is blocked', lang: 'en' }, { callModel: stub(h) });
  assert.equal(r.kind, 'help');
  assert.equal(r.verdict, undefined);
  assert.equal(r.next_step, undefined);
  assert.equal(r.spoken, 'Do not worry. Visit your bank branch.');
});

test('banned request in help or question is replaced by the fallback', async () => {
  const cases = [
    { kind: 'help', help_text: 'Download AnyDesk and I will fix it.', warning_signs: [] },
    { kind: 'question', question: 'What is your PIN?', warning_signs: [] },
  ];
  for (const c of cases) {
    const r = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(c) });
    assert.equal(r.spoken, FALLBACK_TEXT.en);
    assert.equal(r.flagged, true);
    assert.equal(r.verdict, 'not_sure');
  }
});

test('next_step always comes from the fixed map; unknown ids are rejected', async () => {
  const r = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ next_step: 'CALL_9000000000_NOW' })) });
  assert.equal(r.next_step, 'ASK_FAMILY_BEFORE_ACTING');
  assert.ok(!r.spoken.includes('9000000000'));
  for (const id of Object.keys(NEXT_STEPS)) {
    const ok = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ next_step: id })) });
    assert.ok(ok.spoken.endsWith(NEXT_STEPS[id].en));
  }
});

test('user digits are masked before reaching the model; message is wrapped as data', async () => {
  const model = stub(verdict());
  await checkMessage({ text: 'card 4111 1111 1111 1234 was used', lang: 'en' }, { callModel: model });
  const sent = model.calls[0].messages[0].content;
  assert.ok(sent.startsWith('<message>'));
  assert.ok(sent.includes('XXXX1234') && !sent.includes('4111'));
});

test('model call errors propagate (route turns them into 5xx)', async () => {
  const boom = async () => { throw new Error('network'); };
  await assert.rejects(checkMessage({ text: 'x', lang: 'en' }, { callModel: boom }));
});

test('blocked reason + scam verdict -> fixed scam reason, never the not-sure text', async () => {
  for (const lang of ['en', 'hi']) {
    const r = await checkMessage({ text: 'x', lang }, { callModel: stub(verdict({ reason: 'Please tell me your OTP to continue.' })) });
    assert.equal(r.verdict, 'scam');
    assert.equal(r.flagged, true);
    assert.ok(r.spoken.includes(FIXED_REASON.scam[lang]));
    assert.ok(!r.spoken.includes(FALLBACK_TEXT[lang]));
    assert.ok(!/OTP/.test(r.spoken));
  }
  const s = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ verdict: 'looks_safe', reason: 'Send ₹1 to check.' })) });
  assert.ok(s.spoken.includes(FIXED_REASON.looks_safe.en));
  const n = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ verdict: 'not_sure', reason: 'Send ₹1 to check.' })) });
  assert.equal(n.spoken, FALLBACK_TEXT.en);
});

test('a reason that merely describes a request is kept', async () => {
  const r = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ reason: 'The message asks for your OTP.' })) });
  assert.equal(r.flagged, false);
  assert.ok(r.spoken.includes('asks for your OTP'));
});
