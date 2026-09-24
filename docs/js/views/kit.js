/**
 * Founder Agent Kit (#/kit): copyable instructions for building an MVP with
 * AI coding agents (Claude Code, Antigravity, Cursor) plus gstack.
 */

import { GSTACK_URL, REPO_URL } from "../config.js";
import { el, link, textarea } from "../render.js";
import { copyButton, pageHeader, section } from "./ui.js";

export const GSTACK_INSTALL =
  "git clone --single-branch --depth 1 https://github.com/garrytan/gstack.git ~/.claude/skills/gstack && cd ~/.claude/skills/gstack && ./setup";

/**
 * The CLAUDE.md / AGENTS.md template for an MVP repository.
 * @param {{company: string, oneLiner: string}} founder
 * @returns {string}
 */
export function agentFile(founder) {
  return [
    `# ${founder.company || "My startup"}: instructions for AI coding agents`,
    "",
    founder.oneLiner ? `What we are building: ${founder.oneLiner}` : "What we are building: [one sentence: who has what problem, and what v1 does about it]",
    "",
    "## Rules",
    "- Build the narrowest version a real user can get value from this week. Say no to everything else.",
    "- Prefer boring, free, maintainable tools. A solo founder must be able to fix any part at 2am.",
    "- No paid services without asking. Use free tiers (GitHub Pages, Cloudflare Pages, Supabase, Gemini free API).",
    "- Never commit secrets. Keys go in environment variables or the user's browser, never in the repo.",
    "- Validate all input, escape all output, use parameterized queries.",
    "- Write tests for business logic. Run the linters and tests before saying something is done.",
    "- Explain what you changed in plain English, briefly.",
    "",
    "## Workflow (gstack)",
    "1. /office-hours: pressure-test the problem and the wedge before writing code.",
    "2. /plan-ceo-review, then /plan-eng-review: cut scope, lock the architecture and tests.",
    "3. Build in small steps; commit after each working step.",
    "4. /review: find bugs that pass CI but break in production.",
    "5. /qa on the running app: click through real flows in a browser.",
    "6. /ship: tests, then a pull request.",
    "",
    "## Definition of done",
    "- A real user can use it without us in the room.",
    "- We log our one key metric every week.",
    "",
  ].join("\n");
}

/**
 * @param {import("./ui.js").App} app
 * @returns {HTMLElement}
 */
export function renderKit(app) {
  const file = agentFile(app.ws.founder);
  return el(
    "div",
    {},
    pageHeader(
      "Build",
      "Founder agent kit",
      "A solo founder with AI coding agents can ship what used to take a team. This kit gives your agent the right rules and your week the right order.",
    ),
    section(
      "1. Install gstack",
      el("p", {}, link(GSTACK_URL, "gstack"), " is Garry Tan's open-source set of Claude Code skills: a YC office-hours partner, CEO and engineering plan reviewers, a code reviewer, a QA lead with a real browser, and a release engineer. It needs Git and Bun (plus Node on Windows)."),
      el("pre", {}, el("code", {}, GSTACK_INSTALL)),
      copyButton("Copy install command", () => GSTACK_INSTALL),
      el("p", { class: "hint" }, "Using Cursor, Codex or another agent? Run ./setup --host <name>. gstack supports about ten agents."),
    ),
    section(
      "2. Drop this file into your repo",
      el("p", {}, "Save it as CLAUDE.md (Claude Code) or AGENTS.md (Antigravity, Cursor, Codex and most other agents). It uses your company name and one-liner from My data."),
      textarea({ rows: 18, readonly: true, "aria-label": "Agent instructions file" }, file),
      copyButton("Copy file", () => file),
    ),
    section(
      "3. Run the loop every week",
      el(
        "ol",
        {},
        el("li", {}, "Monday: log last week's metric on ", el("a", { href: "#/growth" }, "Growth"), " and do your ", el("a", { href: "#/weekly" }, "weekly check-in"), "."),
        el("li", {}, "Talk to at least three users. Log them in ", el("a", { href: "#/interviews" }, "Talk to users"), "."),
        el("li", {}, "Build only what those conversations asked for, with the gstack workflow above."),
        el("li", {}, "Ship before Friday. Unshipped work teaches you nothing."),
      ),
    ),
    el("p", { class: "credit" }, "Ramen itself was planned with gstack and is open source: ", link(REPO_URL, "read the code"), "."),
  );
}
