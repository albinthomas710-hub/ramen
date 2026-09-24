/**
 * The Resource Library: public (community) resources, the founder's personal
 * resources, validation, search and the "make public" contribution flow.
 *
 * Public resources are one JSON file each in docs/data/resources/. They reach
 * the repo through a GitHub issue form, so the same field list drives the
 * prefilled issue URL here and the parser in scripts/issue-to-resource.mjs.
 */

import { COSTS, RESOURCE_TYPES, STAGE_IDS, isoDate, pick, str } from "./workspace.js";

export const SUMMARY_MIN = 20;
export const SUMMARY_MAX = 280;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TAG_PATTERN = /^[a-z0-9][a-z0-9-]{0,29}$/;
export const HANDLE_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const NO_RESPONSE = "_No response_";

/**
 * Issue form fields, in form order. `id` is the issue-form field id (used for
 * prefilling) and `label` is the heading GitHub writes into the issue body.
 * The title field is `resource_title` because `title` is GitHub's own
 * query parameter for the issue title.
 */
export const ISSUE_FIELDS = Object.freeze([
  { id: "resource_title", label: "Title" },
  { id: "url", label: "Link" },
  { id: "author", label: "Author or organisation" },
  { id: "stage", label: "Stages" },
  { id: "type", label: "Type" },
  { id: "cost", label: "Cost" },
  { id: "summary", label: "Why founders should read or use it" },
  { id: "tags", label: "Tags" },
]);

/**
 * @typedef {{slug: string, title: string, url: string, author: string, stage: string[], type: string,
 *   cost: string, summary: string, tags: string[], addedBy: string, addedAt: string}} PublicResource
 * @typedef {{key: string, title: string, url: string, author: string, stage: string[], type: string,
 *   cost: string, summary: string, tags: string[], source: "public" | "personal", submitted: boolean}} LibraryItem
 * @typedef {{query?: string, stage?: string, type?: string, cost?: string, source?: string}} LibraryFilter
 */

/**
 * A URL-safe slug from a title.
 * @param {string} title
 * @returns {string}
 */
