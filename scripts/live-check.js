// Live model check (NOT part of `npm test`). Needs GEMINI_API_KEY. Run: npm run live
import fs from 'node:fs';
import { checkMessage } from '../server/partA.js';
import { handleReport } from '../server/partB.js';
import { REPORT_QUESTIONS } from '../server/content.js';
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

// ---- Part B: B2 fake courier (answers are given in order to whichever questions are asked) ----
{
  // Answers are chosen by the question the server asks (by id), not by order.
  const answerFor = {
    what: "I paid 2000 rupees to a courier man on UPI ten minutes ago, now I think it's fake",
    time: 'ten minutes ago',
    amount: '2000',
    method: 'UPI on PhonePe',
    scammer: 'swiftship.help@exampleupi',
    ref: 'no',
  };
  const start = Date.now();
  let facts = {};
  let qid = REPORT_QUESTIONS[0].id;
  let asked = 0;
  let summary = null;
  try {
    while (qid) {
      const answer = answerFor[qid] ?? 'no';
      console.log(`B2 Q(${qid}) A: ${answer}`);
      const r = await handleReport({ lang: 'en', facts, answer, question_id: qid, steps: { called1930: true, calledBank: false } });
      facts = r.facts;
      asked++;
      qid = r.next_question_id;
      summary = r.summary;
    }
    const ok = /₹2000/.test(summary) && /UPI/.test(summary);
    if (!ok) failed++;
    console.log(`B2 ${MODEL} ${ok ? 'PASS' : 'FAIL'} questions_asked=${asked} ${Date.now() - start}ms\n${summary}`);
  } catch (e) {
    console.log(`B2 ERROR ${e.status ?? e.code ?? e.name}`);
    failed++;
  }
}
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
