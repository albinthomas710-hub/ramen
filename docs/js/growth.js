/**
 * Growth and survival math: week-over-week growth, projections, the YC
 * growth bar and Paul Graham's "default alive or default dead" test.
 *
 * Pure functions only, so every number on the Growth page is unit-tested.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_SIMULATION_MONTHS = 120;

/**
 * @typedef {import("./workspace.js").MetricEntry} MetricEntry
 * @typedef {import("./workspace.js").Finance} Finance
 * @typedef {{week: string, value: number, rate: number | null}} WeeklyPoint
 * @typedef {{status: "alive" | "dead" | "unknown", runwayMonths: number | null,
 *   monthsToProfitable: number | null, lowestCash: number}} Survival
 */

/**
 * Days between two YYYY-MM-DD dates.
 * @param {string} from
 * @param {string} to
 * @returns {number}
 */
export function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/**
 * Entries sorted by week with a weekly growth rate for each (null for the
 * first entry and whenever the previous value was zero). Gaps longer than a
 * week are normalised to a per-week rate.
 * @param {MetricEntry[]} entries
 * @returns {WeeklyPoint[]}
 */
export function weeklyRates(entries) {
  const sorted = [...entries].sort((a, b) => a.week.localeCompare(b.week));
  return sorted.map((entry, i) => {
    if (i === 0) return { ...entry, rate: null };
    const prev = sorted[i - 1];
    const days = daysBetween(prev.week, entry.week);
    if (prev.value <= 0 || days <= 0) return { ...entry, rate: null };
    return { ...entry, rate: Math.pow(entry.value / prev.value, 7 / days) - 1 };
  });
}

/**
 * Compound average weekly growth over the last `weeks` weeks of data, or null
 * when there is not enough data or the starting value is zero.
 * @param {MetricEntry[]} entries
 * @param {number} weeks
 * @returns {number | null}
 */
export function averageWeeklyGrowth(entries, weeks) {
  if (entries.length < 2 || weeks < 1) return null;
  const sorted = [...entries].sort((a, b) => a.week.localeCompare(b.week));
  const last = sorted[sorted.length - 1];
  const first = sorted[Math.max(0, sorted.length - 1 - weeks)];
  const days = daysBetween(first.week, last.week);
  if (first.value <= 0 || days <= 0) return null;
  return Math.pow(last.value / first.value, 7 / days) - 1;
}

/**
 * Growth rate compared with the bar PG describes in "Startup = Growth":
 * 5-7% a week is good during YC, 10% is exceptional, 1% means you have not
 * figured it out yet.
 * @param {number | null} rate weekly rate, e.g. 0.06 for 6%
 * @returns {{grade: string, label: string}}
 */
export function gradeGrowth(rate) {
  if (rate === null || !Number.isFinite(rate)) return { grade: "none", label: "Not enough data yet: log at least two weeks." };
  if (rate >= 0.1) return { grade: "exceptional", label: "Exceptional: 10%+ a week." };
  if (rate >= 0.05) return { grade: "good", label: "On the YC bar: 5-7% a week is good." };
  if (rate >= 0.01) return { grade: "slow", label: "Below the bar: find what makes users tell friends." };
  return { grade: "flat", label: "Flat or shrinking: talk to users before building more." };
}

/**
 * Value after `weeks` weeks of compounding at `weeklyRate`.
 * @param {number} value
 * @param {number} weeklyRate
 * @param {number} weeks
 * @returns {number}
 */
export function project(value, weeklyRate, weeks) {
  return value * Math.pow(1 + weeklyRate, weeks);
}

/**
 * The monthly rate equivalent to a weekly rate (52 weeks / 12 months).
 * @param {number} weeklyRate
 * @returns {number}
 */
export function monthlyFromWeekly(weeklyRate) {
  return Math.pow(1 + weeklyRate, 52 / 12) - 1;
}

