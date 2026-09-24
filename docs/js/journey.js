/**
 * The founder journey: seven stages, each with exit gates.
 *
 * A gate is either computed from the founder's own data (reach-outs,
 * conversations, commitments, payments, weeks of growth...) or, when there is
 * nothing to measure, self-reported and labelled as such. Progress is
 * evidence, not checkboxes.
 */

import { averageWeeklyGrowth, defaultAlive } from "./growth.js";
import { summarizeInterviews } from "./interviews.js";
import { pipelineQuotes, totalFunnel } from "./pipeline.js";
import { streak } from "./weekly.js";

export const GATE_KINDS = Object.freeze([
  "manual",
  "leads",
  "outreach",
  "conversations",
  "commitments",
  "paid",
  "painQuotes",
  "streak",
  "mockInterviews",
  "officeHours",
  "metricEntries",
  "metricLatest",
  "growth",
  "finance",
  "application",
  "weekly",
  "resources",
]);

/**
 * @typedef {import("./workspace.js").Workspace} Workspace
 * @typedef {{id: string, label: string, kind: string, min?: number, weeks?: number, rate?: number, help?: string}} Gate
 * @typedef {{route: string, label: string}} ToolLink
 * @typedef {{id: string, title: string, goal: string, why: string, gates: Gate[], reading: string[],
 *   tools: ToolLink[], deaths: string[]}} Stage
 * @typedef {{id: string, label: string, kind: string, manual: boolean, met: boolean, progress: number,
 *   detail: string, help: string}} GateResult
 * @typedef {{stage: Stage, gates: GateResult[], complete: boolean, progress: number}} StageResult
 */

/**
 * Evaluate one gate against the workspace.
 * @param {Gate} gate
 * @param {Workspace} ws
 * @param {{applicationQuestions: number, today?: string}} context
 * @returns {GateResult}
 */
export function evaluateGate(gate, ws, context) {
  const min = gate.min ?? 1;
  const base = { id: gate.id, label: gate.label, kind: gate.kind, manual: false, help: gate.help ?? "" };
  /**
   * @param {number} have
   * @param {number} need
   * @param {string} unit
   * @returns {GateResult}
   */
  const count = (have, need, unit) => ({
    ...base,
    met: have >= need,
    progress: need > 0 ? Math.min(1, have / need) : 1,
    detail: `${have} of ${need} ${unit}`,
  });

  switch (gate.kind) {
    case "manual": {
      const met = ws.checks[gate.id] === true;
      return { ...base, manual: true, met, progress: met ? 1 : 0, detail: met ? "Self-reported: done" : "Self-reported" };
    }
    case "leads":
      return count(ws.leads.length, min, "people saved to your pipeline");
    case "mockInterviews":
      return count(ws.mockInterviews.length, min, "mock YC interviews");
    case "outreach":
      return count(totalFunnel(ws.leads).reachOuts, min, "people reached out to");
    case "conversations":
      return count(totalFunnel(ws.leads).conversations + ws.interviews.length, min, "real conversations");
    case "commitments": {
      const f = totalFunnel(ws.leads);
      return count(f.commitments + summarizeInterviews(ws.interviews).commitments, min, "commitments (time, reputation or money)");
    }
    case "paid":
      return count(totalFunnel(ws.leads).paid, min, "paying customers");
    case "streak":
      return count(streak(ws.updates, context.today ?? new Date().toISOString().slice(0, 10)).weeks, min, "week streak of updates");
    case "painQuotes":
      return count(summarizeInterviews(ws.interviews).quotes.length + pipelineQuotes(ws.leads).length, min, "verbatim pain quotes");
    case "officeHours":
      return count(ws.officeHours.length, min, "office hours sessions");
    case "metricEntries":
      return count(ws.metric.entries.length, min, "weeks of metric data");
    case "metricLatest": {
      const entries = ws.metric.entries;
      const latest = entries.length > 0 ? entries[entries.length - 1].value : 0;
      return count(latest, min, ws.metric.unit || "users");
    }
    case "growth": {
      const weeks = gate.weeks ?? 4;
      const target = gate.rate ?? 0.05;
      const enough = ws.metric.entries.length > weeks;
      const rate = enough ? averageWeeklyGrowth(ws.metric.entries, weeks) : null;
      const met = rate !== null && rate >= target;
      const detail =
        rate === null
          ? `Need ${weeks + 1} weeks of data (have ${ws.metric.entries.length})`
          : `${(rate * 100).toFixed(1)}%/week over ${weeks} weeks (bar: ${(target * 100).toFixed(0)}%)`;
      return { ...base, met, progress: rate === null ? ws.metric.entries.length / (weeks + 1) : Math.max(0, Math.min(1, rate / target)), detail };
    }
    case "finance": {
      const survival = defaultAlive(ws.finance);
      const met = survival.status !== "unknown";
      return { ...base, met, progress: met ? 1 : 0, detail: met ? `Default ${survival.status}` : "Enter cash, expenses and revenue" };
    }
    case "application": {
      const answered = Object.values(ws.application.answers).filter((a) => a.trim().length > 0).length;
      const need = gate.min ?? context.applicationQuestions;
      return count(answered, need, "application answers drafted");
    }
    case "weekly":
      return count(ws.updates.filter((u) => !u.frozen).length, min, "weekly updates");
    case "resources":
      return count(ws.resources.length, min, "resources in your library");
    default:
      return { ...base, met: false, progress: 0, detail: `Unknown gate type "${gate.kind}"` };
  }
}

