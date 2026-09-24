/**
 * Safe DOM builders. Adapted from Hairfire.
 *
 * Community resources, imported workspaces and AI output are all untrusted,
 * so markup is never parsed from strings. The only DOM APIs used are
 * createElement, createTextNode, textContent, setAttribute (with a vetted
 * attribute list) and append. URLs become links only if they are absolute
 * http(s) URLs, and external links open in a new tab without referrer or opener.
 */

const ELLIPSIS = "…";
const LINK_REL = "noopener noreferrer nofollow";
const ALLOWED_ATTRS = new Set([
  "class",
  "id",
  "role",
  "title",
  "lang",
  "hidden",
  "tabindex",
  "type",
  "name",
  "value",
  "for",
  "datetime",
  "open",
  "disabled",
  "placeholder",
  "min",
  "max",
  "step",
  "required",
  "maxlength",
  "rows",
  "autocomplete",
  "spellcheck",
  "checked",
  "selected",
  "inputmode",
  "accept",
  "list",
  "multiple",
  "scope",
  "readonly",
  "size",
]);

/**
 * @typedef {Node | string | number | null | undefined | false | Child[]} Child
 */

/**
 * @typedef {Record<string, string | number | boolean | null | undefined>} Attrs
 */

/**
 * True for attribute names allowed through `el()`: a fixed list plus `aria-*`
 * and `data-*`. Event handlers, `style`, `src` and friends are refused.
 * @param {string} name
 * @returns {boolean}
 */
function isAllowedAttr(name) {
  return ALLOWED_ATTRS.has(name) || /^aria-[a-z]+$/.test(name) || /^data-[a-z][a-z0-9-]*$/.test(name);
}

/**
 * Create an element with attributes and children. Strings become text nodes.
 * `href` is only accepted for in-app routes like "#/library"; use `link()`
 * for external URLs.
 * @param {string} tag
 * @param {Attrs} [attrs]
 * @param {...Child} children
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (name === "href") {
      const hash = String(value);
      if (/^#[\w/-]*$/.test(hash)) node.setAttribute("href", hash);
      continue;
    }
    if (!isAllowedAttr(name)) throw new Error(`Attribute not allowed: ${name}`);
    node.setAttribute(name, value === true ? "" : String(value));
  }
  appendChildren(node, children);
  return node;
}

/**
 * @param {ParentNode} node
 * @param {Child[]} children
 * @returns {void}
 */
function appendChildren(node, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) appendChildren(node, child);
    else if (typeof child === "string" || typeof child === "number") node.append(document.createTextNode(String(child)));
    else node.append(child);
  }
}

/**
 * Replace every child of `node` with `children`.
 * @param {Element} node
 * @param {...Child} children
 * @returns {void}
 */
export function replace(node, ...children) {
  node.replaceChildren();
  appendChildren(node, children);
}

/**
 * The URL, normalised, if it is an absolute http(s) URL; otherwise null.
 * @param {unknown} url
 * @returns {string | null}
 */
