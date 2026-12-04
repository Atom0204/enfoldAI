// Part B situation-based question tracks (added after a user test: "account frozen, gave OTP" was asked "what time did you pay?").
import test from 'node:test';
import assert from 'node:assert/strict';
import { handleReport, buildSummary, emptyFacts, nextQuestionId, cleanFacts, FACTS_SCHEMA } from '../server/partB.js';
import { SHARED_URGENT_TEXT, REPORT_QUESTIONS, REPORT_HELP } from '../server/content.js';
import { filterText } from '../server/safety.js';

const NOW = new Date('2026-12-04T06:00:00Z'); // 11:30 am IST
const facts = (over = {}) => ({ ...emptyFacts(), ...over });
const withSituation = (situation, over = {}) => ({ ...facts(over), situation });
const stub = (obj) => {
  const calls = [];
  const fn = async (args) => { calls.push(args); return typeof obj === 'string' ? obj : JSON.stringify(obj); };
  fn.calls = calls;
  return fn;
};
const run = (args, model) => handleReport({ lang: 'en', steps: {}, ...args }, { callModel: model, now: NOW });
const FROZEN = 'My account was frozen and they asked me for an OTP to unblock it.';

test('frozen account + gave the OTP: shared_details, bank urgent line, first question is not a payment question', async () => {
  const fresh = await run({ facts: {}, answer: `${FROZEN} I gave it.`, question_id: 'what' }, stub(withSituation('shared_details', { what_happened: 'x' })));
  assert.equal(fresh.situation, 'shared_details');
  assert.deepEqual(fresh.urgent_extra, SHARED_URGENT_TEXT);
  assert.match(fresh.urgent_extra.en, /number printed on your card or passbook/);
  assert.match(fresh.urgent_extra.en, /block your card and account/);
  assert.match(fresh.urgent_extra.en, /1930/);
  assert.match(fresh.urgent_extra.hi, /कार्ड या पासबुक/);
  assert.equal(fresh.next_question_id, 'shared_what');
  // when the answer already said what was shared, ask the time of sharing next (still not a payment question)
  const known = await run({ facts: {}, answer: `${FROZEN} I gave it.`, question_id: 'what' }, stub(withSituation('shared_details', { what_happened: 'x', shared_what: ['OTP'] })));
  assert.equal(known.next_question_id, 'time_shared');
});

test('frozen account + asked for OTP but did not give it: fixed help, no questions', async () => {
  const r = await run({ facts: {}, answer: 'My account was frozen and they asked me for an OTP, I did not give it.', question_id: 'what' }, stub(withSituation('asked_not_shared')));
  assert.equal(r.done, true);
  assert.equal(r.situation, 'asked_not_shared');
  assert.deepEqual(r.help, REPORT_HELP.asked_not_shared);
  assert.equal(r.next_question_id, null);
  assert.equal(r.urgent_extra, undefined);
});

test('account blocked with no request from anyone stays service_problem', async () => {
  const r = await run({ facts: {}, answer: 'My account is blocked, what do I do?', question_id: 'what' }, stub(withSituation('service_problem')));
  assert.equal(r.done, true);
  assert.deepEqual(r.help, REPORT_HELP.service_problem);
});

test('frozen account + asked for OTP, nothing said about giving it: unclear, then the clarify question', async () => {
  const r = await run({ facts: {}, answer: FROZEN, question_id: 'what' }, stub(withSituation('unclear', { what_happened: FROZEN })));
  assert.equal(r.next_question_id, 'clarify');
  assert.equal(r.urgent_extra, undefined);
});

test('B2 courier: lost_money track, no extra urgent line, same summary as before', async () => {
  const model = stub(withSituation('lost_money', {
    what_happened: 'I paid a courier man.', time_of_payment: 'about 10 minutes ago', amount: '2000', payment_method: 'UPI', app: 'PhonePe',
  }));
  const first = await run({ facts: {}, answer: 'I paid 2000 rupees to a courier man on UPI ten minutes ago', question_id: 'what' }, model);
  assert.equal(first.situation, 'lost_money');
  assert.equal(first.next_question_id, 'scammer');
  assert.equal(first.urgent_extra, undefined);
  const last = await run({ facts: first.facts, situation: 'lost_money', answer: 'no', question_id: 'ref', steps: { called1930: true } }, stub(facts({})));
  assert.equal(last.next_question_id, null);
  assert.match(last.summary, /Date and time of payment: about 10 minutes ago/);
  assert.match(last.summary, /Amount lost: ₹2000/);
  assert.match(last.summary, /How paid: UPI \(app: PhonePe\)/);
  assert.match(last.summary, /Transaction reference: not available/);
});

