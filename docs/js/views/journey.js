/**
 * The journey dashboard (#/) and the stage detail page (#/stage/<id>).
 */

import { currentStage, evaluateJourney } from "../journey.js";
import { toLibraryItems } from "../library.js";
import { button, el, field, input, meter } from "../render.js";
import { empty, pageHeader, resourceCard, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 * @typedef {import("../journey.js").GateResult} GateResult
 * @typedef {import("../journey.js").StageResult} StageResult
 */

/**
 * @param {App} app
 * @returns {StageResult[]}
 */
function results(app) {
  return evaluateJourney(app.data.journey, app.ws, { applicationQuestions: app.data.questions.length });
}

/**
 * One gate as a list item. Manual gates get a checkbox; computed gates show
 * their evidence and progress.
 * @param {App} app
 * @param {GateResult} gate
 * @returns {HTMLElement}
 */
function gateItem(app, gate) {
  const mark = el("span", { class: `gate-mark ${gate.met ? "met" : ""}`, "aria-hidden": "true" }, gate.met ? "✓" : "");
  if (gate.manual) {
    const box = input({ type: "checkbox", checked: gate.met, "aria-describedby": `gate-${gate.id}` });
    box.addEventListener("change", () => {
      if (box.checked) app.ws.checks[gate.id] = true;
      else delete app.ws.checks[gate.id];
      app.commit();
    });
    return el(
      "li",
      { class: `gate ${gate.met ? "met" : ""}` },
      el("label", { class: "gate-label" }, box, el("span", {}, gate.label)),
      el("span", { class: "gate-detail", id: `gate-${gate.id}` }, gate.detail),
      gate.help ? el("span", { class: "hint" }, gate.help) : null,
    );
  }
  return el(
    "li",
    { class: `gate ${gate.met ? "met" : ""}` },
    el("span", { class: "gate-label" }, mark, el("span", {}, gate.label)),
    el("span", { class: "gate-detail" }, meter(gate.progress, gate.label), " ", gate.detail, gate.met ? "" : " · evidence from your logs"),
    gate.help ? el("span", { class: "hint" }, gate.help) : null,
  );
}

/**
 * First-run profile form.
 * @param {App} app
 * @returns {HTMLElement}
 */
function welcome(app) {
  const name = input({ type: "text", maxlength: 200, autocomplete: "given-name", placeholder: "Your first name" });
  const company = input({ type: "text", maxlength: 200, placeholder: "Working name (you can change it)" });
  const save = button("Start my journey", () => {
    app.ws.founder.name = name.value.trim();
    app.ws.founder.company = company.value.trim();
    app.commit();
  }, { class: "primary" });
  return el(
    "section",
    { class: "block welcome" },
    el("h2", {}, "Start here"),
    el("p", {}, "Ramen keeps everything in this browser. No account, no server. Export a backup any time from My data."),
    el("div", { class: "form-grid" }, field("Your name", name), field("Company or project", company)),
    save,
  );
}

/**
 * The dashboard.
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderDashboard(app) {
  const all = results(app);
  const current = currentStage(all);
  const done = all.filter((r) => r.complete).length;
  const started = Boolean(app.ws.founder.name || app.ws.founder.company);
  const hello = app.ws.founder.name ? `${app.ws.founder.name}, here is where you are.` : "Your path from idea to accelerator.";

  const rail = el(
    "ol",
    { class: "rail" },
    all.map((r, i) =>
      el(
        "li",
        { class: `rail-step ${r.complete ? "done" : ""} ${r === current ? "current" : ""}` },
        el("a", { href: `#/stage/${r.stage.id}` }, el("span", { class: "rail-num" }, String(i)), el("span", { class: "rail-title" }, r.stage.title)),
        meter(r.progress, r.stage.title),
      ),
    ),
  );

  return el(
    "div",
    {},
    pageHeader(
      `${done} of ${all.length} stages complete`,
      hello,
      "Every stage has exit gates. Most are measured from what you actually log: interviews, commitments, weekly growth. Progress here means evidence, not ticked boxes.",
    ),
    started ? null : welcome(app),
    rail,
    current ? stageCard(app, current, true) : null,
  );
}

/**
 * A stage summary card with its gates and tools.
 * @param {App} app
 * @param {StageResult} result
 * @param {boolean} isCurrent
 * @returns {HTMLElement}
 */
function stageCard(app, result, isCurrent) {
  const { stage } = result;
  return el(
    "section",
    { class: "block stage-card" },
    el("p", { class: "eyebrow" }, isCurrent ? (result.complete ? "Every stage complete" : "You are here") : "Stage"),
    el("h2", {}, stage.title),
    el("p", { class: "lede" }, stage.goal),
    el("ul", { class: "gates" }, result.gates.map((g) => gateItem(app, g))),
    el(
      "div",
      { class: "row-actions" },
      stage.tools.map((t) => el("a", { href: t.route, class: "button" }, t.label)),
      el("a", { href: `#/stage/${stage.id}`, class: "button ghost" }, "Reading and pitfalls"),
    ),
  );
}

/**
 * The detail page for one stage.
 * @param {App} app
 * @param {string} stageId
 * @returns {HTMLElement}
 */
export function renderStage(app, stageId) {
  const all = results(app);
  const index = all.findIndex((r) => r.stage.id === stageId);
  if (index === -1) return el("div", {}, pageHeader("Journey", "Stage not found", "That stage does not exist."), el("a", { href: "#/" }, "Back to the journey"));
  const result = all[index];
  const { stage } = result;
  const bySlug = new Map(app.data.resources.map((r) => [r.slug, r]));
  const reading = toLibraryItems(
    stage.reading.map((slug) => bySlug.get(slug)).filter((r) => r !== undefined),
    [],
  );
  const prev = all[index - 1];
  const next = all[index + 1];
  return el(
    "div",
    {},
    pageHeader(`Stage ${index} of ${all.length - 1}`, stage.title, stage.why),
    stageCard(app, result, false),
    section("Read this", reading.length > 0 ? el("div", { class: "cards" }, reading.map((item) => resourceCard(item))) : empty("No reading yet.")),
    section("How founders die at this stage", el("ul", { class: "deaths" }, stage.deaths.map((d) => el("li", {}, d)))),
    el(
      "nav",
      { class: "pager", "aria-label": "Stages" },
      prev ? el("a", { href: `#/stage/${prev.stage.id}` }, `← ${prev.stage.title}`) : el("span"),
      next ? el("a", { href: `#/stage/${next.stage.id}` }, `${next.stage.title} →`) : el("span"),
    ),
  );
}
