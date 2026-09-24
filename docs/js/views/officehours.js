/**
 * Office Hours (#/office-hours): answer the forcing questions, get a blunt
 * diagnosis from an AI (your Gemini key or copy/paste), keep every session
 * as a one-page design doc.
 */

import { QUESTIONS, STAGE_OPTIONS, buildDiagnosisPrompt, parseDiagnosis, questionsFor, sessionToMarkdown } from "../officehours.js";
import { button, download, el, field, formatDate, link, replace, select, textarea } from "../render.js";
import { memoryBrief } from "../partner.js";
import { newId, today } from "../workspace.js";
import { GSTACK_URL } from "../config.js";
import { aiPanel, copyButton, empty, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 * @typedef {import("../workspace.js").Diagnosis} Diagnosis
 */

/** Draft answers and the just-saved session survive re-renders within this tab. */
/** @type {{stage: string, answers: Record<string, string>, savedId: string}} */
const draft = { stage: "pre-product", answers: {}, savedId: "" };

/**
 * @param {Diagnosis} d
 * @returns {HTMLElement}
 */
function diagnosisView(d) {
  return el(
    "div",
    { class: "diagnosis" },
    el("p", { class: "verdict" }, d.verdict),
    d.pushbacks.length > 0 ? el("ul", {}, d.pushbacks.map((p) => el("li", {}, p.question ? el("strong", {}, `${p.question}: `) : null, p.critique))) : null,
    d.wedge ? el("p", {}, el("strong", {}, "Narrowest wedge: "), d.wedge) : null,
    d.assignment ? el("p", { class: "assignment" }, el("strong", {}, "This week's assignment: "), d.assignment) : null,
  );
}

/**
 * The Office Hours page.
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderOfficeHours(app) {
  const stage = select({ "aria-label": "Where are you?" }, STAGE_OPTIONS.map(([v, l]) => [v, l]), draft.stage);
  const questionsBox = el("div");
  const justSaved = app.ws.officeHours.find((s) => s.id === draft.savedId);
  const result = el("div", {}, justSaved?.diagnosis ? diagnosisView(justSaved.diagnosis) : null);

  const drawQuestions = () => {
    replace(
      questionsBox,
      questionsFor(draft.stage).map((q) => {
        const area = textarea({ rows: 4, "aria-label": q.title, placeholder: "Be specific: names, numbers, what actually happened." }, draft.answers[q.id] ?? "");
        area.addEventListener("input", () => {
          draft.answers[q.id] = area.value;
        });
        return el(
          "div",
          { class: "question" },
          el("h3", {}, q.title),
          el("p", {}, q.ask),
          area,
          el("details", {}, el("summary", {}, "What a strong answer looks like"), el("p", {}, el("strong", {}, "Push until: "), q.pushUntil), el("p", {}, el("strong", {}, "Red flags: "), q.redFlags)),
        );
      }),
    );
  };
  stage.addEventListener("change", () => {
    draft.stage = stage.value;
    drawQuestions();
  });
  drawQuestions();

  /** @returns {Record<string, string>} */
  const currentAnswers = () => {
    const ids = new Set(questionsFor(draft.stage).map((q) => q.id));
    /** @type {Record<string, string>} */
    const out = {};
    for (const [id, text] of Object.entries(draft.answers)) if (ids.has(id) && text.trim()) out[id] = text.trim();
    return out;
  };

  /**
   * @param {Diagnosis | null} diagnosis
   * @returns {void}
   */
  const saveSession = (diagnosis) => {
    const id = newId();
    app.ws.officeHours.unshift({ id, date: today(), answers: currentAnswers(), diagnosis });
    draft.answers = {};
    draft.savedId = id;
    app.commit();
  };

  const saveOnly = button("Save answers without a diagnosis", () => {
    if (Object.keys(currentAnswers()).length === 0) return;
    saveSession(null);
  }, { class: "ghost" });

  const panel = aiPanel(app, {
    runLabel: "Get my diagnosis",
    getPrompt: () => (Object.keys(currentAnswers()).length > 0 ? buildDiagnosisPrompt(app.ws.founder, currentAnswers(), memoryBrief(app.ws)) : ""),
    onAnswer: (text) => {
      const diagnosis = parseDiagnosis(text);
      if (!diagnosis) return "Could not find a diagnosis in that answer. Ask the AI to reply with only the JSON object.";
      saveSession(diagnosis);
      return "";
    },
  });

  const sessions =
    app.ws.officeHours.length === 0
      ? empty("No sessions yet.")
      : el(
          "ol",
          { class: "log" },
          app.ws.officeHours.map((s) =>
            el(
              "li",
              { class: "log-item" },
              el("details", {}, el("summary", {}, `${formatDate(s.date)}: ${Object.keys(s.answers).length} answers${s.diagnosis ? " + diagnosis" : ""}`),
                QUESTIONS.filter((q) => s.answers[q.id]).map((q) => el("div", {}, el("h4", {}, q.title), el("p", {}, s.answers[q.id]))),
                s.diagnosis ? diagnosisView(s.diagnosis) : null,
              ),
              el(
                "div",
                { class: "row-actions" },
                copyButton("Copy as design doc", () => sessionToMarkdown(s, app.ws.founder)),
                button("Download", () => download(`office-hours-${s.date}.md`, sessionToMarkdown(s, app.ws.founder), "text/markdown"), { class: "small" }),
                button("Delete", () => {
                  if (!globalThis.confirm("Delete this session?")) return;
                  app.ws.officeHours = app.ws.officeHours.filter((x) => x.id !== s.id);
                  app.commit();
                }, { class: "ghost small" }),
              ),
            ),
          ),
        );

  return el(
    "div",
    {},
    section(
      "Office hours: the six forcing questions",
      el("p", {}, "Answer like you are sitting across from a YC partner. Vague answers get pushed. You leave with one concrete assignment for this week."),
      field("Where are you?", stage, "You get the three questions that matter most at your stage."),
    ),
    questionsBox,
    section("Get pushed back on", panel, saveOnly, result),
    section("Past sessions", sessions),
    el(
      "p",
      { class: "credit" },
      "Questions adapted from the /office-hours skill in ",
      link(GSTACK_URL, "gstack"),
      " by Garry Tan (MIT). Building with Claude Code? See the ",
      el("a", { href: "#/kit" }, "agent kit"),
      " to run /office-hours there too.",
    ),
  );
}
