/**
 * Idea Lab logic: the nine-dimension opportunity scorecard (same dimensions
 * and default weights as Hairfire's ranking) and the tarpit warning signs.
 */

/** @type {ReadonlyArray<{id: string, label: string, question: string, weight: number}>} */
export const DIMENSIONS = Object.freeze([
  { id: "pain_intensity", label: "Pain intensity", question: "Hair on fire, or nice to have?", weight: 3 },
  { id: "existing_spend", label: "Existing spend", question: "Do they already pay for something bad?", weight: 3 },
  { id: "frequency", label: "Frequency", question: "Daily pain beats yearly pain.", weight: 2 },
  { id: "incumbent_weakness", label: "Incumbent weakness", question: "Do they openly hate the current tool?", weight: 2 },
  { id: "software_solvable", label: "Software solvable", question: "Can code fix it, or is it people and regulation?", weight: 2 },
  { id: "reachable_buyer", label: "Reachable buyer", question: "Could you get 20 of them on a call this week by cold email?", weight: 2 },
  { id: "wedge_clarity", label: "Wedge clarity", question: "Is there an embarrassingly narrow v1?", weight: 1.5 },
  { id: "unicorn_ceiling", label: "Unicorn ceiling", question: "Does the wedge grow into something enormous?", weight: 1.5 },
  { id: "why_now", label: "Why now", question: "What changed recently that makes this possible?", weight: 1 },
]);

/** @type {ReadonlyArray<{id: string, text: string}>} */
export const TARPIT_SIGNS = Object.freeze([
  { id: "everyone-likes", text: "Everyone you describe it to says it sounds great, but nobody asks when they can use it." },
  { id: "many-tried", text: "Lots of smart people have tried it before, and you can't say what changed since they failed." },
  { id: "friends-social", text: "It is a consumer or social app whose main value appears only once many friends join." },
  { id: "no-payer", text: "You can't name who pays, or the people who benefit are not the ones with the budget." },
  { id: "you-dont-have-it", text: "You don't have the problem yourself and don't know anyone who does." },
  { id: "solution-first", text: "You started from a technology (\"an AI app\") rather than a problem." },
]);

/**
 * Weighted mean of 0-10 scores, rounded to one decimal. Missing or invalid
 * scores count as 0.
 * @param {Record<string, number>} scores
 * @returns {number}
 */
export function weightedScore(scores) {
  let total = 0;
  let weights = 0;
  for (const d of DIMENSIONS) {
    const raw = scores[d.id];
    const value = typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, Math.min(10, raw)) : 0;
    total += value * d.weight;
    weights += d.weight;
  }
  return Math.round((total / weights) * 10) / 10;
}

/**
 * How to read a total, using Hairfire's honest thresholds.
 * @param {number} total
 * @returns {string}
 */
export function readScore(total) {
  if (total >= 7.5) return "Strong enough to talk to 10 potential buyers this week. Not to start building: to talk.";
  if (total >= 6) return "Promising but unproven. Find the weakest dimension and get evidence on it first.";
  return "Below 6 is noise. Don't rescue it with a good story; look for a sharper problem.";
}

/**
 * The scorecard as markdown.
 * @param {string} idea
 * @param {Record<string, number>} scores
 * @param {string[]} tarpits ids of the tarpit signs that apply
 * @returns {string}
 */
export function scorecardToMarkdown(idea, scores, tarpits) {
  const total = weightedScore(scores);
  const lines = [`# Idea scorecard: ${idea || "untitled idea"}`, "", `**Total: ${total}/10.** ${readScore(total)}`, ""];
  for (const d of DIMENSIONS) lines.push(`- ${d.label} (weight ${d.weight}): ${scores[d.id] ?? 0}/10`);
  const signs = TARPIT_SIGNS.filter((t) => tarpits.includes(t.id));
  if (signs.length > 0) lines.push("", "## Tarpit warnings", ...signs.map((t) => `- ${t.text}`));
  lines.push("");
  return lines.join("\n");
}
