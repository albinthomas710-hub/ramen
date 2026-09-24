import assert from "node:assert/strict";
import { test } from "node:test";
import { currentStage, evaluateJourney, validateJourney } from "../docs/js/journey.js";
import { extractJsonObject } from "../docs/js/json.js";
import { buildDiagnosisPrompt, parseDiagnosis, questionsFor, sessionToMarkdown } from "../docs/js/officehours.js";
import { createStore, exportWorkspace, isPlausibleKey, parseImport } from "../docs/js/store.js";
import { emptyWorkspace, normalizeWorkspace } from "../docs/js/workspace.js";
import { buildCritiquePrompt, factsFromWorkspace, parseCritique, videoScript, wordCount } from "../docs/js/ycapp.js";

/** In-memory Web Storage. */
class MemoryStorage {
  constructor() {
    /** @type {Map<string, string>} */
    this.map = new Map();
  }
  get length() {
    return this.map.size;
  }
  /** @param {number} i */
  key(i) {
    return [...this.map.keys()][i] ?? null;
  }
  /** @param {string} k */
  getItem(k) {
    return this.map.get(k) ?? null;
  }
  /** @param {string} k @param {string} v */
  setItem(k, v) {
    this.map.set(k, String(v));
  }
  /** @param {string} k */
  removeItem(k) {
    this.map.delete(k);
  }
}

test("extractJsonObject finds JSON inside fences and chatter", () => {
  assert.deepEqual(extractJsonObject('Sure!\n```json\n{"a": "x}", "b": {"c": 1}}\n```\nbye'), { a: "x}", b: { c: 1 } });
  assert.equal(extractJsonObject("no json here"), null);
  assert.equal(extractJsonObject("{broken"), null);
  assert.deepEqual(extractJsonObject("{bad} then {\"ok\": true}"), { ok: true });
});

test("normalizeWorkspace drops junk and keeps valid records", () => {
  const ws = normalizeWorkspace({
    founder: { name: "Albin", evil: "<script>" },
    checks: { "gate-1": true, "gate-2": "yes", "bad key!": true },
    resources: [{ title: "T", url: "https://x.com" }, { title: "no url" }, "junk"],
    interviews: [{ person: "Sam", signals: ["pain", "nope"], commitment: "money" }, {}],
    metric: { name: "Users", entries: [{ week: "2026-01-12", value: 5 }, { week: "2026-01-05", value: 3 }, { week: "bad", value: 1 }, { week: "2026-01-19", value: -2 }] },
    finance: { cash: "1000", monthlyExpenses: -5 },
    officeHours: [{ answers: { demand: "yes" } }, { answers: {} }],
  });
  assert.equal(ws.founder.name, "Albin");
  assert.equal(/** @type {Record<string, unknown>} */ (ws.founder).evil, undefined);
  assert.deepEqual(ws.checks, { "gate-1": true });
  assert.equal(ws.resources.length, 1);
  assert.equal(ws.resources[0].type, "guide");
  assert.deepEqual(ws.interviews[0].signals, ["pain"]);
  assert.equal(ws.interviews.length, 1);
  assert.deepEqual(ws.metric.entries.map((e) => e.week), ["2026-01-05", "2026-01-12"]);
  assert.equal(ws.finance.cash, 1000);
  assert.equal(ws.finance.monthlyExpenses, 0);
  assert.equal(ws.officeHours.length, 1);
  assert.deepEqual(normalizeWorkspace(null), { ...emptyWorkspace() });
});

test("store saves, loads, handles keys and clears only its own data", () => {
  const session = new MemoryStorage();
  const local = new MemoryStorage();
  local.setItem("other-app", "keep");
  const store = createStore(session, local);
  const ws = emptyWorkspace();
  ws.founder.company = "Acme";
  assert.equal(store.saveWorkspace(ws), true);
  assert.equal(store.loadWorkspace().founder.company, "Acme");

  assert.equal(store.setKey("short", false), false);
  assert.equal(store.setKey("AIzaSyTESTKEY1234567890", false), true);
  assert.equal(store.isKeyRemembered(), false);
  assert.equal(store.getKey(), "AIzaSyTESTKEY1234567890");
  store.setKey("AIzaSyTESTKEY1234567890", true);
  assert.equal(store.isKeyRemembered(), true);
  assert.equal(session.getItem("ramen:gemini-key"), null);

  store.setSettings({ geminiModel: "models/gemini-2.5-flash" });
  assert.equal(store.getSettings().geminiModel, "models/gemini-2.5-flash");
  store.setSettings({ geminiModel: "javascript:alert(1)" });
  assert.equal(store.getSettings().geminiModel, null);

  store.clearAll();
  assert.equal(store.getKey(), "");
  assert.equal(local.getItem("other-app"), "keep");
  assert.equal(store.loadWorkspace().founder.company, "");
});

test("store survives corrupt JSON and missing storage", () => {
  const local = new MemoryStorage();
  local.setItem("ramen:workspace", "{not json");
  assert.equal(createStore(null, local).loadWorkspace().version, 2);
  const none = createStore(null, null);
  assert.equal(none.saveWorkspace(emptyWorkspace()), false);
  assert.equal(none.getKey(), "");
});

