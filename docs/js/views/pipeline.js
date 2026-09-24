/**
 * Pipeline (#/pipeline) and lead detail (#/lead/<id>): every person you are
 * talking to, by stage, with dated moves and logged conversations.
 */

import { addDays } from "../dates.js";
import { momTestScript } from "../interviews.js";
import { pct } from "../growth.js";
import { STAGE_LABELS, createLead, depth, moveLead, replyRate, stageCounts, totalFunnel } from "../pipeline.js";
import { button, el, field, formatDate, input, link, select, setStatus, statusLine, textarea } from "../render.js";
import { CHANNELS, COMMITMENTS, LEAD_STAGES, SIGNALS, newId, num, today } from "../workspace.js";
import { empty, pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 * @typedef {import("../workspace.js").Lead} Lead
 */

const BOARD = LEAD_STAGES.filter((s) => s !== "lost");

/**
 * @param {string} stage
 * @returns {string}
 */
function label(stage) {
  return /** @type {Record<string, string>} */ (STAGE_LABELS)[stage] ?? stage;
}

/**
 * The next stage forward, or "" at the end.
 * @param {string} stage
 * @returns {string}
 */
function nextStage(stage) {
  const i = BOARD.indexOf(stage);
  return i >= 0 && i < BOARD.length - 1 ? BOARD[i + 1] : "";
}

/**
 * Replace a lead in the workspace by id.
 * @param {App} app
 * @param {Lead} lead
 * @returns {void}
 */
function saveLead(app, lead) {
  const i = app.ws.leads.findIndex((l) => l.id === lead.id);
  if (i >= 0) app.ws.leads[i] = lead;
}

/**
 * Advance a lead one stage, asking for the amount when it becomes "paid".
 * @param {App} app
 * @param {Lead} lead
 * @param {string} stage
 * @returns {void}
 */
function advance(app, lead, stage) {
  /** @type {{amount?: number, nextActionAt?: string}} */
  const extra = {};
  if (stage === "paid") {
    const answer = globalThis.prompt(`How much did ${lead.name || lead.handle || "they"} pay (in $)?`, lead.amount ? String(lead.amount) : "");
    if (answer === null) return;
    extra.amount = Math.max(0, num(answer));
  }
  if (stage === "contacted") extra.nextActionAt = addDays(today(), 3);
  if (stage === "replied" || stage === "talked" || stage === "committed") extra.nextActionAt = addDays(today(), 2);
  if (stage === "paid" || stage === "lost") extra.nextActionAt = "";
  saveLead(app, moveLead(lead, stage, today(), extra));
  app.commit();
}

/**
 * A small card on the board.
 * @param {App} app
 * @param {Lead} lead
 * @returns {HTMLElement}
 */
function leadCard(app, lead) {
  const next = nextStage(lead.stage);
  const overdue = lead.nextActionAt && lead.nextActionAt <= today() && lead.stage !== "paid";
  return el(
    "li",
    { class: `lead ${overdue ? "overdue" : ""}` },
    el("a", { href: `#/lead/${lead.id}`, class: "lead-name" }, lead.name || lead.handle || "Unnamed"),
    lead.quote ? el("span", { class: "lead-quote" }, lead.quote.slice(0, 110)) : null,
    lead.nextActionAt && lead.stage !== "paid" ? el("span", { class: "hint" }, `next: ${lead.nextActionAt}`) : null,
    lead.stage === "paid" && lead.amount ? el("span", { class: "hint" }, `$${lead.amount}`) : null,
    el(
      "span",
      { class: "row-actions" },
      lead.stage !== "paid" ? el("a", { href: `#/outreach/${lead.id}`, class: "button small" }, "Message") : null,
      next ? button(`→ ${label(next)}`, () => advance(app, lead, next), { class: "small ghost", "aria-label": `Move ${lead.name || lead.handle} to ${label(next)}` }) : null,
    ),
  );
}

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
function addForm(app) {
  const name = input({ type: "text", maxlength: 200, placeholder: "Name or @handle" });
  const channel = select({}, CHANNELS.map((c) => [c, c]), "dm");
  const url = input({ type: "text", maxlength: 2000, placeholder: "Profile or post link (optional)" });
  const status = statusLine();
  return el(
    "details",
    { class: "block add-form" },
    el("summary", {}, "Add a person"),
    el("div", { class: "form-grid" }, field("Who", name), field("Channel", channel), field("Link", url)),
    button("Add", () => {
      if (!name.value.trim()) return setStatus(status, "Add a name or handle.", true);
      app.ws.leads.unshift(createLead({ name: name.value.trim(), handle: name.value.trim(), channel: channel.value, sourceUrl: url.value.trim(), nextActionAt: today() }, today()));
      app.commit();
    }, { class: "primary" }),
    status,
  );
}

/**
 * The pipeline board.
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderPipeline(app) {
  const f = totalFunnel(app.ws.leads);
  const counts = stageCounts(app.ws.leads);
  const rate = replyRate(f);
  const lost = app.ws.leads.filter((l) => l.stage === "lost");
  return el(
    "div",
    {},
    pageHeader(
      "Talk to users",
      "Pipeline",
      "Everyone you're reaching, from found to paid. Move a person forward the moment something happens; your weekly numbers come from these moves.",
    ),
    el(
      "p",
      { class: "funnel-line" },
      `${f.reachOuts} reached · ${f.replies} replied${rate === null ? "" : ` (${pct(rate)})`} · ${f.conversations} talked · ${f.commitments} committed · ${f.paid} paid · $${f.revenue}`,
    ),
    addForm(app),
    app.ws.leads.length === 0
      ? el("p", { class: "empty" }, "No one yet. ", el("a", { href: "#/radar" }, "Find people on the pain radar"), " or add someone you know.")
      : el(
          "div",
          { class: "board" },
          BOARD.map((stage) =>
            el(
              "section",
              { class: "column", "aria-label": label(stage) },
              el("h2", {}, label(stage), el("span", { class: "count" }, String(counts[stage] ?? 0))),
              el("ul", {}, app.ws.leads.filter((l) => l.stage === stage).map((l) => leadCard(app, l))),
            ),
          ),
        ),
    lost.length > 0 ? section(`Not now (${lost.length})`, el("ul", { class: "plain" }, lost.map((l) => el("li", {}, el("a", { href: `#/lead/${l.id}` }, l.name || l.handle || "Unnamed"))))) : null,
  );
}

/**
 * Log a conversation with a lead (Mom Test style), moving them to talked or
 * committed.
 * @param {App} app
 * @param {Lead} lead
 * @returns {HTMLElement}
 */
function conversationForm(app, lead) {
  const notes = textarea({ rows: 4, placeholder: "What do they do today? What does it cost them? What happened last time?" });
  const quotes = textarea({ rows: 3, placeholder: "Their exact words, one quote per line" });
  const signals = SIGNALS.map((s) => {
    const box = input({ type: "checkbox", value: s });
    return { box, node: el("label", { class: "check inline" }, box, s) };
  });
  const commitment = select({}, COMMITMENTS.map((c) => [c, c || "no commitment"]), "");
  return el(
    "details",
    { class: "block add-form", open: lead.conversations.length === 0 && depth(lead.stage) >= depth("replied") },
    el("summary", {}, "Log a conversation"),
    el("details", {}, el("summary", {}, "Mom Test questions to ask"), el("ol", {}, momTestScript({ customer: lead.name || "they", problem: "this" }).map((q) => el("li", {}, q)))),
    field("Notes", notes),
    field("Verbatim quotes", quotes),
    el("fieldset", { class: "checks" }, el("legend", {}, "What did you get?"), signals.map((s) => s.node)),
    field("Commitment", commitment, "Time: agreed to a follow-up or trial · Reputation: an intro · Money: pre-order, deposit, pilot"),
    button("Save conversation", () => {
      const picked = signals.filter((s) => s.box.checked).map((s) => s.box.value);
      const convo = {
        id: newId(),
        date: today(),
        person: lead.name || lead.handle,
        role: "",
        company: "",
        notes: notes.value.trim(),
        signals: commitment.value && !picked.includes("commitment") ? [...picked, "commitment"] : picked,
        commitment: commitment.value,
        quotes: quotes.value.split("\n").map((q) => q.trim().replace(/^["“]|["”]$/g, "")).filter(Boolean),
      };
      let updated = { ...lead, conversations: [convo, ...lead.conversations] };
      const target = commitment.value ? "committed" : "talked";
      if (depth(updated.stage) < depth(target)) updated = moveLead(updated, target, today(), { nextActionAt: addDays(today(), 2) });
      saveLead(app, updated);
      app.commit();
    }, { class: "primary" }),
  );
}

/**
 * The lead detail page.
 * @param {App} app
 * @param {string} id
 * @returns {HTMLElement}
 */
export function renderLead(app, id) {
  const lead = app.ws.leads.find((l) => l.id === id);
  if (!lead) return el("div", {}, pageHeader("Pipeline", "Person not found", "They may have been deleted."), el("a", { href: "#/pipeline" }, "Back to the pipeline"));

  const name = input({ type: "text", maxlength: 200, value: lead.name });
  const handle = input({ type: "text", maxlength: 200, value: lead.handle });
  const channel = select({}, CHANNELS.map((c) => [c, c]), lead.channel);
  const next = input({ type: "date", value: lead.nextActionAt });
  const stage = select({}, LEAD_STAGES.map((s) => [s, label(s)]), lead.stage);
  const notes = textarea({ rows: 3 }, lead.notes);
  const status = statusLine();

  const save = button("Save", () => {
    let updated = { ...lead, name: name.value.trim(), handle: handle.value.trim(), channel: channel.value, nextActionAt: next.value, notes: notes.value.trim() };
    if (stage.value !== lead.stage) updated = moveLead(updated, stage.value, today());
    saveLead(app, updated);
    app.commit();
  }, { class: "primary" });
  const remove = button("Delete person", () => {
    if (!globalThis.confirm(`Delete ${lead.name || lead.handle || "this person"} and their history?`)) return;
    app.ws.leads = app.ws.leads.filter((l) => l.id !== id);
    location.hash = "#/pipeline";
    app.commit();
  }, { class: "danger" });

  return el(
    "div",
    {},
    pageHeader(label(lead.stage), lead.name || lead.handle || "Unnamed", lead.quote ? `“${lead.quote.slice(0, 280)}”` : "No saved post."),
    el(
      "div",
      { class: "row-actions" },
      el("a", { href: `#/outreach/${lead.id}`, class: "button primary" }, "Write a message"),
      lead.sourceUrl ? link(lead.sourceUrl, "Open their post", "button") : null,
      el("a", { href: "#/pipeline", class: "button ghost" }, "Back to pipeline"),
    ),
    conversationForm(app, lead),
    section(
      "Details",
      el("div", { class: "form-grid" }, field("Name", name), field("Handle", handle), field("Channel", channel), field("Stage", stage), field("Next action", next)),
      field("Notes", notes),
      el("div", { class: "row-actions" }, save, remove),
      status,
    ),
    section(
      "Conversations",
      lead.conversations.length === 0
        ? empty("No conversations logged yet.")
        : el(
            "ol",
            { class: "log" },
            lead.conversations.map((c) =>
              el(
                "li",
                { class: "log-item" },
                el("p", { class: "log-head" }, el("strong", {}, formatDate(c.date)), c.commitment ? el("span", { class: "badge commit" }, ` commitment: ${c.commitment}`) : null),
                c.notes ? el("p", {}, c.notes) : null,
                c.quotes.map((q) => el("blockquote", {}, q)),
              ),
            ),
          ),
    ),
    section("History", el("ol", { class: "timeline" }, lead.history.map((h) => el("li", {}, `${h.date}: ${label(h.stage)}`)))),
  );
}
