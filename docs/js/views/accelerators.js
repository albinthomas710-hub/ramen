/**
 * Accelerator directory (#/accelerators): community-maintained, one JSON
 * file per programme.
 */

import { REPO_URL } from "../config.js";
import { el, link } from "../render.js";
import { pageHeader, section } from "./ui.js";

/**
 * @param {import("./ui.js").App} app
 * @returns {HTMLElement}
 */
export function renderAccelerators(app) {
  return el(
    "div",
    {},
    pageHeader(
      "Apply",
      "Accelerators and programmes",
      "Where ambitious founders go to get funded, pushed and connected. Terms and dates change often: always confirm on the official site before you apply.",
    ),
    el(
      "div",
      { class: "cards" },
      app.data.accelerators.map((a) =>
        el(
          "article",
          { class: "resource" },
          el("h3", {}, link(a.url, a.name)),
          el("p", {}, el("strong", {}, "Who it's for: "), a.focus),
          el("p", {}, el("strong", {}, "Format: "), a.format),
          el("p", {}, el("strong", {}, "Deal: "), a.deal),
          a.tip ? el("p", { class: "hint" }, a.tip) : null,
        ),
      ),
    ),
    section(
      "Missing one, or something out of date?",
      el("p", {}, "Each programme is a JSON file in ", link(`${REPO_URL}/tree/main/docs/data/accelerators`, "docs/data/accelerators"), ". Open a pull request or ", link(`${REPO_URL}/issues/new?template=accelerator.yml`, "suggest one"), "."),
    ),
    el("p", {}, "Ready? Draft your answers in the ", el("a", { href: "#/apply" }, "application studio"), "."),
  );
}
