import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkMessage } from './partA.js';
import { handleReport, QUESTION_IDS } from './partB.js';
import { APP_VERSION } from '../public/speech-utils.js';
import { startDrill, drillTurn, SCENARIOS, SCENARIO_IDS } from './partC.js';
import { callModel as realCallModel } from './llm.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const MAX_LEN = 2000;
const isText = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= MAX_LEN;

export function createApp({ callModel = realCallModel } = {}) {
  const app = express();
  app.use(express.json({ limit: '50kb' }));
  app.use('/api', (_req, res, next) => { res.setHeader('X-App-Version', APP_VERSION); next(); });
  // no-cache: phones must revalidate, so an updated app.js is never hidden behind a stale copy
  app.use(express.static(path.join(here, '..', 'public'), { setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache') }));

  app.post('/api/check', async (req, res) => {
    const { text, lang, followups = [] } = req.body ?? {};
    const okFollowups = Array.isArray(followups) && followups.length <= 2
      && followups.every((f) => f && isText(f.q) && isText(f.a));
    if (!isText(text) || !['hi', 'en'].includes(lang) || !okFollowups) {
      return res.status(400).json({ error: 'bad_request' });
    }
    try {
      res.json(await checkMessage({ text, lang, followups }, { callModel }));
    } catch (e) {
      console.error('check failed:', e.code ?? e.status ?? e.name); // never log user text
      res.status(e.code === 'NO_API_KEY' ? 503 : 502).json({ error: 'model_unavailable' });
    }
  });

  app.post('/api/report', async (req, res) => {
    const { lang, facts = {}, answer, question_id, steps = {}, situation } = req.body ?? {};
    if (!['hi', 'en'].includes(lang) || !isText(answer) || !QUESTION_IDS.includes(question_id)
        || typeof facts !== 'object' || facts === null || typeof steps !== 'object' || steps === null) {
      return res.status(400).json({ error: 'bad_request' });
    }
    try {
      res.json(await handleReport(
        { lang, facts, answer, question_id, situation: typeof situation === 'string' ? situation : undefined, steps: { called1930: steps.called1930 === true, calledBank: steps.calledBank === true } },
        { callModel },
      ));
    } catch (e) {
      console.error('report failed:', e.code ?? e.status ?? e.name); // never log user text
      res.status(e.code === 'NO_API_KEY' ? 503 : 502).json({ error: 'model_unavailable' });
    }
  });

  app.post('/api/drill', async (req, res) => {
    const { lang, scenario_id, step_id, reply, outcomes = [] } = req.body ?? {};
    const sc = SCENARIOS.find((s) => s.id === scenario_id);
    if (!['hi', 'en'].includes(lang) || !SCENARIO_IDS.includes(scenario_id)) {
      return res.status(400).json({ error: 'bad_request' });
    }
    if (step_id === undefined) return res.json(startDrill({ lang, scenario_id })); // start: framing + first line
    if (!sc.steps.some((s) => s.id === step_id) || !isText(reply) || !Array.isArray(outcomes) || outcomes.length > 8) {
      return res.status(400).json({ error: 'bad_request' });
    }
    try {
      res.json(await drillTurn({ lang, scenario_id, step_id, reply, outcomes }, { callModel }));
    } catch (e) {
      console.error('drill failed:', e.code ?? e.status ?? e.name); // never log user text
      res.status(e.code === 'NO_API_KEY' ? 503 : 502).json({ error: 'model_unavailable' });
    }
  });
  return app;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => console.log(`enfoldAI on http://localhost:${port}`));
}
