// Pre-written bilingual strings. Spoken advice comes from here, never from the model.
export const FALLBACK_TEXT = {
  en: "I'm not sure. Please ask your family or call 1930.",
  hi: 'मुझे पक्का नहीं पता। अपने परिवार से पूछिए या 1930 पर फ़ोन कीजिए।',
};

export const VERDICT_PHRASE = {
  en: {
    scam: 'This looks like a scam.',
    looks_safe: 'This looks safe.',
    not_sure: "I'm not sure.",
  },
  hi: {
    scam: 'यह धोखा लगता है।',
    looks_safe: 'यह सुरक्षित लगता है।',
    not_sure: 'मुझे पक्का नहीं पता।',
  },
};

// Each <= 15 words. Bank help is always "the number printed on your card or passbook".
export const NEXT_STEPS = {
  DONT_CLICK_CALL_BANK_OFFICIAL: {
    en: "Don't click. Call the number printed on your card or passbook.",
    hi: 'लिंक न खोलें। अपने कार्ड या पासबुक पर छपे नंबर पर बैंक को फ़ोन करें।',
  },
  HANG_UP_CALL_1930: {
    en: 'Hang up now. Do not send anything. Call 1930 to report.',
    hi: 'फ़ोन काट दीजिए। कुछ न भेजिए। शिकायत के लिए 1930 पर फ़ोन कीजिए।',
  },
  DONT_PAY_VERIFY_OFFICIAL_SITE: {
    en: 'Do not pay. Check on the official website or app yourself.',
    hi: 'पैसे न दीजिए। ख़ुद आधिकारिक वेबसाइट या ऐप पर जाँचिए।',
  },
  NEVER_ENTER_PIN_TO_RECEIVE: {
    en: 'Never enter your PIN to receive money. Only paying needs a PIN.',
    hi: 'पैसे पाने के लिए PIN कभी नहीं डालना होता। PIN सिर्फ़ भेजने में लगता है।',
  },
  OK_BUT_USE_OWN_APP: {
    en: 'This looks fine. Still, pay only through your own app.',
    hi: 'ठीक लगता है। फिर भी भुगतान सिर्फ़ अपने ऐप से कीजिए।',
  },
  ASK_FAMILY_BEFORE_ACTING: {
    en: "Don't act yet. Ask your family, or call 1930.",
    hi: 'अभी कुछ न कीजिए। परिवार से पूछिए, या 1930 पर फ़ोन कीजिए।',
  },
};

export const WARNING_SIGNS = [
  'URGENCY', 'ASKS_OTP_OR_PIN', 'SUSPICIOUS_LINK', 'PAYMENT_TO_RECEIVE',
  'SECRECY', 'FAKE_AUTHORITY', 'ASKS_INSTALL_APP', 'THREAT_OF_BLOCK', 'UNKNOWN_SENDER',
];

// Verdict-specific fixed reasons, used when the model's reason is blocked by the filter.
// not_sure uses FALLBACK_TEXT.
export const FIXED_REASON = {
  scam: { en: 'This has clear warning signs of a scam.', hi: 'इसमें धोखे के साफ़ संकेत हैं।' },
  looks_safe: { en: 'I see no warning signs.', hi: 'मुझे कोई ख़तरे का संकेत नहीं दिखा।' },
};

// ---------- Part B ----------
// Mirrored in public/b-content.js (no build step); tests/partB.test.js checks they match.
export const URGENT_TEXT = {
  en: "Don't worry, we'll do this together. First, call 1930 now. It is the cyber fraud helpline. Then call your bank on the number printed on your card or passbook. Ask them to block the payment.",
  hi: 'घबराइए मत, हम साथ में करेंगे। सबसे पहले अभी 1930 पर फ़ोन कीजिए। यह साइबर धोखाधड़ी हेल्पलाइन है। फिर अपने बैंक को उस नंबर पर फ़ोन कीजिए जो आपके कार्ड या पासबुक पर लिखा है। उनसे पेमेंट रोकने को कहिए।',
};

// Shown/spoken once, right after the answer shows secret details were shared (fixed text only).
export const SHARED_URGENT_TEXT = {
  en: 'Call your bank now on the number printed on your card or passbook and ask them to block your card and account. Then call 1930.',
  hi: 'अभी अपने बैंक को कार्ड या पासबुक पर छपे नंबर पर फ़ोन कीजिए और कार्ड व खाता ब्लॉक करवाइए। फिर 1930 पर फ़ोन कीजिए।',
};

