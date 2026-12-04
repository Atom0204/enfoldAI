import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, pickBestVoice, isIOS, speechRate, buildTranscript, once, MAX_CHUNK, LISTEN, watchdogDecision, delayBeforeStart } from '../public/speech-utils.js';

test('chunkText merges sentences into chunks of <= 220 characters at sentence ends', () => {
  const sentence = 'This is a fairly short sentence that is about sixty chars long.';
  const text = Array(10).fill(sentence).join(' ');
  const chunks = chunkText(text);
  assert.ok(chunks.length < 10 && chunks.length > 1);
  for (const c of chunks) {
    assert.ok(c.length <= MAX_CHUNK, c.length);
    assert.ok(c.endsWith('.'), 'chunks end at sentence ends');
  }
  assert.equal(chunks.join(' '), text);
});

test('chunkText: short text is one chunk; Hindi danda and newlines are boundaries; URLs are not split', () => {
  assert.deepEqual(chunkText('Hello. Call 1930 now.'), ['Hello. Call 1930 now.']);
  assert.equal(chunkText('यह एक वाक्य है। यह दूसरा है।').length, 1);
  assert.deepEqual(chunkText('Title\n\nLine two'), ['Title Line two']);
  assert.deepEqual(chunkText('Visit cybercrime.gov.in today.'), ['Visit cybercrime.gov.in today.']);
  assert.deepEqual(chunkText(''), []);
});

test('chunkText splits one very long sentence at word boundaries', () => {
  const long = Array(120).fill('word').join(' ') + '.';
  const chunks = chunkText(long);
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(c.length <= MAX_CHUNK);
});

test('pickBestVoice prefers quality names, then exact locale, then any language match', () => {
  const v = (name, lang) => ({ name, lang });
  const list = [v('Lekha', 'hi-IN'), v('Hindi Enhanced', 'hi-IN'), v('Samantha', 'en-US'), v('Rishi', 'en-IN'), v('Google हिन्दी', 'hi-IN')];
  assert.equal(pickBestVoice(list, 'hi', 'hi-IN').name, 'Hindi Enhanced');
  assert.equal(pickBestVoice(list, 'en', 'en-IN').name, 'Rishi'); // exact locale beats en-US
  assert.equal(pickBestVoice([v('Samantha', 'en_US')], 'en', 'en-IN').name, 'Samantha'); // underscore locale ok
  assert.equal(pickBestVoice([v('Siri Voice', 'en-US'), v('Rishi', 'en-IN')], 'en', 'en-IN').name, 'Siri Voice'); // quality first
  assert.equal(pickBestVoice(list, 'fr', 'fr-FR'), null);
  assert.equal(pickBestVoice([], 'hi', 'hi-IN'), null);
});

