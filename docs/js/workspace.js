/**
 * The founder's workspace: everything Ramen stores for one person.
 *
 * It lives in the browser and can be exported or imported as JSON, so every
 * value that comes in through `normalizeWorkspace` is treated as untrusted:
 * unknown fields are dropped, strings are capped and bad records are skipped.
 */

export const WORKSPACE_VERSION = 2;
/** Pipeline stages, in order. "lost" is off to the side. */
export const LEAD_STAGES = Object.freeze(["found", "contacted", "replied", "talked", "committed", "paid", "lost"]);
export const CHANNELS = Object.freeze(["reply", "dm", "email", "linkedin", "x", "whatsapp", "call", "in-person", "other"]);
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
 * @typedef {{stage: string, date: string}} LeadEvent
 * @typedef {{id: string, name: string, handle: string, channel: string, sourceUrl: string, quote: string, notes: string,
 *   stage: string, nextActionAt: string, amount: number, createdAt: string, history: LeadEvent[],
 *   conversations: Interview[]}} Lead
 * @typedef {{id: string, week: string, frozen: boolean, metricValue: number, reachOuts: number, conversations: number,
 *   commitments: number, revenue: number, did: string, learned: string, obstacle: string, goals: string[],
 *   morale: number, publishedAt: string}} WeeklyUpdate
 * @typedef {{role: "partner" | "founder", text: string}} Turn
 * @typedef {{id: string, date: string, turns: Turn[], verdict: string, feedback: string}} MockInterview
 * @typedef {{name: string, company: string, oneLiner: string, age: number, country: string, logRepo: string}} Founder
 * @typedef {{version: number, founder: Founder, checks: Record<string, boolean>, resources: PersonalResource[],
 *   interviews: Interview[], leads: Lead[], updates: WeeklyUpdate[], mockInterviews: MockInterview[], metric: Metric,
 *   finance: Finance, officeHours: OfficeHoursSession[], application: Application}} Workspace
 */

/** "owner/repo" on GitHub. */
export const REPO_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

/**
 * A fresh, empty workspace.
 * @returns {Workspace}
 */
export function emptyWorkspace() {
  return {
    version: WORKSPACE_VERSION,
    founder: { name: "", company: "", oneLiner: "", age: 0, country: "", logRepo: "" },
    checks: {},
    resources: [],
    interviews: [],
    leads: [],
    updates: [],
    mockInterviews: [],
    metric: { name: "", unit: "", entries: [] },
    finance: { cash: 0, monthlyExpenses: 0, monthlyRevenue: 0, monthlyRevenueGrowth: 0 },
    officeHours: [],
    application: { answers: {}, videoScript: "" },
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
    founder: {
      name: str(founder.name, SHORT),
      company: str(founder.company, SHORT),
      oneLiner: str(founder.oneLiner, 500),
      age: Math.max(0, Math.min(120, Math.round(num(founder.age)))),
      country: /^[A-Z]{2}$/.test(str(founder.country, 2)) ? str(founder.country, 2) : "",
      logRepo: REPO_PATTERN.test(str(founder.logRepo, 140)) ? str(founder.logRepo, 140) : "",
    },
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
      .map(interview)
      .filter((i) => i.person || i.notes),
    leads: list(data.leads)
      .map(lead)
      .filter((l) => l.name || l.handle || l.sourceUrl),
    updates: normalizeUpdates(data),
    mockInterviews: list(data.mockInterviews)
      .map((m) => ({
        id: str(m.id, 64) || newId(),
        date: isoDate(m.date) || today(),
        turns: list(m.turns)
          .map((t) => ({ role: /** @type {"founder" | "partner"} */ (t.role === "founder" ? "founder" : "partner"), text: str(t.text, LONG) }))
          .filter((t) => t.text)
          .slice(0, 80),
        verdict: str(m.verdict, 20),
        feedback: str(m.feedback, LONG),
      }))
      .filter((m) => m.turns.length > 0)
      .slice(0, 50),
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
  };
}

