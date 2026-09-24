/**
 * Pain radar: find real people, in public, describing a problem, and turn
 * each post into a "signal" you can reach out to.
 *
 * Pure: builds search URLs and parses API responses. The network calls live
 * in sources.js. Sources are free, keyless and allow browser requests:
 * Hacker News (Algolia), Stack Exchange (170+ communities) and GitHub issues.
 */

import { scoreText } from "./pain.js";

export const HN_SEARCH = "https://hn.algolia.com/api/v1/search";
export const SE_SEARCH = "https://api.stackexchange.com/2.3/search/excerpts";
export const GH_SEARCH = "https://api.github.com/search/issues";
const TEXT_LIMIT = 700;

/**
 * Stack Exchange communities worth searching for everyday and business pain.
 * `id` is the API site parameter, `host` builds post links.
 */
export const SE_SITES = Object.freeze([
  { id: "stackoverflow", host: "stackoverflow.com", label: "Stack Overflow (developers)" },
  { id: "superuser", host: "superuser.com", label: "Super User (power users)" },
  { id: "webapps", host: "webapps.stackexchange.com", label: "Web Applications" },
  { id: "money", host: "money.stackexchange.com", label: "Personal Finance & Money" },
  { id: "freelancing", host: "freelancing.stackexchange.com", label: "Freelancing" },
  { id: "workplace", host: "workplace.stackexchange.com", label: "The Workplace" },
  { id: "pm", host: "pm.stackexchange.com", label: "Project Management" },
  { id: "ux", host: "ux.stackexchange.com", label: "User Experience" },
  { id: "photo", host: "photo.stackexchange.com", label: "Photography" },
  { id: "video", host: "video.stackexchange.com", label: "Video Production" },
  { id: "music", host: "music.stackexchange.com", label: "Music" },
  { id: "gaming", host: "gaming.stackexchange.com", label: "Gaming (Arqade)" },
  { id: "fitness", host: "fitness.stackexchange.com", label: "Fitness" },
  { id: "cooking", host: "cooking.stackexchange.com", label: "Cooking" },
  { id: "diy", host: "diy.stackexchange.com", label: "Home Improvement" },
  { id: "travel", host: "travel.stackexchange.com", label: "Travel" },
  { id: "parenting", host: "parenting.stackexchange.com", label: "Parenting" },
  { id: "law", host: "law.stackexchange.com", label: "Law" },
  { id: "academia", host: "academia.stackexchange.com", label: "Academia" },
  { id: "softwareengineering", host: "softwareengineering.stackexchange.com", label: "Software Engineering" },
]);

/** Phrases that surface complaints and unmet demand. */
export const PAIN_PHRASES = Object.freeze(["is there a tool", "wish there was", "frustrating", "manually", "alternative to"]);

/**
 * @typedef {"hn" | "se" | "gh"} SourceId
 * @typedef {{id: string, source: SourceId, where: string, url: string, author: string, authorUrl: string,
 *   title: string, text: string, date: string, engagement: number, pain: number, terms: string[]}} Signal
 */

/**
 * Decode the few HTML entities these APIs emit and drop tags, without any DOM.
 * The result is plain text and is only ever rendered with textContent.
 * @param {unknown} html
 * @returns {string}
 */
