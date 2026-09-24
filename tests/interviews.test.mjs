import assert from "node:assert/strict";
import { test } from "node:test";
import { interviewsToMarkdown, lintQuestion, momTestScript, summarizeInterviews } from "../docs/js/interviews.js";

/**
 * @param {Partial<import("../docs/js/workspace.js").Interview>} fields
 * @returns {import("../docs/js/workspace.js").Interview}
 */
function interview(fields) {
  return { id: "x", date: "2026-09-01", person: "Sam", role: "", company: "", notes: "n", signals: [], commitment: "", quotes: [], ...fields };
}

test("summarizeInterviews counts commitments, pain and compliment-only talks", () => {
  const summary = summarizeInterviews([
    interview({ signals: ["pain"], commitment: "money", quotes: ["We lose 5 hours a week"] }),
    interview({ signals: ["compliment"] }),
    interview({ signals: ["fact", "pain"], commitment: "time" }),
  ]);
  assert.equal(summary.count, 3);
  assert.equal(summary.commitments, 2);
  assert.equal(summary.byCommitment.money, 1);
  assert.equal(summary.painCount, 2);
  assert.equal(summary.complimentOnly, 1);
  assert.equal(summary.quotes[0].text, "We lose 5 hours a week");
});

test("lintQuestion flags hypotheticals, opinions, pitches and pricing", () => {
  const rules = (/** @type {string} */ q) => lintQuestion(q).map((i) => i.rule);
  assert.ok(rules("Would you use an app that does X?").includes("hypothetical"));
  assert.ok(rules("Do you think this is a good idea?").includes("opinion"));
  assert.ok(rules("We're building a CRM, thoughts?").includes("pitch"));
  assert.ok(rules("How much would you pay for it?").includes("price"));
  assert.deepEqual(lintQuestion("Walk me through the last time that happened."), []);
  assert.deepEqual(lintQuestion("   "), []);
});

test("momTestScript uses the founder's context and passes its own linter", () => {
  const script = momTestScript({ customer: "dentists", problem: "insurance claims" });
  assert.ok(script.length >= 6);
  assert.ok(script[0].includes("insurance claims"));
  for (const question of script) assert.deepEqual(lintQuestion(question), [], question);
});

test("interviewsToMarkdown renders newest first with quotes", () => {
  const md = interviewsToMarkdown([
    interview({ date: "2026-01-01", person: "Old" }),
    interview({ date: "2026-02-01", person: "New", quotes: ["ouch"] }),
  ]);
  assert.ok(md.indexOf("New") < md.indexOf("Old"));
  assert.match(md, /> ouch/);
});