test('speech rate: 1.0 on iPhone/iPad (incl. iPadOS as Mac), 0.95 elsewhere', () => {
  assert.equal(speechRate('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 'iPhone', 5), 1.0);
  assert.equal(speechRate('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 'MacIntel', 5), 1.0);
  assert.equal(speechRate('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 'MacIntel', 0), 0.95);
  assert.equal(speechRate('Mozilla/5.0 (Linux; Android 14) Chrome/130', 'Linux armv81', 5), 0.95);
  assert.equal(isIOS('', '', 0), false);
});

test('buildTranscript joins final and interim results', () => {
  const results = [[{ transcript: 'my account' }], [{ transcript: ' will be blocked' }]];
  assert.equal(buildTranscript(results), 'my account will be blocked');
  assert.equal(buildTranscript([]), '');
  assert.equal(buildTranscript(undefined), '');
});

test('once: finalising runs exactly once however many triggers fire', () => {
  let n = 0;
  const finalise = once(() => { n++; return 'x'; });
  assert.equal(finalise(), 'x');
  finalise(); finalise();
  assert.equal(n, 1);
});

test('listening timers match the agreed values', () => {
  assert.deepEqual([LISTEN.idleMs, LISTEN.noSpeechMs, LISTEN.capMs], [1800, 8000, 30000]);
});

import { normalizeNumbers } from '../public/speech-utils.js';
import { containsDigits } from '../server/partC.js';

test('normalizeNumbers: Hindi and English number words become digits', () => {
  assert.ok(normalizeNumbers('गलती से पाँच हज़ार रुपये').includes('5000'));
  assert.equal(normalizeNumbers('गलती से पाँच हज़ार रुपये'), 'गलती से 5000 रुपये');
  assert.equal(normalizeNumbers('Paanch000 रुपए'), '5000 रुपए');
  assert.equal(normalizeNumbers('गति से Paanch000 रुपए'), 'गति से 5000 रुपए');
  assert.equal(normalizeNumbers('panch000'), '5000');
  assert.equal(normalizeNumbers('two lakh rupees'), '200000 rupees');
  assert.equal(normalizeNumbers('five thousand'), '5000');
  assert.equal(normalizeNumbers('दो लाख'), '200000');
  assert.equal(normalizeNumbers('एक सौ'), '100');
  assert.equal(normalizeNumbers('5 हज़ार'), '5000');
  assert.equal(normalizeNumbers('2.5 lakh'), '250000');
  assert.equal(normalizeNumbers('हजार'.length ? 'दो हजार पाँच सौ' : ''), '2500');
  assert.equal(normalizeNumbers('एक दो तीन चार पाँच छह'), '123456');
  assert.equal(normalizeNumbers('I paid five thousand two hundred rupees.'), 'I paid 5200 rupees.');
});

test('normalizeNumbers: ordinary words stay (do, char, no one, एक/दो alone)', () => {
  for (const s of ['do not share', 'Do you know', 'no one knows', 'मुझे दो मिनट दीजिए', 'आप एक आदमी से मिले', 'What do I do', 'hello', '']) {
    assert.equal(normalizeNumbers(s), s);
  }
  assert.equal(normalizeNumbers('do rupees'), '2 rupees'); // next to rupees it is a number
});

test('drill digit check uses normalised numbers (and keeps the 4+ rule)', () => {
  assert.equal(containsDigits('एक दो तीन चार पाँच छह'), true);
  assert.equal(containsDigits('पाँच हज़ार'), true);
  assert.equal(containsDigits('Paanch000'), true);
  assert.equal(containsDigits('five thousand'), true);
  assert.equal(containsDigits('one two three'), false);
  assert.equal(containsDigits('do not share'), false);
  assert.equal(containsDigits('no, I will call my bank'), false);
});

import { resolveText, NOT_SURE_TEXT, APP_VERSION } from '../public/speech-utils.js';
import { FALLBACK_TEXT } from '../server/content.js';

test('resolveText: string (old server) is used for the current language', () => {
  assert.deepEqual(resolveText('यह धोखा लगता है।', 'hi'), { text: 'यह धोखा लगता है।', lang: 'hi' });
  assert.deepEqual(resolveText('This is odd.', 'en'), { text: 'This is odd.', lang: 'en' });
});

test('resolveText: bilingual object, other-language fallback, fixed not-sure text', () => {
  assert.deepEqual(resolveText({ en: 'a', hi: 'b' }, 'hi'), { text: 'b', lang: 'hi' });
  assert.deepEqual(resolveText({ en: '', hi: 'x' }, 'en'), { text: 'x', lang: 'hi' }); // voice follows the text
  assert.deepEqual(resolveText({ en: '  ', hi: '' }, 'en'), { text: NOT_SURE_TEXT.en, lang: 'en' });
  assert.deepEqual(resolveText({}, 'hi'), { text: NOT_SURE_TEXT.hi, lang: 'hi' });
  assert.deepEqual(resolveText(undefined, 'en'), { text: NOT_SURE_TEXT.en, lang: 'en' });
  assert.deepEqual(resolveText('', 'hi'), { text: NOT_SURE_TEXT.hi, lang: 'hi' });
  assert.deepEqual(resolveText(null, 'en'), { text: NOT_SURE_TEXT.en, lang: 'en' });
});

test('page not-sure text matches the server fallback', () => {
  assert.deepEqual(NOT_SURE_TEXT, FALLBACK_TEXT);
});

test('APP_VERSION is set', () => assert.ok(APP_VERSION));

test('watchdogDecision: waits, retries once, then gives up; any alive event is ok', () => {
  assert.equal(watchdogDecision({ alive: false, elapsedMs: 1000, retried: false }), 'wait');
  assert.equal(watchdogDecision({ alive: false, elapsedMs: 2500, retried: false }), 'retry');
  assert.equal(watchdogDecision({ alive: false, elapsedMs: 2500, retried: true }), 'give_up');
  assert.equal(watchdogDecision({ alive: false, elapsedMs: 1000, retried: true }), 'wait');
  assert.equal(watchdogDecision({ alive: true, elapsedMs: 9000, retried: false }), 'ok');
  assert.equal(watchdogDecision({ alive: true, elapsedMs: 9000, retried: true }), 'ok');
});

test('delayBeforeStart: 350 ms while speaking or just after speech, else 0', () => {
  assert.equal(delayBeforeStart({ speaking: true, msSinceSpeechEnd: Infinity }), 350);
  assert.equal(delayBeforeStart({ speaking: false, msSinceSpeechEnd: 399 }), 350);
  assert.equal(delayBeforeStart({ speaking: false, msSinceSpeechEnd: 400 }), 0);
  assert.equal(delayBeforeStart({ speaking: false, msSinceSpeechEnd: Infinity }), 0);
  assert.equal(delayBeforeStart({}), 0);
});