export function slugify(title) {
  return str(title, 200)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/**
 * True for absolute https URLs without credentials.
 * @param {string} url
 * @returns {boolean}
 */
export function isHttpsUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

/**
 * Validate a public resource record. Returns the cleaned value when valid.
 * @param {unknown} raw
 * @returns {{ok: boolean, errors: string[], value: PublicResource | null}}
 */
export function validateResource(raw) {
  /** @type {string[]} */
  const errors = [];
  const data = raw && typeof raw === "object" && !Array.isArray(raw) ? /** @type {Record<string, unknown>} */ (raw) : {};
  const allowed = new Set(["slug", "title", "url", "author", "stage", "type", "cost", "summary", "tags", "addedBy", "addedAt"]);
  for (const key of Object.keys(data)) if (!allowed.has(key)) errors.push(`unknown field "${key}"`);

  const value = {
    slug: str(data.slug, 200),
    title: str(data.title, 500),
    url: str(data.url, 2000),
    author: str(data.author, 500),
    stage: Array.isArray(data.stage) ? data.stage.map((s) => str(s, 40)) : [],
    type: str(data.type, 40),
    cost: str(data.cost, 40),
    summary: str(data.summary, 2000),
    tags: Array.isArray(data.tags) ? data.tags.map((t) => str(t, 60)) : [],
    addedBy: str(data.addedBy, 60),
    addedAt: str(data.addedAt, 40),
  };

  if (!SLUG_PATTERN.test(value.slug) || value.slug.length > 80) errors.push("slug must be lowercase words joined by hyphens, at most 80 chars");
  if (value.title.length < 3 || value.title.length > 140) errors.push("title must be 3-140 characters");
  if (!isHttpsUrl(value.url)) errors.push("url must be an https link");
  if (value.author.length < 2 || value.author.length > 100) errors.push("author must be 2-100 characters");
  if (value.stage.length === 0 || value.stage.some((s) => !STAGE_IDS.includes(s))) {
    errors.push(`stage must list one or more of: ${STAGE_IDS.join(", ")}`);
  }
  if (!RESOURCE_TYPES.includes(value.type)) errors.push(`type must be one of: ${RESOURCE_TYPES.join(", ")}`);
  if (!COSTS.includes(value.cost)) errors.push(`cost must be one of: ${COSTS.join(", ")}`);
  if (value.summary.length < SUMMARY_MIN || value.summary.length > SUMMARY_MAX) {
    errors.push(`summary must be ${SUMMARY_MIN}-${SUMMARY_MAX} characters, in your own words`);
  }
  if (value.tags.length > 8 || value.tags.some((t) => !TAG_PATTERN.test(t))) {
    errors.push("tags: at most 8, lowercase letters, digits and hyphens");
  }
  if (!HANDLE_PATTERN.test(value.addedBy)) errors.push("addedBy must be a GitHub username");
  if (isoDate(value.addedAt) !== value.addedAt) errors.push("addedAt must be a YYYY-MM-DD date");

  if (errors.length > 0) return { ok: false, errors, value: null };
  return { ok: true, errors, value: { ...value, stage: [...new Set(value.stage)], tags: [...new Set(value.tags)] } };
}

/**
 * Turn public and personal resources into one list of library items.
 * Personal items whose URL is already public are dropped (the public entry wins).
 * @param {PublicResource[]} publicResources
 * @param {import("./workspace.js").PersonalResource[]} personal
 * @returns {LibraryItem[]}
 */
export function toLibraryItems(publicResources, personal) {
  const publicUrls = new Set(publicResources.map((r) => normalizeUrl(r.url)));
  /** @type {LibraryItem[]} */
  const items = publicResources.map((r) => ({
    key: `public:${r.slug}`,
    title: r.title,
    url: r.url,
    author: r.author,
    stage: r.stage,
    type: r.type,
    cost: r.cost,
    summary: r.summary,
    tags: r.tags,
    source: "public",
    submitted: false,
  }));
  for (const r of personal) {
    if (publicUrls.has(normalizeUrl(r.url))) continue;
    items.push({
      key: `personal:${r.id}`,
      title: r.title,
      url: r.url,
      author: "",
      stage: r.stage,
      type: r.type,
      cost: r.cost,
      summary: r.note,
      tags: r.tags,
      source: "personal",
      submitted: Boolean(r.submittedAt),
    });
  }
  return items;
}

/**
 * Lowercased URL without trailing slash, fragment or "www.", for duplicate checks.
 * @param {string} url
 * @returns {string}
 */
export function normalizeUrl(url) {
  try {
    const parsed = new URL(url.trim());
    parsed.hash = "";
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    return `${host}${parsed.pathname.replace(/\/+$/, "")}${parsed.search}`.toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

/**
 * Filter library items. The query matches title, author, summary and tags;
 * every word must match somewhere.
 * @param {LibraryItem[]} items
 * @param {LibraryFilter} filter
 * @returns {LibraryItem[]}
 */
export function filterItems(items, filter) {
  const words = str(filter.query, 200).toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (filter.stage && !item.stage.includes(filter.stage)) return false;
    if (filter.type && item.type !== filter.type) return false;
    if (filter.cost && item.cost !== filter.cost) return false;
    if (filter.source && item.source !== filter.source) return false;
    if (words.length === 0) return true;
    const haystack = [item.title, item.author, item.summary, ...item.tags].join(" ").toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}

/**
 * The "new issue" URL that proposes a personal resource to the public library.
 * Prefill values are the founder's own resource, which they chose to publish.
 * @param {string} repo "owner/name"
 * @param {import("./workspace.js").PersonalResource} resource
 * @returns {string}
 */
export function buildIssueUrl(repo, resource) {
  const params = new URLSearchParams({
    template: "resource.yml",
    title: `[Resource] ${resource.title}`.slice(0, 200),
    labels: "resource",
  });
  params.set("resource_title", resource.title);
  params.set("url", resource.url);
  params.set("stage", pick(resource.stage, STAGE_IDS).join(", "));
  params.set("type", resource.type);
  params.set("cost", resource.cost);
  params.set("summary", resource.note.slice(0, SUMMARY_MAX));
  params.set("tags", resource.tags.join(", "));
  return `https://github.com/${repo}/issues/new?${params.toString()}`;
}

/**
 * Parse the markdown body GitHub writes for an issue form into field values.
 * Unanswered fields ("_No response_") come back as "".
 * @param {string} body
 * @returns {Record<string, string>}
 */
export function parseIssueForm(body) {
  /** @type {Record<string, string>} */
  const out = {};
  const byLabel = new Map(ISSUE_FIELDS.map((f) => [f.label.toLowerCase(), f.id]));
  const sections = String(body ?? "").replace(/\r\n/g, "\n").split(/^###\s+/m).slice(1);
  for (const section of sections) {
    const newline = section.indexOf("\n");
    const heading = (newline === -1 ? section : section.slice(0, newline)).trim().toLowerCase();
    const id = byLabel.get(heading);
    if (!id) continue;
    const text = newline === -1 ? "" : section.slice(newline + 1).trim();
    out[id] = text === NO_RESPONSE ? "" : text;
  }
  return out;
}

/**
 * Split "a, b; c" into trimmed lowercase items.
 * @param {string} text
 * @returns {string[]}
 */
export function splitList(text) {
  return String(text ?? "")
    .split(/[,;\n]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Build a public resource from issue-form fields plus the issue author/date.
 * The result still has to pass `validateResource`.
 * @param {Record<string, string>} fields
 * @param {string} issueTitle
 * @param {string} addedBy GitHub username of the issue author
 * @param {string} addedAt YYYY-MM-DD
 * @returns {Record<string, unknown>}
 */
export function resourceFromIssue(fields, issueTitle, addedBy, addedAt) {
  const title = (fields.resource_title || issueTitle.replace(/^\[resource\]\s*/i, "")).trim();
  return {
    slug: slugify(title),
    title,
    url: (fields.url ?? "").trim(),
    author: (fields.author ?? "").trim(),
    stage: splitList(fields.stage ?? ""),
    type: (fields.type ?? "").trim().toLowerCase(),
    cost: (fields.cost ?? "").trim().toLowerCase(),
    summary: (fields.summary ?? "").replace(/\s+/g, " ").trim(),
    tags: splitList(fields.tags ?? "").map((t) => t.replace(/\s+/g, "-")),
    addedBy,
    addedAt,
  };
}