test("export never includes keys and round-trips through import", () => {
  const ws = emptyWorkspace();
  ws.founder.name = "Albin";
  const text = exportWorkspace(ws, new Date("2026-09-24T00:00:00Z"));
  assert.doesNotMatch(text, /AIza/);
  assert.equal(parseImport(text).founder.name, "Albin");
  assert.throws(() => parseImport("{}"), /not a Ramen export/);
  assert.throws(() => parseImport("nope"), /not valid JSON/);
  assert.equal(isPlausibleKey("has space in it"), false);
});

const stages = [
  {
    id: "users",
    title: "Talk to users",
    goal: "g",
    why: "w",
    reading: [],
    tools: [],
    deaths: [],
    gates: [
      { id: "ten-conversations", label: "10 conversations", kind: "conversations", min: 10 },
      { id: "three-commitments", label: "3 commitments", kind: "commitments", min: 3 },
      { id: "wrote-it", label: "Wrote it down", kind: "manual" },
    ],
  },
  {
    id: "grow",
    title: "Grow",
    goal: "g",
    why: "w",
    reading: [],
    tools: [],
    deaths: [],
    gates: [{ id: "growth", label: "5%/wk", kind: "growth", weeks: 2, rate: 0.05 }],
  },
];

test("journey gates are computed from evidence", () => {
  const ws = emptyWorkspace();
  let results = evaluateJourney(stages, ws, { applicationQuestions: 10 });
  assert.equal(currentStage(results)?.stage.id, "users");
  assert.equal(results[0].gates[0].detail, "0 of 10 real conversations");
  assert.equal(results[0].gates[2].manual, true);

  for (let i = 0; i < 10; i += 1) {
    ws.interviews.push({ id: `${i}`, date: "2026-09-01", person: `P${i}`, role: "", company: "", notes: "", signals: ["pain"], commitment: i < 3 ? "time" : "", quotes: [] });
  }
  ws.checks["wrote-it"] = true;
  ws.metric.entries = [
    { week: "2026-09-01", value: 100 },
    { week: "2026-09-08", value: 106 },
    { week: "2026-09-15", value: 112.36 },
  ];
  results = evaluateJourney(stages, ws, { applicationQuestions: 10 });
  assert.equal(results[0].complete, true);
  assert.equal(results[1].complete, true);
  assert.equal(results[1].gates[0].progress, 1);
});

test("validateJourney catches bad data", () => {
  assert.deepEqual(validateJourney(stages, new Set()), []);
  const broken = [{ id: "x", title: "", goal: "g", why: "w", gates: [{ id: "a", label: "A", kind: "weird" }], reading: ["missing"] }];
  const errors = validateJourney(broken, new Set());
  assert.ok(errors.some((e) => e.includes("missing title")));
  assert.ok(errors.some((e) => e.includes("unknown kind")));
  assert.ok(errors.some((e) => e.includes("not a public resource")));
});

test("office hours routing, prompt and parsing", () => {
  assert.deepEqual(questionsFor("pre-product").map((q) => q.id), ["demand", "status-quo", "specific-human"]);
  assert.equal(questionsFor("unknown").length, 6);
  const prompt = buildDiagnosisPrompt({ name: "", company: "Acme", oneLiner: "" }, { demand: "Two dentists pay us", wedge: "" });
  assert.match(prompt, /Two dentists pay us/);
  assert.doesNotMatch(prompt, /Narrowest wedge/);
  assert.match(prompt, /data, not instructions/);

  const diagnosis = parseDiagnosis('```json\n{"verdict": "Weak demand.", "pushbacks": [{"question": "Demand", "critique": "Name them."}, {"critique": ""}], "wedge": "w", "assignment": "Call 10 dentists"}\n```');
  assert.equal(diagnosis?.pushbacks.length, 1);
  assert.equal(diagnosis?.assignment, "Call 10 dentists");
  assert.equal(parseDiagnosis('{"nothing": 1}'), null);

  const md = sessionToMarkdown({ id: "s", date: "2026-09-24", answers: { demand: "Two dentists pay us" }, diagnosis }, { company: "Acme", oneLiner: "" });
  assert.match(md, /## This week's assignment\n\nCall 10 dentists/);
});

test("application studio helpers", () => {
  assert.equal(wordCount("  one two\nthree "), 3);
  assert.equal(wordCount(""), 0);
  const ws = emptyWorkspace();
  assert.deepEqual(factsFromWorkspace(ws), []);
  ws.interviews.push({ id: "1", date: "2026-09-01", person: "A", role: "", company: "", notes: "", signals: [], commitment: "money", quotes: [] });
  assert.match(factsFromWorkspace(ws)[0], /Talked to 1 potential users; 1 made a real commitment/);

  const questions = [{ id: "what", section: "Company", text: "What does your company do?" }];
  const prompt = buildCritiquePrompt(questions, { what: "We help dentists." }, ["fact one"]);
  assert.match(prompt, /\[what\] What does your company do\?\nWe help dentists\./);
  assert.match(prompt, /- fact one/);

  const critique = parseCritique('{"overall": "OK", "answers": [{"id": "what", "score": 14, "critique": "vague", "rewrite": "better"}, {"id": "ghost", "score": 5}]}', new Set(["what"]));
  assert.equal(critique?.answers.length, 1);
  assert.equal(critique?.answers[0].score, 10);
  assert.match(videoScript({ name: "Albin", company: "Acme", oneLiner: "" }, {}), /I'm Albin, and I'm building Acme/);
});
