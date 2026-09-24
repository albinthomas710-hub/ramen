/**
 * Public build logs: every founder's weekly updates live as markdown files in
 * their own GitHub repo (updates/YYYY-MM-DD.md). Ramen reads them back with
 * GitHub's public, keyless API, so anyone can view a founder's log at
 * #/log/<owner>/<repo> with no server of ours.
 *
 * Pure: URL building, response parsing and a tiny, safe markdown model.
 */

import { REPO_PATTERN } from "./workspace.js";

/**
 * @typedef {{name: string, week: string, url: string}} LogFile
 * @typedef {{type: "h1" | "h2" | "li" | "p" | "em", text: string}} Block
 */

/**
 * The GitHub API URL listing a repo's updates folder, or null for a bad repo.
 * @param {string} repo
 * @returns {string | null}
 */
export function updatesApiUrl(repo) {
  return REPO_PATTERN.test(repo) ? `https://api.github.com/repos/${repo}/contents/updates` : null;
}

/**
 * Parse the contents listing into update files, newest first. Only
 * raw.githubusercontent.com download URLs for YYYY-MM-DD.md are accepted.
 * @param {unknown} payload
 * @returns {LogFile[]}
 */
export function parseUpdatesListing(payload) {
  if (!Array.isArray(payload)) return [];
  /** @type {LogFile[]} */
  const files = [];
  for (const raw of payload) {
    const item = raw && typeof raw === "object" ? /** @type {Record<string, unknown>} */ (raw) : {};
    const name = typeof item.name === "string" ? item.name : "";
    const url = typeof item.download_url === "string" ? item.download_url : "";
    const match = /^(\d{4}-\d{2}-\d{2})\.md$/.exec(name);
    if (!match || item.type !== "file" || !url.startsWith("https://raw.githubusercontent.com/")) continue;
    files.push({ name, week: match[1], url });
  }
  return files.sort((a, b) => b.week.localeCompare(a.week)).slice(0, 60);
}

/**
 * Turn a small subset of markdown into blocks: "# ", "## ", "- " lines,
 * "_italic_" lines and paragraphs. Everything is plain text; inline markdown
 * is stripped, never interpreted as HTML.
 * @param {string} markdown
 * @returns {Block[]}
 */
export function markdownBlocks(markdown) {
  /** @type {Block[]} */
  const blocks = [];
  /** @type {string[]} */
  let paragraph = [];
  const flush = () => {
    if (paragraph.length > 0) blocks.push({ type: "p", text: inline(paragraph.join(" ")) });
    paragraph = [];
  };
  for (const rawLine of String(markdown ?? "").replace(/\r\n/g, "\n").split("\n").slice(0, 400)) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }
    if (line.startsWith("## ")) {
      flush();
      blocks.push({ type: "h2", text: inline(line.slice(3)) });
    } else if (line.startsWith("# ")) {
      flush();
      blocks.push({ type: "h1", text: inline(line.slice(2)) });
    } else if (/^[-*] /.test(line)) {
      flush();
      blocks.push({ type: "li", text: inline(line.slice(2)) });
    } else if (/^_.*_$/.test(line)) {
      flush();
      blocks.push({ type: "em", text: inline(line.slice(1, -1)) });
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks.filter((b) => b.text);
}

/**
 * Strip inline markdown to plain text: links keep their label, emphasis and
 * code markers are removed, raw HTML tags are dropped.
 * @param {string} text
 * @returns {string}
 */
function inline(text) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/[*_`]{1,3}([^*_`]+)[*_`]{1,3}/g, "$1")
    .trim()
    .slice(0, 2000);
}

/**
 * Numbers from an update's summary list ("- Conversations: 5"), for charts.
 * @param {Block[]} blocks
 * @returns {Record<string, number>}
 */
export function statsFromBlocks(blocks) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const b of blocks) {
    if (b.type !== "li") continue;
    const m = /^(Reach-outs|Conversations|Commitments|Revenue|Evidence score):\s*\$?([\d.]+)/.exec(b.text);
    if (m) out[m[1].toLowerCase()] = Number(m[2]);
  }
  return out;
}
