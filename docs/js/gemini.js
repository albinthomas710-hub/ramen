/**
 * Network: Google Gemini with the user's own API key. Adapted from Hairfire.
 *
 * The key only ever travels in the `x-goog-api-key` header to
 * generativelanguage.googleapis.com. It is never put in a URL, and errors
 * thrown from here are redacted so they can never echo it back.
 */

import { ProviderError, parseRetryAfter, readJson, safeFetch } from "./net.js";

export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
export const MODEL_PATTERN = /^models\/[a-z0-9.-]+$/;
const EXCLUDED_MODEL_WORDS = ["lite", "image", "tts", "embedding", "live"];
const MAX_ERROR_DETAIL = 200;

/**
 * @param {string} apiKey
 * @returns {string}
 */
function requireKey(apiKey) {
  const key = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!key) throw new ProviderError("Add your Gemini key first.", 0);
  return key;
}

/**
 * @param {string} key
 * @returns {Record<string, string>}
 */
function headers(key) {
  return { "x-goog-api-key": key, "Content-Type": "application/json", Accept: "application/json" };
}

/**
 * Build a user-facing error for a failed Gemini response. Google's own
 * message is included only after the key has been redacted and the text
 * truncated, because it is often the only useful hint (e.g. unsupported region).
 * @param {Response} response
 * @param {string} key
 * @returns {Promise<ProviderError>}
 */
export async function geminiError(response, key) {
  const status = response.status;
  const retryAfterMs = parseRetryAfter(response.headers);
  /** @type {{error?: {message?: unknown, status?: unknown, details?: unknown}}} */
  let body = {};
  try {
    const parsed = await response.json();
    if (parsed && typeof parsed === "object") body = parsed;
  } catch {
    body = {};
  }
  const detail = body.error && typeof body.error === "object" ? body.error : {};
  const reasons = Array.isArray(detail.details)
    ? detail.details.map((d) => (d && typeof d === "object" && typeof d.reason === "string" ? d.reason : ""))
    : [];
  const rawMessage = typeof detail.message === "string" ? detail.message : "";
  const keyInvalid = reasons.includes("API_KEY_INVALID") || /api key not valid/i.test(rawMessage);
  if (status === 403 || (status === 400 && keyInvalid) || status === 401) {
    return new ProviderError("Your Gemini key was rejected. Check it, or create a new one at aistudio.google.com.", status);
  }
  if (status === 429) {
    return new ProviderError(
      "Gemini rate limit or free quota reached. Wait a minute and try again, or use Copy prompt with any chat AI.",
      status,
      retryAfterMs,
    );
  }
  if (status === 404) {
    return new ProviderError("That Gemini model is not available to your key.", status);
  }
  const safeDetail = redact(rawMessage, key).slice(0, MAX_ERROR_DETAIL);
  const suffix = safeDetail ? `: ${safeDetail}` : ".";
  return new ProviderError(`Gemini request failed (HTTP ${status})${suffix}`, status, retryAfterMs);
}

/**
 * Remove every occurrence of the secret (and anything that looks like a Google
 * API key) from a message.
 * @param {string} text
 * @param {string} secret
 * @returns {string}
 */
export function redact(text, secret) {
  let clean = typeof text === "string" ? text : "";
  if (secret) clean = clean.split(secret).join("[key]");
  return clean.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key]");
}

/**
 * List the models this key can use for generateContent.
 * @param {string} apiKey
 * @param {{fetchImpl?: typeof fetch, signal?: AbortSignal}} [options]
 * @returns {Promise<string[]>} model names like "models/gemini-2.5-flash"
 */
export async function listModels(apiKey, options = {}) {
  const { fetchImpl = globalThis.fetch, signal } = options;
  const key = requireKey(apiKey);
  const response = await safeFetch(
    fetchImpl,
    `${GEMINI_BASE_URL}/models?pageSize=1000`,
    { method: "GET", headers: headers(key), signal, credentials: "omit", referrerPolicy: "no-referrer" },
    "Gemini",
  );
  if (!response.ok) throw await geminiError(response, key);
  const payload = await readJson(response, "Gemini");
  const models = payload && typeof payload === "object" ? /** @type {{models?: unknown}} */ (payload).models : null;
  if (!Array.isArray(models)) return [];
  /** @type {string[]} */
  const names = [];
  for (const model of models) {
    if (!model || typeof model !== "object") continue;
    const name = typeof model.name === "string" ? model.name : "";
    const methods = Array.isArray(model.supportedGenerationMethods) ? model.supportedGenerationMethods : [];
    if (MODEL_PATTERN.test(name) && methods.includes("generateContent")) names.push(name);
  }
  return names;
}

/**
 * The numeric version in a model name, e.g. 2.5 for "models/gemini-2.5-flash".
 * @param {string} name
 * @returns {number}
 */
function modelVersion(name) {
  const match = /gemini-(\d+(?:\.\d+)?)/.exec(name);
  return match ? Number(match[1]) : -1;
}

