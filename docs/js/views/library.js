/**
 * The Resource Library (#/library): community resources plus the founder's
 * own, with search, filters, a form to add personal resources and the
 * "Propose to the public library" flow (a prefilled GitHub issue).
 */

import { REPO, REPO_URL } from "../config.js";
import { SUMMARY_MAX, buildIssueUrl, filterItems, isHttpsUrl, toLibraryItems } from "../library.js";
import { button, el, field, input, link, plural, replace, select, setStatus, statusLine, textarea } from "../render.js";
import { COSTS, RESOURCE_TYPES, STAGE_IDS, newId, today } from "../workspace.js";
import { pageHeader, resourceCard, section, stageLabel } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 */

/** @type {{query: string, stage: string, type: string, cost: string, source: string}} */
const filterState = { query: "", stage: "", type: "", cost: "", source: "" };

/**
 * @param {readonly string[]} values
 * @param {string} anyLabel
 * @param {(v: string) => string} [label]
 * @returns {Array<[string, string]>}
 */
function options(values, anyLabel, label = (v) => v) {
  return [["", anyLabel], ...values.map((v) => /** @type {[string, string]} */ ([v, label(v)]))];
}

/**
 * The add-a-resource form.
 * @param {App} app
 * @returns {HTMLElement}
 */
function addForm(app) {
  const title = input({ type: "text", maxlength: 140, required: true });
  const url = input({ type: "url", maxlength: 2000, required: true, placeholder: "https://" });
  const note = textarea({ rows: 3, maxlength: 2000, placeholder: `Why it helped you, in your own words (${SUMMARY_MAX} characters if you plan to make it public)` });
  const stage = select({ multiple: true, size: 4, "aria-label": "Stages" }, STAGE_IDS.map((s) => [s, stageLabel(s)]));
  const type = select({}, RESOURCE_TYPES.map((t) => [t, t]), "guide");
  const cost = select({}, COSTS.map((c) => [c, c]), "free");
  const tags = input({ type: "text", maxlength: 200, placeholder: "e.g. cold-email, pricing" });
  const status = statusLine();

  const add = button("Save to my library", () => {
    const cleanUrl = url.value.trim();
    if (title.value.trim().length < 3) return setStatus(status, "Give it a title.", true);
    if (!isHttpsUrl(cleanUrl)) return setStatus(status, "The link must start with https://", true);
    const stages = [...stage.selectedOptions].map((o) => o.value);
    app.ws.resources.unshift({
      id: newId(),
      title: title.value.trim().slice(0, 140),
      url: cleanUrl,
      note: note.value.trim(),
      stage: stages.length > 0 ? stages : ["founder"],
      type: type.value,
      cost: cost.value,
      tags: tags.value
        .split(",")
        .map((t) => t.trim().toLowerCase().replace(/\s+/g, "-"))
        .filter(Boolean)
        .slice(0, 8),
      addedAt: today(),
      submittedAt: "",
    });
    app.commit();
  }, { class: "primary" });

  return el(
    "details",
    { class: "block add-form" },
    el("summary", {}, "Add a resource"),
    el(
      "div",
      { class: "form-grid" },
      field("Title", title),
      field("Link", url),
      field("Stages", stage, "Ctrl/Cmd-click to pick several"),
      field("Type", type),
      field("Cost", cost),
      field("Tags", tags, "Comma-separated"),
    ),
    field("Your note", note),
    add,
    status,
  );
}

/**
 * Actions for a personal resource: propose publicly, delete.
 * @param {App} app
 * @param {string} id
 * @returns {HTMLElement[]}
 */
function personalActions(app, id) {
  const resource = app.ws.resources.find((r) => r.id === id);
  if (!resource) return [];
  const propose = link(buildIssueUrl(REPO, resource), resource.submittedAt ? "Propose again on GitHub" : "Make public: propose on GitHub", "button");
  propose.addEventListener("click", () => {
    resource.submittedAt = today();
    app.persist();
  });
  const remove = button("Delete", () => {
    if (!globalThis.confirm(`Delete "${resource.title}" from your library?`)) return;
    app.ws.resources = app.ws.resources.filter((r) => r.id !== id);
    app.commit();
  }, { class: "ghost" });
  return [propose, remove];
}

/**
 * The library page.
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderLibrary(app) {
  const items = toLibraryItems(app.data.resources, app.ws.resources);
  const list = el("div", { class: "cards" });
  const count = el("p", { class: "hint", role: "status", "aria-live": "polite" });

  const draw = () => {
    const shown = filterItems(items, filterState);
    count.textContent = `${plural(shown.length, "resource", "resources")} shown`;
    replace(
      list,
      shown.map((item) => resourceCard(item, item.source === "personal" ? personalActions(app, item.key.slice("personal:".length)) : null)),
    );
  };

  const query = input({ type: "search", placeholder: "Search titles, authors, notes, tags", value: filterState.query, "aria-label": "Search" });
  query.addEventListener("input", () => {
    filterState.query = query.value;
    draw();
  });
  /**
   * @param {"stage" | "type" | "cost" | "source"} key
   * @param {Array<[string, string]>} opts
   * @param {string} label
   * @returns {HTMLSelectElement}
   */
  const filterSelect = (key, opts, label) => {
    const node = select({ "aria-label": label }, opts, filterState[key]);
    node.addEventListener("change", () => {
      filterState[key] = node.value;
      draw();
    });
    return node;
  };

  draw();
  return el(
    "div",
    {},
    pageHeader(
      "Resource library",
      "The best of what founders read and use",
      `${app.data.resources.length} community resources, plus ${plural(app.ws.resources.length, "personal one", "personal ones")}. Your own resources stay in this browser until you choose to propose them to everyone.`,
    ),
    addForm(app),
    el(
      "div",
      { class: "filters" },
      query,
      filterSelect("stage", options(STAGE_IDS, "All stages", stageLabel), "Stage"),
      filterSelect("type", options(RESOURCE_TYPES, "All types"), "Type"),
      filterSelect("cost", options(COSTS, "Any cost"), "Cost"),
      filterSelect("source", [["", "Everyone's"], ["public", "Community"], ["personal", "Only mine"]], "Source"),
    ),
    count,
    list,
    section(
      "How the community library grows",
      el(
        "p",
        {},
        "\"Make public\" opens a prefilled GitHub issue. A maintainer reviews it, and a GitHub Action turns it into a resource file in a pull request. No server, no spam, and every resource has a public history. You can also ",
        link(`${REPO_URL}/issues/new?template=resource.yml`, "suggest a resource directly"),
        ".",
      ),
    ),
  );
}