export function safeUrl(url) {
  if (typeof url !== "string") return null;
  const candidate = url.trim();
  // Control characters and spaces are never valid in a link we render.
  // eslint-disable-next-line no-control-regex
  if (!candidate || /[\u0000- \u007f]/.test(candidate)) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * The bare host of a URL (without "www."), or "" when it has none.
 * @param {unknown} url
 * @returns {string}
 */
export function domain(url) {
  if (typeof url !== "string") return "";
  try {
    return new URL(url.trim()).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * An external link if the URL is http(s), otherwise plain text in a span.
 * @param {unknown} url
 * @param {string} text
 * @param {string} [className]
 * @returns {HTMLElement}
 */
export function link(url, text, className) {
  const href = safeUrl(url);
  if (!href) return el("span", { class: className }, text);
  const anchor = document.createElement("a");
  anchor.setAttribute("href", href);
  anchor.setAttribute("target", "_blank");
  anchor.setAttribute("rel", LINK_REL);
  anchor.setAttribute("referrerpolicy", "no-referrer");
  if (className) anchor.setAttribute("class", className);
  anchor.textContent = text;
  return anchor;
}

/**
 * Collapse whitespace; cut to at most `limit` chars on a word boundary + "…".
 * @param {unknown} text
 * @param {number} limit
 * @returns {string}
 */
export function truncate(text, limit) {
  const clean = typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit - 1);
  const space = cut.lastIndexOf(" ");
  return `${space > limit * 0.6 ? cut.slice(0, space) : cut}${ELLIPSIS}`;
}

/**
 * A readable date like "24 Sep 2026", or the input when it cannot be parsed.
 * @param {string} iso
 * @returns {string}
 */
export function formatDate(iso) {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return iso;
  return new Date(time).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/**
 * "1 interview" / "3 interviews".
 * @param {number} count
 * @param {string} one
 * @param {string} many
 * @returns {string}
 */
export function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * A button that runs `onClick`.
 * @param {string} text
 * @param {(event: MouseEvent) => void} onClick
 * @param {Attrs} [attrs]
 * @returns {HTMLButtonElement}
 */
export function button(text, onClick, attrs = {}) {
  const node = /** @type {HTMLButtonElement} */ (el("button", { type: "button", ...attrs }, text));
  node.addEventListener("click", onClick);
  return node;
}

/**
 * A labelled form control. `control` is an input, select or textarea.
 * @param {string} labelText
 * @param {HTMLElement} control
 * @param {string} [hint]
 * @returns {HTMLElement}
 */
export function field(labelText, control, hint) {
  return el("label", { class: "field" }, el("span", { class: "field-label" }, labelText), control, hint ? el("span", { class: "hint" }, hint) : null);
}

/**
 * An <input>.
 * @param {Attrs} attrs
 * @returns {HTMLInputElement}
 */
export function input(attrs) {
  return /** @type {HTMLInputElement} */ (el("input", attrs));
}

/**
 * A <textarea> holding `value`.
 * @param {Attrs} attrs
 * @param {string} [value]
 * @returns {HTMLTextAreaElement}
 */
export function textarea(attrs, value = "") {
  const node = /** @type {HTMLTextAreaElement} */ (el("textarea", attrs));
  node.value = value;
  return node;
}

/**
 * A <select> with `[value, label]` options.
 * @param {Attrs} attrs
 * @param {Array<[string, string]>} options
 * @param {string} [selected]
 * @returns {HTMLSelectElement}
 */
export function select(attrs, options, selected) {
  const node = /** @type {HTMLSelectElement} */ (
    el("select", attrs, ...options.map(([value, label]) => el("option", { value, selected: value === selected }, label)))
  );
  return node;
}

/**
 * A small status line ("Saved", errors) that screen readers announce.
 * @returns {HTMLElement}
 */
export function statusLine() {
  return el("p", { class: "status", role: "status", "aria-live": "polite" });
}

/**
 * Show a message in a status line, styled as an error when `isError`.
 * @param {HTMLElement} node
 * @param {string} message
 * @param {boolean} [isError]
 * @returns {void}
 */
export function setStatus(node, message, isError = false) {
  node.textContent = message;
  node.classList.toggle("error", isError);
}

/**
 * Copy text to the clipboard. Resolves to false when the browser refuses.
 * @param {string} text
 * @returns {Promise<boolean>}
 */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Offer `text` to the user as a downloaded file.
 * @param {string} filename
 * @param {string} text
 * @param {string} mime
 * @returns {void}
 */
export function download(filename, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const anchor = document.createElement("a");
  anchor.setAttribute("href", url);
  anchor.setAttribute("download", filename);
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * A progress bar for a 0..1 fraction, with an accessible label.
 * @param {number} fraction
 * @param {string} label
 * @returns {HTMLElement}
 */
export function meter(fraction, label) {
  const pct = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  const bar = el("span", { class: "meter-fill" });
  bar.style.width = `${pct}%`;
  return el("span", { class: "meter", role: "img", "aria-label": `${label}: ${pct}%` }, bar);
}
