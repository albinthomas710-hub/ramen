/**
 * AI partner (#/partner): three ways to get pushed, all grounded in what you
 * logged. Weekly review, office hours, and a 10-minute mock YC interview.
 */

import { chat, listModels, pickDefaultModel } from "../gemini.js";
import {
  INTERVIEW_MS,
  addAnswer,
  chatTurns,
  idleInterview,
  interviewerPrompt,
  nextPartnerTurn,
  parseScore,
  remainingMs,
  scorePrompt,
  selfCheck,
  selfRunningPrompt,
  startInterview,
  transcript,
} from "../mockinterview.js";
import { ProviderError } from "../net.js";
import { memoryBrief, parseWeeklyReview, weeklyReviewPrompt } from "../partner.js";
import { button, copyText, download, el, replace, setStatus, statusLine, textarea } from "../render.js";
import { newId, today } from "../workspace.js";
import { renderOfficeHours } from "./officehours.js";
import { aiPanel, copyButton, empty, pageHeader, section } from "./ui.js";

/**
 * @typedef {import("./ui.js").App} App
 * @typedef {import("../mockinterview.js").InterviewState} InterviewState
 * @typedef {import("../mockinterview.js").InterviewScore} InterviewScore
 * @typedef {import("../partner.js").WeeklyReview} WeeklyReview
 */

/** Tab and interview state survive re-renders in this tab. */
/** @type {{tab: string, review: WeeklyReview | null, interview: InterviewState, score: InterviewScore | null, timer: ReturnType<typeof setInterval> | undefined, thinking: boolean}} */
const state = { tab: "interview", review: null, interview: idleInterview(), score: null, timer: undefined, thinking: false };

const TABS = Object.freeze([
  ["interview", "Mock YC interview"],
  ["review", "Weekly review"],
  ["office", "Office hours"],
]);

/**
 * @param {App} app
 * @param {string} key
 * @returns {Promise<string>}
 */
