/**
 * Rebuild docs/data/resources.index.json and docs/data/opportunities.index.json
 * from the per-item JSON files. Refuses to write when any resource is invalid.
 */

import { writeFileSync } from "node:fs";
import { validateResource } from "../docs/js/library.js";
import { INDEX_FILE, OPPORTUNITIES_INDEX_FILE, readOpportunityFiles, readResourceFiles, renderIndex, renderOpportunityIndex } from "./lib.mjs";

/** @type {import("../docs/js/library.js").PublicResource[]} */
const valid = [];
let failed = false;
for (const { file, data, error } of readResourceFiles()) {
  const result = error ? { ok: false, errors: [error], value: null } : validateResource(data);
  if (!result.value) {
    failed = true;
    console.error(`${file}: ${result.errors.join("; ")}`);
    continue;
  }
  valid.push(result.value);
}
if (failed) process.exit(1);
writeFileSync(INDEX_FILE, renderIndex(valid));
const opportunities = readOpportunityFiles().map(({ data }) => /** @type {{name: string}} */ (data));
writeFileSync(OPPORTUNITIES_INDEX_FILE, renderOpportunityIndex(opportunities));
console.log(`Wrote ${valid.length} resources and ${opportunities.length} opportunities to the index files`);
