/**
 * Idea Lab (#/ideas): tarpit check, nine-dimension scorecard, and a link to
 * Hairfire for real evidence.
 */

import { HAIRFIRE_URL } from "../config.js";
import { DIMENSIONS, TARPIT_SIGNS, readScore, scorecardToMarkdown, weightedScore } from "../idea.js";
import { el, field, input, link } from "../render.js";
import { copyButton, pageHeader, section } from "./ui.js";

/** Scorecard state for this tab (ideas change fast; export to keep one). */
/** @type {{idea: string, scores: Record<string, number>, tarpits: string[]}} */
const card = { idea: "", scores: {}, tarpits: [] };

/**
 * @returns {HTMLElement}
 */
export function renderIdeas() {
  const total = el("p", { class: "score-total", role: "status", "aria-live": "polite" });
  const verdict = el("p");
  const draw = () => {
    const t = weightedScore(card.scores);
    total.textContent = `${t.toFixed(1)} / 10`;
    verdict.textContent = readScore(t);
  };

  const idea = input({ type: "text", maxlength: 200, value: card.idea, placeholder: "One sentence: who has what problem" });
  idea.addEventListener("input", () => {
    card.idea = idea.value;
  });

  const sliders = DIMENSIONS.map((d) => {
    const value = card.scores[d.id] ?? 0;
    const out = el("output", {}, String(value));
    const range = input({ type: "range", min: 0, max: 10, step: 1, value, "aria-label": d.label });
    range.addEventListener("input", () => {
      card.scores[d.id] = Number(range.value);
      out.textContent = range.value;
      draw();
    });
    return el("div", { class: "slider" }, el("span", { class: "field-label" }, `${d.label} `, el("span", { class: "hint" }, `×${d.weight}`)), el("span", { class: "hint" }, d.question), el("span", { class: "slider-row" }, range, out));
  });

  const tarpits = TARPIT_SIGNS.map((t) => {
    const box = input({ type: "checkbox", checked: card.tarpits.includes(t.id) });
    box.addEventListener("change", () => {
      card.tarpits = box.checked ? [...card.tarpits, t.id] : card.tarpits.filter((x) => x !== t.id);
    });
    return el("label", { class: "check" }, box, t.text);
  });

  draw();
  return el(
    "div",
    {},
    pageHeader("Find a problem", "Idea lab", "Score an idea honestly, check it for tarpit signs, then go and get real evidence. A score is a filter, not a decision."),
    section(
      "Get evidence first",
      el("p", {}, link(HAIRFIRE_URL, "Hairfire"), " mines real complaints from Hacker News and trade forums for any market and checks every quote against its source. Run it on your market, then score what you find here."),
    ),
    section("Your idea", field("Idea", idea)),
    section("Tarpit check", el("p", {}, "Tick every sign that applies. Two or more means be very careful."), el("div", { class: "checks" }, tarpits)),
    section("Scorecard", el("div", { class: "sliders" }, sliders), el("div", { class: "callout" }, total, verdict), copyButton("Copy scorecard", () => scorecardToMarkdown(card.idea, card.scores, card.tarpits))),
  );
}
