/**
 * Today (#/): the daily habit screen. What to do right now, this week's
 * numbers against last week's, the streak, and the next journey gate.
 */

import { addDays, mondayOf } from "../dates.js";
import { currentStage, evaluateJourney } from "../journey.js";
import { STAGE_LABELS, dueLeads, moveLead, weekFunnel } from "../pipeline.js";
import { button, el, field, input, meter, plural, select } from "../render.js";
import { freezesLeft, seasonOf, streak, weekInSeason } from "../weekly.js";
import { isDemo } from "../demo.js";
import { today } from "../workspace.js";
import { COUNTRIES, empty, pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 */

export const DAILY_REACH_GOAL = 5;

/**
 * First-run profile: name, age, country (age and country drive the
 * opportunity radar; nothing leaves the browser).
 * @param {App} app
 * @returns {HTMLElement}
 */
function welcome(app) {
  const name = input({ type: "text", maxlength: 200, autocomplete: "given-name", placeholder: "Your first name" });
  const age = input({ type: "number", min: 10, max: 99, inputmode: "numeric", placeholder: "e.g. 17" });
  const country = select({}, COUNTRIES, "");
  const go = button("Start", () => {
    app.ws.founder.name = name.value.trim();
    app.ws.founder.age = Math.max(0, Math.min(99, Math.round(Number(age.value) || 0)));
    app.ws.founder.country = country.value;
    app.commit();
  }, { class: "primary" });
  return el(
    "section",
    { class: "block welcome" },
    el("h2", {}, "AI made building free. The hard part now is people."),
    el(
      "p",
      {},
      "Ramen is a weekly loop: find people in pain, reach them, talk, get commitments and payments, then post your numbers in public every Monday. Everything stays in this browser.",
    ),
    el("div", { class: "form-grid" }, field("Your name", name), field("Age", age, "Used only to match programs you qualify for"), field("Country", country)),
    el("div", { class: "row-actions" }, go, el("a", { href: "#/demo", class: "button ghost" }, "Or explore with demo data first")),
  );
}

/**
 * @param {string} label
 * @param {number} now
 * @param {number} before
 * @param {string} [prefix]
 * @returns {HTMLElement}
 */
function statTile(label, now, before, prefix = "") {
  const delta = now - before;
  return el(
    "div",
    { class: "stat" },
    el("dt", {}, label),
    el("dd", {}, el("strong", {}, `${prefix}${now}`), el("span", { class: `delta ${delta > 0 ? "up" : delta < 0 ? "down" : ""}` }, delta === 0 ? " ·" : ` ${delta > 0 ? "+" : ""}${delta}`)),
  );
}

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderToday(app) {
  const now = today();
  const week = mondayOf(now);
  const f = app.ws.founder;
  const s = streak(app.ws.updates, now);
  const thisWeek = weekFunnel(app.ws.leads, week);
  const lastWeek = weekFunnel(app.ws.leads, addDays(week, -7));
  const reachedToday = app.ws.leads.reduce((n, l) => n + l.history.filter((h) => h.stage === "contacted" && h.date === now).length, 0);
  const due = dueLeads(app.ws.leads, now);
  const results = evaluateJourney(app.data.journey, app.ws, { applicationQuestions: app.data.questions.length, today: now });
  const stage = currentStage(results);
  const nextGate = stage?.gates.find((g) => !g.met);
  const season = seasonOf(week);
  const started = Boolean(f.name);

  const eyebrow = season > 0 ? `Season ${season} · week ${weekInSeason(week)} · ${s.weeks}-week streak` : `${s.weeks}-week streak`;
  const title = f.name ? `${f.name}, here's today.` : "Get your first users. Every week. In public.";

  const todo = [];
  if (app.ws.leads.length === 0) {
    todo.push(
      el(
        "li",
        { class: "todo" },
        el("strong", {}, "Find 20 people who have a problem. "),
        "Search public posts where people complain, and save them as leads. ",
        el("a", { href: "#/radar", class: "button primary" }, "Open the pain radar"),
      ),
    );
  }
  for (const lead of due.slice(0, 6)) {
    const who = lead.name || lead.handle || "Someone";
    todo.push(
      el(
        "li",
        { class: "todo" },
        el("strong", {}, who),
        el("span", { class: "hint" }, ` · ${STAGE_LABELS[/** @type {keyof typeof STAGE_LABELS} */ (lead.stage)] ?? lead.stage} · due ${lead.nextActionAt}`),
        el(
          "span",
          { class: "row-actions" },
          el("a", { href: `#/outreach/${lead.id}`, class: "button small" }, "Draft message"),
          button("Done: push 3 days", () => {
            const i = app.ws.leads.findIndex((x) => x.id === lead.id);
            if (i >= 0) app.ws.leads[i] = moveLead(app.ws.leads[i], app.ws.leads[i].stage, now, { nextActionAt: addDays(now, 3) });
            app.commit();
          }, { class: "small ghost" }),
        ),
      ),
    );
  }
  const found = app.ws.leads.filter((l) => l.stage === "found");
  if (app.ws.leads.length > 0 && reachedToday < DAILY_REACH_GOAL && found.length > 0) {
    todo.push(
      el(
        "li",
        { class: "todo" },
        el("strong", {}, `Reach out to ${DAILY_REACH_GOAL - reachedToday} more ${DAILY_REACH_GOAL - reachedToday === 1 ? "person" : "people"} today. `),
        `${plural(found.length, "saved lead is", "saved leads are")} waiting. `,
        el("a", { href: `#/outreach/${found[0].id}`, class: "button primary" }, `Write to ${found[0].name || found[0].handle || "the next one"}`),
      ),
    );
  }
  if (!s.doneThisWeek) {
    todo.push(
      el(
        "li",
        { class: "todo" },
        el("strong", {}, "Post this week's update. "),
        `Takes 2 minutes; numbers fill in from your pipeline. ${freezesLeft(app.ws.updates, week)} freezes left this season. `,
        el("a", { href: "#/weekly", class: "button" }, "Weekly update"),
      ),
    );
  }

  return el(
    "div",
    {},
    pageHeader(eyebrow, title, "Progress here means people reached, conversations held, and money committed. Not features built."),
    started ? null : welcome(app),
    isDemo(app.ws)
      ? el("p", { class: "callout grade-slow" }, "You're exploring demo data: a fictional founder four weeks into a season. When you're ready, ", el("a", { href: "#/data" }, "delete it on My data"), " and start your own.")
      : null,
    section(
      "Today",
      el("div", { class: "daily" }, el("span", {}, `Reach-outs today: ${reachedToday} of ${DAILY_REACH_GOAL}`), meter(reachedToday / DAILY_REACH_GOAL, "Daily reach-outs")),
      todo.length > 0 ? el("ul", { class: "todos" }, todo) : empty("Nothing due. Go find more people on the radar, or talk to someone you already know."),
    ),
    section(
      "This week vs last week",
      el(
        "dl",
        { class: "stats" },
        statTile("Reach-outs", thisWeek.reachOuts, lastWeek.reachOuts),
        statTile("Replies", thisWeek.replies, lastWeek.replies),
        statTile("Conversations", thisWeek.conversations, lastWeek.conversations),
        statTile("Commitments", thisWeek.commitments, lastWeek.commitments),
        statTile("Revenue", thisWeek.revenue, lastWeek.revenue, "$"),
      ),
    ),
    stage
      ? section(
          `Journey: ${stage.stage.title}`,
          el("p", {}, stage.stage.goal),
          nextGate ? el("p", {}, el("strong", {}, "Next gate: "), nextGate.label, el("span", { class: "hint" }, ` (${nextGate.detail})`)) : null,
          meter(stage.progress, stage.stage.title),
          el("div", { class: "row-actions" }, el("a", { href: "#/journey", class: "button" }, "See the whole journey")),
        )
      : null,
  );
}
