/**
 * Hash routing: "#/library" -> {name: "library", param: ""},
 * "#/stage/users" -> {name: "stage", param: "users"}.
 */

export const ROUTE_NAMES = Object.freeze([
  "home",
  "stage",
  "library",
  "ideas",
  "office-hours",
  "interviews",
  "growth",
  "weekly",
  "apply",
  "accelerators",
  "kit",
  "data",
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
  const [name = "", param = ""] = path.split("/");
  if (!name) return { name: "home", param: "" };
  if (!ROUTE_NAMES.includes(name)) return { name: "home", param: "" };
  if (name === "stage") return { name, param: /^[a-z0-9-]{1,40}$/.test(param) ? param : "" };
  return { name, param: "" };
}
