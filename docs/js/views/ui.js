/**
 * Shared view helpers: the App type every view receives, page headers,
 * resource cards and the AI panel (Gemini with the founder's own key, or
 * copy the prompt into any chat AI and paste the answer back).
 */

import { generate, listModels, pickDefaultModel } from "../gemini.js";
import { ProviderError } from "../net.js";
import { button, copyText, el, link, replace, setStatus, statusLine, textarea } from "../render.js";

/**
 * @typedef {import("../workspace.js").Workspace} Workspace
 * @typedef {import("../journey.js").Stage} Stage
 * @typedef {import("../library.js").PublicResource} PublicResource
 * @typedef {import("../library.js").LibraryItem} LibraryItem
 * @typedef {import("../ycapp.js").AppQuestion} AppQuestion
 * @typedef {{journey: Stage[], resources: PublicResource[], questions: AppQuestion[],
 *   opportunities: import("../opportunities.js").Opportunity[], interview: import("../mockinterview.js").InterviewQuestion[]}} AppData
 * @typedef {{
 *   ws: Workspace,
 *   data: AppData,
 *   store: import("../store.js").Store,
 *   persist: () => boolean,
 *   commit: () => void,
 *   replaceWorkspace: (ws: Workspace) => void,
 * }} App
 */

export const STAGE_LABELS = Object.freeze({
  founder: "Founder",
  problem: "Problem",
  users: "Users",
  build: "Build",
  launch: "Launch",
  grow: "Grow",
  apply: "Apply",
});

/**
 * The short label for a stage id.
 * @param {string} id
 * @returns {string}
 */
export function stageLabel(id) {
  return /** @type {Record<string, string>} */ (STAGE_LABELS)[id] ?? id;
}

/**
 * A page header with an eyebrow, a title and a lede paragraph.
 * @param {string} eyebrow
 * @param {string} title
 * @param {string} lede
 * @returns {HTMLElement}
 */
export function pageHeader(eyebrow, title, lede) {
  return el("header", { class: "page-head" }, el("p", { class: "eyebrow" }, eyebrow), el("h1", { tabindex: -1 }, title), el("p", { class: "lede" }, lede));
}

/**
 * A titled section.
 * @param {string} title
 * @param {...import("../render.js").Child} children
 * @returns {HTMLElement}
 */
export function section(title, ...children) {
  return el("section", { class: "block" }, el("h2", {}, title), ...children);
}

/**
 * A card for a library item.
 * @param {LibraryItem} item
 * @param {import("../render.js").Child} [actions]
 * @returns {HTMLElement}
 */
export function resourceCard(item, actions) {
  const badges = [
    el("span", { class: "badge" }, item.type),
    el("span", { class: `badge cost-${item.cost}` }, item.cost),
    item.source === "personal" ? el("span", { class: "badge mine" }, item.submitted ? "yours · proposed" : "yours") : null,
  ];
  return el(
    "article",
    { class: "resource" },
    el("h3", {}, link(item.url, item.title)),
    item.author ? el("p", { class: "byline" }, item.author) : null,
    item.summary ? el("p", {}, item.summary) : null,
    el("p", { class: "badges" }, badges, item.stage.map((s) => el("span", { class: "badge stage" }, stageLabel(s)))),
    actions ? el("div", { class: "row-actions" }, actions) : null,
  );
}

/**
 * The name of the Gemini model to use, discovering and saving one on first use.
 * @param {App} app
 * @param {string} key
 * @returns {Promise<string>}
 */
async function resolveModel(app, key) {
  const saved = app.store.getSettings().geminiModel;
  if (saved) return saved;
  const model = pickDefaultModel(await listModels(key));
  if (!model) throw new ProviderError("Your key has no Gemini model that can write text.", 0);
  app.store.setSettings({ geminiModel: model });
  return model;
}

/**
 * The AI panel. `getPrompt` builds the prompt when needed; `onAnswer`
 * receives raw answer text and returns an error message, or "" on success.
 * @param {App} app
 * @param {{getPrompt: () => string, onAnswer: (text: string) => string, runLabel: string}} options
 * @returns {HTMLElement}
 */