/**
 * Pick a sensible default: the newest "flash" model that is not a lite, image,
 * speech, embedding or live variant. Stable names beat previews of the same
 * version. Falls back to the first name, or null when there are none.
 * @param {string[]} names
 * @returns {string | null}
 */
export function pickDefaultModel(names) {
  if (!Array.isArray(names) || names.length === 0) return null;
  const valid = names.filter((n) => typeof n === "string" && MODEL_PATTERN.test(n));
  if (valid.length === 0) return null;
  const flash = valid.filter((n) => n.includes("flash") && !EXCLUDED_MODEL_WORDS.some((w) => n.includes(w)));
  if (flash.length === 0) return valid[0];
  const isPreview = (/** @type {string} */ n) => /preview|exp/.test(n);
  const sorted = [...flash].sort((a, b) => {
    const byVersion = modelVersion(b) - modelVersion(a);
    if (byVersion !== 0) return byVersion;
    const byStability = Number(isPreview(a)) - Number(isPreview(b));
    if (byStability !== 0) return byStability;
    return a.length - b.length || a.localeCompare(b);
  });
  return sorted[0];
}

/**
 * Ask a model for an answer (JSON by default) and return the concatenated
 * candidate text.
 * @param {string} apiKey
 * @param {string} model e.g. "models/gemini-2.5-flash"
 * @param {string} prompt
 * @param {{fetchImpl?: typeof fetch, signal?: AbortSignal, json?: boolean}} [options]
 * @returns {Promise<string>}
 */
export async function generate(apiKey, model, prompt, options = {}) {
  const { fetchImpl = globalThis.fetch, signal, json = true } = options;
  const key = requireKey(apiKey);
  if (typeof model !== "string" || !MODEL_PATTERN.test(model)) {
    throw new ProviderError("That Gemini model name is not valid.", 0);
  }
  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new ProviderError("There is no prompt to send yet.", 0);
  }
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: json ? { responseMimeType: "application/json", temperature: 0.3 } : { temperature: 0.4 },
  };
  const response = await safeFetch(
    fetchImpl,
    `${GEMINI_BASE_URL}/${model}:generateContent`,
    {
      method: "POST",
      headers: headers(key),
      body: JSON.stringify(body),
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    },
    "Gemini",
  );
  if (!response.ok) throw await geminiError(response, key);
  const payload = await readJson(response, "Gemini");
  return candidateText(payload);
}

/**
 * Concatenate the text parts of the first candidate.
 * @param {unknown} payload
 * @returns {string}
 */
export function candidateText(payload) {
  if (!payload || typeof payload !== "object") {
    throw new ProviderError("Gemini sent an empty answer.", 200);
  }
  const { candidates, promptFeedback } = /** @type {{candidates?: unknown, promptFeedback?: {blockReason?: unknown}}} */ (
    payload
  );
  if (promptFeedback && typeof promptFeedback.blockReason === "string") {
    throw new ProviderError("Gemini declined this request. Use Copy prompt with another AI.", 200);
  }
  const first = Array.isArray(candidates) ? candidates[0] : null;
  const parts = first && first.content && Array.isArray(first.content.parts) ? first.content.parts : [];
  const text = parts
    .map((/** @type {unknown} */ p) => {
      const part = p && typeof p === "object" ? /** @type {{text?: unknown}} */ (p) : {};
      return typeof part.text === "string" ? part.text : "";
    })
    .join("");
  if (!text.trim()) throw new ProviderError("Gemini sent an empty answer. Try again.", 200);
  return text;
}

/**
 * Multi-turn chat: send the conversation so far (and optional system
 * instructions) and return the model's next message as plain text.
 * @param {string} apiKey
 * @param {string} model
 * @param {Array<{role: "user" | "model", text: string}>} turns
 * @param {{system?: string, fetchImpl?: typeof fetch, signal?: AbortSignal}} [options]
 * @returns {Promise<string>}
 */
export async function chat(apiKey, model, turns, options = {}) {
  const { fetchImpl = globalThis.fetch, signal, system } = options;
  const key = requireKey(apiKey);
  if (typeof model !== "string" || !MODEL_PATTERN.test(model)) {
    throw new ProviderError("That Gemini model name is not valid.", 0);
  }
  if (!Array.isArray(turns) || turns.length === 0) throw new ProviderError("There is nothing to send yet.", 0);
  /** @type {Record<string, unknown>} */
  const body = {
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    generationConfig: { temperature: 0.6 },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const response = await safeFetch(
    fetchImpl,
    `${GEMINI_BASE_URL}/${model}:generateContent`,
    { method: "POST", headers: headers(key), body: JSON.stringify(body), signal, credentials: "omit", referrerPolicy: "no-referrer" },
    "Gemini",
  );
  if (!response.ok) throw await geminiError(response, key);
  return candidateText(await readJson(response, "Gemini"));
}
