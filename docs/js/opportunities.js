/**
 * Opportunity radar: accelerators, fellowships, grants and credits, filtered
 * by the founder's age, country and stage. Data lives in
 * docs/data/opportunities/*.json, one file per programme, with a source link
 * for the eligibility facts and the date they were checked.
 */

import { isHttpsUrl } from "./library.js";
import { isoDate } from "./workspace.js";

export const KINDS = Object.freeze(["accelerator", "fellowship", "grant", "community", "credits", "course"]);
export const STAGES = Object.freeze(["idea", "building", "launched", "revenue"]);
/** Investment contracts generally need an adult signatory. */
export const ADULT_AGE = 18;

/**
 * @typedef {{id: string, name: string, url: string, kind: string, summary: string, amount: string,
 *   ageMin: number | null, ageMax: number | null, countries: string[], stages: string[], cadence: string,
 *   eligibility: string, sourceUrl: string, verifiedAt: string}} Opportunity
 * @typedef {{age: number, country: string, stage: string, kind: string}} OpportunityFilter
 * @typedef {{opportunity: Opportunity, eligible: "yes" | "no" | "check", reasons: string[]}} Match
 */

/**
 * Structural problems in one opportunity record ([] when valid).
 * @param {unknown} raw
 * @param {string} file
 * @returns {string[]}
 */
export function validateOpportunity(raw, file) {
  const o = raw && typeof raw === "object" ? /** @type {Record<string, unknown>} */ (raw) : {};
  /** @type {string[]} */
  const errors = [];
  for (const key of ["id", "name", "url", "kind", "summary", "amount", "cadence", "eligibility", "sourceUrl", "verifiedAt"]) {
    if (typeof o[key] !== "string" || !String(o[key]).trim()) errors.push(`${file}: missing ${key}`);
  }
  if (o.id !== file.replace(/\.json$/, "")) errors.push(`${file}: id must match the file name`);
  if (typeof o.url === "string" && !isHttpsUrl(o.url)) errors.push(`${file}: url must be https`);
  if (typeof o.sourceUrl === "string" && !isHttpsUrl(o.sourceUrl)) errors.push(`${file}: sourceUrl must be https`);
  if (typeof o.kind === "string" && !KINDS.includes(o.kind)) errors.push(`${file}: kind must be one of ${KINDS.join(", ")}`);
  if (typeof o.verifiedAt === "string" && isoDate(o.verifiedAt) !== o.verifiedAt) errors.push(`${file}: verifiedAt must be YYYY-MM-DD`);
  for (const key of ["ageMin", "ageMax"]) {
    if (o[key] !== null && !(Number.isInteger(o[key]) && Number(o[key]) > 0)) errors.push(`${file}: ${key} must be a whole number or null`);
  }
  if (!Array.isArray(o.countries) || o.countries.some((c) => c !== "any" && !/^[A-Z]{2}$/.test(String(c)))) {
    errors.push(`${file}: countries must be ["any"] or ISO codes like "IN"`);
  }
  if (!Array.isArray(o.stages) || o.stages.length === 0 || o.stages.some((s) => !STAGES.includes(String(s)))) {
    errors.push(`${file}: stages must list ${STAGES.join(", ")}`);
  }
  return errors;
}

/**
 * How well one opportunity fits the founder. "check" means we could not
 * decide from the data (e.g. age not entered) and the founder should read the
 * official rules.
 * @param {Opportunity} o
 * @param {OpportunityFilter} f
 * @returns {Match}
 */
export function matchOpportunity(o, f) {
  /** @type {string[]} */
  const reasons = [];
  let eligible = /** @type {"yes" | "no" | "check"} */ ("yes");
  if (o.ageMin !== null || o.ageMax !== null) {
    if (!f.age) {
      eligible = "check";
      reasons.push("Has an age rule: add your age on My data.");
    } else if ((o.ageMin !== null && f.age < o.ageMin) || (o.ageMax !== null && f.age > o.ageMax)) {
      eligible = "no";
      reasons.push(`Age ${o.ageMin ?? "any"}-${o.ageMax ?? "any"}.`);
    }
  }
  if (f.age && f.age < ADULT_AGE && o.kind === "accelerator" && eligible === "yes") {
    eligible = "check";
    reasons.push("Under 18: programs that invest need signed contracts, which usually means a parent or guardian, or waiting until 18. Ask the program.");
  }
  if (!o.countries.includes("any")) {
    if (!f.country) {
      if (eligible === "yes") eligible = "check";
      reasons.push(`Only for founders in ${o.countries.join(", ")}.`);
    } else if (!o.countries.includes(f.country)) {
      eligible = "no";
      reasons.push(`Only for founders in ${o.countries.join(", ")}.`);
    }
  }
  if (f.stage && !o.stages.includes(f.stage)) {
    if (eligible === "yes") eligible = "check";
    reasons.push(`Usually for: ${o.stages.join(", ")}.`);
  }
  return { opportunity: o, eligible, reasons };
}

/**
 * Filter and sort: eligible first, then "check", then the rest.
 * @param {Opportunity[]} list
 * @param {OpportunityFilter} f
 * @returns {Match[]}
 */
export function matchAll(list, f) {
  const order = { yes: 0, check: 1, no: 2 };
  return list
    .filter((o) => !f.kind || o.kind === f.kind)
    .map((o) => matchOpportunity(o, f))
    .sort((a, b) => order[a.eligible] - order[b.eligible] || a.opportunity.name.localeCompare(b.opportunity.name));
}
