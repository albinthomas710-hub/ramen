/**
 * Weekly check-in (#/weekly): what you committed to, what you did, what you
 * learned. The rhythm YC group office hours run on.
 */

import { button, el, field, formatDate, input, setStatus, statusLine, textarea } from "../render.js";
import { newId, today } from "../workspace.js";
import { empty, pageHeader, section } from "./ui.js";

/**
 * @param {import("./ui.js").App} app
 * @returns {HTMLElement}
 */
export function renderWeekly(app) {
  const last = app.ws.weekly[0];
  const week = input({ type: "date", value: today() });
  const done = textarea({ rows: 3, placeholder: last ? `Last week you committed to: ${last.commitments}` : "What did you actually ship, test or learn?" });
  const learned = textarea({ rows: 3, placeholder: "The one thing you learned about users or the market" });
  const commitments = textarea({ rows: 3, placeholder: "1-3 things you will get done by next week. Make them checkable." });
  const status = statusLine();

  const save = button("Save check-in", () => {
    if (!done.value.trim() && !commitments.value.trim() && !learned.value.trim()) return setStatus(status, "Write at least one line.", true);
    app.ws.weekly.unshift({ id: newId(), week: week.value || today(), commitments: commitments.value.trim(), done: done.value.trim(), learned: learned.value.trim() });
    app.commit();
  }, { class: "primary" });

  const list =
    app.ws.weekly.length === 0
      ? empty("No check-ins yet. Do one every Monday; the streak is the point.")
      : el(
          "ol",
          { class: "log" },
          app.ws.weekly.map((w) =>
            el(
              "li",
              { class: "log-item" },
              el("p", { class: "log-head" }, el("strong", {}, `Week of ${formatDate(w.week)}`)),
              w.done ? el("p", {}, el("strong", {}, "Did: "), w.done) : null,
              w.learned ? el("p", {}, el("strong", {}, "Learned: "), w.learned) : null,
              w.commitments ? el("p", {}, el("strong", {}, "Committed: "), w.commitments) : null,
              button("Delete", () => {
                if (!globalThis.confirm("Delete this check-in?")) return;
                app.ws.weekly = app.ws.weekly.filter((x) => x.id !== w.id);
                app.commit();
              }, { class: "ghost small" }),
            ),
          ),
        );

  return el(
    "div",
    {},
    pageHeader("Founder rhythm", "Weekly check-in", "Three questions, every week: what did you do, what did you learn, what will you get done next. Founders who keep this up get far more done."),
    section("This week", field("Week", week), field("What did you do?", done), field("What did you learn?", learned), field("What will you get done by next week?", commitments), save, status),
    section(`History (${app.ws.weekly.length})`, list),
  );
}
