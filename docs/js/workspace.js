/**
 * The founder's workspace: everything Ramen stores for one person.
 *
 * It lives in the browser and can be exported or imported as JSON, so every
 * value that comes in through `normalizeWorkspace` is treated as untrusted:
 * unknown fields are dropped, strings are capped and bad records are skipped.
 */

export const WORKSPACE_VERSION = 1;
export const STAGE_IDS = Object.freeze(["founder", "problem", "users", "build", "launch", "grow", "apply"]);
export const RESOURCE_TYPES = Object.freeze([
  "essay",
  "video",
  "course",
  "guide",
  "tool",
  "template",
  "book",
  "community",
  "dataset",
  "program",
]);
export const COSTS = Object.freeze(["free", "freemium", "paid"]);
export const SIGNALS = Object.freeze(["fact", "pain", "compliment", "commitment"]);
export const COMMITMENTS = Object.freeze(["", "time", "reputation", "money"]);

const MAX_ITEMS = 2000;
const SHORT = 200;
const LONG = 8000;

/**
 * @typedef {{id: string, title: string, url: string, note: string, stage: string[], type: string,
 *   cost: string, tags: string[], addedAt: string, submittedAt: string}} PersonalResource
 * @typedef {{id: string, date: string, person: string, role: string, company: string, notes: string,
 *   signals: string[], commitment: string, quotes: string[]}} Interview
 * @typedef {{week: string, value: number}} MetricEntry
 * @typedef {{name: string, unit: string, entries: MetricEntry[]}} Metric
 * @typedef {{cash: number, monthlyExpenses: number, monthlyRevenue: number, monthlyRevenueGrowth: number}} Finance
 * @typedef {{verdict: string, pushbacks: Array<{question: string, critique: string}>, assignment: string, wedge: string}} Diagnosis
 * @typedef {{id: string, date: string, answers: Record<string, string>, diagnosis: Diagnosis | null}} OfficeHoursSession
 * @typedef {{answers: Record<string, string>, videoScript: string}} Application
 * @typedef {{id: string, week: string, commitments: string, done: string, learned: string}} WeeklyEntry
 * @typedef {{name: string, company: string, oneLiner: string}} Founder
 * @typedef {{version: number, founder: Founder, checks: Record<string, boolean>, resources: PersonalResource[],
 *   interviews: Interview[], metric: Metric, finance: Finance, officeHours: OfficeHoursSession[],
 *   application: Application, weekly: WeeklyEntry[]}} Workspace
 */

/**
 * A fresh, empty workspace.
 * @returns {Workspace}
 */
export function emptyWorkspace() {
  return {
    version: WORKSPACE_VERSION,
    founder: { name: "", company: "", oneLiner: "" },
    checks: {},
    resources: [],
    interviews: [],
    metric: { name: "", unit: "", entries: [] },
    finance: { cash: 0, monthlyExpenses: 0, monthlyRevenue: 0, monthlyRevenueGrowth: 0 },
    officeHours: [],
    application: { answers: {}, videoScript: "" },
    weekly: [],
  };
}

/**
 * A random id for new records.
 * @returns {string}
 */
export function newId() {
  return globalThis.crypto.randomUUID();
}

/**
 * Today's date as YYYY-MM-DD in local time.
 * @param {Date} [now]
 * @returns {string}
 */
export function today(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * @param {unknown} value
 * @param {number} limit
 * @returns {string}
 */
export function str(value, limit) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

/**
 * A finite number, or `fallback`.
 * @param {unknown} value
 * @param {number} [fallback]
 * @returns {number}
 */
export function num(value, fallback = 0) {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Only the members of `allowed`, de-duplicated.
 * @param {unknown} value
 * @param {readonly string[]} allowed
 * @returns {string[]}
 */
export function pick(value, allowed) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v) => typeof v === "string" && allowed.includes(v)))];
}

/**
 * Up to `max` non-empty strings.
 * @param {unknown} value
 * @param {number} limit per-string length cap
 * @param {number} max
 * @returns {string[]}
 */
function strings(value, limit, max) {
  if (!Array.isArray(value)) return [];
  return value.map((v) => str(v, limit)).filter(Boolean).slice(0, max);
}

/**
 * @param {unknown} value
 * @returns {Record<string, unknown>}
 */
function obj(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? /** @type {Record<string, unknown>} */ (value) : {};
}

/**
 * @param {unknown} value
 * @returns {Record<string, unknown>[]}
 */
function list(value) {
  return Array.isArray(value) ? value.slice(0, MAX_ITEMS).map(obj) : [];
}

/**
 * A YYYY-MM-DD date string, or "".
 * @param {unknown} value
 * @returns {string}
 */
