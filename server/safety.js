import { FALLBACK_TEXT } from './content.js';

// ---------- request detection ----------
// A sentence is blocked only when a banned term is the object of a REQUEST VERB aimed at the user
// (verb within WINDOW words of the term), unless the verb is negated ("never share", "मत बताइए")
// or the request is merely described ("it asks you to install", "माँग रहा है").
const WINDOW = 5;

const BANNED = [
  /\botp\b/i, /ओटीपी/, /\bcode\b/i, /कोड/, /\bpin\b/i, /पिन/, /\bcvv\b/i, /\bpassword\b/i, /पासवर्ड/,
  /card\s+number/i, /account\s+number/i, /खाता\s*संख्या/,
  /\binstall/i, /\bdownload/i, /इंस्टॉल/, /डाउनलोड/,
  /anydesk/i, /teamviewer/i, /quicksupport/i,
  /screen\s*shar/i, /share\s+your\s+screen/i, /स्क्रीन\s*शेयर/,
  /\b(send|transfer|pay)\b[^.!?]{0,25}\b(money|rupees|funds)\b/i,
  /\b(send|transfer|pay)\s+(me\s+|us\s+|them\s+)?(₹|rs\b|inr\b|\d)/i,
  /पैसे\s*भेज/, /ट्रांसफर/,
].map((re) => new RegExp(re.source, re.flags + 'g'));

const nset = (arr) => new Set(arr.map((w) => w.normalize('NFD'))); // nukta-safe
const EN_VERBS = new Set(['tell', 'share', 'give', 'send', 'enter', 'type', 'read', 'provide', 'say',
  'confirm', 'install', 'download', 'open', 'transfer', 'pay', 'what', "what's"]);
const HI_VERBS = nset(['बताइए', 'बताईए', 'बताएं', 'बताओ', 'भेजिए', 'भेजें', 'भेजो', 'डालिए', 'डालें', 'दीजिए', 'दें',
  'बोलिए', 'बोलो', 'लिखिए', 'लिखें', 'सुनाइए', 'सुनाएं', 'पढ़िए', 'पढ़कर']);
const HI_QUESTION_NEXT = nset(['है', 'हैं', 'आया', 'आई', 'आए']); // "<term> क्या है / क्या आया"
const HI_LOAN = nset(['शेयर', 'इंस्टॉल', 'डाउनलोड', 'ट्रांसफर']);
const HI_DO = nset(['कीजिए', 'करें', 'करो']);
const EN_DESCRIBE = new Set(['ask', 'asks', 'asked', 'asking', 'want', 'wants', 'wanted', 'demand', 'demands',
  'demanding', 'request', 'requests', 'requesting', 'told', 'tells', 'pressure', 'pressures', 'pressured',
  'pressuring', 'urge', 'urges', 'urged', 'push', 'pushes', 'force', 'forces', 'forced', 'threatens', 'rushes', 'tries']);
