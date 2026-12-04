import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, pickBestVoice, isIOS, speechRate, buildTranscript, once, MAX_CHUNK, LISTEN } from '../public/speech-utils.js';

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