/**
 * Default alive or default dead? Assuming expenses stay flat and revenue keeps
 * growing at its current monthly rate, does the company reach profitability
 * on the money it has left?
 * @param {Finance} finance
 * @returns {Survival}
 */
export function defaultAlive(finance) {
  const { cash, monthlyExpenses, monthlyRevenue, monthlyRevenueGrowth } = finance;
  if (monthlyExpenses <= 0 && monthlyRevenue <= 0 && cash <= 0) {
    return { status: "unknown", runwayMonths: null, monthsToProfitable: null, lowestCash: cash };
  }
  const netBurn = monthlyExpenses - monthlyRevenue;
  const runwayMonths = netBurn > 0 ? cash / netBurn : null;
  if (monthlyRevenue >= monthlyExpenses) {
    return { status: "alive", runwayMonths, monthsToProfitable: 0, lowestCash: cash };
  }
  const growth = monthlyRevenueGrowth / 100;
  let balance = cash;
  let revenue = monthlyRevenue;
  let lowestCash = cash;
  for (let month = 1; month <= MAX_SIMULATION_MONTHS; month += 1) {
    balance += revenue - monthlyExpenses;
    lowestCash = Math.min(lowestCash, balance);
    if (balance < 0) return { status: "dead", runwayMonths, monthsToProfitable: null, lowestCash };
    revenue *= 1 + growth;
    if (revenue >= monthlyExpenses) return { status: "alive", runwayMonths, monthsToProfitable: month, lowestCash };
  }
  return { status: "dead", runwayMonths, monthsToProfitable: null, lowestCash };
}

/**
 * Format a rate like 0.0634 as "6.3%".
 * @param {number | null} rate
 * @returns {string}
 */
export function pct(rate) {
  if (rate === null || !Number.isFinite(rate)) return "n/a";
  return `${(rate * 100).toFixed(1)}%`;
}

/**
 * A monthly investor update in the format YC recommends: metric first, then
 * highlights, lowlights and asks.
 * @param {{company: string, month: string, metricName: string, entries: MetricEntry[], finance: Finance,
 *   highlights: string, lowlights: string, asks: string}} input
 * @returns {string}
 */
export function investorUpdate(input) {
  const sorted = [...input.entries].sort((a, b) => a.week.localeCompare(b.week));
  const latest = sorted[sorted.length - 1];
  const growth4 = averageWeeklyGrowth(sorted, 4);
  const survival = defaultAlive(input.finance);
  const name = input.company || "Our company";
  const metric = input.metricName || "Key metric";
  const lines = [
    `# ${name} update: ${input.month}`,
    "",
    "## Numbers",
    `- ${metric}: ${latest ? latest.value.toLocaleString("en-US") : "not tracked yet"}`,
    `- Average weekly growth (last 4 weeks): ${pct(growth4)}`,
    `- Cash: $${Math.round(input.finance.cash).toLocaleString("en-US")}`,
    `- Monthly burn: $${Math.round(Math.max(0, input.finance.monthlyExpenses - input.finance.monthlyRevenue)).toLocaleString("en-US")}`,
    `- Runway: ${survival.runwayMonths === null ? "not burning cash" : `${survival.runwayMonths.toFixed(1)} months`}`,
    `- Default ${survival.status === "unknown" ? "alive/dead: not calculated yet" : survival.status}`,
    "",
    "## Highlights",
    ...bullets(input.highlights),
    "",
    "## Lowlights",
    ...bullets(input.lowlights),
    "",
    "## Asks",
    ...bullets(input.asks),
    "",
  ];
  return lines.join("\n");
}

/**
 * One markdown bullet per non-empty line.
 * @param {string} text
 * @returns {string[]}
 */
function bullets(text) {
  const items = String(text ?? "")
    .split("\n")
    .map((line) => line.replace(/^[-*\s]+/, "").trim())
    .filter(Boolean);
  return items.length > 0 ? items.map((item) => `- ${item}`) : ["- (none)"];
}
