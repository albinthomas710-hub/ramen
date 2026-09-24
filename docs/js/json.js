/**
 * Tolerant JSON extraction for AI answers. Chat AIs wrap JSON in code fences
 * or add chatter around it; this finds the first complete object and never
 * throws.
 */

/**
 * The first JSON object in `text`, or null when there is none.
 * @param {unknown} text
 * @returns {Record<string, unknown> | null}
 */
export function extractJsonObject(text) {
  if (typeof text !== "string") return null;
  const unfenced = text.replace(/```(?:json)?/gi, "");
  for (let start = unfenced.indexOf("{"); start !== -1; start = unfenced.indexOf("{", start + 1)) {
    const end = matchingBrace(unfenced, start);
    if (end === -1) return null;
    try {
      const parsed = JSON.parse(unfenced.slice(start, end + 1));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch {
      // Not valid JSON from this brace; try the next one.
    }
  }
  return null;
}

/**
 * Index of the brace that closes the one at `start`, respecting strings.
 * @param {string} text
 * @param {number} start
 * @returns {number}
 */
function matchingBrace(text, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * A trimmed string field, or "" when missing or not a string.
 * @param {Record<string, unknown> | null | undefined} obj
 * @param {string} key
 * @param {number} [limit]
 * @returns {string}
 */
export function stringField(obj, key, limit = 4000) {
  const value = obj ? obj[key] : undefined;
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

/**
 * The string items of an array field (trimmed, non-empty, capped).
 * @param {Record<string, unknown> | null | undefined} obj
 * @param {string} key
 * @param {number} [maxItems]
 * @returns {string[]}
 */
export function stringListField(obj, key, maxItems = 20) {
  const value = obj ? obj[key] : undefined;
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === "string" && item.trim())
    .map((item) => String(item).trim().slice(0, 1000))
    .slice(0, maxItems);
}