async function model(app, key) {
  const saved = app.store.getSettings().geminiModel;
  if (saved) return saved;
  const picked = pickDefaultModel(await listModels(key));
  if (!picked) throw new ProviderError("Your key has no Gemini model that can write text.", 0);
  app.store.setSettings({ geminiModel: picked });
  return picked;
}

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
export function renderPartner(app) {
  // Clear any interview timer from a previous render unconditionally: interviewTab()
  // only runs for the "interview" tab, so switching away while the timer is running
  // would otherwise leave it ticking against a detached clock element.
  globalThis.clearInterval(state.timer);
  const tabs = el(
    "div",
    { class: "tabs", role: "tablist" },
    TABS.map(([id, label]) =>
      button(label, () => {
        state.tab = id;
        app.commit();
      }, { role: "tab", "aria-selected": state.tab === id ? "true" : "false", class: state.tab === id ? "tab active" : "tab" }),
    ),
  );
  const body = state.tab === "review" ? reviewTab(app) : state.tab === "office" ? renderOfficeHours(app) : interviewTab(app);
  return el(
    "div",
    {},
    pageHeader("AI partner", "Get pushed like a YC partner would", "Every conversation starts from your real numbers: reach-outs, conversations, commitments, weekly goals. Use your free Gemini key, or copy the prompt into any chat AI."),
    tabs,
    body,
  );
}

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
function reviewTab(app) {
  const out = el("div");
  const show = () => {
    const r = state.review;
    if (!r) return replace(out);
    replace(
      out,
      el(
        "div",
        { class: "diagnosis" },
        el("p", { class: "verdict" }, r.verdict),
        r.kept.length ? el("p", {}, el("strong", {}, "Kept: "), r.kept.join("; ")) : null,
        r.missed.length ? el("p", {}, el("strong", {}, "Missed: "), r.missed.join("; ")) : null,
        r.focus ? el("p", {}, el("strong", {}, "Bottleneck: "), r.focus) : null,
        r.oneThing ? el("p", { class: "assignment" }, el("strong", {}, "Next week's one goal: "), r.oneThing) : null,
      ),
    );
  };
  show();
  return section(
    "Weekly review",
    el("p", {}, "Your partner compares last week's goals with what your pipeline shows you actually did, then gives you one measurable goal."),
    app.ws.updates.length === 0 ? el("p", { class: "callout grade-slow" }, "Post a weekly update first so there's something to review.") : null,
    aiPanel(app, {
      runLabel: "Review my week",
      getPrompt: () => weeklyReviewPrompt(app.ws),
      onAnswer: (text) => {
        const r = parseWeeklyReview(text);
        if (!r) return "Couldn't find a review in that answer.";
        state.review = r;
        show();
        return "";
      },
    }),
    out,
  );
}

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
function interviewTab(app) {
  const questions = app.data.interview;
  const brief = memoryBrief(app.ws);
  const hasKey = Boolean(app.store.getKey());
  const status = statusLine();
  const clock = el("p", { class: "clock", role: "timer", "aria-live": "off" });

  const tick = () => {
    if (!clock.isConnected && state.interview.status === "running" && remainingMs(state.interview, Date.now()) > 0) return;
    const ms = remainingMs(state.interview, Date.now());
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    clock.textContent = `${m}:${String(s).padStart(2, "0")} left`;
    if (state.interview.status === "running" && ms === 0) {
      state.interview = { ...state.interview, status: "done" };
      globalThis.clearInterval(state.timer);
      app.commit();
    }
  };

  const convo = el(
    "ol",
    { class: "transcript" },
    state.interview.turns.map((t) => el("li", { class: t.role }, el("span", { class: "who" }, t.role === "partner" ? "Partner" : "You"), el("span", {}, t.text))),
  );

  if (state.interview.status === "idle") {
    return section(
      "10-minute mock interview",
      el(
        "p",
        {},
        "YC interviews are 10 minutes on video with 2-3 partners. The first question is usually 'What are you working on?', then fast follow-ups on users, growth, competition and money. Short, specific answers with numbers win.",
      ),
      el(
        "div",
        { class: "row-actions" },
        button(hasKey ? "Start interview (AI partner)" : "Start interview (question bank)", () => {
          state.interview = startInterview(questions, Date.now());
          state.score = null;
          app.commit();
        }, { class: "primary" }),
        copyButton("Copy prompt for ChatGPT / Claude / Gemini", () => selfRunningPrompt(brief, questions)),
      ),
      hasKey ? null : el("p", { class: "hint" }, "Without a key you get YC's question bank with a real 10-minute timer; with a free Gemini key the partner asks follow-ups based on your answers."),
      pastInterviews(app),
    );
  }

  if (state.interview.status === "running") {
    state.timer = globalThis.setInterval(tick, 1000);
    tick();
    const answer = textarea({ rows: 4, placeholder: "Answer like you're on the call: short, specific, with numbers.", "aria-label": "Your answer" });
    const send = button("Answer", async () => {
      if (state.thinking || !answer.value.trim()) return;
      state.interview = addAnswer(state.interview, answer.value);
      const key = app.store.getKey();
      if (!key) {
        state.interview = nextPartnerTurn(state.interview, questions, Date.now());
        app.commit();
        return;
      }
      state.thinking = true;
      send.disabled = true;
      setStatus(status, "Partner is thinking…");
      try {
        const line = await chat(key, await model(app, key), chatTurns(state.interview), { system: interviewerPrompt(brief, questions) });
        state.interview = nextPartnerTurn(state.interview, questions, Date.now(), line);
      } catch (error) {
        setStatus(status, error instanceof ProviderError ? `${error.message} Continuing with the question bank.` : "AI failed; continuing with the question bank.", true);
        state.interview = nextPartnerTurn(state.interview, questions, Date.now());
      } finally {
        state.thinking = false;
      }
      app.commit();
    }, { class: "primary" });
    answer.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send.click();
    });
    const end = button("End interview", () => {
      state.interview = { ...state.interview, status: "done" };
      globalThis.clearInterval(state.timer);
      app.commit();
    }, { class: "ghost" });
    setTimeout(() => answer.focus(), 0);
    return section("Interview in progress", clock, convo, answer, el("div", { class: "row-actions" }, send, end, el("span", { class: "hint" }, "Ctrl+Enter to send")), status);
  }

  return doneView(app, brief, convo, status);
}

