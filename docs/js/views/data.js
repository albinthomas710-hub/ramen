/**
 * My data (#/data): founder profile, the optional Gemini key, export and
 * import, the founder log, and "delete everything".
 */

import { evaluateJourney } from "../journey.js";
import { button, download, el, field, input, link, select, setStatus, statusLine, textarea } from "../render.js";
import { founderLog } from "../report.js";
import { exportWorkspace, parseImport } from "../store.js";
import { REPO_PATTERN, today } from "../workspace.js";
import { COUNTRIES, pageHeader, section } from "./ui.js";

/**
 * @param {import("./ui.js").App} app
 * @returns {HTMLElement}
 */
function profileSection(app) {
  const f = app.ws.founder;
  const name = input({ type: "text", maxlength: 200, value: f.name, autocomplete: "given-name" });
  const company = input({ type: "text", maxlength: 200, value: f.company });
  const oneLiner = textarea({ rows: 2, maxlength: 500, placeholder: "Who has what problem, and what you do about it. Two sentences max." }, f.oneLiner);
  const age = input({ type: "number", min: 10, max: 99, inputmode: "numeric", value: f.age || "" });
  const country = select({}, COUNTRIES, f.country);
  const repo = input({ type: "text", maxlength: 140, value: f.logRepo, placeholder: "your-github-name/build-log" });
  const status = statusLine();
  const save = button("Save profile", () => {
    const repoValue = repo.value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\/$/, "");
    if (repoValue && !REPO_PATTERN.test(repoValue)) return setStatus(status, "Build-log repo must look like owner/repo.", true);
    f.name = name.value.trim();
    f.company = company.value.trim();
    f.oneLiner = oneLiner.value.trim();
    f.age = Math.max(0, Math.min(99, Math.round(Number(age.value) || 0)));
    f.country = country.value;
    f.logRepo = repoValue;
    setStatus(status, app.persist() ? "Saved." : "Your browser refused to save. Export a backup instead.", false);
  }, { class: "primary" });
  return section(
    "Profile",
    el("div", { class: "form-grid" }, field("Your name", name), field("Company or project", company), field("Age", age, "Only used to match programs"), field("Country", country)),
    field("One-liner", oneLiner),
    field("Public build-log repo", repo, "A public GitHub repo where your weekly updates are published"),
    save,
    status,
  );
}

/**
 * @param {import("./ui.js").App} app
 * @returns {HTMLElement}
 */
function keySection(app) {
  const key = input({ type: "password", autocomplete: "off", spellcheck: "false", placeholder: app.store.getKey() ? "A key is saved" : "Paste your Gemini API key", "aria-label": "Gemini API key" });
  const remember = input({ type: "checkbox", checked: app.store.isKeyRemembered() });
  const status = statusLine();
  const save = button("Save key", () => {
    if (!app.store.setKey(key.value, remember.checked)) return setStatus(status, "That doesn't look like an API key.", true);
    key.value = "";
    key.placeholder = "A key is saved";
    setStatus(status, remember.checked ? "Saved on this device." : "Saved for this tab only.");
  }, { class: "primary" });
  const forget = button("Forget key", () => {
    app.store.forgetKey();
    app.store.setSettings({ geminiModel: null });
    key.placeholder = "Paste your Gemini API key";
    setStatus(status, "Key removed.");
  }, { class: "ghost" });
  return section(
    "AI (optional)",
    el("p", {}, "Office hours and the application critic can use Google Gemini with your own free key from ", link("https://aistudio.google.com/api-keys", "Google AI Studio"), ". The key goes only to Google, straight from your browser. Without a key, Copy prompt works with any chat AI."),
    field("Gemini API key", key),
    el("label", { class: "check" }, remember, "Remember on this device (otherwise it is forgotten when you close the tab)"),
    el("div", { class: "row-actions" }, save, forget),
    status,
  );
}

/**
 * @param {import("./ui.js").App} app
 * @returns {HTMLElement}
 */
export function renderData(app) {
  const status = statusLine();
  const file = input({ type: "file", accept: "application/json,.json", "aria-label": "Import a Ramen backup" });
  file.addEventListener("change", async () => {
    const picked = file.files?.[0];
    if (!picked) return;
    try {
      const ws = parseImport(await picked.text());
      if (!globalThis.confirm("Replace everything in this browser with the backup?")) return;
      app.replaceWorkspace(ws);
    } catch (error) {
      setStatus(status, error instanceof Error ? error.message : "Could not import that file.", true);
    }
  });

  const log = () => founderLog(app.ws, evaluateJourney(app.data.journey, app.ws, { applicationQuestions: app.data.questions.length }));

  return el(
    "div",
    {},
    pageHeader("Your data", "Everything stays in this browser", "No account, no server, no tracking. Back it up by exporting a file; move to another device by importing it."),
    profileSection(app),
    section(
      "Founder log",
      el("p", {}, "A proof-of-work document built from everything you logged: journey, interviews, quotes, growth and weekly check-ins. Use it for applications, essays and updates."),
      button("Download founder log", () => download(`founder-log-${today()}.md`, log(), "text/markdown"), { class: "primary" }),
    ),
    section(
      "Backup",
      el(
        "div",
        { class: "row-actions" },
        button("Export backup", () => download(`ramen-backup-${today()}.json`, exportWorkspace(app.ws), "application/json")),
        el("label", { class: "button" }, "Import backup", file),
      ),
      el("p", { class: "hint" }, "Backups never include your API key."),
      status,
    ),
    keySection(app),
    section(
      "Delete everything",
      button("Delete all my Ramen data", () => {
        if (!globalThis.confirm("Delete your workspace, key and settings from this browser? Export a backup first if you want to keep them.")) return;
        app.store.clearAll();
        globalThis.location.reload();
      }, { class: "danger" }),
    ),
  );
}
