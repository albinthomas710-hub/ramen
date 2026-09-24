/**
 * The weekly ritual: one update every Monday, auto-filled from the pipeline,
 * published to your own GitHub build log and to your pod.
 *
 * Research behind the design: weekly progress reports sent to someone beat
 * private goals, and streaks keep people going only when a missed week does
 * not wipe them out. So there are 2 freezes per 6-week season.
 */

import { addDays, mondayOf, weeksBetween } from "./dates.js";
import { weekFunnel } from "./pipeline.js";
import { REPO_PATTERN, emptyUpdate } from "./workspace.js";

/** Season 1 starts on this Monday; each season is 6 weeks. */
export const SEASON_EPOCH = "2026-09-28";
export const SEASON_WEEKS = 6;
export const FREEZES_PER_SEASON = 2;
/** GitHub rejects very long URLs; stay well under its limit. */
export const MAX_URL_LENGTH = 7500;

/**
 * @typedef {import("./workspace.js").WeeklyUpdate} WeeklyUpdate
 * @typedef {import("./workspace.js").Workspace} Workspace
 */

/**
 * Season number (1-based) for a week. Weeks before the epoch are season 0.
 * @param {string} week
 * @returns {number}
 */
export function seasonOf(week) {
  const n = weeksBetween(SEASON_EPOCH, mondayOf(week));
  return n < 0 ? 0 : Math.floor(n / SEASON_WEEKS) + 1;
}

/**
 * Week number inside its season (1..6), or 0 before the first season.
 * @param {string} week
 * @returns {number}
 */
export function weekInSeason(week) {
  const n = weeksBetween(SEASON_EPOCH, mondayOf(week));
  return n < 0 ? 0 : (n % SEASON_WEEKS) + 1;
}

/**
 * A draft update for a week, pre-filled with facts from the pipeline and
 * metric log. Written fields from an existing update win.
 * @param {Workspace} ws
 * @param {string} week Monday
 * @returns {WeeklyUpdate}
 */
export function autoFill(ws, week) {
  const existing = ws.updates.find((u) => u.week === week);
  const funnel = weekFunnel(ws.leads, week);
  const metric = ws.metric.entries.find((e) => e.week === week);
  const base = existing ?? emptyUpdate(week);
  return {
    ...base,
    reachOuts: Math.max(base.reachOuts, funnel.reachOuts),
    conversations: Math.max(base.conversations, funnel.conversations),
    commitments: Math.max(base.commitments, funnel.commitments),
    revenue: Math.max(base.revenue, funnel.revenue),
    metricValue: base.metricValue || (metric ? metric.value : 0),
  };
}

/**
 * The current streak in weeks. The current week counts only once its update
 * exists, so the streak isn't broken mid-week. Frozen weeks keep the streak
 * alive without adding to it.
 * @param {WeeklyUpdate[]} updates
 * @param {string} today YYYY-MM-DD
 * @returns {{weeks: number, doneThisWeek: boolean}}
 */
export function streak(updates, today) {
  const byWeek = new Map(updates.map((u) => [u.week, u]));
  const thisWeek = mondayOf(today);
  const doneThisWeek = Boolean(byWeek.get(thisWeek) && !byWeek.get(thisWeek)?.frozen);
  let week = doneThisWeek || byWeek.get(thisWeek)?.frozen ? thisWeek : addDays(thisWeek, -7);
  let weeks = 0;
  for (;;) {
    const u = byWeek.get(week);
    if (!u) break;
    if (!u.frozen) weeks += 1;
    week = addDays(week, -7);
  }
  return { weeks, doneThisWeek };
}

/**
 * Freezes left in the season that contains `week`.
 * @param {WeeklyUpdate[]} updates
 * @param {string} week
 * @returns {number}
 */
export function freezesLeft(updates, week) {
  const season = seasonOf(week);
  const used = updates.filter((u) => u.frozen && seasonOf(u.week) === season).length;
  return Math.max(0, FREEZES_PER_SEASON - used);
}

/**
 * The evidence score: transparent and based only on real-world actions.
 * 1 per reach-out, 5 per conversation, 15 per commitment, 1 per $10 revenue.
 * @param {WeeklyUpdate} u
 * @returns {number}
 */
export function evidenceScore(u) {
  if (u.frozen) return 0;
  return u.reachOuts + 5 * u.conversations + 15 * u.commitments + Math.floor(u.revenue / 10);
}

/**
 * The update as markdown, in the fixed format the build-log viewer reads.
 * @param {WeeklyUpdate} u
 * @param {{name: string, company: string}} founder
 * @param {string} metricName
 * @returns {string}
 */
export function toMarkdown(u, founder, metricName) {
  const lines = [
    `# Week of ${u.week}${founder.company ? ` · ${founder.company}` : ""}`,
    "",
    `- ${metricName || "Key metric"}: ${u.metricValue}`,
    `- Reach-outs: ${u.reachOuts}`,
    `- Conversations: ${u.conversations}`,
    `- Commitments: ${u.commitments}`,
    `- Revenue: $${u.revenue}`,
    `- Morale: ${u.morale}/10`,
    `- Evidence score: ${evidenceScore(u)}`,
  ];
  if (u.frozen) lines.push("", "_Streak freeze used this week._");
  if (u.did) lines.push("", "## What I did", "", u.did);
  if (u.learned) lines.push("", "## What I learned", "", u.learned);
  if (u.obstacle) lines.push("", "## Biggest obstacle", "", u.obstacle);
  if (u.goals.length > 0) lines.push("", "## Goals for next week", "", ...u.goals.map((g) => `- ${g}`));
  lines.push("", `_Posted with Ramen · season ${seasonOf(u.week)}, week ${weekInSeason(u.week)}_`, "");
  return lines.join("\n");
}

/**
 * GitHub's "new file" page with the update prefilled, in the founder's own
 * build-log repo. Null when the repo is invalid or the URL would be too long
 * (the view then copies the text and opens the empty page instead).
 * @param {string} repo "owner/name"
 * @param {string} week
 * @param {string} markdown
 * @returns {string | null}
 */
export function buildLogFileUrl(repo, week, markdown) {
  if (!REPO_PATTERN.test(repo)) return null;
  const params = new URLSearchParams({ filename: `updates/${week}.md`, value: markdown });
  const url = `https://github.com/${repo}/new/main?${params}`;
  return url.length <= MAX_URL_LENGTH ? url : null;
}

/**
 * The empty "new file" page (fallback when the prefilled URL is too long).
 * @param {string} repo
 * @param {string} week
 * @returns {string | null}
 */
export function buildLogBlankUrl(repo, week) {
  if (!REPO_PATTERN.test(repo)) return null;
  return `https://github.com/${repo}/new/main?${new URLSearchParams({ filename: `updates/${week}.md` })}`;
}

/**
 * A new GitHub Discussion in the community repo, prefilled.
 * @param {string} repo
 * @param {string} category category slug
 * @param {string} title
 * @param {string} body
 * @returns {string | null}
 */
export function discussionUrl(repo, category, title, body) {
  if (!REPO_PATTERN.test(repo)) return null;
  const params = new URLSearchParams({ category, title, body });
  const url = `https://github.com/${repo}/discussions/new?${params}`;
  return url.length <= MAX_URL_LENGTH ? url : null;
}
