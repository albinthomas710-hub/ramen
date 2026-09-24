/**
 * Pain radar (#/radar): search public posts where real people complain, and
 * save the people behind them as leads.
 */

import { createLead, hasLeadFor } from "../pipeline.js";
import { SE_SITES } from "../radar.js";
import { button, el, field, input, link, plural, replace, select, setStatus, statusLine, textarea } from "../render.js";
import { searchPain } from "../sources.js";
import { CHANNELS, today } from "../workspace.js";
import { pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 * @typedef {import("../radar.js").Signal} Signal
 * @typedef {import("../radar.js").SourceId} SourceId
 */

/** Search state survives re-renders in this tab. */
/** @type {{topic: string, sources: SourceId[], seSite: string, strongOnly: boolean, results: Signal[], errors: string[]}} */
const state = { topic: "", sources: ["hn", "se", "gh"], seSite: "stackoverflow", strongOnly: true, results: [], errors: [] };

const EXAMPLES = ["invoices", "YouTube editing", "Discord community", "Shopify store", "cold email", "restaurant orders", "freelance clients", "podcast"];

/**
 * One result card.
 * @param {App} app
 * @param {Signal} s
 * @returns {HTMLElement}
 */
function signalCard(app, s) {
  const saved = hasLeadFor(app.ws.leads, s.url);
  const save = button(saved ? "Saved ✓" : "Save as lead", () => {
    if (hasLeadFor(app.ws.leads, s.url)) return;
    app.ws.leads.unshift(
      createLead(
        {
          name: s.author,
          handle: s.author,
          channel: "reply",
          sourceUrl: s.url,
          quote: [s.title && !/[.!?]$/.test(s.title) ? `${s.title}.` : s.title, s.text].filter(Boolean).join(" ").slice(0, 1200),
          notes: `Found on ${s.where} (${s.date}). Pain terms: ${s.terms.join(", ") || "none"}.`,
          nextActionAt: today(),
        },
        today(),
      ),
    );
    app.commit();
  }, { class: saved ? "small ghost" : "small primary", disabled: saved });
  return el(
    "article",
    { class: `signal ${s.pain >= 8 ? "hot" : ""}` },
    el(
      "p",
      { class: "signal-meta" },
      el("span", { class: "badge pain", title: s.terms.join(", ") }, `pain ${s.pain}`),
      ` ${s.where} · ${s.date}`,
      s.engagement ? ` · ${s.engagement} ▲` : "",
      s.author ? " · " : "",
      s.author ? (s.authorUrl ? link(s.authorUrl, s.author) : el("span", {}, s.author)) : null,
    ),
    s.title ? el("h3", {}, link(s.url, s.title)) : null,
    s.text ? el("p", { class: "signal-text" }, s.text) : null,
    el("div", { class: "row-actions" }, save, s.title ? null : link(s.url, "Open post", "button small ghost")),
  );
}

/**
 * Quick add for someone you know (not from the radar).
 * @param {App} app
 * @returns {HTMLElement}
 */
function manualAdd(app) {
  const name = input({ type: "text", maxlength: 200, placeholder: "Name or handle" });
  const where = input({ type: "text", maxlength: 2000, placeholder: "Link to their post or profile (optional)" });
  const channel = select({}, CHANNELS.map((c) => [c, c]), "dm");
  const quote = textarea({ rows: 2, placeholder: "What problem did they mention?" });
  const status = statusLine();
  const add = button("Add to pipeline", () => {
    if (!name.value.trim()) return setStatus(status, "Add a name or handle.", true);
    app.ws.leads.unshift(createLead({ name: name.value.trim(), handle: name.value.trim(), sourceUrl: where.value.trim(), channel: channel.value, quote: quote.value.trim(), nextActionAt: today() }, today()));
    app.commit();
  });
  return el(
    "details",
    { class: "block add-form" },
    el("summary", {}, "Add someone you already know"),
    el("p", { class: "hint" }, "Friends of friends, people in your Discord or WhatsApp groups, shop owners near you. The easiest first conversations are with people one step away."),
    el("div", { class: "form-grid" }, field("Who", name), field("Channel", channel), field("Link", where)),
    field("Their problem", quote),
    add,
    status,
  );
}

/**
 * @param {App} app
 * @param {string} [param] topic slug from a shareable link (#/radar/late-invoices)
 * @returns {HTMLElement}
 */
export function renderRadar(app, param = "") {
  const linked = param.replace(/-/g, " ").trim();
  const autoRun = Boolean(linked) && linked !== state.topic;
  if (autoRun) state.topic = linked;
  const results = el("div", { class: "signals" });
  const status = statusLine();

  const draw = () => {
    const shown = state.strongOnly ? state.results.filter((s) => s.pain >= 4) : state.results;
    const hidden = state.results.length - shown.length;
    replace(
      results,
      state.errors.map((e) => el("p", { class: "callout grade-slow" }, e)),
      state.results.length > 0 ? el("p", { class: "hint" }, `${plural(shown.length, "post", "posts")} with pain${hidden ? ` (${hidden} weaker hidden)` : ""}. Save the people you'd genuinely like to talk to.`) : null,
      shown.map((s) => signalCard(app, s)),
    );
  };

  const topic = input({ type: "search", value: state.topic, placeholder: "A problem area, e.g. 'invoices', 'YouTube editing', 'Shopify store'", "aria-label": "Topic" });
  /** @type {Array<[SourceId, string]>} */
  const sourceList = [["hn", "Hacker News"], ["se", "Stack Exchange"], ["gh", "GitHub issues"]];
  const boxes = sourceList.map(([id, label]) => {
    const box = input({ type: "checkbox", checked: state.sources.includes(id) });
    box.addEventListener("change", () => {
      state.sources = box.checked ? [...new Set([...state.sources, id])] : state.sources.filter((x) => x !== id);
    });
    return el("label", { class: "check inline" }, box, label);
  });
  const site = select({ "aria-label": "Stack Exchange community" }, SE_SITES.map((x) => [x.id, x.label]), state.seSite);
  site.addEventListener("change", () => {
    state.seSite = site.value;
  });
  const strong = input({ type: "checkbox", checked: state.strongOnly });
  strong.addEventListener("change", () => {
    state.strongOnly = strong.checked;
    draw();
  });

  const run = async () => {
    state.topic = topic.value.trim();
    if (!state.topic) return setStatus(status, "Type a problem area first.", true);
    if (state.sources.length === 0) return setStatus(status, "Pick at least one source.", true);
    go.disabled = true;
    setStatus(status, "Searching public posts…");
    try {
      const { signals, errors } = await searchPain(state.topic, { sources: state.sources, seSite: state.seSite });
      state.results = signals;
      state.errors = errors;
      setStatus(status, signals.length === 0 ? "Nothing found. Try a broader or different word." : `Found ${signals.length} posts.`);
    } catch {
      setStatus(status, "Search failed. Check your connection.", true);
    } finally {
      go.disabled = false;
      draw();
    }
  };
  const go = button("Search", run, { class: "primary" });
  topic.addEventListener("keydown", (e) => {
    if (e.key === "Enter") run();
  });

  draw();
  if (autoRun) queueMicrotask(run);
  return el(
    "div",
    {},
    pageHeader("Find people in pain", "Pain radar", "Search what real people complain about in public, then save the people behind the posts. You're not looking for an idea yet: you're looking for people to talk to."),
    section(
      "Search",
      el("div", { class: "search-row" }, topic, go),
      el("p", { class: "hint" }, "Try: ", EXAMPLES.map((ex, i) => [i ? ", " : "", button(ex, () => {
        topic.value = ex;
        run();
      }, { class: "link-button" })])),
      el("div", { class: "row-actions" }, boxes, site),
      el("label", { class: "check" }, strong, "Only show posts with strong pain language"),
      status,
    ),
    results,
    manualAdd(app),
    el("p", { class: "credit" }, "Sources: Hacker News (Algolia), Stack Exchange and GitHub public search. No account, no key. Reddit blocks browser apps: search it by hand and use 'Add someone'. Pain scoring is adapted from ", link("https://github.com/albinthomas710-hub/hairfire", "Hairfire"), "."),
  );
}
