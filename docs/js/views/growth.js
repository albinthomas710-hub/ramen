/**
 * Growth and Default Alive (#/growth): weekly metric log, growth vs the YC
 * bar, a projection, the default alive/dead calculator and an investor
 * update draft.
 */

import { averageWeeklyGrowth, defaultAlive, gradeGrowth, investorUpdate, monthlyFromWeekly, pct, project, weeklyRates } from "../growth.js";
import { button, download, el, field, input, replace, setStatus, statusLine, textarea } from "../render.js";
import { num, today } from "../workspace.js";
import { copyButton, empty, pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 */

/**
 * Monday of the week containing `date` (YYYY-MM-DD, local).
 * @param {string} date
 * @returns {string}
 */
function weekStart(date) {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return today();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return today(d);
}

/**
 * @param {number} value
 * @returns {string}
 */
function fmt(value) {
  return value.toLocaleString("en-US", { maximumFractionDigits: value < 100 ? 1 : 0 });
}

/**
 * @param {number} value
 * @returns {string}
 */
function money(value) {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

/**
 * The metric section: name, entries, table and growth readout.
 * @param {App} app
 * @returns {HTMLElement}
 */
function metricSection(app) {
  const metric = app.ws.metric;
  const name = input({ type: "text", maxlength: 80, value: metric.name, placeholder: "e.g. Weekly active users, revenue, paying teams" });
  const unit = input({ type: "text", maxlength: 40, value: metric.unit, placeholder: "e.g. users, $, teams" });
  const saveName = () => {
    metric.name = name.value.trim();
    metric.unit = unit.value.trim();
    app.persist();
  };
  name.addEventListener("change", saveName);
  unit.addEventListener("change", saveName);

  const week = input({ type: "date", value: today() });
  const value = input({ type: "number", min: 0, step: "any", inputmode: "decimal", placeholder: "Value this week" });
  const status = statusLine();
  const add = button("Log week", () => {
    const v = num(value.value, NaN);
    if (!Number.isFinite(v) || v < 0) return setStatus(status, "Enter a number of zero or more.", true);
    const start = weekStart(week.value);
    metric.entries = metric.entries.filter((e) => e.week !== start).concat({ week: start, value: v });
    metric.entries.sort((a, b) => a.week.localeCompare(b.week));
    app.commit();
  }, { class: "primary" });

  const rates = weeklyRates(metric.entries);
  const avg = averageWeeklyGrowth(metric.entries, 4);
  const grade = gradeGrowth(avg);
  const latest = metric.entries[metric.entries.length - 1];

  const table =
    rates.length === 0
      ? empty("No weeks logged yet. Pick the one number that best shows users getting value, and log it every Monday.")
      : el(
          "table",
          { class: "data" },
          el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Week of"), el("th", { scope: "col" }, metric.name || "Value"), el("th", { scope: "col" }, "Growth"), el("th", { scope: "col" }, el("span", { class: "sr" }, "Actions")))),
          el(
            "tbody",
            {},
            [...rates].reverse().map((r) =>
              el(
                "tr",
                {},
                el("td", {}, r.week),
                el("td", {}, fmt(r.value)),
                el("td", { class: r.rate === null ? "" : r.rate >= 0.05 ? "up" : r.rate < 0 ? "down" : "" }, pct(r.rate)),
                el(
                  "td",
                  {},
                  button("Remove", () => {
                    metric.entries = metric.entries.filter((e) => e.week !== r.week);
                    app.commit();
                  }, { class: "ghost small", "aria-label": `Remove week of ${r.week}` }),
                ),
              ),
            ),
          ),
        );

  const readout =
    avg === null || !latest
      ? null
      : el(
          "div",
          { class: `callout grade-${grade.grade}` },
          el("p", {}, el("strong", {}, `${pct(avg)} a week`), ` over the last ${Math.min(4, metric.entries.length - 1)} weeks (${pct(monthlyFromWeekly(avg))} a month). ${grade.label}`),
          el("p", {}, `At this rate: ${fmt(project(latest.value, avg, 12))} in 12 weeks, ${fmt(project(latest.value, avg, 52))} in a year. At 7% a week it would be ${fmt(project(latest.value, 0.07, 52))}.`),
        );

  return section(
    "Your one metric",
    el("div", { class: "form-grid" }, field("Metric", name), field("Unit", unit)),
    el("div", { class: "form-grid" }, field("Any day in the week", week), field("Value", value), el("div", { class: "field end" }, add)),
    status,
    readout,
    table,
  );
}

/**
 * The default alive/dead calculator. `onChange` runs after every edit.
 * @param {App} app
 * @param {() => void} onChange
 * @returns {HTMLElement}
 */
function survivalSection(app, onChange) {
  const f = app.ws.finance;
  const cash = input({ type: "number", min: 0, step: "any", value: f.cash || "", placeholder: "0" });
  const expenses = input({ type: "number", min: 0, step: "any", value: f.monthlyExpenses || "", placeholder: "0" });
  const revenue = input({ type: "number", min: 0, step: "any", value: f.monthlyRevenue || "", placeholder: "0" });
  const growth = input({ type: "number", step: "any", value: f.monthlyRevenueGrowth || "", placeholder: "0" });
  const out = el("div", { role: "status", "aria-live": "polite" });

  const draw = () => {
    const s = defaultAlive(app.ws.finance);
    if (s.status === "unknown") return replace(out, empty("Enter your numbers. Include your own living costs if you pay them from the company."));
    const lines = [
      s.status === "alive"
        ? el("p", {}, el("strong", {}, "Default alive. "), s.monthsToProfitable === 0 ? "You already make more than you spend." : `At this growth rate revenue covers expenses in ${s.monthsToProfitable} months, before the money runs out.`)
        : el("p", {}, el("strong", {}, "Default dead. "), "At this growth rate the money runs out before revenue covers expenses. Grow faster, spend less, or plan a raise now, not later."),
      s.runwayMonths === null ? null : el("p", {}, `Runway at today's burn: ${s.runwayMonths.toFixed(1)} months. Lowest cash point: ${money(s.lowestCash)}.`),
    ];
    replace(out, el("div", { class: `callout ${s.status}` }, lines));
  };

  for (const [node, key] of /** @type {Array<[HTMLInputElement, keyof import("../workspace.js").Finance]>} */ ([
    [cash, "cash"],
    [expenses, "monthlyExpenses"],
    [revenue, "monthlyRevenue"],
    [growth, "monthlyRevenueGrowth"],
  ])) {
    node.addEventListener("input", () => {
      const v = num(node.value, 0);
      app.ws.finance[key] = key === "monthlyRevenueGrowth" ? Math.max(-100, Math.min(1000, v)) : Math.max(0, v);
      app.persist();
      draw();
      onChange();
    });
  }
  draw();

  return section(
    "Default alive or default dead?",
    el("p", {}, "Paul Graham's question: on your current expenses and revenue growth, do you reach profitability before the money runs out? Answer it early. The answer changes what you should do this month."),
    el(
      "div",
      { class: "form-grid" },
      field("Cash in the bank ($)", cash),
      field("Monthly expenses ($)", expenses),
      field("Monthly revenue ($)", revenue),
      field("Revenue growth per month (%)", growth),
    ),
    out,
  );
}

/**
 * The investor update generator, plus a function that refreshes its preview.
 * @param {App} app
 * @returns {{node: HTMLElement, refresh: () => void}}
 */
function updateSection(app) {
  const month = input({ type: "text", maxlength: 40, value: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }) });
  const highlights = textarea({ rows: 3, placeholder: "One per line: shipped, learned, won" });
  const lowlights = textarea({ rows: 3, placeholder: "One per line: what went wrong. Investors trust founders who share bad news." });
  const asks = textarea({ rows: 2, placeholder: "One per line: specific intros or help you need" });
  const preview = textarea({ rows: 12, readonly: true, "aria-label": "Update preview" });
  const build = () =>
    investorUpdate({
      company: app.ws.founder.company,
      month: month.value.trim(),
      metricName: app.ws.metric.name,
      entries: app.ws.metric.entries,
      finance: app.ws.finance,
      highlights: highlights.value,
      lowlights: lowlights.value,
      asks: asks.value,
    });
  const refresh = () => {
    preview.value = build();
  };
  for (const node of [month, highlights, lowlights, asks]) node.addEventListener("input", refresh);
  refresh();
  const node = section(
    "Monthly update",
    el("p", {}, "Send one every month to investors, mentors and the people you interviewed. It is the habit that turns strangers into backers."),
    field("Month", month),
    field("Highlights", highlights),
    field("Lowlights", lowlights),
    field("Asks", asks),
    preview,
    el("div", { class: "row-actions" }, copyButton("Copy update", build), button("Download", () => download("investor-update.md", build(), "text/markdown"))),
  );
  return { node, refresh };
}

/**
 * The Growth page.
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderGrowth(app) {
  const update = updateSection(app);
  return el(
    "div",
    {},
    pageHeader("Grow", "Growth and survival", "A startup is a company designed to grow fast. Log one number every week and hold it against the YC bar of 5-7% a week."),
    metricSection(app),
    survivalSection(app, update.refresh),
    update.node,
  );
}