export function isoDate(value) {
  const text = str(value, 30);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (!match) return "";
  return Number.isNaN(Date.parse(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`)) ? "" : `${match[1]}-${match[2]}-${match[3]}`;
}

/**
 * @param {unknown} value
 * @returns {Record<string, string>}
 */
function answers(value) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [key, text] of Object.entries(obj(value))) {
    if (/^[a-z0-9_-]{1,40}$/.test(key) && typeof text === "string") out[key] = text.slice(0, LONG);
  }
  return out;
}

/**
 * @param {unknown} value
 * @returns {Diagnosis | null}
 */
function diagnosis(value) {
  if (!value || typeof value !== "object") return null;
  const raw = obj(value);
  return {
    verdict: str(raw.verdict, LONG),
    pushbacks: list(raw.pushbacks)
      .map((p) => ({ question: str(p.question, SHORT), critique: str(p.critique, LONG) }))
      .filter((p) => p.critique)
      .slice(0, 12),
    assignment: str(raw.assignment, LONG),
    wedge: str(raw.wedge, LONG),
  };
}

/**
 * Turn anything (usually parsed JSON from storage or an import) into a valid
 * workspace. Never throws.
 * @param {unknown} raw
 * @returns {Workspace}
 */
export function normalizeWorkspace(raw) {
  const data = obj(raw);
  const base = emptyWorkspace();
  const founder = obj(data.founder);
  const metric = obj(data.metric);
  const finance = obj(data.finance);
  const application = obj(data.application);

  /** @type {Record<string, boolean>} */
  const checks = {};
  for (const [key, value] of Object.entries(obj(data.checks))) {
    if (/^[a-z0-9_-]{1,60}$/.test(key) && value === true) checks[key] = true;
  }

  /** @type {Map<string, number>} */
  const weeks = new Map();
  for (const entry of list(metric.entries)) {
    const week = isoDate(entry.week);
    const value = num(entry.value, NaN);
    if (week && Number.isFinite(value) && value >= 0) weeks.set(week, value);
  }

  return {
    ...base,
    founder: { name: str(founder.name, SHORT), company: str(founder.company, SHORT), oneLiner: str(founder.oneLiner, 500) },
    checks,
    resources: list(data.resources)
      .map((r) => ({
        id: str(r.id, 64) || newId(),
        title: str(r.title, SHORT),
        url: str(r.url, 2000),
        note: str(r.note, 2000),
        stage: pick(r.stage, STAGE_IDS),
        type: RESOURCE_TYPES.includes(str(r.type, 20)) ? str(r.type, 20) : "guide",
        cost: COSTS.includes(str(r.cost, 20)) ? str(r.cost, 20) : "free",
        tags: strings(r.tags, 40, 10),
        addedAt: isoDate(r.addedAt) || today(),
        submittedAt: isoDate(r.submittedAt),
      }))
      .filter((r) => r.title && r.url),
    interviews: list(data.interviews)
      .map((i) => ({
        id: str(i.id, 64) || newId(),
        date: isoDate(i.date) || today(),
        person: str(i.person, SHORT),
        role: str(i.role, SHORT),
        company: str(i.company, SHORT),
        notes: str(i.notes, LONG),
        signals: pick(i.signals, SIGNALS),
        commitment: COMMITMENTS.includes(str(i.commitment, 20)) ? str(i.commitment, 20) : "",
        quotes: strings(i.quotes, 1000, 20),
      }))
      .filter((i) => i.person || i.notes),
    metric: {
      name: str(metric.name, 80),
      unit: str(metric.unit, 40),
      entries: [...weeks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, value]) => ({ week, value })),
    },
    finance: {
      cash: Math.max(0, num(finance.cash)),
      monthlyExpenses: Math.max(0, num(finance.monthlyExpenses)),
      monthlyRevenue: Math.max(0, num(finance.monthlyRevenue)),
      monthlyRevenueGrowth: Math.max(-100, Math.min(1000, num(finance.monthlyRevenueGrowth))),
    },
    officeHours: list(data.officeHours)
      .map((s) => ({
        id: str(s.id, 64) || newId(),
        date: isoDate(s.date) || today(),
        answers: answers(s.answers),
        diagnosis: diagnosis(s.diagnosis),
      }))
      .filter((s) => Object.keys(s.answers).length > 0),
    application: { answers: answers(application.answers), videoScript: str(application.videoScript, LONG) },
    weekly: list(data.weekly)
      .map((w) => ({
        id: str(w.id, 64) || newId(),
        week: isoDate(w.week) || today(),
        commitments: str(w.commitments, LONG),
        done: str(w.done, LONG),
        learned: str(w.learned, LONG),
      }))
      .filter((w) => w.commitments || w.done || w.learned),
  };
}
