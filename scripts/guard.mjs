/**
 * Security guard: the web app must never parse markup from strings or
 * evaluate code, and index.html must stay free of inline scripts and event
 * handlers (the CSP forbids them too).
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "./lib.mjs";

const FORBIDDEN = /\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\s*\(|new Function)\b/;

/**
 * @param {string} dir
 * @returns {string[]}
 */
function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return path.endsWith(".js") ? [path] : [];
  });
}

/** @type {string[]} */
const hits = [];
for (const file of walk(join(ROOT, "docs", "js"))) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (FORBIDDEN.test(line)) hits.push(`${relative(ROOT, file)}:${i + 1}: ${line.trim()}`);
    });
}
const html = readFileSync(join(ROOT, "docs", "index.html"), "utf8");
if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) hits.push("docs/index.html: inline <script> is not allowed");
if (/\son[a-z]+\s*=/i.test(html)) hits.push("docs/index.html: inline event handlers are not allowed");
if (/\sstyle\s*=/i.test(html)) hits.push("docs/index.html: inline style attributes are not allowed");

if (hits.length > 0) {
  for (const hit of hits) console.error(`✗ ${hit}`);
  process.exit(1);
}
console.log("✓ no unsafe DOM, eval or inline script APIs");
