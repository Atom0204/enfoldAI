import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite'; // ~2-3 s per call; gemini-3.6-flash measured 6-14 s
const TIMEOUT_MS = 20_000;

let client;
let retryDelayMs = 600;
/** Tests inject a fake client with the same `models.generateContent` shape. */
export function _setClient(c) { client = c; }
export function _setRetryDelay(ms) { retryDelayMs = ms; }

const isBusy = (e) => e?.status === 503 || e?.status === 429 || /UNAVAILABLE|RESOURCE_EXHAUSTED/i.test(e?.message ?? '');

const toParts = (content) => {
  if (typeof content === 'string') return [{ text: content }];
  // [{ text } | { image: { mimeType, data(base64) } }]
  return content.map((p) => (p.image ? { inlineData: { mimeType: p.image.mimeType, data: p.image.data } } : { text: p.text }));
};

/** Build the generateContent request. Thinking config is only valid on "flash" (thinking) models. */
export function buildRequest({ system, messages, schema }, env = process.env, signal) {
  const model = env.MODEL || DEFAULT_MODEL;
  const config = {
    systemInstruction: system,
    responseMimeType: 'application/json',
    responseJsonSchema: schema,
    maxOutputTokens: 1024,
  };
  if (model.includes('flash')) config.thinkingConfig = { thinkingLevel: 'MINIMAL' };
  if (signal) config.abortSignal = signal;
  return {
    model,
    contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: toParts(m.content) })),
    config,
  };
}

/**
 * The only place that talks to the model. Returns the raw JSON text, or '' when the model
 * blocked the prompt / stopped for any reason other than STOP / returned nothing, so callers
 * take their safe fallback. Other errors (network, 5xx, timeout, 429) are rethrown.
 */
export async function callModel({ system, messages, schema }) {
  if (!client) {
    if (!process.env.GEMINI_API_KEY) {
      const e = new Error('GEMINI_API_KEY is not set');
      e.code = 'NO_API_KEY';
      throw e;
    }
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(Object.assign(new Error('model timeout'), { code: 'TIMEOUT' }));
    }, TIMEOUT_MS);
  });
  try {
    const generate = async () => {
      const request = buildRequest({ system, messages, schema }, process.env, controller.signal);
      try {
        return await client.models.generateContent(request);
      } catch (e) {
        if (!isBusy(e)) throw e;
        await new Promise((r) => setTimeout(r, retryDelayMs)); // one retry on 503/429, inside the 20 s backstop
        return client.models.generateContent(request);
      }
    };
    const response = await Promise.race([generate(), timeout]);
    if (response.promptFeedback?.blockReason) return '';
    const finish = response.candidates?.[0]?.finishReason;
    if (finish !== undefined && finish !== 'STOP') return '';
    return response.text ?? '';
  } catch (e) {
    if (e?.status === 400 && /safety|block/i.test(e.message ?? '')) return '';
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