/**
 * The finished interview: score, save, redo.
 * @param {App} app
 * @param {string} brief
 * @param {HTMLElement} convo
 * @param {HTMLElement} status
 * @returns {HTMLElement}
 */
function doneView(app, brief, convo, status) {
  const scoreBox = el("div");
  const showScore = () => {
    const sc = state.score;
    if (!sc) return replace(scoreBox);
    replace(
      scoreBox,
      el(
        "div",
        { class: `diagnosis verdict-${sc.verdict}` },
        el("p", { class: "verdict" }, `Verdict: ${sc.verdict.toUpperCase()}. ${sc.summary}`),
        sc.strengths.length ? el("div", {}, el("strong", {}, "Strengths"), el("ul", {}, sc.strengths.map((x) => el("li", {}, x)))) : null,
        sc.weaknesses.length ? el("div", {}, el("strong", {}, "Weaknesses"), el("ul", {}, sc.weaknesses.map((x) => el("li", {}, x)))) : null,
        sc.redo.length ? el("div", {}, el("strong", {}, "Redo these answers"), el("ul", {}, sc.redo.map((x) => el("li", {}, x)))) : null,
      ),
    );
  };
  showScore();

  const save = button("Save to my log", () => {
    app.ws.mockInterviews.unshift({
      id: newId(),
      date: today(),
      turns: state.interview.turns,
      verdict: state.score?.verdict ?? "",
      feedback: state.score ? [state.score.summary, ...state.score.weaknesses, ...state.score.redo].join("\n") : "",
    });
    state.interview = idleInterview();
    state.score = null;
    app.commit();
  }, { class: "primary" });
  const again = button("Discard and start over", () => {
    state.interview = idleInterview();
    state.score = null;
    app.commit();
  }, { class: "ghost" });

  const checks = selfCheck(state.interview);
  return el(
    "div",
    {},
    section(
      "Interview over",
      el("ul", { class: "checklist" }, checks.map((c) => el("li", { class: c.ok ? "ok" : "no" }, `${c.ok ? "✓" : "✗"} ${c.check}`))),
      aiPanel(app, {
        runLabel: "Get the partner's verdict",
        getPrompt: () => scorePrompt(brief, state.interview),
        onAnswer: (text) => {
          const sc = parseScore(text);
          if (!sc) return "Couldn't find a verdict in that answer.";
          state.score = sc;
          showScore();
          return "";
        },
      }),
      scoreBox,
      el("div", { class: "row-actions" }, save, again, button("Download transcript", () => download(`mock-interview-${today()}.txt`, transcript(state.interview), "text/plain"))),
      status,
    ),
    section("Transcript", convo),
  );
}

/**
 * @param {App} app
 * @returns {HTMLElement}
 */
function pastInterviews(app) {
  const list = app.ws.mockInterviews;
  return el(
    "div",
    {},
    el("h3", {}, `Past interviews (${list.length})`),
    list.length === 0
      ? empty("None yet. Do one now, then again next week and compare.")
      : el(
          "ol",
          { class: "log" },
          list.map((m) =>
            el(
              "li",
              { class: "log-item" },
              el("details", {}, el("summary", {}, `${m.date}${m.verdict ? ` · ${m.verdict}` : ""} · ${m.turns.filter((t) => t.role === "founder").length} answers`), m.feedback ? el("p", { class: "pre" }, m.feedback) : null, el("p", { class: "pre" }, transcript(m))),
              button("Copy transcript", async () => {
                await copyText(transcript(m));
              }, { class: "small ghost" }),
            ),
          ),
        ),
    el("p", { class: "hint" }, `Each interview lasts ${INTERVIEW_MS / 60000} minutes. Questions follow YC's published interview guide (ycombinator.com/interviews).`),
  );
}
