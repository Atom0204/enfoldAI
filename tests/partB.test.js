import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { handleReport, buildSummary, emptyFacts, nextQuestionId, cleanFacts, FACTS_SCHEMA } from '../server/partB.js';
import { URGENT_TEXT, SHARED_URGENT_TEXT, REPORT_QUESTIONS, TRACKS } from '../server/content.js';

const NOW = new Date('2026-12-04T06:00:00Z');
const facts = (over = {}) => ({ ...emptyFacts(), ...over });
const stub = (obj) => {
  const calls = [];
  const fn = async (args) => { calls.push(args); return typeof obj === 'string' ? obj : JSON.stringify(obj); };
  fn.calls = calls;
  return fn;
};
const withSituation = (situation, over = {}) => ({ ...facts(over), situation });
const run = (args, model) => handleReport({ lang: 'en', steps: {}, ...args }, { callModel: model, now: NOW });

test('urgent text has 1930 and "card or passbook" in both languages', () => {
  assert.match(URGENT_TEXT.en, /1930/);
  assert.match(URGENT_TEXT.en, /card or passbook/);
  assert.match(URGENT_TEXT.hi, /1930/);
  assert.match(URGENT_TEXT.hi, /कार्ड या पासबुक/);
});

test('page copy (public/b-content.js) matches server content', () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(new URL('../public/b-content.js', import.meta.url), 'utf8'), ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.B_CONTENT.urgent)), URGENT_TEXT);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.window.B_CONTENT.urgentShared)), SHARED_URGENT_TEXT);
  assert.deepEqual(
    JSON.parse(JSON.stringify(ctx.window.B_CONTENT.questions)),
    REPORT_QUESTIONS.map(({ id, en, hi }) => ({ id, en, hi })),
  );
});

test('question tracks are data and their order is fixed', () => {
  assert.deepEqual(TRACKS.lost_money.map((e) => e.id), ['time', 'amount', 'method', 'scammer', 'ref']);
  assert.deepEqual(TRACKS.shared_details.map((e) => e.id), ['shared_what', 'time_shared', 'money_lost', 'amount', 'method', 'contact', 'scammer']);
  const ids = REPORT_QUESTIONS.map((q) => q.id);
  for (const t of Object.values(TRACKS)) for (const e of t) assert.ok(ids.includes(e.id), e.id);
});

test('next question: first later question whose fact is null; answered ones are skipped', () => {
  assert.equal(nextQuestionId(facts({ what_happened: 'x' }), 'what'), 'time');
  assert.equal(nextQuestionId(facts({ what_happened: 'x', time_of_payment: 't' }), 'time'), 'amount');
  // B4: Q1 answer already gave amount and method -> Q3 and Q4 skipped
  assert.equal(nextQuestionId(facts({ what_happened: 'x', time_of_payment: 't', amount: '2000', payment_method: 'UPI', app: 'PhonePe' }), 'what'), 'scammer');
  // answered "no" to the last question: done, no loop
  assert.equal(nextQuestionId(facts({ what_happened: 'x' }), 'ref'), null);
  // never goes backwards even if an earlier fact is still null
  assert.equal(nextQuestionId(facts(), 'scammer'), 'ref');
});

test('B4: a rich first answer skips amount and method questions', async () => {
  const model = stub(withSituation('lost_money', { what_happened: 'Paid a courier man.', time_of_payment: 'about 10 minutes ago', amount: '2000', payment_method: 'UPI', app: 'PhonePe' }));
  const r = await run({ facts: {}, answer: 'I paid 2000 on PhonePe ten minutes ago', question_id: 'what' }, model);
  assert.equal(r.next_question_id, 'scammer');
  assert.equal(r.summary, null);
});

test('merging keeps known facts and null never overwrites', async () => {
  const model = stub(facts({ amount: '2000' }));
  const r = await run({ facts: { what_happened: 'story' }, answer: '2000', question_id: 'amount' }, model);
  assert.equal(r.facts.what_happened, 'story');
  assert.equal(r.facts.amount, '2000');
});

test('card number never reaches the model unmasked (answer or client facts)', async () => {
  const model = stub(facts({ what_happened: 'x' }));
  await run({ facts: { scammer_details: 'card 5500 0000 0000 0004' }, answer: 'my card number is 4111 1111 1111 1234', question_id: 'what' }, model);
  const sent = JSON.stringify(model.calls[0]);
  assert.ok(!sent.includes('4111') && !sent.includes('5500'));
  assert.ok(sent.includes('XXXX1234') && sent.includes('XXXX0004'));
});

