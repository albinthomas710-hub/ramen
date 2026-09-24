/**
 * Outreach studio (#/outreach, #/outreach/<leadId>): draft the right message
 * for the right moment, check it, send it yourself, log it.
 */

import { addDays } from "../dates.js";
import { extractJsonObject, stringField } from "../json.js";
import { PURPOSES, draftMessage, lintMessage, personalizePrompt } from "../outreach.js";
import { createLead, depth, moveLead } from "../pipeline.js";
import { button, copyText, el, field, input, link, replace, select, setStatus, statusLine, textarea } from "../render.js";
import { today } from "../workspace.js";
import { aiPanel, pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 * @typedef {import("../workspace.js").Lead} Lead
 */

/** Remembered across re-renders in this tab. */
/** @type {{topic: string, purpose: string}} */
const memory = { topic: "", purpose: "" };

/**
 * The purpose that fits a lead's stage.
 * @param {Lead} lead
 * @returns {string}
 */
function suggestedPurpose(lead) {
  if (lead.stage === "found") return lead.channel === "email" ? "email" : lead.channel === "reply" ? "reply" : "dm";
  if (lead.stage === "contacted") return "followup";
  if (lead.stage === "replied") return "call";
  if (lead.stage === "talked") return "presale";
  if (lead.stage === "committed") return "intro";
  return "dm";
}

/**
 * @param {App} app
 * @param {string} leadId
 * @returns {HTMLElement}
 */
export function renderOutreach(app, leadId) {
  const active = app.ws.leads.filter((l) => l.stage !== "paid" && l.stage !== "lost");
  const lead = app.ws.leads.find((l) => l.id === leadId) ?? null;
  const target = lead ?? createLead({ name: "", handle: "" }, today());
  const purposeId = memory.purpose && !lead ? memory.purpose : lead ? suggestedPurpose(lead) : "dm";

  const who = select(
    { "aria-label": "Who you are writing to" },
    [["", "Nobody specific (template)"], ...active.map((l) => /** @type {[string, string]} */ ([l.id, `${l.name || l.handle || "Unnamed"} · ${l.stage}`]))],
    lead ? lead.id : "",
  );
  who.addEventListener("change", () => {
    location.hash = who.value ? `#/outreach/${who.value}` : "#/outreach";
  });
  const purpose = select({ "aria-label": "Purpose" }, PURPOSES.map((p) => [p.id, p.label]), purposeId);
  const topic = input({ type: "text", maxlength: 120, value: memory.topic, placeholder: "The problem in their words, e.g. 'chasing late invoices'" });
  const subject = input({ type: "text", maxlength: 200, placeholder: "Subject" });
  const body = textarea({ rows: 9, "aria-label": "Message" });
  const when = el("p", { class: "hint" });
  const issues = el("div", { role: "status", "aria-live": "polite" });
  const status = statusLine();

  const lint = () => {
    const found = lintMessage(body.value, purpose.value);
    replace(
      issues,
      found.length === 0
        ? el("p", { class: "ok" }, `Reads well: ${body.value.trim().split(/\s+/).filter(Boolean).length} words, one clear ask.`)
        : el("ul", { class: "warnings" }, found.map((i) => el("li", {}, i.message))),
    );
  };
  const fill = () => {
    const p = PURPOSES.find((x) => x.id === purpose.value);
    const draft = draftMessage(purpose.value, target, app.ws.founder, topic.value);
    body.value = draft.body;
    subject.value = draft.subject;
    subject.closest(".field")?.toggleAttribute("hidden", !p?.subject);
    when.textContent = p ? p.when : "";
    lint();
  };
  purpose.addEventListener("change", () => {
    memory.purpose = purpose.value;
    fill();
  });
  topic.addEventListener("change", () => {
    memory.topic = topic.value.trim();
    fill();
  });
  body.addEventListener("input", lint);

  const copy = button("Copy message", async () => {
    const text = subject.value && !subject.closest(".field")?.hasAttribute("hidden") ? `Subject: ${subject.value}\n\n${body.value}` : body.value;
    const ok = await copyText(text);
    setStatus(status, ok ? "Copied. Paste it where they are, send it, then press 'I sent it'." : "Copy was blocked; select the text and copy it.", !ok);
  }, { class: "primary" });

  const sent = lead
    ? button("I sent it", () => {
        const current = app.ws.leads.find((l) => l.id === lead.id);
        if (!current) return;
        const i = app.ws.leads.indexOf(current);
        const moved = depth(current.stage) < depth("contacted") ? moveLead(current, "contacted", today()) : current;
        app.ws.leads[i] = { ...moved, nextActionAt: addDays(today(), purpose.value === "followup" ? 5 : 3) };
        app.commit();
      })
    : null;

  const ai = aiPanel(app, {
    runLabel: "Make it more personal (AI)",
    getPrompt: () => (body.value.trim() ? personalizePrompt(purpose.value, target, app.ws.founder, body.value) : ""),
    onAnswer: (text) => {
      const data = extractJsonObject(text);
      const message = stringField(data, "message");
      if (!message) return "No message found in that answer.";
      body.value = message;
      const subj = stringField(data, "subject", 200);
      if (subj) subject.value = subj;
      lint();
      return "";
    },
  });

  const view = el(
    "div",
    {},
    pageHeader(
      "Talk to users",
      lead ? `Write to ${lead.name || lead.handle || "them"}` : "Outreach studio",
      "Short, honest, personal. Lead with their words, ask to learn before you ever pitch, and make the ask tiny. You send it yourself: Ramen never sends anything.",
    ),
    lead?.quote ? el("blockquote", { class: "their-words" }, lead.quote.slice(0, 500), lead.sourceUrl ? el("span", {}, " ", link(lead.sourceUrl, "open post")) : null) : null,
    section(
      "Draft",
      el("div", { class: "form-grid" }, field("To", who), field("Purpose", purpose), field("Their problem", topic)),
      when,
      field("Subject", subject),
      field("Message", body),
      issues,
      el("div", { class: "row-actions" }, copy, sent, lead ? el("a", { href: `#/lead/${lead.id}`, class: "button ghost" }, "Open their page") : null),
      status,
    ),
    section("Polish with AI (optional)", ai),
    section(
      "What good outreach looks like",
      el(
        "ul",
        {},
        el("li", {}, "Most cold messages get no reply. That is normal: plan on sending dozens to get a handful of conversations."),
        el("li", {}, "Reply publicly where they complained first; people answer people who listened."),
        el("li", {}, "One follow-up after 3-4 days, then let it go. Silence is not an insult."),
        el("li", {}, "After a good conversation, always ask: who else has this problem?"),
      ),
    ),
  );
  fill();
  return view;
}
