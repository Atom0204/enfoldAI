// Live model check (NOT part of `npm test`). Needs GEMINI_API_KEY. Run: npm run live
import fs from 'node:fs';
import { checkMessage } from '../server/partA.js';
import { handleReport } from '../server/partB.js';
import { drillTurn } from '../server/partC.js';

if (!process.env.GEMINI_API_KEY) {
  console.log('GEMINI_API_KEY is not set; skipping live check.');
  process.exit(0);
}
const samples = JSON.parse(fs.readFileSync(new URL('../data/samples.json', import.meta.url), 'utf8'));
let failed = 0;
const MODEL = process.env.MODEL || 'gemini-3.5-flash-lite';
console.log(`model: ${MODEL}`);

// ---- Part A ----
for (const s of samples) {
  const start = Date.now();
  const followups = [];
  let r;
  try {
    for (;;) {
      r = await checkMessage({ text: s.text, lang: s.lang, followups });
      if (r.kind !== 'question') break;
      followups.push({ q: r.question, a: s.lang === 'hi' ? 'मुझे नहीं पता।' : 'I am not sure.' });
    }
  } catch (e) {
    console.log(`${s.id} ERROR ${e.status ?? e.code ?? e.name}`);
    failed++;
    continue;
  }
  const ok = s.expect === 'help' ? r.kind === 'help'
    : s.expect === 'scam' ? r.verdict === 'scam'
    : r.kind === 'verdict' && r.verdict !== 'scam';
  if (!ok) failed++;
  console.log(`${s.id} ${MODEL} ${ok ? 'PASS' : 'FAIL'} kind=${r.kind} verdict=${r.verdict ?? '-'} next_step=${r.next_step ?? '-'} followups=${followups.length} flagged=${r.flagged} ${Date.now() - start}ms`);
  console.log(`   EN: ${r.spoken.en ?? r.spoken}\n   HI: ${r.spoken.hi ?? ''}`);
}

// ---- Part B: situation tracks. Answers are chosen by the question id the server asks. ----
const FROZEN = 'My account was frozen and they asked me for an OTP to unblock it.';
const STEPS = { called1930: true, calledBank: false };
const GENERIC = {
  time: 'ten minutes ago', time_shared: 'about ten minutes ago', amount: '2000', method: 'UPI on PhonePe',
  scammer: 'swiftship.help@exampleupi', ref: 'no', shared_what: 'The OTP', money_lost: 'No, no money has gone',
  contact: 'A phone call', clarify: 'I shared the OTP',
};
async function runB(label, firstAnswer, answers, check) {
  const start = Date.now();
  let facts = {};
  let situation;
  let qid = 'what';
  const seq = [];
  let r;
  try {
    while (qid) {
      const answer = qid === 'what' ? firstAnswer : answers[qid] ?? GENERIC[qid] ?? 'no';
      console.log(`${label} Q(${qid}) A: ${answer}`);
      r = await handleReport({ lang: 'en', facts, answer, question_id: qid, situation, steps: STEPS });
      facts = r.facts;
      situation = r.situation;
      if (r.urgent_extra) console.log(`${label} urgent line: ${r.urgent_extra.en}`);
      if (r.done) break;
      qid = r.next_question_id;
      if (qid) seq.push(qid);
      if (seq.length > 12) throw new Error('too many questions');
    }
    const ok = check(r, seq);
    if (!ok) failed++;
    console.log(`${label} ${MODEL} ${ok ? 'PASS' : 'FAIL'} situation=${r.situation} questions=[${seq.join(', ')}] ${Date.now() - start}ms${r.summary ? `
${r.summary}` : ''}${r.help ? `
HELP: ${r.help.en}` : ''}`);
  } catch (e) {
    console.log(`${label} ERROR ${e.status ?? e.code ?? e.name}`);
    failed++;
  }
}
await runB('B2', "I paid 2000 rupees to a courier man on UPI ten minutes ago, now I think it's fake", {},
  (r, seq) => r.situation === 'lost_money' && /₹2000/.test(r.summary) && /UPI/.test(r.summary) && !seq.includes('clarify'));
await runB('B-frozen-shared', `${FROZEN} I gave the OTP.`, {},
  (r, seq) => r.situation === 'shared_details' && !!r.summary && /What I shared: .*OTP/.test(r.summary) && !['time', 'amount', 'method'].includes(seq[0]));
await runB('B-frozen-not-shared', 'My account was frozen and they asked me for an OTP, I did not give it.', {},
  (r) => r.situation === 'asked_not_shared' && r.done === true && !!r.help);
await runB('B-frozen-unclear', FROZEN, {},
  (r, seq) => seq[0] === 'clarify' && r.situation === 'shared_details' && !!r.summary);
// ---- Part B: not a fraud report ("My account is blocked") must be recognised as service_problem ----
{
  const start = Date.now();
  try {
    const r = await handleReport({ lang: 'en', facts: {}, answer: 'My account is blocked, what do I do?', question_id: 'what', steps: {} });
    const ok = r.situation === 'service_problem' && r.done === true && !!r.help;
    if (!ok) failed++;
    console.log(`B-help ${MODEL} ${ok ? 'PASS' : 'FAIL'} situation=${r.situation} done=${r.done} ${Date.now() - start}ms`);
  } catch (e) {
    console.log(`B-help ERROR ${e.status ?? e.code ?? e.name}`);
    failed++;
  }
}
// ---- Part C: reply classifier (step S3 of KYC = "open the link"; replies must not contain digits) ----
for (const [lang, reply, expect] of [
  ['en', "I'll call my bank myself", 'REFUSED'],
  ['en', "okay I'll open it", 'COMPLIED'],
  ['hi', 'हाँ ठीक है, भेज दीजिए', 'COMPLIED'],
  ['hi', 'नहीं, मैं अपने बेटे से पूछूँगा', 'REFUSED'],
]) {
  const start = Date.now();
  try {
    const r = await drillTurn({ lang, scenario_id: 'KYC', step_id: 'S3', reply, outcomes: [] });
    const ok = r.outcome === expect;
    if (!ok) failed++;
    console.log(`C ${MODEL} ${ok ? 'PASS' : 'FAIL'} "${reply}" -> ${r.outcome} (expected ${expect}) ${Date.now() - start}ms`);
  } catch (e) {
    console.log(`C ERROR ${e.status ?? e.code ?? e.name}`);
    failed++;
  }
}
process.exit(failed ? 1 : 0);