export function aiPanel(app, options) {
  const status = statusLine();
  const answer = textarea({ rows: 5, placeholder: "Paste the AI's full answer here", "aria-label": "AI answer" });
  const hasKey = Boolean(app.store.getKey());

  const run = button(options.runLabel, async () => {
    const key = app.store.getKey();
    if (!key) return setStatus(status, "Add a free Gemini key on the My data page first, or use Copy prompt.", true);
    const prompt = options.getPrompt();
    if (!prompt) return setStatus(status, "Write some answers first.", true);
    run.disabled = true;
    setStatus(status, "Asking Gemini… this usually takes 10-30 seconds.");
    try {
      const model = await resolveModel(app, key);
      const text = await generate(key, model, prompt);
      const problem = options.onAnswer(text);
      setStatus(status, problem || "Done.", Boolean(problem));
    } catch (error) {
      setStatus(status, error instanceof ProviderError ? error.message : "Something went wrong. Try Copy prompt instead.", true);
    } finally {
      run.disabled = false;
    }
  }, { class: "primary" });

  const copy = button("Copy prompt", async () => {
    const prompt = options.getPrompt();
    if (!prompt) return setStatus(status, "Write some answers first.", true);
    const ok = await copyText(prompt);
    setStatus(status, ok ? "Copied. Paste it into ChatGPT, Claude or Gemini, then paste the answer below." : "Your browser blocked copying. Select the prompt below instead.", !ok);
    if (!ok) replace(fallback, textarea({ rows: 6, readonly: true, "aria-label": "Prompt" }, prompt));
  });
  const fallback = el("div");

  const use = button("Use pasted answer", () => {
    if (!answer.value.trim()) return setStatus(status, "Paste the answer first.", true);
    const problem = options.onAnswer(answer.value);
    setStatus(status, problem || "Done.", Boolean(problem));
    if (!problem) answer.value = "";
  });

  return el(
    "div",
    { class: "ai-panel" },
    el("div", { class: "row-actions" }, run, copy),
    hasKey ? null : el("p", { class: "hint" }, "No key yet? Copy prompt works with any free chat AI. Or add a free Gemini key on ", el("a", { href: "#/data" }, "My data"), "."),
    fallback,
    el("details", {}, el("summary", {}, "Paste an answer from another AI"), answer, use),
    status,
  );
}

/**
 * A small "Copy" button that copies `getText()` and reports in `status`.
 * @param {string} labelText
 * @param {() => string} getText
 * @returns {HTMLElement}
 */
export function copyButton(labelText, getText) {
  const status = el("span", { class: "hint", role: "status", "aria-live": "polite" });
  const node = button(labelText, async () => {
    const ok = await copyText(getText());
    status.textContent = ok ? " Copied." : " Copy blocked by the browser.";
  });
  return el("span", {}, node, status);
}

/**
 * An empty-state paragraph.
 * @param {string} text
 * @returns {HTMLElement}
 */
export function empty(text) {
  return el("p", { class: "empty" }, text);
}

/** Country choices for eligibility matching ([ISO code, name]). "XX" = other. */
/** @type {Array<[string, string]>} */
export const COUNTRIES = [
  ["", "Choose…"],
  ["IN", "India"],
  ["US", "United States"],
  ["CA", "Canada"],
  ["GB", "United Kingdom"],
  ["AU", "Australia"],
  ["SG", "Singapore"],
  ["AE", "United Arab Emirates"],
  ["PK", "Pakistan"],
  ["BD", "Bangladesh"],
  ["LK", "Sri Lanka"],
  ["NP", "Nepal"],
  ["ID", "Indonesia"],
  ["PH", "Philippines"],
  ["VN", "Vietnam"],
  ["NG", "Nigeria"],
  ["KE", "Kenya"],
  ["EG", "Egypt"],
  ["ZA", "South Africa"],
  ["BR", "Brazil"],
  ["MX", "Mexico"],
  ["DE", "Germany"],
  ["FR", "France"],
  ["ES", "Spain"],
  ["XX", "Another country"],
];
