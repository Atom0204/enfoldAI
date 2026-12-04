import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMessage, SCHEMA } from '../server/partA.js';
import { FALLBACK_TEXT, NEXT_STEPS, FIXED_REASON, VERDICT_PHRASE } from '../server/content.js';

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
  kind: 'verdict', verdict: 'scam',
  reason_en: 'It rushes you to pay on a strange link.',
  reason_hi: 'यह आपको अनजान लिंक पर जल्दी पैसे देने को कहता है।',
  next_step: 'DONT_PAY_VERIFY_OFFICIAL_SITE', warning_signs: ['URGENCY'], ...over,
});
const question = (over = {}) => ({
  kind: 'question', question_en: 'Did he ask for money?', question_hi: 'क्या उसने पैसे माँगे?', warning_signs: [], ...over,
});
const fallback = { en: FALLBACK_TEXT.en, hi: FALLBACK_TEXT.hi };

test('verdict is bilingual: fixed phrase + reason + fixed next step, in each language', async () => {
  const r = await checkMessage({ text: 'hello', lang: 'en' }, { callModel: stub(verdict()) });
  assert.equal(r.verdict, 'scam');
  assert.equal(r.spoken.en, `This looks like a scam. It rushes you to pay on a strange link. ${NEXT_STEPS.DONT_PAY_VERIFY_OFFICIAL_SITE.en}`);
  assert.equal(r.spoken.hi, `यह धोखा लगता है। यह आपको अनजान लिंक पर जल्दी पैसे देने को कहता है। ${NEXT_STEPS.DONT_PAY_VERIFY_OFFICIAL_SITE.hi}`);
});

test('the answer is the same whichever language the user spoke in (no second call needed to switch)', async () => {
  const a = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict()) });
  const b = await checkMessage({ text: 'x', lang: 'hi' }, { callModel: stub(verdict()) });
  assert.deepEqual(a.spoken, b.spoken);
});

test('spoken.en and spoken.hi are each <= 40 words', async () => {
  const longEn = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
  const longHi = Array.from({ length: 60 }, (_, i) => `शब्द${i}`).join(' ');
  const r = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ reason_en: longEn, reason_hi: longHi })) });
  assert.ok(words(r.spoken.en) <= 40, String(words(r.spoken.en)));
  assert.ok(words(r.spoken.hi) <= 40, String(words(r.spoken.hi)));
  assert.ok(r.spoken.en.includes('word0') && r.spoken.hi.includes('शब्द0'));
});

test('a question is bilingual and passed on while follow-ups remain', async () => {
  const r = await checkMessage({ text: 'x', lang: 'en', followups: [{ q: 'a?', a: 'b' }] }, { callModel: stub(question()) });
  assert.equal(r.kind, 'question');
  assert.deepEqual(r.question, { en: 'Did he ask for money?', hi: 'क्या उसने पैसे माँगे?' });
  assert.deepEqual(r.spoken, r.question);
  assert.equal(r.followups_used, 1);
});

test('3rd follow-up is converted to not_sure + ASK_FAMILY, and the model is told to give a verdict', async () => {
  const model = stub(question());
  const followups = [{ q: 'a?', a: 'b' }, { q: 'c?', a: 'd' }];
  const r = await checkMessage({ text: 'x', lang: 'en', followups }, { callModel: model });
  assert.equal(r.kind, 'verdict');
  assert.equal(r.verdict, 'not_sure');
  assert.equal(r.next_step, 'ASK_FAMILY_BEFORE_ACTING');
  assert.match(model.calls[0].system, /MUST now answer with kind "verdict"/);
});

test('invalid JSON or a missing language -> not_sure + ASK_FAMILY_BEFORE_ACTING in both languages', async () => {
  const bad = ['not json', '', '{"kind":"verdict"}', '{"kind":"weird"}', 'null',
    JSON.stringify(verdict({ reason_hi: undefined })), JSON.stringify(verdict({ reason_en: '' })),
    JSON.stringify(question({ question_hi: undefined }))];
  for (const b of bad) {
    const r = await checkMessage({ text: 'x', lang: 'hi' }, { callModel: stub(b) });
    assert.equal(r.verdict, 'not_sure', b);
    assert.equal(r.next_step, 'ASK_FAMILY_BEFORE_ACTING');
    assert.deepEqual(r.spoken, fallback);
  }
});

test('help kind: both languages, no verdict', async () => {
  const h = { kind: 'help', help_text_en: 'Do not worry. Visit your bank branch.', help_text_hi: 'घबराइए मत। अपनी बैंक शाखा में जाइए।', warning_signs: [] };
  const r = await checkMessage({ text: 'My account is blocked', lang: 'en' }, { callModel: stub(h) });
  assert.equal(r.kind, 'help');
  assert.equal(r.verdict, undefined);
  assert.equal(r.next_step, undefined);
  assert.deepEqual(r.spoken, { en: 'Do not worry. Visit your bank branch.', hi: 'घबराइए मत। अपनी बैंक शाखा में जाइए।' });
});

