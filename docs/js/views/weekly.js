/**
 * Weekly update (#/weekly): the Monday ritual. Auto-filled numbers, three
 * questions, a streak with freezes, publishing to your GitHub build log and
 * the season thread, and a shareable card.
 */

import { CARD_HEIGHT, CARD_WIDTH, cardModel } from "../card.js";
import { REPO } from "../config.js";
import { mondayOf } from "../dates.js";
import { button, copyText, el, field, input, link, setStatus, statusLine, textarea } from "../render.js";
import { autoFill, buildLogBlankUrl, buildLogFileUrl, discussionUrl, evidenceScore, freezesLeft, seasonOf, streak, toMarkdown, weekInSeason } from "../weekly.js";
import { REPO_PATTERN, emptyUpdate, num, today } from "../workspace.js";
import { empty, pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 * @typedef {import("../workspace.js").WeeklyUpdate} WeeklyUpdate
 */

/**
 * Insert or replace the update for its week, newest first.
 * @param {App} app
 * @param {WeeklyUpdate} u
 * @returns {void}
 */
function upsert(app, u) {
  app.ws.updates = [u, ...app.ws.updates.filter((x) => x.week !== u.week)].sort((a, b) => b.week.localeCompare(a.week));
}

/**
 * `text` cut on a word boundary (with "…") so it fits `maxWidth` pixels in the
 * context's current font. Character limits can't do this: widths vary by font.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string}
 */
function fitWidth(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const words = text.split(" ");
  while (words.length > 1) {
    words.pop();
    const candidate = `${words.join(" ").replace(/[\s,.;:·-]+$/, "")}…`;
    if (ctx.measureText(candidate).width <= maxWidth) return candidate;
  }
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

/**
 * Draw the card on a canvas. Colours are fixed (the image is shared outside
 * the app, so it must not depend on the viewer's theme).
 * @param {HTMLCanvasElement} canvas
 * @param {import("../card.js").CardModel} m
 * @returns {void}
 */
function drawCard(canvas, m) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;
  const textWidth = W - 140;
  ctx.fillStyle = "#f7f2e9";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#b4441b";
  ctx.fillRect(0, 0, 18, H);
  ctx.fillStyle = "#b4441b";
  ctx.font = "600 26px 'IBM Plex Mono', monospace";
  ctx.fillText(m.eyebrow, 70, 90);
  ctx.fillStyle = "#1f1a15";
  ctx.font = "700 60px Fraunces, Georgia, serif";
  ctx.fillText(fitWidth(ctx, m.title, textWidth), 70, 165);
  ctx.fillStyle = "#655c51";
  ctx.font = "400 30px 'IBM Plex Sans', sans-serif";
  ctx.fillText(fitWidth(ctx, m.subtitle, textWidth), 70, 215);
  const colW = (W - 140) / m.stats.length;
  m.stats.forEach((s, i) => {
    const x = 70 + i * colW;
    ctx.fillStyle = "#1f1a15";
    ctx.font = "700 88px Fraunces, Georgia, serif";
    ctx.fillText(s.value, x, 355);
    ctx.fillStyle = "#655c51";
    ctx.font = "500 26px 'IBM Plex Sans', sans-serif";
    ctx.fillText(s.label, x, 395);
  });
  if (m.highlight) {
    ctx.fillStyle = "#1f1a15";
    ctx.font = "italic 400 30px 'IBM Plex Sans', sans-serif";
    ctx.fillText(fitWidth(ctx, m.highlight, textWidth), 70, 480);
  }
  ctx.fillStyle = "#b4441b";
  ctx.font = "600 32px 'IBM Plex Sans', sans-serif";
  ctx.fillText(m.streak, 70, 575);
  ctx.fillStyle = "#655c51";
  ctx.font = "400 22px 'IBM Plex Mono', monospace";
  ctx.fillText(fitWidth(ctx, m.footer, textWidth), 70, 625);
}

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderWeekly(app) {
  const now = today();
  const week = mondayOf(now);
  const draft = autoFill(app.ws, week);
  const s = streak(app.ws.updates, now);
  const freezes = freezesLeft(app.ws.updates, week);
  const saved = app.ws.updates.find((u) => u.week === week);
  const status = statusLine();

  /**
   * @param {string} value
   * @returns {HTMLInputElement}
   */
  const n = (value) => input({ type: "number", min: 0, step: "any", value, inputmode: "decimal" });
  const reach = n(String(draft.reachOuts));
  const convos = n(String(draft.conversations));
  const commits = n(String(draft.commitments));
  const revenue = n(String(draft.revenue));
  const metric = n(String(draft.metricValue));
  const did = textarea({ rows: 3, placeholder: "What you actually did: people reached, conversations, what you shipped" }, draft.did);
  const learned = textarea({ rows: 3, placeholder: "The one thing you learned about users or the market" }, draft.learned);
  const obstacle = textarea({ rows: 2, placeholder: "What's blocking you most?" }, draft.obstacle);
  const goals = [0, 1, 2].map((i) => input({ type: "text", maxlength: 300, value: draft.goals[i] ?? "", placeholder: i === 0 ? "e.g. 20 reach-outs, 5 conversations" : "Another measurable goal (optional)" }));
  const morale = input({ type: "range", min: 1, max: 10, step: 1, value: draft.morale, "aria-label": "Morale" });
  const moraleOut = el("output", {}, `${draft.morale}/10`);
  morale.addEventListener("input", () => {
    moraleOut.textContent = `${morale.value}/10`;
  });

  /** @returns {WeeklyUpdate} */
  const collect = () => ({
    ...draft,
    frozen: false,
    reachOuts: Math.round(num(reach.value)),
    conversations: Math.round(num(convos.value)),
    commitments: Math.round(num(commits.value)),
    revenue: Math.max(0, num(revenue.value)),
    metricValue: Math.max(0, num(metric.value)),
    did: did.value.trim(),
    learned: learned.value.trim(),
    obstacle: obstacle.value.trim(),
    goals: goals.map((g) => g.value.trim()).filter(Boolean),
    morale: Math.round(num(morale.value, 5)),
  });

  const save = button(saved && !saved.frozen ? "Update this week" : "Save this week's update", () => {
    const u = collect();
    if (!u.did && !u.learned && u.reachOuts === 0 && u.conversations === 0) return setStatus(status, "Write at least what you did, even if it was nothing. Honesty is the point.", true);
    upsert(app, u);
    app.commit();
  }, { class: "primary" });

  const freeze =
    !saved && freezes > 0
      ? button(`Use a freeze (${freezes} left this season)`, () => {
          if (!globalThis.confirm("Use a streak freeze for this week? Use them for exams, illness or emergencies.")) return;
          upsert(app, { ...emptyUpdate(week), frozen: true });
          app.commit();
        }, { class: "ghost" })
      : null;

  const eyebrow = seasonOf(week) > 0 ? `Season ${seasonOf(week)} · week ${weekInSeason(week)} of 6` : "Weekly update";
  const header = pageHeader(
    eyebrow,
    s.weeks > 0 ? `🔥 ${s.weeks}-week streak` : "Start your streak",
    "Every Monday: your numbers, what you did, what you learned, and your goals. Posted in public, it keeps you honest and shows accelerators you never stop.",
  );

  const form = section(
    `Week of ${week}`,
    el("p", { class: "hint" }, "Numbers are filled in from your pipeline. Correct them if you logged things elsewhere."),
    el(
      "div",
      { class: "form-grid" },
      field("Reach-outs", reach),
      field("Conversations", convos),
      field("Commitments", commits),
      field("Revenue ($)", revenue),
      field(app.ws.metric.name || "Key metric", metric),
    ),
    field("What did you do?", did),
    field("What did you learn?", learned),
    field("Biggest obstacle", obstacle),
    el("fieldset", { class: "checks" }, el("legend", {}, "Goals for next week (make them checkable)"), goals),
    el("label", { class: "field" }, el("span", { class: "field-label" }, "Morale"), el("span", { class: "slider-row" }, morale, moraleOut)),
    el("div", { class: "row-actions" }, save, freeze),
    status,
  );

  return el("div", {}, header, form, saved && !saved.frozen ? publishSection(app, saved, s.weeks) : null, historySection(app));
}

/**
 * Publish to the build log and the season thread, and the shareable card.
 * @param {App} app
 * @param {WeeklyUpdate} u
 * @param {number} streakWeeks
 * @returns {HTMLElement}
 */
function publishSection(app, u, streakWeeks) {
  const f = app.ws.founder;
  const md = toMarkdown(u, f, app.ws.metric.name);
  const status = statusLine();
  const repoInput = input({ type: "text", maxlength: 140, value: f.logRepo, placeholder: "your-github-name/build-log" });
  const saveRepo = button("Save", () => {
    const value = repoInput.value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\/$/, "");
    if (!REPO_PATTERN.test(value)) return setStatus(status, "Use the form owner/repo, e.g. albin/build-log.", true);
    f.logRepo = value;
    app.commit();
  });

  /**
   * @returns {void}
   */
  const markPublished = () => {
    const current = app.ws.updates.find((x) => x.week === u.week);
    if (current && !current.publishedAt) {
      current.publishedAt = today();
      app.persist();
    }
  };

  const prefilled = f.logRepo ? buildLogFileUrl(f.logRepo, u.week, md) : null;
  const blank = f.logRepo ? buildLogBlankUrl(f.logRepo, u.week) : null;
  const logLink = prefilled ? link(prefilled, "1. Publish to my build log", "button primary") : blank ? link(blank, "1. Open my build log (paste the update)", "button primary") : null;
  logLink?.addEventListener("click", async () => {
    if (!prefilled) await copyText(md);
    markPublished();
  });

  const title = `Week ${weekInSeason(u.week) || u.week}: ${f.name || "founder"}${f.company ? ` (${f.company})` : ""}: ${u.reachOuts} reach-outs, ${u.conversations} conversations, ${u.commitments} commitments`;
  const thread = discussionUrl(REPO, "show-and-tell", title, md);
  const threadLink = thread ? link(thread, "2. Post to the season thread", "button") : null;

  const canvas = /** @type {HTMLCanvasElement} */ (el("canvas", { class: "card-canvas", "aria-label": "Shareable weekly card" }));
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const model = cardModel(u, f, streakWeeks);
  const draw = () => drawCard(canvas, model);
  draw();
  document.fonts?.ready.then(draw).catch(() => {});
  const downloadCard = button("3. Download card (PNG)", () => {
    canvas.toBlob((blob) => {
      if (!blob) return setStatus(status, "Your browser could not create the image.", true);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.setAttribute("href", url);
      a.setAttribute("download", `ramen-week-${u.week}.png`);
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  });

  return section(
    "Publish",
    el("p", {}, `Evidence score this week: ${evidenceScore(u)} (1 per reach-out, 5 per conversation, 15 per commitment, 1 per $10). ${u.publishedAt ? `Published ${u.publishedAt}.` : ""}`),
    f.logRepo
      ? el("p", { class: "hint" }, "Your build log: ", el("a", { href: `#/log/${f.logRepo}` }, `${f.logRepo}`), ". Each update becomes updates/", u.week, ".md in your repo; GitHub asks you to confirm the commit.")
      : el(
          "div",
          {},
          el("p", {}, "Set up your public build log once: create a public GitHub repo (e.g. ", el("code", {}, "build-log"), ") at ", link("https://github.com/new", "github.com/new"), ", then enter it here."),
        ),
    el("div", { class: "form-grid" }, field("Build-log repo", repoInput), el("div", { class: "field end" }, saveRepo)),
    el("div", { class: "row-actions" }, logLink, threadLink, downloadCard, button("Copy markdown", async () => setStatus(status, (await copyText(md)) ? "Copied." : "Copy blocked.", false))),
    status,
    canvas,
    el("p", { class: "hint" }, "Post the card on X or LinkedIn with one sentence about what you learned. Building in public brings you users, peers and luck."),
  );
}

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
function historySection(app) {
  return section(
    `History (${app.ws.updates.length})`,
    app.ws.updates.length === 0
      ? empty("No updates yet. Your first one takes two minutes.")
      : el(
          "ol",
          { class: "log" },
          app.ws.updates.map((u) =>
            el(
              "li",
              { class: "log-item" },
              el("p", { class: "log-head" }, el("strong", {}, `Week of ${u.week}`), u.frozen ? el("span", { class: "badge" }, " freeze") : el("span", { class: "hint" }, ` · score ${evidenceScore(u)} · morale ${u.morale}/10`)),
              u.frozen ? null : el("p", { class: "hint" }, `${u.reachOuts} reach-outs · ${u.conversations} conversations · ${u.commitments} commitments · $${u.revenue}`),
              u.learned ? el("p", {}, el("strong", {}, "Learned: "), u.learned) : null,
              u.goals.length ? el("p", {}, el("strong", {}, "Goals: "), u.goals.join("; ")) : null,
            ),
          ),
        ),
  );
}
