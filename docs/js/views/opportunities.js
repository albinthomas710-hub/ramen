/**
 * Opportunities (#/opportunities): accelerators, fellowships, grants and
 * communities you can actually apply to, matched to your age, country and
 * stage.
 */

import { REPO_URL } from "../config.js";
import { KINDS, STAGES, matchAll } from "../opportunities.js";
import { button, el, field, link, select } from "../render.js";
import { COUNTRIES, pageHeader, section } from "./ui.js";

/** @type {{stage: string, kind: string}} */
const filter = { stage: "idea", kind: "" };

const LABEL = Object.freeze({ yes: "You qualify", check: "Check the rules", no: "Not for you (yet)" });

/**
 * @param {import("./ui.js").App} app
 * @returns {HTMLElement}
 */
export function renderOpportunities(app) {
  const f = app.ws.founder;
  const matches = matchAll(app.data.opportunities, { age: f.age, country: f.country, stage: filter.stage, kind: filter.kind });
  const stage = select({ "aria-label": "Your stage" }, STAGES.map((s) => [s, s]), filter.stage);
  const kind = select({ "aria-label": "Type" }, [["", "All types"], ...KINDS.map((k) => /** @type {[string, string]} */ ([k, k]))], filter.kind);
  const apply = button("Update", () => {
    filter.stage = stage.value;
    filter.kind = kind.value;
    app.commit();
  });
  const countryName = COUNTRIES.find(([c]) => c === f.country)?.[1] ?? "not set";

  return el(
    "div",
    {},
    pageHeader(
      "Apply",
      "Opportunities for you",
      "Programs that fund, train or connect founders like you, matched to your age, country and stage. Rules change: always confirm on the official page before you apply.",
    ),
    section(
      "Your profile",
      el("p", {}, `Age: ${f.age || "not set"} · Country: ${countryName} · `, el("a", { href: "#/data" }, "edit on My data")),
      el("div", { class: "form-grid" }, field("Stage", stage), field("Type", kind), el("div", { class: "field end" }, apply)),
    ),
    el(
      "div",
      { class: "cards" },
      matches.map((m) => {
        const o = m.opportunity;
        return el(
          "article",
          { class: `resource opp-${m.eligible}` },
          el("p", { class: "badges" }, el("span", { class: `badge elig-${m.eligible}` }, LABEL[m.eligible]), el("span", { class: "badge" }, o.kind)),
          el("h3", {}, link(o.url, o.name)),
          el("p", {}, o.summary),
          el("p", {}, el("strong", {}, "Money: "), o.amount),
          el("p", {}, el("strong", {}, "Who: "), o.eligibility),
          el("p", { class: "hint" }, `${o.cadence} · checked ${o.verifiedAt} · `, link(o.sourceUrl, "source")),
          m.reasons.length ? el("p", { class: "hint" }, m.reasons.join(" ")) : null,
        );
      }),
    ),
    section(
      "Missing a program, or something is out of date?",
      el("p", {}, "Each program is one JSON file in ", link(`${REPO_URL}/tree/main/docs/data/opportunities`, "docs/data/opportunities"), " with a source link. Open a pull request or ", link(`${REPO_URL}/issues/new?template=opportunity.yml`, "suggest one"), "."),
    ),
  );
}
