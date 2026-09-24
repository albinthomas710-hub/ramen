# Ramen

**AI made building free. Ramen gets you users: every week, in public.**

An open-source, zero-server "Season OS" for early founders. Find people in pain, reach them, hold real conversations, win commitments and payments, and post your numbers every Monday. The same evidence then fills your YC application and your mock interview.

Named after Paul Graham's "ramen profitable": the point where a startup makes just enough to keep going, so the founders get to decide what happens next.

**Use it:** https://albinthomas710-hub.github.io/ramen/

## Why

Coding agents can ship an MVP in a weekend. What still kills most startups is people: founders build something nobody wants, never talk to users, launch to silence, and give up alone.

- "Built it but no users" matches over 1,000 Hacker News stories since 2025.
- The two biggest founder pains on HN are **getting users** and **loneliness**.
- The programs young founders loved (Buildspace's Nights & Weekends, Pioneer, YC Startup School) all ran on the same engine: **a weekly update with a deadline and an audience**. Most of them are gone.

Ramen is that engine, open source, so it can't die. Plus the tools to do the actual work of getting users.

## The loop

```
Pain radar ──> Pipeline ──> Weekly update (Monday) ──> Build log + season thread + card
 HN, GitHub,    found → contacted → replied →          auto-filled from the pipeline
 Stack Exchange talked → committed → PAID              streak with 2 freezes a season
 (170+ sites)   Outreach studio writes each message
                ▲                                        │
                └──── AI partner with memory ◀───────────┘
                      weekly review · office hours · 10-minute mock YC interview
```

| | |
|---|---|
| **Today** | What to do right now: follow-ups due, 5 reach-outs a day, this week vs last week, your streak, and your next journey gate. |
| **Pain radar** | Searches Hacker News, GitHub issues and 20 Stack Exchange communities (personal finance, freelancing, video, gaming, cooking, home improvement…) for people complaining. Scores pain language and saves the person behind each post as a lead. No key needed. |
| **Pipeline** | Every person from found to paid. Every move is dated, so weekly numbers are facts. Conversations are logged Mom Test style, with verbatim quotes. |
| **Outreach studio** | The right message for each stage: public reply, first DM, cold email, follow-up, call ask, intro ask, pre-sale. A linter flags pitches, hype words, missing asks and "would you use this?" questions. Optional AI personalisation. You send everything yourself. |
| **Weekly update** | A 2-minute Monday ritual. It publishes to *your own* GitHub build log, posts to the season thread, and renders a shareable card. Streaks come with 2 freezes per 6-week season, because research on streaks says rigid ones make people quit. |
| **AI partner** | Reads a compact brief of everything you logged. It runs a weekly review ("you committed to 20 reach-outs; you did 6"), office hours (the six forcing questions from gstack's `/office-hours`), and a **timed 10-minute mock YC interview** built from YC's published interview questions, then gives a verdict. |
| **Journey** | Seven stages whose gates pass only on evidence: 20 people saved, 30 reached, 10 conversations, 3 commitments, a first payment, a 4-week streak, 2 mock interviews. |
| **Opportunities** | YC, a16z speedrun, Sequoia Arc, SPC, Z Fellows, Thiel, Emergent Ventures India, Hack Club, Startup School and more, matched to your **age, country and stage**, with sources and check dates. |
| **Also** | A 56-resource library with community contributions, an application studio fed by your real numbers, growth and default-alive math, an agent kit (gstack plus CLAUDE.md), and a founder log export. |

## Free forever, private by default

- **No server, no account.** Your workspace lives in your browser. Export or import a JSON backup any time.
- **Public by choice:** your weekly updates go to a GitHub repo *you* own. Anyone can read them at `ramen/#/log/<you>/<repo>`, served by GitHub's public API.
- **AI optional:** use your own free Gemini key (sent only to Google), or copy any prompt into any chat AI.
- **Network access** is limited by CSP to: Gemini, HN Algolia, Stack Exchange, the GitHub API and raw.githubusercontent.com. Nothing else.

## Run it

```bash
python -m http.server 8820 --directory docs
```

Development (Node 22+):

```bash
npm install
npm run check   # eslint + tsc --checkJs --strict + node:test + data validation + security guard
npm run index   # after editing docs/data/resources or docs/data/opportunities
npm run links   # check every link still resolves
```

## Contributing

Resources, opportunities (with a source link), outreach templates, radar sources and translations are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and [TODOS.md](TODOS.md).

## Credits

Paul Graham's essays, Y Combinator's Startup Library and interview guide, Rob Fitzpatrick's *The Mom Test*, and Garry Tan's [gstack](https://github.com/garrytan/gstack). Pain scoring is adapted from [Hairfire](https://github.com/albinthomas710-hub/hairfire). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Not affiliated with Y Combinator or any program listed.

## License

[MIT](LICENSE)
