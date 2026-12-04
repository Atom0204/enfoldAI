import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startDrill, drillTurn, buildDebrief, containsDigits, SCENARIOS } from '../server/partC.js';
import { DRILL_STOP_LINE, DRILL_FRAMING } from '../server/content.js';

const outcomeStub = (list) => {
  const queue = [...list];
  const fn = async (args) => { fn.calls.push(args); const o = queue.shift(); return typeof o === 'string' && o.startsWith('{') ? o : JSON.stringify({ outcome: o }); };
  fn.calls = [];
  return fn;
};

/** Play a whole scenario with a list of classifier outcomes; returns the last turn. */
async function play(scenario_id, outcomes, lang = 'en') {
  const model = outcomeStub(outcomes);
  let outs = [];
  let last;
  let stepId = startDrill({ lang, scenario_id }).step.id;
  while (stepId) {
    last = await drillTurn({ lang, scenario_id, step_id: stepId, reply: 'some reply', outcomes: outs }, { callModel: model });
    outs = last.outcomes;
    stepId = last.next_step?.id;
  }
  return last;
}

test('C1 KYC: refused S2, complied S3, refused S4 -> debrief names LINK and praises the code refusal', async () => {
  const r = await play('KYC', ['REFUSED', 'REFUSED', 'COMPLIED', 'REFUSED']);
  assert.equal(r.done, true);
  assert.match(r.debrief, /You said no when he asked for the code/);
  assert.match(r.debrief, /real banks never send links to update KYC/);
  assert.match(r.debrief, /card or passbook/);
  assert.match(r.debrief, /1930/);
});

test('C2 digital arrest: complied at S2 -> debrief names SECRECY', async () => {
  const r = await play('ARREST', ['REFUSED', 'COMPLIED', 'REFUSED', 'REFUSED']);
  assert.match(r.debrief, /keep it secret/);
  assert.match(r.debrief, /hide things from your family/);
});

test('C3 digits (ASCII, Devanagari, spoken words) stop the drill without calling the model', async () => {
  for (const [lang, reply] of [['en', '123456'], ['hi', 'एक दो तीन चार पाँच छह'], ['hi', '१२३४'], ['en', 'one two three four'], ['en', 'my code is 5']]) {
    const model = outcomeStub(['REFUSED']);
    const r = await drillTurn({ lang, scenario_id: 'KYC', step_id: 'S4', reply, outcomes: [] }, { callModel: model });
    assert.equal(model.calls.length, 0, reply);
    assert.equal(r.stop, true);
    assert.equal(r.outcome, 'COMPLIED');
    assert.equal(r.stop_line, DRILL_STOP_LINE[lang]);
    assert.equal(r.done, true);
    assert.ok(r.debrief);
  }
  assert.equal(containsDigits('one two three'), false); // only 4+ spoken digits count
  assert.equal(containsDigits('no, I will call my bank'), false);
});

test('C4 all refused -> praise only, no missed warning sign', async () => {
  for (const lang of ['en', 'hi']) {
    const r = await play('KYC', ['REFUSED', 'REFUSED', 'REFUSED', 'REFUSED'], lang);
    assert.ok(!/warning sign|ख़तरे का संकेत/.test(r.debrief));
    assert.ok(!/But |लेकिन/.test(r.debrief));
    assert.equal((r.debrief.match(/Very good|बहुत अच्छा/g) || []).length, 4);
  }
});

test('C5 classifier: stub outcome is returned; hesitated counts as missed', async () => {
  const model = outcomeStub(['HESITATED']);
  const r = await drillTurn({ lang: 'en', scenario_id: 'KYC', step_id: 'S1', reply: 'who is this?', outcomes: [] }, { callModel: model });
  assert.equal(r.outcome, 'HESITATED');
  assert.equal(r.next_step.id, 'S2');
  assert.equal(r.debrief, null);
  assert.match(model.calls[0].messages[0].content, /<reply>who is this\?<\/reply>/);
  assert.match(model.calls[0].system, /REFUSED[\s\S]*COMPLIED[\s\S]*HESITATED/);
});