/**
 * @param {Record<string, unknown>} i
 * @returns {Interview}
 */
function interview(i) {
  return {
    id: str(i.id, 64) || newId(),
    date: isoDate(i.date) || today(),
    person: str(i.person, SHORT),
    role: str(i.role, SHORT),
    company: str(i.company, SHORT),
    notes: str(i.notes, LONG),
    signals: pick(i.signals, SIGNALS),
    commitment: COMMITMENTS.includes(str(i.commitment, 20)) ? str(i.commitment, 20) : "",
    quotes: strings(i.quotes, 1000, 20),
  };
}

/**
 * @param {Record<string, unknown>} l
 * @returns {Lead}
 */
function lead(l) {
  const stage = LEAD_STAGES.includes(str(l.stage, 20)) ? str(l.stage, 20) : "found";
  return {
    id: str(l.id, 64) || newId(),
    name: str(l.name, SHORT),
    handle: str(l.handle, SHORT),
    channel: CHANNELS.includes(str(l.channel, 20)) ? str(l.channel, 20) : "other",
    sourceUrl: str(l.sourceUrl, 2000),
    quote: str(l.quote, 2000),
    notes: str(l.notes, LONG),
    stage,
    nextActionAt: isoDate(l.nextActionAt),
    amount: Math.max(0, num(l.amount)),
    createdAt: isoDate(l.createdAt) || today(),
    history: list(l.history)
      .map((h) => ({ stage: str(h.stage, 20), date: isoDate(h.date) }))
      .filter((h) => LEAD_STAGES.includes(h.stage) && h.date)
      .slice(0, 100),
    conversations: list(l.conversations).map(interview).slice(0, 50),
  };
}

/**
 * Weekly updates. v1 exports stored a simpler "weekly" list; those entries
 * are read as updates so a v1 backup imports without losing check-ins.
 * @param {Record<string, unknown>} data
 * @returns {WeeklyUpdate[]}
 */
function normalizeUpdates(data) {
  /** @type {Map<string, WeeklyUpdate>} */
  const byWeek = new Map();
  for (const w of list(data.weekly)) {
    const week = isoDate(w.week);
    if (!week) continue;
    byWeek.set(week, {
      ...emptyUpdate(week),
      did: str(w.done, LONG),
      learned: str(w.learned, LONG),
      goals: str(w.commitments, LONG).split("\n").map((g) => g.trim()).filter(Boolean).slice(0, 5),
    });
  }
  for (const u of list(data.updates)) {
    const week = isoDate(u.week);
    if (!week) continue;
    byWeek.set(week, {
      id: str(u.id, 64) || newId(),
      week,
      frozen: u.frozen === true,
      metricValue: Math.max(0, num(u.metricValue)),
      reachOuts: Math.max(0, Math.round(num(u.reachOuts))),
      conversations: Math.max(0, Math.round(num(u.conversations))),
      commitments: Math.max(0, Math.round(num(u.commitments))),
      revenue: Math.max(0, num(u.revenue)),
      did: str(u.did, LONG),
      learned: str(u.learned, LONG),
      obstacle: str(u.obstacle, LONG),
      goals: strings(u.goals, 300, 5),
      morale: Math.max(1, Math.min(10, Math.round(num(u.morale, 5)))),
      publishedAt: isoDate(u.publishedAt),
    });
  }
  return [...byWeek.values()].sort((a, b) => b.week.localeCompare(a.week)).slice(0, 520);
}

/**
 * A blank weekly update for a week (Monday, YYYY-MM-DD).
 * @param {string} week
 * @returns {WeeklyUpdate}
 */
export function emptyUpdate(week) {
  return {
    id: newId(),
    week,
    frozen: false,
    metricValue: 0,
    reachOuts: 0,
    conversations: 0,
    commitments: 0,
    revenue: 0,
    did: "",
    learned: "",
    obstacle: "",
    goals: [],
    morale: 5,
    publishedAt: "",
  };
}
