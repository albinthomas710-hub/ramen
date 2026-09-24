/**
 * Talk to Users lab: customer interview summaries, a Mom Test style script
 * generator and a linter that catches the questions that make people lie
 * to you ("would you use this?").
 *
 * The ideas come from Rob Fitzpatrick's "The Mom Test": ask about their life
 * and past behaviour, not your idea; compliments are noise; commitments of
 * time, reputation or money are the signal.
 */

/**
 * @typedef {import("./workspace.js").Interview} Interview
 * @typedef {{count: number, commitments: number, byCommitment: {time: number, reputation: number, money: number},
 *   painCount: number, complimentOnly: number, quotes: Array<{text: string, person: string, date: string}>}} InterviewSummary
 * @typedef {{rule: string, message: string}} QuestionIssue
 */

/**
 * Totals that the journey gates and the Talk to Users page use.
 * @param {Interview[]} interviews
 * @returns {InterviewSummary}
 */
export function summarizeInterviews(interviews) {
  const byCommitment = { time: 0, reputation: 0, money: 0 };
  let painCount = 0;
  let complimentOnly = 0;
  /** @type {Array<{text: string, person: string, date: string}>} */
  const quotes = [];
  for (const interview of interviews) {
    if (interview.commitment === "time" || interview.commitment === "reputation" || interview.commitment === "money") {
      byCommitment[interview.commitment] += 1;
    }
    if (interview.signals.includes("pain")) painCount += 1;
    const onlyCompliments = interview.signals.length > 0 && interview.signals.every((s) => s === "compliment");
    if (onlyCompliments && !interview.commitment) complimentOnly += 1;
    for (const text of interview.quotes) quotes.push({ text, person: interview.person, date: interview.date });
  }
  return {
    count: interviews.length,
    commitments: byCommitment.time + byCommitment.reputation + byCommitment.money,
    byCommitment,
    painCount,
    complimentOnly,
    quotes,
  };
}

/**
 * A short interview script about the customer's life, not your idea.
 * @param {{customer: string, problem: string}} context
 * @returns {string[]}
 */
export function momTestScript(context) {
  const who = context.customer.trim() || "you";
  const problem = context.problem.trim() || "this";
  return [
    `Walk me through the last time you dealt with ${problem}. What happened, step by step?`,
    `What was the hardest part of that? Why?`,
    `What, if anything, have you already tried to fix it? What did it cost, in money or hours?`,
    `What frustrates you about the tools or workarounds ${who === "you" ? "you use" : `${who} use`} today?`,
    `How often does this come up? When did it last cost you something real (a deal, a weekend, a customer)?`,
    `Who else is involved when this happens? Who decides whether to pay for a fix?`,
    `Is there anything else I should have asked about ${problem}?`,
    `Who else should I talk to about this? Can you introduce me?`,
  ];
}

const QUESTION_RULES = Object.freeze([
  {
    rule: "hypothetical",
    pattern: /\b(would|will|could) you\b|\bif (there was|we built|i built)\b|\bimagine\b|\bin the future\b/i,
    message: "Hypothetical. People are terrible at predicting what they would do. Ask what they did last time.",
  },
  {
    rule: "opinion",
    pattern: /\bdo you (think|like|love|want)\b|\bgood idea\b|\bwhat do you think of\b|\bwould it be (useful|helpful)\b/i,
    message: "Asks for an opinion about your idea. Opinions are cheap and usually polite. Ask about their behaviour.",
  },
  {
    rule: "pitch",
    pattern: /\b(my|our) (app|product|startup|idea|platform|tool)\b|\bwe('re| are) building\b|\bi('m| am) building\b/i,
    message: "Mentions your product. Once you pitch, people protect your feelings. Keep your idea out of it.",
  },
  {
    rule: "price",
    pattern: /\bhow much would you pay\b|\bwould you pay\b/i,
    message: "Hypothetical pricing. Ask what they pay today for the problem, or ask for a pre-order.",
  },
  {
    rule: "leading",
    pattern: /\b(don't|wouldn't|isn't|aren't) (you|it|that)\b/i,
    message: "Leading question. It tells them the answer you want.",
  },
]);

/**
 * Problems with an interview question, or [] when it is a good one.
 * @param {string} question
 * @returns {QuestionIssue[]}
 */
export function lintQuestion(question) {
  const text = String(question ?? "").trim();
  if (!text) return [];
  return QUESTION_RULES.filter((r) => r.pattern.test(text)).map(({ rule, message }) => ({ rule, message }));
}

/**
 * Interview log as markdown (for export and for pasting into an AI).
 * @param {Interview[]} interviews
 * @returns {string}
 */
export function interviewsToMarkdown(interviews) {
  const lines = ["# Customer interviews", ""];
  for (const i of [...interviews].sort((a, b) => b.date.localeCompare(a.date))) {
    const who = [i.person, i.role, i.company].filter(Boolean).join(", ");
    lines.push(`## ${i.date}: ${who || "Unnamed"}`);
    if (i.signals.length > 0) lines.push(`Signals: ${i.signals.join(", ")}`);
    if (i.commitment) lines.push(`Commitment: ${i.commitment}`);
    if (i.notes) lines.push("", i.notes);
    for (const q of i.quotes) lines.push("", `> ${q}`);
    lines.push("");
  }
  return lines.join("\n");
}