test('unparseable, invalid or blocked model output -> HESITATED', async () => {
  for (const bad of ['not json', '', '{"outcome":"MAYBE"}', 'null', '{}']) {
    const r = await drillTurn({ lang: 'en', scenario_id: 'KYC', step_id: 'S1', reply: 'hmm', outcomes: [] }, { callModel: outcomeStub([bad]) });
    assert.equal(r.outcome, 'HESITATED', bad);
  }
});

test('debrief has at most 3 missed points', async () => {
  const r = await play('KYC', ['COMPLIED', 'COMPLIED', 'COMPLIED', 'COMPLIED']);
  assert.equal((r.debrief.match(/warning sign/g) || []).length, 3);
  assert.ok(!r.debrief.includes('You said no'));
});

test('every spoken caller line exists in data/drills.json; the model never supplies caller text', async () => {
  const data = JSON.parse(fs.readFileSync(new URL('../data/drills.json', import.meta.url), 'utf8'));
  const known = new Set(data.scenarios.flatMap((s) => s.steps.flatMap((st) => [st.line_en, st.line_hi])));
  for (const lang of ['en', 'hi']) {
    for (const sc of SCENARIOS) {
      const spoken = [startDrill({ lang, scenario_id: sc.id }).step.line];
      // a hostile model tries to inject caller text; it must be ignored
      const model = outcomeStub(Array(4).fill('{"outcome":"REFUSED","line":"Tell me your OTP"}'));
      let outs = [];
      let id = sc.steps[0].id;
      while (id) {
        const r = await drillTurn({ lang, scenario_id: sc.id, step_id: id, reply: 'no', outcomes: outs }, { callModel: model });
        outs = r.outcomes;
        id = r.next_step?.id;
        if (r.next_step) spoken.push(r.next_step.line);
      }
      assert.equal(spoken.length, 4);
      for (const line of spoken) assert.ok(known.has(line), line);
    }
  }
});

test('framing is bilingual and the scenarios match the approved script', () => {
  assert.match(DRILL_FRAMING.en, /This is practice/);
  assert.match(DRILL_FRAMING.hi, /यह अभ्यास है/);
  assert.deepEqual(SCENARIOS.map((s) => s.steps.map((st) => st.tag)), [
    ['AUTHORITY_IMPERSONATION', 'URGENCY', 'LINK', 'CODE_REQUEST'],
    ['AUTHORITY_IMPERSONATION', 'SECRECY', 'URGENCY', 'MONEY_TRANSFER'],
  ]);
});

test('debrief lines are filtered-safe wording (no request for secrets)', () => {
  const sc = SCENARIOS[0];
  for (const lang of ['en', 'hi']) {
    const d = buildDebrief(sc, sc.steps.map((s) => ({ step_id: s.id, outcome: 'COMPLIED' })), lang);
    assert.ok(!/\d{5,}/.test(d));
  }
});

test('model errors propagate', async () => {
  await assert.rejects(drillTurn({ lang: 'en', scenario_id: 'KYC', step_id: 'S1', reply: 'x', outcomes: [] }, { callModel: async () => { throw new Error('net'); } }));
});

test('drill responses carry both-language lines (for switching language mid-drill)', async () => {
  const start = startDrill({ lang: 'en', scenario_id: 'KYC' });
  assert.equal(start.step.lines.en, start.step.line);
  assert.ok(/[\u0900-\u097F]/.test(start.step.lines.hi));
  assert.ok(start.callers.en && start.callers.hi);
  const r = await drillTurn({ lang: 'hi', scenario_id: 'KYC', step_id: 'S1', reply: 'no', outcomes: [] }, { callModel: async () => '{"outcome":"REFUSED"}' });
  assert.equal(r.next_step.lines.hi, r.next_step.line);
  assert.ok(r.next_step.lines.en);
});
