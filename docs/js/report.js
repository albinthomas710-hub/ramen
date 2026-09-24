/**
 * The founder log: a markdown "proof of work" built from everything the
 * founder logged. Useful for accelerator applications, university essays
 * and monthly updates, because every line is backed by a record.
 */

import { averageWeeklyGrowth, defaultAlive, pct } from "./growth.js";
import { summarizeInterviews } from "./interviews.js";
import { pipelineQuotes, totalFunnel } from "./pipeline.js";

/**
 * @param {import("./workspace.js").Workspace} ws
 * @param {import("./journey.js").StageResult[]} journey
 * @param {Date} [now]
 * @returns {string}
 */
export function founderLog(ws, journey, now = new Date()) {
  const interviews = summarizeInterviews(ws.interviews);
  const pipe = totalFunnel(ws.leads);
  const quotes = [...pipelineQuotes(ws.leads), ...interviews.quotes];
  const entries = ws.metric.entries;
  const latest = entries[entries.length - 1];
  const survival = defaultAlive(ws.finance);
  const lines = [
    `# Founder log: ${ws.founder.company || "my startup"}`,
    "",
    `${ws.founder.name || "Founder"} · generated ${now.toISOString().slice(0, 10)} with Ramen`,
    "",
  ];
  if (ws.founder.oneLiner) lines.push(`> ${ws.founder.oneLiner}`, "");

  lines.push("## Journey", "");
  for (const r of journey) {
    const met = r.gates.filter((g) => g.met).length;
    lines.push(`- ${r.complete ? "[x]" : "[ ]"} ${r.stage.title}: ${met}/${r.gates.length} gates`);
  }

  lines.push(
    "",
    "## Evidence",
    "",
    `- People reached: ${pipe.reachOuts} · replies: ${pipe.replies} · conversations: ${pipe.conversations + interviews.count}`,
    `- Commitments: ${pipe.commitments + interviews.commitments} · paying customers: ${pipe.paid} · revenue: $${pipe.revenue}`,
    `- Verbatim pain quotes: ${quotes.length}`,
    `- Weekly updates: ${ws.updates.filter((u) => !u.frozen).length} · office hours: ${ws.officeHours.length} · mock interviews: ${ws.mockInterviews.length}`,
  );
  if (latest) {
    lines.push(`- ${ws.metric.name || "Key metric"}: ${latest.value} ${ws.metric.unit} (week of ${latest.week}), ${entries.length} weeks tracked`);
    lines.push(`- Average weekly growth, last 4 weeks: ${pct(averageWeeklyGrowth(entries, 4))}`);
  }
  if (survival.status !== "unknown") lines.push(`- Default ${survival.status}`);

  if (quotes.length > 0) {
    lines.push("", "## What customers said", "");
    for (const q of quotes.slice(0, 10)) lines.push(`> ${q.text}`, `> (${q.person || "anonymous"}, ${q.date})`, "");
  }

  const updates = ws.updates.filter((u) => !u.frozen);
  if (updates.length > 0) {
    lines.push("", "## Weekly log", "");
    for (const u of updates) {
      lines.push(`### Week of ${u.week}`);
      lines.push(`- Reach-outs ${u.reachOuts}, conversations ${u.conversations}, commitments ${u.commitments}, revenue $${u.revenue}`);
      if (u.did) lines.push(`- Did: ${u.did}`);
      if (u.learned) lines.push(`- Learned: ${u.learned}`);
      if (u.goals.length > 0) lines.push(`- Goals: ${u.goals.join("; ")}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}
