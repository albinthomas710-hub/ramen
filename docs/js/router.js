/**
 * Hash routing: "#/radar" -> {name: "radar", param: ""},
 * "#/stage/users" -> {name: "stage", param: "users"},
 * "#/log/owner/repo" -> {name: "log", param: "owner/repo"}.
 */

export const ROUTE_NAMES = Object.freeze([
  "home",
  "radar",
  "pipeline",
  "lead",
  "outreach",
  "weekly",
  "partner",
  "journey",
  "stage",
  "library",
  "ideas",
  "growth",
  "opportunities",
  "apply",
  "kit",
  "data",
  "log",
]);

/**
 * @typedef {{name: string, param: string}} Route
 */

/**
 * Parse a location hash. Unknown routes fall back to "home".
 * @param {string} hash
 * @returns {Route}
 */
export function parseRoute(hash) {
  const path = String(hash ?? "").replace(/^#\/?/, "").split(/[?#]/)[0];
  const [name = "", ...rest] = path.split("/");
  if (!name || !ROUTE_NAMES.includes(name)) return { name: "home", param: "" };
  if (name === "log") {
    const repo = rest.slice(0, 2).join("/");
    return { name, param: /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(repo) ? repo : "" };
  }
  const param = rest[0] ?? "";
  if (name === "stage" || name === "lead" || name === "outreach") {
    return { name, param: /^[A-Za-z0-9-]{1,64}$/.test(param) ? param : "" };
  }
  return { name, param: "" };
}
