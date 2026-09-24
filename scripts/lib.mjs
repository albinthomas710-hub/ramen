/**
 * Shared helpers for the data scripts: read the resource and opportunity
 * files and render the index files the app loads.
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const DATA_DIR = join(ROOT, "docs", "data");
export const RESOURCES_DIR = join(DATA_DIR, "resources");
export const INDEX_FILE = join(DATA_DIR, "resources.index.json");
export const OPPORTUNITIES_DIR = join(DATA_DIR, "opportunities");
export const OPPORTUNITIES_INDEX_FILE = join(DATA_DIR, "opportunities.index.json");

/**
 * Every resource file with its parsed JSON, or the parse error.
 * @returns {Array<{file: string, data: unknown, error: string}>}
 */
export function readResourceFiles() {
  return readdirSync(RESOURCES_DIR)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((file) => {
      try {
        return { file, data: JSON.parse(readFileSync(join(RESOURCES_DIR, file), "utf8")), error: "" };
      } catch (error) {
        return { file, data: null, error: error instanceof Error ? error.message : String(error) };
      }
    });
}

/**
 * The index file contents: resources sorted by title, stable output.
 * @param {Array<{title: string}>} resources
 * @returns {string}
 */
export function renderIndex(resources) {
  const sorted = [...resources].sort((a, b) => a.title.localeCompare(b.title, "en"));
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

/**
 * Every opportunity file, parsed, sorted by file name.
 * @returns {Array<{file: string, data: unknown, error: string}>}
 */
export function readOpportunityFiles() {
  return readdirSync(OPPORTUNITIES_DIR)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((file) => {
      try {
        return { file, data: JSON.parse(readFileSync(join(OPPORTUNITIES_DIR, file), "utf8")), error: "" };
      } catch (error) {
        return { file, data: null, error: error instanceof Error ? error.message : String(error) };
      }
    });
}

/**
 * The opportunity index: sorted by name, stable output.
 * @param {Array<{name: string}>} opportunities
 * @returns {string}
 */
export function renderOpportunityIndex(opportunities) {
  const sorted = [...opportunities].sort((a, b) => a.name.localeCompare(b.name, "en"));
  return `${JSON.stringify(sorted, null, 2)}\n`;
}
