/**
 * The shareable weekly card: a pure layout model (tested here) that the view
 * draws on a <canvas> and offers as a PNG to post on X or LinkedIn.
 */

import { evidenceScore, seasonOf, weekInSeason } from "./weekly.js";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 675;

/**
 * @typedef {{label: string, value: string}} CardStat
 * @typedef {{eyebrow: string, title: string, subtitle: string, stats: CardStat[], streak: string,
 *   highlight: string, footer: string}} CardModel
 */

/**
 * @param {string} text
 * @param {number} limit
 * @returns {string}
 */
function fit(text, limit) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean;
}

/**
 * Build the card content for an update.
 * @param {import("./workspace.js").WeeklyUpdate} u
 * @param {import("./workspace.js").Founder} founder
 * @param {number} streakWeeks
 * @returns {CardModel}
 */
export function cardModel(u, founder, streakWeeks) {
  const season = seasonOf(u.week);
  const who = founder.name || "A founder";
  const highlight = u.learned || u.did || u.goals[0] || "";
  return {
    eyebrow: season > 0 ? `SEASON ${season} · WEEK ${weekInSeason(u.week)}` : `WEEK OF ${u.week}`,
    title: fit(founder.company ? `${who} · ${founder.company}` : who, 48),
    subtitle: fit(founder.oneLiner || "Building in public with Ramen", 90),
    stats: [
      { label: "reach-outs", value: String(u.reachOuts) },
      { label: "conversations", value: String(u.conversations) },
      { label: "commitments", value: String(u.commitments) },
      { label: "revenue", value: `$${Math.round(u.revenue).toLocaleString("en-US")}` },
    ],
    streak: streakWeeks > 0 ? `🔥 ${streakWeeks}-week streak` : "Week 1 of the streak",
    highlight: highlight ? `“${fit(highlight, 110)}”` : "",
    footer: `evidence score ${evidenceScore(u)} · ramen · open-source founder OS`,
  };
}