test('clarify: "I shared the OTP" goes to the shared_details track with the bank line', async () => {
  const r = await run({ facts: { what_happened: FROZEN }, answer: 'I shared the OTP', question_id: 'clarify' },
    stub(withSituation('shared_details', { shared_what: ['OTP'] })));
  assert.equal(r.situation, 'shared_details');
  assert.deepEqual(r.urgent_extra, SHARED_URGENT_TEXT);
  assert.equal(r.next_question_id, 'time_shared');
});

test('clarify: lost money, nothing shared, or still unclear', async () => {
  const lost = await run({ facts: {}, answer: 'I paid money', question_id: 'clarify' }, stub(withSituation('lost_money')));
  assert.equal(lost.situation, 'lost_money');
  assert.equal(lost.next_question_id, 'time');
  const none = await run({ facts: {}, answer: 'No, nothing', question_id: 'clarify' }, stub(withSituation('asked_not_shared')));
  assert.equal(none.done, true);
  assert.deepEqual(none.help, REPORT_HELP.asked_not_shared);
  for (const sit of ['unclear', 'service_problem']) {
    const r = await run({ facts: {}, answer: 'not sure', question_id: 'clarify' }, stub(withSituation(sit)));
    assert.equal(r.situation, 'lost_money'); // safe default track, neutral first question
    assert.equal(r.next_question_id, 'time');
    assert.equal(r.help, undefined);
  }
  assert.match(REPORT_QUESTIONS.find((q) => q.id === 'time').en, /did this happen/);
});

test('shared_details: money_lost "no" skips amount and method; "yes" asks amount then method', () => {
  const base = { what_happened: 'x', shared_what: ['OTP'], time_of_payment: 't' };
  const next = (over, answered) => nextQuestionId(facts({ ...base, ...over }), answered, 'shared_details');
  assert.equal(next({}, 'time_shared'), 'money_lost');
  assert.equal(next({ money_lost: 'no' }, 'money_lost'), 'contact');
  assert.equal(next({ money_lost: 'unsure' }, 'money_lost'), 'contact');
  assert.equal(next({ money_lost: 'yes' }, 'money_lost'), 'amount');
  assert.equal(next({ money_lost: 'yes', amount: '5000' }, 'amount'), 'method');
  assert.equal(next({ money_lost: 'yes', amount: '5000', payment_method: 'UPI', app: 'PhonePe' }, 'method'), 'contact');
  assert.equal(next({ money_lost: 'yes', contact_channel: 'call' }, 'method'), 'scammer');
  assert.equal(next({ money_lost: 'no', contact_channel: 'call', scammer_details: 'Ravi' }, 'contact'), null);
});

test('shared_details through handleReport keeps the track and unions shared_what', async () => {
  let r = await run({ facts: { what_happened: 'x', shared_what: ['PIN'] }, situation: 'shared_details', answer: 'OTP and my card details', question_id: 'shared_what' },
    stub(facts({ shared_what: ['OTP', 'CARD_DETAILS'] })));
  assert.deepEqual(r.facts.shared_what, ['OTP', 'PIN', 'CARD_DETAILS']);
  assert.equal(r.situation, 'shared_details');
  assert.equal(r.next_question_id, 'time_shared');
  r = await run({ facts: r.facts, situation: 'shared_details', answer: 'yes, 5000', question_id: 'money_lost' }, stub(facts({ money_lost: 'yes', amount: '5000' })));
  assert.equal(r.facts.money_lost, 'yes');
  assert.equal(r.next_question_id, 'method'); // amount already known
});

test('facts schema and cleaning: shared_what enum, money_lost enum, contact_channel', () => {
  for (const k of ['shared_what', 'money_lost', 'contact_channel']) assert.ok(FACTS_SCHEMA.required.includes(k), k);
  const c = cleanFacts({ shared_what: ['OTP', 'BANANA', 'PIN'], money_lost: 'maybe', contact_channel: 'a call from 9876543210' });
  assert.deepEqual(c.shared_what, ['OTP', 'PIN']);
  assert.equal(c.money_lost, null);
  assert.equal(c.contact_channel, 'a call from XXXX3210');
  assert.equal(cleanFacts({ shared_what: ['BANANA'] }).shared_what, null);
  assert.equal(cleanFacts({ money_lost: 'unsure' }).money_lost, 'unsure');
});