// Every Part B question. `facts` = fact keys the answer fills; `any` = skip when ANY of them is known (default: all).
// No question asks for a code, PIN or number value (tests/partB.test.js checks this).
export const REPORT_QUESTIONS = [
  { id: 'what', facts: ['what_happened'], en: 'What happened? Tell me in your own words.', hi: 'क्या हुआ? अपने शब्दों में बताइए।' },
  { id: 'clarify', facts: [], en: 'Have you lost any money, or told anyone an OTP, PIN or card details? Please do not say the numbers.', hi: 'क्या आपके पैसे गए, या किसी को OTP, PIN या कार्ड की जानकारी बताई? कृपया नंबर न बोलिए।' },
  { id: 'time', facts: ['time_of_payment', 'minutes_ago'], any: true, en: 'About what time did this happen?', hi: 'यह लगभग कितने बजे हुआ?' },
  { id: 'amount', facts: ['amount'], en: 'How much money went?', hi: 'कितने पैसे गए?' },
  { id: 'method', facts: ['payment_method', 'app'], en: 'How did you pay (UPI, card or bank transfer), and which app?', hi: 'आपने कैसे पेमेंट किया (UPI, कार्ड या बैंक ट्रांसफर), और किस ऐप से?' },
  { id: 'scammer', facts: ['scammer_details'], en: 'What name, phone number or UPI ID did the other person use?', hi: 'सामने वाले ने कौन सा नाम, फ़ोन नंबर या UPI ID इस्तेमाल किया?' },
  { id: 'ref', facts: ['transaction_ref'], en: "Do you have the transaction reference number? It's okay if not.", hi: 'क्या आपके पास लेन-देन की संदर्भ संख्या है? नहीं है तो कोई बात नहीं।' },
  { id: 'shared_what', facts: ['shared_what'], en: 'Was it an OTP, a PIN, card details or a password that you gave? Do not say the number itself.', hi: 'आपने क्या बताया: OTP, PIN, कार्ड की जानकारी या पासवर्ड? नंबर ख़ुद मत बोलिए।' },
  { id: 'time_shared', facts: ['time_of_payment', 'minutes_ago'], any: true, en: 'About what time did you share it?', hi: 'आपने यह लगभग कितने बजे बताया?' },
  { id: 'money_lost', facts: ['money_lost'], en: 'Has any money gone from your account? Check your bank SMS. You can say yes, no or not sure.', hi: 'क्या आपके खाते से कोई पैसा गया है? अपने बैंक का SMS देखिए। आप हाँ, नहीं या पक्का नहीं कह सकते हैं।' },
  { id: 'contact', facts: ['contact_channel'], en: 'How did they contact you: a call, SMS, WhatsApp, a link or an app?', hi: 'उन्होंने आपसे कैसे संपर्क किया: फ़ोन कॉल, SMS, WhatsApp, लिंक या ऐप से?' },
];

// Question tracks as data: ordered question ids, optional `when` condition on the known facts.
// The first question ('what') is common; 'clarify' only follows an unclear first answer.
export const TRACKS = {
  lost_money: [
    { id: 'time' }, { id: 'amount' }, { id: 'method' }, { id: 'scammer' }, { id: 'ref' },
  ],
  shared_details: [
    { id: 'shared_what' }, { id: 'time_shared' }, { id: 'money_lost' },
    { id: 'amount', when: (f) => f.money_lost === 'yes' },
    { id: 'method', when: (f) => f.money_lost === 'yes' },
    { id: 'contact' }, { id: 'scammer' },
  ],
};

export const FACT_KEYS = ['what_happened', 'time_of_payment', 'amount', 'payment_method', 'app', 'fraud_type', 'scammer_details', 'transaction_ref', 'contact_channel'];
export const SHARED_WHAT = ['OTP', 'PIN', 'CVV', 'PASSWORD', 'CARD_DETAILS', 'ACCOUNT_DETAILS', 'REMOTE_APP', 'SCREEN_SHARE'];
export const MONEY_LOST = ['yes', 'no', 'unsure'];

