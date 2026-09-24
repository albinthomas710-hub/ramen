# Ramen

**The open-source founder operating system. An evidence-based path from idea to accelerator, in your browser, for free.**

Named after Paul Graham's "ramen profitable": the point where a startup makes just enough to keep going, so the founders get to decide what happens next.

**Use it:** https://albinthomas710-hub.github.io/ramen/

## Why

Starting a company has never been cheaper. AI agents can build an MVP in days. What still kills most startups is not code. Founders build something nobody wants, never talk to users, can't tell whether they are growing, and give up.

The advice that fixes this is public: PG's essays, YC's library, *The Mom Test*. But it is scattered, and nothing holds you to it. Ramen turns that advice into a path with **exit gates you can only pass with evidence**:

- You can't finish "Talk to users" by ticking a box. You finish it by logging 10 interviews that produced 3 real commitments (time, reputation or money).
- You pass "Grow" when your own weekly numbers show 5%+ growth over four weeks.
- When you apply to YC, the answers draw on those same logs, so every claim has a record behind it.

## What's inside

| | |
|---|---|
| **Journey** | Seven stages (Founder → Problem → Users → Build → Launch → Grow → Apply). Each has a goal, exit gates computed from your data, essential reading, and the ways founders usually die at that stage. |
| **Resource library** | 56 curated resources (PG, YC, a16z, Sequoia, First Round, tools with free tiers). Add your own privately, then propose any of them to the public library with one click. |
| **Idea lab** | A tarpit check and a nine-dimension scorecard. Links to [Hairfire](https://github.com/albinthomas710-hub/hairfire) to mine real complaints for evidence. |
| **Office hours** | The six forcing questions (adapted from [gstack](https://github.com/garrytan/gstack)'s `/office-hours`) with a blunt AI diagnosis and one assignment for the week. |
| **Talk to users** | A Mom Test script generator, a linter that flags "would you use this?" questions, and an interview log that counts commitments and captures pain quotes. |
| **Growth** | A weekly metric with week-over-week growth measured against the YC bar, projections, PG's *default alive or default dead* calculator, and an investor-update generator. |
| **Weekly check-in** | Committed, did, learned: the rhythm YC runs on. |
| **Application studio** | YC's public questions with limits and counters, facts pulled from your logs, a harsh AI critique that won't invent numbers, and a one-minute video script. |
| **Accelerators** | YC, a16z speedrun, Sequoia Arc, Techstars, 500 Global, South Park Commons, Neo, HF0, Antler, Entrepreneur First. |
| **Agent kit** | A CLAUDE.md / AGENTS.md for building your MVP with Claude Code, Antigravity or Cursor, plus the gstack install and weekly loop. |
| **Founder log** | One click exports a proof-of-work document built from everything you logged. |

## Privacy and cost

- **No server, no account, no tracking.** Everything lives in your browser's storage. Export a JSON backup any time; import it on another device.
- **AI is optional.** Bring a free Gemini key (it goes only to Google, straight from your browser), or press *Copy prompt* and use any chat AI.
- **Free to run forever.** Static files on GitHub Pages. The community library is plain JSON files in this repo, moderated through pull requests.

## How the community library works

1. In the app, add a resource to your personal library and press **Make public**. That opens a prefilled GitHub issue (you can also [open one directly](../../issues/new?template=resource.yml)).
2. A maintainer reviews it and adds the `approved` label.
3. A GitHub Action validates it, writes `docs/data/resources/<slug>.json`, and opens a pull request. If something is wrong, it comments on the issue with what to fix.

Every resource has a public history, spam never reaches the site, and nothing needs a database.

## Run it locally

```bash
git clone https://github.com/albinthomas710-hub/ramen && cd ramen
python -m http.server 8810 --directory docs   # or any static server
```

Open http://localhost:8810. There is no build step.

For development (Node 22+):

```bash
npm install
npm run check    # lint + typecheck (tsc on JSDoc) + tests + data validation + security guard
npm run index    # rebuild the index files after editing docs/data
npm run links    # check every resource link still works
```

## Contributing

Resources, accelerators, better journey gates, translations and bug fixes are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Built on the shoulders of Paul Graham's essays, Y Combinator's Startup Library, Rob Fitzpatrick's *The Mom Test*, and Garry Tan's [gstack](https://github.com/garrytan/gstack). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Ramen is not affiliated with Y Combinator or any accelerator.

## License

[MIT](LICENSE)
