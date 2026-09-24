/**
 * Talk to Users lab (#/interviews): a script generator, a question linter,
 * the interview log and its evidence summary.
 */

import { interviewsToMarkdown, lintQuestion, momTestScript, summarizeInterviews } from "../interviews.js";
import { button, download, el, field, formatDate, input, plural, replace, select, setStatus, statusLine, textarea } from "../render.js";
import { COMMITMENTS, SIGNALS, newId, today } from "../workspace.js";
import { copyButton, empty, pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 */

const SIGNAL_LABELS = Object.freeze({
  fact: "Facts about their past behaviour",
  pain: "Real pain (cost, time, anger)",
  compliment: "Compliments only",
  commitment: "Gave a commitment",
});

const COMMITMENT_LABELS = Object.freeze({
  "": "No commitment",
  time: "Time: agreed to a follow-up, a trial or a demo",
  reputation: "Reputation: introduced you to their boss or peers",
  money: "Money: pre-order, deposit, paid pilot or letter of intent",
});

/**
 * Script generator and question linter.
 * @returns {HTMLElement}
 */
function scriptTools() {
  const customer = input({ type: "text", maxlength: 120, placeholder: "e.g. dental office managers" });
  const problem = input({ type: "text", maxlength: 160, placeholder: "e.g. insurance claim denials" });
  const out = el("ol", { class: "script" });
  const makeScript = () => replace(out, momTestScript({ customer: customer.value, problem: problem.value }).map((q) => el("li", {}, q)));
  customer.addEventListener("input", makeScript);
  problem.addEventListener("input", makeScript);
  makeScript();

  const question = input({ type: "text", maxlength: 300, placeholder: "Type a question you plan to ask" });
  const verdict = el("div", { role: "status", "aria-live": "polite" });
  question.addEventListener("input", () => {
    const issues = lintQuestion(question.value);
    if (!question.value.trim()) return replace(verdict);
    replace(
      verdict,
      issues.length === 0
        ? el("p", { class: "ok" }, "Looks like a good question: it asks about their life, not your idea.")
        : el("ul", { class: "warnings" }, issues.map((i) => el("li", {}, i.message))),
    );
  });

  return section(
    "Before the call",
    el("p", {}, "Talk about their life, not your idea. Ask about specific things that already happened. Listen far more than you talk."),
    el("div", { class: "form-grid" }, field("Who are you talking to?", customer), field("What problem?", problem)),
    out,
    field("Check your own question", question),
    verdict,
  );
}

/**
 * The log-an-interview form.
 * @param {App} app
 * @returns {HTMLElement}
 */
function logForm(app) {
  const date = input({ type: "date", value: today() });
  const person = input({ type: "text", maxlength: 200, placeholder: "Name or initials" });
  const role = input({ type: "text", maxlength: 200, placeholder: "Job title" });
  const company = input({ type: "text", maxlength: 200 });
  const notes = textarea({ rows: 4, placeholder: "What happened? What do they do today? What does it cost them?" });
  const quotes = textarea({ rows: 3, placeholder: "Exact words, one quote per line" });
  const signals = SIGNALS.map((s) => {
    const box = input({ type: "checkbox", value: s });
    return { box, node: el("label", { class: "check" }, box, /** @type {Record<string, string>} */ (SIGNAL_LABELS)[s]) };
  });
  const commitment = select({}, COMMITMENTS.map((c) => [c, /** @type {Record<string, string>} */ (COMMITMENT_LABELS)[c]]), "");
  const status = statusLine();

  const save = button("Log interview", () => {
    if (!person.value.trim() && !notes.value.trim()) return setStatus(status, "Add at least a name or some notes.", true);
    const picked = signals.filter((s) => s.box.checked).map((s) => s.box.value);
    if (commitment.value && !picked.includes("commitment")) picked.push("commitment");
    app.ws.interviews.unshift({
      id: newId(),
      date: date.value || today(),
      person: person.value.trim(),
      role: role.value.trim(),
      company: company.value.trim(),
      notes: notes.value.trim(),
      signals: picked,
      commitment: commitment.value,
      quotes: quotes.value
        .split("\n")
        .map((q) => q.trim().replace(/^["“]|["”]$/g, ""))
        .filter(Boolean),
    });
    app.commit();
  }, { class: "primary" });

  return section(
    "Log an interview",
    el("div", { class: "form-grid" }, field("Date", date), field("Person", person), field("Role", role), field("Company", company)),
    field("Notes", notes),
    field("Verbatim quotes", quotes, "Their words, not your summary. These become evidence in your application."),
    el("fieldset", { class: "checks" }, el("legend", {}, "What did you get?"), signals.map((s) => s.node)),
    field("Commitment", commitment),
    save,
    status,
  );
}

/**
 * The Talk to Users page.
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderInterviews(app) {
  const summary = summarizeInterviews(app.ws.interviews);
  const stats = el(
    "dl",
    { class: "stats" },
    stat("Interviews", summary.count, "Goal: 10"),
    stat("Commitments", summary.commitments, "Goal: 3"),
    stat("With real pain", summary.painCount, ""),
    stat("Pain quotes", summary.quotes.length, "Goal: 5"),
  );
  const warning =
    summary.complimentOnly > 0 && summary.complimentOnly >= summary.count / 2
      ? el("p", { class: "callout" }, `${plural(summary.complimentOnly, "conversation", "conversations")} gave you only compliments. Compliments are not evidence: steer to their past behaviour and ask for a commitment.`)
      : null;

  const log =
    app.ws.interviews.length === 0
      ? empty("No interviews yet. Your first five will teach you more than a month of building.")
      : el("ol", { class: "log" }, app.ws.interviews.map((i) => interviewItem(app, i.id)));

  return el(
    "div",
    {},
    pageHeader("Talk to users", "Find out if the problem is real", "Log every conversation. Ramen counts commitments (time, reputation, money) because those are the only signals that predict someone will use and pay for what you build."),
    stats,
    warning,
    scriptTools(),
    logForm(app),
    section(
      "Your interviews",
      el("div", { class: "row-actions" }, copyButton("Copy as markdown", () => interviewsToMarkdown(app.ws.interviews)), button("Download markdown", () => download("interviews.md", interviewsToMarkdown(app.ws.interviews), "text/markdown"))),
      log,
    ),
  );
}

/**
 * @param {string} label
 * @param {number} value
 * @param {string} goal
 * @returns {HTMLElement}
 */
function stat(label, value, goal) {
  return el("div", { class: "stat" }, el("dt", {}, label), el("dd", {}, el("strong", {}, String(value)), goal ? el("span", { class: "hint" }, ` ${goal}`) : null));
}

/**
 * @param {App} app
 * @param {string} id
 * @returns {HTMLElement}
 */
function interviewItem(app, id) {
  const i = app.ws.interviews.find((x) => x.id === id);
  if (!i) return el("li");
  const who = [i.person, i.role, i.company].filter(Boolean).join(" · ") || "Unnamed";
  const remove = button("Delete", () => {
    if (!globalThis.confirm(`Delete the interview with ${who}?`)) return;
    app.ws.interviews = app.ws.interviews.filter((x) => x.id !== id);
    app.commit();
  }, { class: "ghost small" });
  return el(
    "li",
    { class: "log-item" },
    el("p", { class: "log-head" }, el("strong", {}, who), el("span", { class: "hint" }, ` ${formatDate(i.date)}`)),
    el(
      "p",
      { class: "badges" },
      i.signals.map((s) => el("span", { class: `badge sig-${s}` }, s)),
      i.commitment ? el("span", { class: "badge commit" }, `commitment: ${i.commitment}`) : null,
    ),
    i.notes ? el("p", {}, i.notes) : null,
    i.quotes.map((q) => el("blockquote", {}, q)),
    remove,
  );
}
