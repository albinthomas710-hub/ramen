/**
 * Network: run the pain radar's searches. Keyless public APIs only; no user
 * data is sent except the search topic.
 */

import { ProviderError, readJson, safeFetch } from "./net.js";
import { buildQueries, parseGh, parseHn, parseSe, rankSignals } from "./radar.js";

const NAMES = Object.freeze({ hn: "Hacker News", se: "Stack Exchange", gh: "GitHub" });

/**
 * @typedef {import("./radar.js").Signal} Signal
 * @typedef {import("./radar.js").SourceId} SourceId
 */

/**
 * Search every selected source for the topic. Sources that fail are reported
 * in `errors` instead of failing the whole search.
 * @param {string} topic
 * @param {{sources: SourceId[], seSite: string, fetchImpl?: typeof fetch, signal?: AbortSignal}} options
 * @returns {Promise<{signals: Signal[], errors: string[]}>}
 */
export async function searchPain(topic, options) {
  const { fetchImpl = globalThis.fetch, signal } = options;
  const queries = buildQueries(topic, options);
  /** @type {string[]} */
  const errors = [];
  const results = await Promise.all(
    queries.map(async (q) => {
      const name = NAMES[q.source];
      try {
        const response = await safeFetch(fetchImpl, q.url, { headers: { Accept: "application/json" }, signal, credentials: "omit", referrerPolicy: "no-referrer" }, name);
        if (response.status === 403 || response.status === 429) throw new ProviderError(`${name} is rate-limiting searches. Wait a minute and try again.`, response.status);
        if (!response.ok) throw new ProviderError(`${name} search failed (HTTP ${response.status}).`, response.status);
        const payload = await readJson(response, name);
        if (q.source === "hn") return parseHn(payload);
        if (q.source === "se") return parseSe(payload, options.seSite);
        return parseGh(payload);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") throw error;
        const message = error instanceof ProviderError ? error.message : `${name} search failed.`;
        if (!errors.includes(message)) errors.push(message);
        return [];
      }
    }),
  );
  return { signals: rankSignals(results.flat()), errors };
}