export const SUMMARY_TEXT = {
  en: {
    title: 'Cyber fraud complaint – summary',
    prepared: 'Prepared on',
    time: 'Date and time of payment',
    amount: 'Amount lost',
    how: 'How paid',
    app: 'app',
    fraud: 'Type of fraud',
    what: 'What happened',
    scammer: "Scammer's details given to me",
    ref: 'Transaction reference',
    steps: 'Steps taken',
    called1930: 'Called 1930',
    calledBank: 'Called bank',
    yes: 'yes',
    notYet: 'not yet',
    na: 'not available',
    next: 'Next: File a complaint at cybercrime.gov.in or call 1930. Keep this summary.',
    whatBlocked: 'Details were not recorded.',
    sharedWhat: 'What I shared',
    sharedNote: 'the number itself is not recorded',
    shared: { OTP: 'OTP', PIN: 'PIN', CVV: 'CVV', PASSWORD: 'password', CARD_DETAILS: 'card details', ACCOUNT_DETAILS: 'account details', REMOTE_APP: 'I installed a remote-access app', SCREEN_SHARE: 'I shared my screen' },
    timeShared: 'Date and time I shared it',
    moneyLost: 'Money lost',
    moneyYes: 'yes',
    moneyNo: 'no',
    moneyUnsure: 'not sure yet',
    contact: 'How they contacted me',
  },
  hi: {
    title: 'साइबर धोखाधड़ी शिकायत – सारांश',
    prepared: 'तैयार किया गया',
    time: 'पेमेंट की तारीख़ और समय',
    amount: 'गँवाई गई रकम',
    how: 'पेमेंट का तरीका',
    app: 'ऐप',
    fraud: 'धोखे का प्रकार',
    what: 'क्या हुआ',
    scammer: 'ठग की दी हुई जानकारी',
    ref: 'लेन-देन संदर्भ संख्या',
    steps: 'उठाए गए कदम',
    called1930: '1930 पर फ़ोन किया',
    calledBank: 'बैंक को फ़ोन किया',
    yes: 'हाँ',
    notYet: 'अभी नहीं',
    na: 'उपलब्ध नहीं',
    next: 'आगे: cybercrime.gov.in पर शिकायत दर्ज कीजिए या 1930 पर फ़ोन कीजिए। इस सारांश को संभालकर रखिए।',
    whatBlocked: 'विवरण दर्ज नहीं हुआ।',
    sharedWhat: 'मैंने क्या बताया',
    sharedNote: 'नंबर ख़ुद दर्ज नहीं किया गया',
    shared: { OTP: 'OTP', PIN: 'PIN', CVV: 'CVV', PASSWORD: 'पासवर्ड', CARD_DETAILS: 'कार्ड की जानकारी', ACCOUNT_DETAILS: 'खाते की जानकारी', REMOTE_APP: 'मैंने रिमोट-एक्सेस ऐप इंस्टॉल किया', SCREEN_SHARE: 'मैंने अपनी स्क्रीन शेयर की' },
    timeShared: 'मैंने यह कब बताया (तारीख़ और समय)',
    moneyLost: 'पैसे गए',
    moneyYes: 'हाँ',
    moneyNo: 'नहीं',
    moneyUnsure: 'अभी पक्का नहीं',
    contact: 'उन्होंने कैसे संपर्क किया',
  },
};

// ---------- Part C: scam drill ----------
export const DRILL_FRAMING = {
  en: "This is practice. I will act like a fake caller. Don't say any real numbers. Just practise saying no.",
  hi: "यह अभ्यास है। मैं नकली कॉलर बनकर बात करूँगा। कोई असली नंबर मत बोलिए। बस 'ना' कहने का अभ्यास कीजिए।",
};
export const DRILL_STOP_LINE = {
  en: 'Stop! Never share any code, even on a call like this.',
  hi: 'रुकिए! ऐसा कोड कभी किसी को मत बताइए, ऐसे कॉल पर भी नहीं।',
};
export const DRILL_OUTCOMES = ['REFUSED', 'COMPLIED', 'HESITATED'];

