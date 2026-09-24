/**
 * Application Studio (#/apply): draft answers with limits and word counts,
 * paste real numbers from your logs, get a harsh AI critique, and build a
 * one-minute video script.
 */

import { button, download, el, replace, textarea } from "../render.js";
import { applicationToMarkdown, buildCritiquePrompt, factsFromWorkspace, parseCritique, videoScript, wordCount } from "../ycapp.js";
import { aiPanel, copyButton, empty, pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 * @typedef {import("../ycapp.js").Critique} Critique
 */

/** The latest critique, kept for this tab only. */
/** @type {{critique: Critique | null}} */
const memory = { critique: null };

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderApply(app) {
  const { questions } = app.data;
  const answers = app.ws.application.answers;
  const critiques = new Map((memory.critique?.answers ?? []).map((c) => [c.id, c]));
  const facts = factsFromWorkspace(app.ws);

  let section_ = "";
  const blocks = [];
  for (const q of questions) {
    if (q.section !== section_) {
      section_ = q.section;
      blocks.push(el("h2", { class: "q-section" }, section_));
    }
    const area = textarea({ rows: q.limit && q.limit <= 100 ? 1 : 5, "aria-label": q.text }, answers[q.id] ?? "");
    const counter = el("span", { class: "hint counter" });
    const count = () => {
      const chars = area.value.length;
      counter.textContent = q.limit ? `${chars}/${q.limit} characters` : `${wordCount(area.value)} words`;
      counter.classList.toggle("over", Boolean(q.limit && chars > q.limit));
    };
    area.addEventListener("input", () => {
      answers[q.id] = area.value;
      app.persist();
      count();
    });
    count();
    const c = critiques.get(q.id);
    blocks.push(
      el(
        "div",
        { class: "question" },
        el("h3", {}, q.text),
        q.tip ? el("p", { class: "hint" }, q.tip) : null,
        area,
        counter,
        c
          ? el(
              "div",
              { class: "critique" },
              el("p", {}, el("strong", {}, `${c.score}/10 · `), c.critique),
              c.rewrite ? el("details", {}, el("summary", {}, "Suggested rewrite"), el("p", {}, c.rewrite)) : null,
            )
          : null,
      ),
    );
  }

  const overall = el("div");
  if (memory.critique?.overall) replace(overall, el("div", { class: "callout" }, el("p", {}, memory.critique.overall)));

  const panel = aiPanel(app, {
    runLabel: "Critique my application",
    getPrompt: () => {
      const answered = questions.filter((q) => (answers[q.id] ?? "").trim());
      return answered.length > 0 ? buildCritiquePrompt(questions, answers, facts) : "";
    },
    onAnswer: (text) => {
      const critique = parseCritique(text, new Set(questions.map((q) => q.id)));
      if (!critique) return "Could not find a critique in that answer. Ask the AI to reply with only the JSON object.";
      memory.critique = critique;
      app.commit();
      return "";
    },
  });

  const script = textarea({ rows: 10, readonly: true, "aria-label": "Video script" }, videoScript(app.ws.founder, answers));

  return el(
    "div",
    {},
    pageHeader(
      "Apply",
      "Application studio",
      "Plain, specific answers with real numbers. Drafts save as you type. The questions follow YC's public form; check the live form for the current wording before you submit.",
    ),
    section(
      "Facts from your logs",
      facts.length > 0 ? el("ul", {}, facts.map((f) => el("li", {}, f))) : empty("Nothing logged yet. Interviews and your weekly metric show up here, ready to paste into answers."),
      facts.length > 0 ? copyButton("Copy facts", () => facts.join("\n")) : null,
    ),
    blocks,
    section("Get a harsh review", el("p", {}, "The AI scores each answer and suggests a rewrite that uses only your own facts. Then get two founders to tear it apart too."), panel, overall),
    section("One-minute founder video", el("p", {}, "Built from your answers. Update them and reload to refresh it."), script, copyButton("Copy script", () => script.value)),
    el("div", { class: "row-actions" }, copyButton("Copy all answers", () => applicationToMarkdown(questions, answers)), button("Download answers", () => download("application.md", applicationToMarkdown(questions, answers), "text/markdown"))),
  );
}
