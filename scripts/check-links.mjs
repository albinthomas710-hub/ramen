/**
 * Check that every resource and opportunity link still resolves.
 * Run locally or on a schedule (`npm run links`). Sites that block bots
 * (403/429) are reported as warnings, not failures.
 */

import { readOpportunityFiles, readResourceFiles } from "./lib.mjs";

const TIMEOUT_MS = 20_000;
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; RamenLinkCheck/1.0; +https://github.com/albinthomas710-hub/ramen)" };

/** @type {Array<{name: string, url: string}>} */
const targets = readResourceFiles().map(({ file, data }) => ({
  name: `resources/${file}`,
  url: String(/** @type {{url?: unknown}} */ (data ?? {}).url ?? ""),
}));
for (const { file, data } of readOpportunityFiles()) {
  const record = /** @type {{url?: unknown, sourceUrl?: unknown}} */ (data ?? {});
  targets.push({ name: `opportunities/${file}`, url: String(record.url ?? "") });
  if (record.sourceUrl !== record.url) targets.push({ name: `opportunities/${file} (source)`, url: String(record.sourceUrl ?? "") });
}

/**
 * @param {string} url
 * @returns {Promise<number>} HTTP status, or 0 on a network error
 */
async function status(url) {
  try {
    const response = await fetch(url, { method: "GET", redirect: "follow", headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
    await response.body?.cancel();
    return response.status;
  } catch {
    return 0;
  }
}

let failures = 0;
const results = await Promise.all(targets.map(async (t) => ({ ...t, code: await status(t.url) })));
for (const { name, url, code } of results) {
  if (code >= 200 && code < 400) continue;
  if (code === 403 || code === 429 || code === 999) {
    console.warn(`! ${code} ${name} ${url} (blocks bots; check by hand)`);
    continue;
  }
  failures += 1;
  console.error(`✗ ${code || "network error"} ${name} ${url}`);
}
console.log(`${targets.length - failures}/${targets.length} links OK`);
if (failures > 0) process.exit(1);
