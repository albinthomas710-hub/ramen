/**
 * Demo data: a realistic example founder four weeks into a season, so a
 * first-time visitor can see the whole loop working before typing anything.
 * Every person here is fictional, and none of them has a link to a real profile.
 */

import { addDays, mondayOf } from "./dates.js";
import { createLead, moveLead } from "./pipeline.js";
import { emptyUpdate, emptyWorkspace, newId } from "./workspace.js";

export const DEMO_COMPANY = "InvoiceNudge (demo)";

/**
 * True when the workspace holds nothing the founder typed, so loading the
 * demo cannot overwrite real work.
 * @param {import("./workspace.js").Workspace} ws
 * @returns {boolean}
 */
export function isEmptyWorkspace(ws) {
  return (
    !ws.founder.name &&
    !ws.founder.company &&
    ws.leads.length === 0 &&
    ws.updates.length === 0 &&
    ws.interviews.length === 0 &&
    ws.resources.length === 0 &&
    ws.officeHours.length === 0 &&
    ws.mockInterviews.length === 0 &&
    ws.metric.entries.length === 0
  );
}

/**
 * @param {import("./workspace.js").Workspace} ws
 * @returns {boolean}
 */
export function isDemo(ws) {
  return ws.founder.company === DEMO_COMPANY;
}

/**
 * The demo workspace, with dates relative to `today` so the streak and the
 * weekly numbers are always current.
 * @param {string} today YYYY-MM-DD
 * @returns {import("./workspace.js").Workspace}
 */
export function demoWorkspace(today) {
  const ws = emptyWorkspace();
  const week = mondayOf(today);
  const w = (/** @type {number} */ n) => addDays(week, -7 * n);
  ws.founder = {
    name: "Demo Founder",
    company: DEMO_COMPANY,
    oneLiner: "Freelance designers lose hours chasing late invoices. InvoiceNudge sends the polite follow-ups for them.",
    age: 19,
    country: "IN",
    logRepo: "",
  };

  /** @type {Array<[string, string, string, number, string]>} name, quote, final stage, weeks ago, channel */
  const people = [
    ["Maya R.", "I spend a full afternoon every month chasing clients who 'forgot' to pay.", "paid", 3, "reply"],
    ["Tom K.", "Is there a tool that nags clients about invoices so I don't have to?", "paid", 2, "reply"],
    ["Priya S.", "Chasing payments is the worst part of freelancing. It feels so awkward.", "committed", 2, "dm"],
    ["Leo M.", "Three invoices overdue right now. I hate sending the reminder emails.", "committed", 1, "email"],
    ["Ana G.", "I use a spreadsheet to track who owes me. It's a nightmare.", "talked", 1, "dm"],
    ["Sam W.", "Late payments cost me a lot of stress every month.", "talked", 0, "reply"],
    ["Noor A.", "Would love something that just follows up automatically.", "replied", 0, "dm"],
    ["Chris P.", "My clients pay 45 days late on average.", "contacted", 0, "email"],
    ["Jules D.", "Invoicing is fine, getting paid is the problem.", "contacted", 0, "reply"],
    ["Ravi T.", "I manually email every client twice before they pay.", "contacted", 0, "dm"],
    ["Emma L.", "Wish there was a nicer way to ask for money.", "found", 0, "reply"],
    ["Omar F.", "Does anyone know of an app for payment reminders?", "found", 0, "reply"],
    ["Zoe H.", "Freelancers need a collections assistant.", "lost", 1, "dm"],
  ];
  const quotesByName = {
    "Maya R.": ["I lose an afternoon a month to this.", "I'd pay $10 a month tomorrow if it just worked."],
    "Tom K.": ["The awkward part is the second reminder."],
    "Priya S.": ["If it sounds like me and not a robot, I'm in."],
    "Leo M.": ["I have $2,400 outstanding right now."],
  };

  ws.leads = people.map(([name, quote, stage, weeksAgo, channel], i) => {
    const start = addDays(w(weeksAgo), i % 3);
    let lead = createLead({ name, handle: name, quote, channel, sourceUrl: "", notes: "Example lead (demo data)." }, start);
    if (stage !== "found") lead = moveLead(lead, stage === "lost" ? "contacted" : stage, addDays(start, 1), stage === "paid" ? { amount: 10 } : {});
    if (stage === "lost") lead = moveLead(lead, "lost", addDays(start, 3));
    const quotes = /** @type {Record<string, string[]>} */ (quotesByName)[name];
    if (quotes) {
      lead.conversations = [
        { id: newId(), date: addDays(start, 1), person: name, role: "Freelance designer", company: "", notes: "Chases 3-5 late invoices a month by hand.", signals: ["pain", "fact"], commitment: stage === "paid" ? "money" : "time", quotes },
      ];
    }
    lead.nextActionAt = stage === "paid" || stage === "lost" ? "" : addDays(today, i % 2 === 0 ? 0 : 2);
    return lead;
  });

  const weeks = [
    [3, 8, 2, 1, 10, "Replied to 8 people complaining about late invoices on forums.", "Freelancers hate the awkwardness more than the admin.", ["15 reach-outs", "5 conversations"]],
    [2, 15, 4, 2, 20, "Sold two $10 pilots by hand. Built nothing yet.", "People pay for 'sounds like me', not for automation.", ["20 reach-outs", "First email template live"]],
    [1, 18, 5, 2, 20, "Shipped a manual concierge version for the two paying users.", "Second reminder is where the pain is.", ["25 reach-outs", "3 more paying users"]],
    [0, 22, 6, 3, 30, "22 reach-outs from the radar, 6 calls, a third user paid.", "Designers pay for tone, not features.", ["30 reach-outs", "Launch on Show HN"]],
  ];
  ws.updates = weeks.map(([ago, reach, convos, commits, revenue, did, learned, goals]) => ({
    ...emptyUpdate(w(/** @type {number} */ (ago))),
    reachOuts: /** @type {number} */ (reach),
    conversations: /** @type {number} */ (convos),
    commitments: /** @type {number} */ (commits),
    revenue: /** @type {number} */ (revenue),
    did: /** @type {string} */ (did),
    learned: /** @type {string} */ (learned),
    goals: /** @type {string[]} */ (goals),
    morale: 7,
    publishedAt: w(/** @type {number} */ (ago)),
  }));

  ws.metric = {
    name: "Paying users",
    unit: "users",
    entries: [
      { week: w(4), value: 0 },
      { week: w(3), value: 1 },
      { week: w(2), value: 2 },
      { week: w(1), value: 2 },
      { week: w(0), value: 3 },
    ],
  };
  ws.finance = { cash: 200, monthlyExpenses: 15, monthlyRevenue: 20, monthlyRevenueGrowth: 30 };
  ws.checks = { "founder-story": true, "cofounder-decision": true, "impressive-thing": true, "named-buyer": true };
  ws.mockInterviews = [
    {
      id: newId(),
      date: w(1),
      turns: [
        { role: "partner", text: "What are you working on?" },
        { role: "founder", text: "InvoiceNudge sends polite payment reminders for freelance designers. Two of them pay us $10 a month." },
        { role: "partner", text: "Who exactly wants this? Tell me about one specific user." },
        { role: "founder", text: "Maya, a brand designer. She lost an afternoon a month chasing clients and paid on our first call." },
      ],
      verdict: "maybe",
      feedback: "Clear problem and a real paying user. Weak on growth: show weekly numbers next time.",
    },
  ];
  return ws;
}
