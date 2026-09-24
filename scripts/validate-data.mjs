/**
 * CI data check: every resource is valid, file names match slugs, links are
 * not duplicated, the index is up to date, and the journey, application
 * questions, mock-interview questions and opportunity files are well formed.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validateJourney } from "../docs/js/journey.js";
import { normalizeUrl, validateResource } from "../docs/js/library.js";
import { validateOpportunity } from "../docs/js/opportunities.js";
import { validateQuestions } from "../docs/js/ycapp.js";
import { DATA_DIR, INDEX_FILE, OPPORTUNITIES_INDEX_FILE, readOpportunityFiles, readResourceFiles, renderIndex, renderOpportunityIndex } from "./lib.mjs";

/** @type {string[]} */
const errors = [];
/** @type {import("../docs/js/library.js").PublicResource[]} */
const valid = [];
/** @type {Map<string, string>} */
const urls = new Map();

for (const { file, data, error } of readResourceFiles()) {
  if (error) {
    errors.push(`resources/${file}: invalid JSON (${error})`);
    continue;
  }
  const result = validateResource(data);
  if (!result.value) {
    errors.push(`resources/${file}: ${result.errors.join("; ")}`);
    continue;
  }
  if (file !== `${result.value.slug}.json`) errors.push(`resources/${file}: file name must be ${result.value.slug}.json`);
  const key = normalizeUrl(result.value.url);
  const seen = urls.get(key);
  if (seen) errors.push(`resources/${file}: same link as ${seen}`);
  urls.set(key, file);
  valid.push(result.value);
}

const actualIndex = existsSync(INDEX_FILE) ? readFileSync(INDEX_FILE, "utf8").replace(/\r\n/g, "\n") : "";
if (errors.length === 0 && actualIndex !== renderIndex(valid)) {
  errors.push("resources.index.json is out of date: run `npm run index`");
}

/**
 * @param {string} name path relative to docs/data
 * @returns {unknown}
 */
function readJson(name) {
  try {
    return JSON.parse(readFileSync(join(DATA_DIR, name), "utf8"));
  } catch (error) {
    errors.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

const slugs = new Set(valid.map((r) => r.slug));
for (const problem of validateJourney(readJson("journey.json"), slugs)) errors.push(`journey.json: ${problem}`);
for (const problem of validateQuestions(readJson("yc-questions.json"))) errors.push(`yc-questions.json: ${problem}`);

const interview = readJson("yc-interview.json");
if (!Array.isArray(interview) || interview.length < 5) errors.push("yc-interview.json: needs at least 5 questions");
for (const q of Array.isArray(interview) ? interview : []) {
  if (!q || typeof q.id !== "string" || typeof q.text !== "string" || typeof q.why !== "string") errors.push("yc-interview.json: every question needs id, text and why");
}

/** @type {Array<{name: string}>} */
const opportunities = [];
for (const { file, data, error } of readOpportunityFiles()) {
  if (error) {
    errors.push(`opportunities/${file}: invalid JSON (${error})`);
    continue;
  }
  for (const problem of validateOpportunity(data, file)) errors.push(`opportunities/${problem}`);
  const record = data && typeof data === "object" ? /** @type {Record<string, unknown>} */ (data) : {};
  opportunities.push({ ...record, name: String(record.name ?? "") });
}
const actualOpportunities = existsSync(OPPORTUNITIES_INDEX_FILE) ? readFileSync(OPPORTUNITIES_INDEX_FILE, "utf8").replace(/\r\n/g, "\n") : "";
if (actualOpportunities !== renderOpportunityIndex(opportunities)) {
  errors.push("opportunities.index.json is out of date: run `npm run index`");
}

if (errors.length > 0) {
  for (const e of errors) console.error(`✗ ${e}`);
  process.exit(1);
}
console.log(`✓ ${valid.length} resources, journey, questions and opportunities are valid`);
