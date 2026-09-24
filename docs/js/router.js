/**
 * Hash routing: "#/radar" -> {name: "radar", param: ""},
 * "#/stage/users" -> {name: "stage", param: "users"},
 * "#/log/owner/repo" -> {name: "log", param: "owner/repo"},
 * "#/radar/late-invoices" -> {name: "radar", param: "late-invoices"} (auto-search),
 * "#/demo/pipeline" -> {name: "demo", param: "pipeline"} (load demo data, then go there).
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
  "demo",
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
  if (name === "demo") return { name, param: ROUTE_NAMES.includes(param) && param !== "demo" ? param : "home" };
  if (name === "radar") return { name, param: /^[a-z0-9-]{1,60}$/i.test(param) ? param.toLowerCase() : "" };
  if (name === "stage" || name === "lead" || name === "outreach") {
    return { name, param: /^[A-Za-z0-9-]{1,64}$/.test(param) ? param : "" };
  }
  return { name, param: "" };
}