const FIRST_PERSON = new Set(['i', 'we', 'me']);
const HI_DESCRIBE = nset(['माँग', 'मांग', 'माँगता', 'माँगते', 'माँगती', 'माँगा', 'माँगी', 'कहा', 'कह']);
const HI_NEG = nset(['मत', 'न', 'नहीं']);
const EN_NEG_RE = /(?:^|\s)(?:never|don't|dont|do not|no one|nobody)(?:\s+\S+)?$/;

function tokenize(s) {
  return [...s.matchAll(/[^\s,.!?।;:"“”()]+/g)].map((m) => ({
    w: m[0].replace(/’/g, "'").replace(/^'+|'+$/g, '').toLowerCase().normalize('NFD'),
    start: m.index,
    end: m.index + m[0].length,
  }));
}
const isCompoundVerb = (tk, i) => HI_DO.has(tk[i].w) && i > 0 && HI_LOAN.has(tk[i - 1].w);
const isHiQuestion = (tk, i) => tk[i].w === 'क्या' && i + 1 < tk.length && HI_QUESTION_NEXT.has(tk[i + 1].w);
const isVerb = (tk, i) => EN_VERBS.has(tk[i].w) || HI_VERBS.has(tk[i].w) || isCompoundVerb(tk, i) || isHiQuestion(tk, i);

function isNegated(tk, i) {
  const pre = tk.slice(Math.max(0, i - 3), i).map((t) => t.w).join(' ');
  if (EN_NEG_RE.test(pre)) return true;
  const back = isCompoundVerb(tk, i) ? 3 : 2;
  return tk.slice(Math.max(0, i - back), i).some((t) => HI_NEG.has(t.w));
}
function isDescribed(tk, i) {
  // "<someone> ... you to <verb>" describes what a third party wants, unless the speaker is I/we.
  if (i >= 2 && tk[i - 1].w === 'to' && tk[i - 2].w === 'you'
      && !tk.slice(Math.max(0, i - 6), i - 2).some((t) => FIRST_PERSON.has(t.w))) return true;
  return tk.slice(Math.max(0, i - 4), i).some((t, k, arr) =>
    HI_DESCRIBE.has(t.w) || (k >= arr.length - 3 && EN_DESCRIBE.has(t.w)));
}

function isBlockedSentence(sentence) {
  const tk = tokenize(sentence);
  const verbs = tk.map((_, i) => i).filter((i) => isVerb(tk, i) && !isNegated(tk, i) && !isDescribed(tk, i));
  if (!verbs.length) return false;
  for (const re of BANNED) {
    re.lastIndex = 0;
    for (const m of sentence.matchAll(re)) {
      const s = m.index;
      const e = m.index + m[0].length;
      const first = tk.findIndex((t) => t.end > s);
      let last = first;
      tk.forEach((t, i) => { if (t.start < e) last = i; });
      if (first < 0) continue;
      for (const v of verbs) {
        const dist = v < first ? first - v : v > last ? v - last : 0;
        if (dist <= WINDOW) return true;
      }
    }
  }
  return false;
}

const sentencesOf = (t) => t.split(/(?<=[.!?।])\s+|\n+/).filter((s) => s.trim());

// ---------- links and numbers ----------
const URL_RE = /\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?/gi;
const NUM_RE = /\+?[0-9०-९](?:[0-9०-९\s-]*[0-9०-९])?/g;
const AFTER_RUPEE = /(₹|\brs\.?)\s*$/i;
const toAscii = (s) => s.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)));
const digitsOf = (m) => toAscii(m).replace(/\D/g, '');

function replaceRuns(text, minDigits, fn) {
  return text.replace(NUM_RE, (m, offset) => {
    if (digitsOf(m).length < minDigits || AFTER_RUPEE.test(text.slice(0, offset))) return m;
    return fn(m);
  });
}

/** Strip URLs (except cybercrime.gov.in; UPI/email handles with @ are kept) and phone-like numbers (except 1930). */
export function sanitizeFact(text) {
  let out = String(text ?? '').replace(URL_RE, (m, offset, str) => {
    if (str[offset + m.length] === '@' || str[offset - 1] === '@') return m;
    const host = m.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase().replace(/^www\./, '');
    return host === 'cybercrime.gov.in' ? m : '';
  });
  out = replaceRuns(out, 5, (m) => (digitsOf(m) === '1930' ? m : ''));
  return out.replace(/[ \t]{2,}/g, ' ').replace(/ +([.,!?।])/g, '$1').trim();
}

/** Returns { text, blocked }. Whole field falls back if any sentence is a request for secrets/apps/money. */
export function filterText(text, lang = 'en') {
  const fallback = FALLBACK_TEXT[lang] ?? FALLBACK_TEXT.en;
  const input = String(text ?? '');
  if (sentencesOf(input).some(isBlockedSentence)) return { text: fallback, blocked: true };
  const cleaned = sanitizeFact(input);
  if (!cleaned) return { text: fallback, blocked: true };
  return { text: cleaned, blocked: false };
}

/** Mask card/account-like digit runs (6+ digits) unless they are rupee amounts. */
export function maskDigits(text) {
  return replaceRuns(String(text ?? ''), 6, (m) => 'XXXX' + digitsOf(m).slice(-4));
}