test('summary: only fixed-template content, no stray numbers or URLs', () => {
  const dirty = facts({
    what_happened: 'He called me from 9876543210 and sent a link http://evil-link.example/pay. See cybercrime.gov.in.',
    amount: '2000', payment_method: 'UPI', app: 'PhonePe', time_of_payment: 'about 10 minutes ago',
    scammer_details: 'XXXX3210 or swiftship.help@exampleupi or www.fake-site.example', transaction_ref: 'XXXX8901',
  });
  for (const lang of ['en', 'hi']) {
    const s = buildSummary(dirty, lang, { called1930: true }, NOW);
    assert.ok(!/\d{5,}/.test(s), s);
    const urls = s.match(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b/gi) || [];
    for (const u of urls) assert.ok(['cybercrime.gov.in', 'swiftship.help'].includes(u), u);
    assert.ok(!/evil-link|fake-site/.test(s));
    assert.ok(s.includes('cybercrime.gov.in'));
  }
});

test('what_happened asking for an OTP is filtered out of the summary', async () => {
  const model = stub(facts({ what_happened: 'Please tell me your OTP and share your screen.', amount: '100' }));
  const r = await run({ facts: {}, answer: 'x', question_id: 'ref' }, model);
  assert.ok(r.summary);
  assert.ok(!/OTP|screen/.test(r.summary));
});

test('B2 fake courier: amount, UPI, about 10 minutes ago render correctly; steps flags shown', async () => {
  const model = stub(facts({
    what_happened: 'I paid a man who said he was a courier. Now I think it is fake.',
    time_of_payment: 'about 10 minutes ago', amount: '2000', payment_method: 'UPI', app: 'PhonePe',
    fraud_type: 'fake courier payment', scammer_details: 'swiftship.help@exampleupi',
  }));
  const r = await run({ facts: {}, answer: 'x', question_id: 'ref', steps: { called1930: true, calledBank: false } }, model);
  assert.equal(r.next_question_id, null);
  const s = r.summary;
  assert.match(s, /^Cyber fraud complaint – summary/);
  assert.match(s, /Prepared on: 04 Dec 2026/);
  assert.match(s, /Date and time of payment: about 10 minutes ago/);
  assert.match(s, /Amount lost: ₹2000/);
  assert.match(s, /How paid: UPI \(app: PhonePe\)/);
  assert.match(s, /Type of fraud: fake courier payment/);
  assert.match(s, /swiftship\.help@exampleupi/);
  assert.match(s, /Transaction reference: not available/);
  assert.match(s, /Called 1930: yes; Called bank: not yet/);
  assert.match(s, /File a complaint at cybercrime\.gov\.in or call 1930\. Keep this summary\.$/);
});

test('unparseable model output: story from the first answer is kept, flow continues', async () => {
  const r = await run({ facts: {}, answer: 'a man took my money', question_id: 'what' }, stub('not json'));
  assert.equal(r.facts.what_happened, 'a man took my money');
  assert.equal(r.next_question_id, 'clarify'); // cannot tell, so ask the one clarify question
});

test('model errors propagate', async () => {
  await assert.rejects(handleReport({ lang: 'en', facts: {}, answer: 'x', question_id: 'what' }, { callModel: async () => { throw new Error('net'); } }));
});

test('Q4 is asked when EITHER payment method or app is missing', () => {
  const known = { what_happened: 'x', time_of_payment: 't', amount: '2000' };
  assert.equal(nextQuestionId(facts({ ...known, payment_method: 'UPI' }), 'amount'), 'method'); // app missing
  assert.equal(nextQuestionId(facts({ ...known, app: 'PhonePe' }), 'amount'), 'method'); // method missing
  assert.equal(nextQuestionId(facts({ ...known, payment_method: 'UPI', app: 'PhonePe' }), 'amount'), 'scammer');
});

test('relative time answers the time question', () => {
  assert.equal(nextQuestionId(facts({ what_happened: 'x', minutes_ago: 10 }), 'what'), 'amount');
});

test('minutes_ago is rendered as an absolute local time from the server clock (EN and HI)', () => {
  // NOW is 06:00 UTC = 11:30 am IST, so 10 minutes ago is 11:20 am
  const f = facts({ minutes_ago: 10, time_of_payment: 'ten minutes ago' });
  assert.match(buildSummary(f, 'en', {}, NOW), /Date and time of payment: about 11:20 am \(10 minutes before this summary\)/);
  assert.match(buildSummary(f, 'hi', {}, NOW), /लगभग 11:20 am \(इस सारांश से 10 मिनट पहले\)/);
  // 90 minutes ago crosses to 10:00 am; 700 minutes ago is the previous evening, so the date is shown
  assert.match(buildSummary(facts({ minutes_ago: 90 }), 'en', {}, NOW), /about 10:00 am/);
  assert.match(buildSummary(facts({ minutes_ago: 700 }), 'en', {}, NOW), /about 03 Dec 2026, 11:50 pm/);
  // no minutes_ago: the user's own words
  assert.match(buildSummary(facts({ time_of_payment: 'around 3 pm' }), 'en', {}, NOW), /payment: around 3 pm/);
});

test('minutes_ago is validated and merged from the model output', async () => {
  assert.equal(cleanFacts({ minutes_ago: 10 }).minutes_ago, 10);
  for (const bad of [-1, 1.5, '10', 999999, null]) assert.equal(cleanFacts({ minutes_ago: bad }).minutes_ago, null);
  assert.deepEqual(FACTS_SCHEMA.properties.minutes_ago.type, ['integer', 'null']);
  const r = await run({ facts: {}, answer: 'ten minutes ago', question_id: 'time' }, stub(facts({ minutes_ago: 10 })));
  assert.equal(r.facts.minutes_ago, 10);
});

