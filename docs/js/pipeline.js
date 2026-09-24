/**
 * The customer pipeline: every person you find, contact, talk to and sell to.
 *
 * YC's first lesson is to go and get users by hand. The pipeline makes that a
 * daily, countable habit: each lead moves found → contacted → replied →
 * talked → committed → paid, and every move is dated so weekly numbers are
 * computed from what actually happened.
 */

import { inWeek } from "./dates.js";
import { LEAD_STAGES, newId } from "./workspace.js";

/**
 * @typedef {import("./workspace.js").Lead} Lead
 * @typedef {{reachOuts: number, replies: number, conversations: number, commitments: number, paid: number,
 *   revenue: number}} Funnel
 */

// Every stage a lead passes through is recorded (moveLead fills in skipped
// stages), so a customer who paid also counts exactly once as a commitment.

/** Stages that count as "we are in touch", in order of depth. */
const DEPTH = Object.freeze(Object.fromEntries(LEAD_STAGES.filter((s) => s !== "lost").map((s, i) => [s, i])));

export const STAGE_LABELS = Object.freeze({
  found: "Found",
  contacted: "Contacted",
  replied: "Replied",
  talked: "Talked",
  committed: "Committed",
  paid: "Paid",
  lost: "Not now",
});

/**
 * How far along a stage is (lost counts as -1).
 * @param {string} stage
 * @returns {number}
 */
export function depth(stage) {
  return /** @type {Record<string, number>} */ (DEPTH)[stage] ?? -1;
}

/**
 * A new lead in the "found" stage.
 * @param {Partial<Lead>} fields
 * @param {string} today YYYY-MM-DD
 * @returns {Lead}
 */
export function createLead(fields, today) {
  return {
    id: newId(),
    name: "",
    handle: "",
    channel: "other",
    sourceUrl: "",
    quote: "",
    notes: "",
    amount: 0,
    nextActionAt: "",
    conversations: [],
    ...fields,
    stage: "found",
    createdAt: today,
    history: [{ stage: "found", date: today }],
  };
}

/**
 * Move a lead to a stage, recording the date. Moving forward also records any
 * stages skipped on the way (a reply you logged as "talked" still counts as a
 * reach-out and a reply). Returns a new lead.
 * @param {Lead} lead
 * @param {string} stage
 * @param {string} today
 * @param {{amount?: number, nextActionAt?: string}} [extra]
 * @returns {Lead}
 */
export function moveLead(lead, stage, today, extra = {}) {
  if (!LEAD_STAGES.includes(stage) || stage === lead.stage) return { ...lead, ...extra };
  const reached = new Set(lead.history.map((h) => h.stage));
  const events = [];
  if (stage !== "lost") {
    for (const s of LEAD_STAGES) {
      if (s === "lost" || depth(s) > depth(stage)) continue;
      if (!reached.has(s)) events.push({ stage: s, date: today });
    }
  } else {
    events.push({ stage, date: today });
  }
  return { ...lead, ...extra, stage, history: [...lead.history, ...events] };
}

/**
 * Leads whose next action is due today or overdue, most overdue first.
 * @param {Lead[]} leads
 * @param {string} today
 * @returns {Lead[]}
 */
export function dueLeads(leads, today) {
  return leads
    .filter((l) => l.nextActionAt && l.nextActionAt <= today && l.stage !== "paid" && l.stage !== "lost")
    .sort((a, b) => a.nextActionAt.localeCompare(b.nextActionAt));
}

/**
 * Pipeline activity inside one week (from each lead's dated history).
 * @param {Lead[]} leads
 * @param {string} weekStart Monday YYYY-MM-DD
 * @returns {Funnel}
 */
export function weekFunnel(leads, weekStart) {
  return funnel(leads, (date) => inWeek(date, weekStart));
}

/**
 * All-time pipeline activity.
 * @param {Lead[]} leads
 * @returns {Funnel}
 */
export function totalFunnel(leads) {
  return funnel(leads, () => true);
}

/**
 * @param {Lead[]} leads
 * @param {(date: string) => boolean} when
 * @returns {Funnel}
 */
function funnel(leads, when) {
  const out = { reachOuts: 0, replies: 0, conversations: 0, commitments: 0, paid: 0, revenue: 0 };
  for (const lead of leads) {
    for (const event of lead.history) {
      if (!when(event.date)) continue;
      if (event.stage === "contacted") out.reachOuts += 1;
      else if (event.stage === "replied") out.replies += 1;
      else if (event.stage === "talked") out.conversations += 1;
      else if (event.stage === "committed") out.commitments += 1;
      else if (event.stage === "paid") {
        out.paid += 1;
        out.revenue += lead.amount;
      }
    }
  }
  return out;
}

/**
 * Replies per reach-out, or null before the first reach-out.
 * @param {Funnel} f
 * @returns {number | null}
 */
export function replyRate(f) {
  return f.reachOuts > 0 ? f.replies / f.reachOuts : null;
}

/**
 * How many leads sit in each stage right now.
 * @param {Lead[]} leads
 * @returns {Record<string, number>}
 */
export function stageCounts(leads) {
  /** @type {Record<string, number>} */
  const counts = Object.fromEntries(LEAD_STAGES.map((s) => [s, 0]));
  for (const lead of leads) counts[lead.stage] = (counts[lead.stage] ?? 0) + 1;
  return counts;
}

/**
 * Verbatim quotes from pipeline conversations and the lead's original post.
 * @param {Lead[]} leads
 * @returns {Array<{text: string, person: string, date: string}>}
 */
export function pipelineQuotes(leads) {
  /** @type {Array<{text: string, person: string, date: string}>} */
  const quotes = [];
  for (const lead of leads) {
    const person = lead.name || lead.handle;
    for (const c of lead.conversations) for (const text of c.quotes) quotes.push({ text, person, date: c.date });
  }
  return quotes;
}

/**
 * The "people" in a lead list that a signal already points to (by source URL).
 * @param {Lead[]} leads
 * @param {string} url
 * @returns {boolean}
 */
export function hasLeadFor(leads, url) {
  return leads.some((l) => l.sourceUrl === url);
}
