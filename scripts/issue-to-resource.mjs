/**
 * GitHub Action step: turn an approved "resource" issue into a resource file.
 *
 * Reads the issue from the event payload (GITHUB_EVENT_PATH), validates it,
 * writes docs/data/resources/<slug>.json, rebuilds the index and writes the
 * slug to GITHUB_OUTPUT. On invalid input it writes the problems to
 * issue-errors.md and exits 1 so the workflow can comment them on the issue.
 */

import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeUrl, parseIssueForm, resourceFromIssue, validateResource } from "../docs/js/library.js";
import { INDEX_FILE, RESOURCES_DIR, ROOT, readResourceFiles, renderIndex } from "./lib.mjs";

const eventPath = process.env.GITHUB_EVENT_PATH;
if (!eventPath) {
  console.error("GITHUB_EVENT_PATH is not set; this script runs inside GitHub Actions.");
  process.exit(2);
}
const event = JSON.parse(readFileSync(eventPath, "utf8"));
const issue = event.issue ?? {};
const createdAt = String(issue.created_at ?? new Date().toISOString()).slice(0, 10);
const fields = parseIssueForm(String(issue.body ?? ""));
const resource = resourceFromIssue(fields, String(issue.title ?? ""), String(issue.user?.login ?? ""), createdAt);
const result = validateResource(resource);

/** @type {string[]} */
const errors = [...result.errors];
if (result.value) {
  if (existsSync(join(RESOURCES_DIR, `${result.value.slug}.json`))) {
    errors.push(`a resource with the slug "${result.value.slug}" already exists; change the title`);
  }
  const url = normalizeUrl(result.value.url);
  const duplicate = readResourceFiles().find(({ data }) => normalizeUrl(String(/** @type {{url?: unknown}} */ (data ?? {}).url ?? "")) === url);
  if (duplicate) errors.push(`this link is already in the library (${duplicate.file})`);
}

if (errors.length > 0 || !result.value) {
  const message = [
    "Thanks for the suggestion! It needs a few fixes before it can be added:",
    "",
    ...errors.map((e) => `- ${e}`),
    "",
    "Edit the issue to fix them, and a maintainer will apply the `approved` label again.",
  ].join("\n");
  writeFileSync(join(ROOT, "issue-errors.md"), message);
  console.error(message);
  process.exit(1);
}

writeFileSync(join(RESOURCES_DIR, `${result.value.slug}.json`), `${JSON.stringify(result.value, null, 2)}\n`);
/** @type {import("../docs/js/library.js").PublicResource[]} */
const all = [];
for (const { data } of readResourceFiles()) {
  const valid = validateResource(data).value;
  if (valid) all.push(valid);
}
writeFileSync(INDEX_FILE, renderIndex(all));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `slug=${result.value.slug}\n`);
console.log(`Added ${result.value.slug}`);
