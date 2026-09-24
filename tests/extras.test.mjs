import assert from "node:assert/strict";
import { test } from "node:test";
import { DIMENSIONS, readScore, scorecardToMarkdown, weightedScore } from "../docs/js/idea.js";
import { evaluateJourney } from "../docs/js/journey.js";
import { founderLog } from "../docs/js/report.js";
import { parseRoute } from "../docs/js/router.js";
import { createLead, moveLead } from "../docs/js/pipeline.js";
import { emptyUpdate, emptyWorkspace } from "../docs/js/workspace.js";

test("parseRoute handles known, unknown and parameterised routes", () => {
  assert.deepEqual(parseRoute(""), { name: "home", param: "" });
  assert.deepEqual(parseRoute("#/"), { name: "home", param: "" });
  assert.deepEqual(parseRoute("#/library"), { name: "library", param: "" });
  assert.deepEqual(parseRoute("#/log/albin/build-log"), { name: "log", param: "albin/build-log" });
  assert.deepEqual(parseRoute("#/log/../etc"), { name: "log", param: "" });
  assert.deepEqual(parseRoute("#/outreach/abc-123"), { name: "outreach", param: "abc-123" });
  assert.deepEqual(parseRoute("#/stage/users"), { name: "stage", param: "users" });
  assert.deepEqual(parseRoute("#/stage/<script>"), { name: "stage", param: "" });
  assert.deepEqual(parseRoute("#/nope"), { name: "home", param: "" });
  assert.deepEqual(parseRoute("#/growth?x=1"), { name: "growth", param: "" });
});

test("weightedScore uses Hairfire's weights and clamps", () => {
  /** @type {Record<string, number>} */
  const all10 = Object.fromEntries(DIMENSIONS.map((d) => [d.id, 10]));
  assert.equal(weightedScore(all10), 10);
  assert.equal(weightedScore({}), 0);
  assert.equal(weightedScore({ pain_intensity: 99 }), Math.round(((10 * 3) / 18) * 10) / 10);
  assert.match(readScore(8), /talk/);
  assert.match(readScore(5), /noise/);
});

test("scorecardToMarkdown lists dimensions and tarpit warnings", () => {
  const md = scorecardToMarkdown("Denial alerts for dentists", { pain_intensity: 9 }, ["friends-social"]);
  assert.match(md, /# Idea scorecard: Denial alerts for dentists/);
  assert.match(md, /Pain intensity \(weight 3\): 9\/10/);
  assert.match(md, /## Tarpit warnings/);
});

test("founderLog summarises pipeline evidence and weekly updates", () => {
  const ws = emptyWorkspace();
  ws.founder = { ...ws.founder, name: "Albin", company: "Acme", oneLiner: "Denial alerts for dental clinics." };
  let lead = createLead({ name: "Dr. A" }, "2026-09-01");
  lead = moveLead(lead, "paid", "2026-09-10", { amount: 50 });
  lead.conversations.push({ id: "c", date: "2026-09-05", person: "Dr. A", role: "", company: "", notes: "", signals: ["pain"], commitment: "money", quotes: ["We lose 6 hours a week"] });
  ws.leads.push(lead);
  ws.updates.push({ ...emptyUpdate("2026-09-21"), did: "Talked to 10 clinics", reachOuts: 12 });
  const stages = [{ id: "users", title: "Talk to users", goal: "", why: "", reading: [], tools: [], deaths: [], gates: [{ id: "i", label: "1 conversation", kind: "conversations", min: 1 }] }];
  const md = founderLog(ws, evaluateJourney(stages, ws, { applicationQuestions: 1 }), new Date("2026-09-24T00:00:00Z"));
  assert.match(md, /# Founder log: Acme/);
  assert.match(md, /- \[x\] Talk to users: 1\/1 gates/);
  assert.match(md, /paying customers: 1 · revenue: \$50/);
  assert.match(md, /> We lose 6 hours a week/);
  assert.match(md, /- Did: Talked to 10 clinics/);
});
