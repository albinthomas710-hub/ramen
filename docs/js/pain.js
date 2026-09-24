/**
 * Pain scoring: how strongly a piece of text sounds like a real person with a
 * real, costly problem. Term list adapted from Hairfire's distiller
 * (albinthomas710-hub/hairfire), extended with consumer and builder language.
 *
 * Pure: no DOM, no network, no storage.
 */

/** @type {Readonly<Record<string, number>>} */
export const PAIN_TERMS = Object.freeze({
  // money and lost work
  "lost the job": 5,
  "lost a customer": 5,
  "cost us": 5,
  "costs me": 4,
  "out of pocket": 4,
  "didn't get paid": 5,
  "never paid": 5,
  "lost revenue": 5,
  "too expensive": 4,
  overpriced: 4,
  // time bleed
  "hours a week": 5,
  "hours every": 4,
  "takes forever": 4,
  "waste of time": 4,
  "wasting time": 4,
  "time consuming": 3,
  tedious: 4,
  // manual workarounds
  "by hand": 4,
  manually: 4,
  spreadsheet: 4,
  "copy and paste": 4,
  "re-enter": 5,
  "double entry": 5,
  workaround: 4,
  "duct tape": 3,
  // rage
  nightmare: 4,
  "i hate": 4,
  "hate this": 4,
  "drives me crazy": 4,
  infuriating: 4,
  frustrating: 3,
  annoying: 3,
  "fed up": 4,
  struggling: 3,
  "doesn't work": 3,
  // churn intent
  "switching from": 4,
  "looking to replace": 5,
  "alternative to": 3,
  cancelled: 3,
  // unmet demand stated outright
  "is there any software": 5,
  "is there a tool": 5,
  "is there an app": 5,
  "wish there was": 5,
  "does anyone know of": 3,
  "looking for something": 3,
  "can't find": 3,
  "i would pay": 5,
  "i'd pay": 5,
  "shut up and take my money": 5,
});

export const MARKETING_PENALTY = 6;

const TERM_PATTERNS = Object.freeze(
  Object.keys(PAIN_TERMS).map((term) => ({
    term,
    pattern: new RegExp(`(?<![a-z])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z])`),
  })),
);

// Vendors describing a customer's pain in order to sell to them.
const MARKETING = /\byour (team|business|customers)\b|book a demo|request a demo|our (platform|solution|software)|free trial|sign up today/i;

/**
 * Pain score of a text and the terms that earned it. Terms match whole words
 * only; vendor marketing copy is penalised.
 * @param {unknown} text
 * @returns {{score: number, terms: string[]}}
 */
export function scoreText(text) {
  if (typeof text !== "string") return { score: 0, terms: [] };
  const low = text.toLowerCase();
  const terms = TERM_PATTERNS.filter(({ pattern }) => pattern.test(low)).map(({ term }) => term);
  let score = terms.reduce((sum, term) => sum + PAIN_TERMS[term], 0);
  if (terms.length > 0 && MARKETING.test(text)) score -= MARKETING_PENALTY;
  return { score, terms };
}
