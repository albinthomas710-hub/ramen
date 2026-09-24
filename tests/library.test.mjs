import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildIssueUrl,
  filterItems,
  normalizeUrl,
  parseIssueForm,
  resourceFromIssue,
  slugify,
  toLibraryItems,
  validateResource,
} from "../docs/js/library.js";

const good = {
  slug: "how-to-get-startup-ideas",
  title: "How to Get Startup Ideas",
  url: "https://paulgraham.com/startupideas.html",
  author: "Paul Graham",
  stage: ["problem"],
  type: "essay",
  cost: "free",
  summary: "The best ideas come from noticing problems in your own life, not from brainstorming sessions.",
  tags: ["ideas", "pg"],
  addedBy: "ramen",
  addedAt: "2026-09-24",
};

/** @type {import("../docs/js/workspace.js").PersonalResource} */
const personal = {
  id: "p1",
  title: "My notes",
  url: "https://example.com/notes",
  note: "A great checklist for cold emails that got me 10 replies.",
  stage: ["users"],
  type: "template",
  cost: "free",
  tags: ["email"],
  addedAt: "2026-09-24",
  submittedAt: "",
};

test("validateResource accepts a good resource", () => {
  const result = validateResource(good);
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test("validateResource rejects bad fields with readable errors", () => {
  const result = validateResource({ ...good, url: "http://x.com", stage: ["moon"], type: "meme", extra: 1, summary: "short" });
  assert.equal(result.ok, false);
  for (const word of ["https", "stage", "type", "unknown field", "summary"]) {
    assert.ok(
      result.errors.some((e) => e.includes(word)),
      `expected an error about ${word}`,
    );
  }
});

test("validateResource rejects javascript: and credentialed URLs", () => {
  assert.equal(validateResource({ ...good, url: "javascript:alert(1)" }).ok, false);
  assert.equal(validateResource({ ...good, url: "https://user:pw@example.com" }).ok, false);
});

test("slugify makes url-safe slugs", () => {
  assert.equal(slugify("Do Things That Don't Scale!"), "do-things-that-don-t-scale");
  assert.equal(slugify("Café Société"), "cafe-societe");
});

test("toLibraryItems merges and drops personal duplicates of public URLs", () => {
  const dup = { ...personal, id: "p2", url: "https://www.paulgraham.com/startupideas.html/" };
  const items = toLibraryItems([good], [personal, dup]);
  assert.equal(items.length, 2);
  assert.equal(items[1].source, "personal");
});

test("normalizeUrl ignores www, trailing slash, fragment and case", () => {
  assert.equal(normalizeUrl("https://www.Example.com/A/#x"), normalizeUrl("https://example.com/a"));
});

test("filterItems matches every query word and each filter", () => {
  const items = toLibraryItems([good], [personal]);
  assert.equal(filterItems(items, { query: "startup ideas" }).length, 1);
  assert.equal(filterItems(items, { query: "cold emails" }).length, 1);
  assert.equal(filterItems(items, { stage: "users" }).length, 1);
  assert.equal(filterItems(items, { source: "public" }).length, 1);
  assert.equal(filterItems(items, { type: "essay", cost: "paid" }).length, 0);
});

test("the issue URL prefills the form and round-trips through the parser", () => {
  const url = new URL(buildIssueUrl("owner/repo", personal));
  assert.equal(url.origin + url.pathname, "https://github.com/owner/repo/issues/new");
  assert.equal(url.searchParams.get("template"), "resource.yml");
  assert.equal(url.searchParams.get("resource_title"), "My notes");
  assert.equal(url.searchParams.get("title"), "[Resource] My notes");
  assert.equal(url.searchParams.get("stage"), "users");

  const body = [
    "### Title",
    "",
    "My notes",
    "",
    "### Link",
    "",
    "https://example.com/notes",
    "",
    "### Author or organisation",
    "",
    "Jane Doe",
    "",
    "### Stages",
    "",
    "users, Launch",
    "",
    "### Type",
    "",
    "Template",
    "",
    "### Cost",
    "",
    "free",
    "",
    "### Why founders should read or use it",
    "",
    url.searchParams.get("summary"),
    "",
    "### Tags",
    "",
    "_No response_",
  ].join("\r\n");
  const fields = parseIssueForm(body);
  assert.equal(fields.tags, "");
  const resource = resourceFromIssue(fields, "[Resource] My notes", "jane", "2026-09-24");
  const result = validateResource(resource);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.value?.stage, ["users", "launch"]);
  assert.equal(result.value?.type, "template");
  assert.equal(result.value?.slug, "my-notes");
});
