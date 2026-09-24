# v1 vs v2: an honest comparison

Written 2026-09-24, after a real gstack `/office-hours` session with Albin, deep research into what founders actually struggle with, and a `/review` + `/qa` pass on v2. v1 is tagged `v1.0` on `main` and untouched. v2 is the `v2` branch (`ramen-v2/`), built beside it as the plan required. Nothing here is invented; every score is backed by a fact stated below it.

## What changed and why

The office-hours session (`ramen-v2/docs/data/journey.json` design, questions in `docs/js/officehours.js`) surfaced an uncomfortable answer: Albin had built two tools (Hairfire, Ramen v1) and used neither to talk to a single real customer. v1 gave him a place to *track* that work. It never made him *do* it.

v1 is a well-built **library and gate system**: a curated reading list, a journey with checkboxes, a growth calculator, an application drafter. It answers "what should I read and track." It does not answer "who do I talk to today," which was the actual, stated problem (his own words: "help me find paying users and marketing because everyone can build a product with AI").

v2 is a **daily loop**: a pain radar that searches real public complaints (Hacker News, GitHub issues, 20 Stack Exchange communities) with no key needed, a pipeline that tracks every person by dated stage moves, an outreach studio with a linter that blocks pitchy first messages, a weekly ritual that publishes to the founder's own GitHub repo with a streak, and an AI partner with memory of everything logged, including a timed 10-minute mock YC interview built from YC's own published interview guide.

## Scores (0-10)

| # | Dimension | v1 | v2 | Why |
|---|---|---|---|---|
| 1 | Solves top pain #1: getting users | **2** | **8** | v1 has no way to find or reach a real person; it links to essays about doing so. v2's pain radar returned 9 real, scored complaints on a live search of "freelance invoices" during QA (`Found 183 posts` on an earlier "invoices" search), and the pipeline tracked one from found through paid, dated, in a live test. |
| 2 | Solves top pain #2: loneliness | **1** | **5** | v1 is a solo checklist. v2 posts weekly updates to a GitHub Discussions thread and a public build log others can read (`#/log/<owner>/<repo>`) — a real but thin version of "peers alongside you." No pods or matching yet (`TODOS.md`). |
| 3 | Time to first value | **6** | **7** | v1: read a stage, maybe check a box, under a minute. v2: type a topic, get real scored posts back in under 10 seconds (verified live), which is a stronger "whoa" but asks one more action of the founder first. |
| 4 | Weekly retention mechanics | **3** | **8** | v1's "weekly check-in" is three free-text boxes nobody is pulled back to fill in. v2 has a Monday ritual auto-filled from real pipeline numbers, a streak with 2 forgiving freezes a season (research-backed: rigid streaks fail, Duolingo's freeze data), and a shareable card — the single mechanic every founder program that worked (Buildspace, Pioneer, Startup School) had in common. |
| 5 | Self-distribution (can it grow without Albin promoting it) | **2** | **6** | v1's only growth lever is the resource-library PR flow. v2 adds a shareable weekly card and public build logs anyone can read and copy — real, if not yet the season/pod gallery still in `TODOS.md`. |
| 6 | Evidence for YC / universities | **4** | **8** | v1's founder-log export lists interviews and reading. v2's founder-log lists dated reach-outs, replies, conversations, commitments and revenue — the exact things YC's own interview guide asks about (`docs/data/yc-interview.json`, sourced from ycombinator.com/interviews) — plus a scored mock interview transcript as a rehearsal artifact. |
| 7 | Fit for Albin specifically (17, no idea, no network, $0) | **3** | **8** | v1 pointed him at 20 Hairfire ideas he'd already said don't interest him and offered no next step. v2's Idea Lab still exists, but the default path is "search what's already public today" with zero domain knowledge required, and the opportunity radar flags under-18 accelerator eligibility as "check" (real, YC funds minors rarely) rather than a flat yes/no. |
| 8 | Maintainability (one person, AI agents) | **8** | **7** | Both are static, zero-server, no build step, same module discipline. v2 is larger (7,432 vs 4,296 LOC in docs/js) and adds a canvas renderer and a chat-based interview state machine, real but modest extra surface. |
| 9 | Test coverage and quality | **8** | **8** | v1: 35/35 tests, clean `npm run check`. v2: 54/54 tests, clean `npm run check`, plus one real bug found and fixed in `/review` (a leaked interview timer across tabs — see git log). Parity, not a regression. |

**Weighted view:** v2 wins decisively on the two dimensions that matter most by the office-hours session's own conclusion (users, weekly retention) and on Albin-fit and application evidence. v1 keeps a maintainability edge from being smaller, and the two are tied on test rigor. **v2 is the stronger build for the stated goal.**

## What v1 still does better, plainly

- Simpler mental model for a first-time visitor — one journey, one set of gates, nothing to configure.
- Smaller surface area is easier to keep bug-free long-term.
- The curated 56-resource library and application studio are equally good in both (v2 kept them unchanged).

## Verdict

Ship v2 as the primary version. Keep v1's tag (`v1.0`) and this document forever — the plan's own premise (P5) was to compare honestly, and a real trade-off exists on maintainability. Carry v1's simplicity lesson into v3: the Today screen should stay the single obvious entry point and resist growing a second one.

## What to carry into v3

From `TODOS.md`, ranked by what the scores above say matters most:
1. **Pod finder** — the biggest remaining gap is #2 (loneliness), and it's the smallest fix (S effort).
2. **Season demo-day gallery** — compounds #5 (self-distribution) with no server.
3. **Installable PWA with a Monday reminder** — directly strengthens #4, already the strongest score, but retention compounds.
4. **Hairfire import** — closes the loop between Albin's two tools; low effort, direct fit for #7.
