/**
 * Public build log (#/log/<owner>/<repo>): anyone's weekly updates, read
 * straight from their GitHub repo. Shareable proof of consistent progress.
 */

import { markdownBlocks, parseUpdatesListing, statsFromBlocks, updatesApiUrl } from "../buildlog.js";
import { ProviderError, readJson, safeFetch } from "../net.js";
import { el, link, replace } from "../render.js";
import { empty, pageHeader } from "./ui.js";

const MAX_UPDATES = 12;

/**
 * @param {import("../buildlog.js").Block} b
 * @returns {HTMLElement}
 */
function block(b) {
  if (b.type === "h1") return el("h3", {}, b.text);
  if (b.type === "h2") return el("h4", {}, b.text);
  if (b.type === "li") return el("li", {}, b.text);
  if (b.type === "em") return el("p", { class: "hint" }, b.text);
  return el("p", {}, b.text);
}

/**
 * Group consecutive list items into <ul>s.
 * @param {import("../buildlog.js").Block[]} blocks
 * @returns {HTMLElement[]}
 */
function render(blocks) {
  /** @type {HTMLElement[]} */
  const out = [];
  /** @type {HTMLElement | null} */
  let list = null;
  for (const b of blocks) {
    if (b.type === "li") {
      if (!list) {
        list = el("ul");
        out.push(list);
      }
      list.append(block(b));
    } else {
      list = null;
      out.push(block(b));
    }
  }
  return out;
}

/**
 * @param {string} repo
 * @returns {HTMLElement}
 */
export function renderLog(repo) {
  const body = el("div", {}, el("p", { class: "loading" }, "Loading updates from GitHub…"));
  const apiUrl = updatesApiUrl(repo);
  const view = el(
    "div",
    {},
    pageHeader("Build log", repo || "Build log", "Weekly updates posted with Ramen, read straight from the founder's public GitHub repository."),
    repo ? el("p", {}, link(`https://github.com/${repo}`, `github.com/${repo}`)) : null,
    body,
  );
  if (!apiUrl) {
    replace(body, empty("That isn't a valid GitHub repository name."));
    return view;
  }
  load(apiUrl, body).catch(() => replace(body, el("p", { class: "callout dead" }, "Could not load this build log.")));
  return view;
}

/**
 * @param {string} apiUrl
 * @param {HTMLElement} body
 * @returns {Promise<void>}
 */
async function load(apiUrl, body) {
  const fetchImpl = globalThis.fetch;
  const init = { headers: { Accept: "application/vnd.github+json" }, credentials: /** @type {RequestCredentials} */ ("omit"), referrerPolicy: /** @type {ReferrerPolicy} */ ("no-referrer") };
  try {
    const res = await safeFetch(fetchImpl, apiUrl, init, "GitHub");
    if (res.status === 404) return replace(body, empty("No updates folder yet. The first weekly update creates it."));
    if (res.status === 403 || res.status === 429) return replace(body, el("p", { class: "callout grade-slow" }, "GitHub's hourly limit for anonymous reads was reached. Try again later."));
    if (!res.ok) throw new ProviderError(`GitHub returned HTTP ${res.status}.`, res.status);
    const files = parseUpdatesListing(await readJson(res, "GitHub")).slice(0, MAX_UPDATES);
    if (files.length === 0) return replace(body, empty("No weekly updates yet."));
    const texts = await Promise.all(
      files.map(async (f) => {
        const r = await safeFetch(fetchImpl, f.url, { credentials: "omit", referrerPolicy: "no-referrer" }, "GitHub");
        return r.ok ? (await r.text()).slice(0, 20000) : "";
      }),
    );
    const totals = { conversations: 0, commitments: 0, "reach-outs": 0 };
    const cards = files.map((_file, i) => {
      const blocks = markdownBlocks(texts[i]);
      const stats = statsFromBlocks(blocks);
      totals.conversations += stats.conversations ?? 0;
      totals.commitments += stats.commitments ?? 0;
      totals["reach-outs"] += stats["reach-outs"] ?? 0;
      return el("article", { class: "block log-entry" }, render(blocks));
    });
    replace(
      body,
      el("p", { class: "funnel-line" }, `${files.length} weeks shown · ${totals["reach-outs"]} reach-outs · ${totals.conversations} conversations · ${totals.commitments} commitments`),
      cards,
    );
  } catch (error) {
    replace(body, el("p", { class: "callout dead" }, error instanceof ProviderError ? error.message : "Could not load this build log."));
  }
}
