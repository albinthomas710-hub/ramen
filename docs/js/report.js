/**
 * The founder log: a markdown "proof of work" built from everything the
 * founder logged. Useful for accelerator applications, university essays
 * and monthly updates, because every line is backed by a record.
 */

import { averageWeeklyGrowth, defaultAlive, pct } from "./growth.js";
import { summarizeInterviews } from "./interviews.js";

/**
 * @param {import("./workspace.js").Workspace} ws
 * @param {import("./journey.js").StageResult[]} journey
 * @param {Date} [now]
 * @returns {string}
 */
export function founderLog(ws, journey, now = new Date()) {
  const interviews = summarizeInterviews(ws.interviews);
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
    `- Customer interviews: ${interviews.count}`,
    `- Commitments: ${interviews.commitments} (time ${interviews.byCommitment.time}, reputation ${interviews.byCommitment.reputation}, money ${interviews.byCommitment.money})`,
    `- Verbatim pain quotes: ${interviews.quotes.length}`,
    `- Office hours sessions: ${ws.officeHours.length}`,
  );
  if (latest) {
    lines.push(`- ${ws.metric.name || "Key metric"}: ${latest.value} ${ws.metric.unit} (week of ${latest.week}), ${entries.length} weeks tracked`);
    lines.push(`- Average weekly growth, last 4 weeks: ${pct(averageWeeklyGrowth(entries, 4))}`);
  }
  if (survival.status !== "unknown") lines.push(`- Default ${survival.status}`);

  if (interviews.quotes.length > 0) {
    lines.push("", "## What customers said", "");
    for (const q of interviews.quotes.slice(0, 10)) lines.push(`> ${q.text}`, `> (${q.person || "anonymous"}, ${q.date})`, "");
  }

  if (ws.weekly.length > 0) {
    lines.push("", "## Weekly log", "");
    for (const w of [...ws.weekly].sort((a, b) => b.week.localeCompare(a.week))) {
      lines.push(`### Week of ${w.week}`);
      if (w.commitments) lines.push(`- Committed: ${w.commitments}`);
      if (w.done) lines.push(`- Did: ${w.done}`);
      if (w.learned) lines.push(`- Learned: ${w.learned}`);
      lines.push("");
    }
  }
  return lines.join("\n");
}