/**
 * Evaluate every stage. A stage is complete when all its gates are met.
 * @param {Stage[]} stages
 * @param {Workspace} ws
 * @param {{applicationQuestions: number, today?: string}} context
 * @returns {StageResult[]}
 */
export function evaluateJourney(stages, ws, context) {
  return stages.map((stage) => {
    const gates = stage.gates.map((gate) => evaluateGate(gate, ws, context));
    const progress = gates.length > 0 ? gates.reduce((sum, g) => sum + g.progress, 0) / gates.length : 0;
    return { stage, gates, complete: gates.length > 0 && gates.every((g) => g.met), progress };
  });
}

/**
 * The first stage that is not complete (the founder's current stage), or the
 * last stage when everything is done.
 * @param {StageResult[]} results
 * @returns {StageResult | null}
 */
export function currentStage(results) {
  return results.find((r) => !r.complete) ?? results[results.length - 1] ?? null;
}

/**
 * Structural problems in journey data, for CI. [] when valid.
 * @param {unknown} data
 * @param {Set<string>} resourceSlugs slugs of public resources
 * @returns {string[]}
 */
export function validateJourney(data, resourceSlugs) {
  /** @type {string[]} */
  const errors = [];
  if (!Array.isArray(data)) return ["journey must be an array of stages"];
  const gateIds = new Set();
  for (const [i, raw] of data.entries()) {
    const stage = raw && typeof raw === "object" ? /** @type {Record<string, unknown>} */ (raw) : {};
    const where = `stage ${i} (${String(stage.id)})`;
    for (const key of ["id", "title", "goal", "why"]) {
      if (typeof stage[key] !== "string" || !String(stage[key]).trim()) errors.push(`${where}: missing ${key}`);
    }
    if (!Array.isArray(stage.gates) || stage.gates.length === 0) errors.push(`${where}: needs at least one gate`);
    for (const gate of Array.isArray(stage.gates) ? stage.gates : []) {
      if (!gate || typeof gate.id !== "string" || !/^[a-z0-9-]+$/.test(gate.id)) errors.push(`${where}: gate with bad id`);
      else if (gateIds.has(gate.id)) errors.push(`${where}: duplicate gate id ${gate.id}`);
      else gateIds.add(gate.id);
      if (!gate || !GATE_KINDS.includes(gate.kind)) errors.push(`${where}: gate ${gate?.id} has unknown kind ${gate?.kind}`);
      if (!gate || typeof gate.label !== "string" || !gate.label.trim()) errors.push(`${where}: gate ${gate?.id} needs a label`);
    }
    for (const slug of Array.isArray(stage.reading) ? stage.reading : []) {
      if (!resourceSlugs.has(slug)) errors.push(`${where}: reading "${slug}" is not a public resource`);
    }
  }
  return errors;
}