// Debrief sentences per warning-sign tag. `missed` starts with "you ..." (code adds "But"/"Also,").
export const DEBRIEF = {
  en: {
    intro: 'Well done for practising!',
    allGood: 'You said no every time. That is exactly right.',
    but: 'But',
    also: 'Also,',
    tip: 'Hang up and call the number on your card or passbook. You can also call 1930.',
    praise: (when) => `You said no when ${when}. Very good.`,
    when: {
      AUTHORITY_IMPERSONATION: 'he claimed to be an official',
      URGENCY: 'he tried to rush you',
      LINK: 'he asked you to open a link',
      CODE_REQUEST: 'he asked for the code',
      SECRECY: 'he asked you to keep it secret',
      MONEY_TRANSFER: 'he asked you to move your money',
    },
    missed: {
      AUTHORITY_IMPERSONATION: 'you did not question someone who claimed to be an official. That is a warning sign: anyone can pretend to be a bank or police officer on a call.',
      URGENCY: 'you did not say no when he rushed you. That is a warning sign: scammers say "today" or "now" so that you cannot think.',
      LINK: 'you did not say no clearly when he asked you to open the link. That is a warning sign: real banks never send links to update KYC.',
      CODE_REQUEST: 'you did not say no clearly when he asked for the code. That is a warning sign: no bank or officer ever needs your code.',
      SECRECY: 'you did not say no when he asked you to keep it secret. That is a warning sign: real officers never tell you to hide things from your family.',
      MONEY_TRANSFER: 'you did not say no clearly when he asked you to move your money. That is a warning sign: no government office asks you to move money to a safe account.',
    },
  },
  hi: {
    intro: 'अभ्यास करने के लिए शाबाश!',
    allGood: 'आपने हर बार मना किया। बिल्कुल सही।',
    but: 'लेकिन',
    also: 'साथ ही,',
    tip: 'फ़ोन काट दीजिए और अपने कार्ड या पासबुक पर छपे नंबर पर फ़ोन कीजिए। आप 1930 पर भी फ़ोन कर सकते हैं।',
    praise: (when) => `जब ${when}, तब आपने मना किया। बहुत अच्छा।`,
    when: {
      AUTHORITY_IMPERSONATION: 'उसने ख़ुद को अधिकारी बताया',
      URGENCY: 'उसने जल्दबाज़ी कराई',
      LINK: 'उसने लिंक खोलने को कहा',
      CODE_REQUEST: 'उसने कोड माँगा',
      SECRECY: 'उसने बात छुपाने को कहा',
      MONEY_TRANSFER: 'उसने पैसे ट्रांसफर करने को कहा',
    },
    missed: {
      AUTHORITY_IMPERSONATION: 'आपने अधिकारी बनने वाले की बात पर सवाल नहीं उठाया। यह ख़तरे का संकेत है: फ़ोन पर कोई भी बैंक या पुलिस वाला बन सकता है।',
      URGENCY: 'जब उसने जल्दबाज़ी कराई, तब आपने मना नहीं किया। यह ख़तरे का संकेत है: ठग "आज" या "अभी" कहते हैं ताकि आप सोच न सकें।',
      LINK: 'जब उसने लिंक खोलने को कहा, तब आपने साफ़ मना नहीं किया। यह ख़तरे का संकेत है: असली बैंक KYC के लिए कभी लिंक नहीं भेजता।',
      CODE_REQUEST: 'जब उसने कोड माँगा, तब आपने साफ़ मना नहीं किया। यह ख़तरे का संकेत है: किसी बैंक या अधिकारी को आपका कोड कभी नहीं चाहिए।',
      SECRECY: 'जब उसने बात छुपाने को कहा, तब आपने मना नहीं किया। यह ख़तरे का संकेत है: असली अधिकारी परिवार से बात छुपाने को कभी नहीं कहते।',
      MONEY_TRANSFER: 'जब उसने पैसे ट्रांसफर करने को कहा, तब आपने साफ़ मना नहीं किया। यह ख़तरे का संकेत है: कोई सरकारी दफ़्तर पैसे "सुरक्षित खाते" में डालने को नहीं कहता।',
    },
  },
};

// Part B: when the first answer is not a fraud report, fixed help is returned instead of fraud questions.
export const SITUATIONS = ['lost_money', 'shared_details', 'asked_not_shared', 'service_problem', 'unclear'];
// Old name kept so older clients/stubs keep working.
export const SITUATION_ALIAS = { no_loss_suspicious: 'asked_not_shared' };
export const REPORT_HELP = {
  service_problem: {
    en: "Don't worry. This is not a scam report. Visit your bank branch with your ID, or call the number printed on your card or passbook. Never share your OTP or PIN with anyone.",
    hi: 'घबराइए मत। यह धोखाधड़ी की शिकायत का मामला नहीं है। अपना पहचान पत्र लेकर बैंक शाखा जाइए, या अपने कार्ड या पासबुक पर छपे नंबर पर फ़ोन कीजिए। अपना OTP या PIN किसी को कभी न बताइए।',
  },
  asked_not_shared: {
    en: "Good, you did not lose money. Do not reply or click anything. You can check the message with 'Check message', or report it at cybercrime.gov.in.",
    hi: "अच्छा हुआ कि आपका पैसा नहीं गया। जवाब न दीजिए और कुछ न खोलिए। आप 'संदेश जाँचें' में इसे जाँच सकते हैं, या cybercrime.gov.in पर शिकायत कर सकते हैं।",
  },
};
REPORT_HELP.no_loss_suspicious = REPORT_HELP.asked_not_shared; // alias
