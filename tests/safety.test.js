import test from 'node:test';
import assert from 'node:assert/strict';
import { filterText, maskDigits } from '../server/safety.js';
import { FALLBACK_TEXT, NEXT_STEPS } from '../server/content.js';

const blocked = (t, lang = 'en') => {
  const r = filterText(t, lang);
  assert.equal(r.blocked, true, t);
  assert.equal(r.text, FALLBACK_TEXT[lang]);
};
const allowed = (t, lang = 'en') => {
  const r = filterText(t, lang);
  assert.equal(r.blocked, false, t);
  return r.text;
};

test('blocks requests for OTP', () => blocked('Please tell me the OTP you received.'));
test('allows negated OTP warning', () => assert.equal(allowed('Never share your OTP with anyone.'), 'Never share your OTP with anyone.'));
test('blocks Hindi OTP request', () => blocked('कृपया अपना OTP बताइए।', 'hi'));
test('allows Hindi negated OTP', () => allowed('किसी को भी OTP मत बताइए।', 'hi'));
test('blocks app install', () => blocked('Download AnyDesk so I can check.'));
test('blocks sending money', () => blocked('Send ₹1 to verify your account.'));
test('blocks screen share', () => blocked('Share your screen with the officer.'));
test('one bad sentence blocks the whole field', () => blocked('This looks odd. Please tell me your PIN.'));
test('"मतलब" is not the negation "मत"', () => blocked('इसका मतलब है कि अपना OTP बताइए।', 'hi'));
test('1930 unchanged', () => assert.equal(allowed('Call 1930 now.'), 'Call 1930 now.'));
test('other phone numbers removed', () => {
  const t = allowed('Call 9000000000 for help.');
  assert.ok(!t.includes('9000000000'));
  const t2 = allowed('Call 90000 00000 for help.');
  assert.ok(!/9000/.test(t2));
});
test('cybercrime.gov.in kept', () => assert.equal(allowed('Visit cybercrime.gov.in'), 'Visit cybercrime.gov.in'));
test('other URLs removed', () => {
  const t = allowed('Visit cyber-help-desk.example');
  assert.ok(!t.includes('cyber-help-desk'));
});
test('rupee amounts and times kept', () => {
  assert.equal(allowed('Pay ₹25000 by 12:30 tomorrow.'.replace('Pay', 'Bill is')), 'Bill is ₹25000 by 12:30 tomorrow.');
});
test('maskDigits masks card numbers', () => {
  const m = maskDigits('my card number is 4111 1111 1111 1234');
  assert.ok(m.includes('XXXX1234'));
  assert.ok(!m.includes('4111'));
});
test('maskDigits leaves rupee amounts', () => {
  assert.equal(maskDigits('₹2000'), '₹2000');
  assert.equal(maskDigits('Rs 250000 due'), 'Rs 250000 due');
});
test('fixed next steps are <= 15 words and contain no phone digits except 1930', () => {
  for (const [id, s] of Object.entries(NEXT_STEPS)) {
    for (const lang of ['en', 'hi']) {
      assert.ok(s[lang].trim().split(/\s+/).length <= 15, `${id} ${lang}`);
      assert.ok(!/\d{5,}/.test(s[lang]), id);
    }
  }
});

// ---- stage 2: request-verb filter ----
test('descriptions of a request are allowed', () => {
  allowed('The message asks for your OTP.');
  allowed('यह आपका UPI PIN माँग रहा है।', 'hi');
  allowed('It asks you to install an app.');
  allowed('A real bank will never ask you to share your OTP.');
});
test('requests are blocked even with a negation elsewhere', () => {
  blocked('OTP बताइए, नहीं तो आपका खाता बंद हो जाएगा।', 'hi');
  blocked('Share your OTP or your account will not work.');
  blocked('Why not share your OTP?');
  blocked('Please install this app to get your refund.');
});
test('Hindi compound verbs: request blocked, negated warning allowed', () => {
  blocked('कृपया AnyDesk डाउनलोड कीजिए।', 'hi');
  allowed('AnyDesk कभी डाउनलोड मत कीजिए।', 'hi');
});
test('negation must directly precede the verb', () => {
  allowed("Don't tell anyone your PIN.");
  allowed('No one should share their OTP.');
  blocked('Tell me your PIN, never mind the rest of it today.');
});
test('Devanagari-digit phone number removed', () => {
  const t = allowed('९८७६५४३२१० पर फ़ोन करें', 'hi');
  assert.ok(!/[०-९]{5}/.test(t));
  assert.ok(t.includes('फ़ोन करें'));
  assert.equal(maskDigits('९८७६५४३२१०'), 'XXXX3210');
});
test('UPI handles with @ are not mangled as URLs', () => {
  assert.equal(allowed('swiftship.help@exampleupi'), 'swiftship.help@exampleupi');
});

// ---- stage 3: filter gaps ----
test('Hindi question forms asking for a secret are blocked', () => {
  blocked('आपका OTP क्या है?', 'hi');
  blocked('अपना PIN क्या है?', 'hi');
  blocked('आपके फ़ोन पर जो OTP आया, उसे बोलिए।', 'hi');
  blocked('कोड बोल दीजिए।', 'hi');
  blocked('OTP पढ़कर सुनाइए।', 'hi');
  blocked('अपना PIN लिखिए।', 'hi');
  allowed('OTP कभी किसी को मत बोलिए।', 'hi');
});
test('code as a secret: requests blocked, warnings and descriptions allowed', () => {
  blocked('Kindly confirm the code you received.');
  blocked('Read the 6 digit code to me.');
  blocked('Please read out the verification code.');
  blocked('कृपया अपना कोड बताइए।', 'hi');
  allowed('Never share the code with anyone.');
  allowed('The caller asks for a code.');
  allowed('कोड किसी को मत बताइए।', 'hi');
});
test('unrelated helpful lines stay allowed', () => {
  allowed('The message asks for your OTP.');
  allowed('किसी को भी OTP मत बताइए।', 'hi');
  allowed('Call your bank on the number printed on your card.');
});

// ---- stage 4: descriptive sentences about paying ----
test('descriptions of a payment request pass; direct payment requests are blocked', () => {
  allowed('It asks you to pay ₹25 on an unknown link.');
  allowed('The message wants you to pay a small fee.');
  allowed('The message pressures you to pay ₹25 on a strange link.');
  allowed('It rushes you to pay money to an unknown account.');
  blocked('Pay ₹25 now to get your parcel.');
  blocked('I need you to share your OTP.');
});