test('extraction prompt asks for first person and relative minutes', async () => {
  const model = stub(facts({ what_happened: 'x' }));
  await run({ facts: {}, answer: 'a man took my money', question_id: 'what' }, model);
  assert.match(model.calls[0].system, /FIRST PERSON as the victim/);
  assert.match(model.calls[0].system, /Never write "the user"/);
  assert.match(model.calls[0].system, /minutes_ago/);
  const hi = stub(facts({ what_happened: 'x' }));
  await handleReport({ lang: 'hi', facts: {}, answer: 'x', question_id: 'what' }, { callModel: hi, now: NOW });
  assert.match(hi.calls[0].system, /मैंने/);
});

// ---- stage 9: not every "I was cheated" answer is a fraud report ----
import { REPORT_HELP } from '../server/content.js';

test('account blocked as the first answer: help returned, no Q2, no fraud summary', async () => {
  const r = await run({ facts: {}, answer: 'मेरा खाता ब्लॉक हो गया है, मैं क्या करूँ?', question_id: 'what' }, stub(withSituation('service_problem', { what_happened: 'Account blocked.' })));
  assert.equal(r.done, true);
  assert.equal(r.situation, 'service_problem');
  assert.equal(r.next_question_id, null);
  assert.equal(r.summary, null);
  assert.deepEqual(r.help, REPORT_HELP.service_problem);
  assert.match(r.help.en, /not a scam report/);
  assert.match(r.help.en, /card or passbook/);
  assert.match(r.help.hi, /कार्ड या पासबुक/);
});

test('suspicious but nothing paid or shared: help mentions Check message and cybercrime.gov.in', async () => {
  const r = await run({ facts: {}, answer: "someone called saying KYC expired, I didn't share anything", question_id: 'what' }, stub(withSituation('asked_not_shared')));
  assert.equal(r.done, true);
  assert.equal(r.situation, 'asked_not_shared');
  assert.equal(r.summary, null);
  assert.match(r.help.en, /Check message/);
  assert.match(r.help.en, /cybercrime\.gov\.in/);
  assert.match(r.help.hi, /संदेश जाँचें/);
});

test('B2 courier (lost_money) continues with the questions as before', async () => {
  const r = await run({ facts: {}, answer: 'I paid 2000 to a courier man on UPI', question_id: 'what' },
    stub(withSituation('lost_money', { what_happened: 'I paid a courier.', amount: '2000' })));
  assert.equal(r.done, undefined);
  assert.equal(r.help, undefined);
  assert.equal(r.next_question_id, 'time');
});

test('unclear, missing or invalid situation asks the clarify question', async () => {
  for (const model of [stub(withSituation('unclear', { what_happened: 'x' })), stub(facts({ what_happened: 'x' })), stub(withSituation('banana', { what_happened: 'x' })), stub('not json')]) {
    const r = await run({ facts: {}, answer: 'something happened', question_id: 'what' }, model);
    assert.equal(r.help, undefined);
    assert.equal(r.situation, 'unclear');
    assert.equal(r.next_question_id, 'clarify');
  }
});

test('the old name no_loss_suspicious still works as an alias for asked_not_shared', async () => {
  const r = await run({ facts: {}, answer: 'x', question_id: 'what' }, stub({ ...facts(), situation: 'no_loss_suspicious' }));
  assert.equal(r.situation, 'asked_not_shared');
  assert.deepEqual(r.help, REPORT_HELP.no_loss_suspicious);
});

test('only the first answer (or the clarify answer) decides the situation; the track is carried', async () => {
  const r = await run({ facts: { what_happened: 'paid' }, situation: 'lost_money', answer: 'my account is blocked', question_id: 'time' }, stub(withSituation('service_problem', { time_of_payment: 'now' })));
  assert.equal(r.help, undefined);
  assert.equal(r.situation, 'lost_money');
  assert.equal(r.next_question_id, 'amount');
});

test('extraction prompt explains situation with examples', async () => {
  const model = stub(withSituation('unclear'));
  await run({ facts: {}, answer: 'x', question_id: 'what' }, model);
  assert.match(model.calls[0].system, /service_problem/);
  assert.match(model.calls[0].system, /asked_not_shared/);
  assert.match(model.calls[0].system, /shared_details/);
  assert.match(model.calls[0].system, /मेरा खाता ब्लॉक हो गया है/);
});

test('help texts never ask for secrets (filter-safe) and carry no stray numbers or links', async () => {
  const { filterText } = await import('../server/safety.js');
  for (const h of Object.values(REPORT_HELP)) {
    for (const lang of ['en', 'hi']) {
      const f = filterText(h[lang], lang);
      assert.equal(f.blocked, false, h[lang]);
      assert.equal(f.text, h[lang]);
    }
  }
});