export function htmlToText(html) {
  if (typeof html !== "string") return "";
  return html
    .replace(/<(br|\/p|p)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => safeCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * @param {number} code
 * @returns {string}
 */
function safeCodePoint(code) {
  return Number.isInteger(code) && code > 0 && code <= 0x10ffff && (code > 31 || code === 10) ? String.fromCodePoint(code) : "";
}

/**
 * Strip issue-template boilerplate from a GitHub issue body so the person's
 * own words come first: HTML comments, headings, checkbox lines, images,
 * code fences and blank-line runs.
 * @param {string} body
 * @returns {string}
 */
export function cleanIssueBody(body) {
  return body
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^#{1,6}\s/.test(line) && !/^[-*]\s*\[[ xX]\]/.test(line) && !/^(_No response_|N\/A|none)$/i.test(line))
    .join("\n")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .trim();
}

/**
 * @param {string} text
 * @returns {string}
 */
function clip(text) {
  return text.length > TEXT_LIMIT ? `${text.slice(0, TEXT_LIMIT - 1)}…` : text;
}

/**
 * Search URLs for a topic, one per (source, phrase).
 * @param {string} topic
 * @param {{sources: SourceId[], seSite: string}} options
 * @returns {Array<{source: SourceId, url: string}>}
 */
export function buildQueries(topic, options) {
  const t = topic.trim().replace(/\s+/g, " ").slice(0, 80);
  if (!t) return [];
  /** @type {Array<{source: SourceId, url: string}>} */
  const out = [];
  if (options.sources.includes("hn")) {
    for (const phrase of PAIN_PHRASES.slice(0, 3)) {
      const params = new URLSearchParams({ query: `${t} ${phrase}`, tags: "(story,comment)", hitsPerPage: "25" });
      out.push({ source: "hn", url: `${HN_SEARCH}?${params}` });
    }
    const plain = new URLSearchParams({ query: t, tags: "(story,comment)", hitsPerPage: "40" });
    out.push({ source: "hn", url: `${HN_SEARCH}?${plain}` });
  }
  if (options.sources.includes("se")) {
    const site = SE_SITES.some((s) => s.id === options.seSite) ? options.seSite : "stackoverflow";
    const params = new URLSearchParams({ order: "desc", sort: "relevance", q: t, site, pagesize: "40" });
    out.push({ source: "se", url: `${SE_SEARCH}?${params}` });
  }
  if (options.sources.includes("gh")) {
    const params = new URLSearchParams({ q: `${t} in:title,body is:issue`, sort: "reactions", order: "desc", per_page: "30" });
    out.push({ source: "gh", url: `${GH_SEARCH}?${params}` });
  }
  return out;
}

/**
 * @param {unknown} v
 * @returns {Record<string, unknown>}
 */
function rec(v) {
  return v && typeof v === "object" && !Array.isArray(v) ? /** @type {Record<string, unknown>} */ (v) : {};
}

/**
 * @param {unknown} v
 * @returns {string}
 */
function s(v) {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

/**
 * @param {string} title
 * @param {string} text
 * @returns {{pain: number, terms: string[]}}
 */
function score(title, text) {
  const { score: pain, terms } = scoreText(`${title}\n${text}`);
  return { pain, terms };
}

/**
 * Parse a Hacker News (Algolia) search response.
 * @param {unknown} payload
 * @returns {Signal[]}
 */
export function parseHn(payload) {
  const hits = Array.isArray(rec(payload).hits) ? /** @type {unknown[]} */ (rec(payload).hits) : [];
  return hits.flatMap((raw) => {
    const h = rec(raw);
    const id = s(h.objectID);
    if (!/^\d+$/.test(id)) return [];
    const author = s(h.author);
    const title = s(h.title) || s(h.story_title);
    const text = clip(htmlToText(s(h.comment_text) || s(h.story_text)));
    return [
      {
        id: `hn:${id}`,
        source: /** @type {SourceId} */ ("hn"),
        where: "Hacker News",
        url: `https://news.ycombinator.com/item?id=${id}`,
        author,
        authorUrl: /^[\w-]+$/.test(author) ? `https://news.ycombinator.com/user?id=${author}` : "",
        title,
        text,
        date: s(h.created_at).slice(0, 10),
        engagement: typeof h.points === "number" ? h.points : 0,
        ...score(title, text),
      },
    ];
  });
}

/**
 * Parse a Stack Exchange /search/excerpts response.
 * @param {unknown} payload
 * @param {string} siteId
 * @returns {Signal[]}
 */
export function parseSe(payload, siteId) {
  const site = SE_SITES.find((x) => x.id === siteId) ?? SE_SITES[0];
  const items = Array.isArray(rec(payload).items) ? /** @type {unknown[]} */ (rec(payload).items) : [];
  return items.flatMap((raw) => {
    const it = rec(raw);
    const qid = typeof it.question_id === "number" ? it.question_id : 0;
    if (!qid) return [];
    const aid = typeof it.answer_id === "number" ? it.answer_id : 0;
    const title = htmlToText(s(it.title));
    const text = clip(htmlToText(s(it.body) || s(it.excerpt)));
    const created = typeof it.creation_date === "number" ? new Date(it.creation_date * 1000).toISOString().slice(0, 10) : "";
    return [
      {
        id: `se:${site.id}:${aid || qid}`,
        source: /** @type {SourceId} */ ("se"),
        where: site.label,
        url: aid ? `https://${site.host}/a/${aid}` : `https://${site.host}/q/${qid}`,
        author: "",
        authorUrl: "",
        title,
        text,
        date: created,
        engagement: typeof it.score === "number" ? it.score : 0,
        ...score(title, text),
      },
    ];
  });
}

/**
 * Parse a GitHub issue search response.
 * @param {unknown} payload
 * @returns {Signal[]}
 */
export function parseGh(payload) {
  const items = Array.isArray(rec(payload).items) ? /** @type {unknown[]} */ (rec(payload).items) : [];
  return items.flatMap((raw) => {
    const it = rec(raw);
    const url = s(it.html_url);
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/.test(url)) return [];
    const user = rec(it.user);
    const login = s(user.login);
    const title = s(it.title);
    const text = clip(cleanIssueBody(s(it.body)));
    const repo = url.split("/").slice(3, 5).join("/");
    return [
      {
        id: `gh:${url}`,
        source: /** @type {SourceId} */ ("gh"),
        where: `GitHub · ${repo}`,
        url,
        author: login,
        authorUrl: /^[A-Za-z0-9-]+$/.test(login) ? `https://github.com/${login}` : "",
        title,
        text,
        date: s(it.created_at).slice(0, 10),
        engagement: typeof rec(it.reactions).total_count === "number" ? /** @type {number} */ (rec(it.reactions).total_count) : 0,
        ...score(title, text),
      },
    ];
  });
}

/**
 * Dedupe by id and rank: most painful first, then most engaged, then newest.
 * @param {Signal[]} signals
 * @param {{minPain?: number}} [options]
 * @returns {Signal[]}
 */
export function rankSignals(signals, options = {}) {
  const minPain = options.minPain ?? 0;
  /** @type {Map<string, Signal>} */
  const byId = new Map();
  for (const signal of signals) if (!byId.has(signal.id) && (signal.title || signal.text)) byId.set(signal.id, signal);
  return [...byId.values()]
    .filter((x) => x.pain >= minPain)
    .sort((a, b) => b.pain - a.pain || b.engagement - a.engagement || b.date.localeCompare(a.date));
}