test('an OTP or card number the user says anyway is masked before the model and never returned', async () => {
  const model = stub(withSituation('shared_details', { shared_what: ['OTP'], scammer_details: 'code 482913' }));
  const r = await run({ facts: {}, answer: 'I gave OTP 482913 and my card 4111111111111111', question_id: 'what' }, model);
  const sent = JSON.stringify(model.calls[0]);
  assert.ok(!sent.includes('482913') && !sent.includes('4111111111111111'));
  assert.ok(sent.includes('XXXX2913') && sent.includes('XXXX1111'));
  assert.ok(!JSON.stringify(r).includes('482913'));
});

test('shared_details summary (EN and HI): labels, no OTP value, only amounts, 1930, times and masked digits', () => {
  const f = facts({
    what_happened: 'My account was frozen. They asked for my OTP and I gave it.', shared_what: ['OTP'], minutes_ago: 20,
    money_lost: 'yes', amount: '5000', payment_method: 'UPI', app: 'PhonePe', contact_channel: 'phone call',
    scammer_details: 'Rakesh from bank, number XXXX3210',
  });
  const en = buildSummary(f, 'en', { called1930: true }, NOW, 'shared_details');
  assert.match(en, /What I shared: OTP \(the number itself is not recorded\)/);
  assert.match(en, /Money lost: yes ₹5000/);
  assert.match(en, /How paid: UPI \(app: PhonePe\)/);
  assert.match(en, /How they contacted me: phone call/);
  assert.match(en, /Date and time I shared it: about 11:10 am/);
  assert.match(en, /Called 1930: yes; Called bank: not yet/);
  assert.match(en, /File a complaint at cybercrime\.gov\.in or call 1930\. Keep this summary\.$/);
  assert.ok(!/Amount lost|Transaction reference/.test(en));
  const hi = buildSummary(f, 'hi', {}, NOW, 'shared_details');
  assert.match(hi, /मैंने क्या बताया: OTP/);
  assert.match(hi, /पैसे गए: हाँ ₹5000/);
  for (const s of [en, hi]) {
    const stripped = s.replace(/₹\d+/g, '').replace(/\b1930\b/g, '').replace(/XXXX\d+/g, '').replace(/\d{1,2}:\d{2}/g, '')
      .replace(/\d+ (minutes|मिनट)/g, '').replace(/\d{2} \w{3} \d{4}/g, '');
    assert.ok(!/\d/.test(stripped), stripped);
  }
  const no = buildSummary(facts({ shared_what: ['PIN', 'REMOTE_APP'], money_lost: 'no' }), 'en', {}, NOW, 'shared_details');
  assert.match(no, /What I shared: PIN, I installed a remote-access app/);
  assert.match(no, /Money lost: no\n/);
  assert.match(buildSummary(facts({ shared_what: ['OTP'] }), 'en', {}, NOW, 'shared_details'), /Money lost: not sure yet/);
});

test('every Part B question (en + hi) passes the safety filter and asks for no secret', () => {
  const SECRET = /\b(otp|pin|cvv|password|code)\b|ओटीपी|पिन|कोड|पासवर्ड/i;
  const REQUEST = /\b(tell|share|give|send|enter|type|read|provide|say|confirm)\b|बताइए|बताएं|भेजिए|डालिए|दीजिए|बोलिए|लिखिए|सुनाइए|पढ़िए/;
  const NEGATION = /\b(not|never|don't)\b|मत|\bन\b|नहीं/;
  for (const q of [...REPORT_QUESTIONS, { id: 'urgent_extra', ...SHARED_URGENT_TEXT }]) {
    for (const lang of ['en', 'hi']) {
      const f = filterText(q[lang], lang);
      assert.equal(f.blocked, false, `${q.id} ${lang}`);
      assert.equal(f.text, q[lang]);
      for (const sentence of q[lang].split(/(?<=[.?!।])\s+/)) {
        if (SECRET.test(sentence) && REQUEST.test(sentence)) assert.ok(NEGATION.test(sentence), `${q.id} ${lang}: ${sentence}`);
      }
    }
  }
  const sw = REPORT_QUESTIONS.find((q) => q.id === 'shared_what');
  assert.match(sw.en, /Do not say the number/);
  assert.match(sw.hi, /नंबर ख़ुद मत बोलिए/);
  const cl = REPORT_QUESTIONS.find((q) => q.id === 'clarify');
  assert.match(cl.en, /do not say the numbers/i);
  assert.match(cl.hi, /नंबर न बोलिए/);
});
