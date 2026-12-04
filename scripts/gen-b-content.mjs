// One-off helper: regenerates public/b-content.js from server/content.js.
import fs from 'node:fs';
import { URGENT_TEXT, SHARED_URGENT_TEXT, REPORT_QUESTIONS } from '../server/content.js';

const questions = REPORT_QUESTIONS.map(({ id, en, hi }) => ({ id, en, hi }));
const body = JSON.stringify({ urgent: URGENT_TEXT, urgentShared: SHARED_URGENT_TEXT, questions }, null, 2);
fs.writeFileSync(
  new URL('../public/b-content.js', import.meta.url),
  `// Mirror of URGENT_TEXT, SHARED_URGENT_TEXT and REPORT_QUESTIONS in server/content.js (no build step).\n// tests/partB.test.js fails if they drift apart. Regenerate: node scripts/gen-b-content.mjs\nwindow.B_CONTENT = ${body};\n`,
);