test('either language blocked in help or question -> the fallback for BOTH', async () => {
  const cases = [
    { kind: 'help', help_text_en: 'Download AnyDesk and I will fix it.', help_text_hi: 'घबराइए मत।', warning_signs: [] },
    { kind: 'help', help_text_en: 'Do not worry.', help_text_hi: 'कृपया AnyDesk डाउनलोड कीजिए।', warning_signs: [] },
    question({ question_en: 'What is your PIN?' }),
    question({ question_hi: 'आपका OTP क्या है?' }),
  ];
  for (const c of cases) {
    const r = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(c) });
    assert.deepEqual(r.spoken, fallback);
    assert.equal(r.flagged, true);
    assert.equal(r.verdict, 'not_sure');
  }
});

test('each language is filtered independently, in its own language', async () => {
  // The Hindi sentence is a warning (allowed in Hindi); the English one is fine too.
  const ok = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({
    reason_en: 'A real bank never asks for your OTP.', reason_hi: 'किसी को भी OTP मत बताइए।',
  })) });
  assert.equal(ok.flagged, false);
  assert.ok(ok.spoken.en.includes('never asks for your OTP') && ok.spoken.hi.includes('OTP मत बताइए'));
  // A request in only one language blocks only that field, but both get the fixed reason.
  for (const over of [{ reason_en: 'Please tell me your OTP.' }, { reason_hi: 'कृपया अपना OTP बताइए।' }]) {
    const r = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict(over)) });
    assert.equal(r.verdict, 'scam');
    assert.equal(r.flagged, true);
    assert.ok(r.spoken.en.includes(FIXED_REASON.scam.en));
    assert.ok(r.spoken.hi.includes(FIXED_REASON.scam.hi));
    assert.ok(!/OTP/.test(r.spoken.en + r.spoken.hi));
  }
});

test('blocked reason: scam / looks_safe keep a verdict-consistent fixed reason; not_sure uses the fallback', async () => {
  const bad = { reason_en: 'Send ₹1 to check.' };
  const s = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ verdict: 'looks_safe', ...bad })) });
  assert.ok(s.spoken.en.includes(FIXED_REASON.looks_safe.en) && s.spoken.hi.includes(FIXED_REASON.looks_safe.hi));
  const n = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ verdict: 'not_sure', ...bad })) });
  assert.deepEqual(n.spoken, fallback);
  const sc = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict(bad)) });
  assert.ok(!sc.spoken.en.includes(FALLBACK_TEXT.en));
});

test('a reason that merely describes a request is kept', async () => {
  const r = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ reason_en: 'The message asks for your OTP.', reason_hi: 'यह आपका OTP माँग रहा है।' })) });
  assert.equal(r.flagged, false);
  assert.ok(r.spoken.en.includes('asks for your OTP') && r.spoken.hi.includes('OTP माँग रहा'));
});

test('next_step always comes from the fixed map; unknown ids are rejected', async () => {
  const r = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ next_step: 'CALL_9000000000_NOW' })) });
  assert.equal(r.next_step, 'ASK_FAMILY_BEFORE_ACTING');
  assert.ok(!r.spoken.en.includes('9000000000'));
  for (const id of Object.keys(NEXT_STEPS)) {
    const ok = await checkMessage({ text: 'x', lang: 'en' }, { callModel: stub(verdict({ next_step: id })) });
    assert.ok(ok.spoken.en.endsWith(NEXT_STEPS[id].en));
    assert.ok(ok.spoken.hi.endsWith(NEXT_STEPS[id].hi));
  }
});

test('prompt: both languages, reason must not restate the verdict; the few-shot reasons do not start with a verdict', async () => {
  const model = stub(verdict());
  await checkMessage({ text: 'x', lang: 'en' }, { callModel: model });
  const sys = model.calls[0].system;
  assert.match(sys, /BOTH languages/);
  assert.match(sys, /must NOT restate the verdict/);
  // light check: every few-shot reason (en and hi) avoids opening with a verdict phrase
  const reasons = [...sys.matchAll(/"reason_(?:en|hi)":"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(reasons.length >= 6);
  const verdictWords = /^(this is a scam|this looks|यह धोखा|यह सुरक्षित|scam)/i;
  for (const r of reasons) assert.ok(!verdictWords.test(r), r);
  for (const l of ['en', 'hi']) for (const v of Object.values(VERDICT_PHRASE[l])) assert.ok(!reasons.some((r) => r.startsWith(v)));
});

test('schema has both-language fields and only keywords Gemini keeps', () => {
  for (const k of ['question_en', 'question_hi', 'reason_en', 'reason_hi', 'help_text_en', 'help_text_hi']) assert.ok(SCHEMA.properties[k], k);
  assert.ok(!SCHEMA.properties.reason && !SCHEMA.properties.question && !SCHEMA.properties.help_text);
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
