# Contributing to Ramen

Thank you. Every good resource or fix makes thousands of founders a little stronger.

## Add a resource

Easiest: use **Make public** in the app, or [open a resource issue](../../issues/new?template=resource.yml).

By pull request: add `docs/data/resources/<slug>.json`:

```json
{
  "slug": "do-things-that-dont-scale",
  "title": "Do Things That Don't Scale",
  "url": "https://paulgraham.com/ds.html",
  "author": "Paul Graham",
  "stage": ["users", "launch"],
  "type": "essay",
  "cost": "free",
  "summary": "Recruit your first users by hand, delight them beyond reason, and do manually what you'll automate later.",
  "tags": ["pg", "early-users"],
  "addedBy": "your-github-username",
  "addedAt": "2026-09-24"
}
```

- `stage`: one or more of `founder, problem, users, build, launch, grow, apply`
- `type`: `essay, video, course, guide, tool, template, book, community, dataset, program`
- `cost`: `free, freemium, paid`
- `summary`: 20-280 characters, **in your own words**. Never paste text from the source.
- The file name must equal the slug, and the link must use `https`.

Then run `npm run index` and `npm run check`.

**What belongs:** things you have actually used that changed how you work as a founder. **What doesn't:** affiliate links, your own product (unless it is free and open source and genuinely useful), paywalled content with no free version, listicles.

## Add or fix an opportunity

Edit or add `docs/data/opportunities/<id>.json` (accelerators, fellowships, grants, communities, courses). Required fields: `id` (the file name), `name`, `url`, `kind`, `summary`, `amount`, `ageMin`/`ageMax` (number or `null`), `countries` (`["any"]` or ISO codes like `"IN"`), `stages`, `cadence`, `eligibility`, `sourceUrl` (the official page that states the facts) and `verifiedAt` (YYYY-MM-DD). Never guess deal terms: write "See the official site". Then run `npm run index`.

## Improve the journey

Stages and gates live in `docs/data/journey.json`. Gate `kind`s are defined in `docs/js/journey.js`. Prefer gates computed from evidence (`interviews`, `commitments`, `growth`...) over self-reported `manual` gates. If you add a new kind, add a test.

## Code

Plain HTML, CSS and ES modules in `docs/`, with no build step. Types are JSDoc, checked by `tsc --checkJs --strict`.

```
docs/js/
  workspace.js  pure: the workspace schema and import sanitising (leads, weekly updates, mock interviews…)
  radar.js      pure: pain-radar queries and parsers (HN, Stack Exchange, GitHub); sources.js does the fetching
  pain.js       pure: pain-language scoring (adapted from Hairfire)
  pipeline.js   pure: lead stages, dated moves, weekly funnels
  outreach.js   pure: message templates and the message linter
  weekly.js     pure: weekly updates, seasons, streaks and freezes, build-log and Discussion URLs
  card.js       pure: the shareable weekly card layout (drawn on <canvas> by the view)
  partner.js    pure: the AI partner's memory brief and weekly review
  mockinterview.js  pure: the 10-minute mock YC interview state machine and prompts
  opportunities.js  pure: eligibility matching by age, country and stage
  buildlog.js   pure: reading public build logs from GitHub, safe mini-markdown
  library.js    pure: resource validation, search, issue URL + issue-form parser
  journey.js    pure: gate evaluation
  interviews.js pure: interview summary, Mom Test script, question linter
  growth.js     pure: growth rates, projections, default alive, investor update
  officehours.js, ycapp.js, idea.js, report.js   pure: prompts, parsers, markdown
  router.js     pure: hash routes
  store.js      browser storage (injectable for tests)
  gemini.js, net.js   network: the founder's own Gemini key, nothing else
  render.js     safe DOM builders
  views/*.js    one file per page
scripts/        data index, validation, link check, security guard, issue-to-resource
tests/          node:test tests for every pure module
```

### Rules

1. **Never render untrusted text as HTML.** Use `el()`, `textContent` and `link()` from `render.js`. `npm run guard` fails on `innerHTML`, `eval` and friends.
2. **No new network destinations without a strong reason.** The CSP allows this site, Gemini, HN Algolia, Stack Exchange, the GitHub API and raw.githubusercontent.com. There is no Ramen server: user data leaves the browser only to the AI the founder chose, or to GitHub when they publish.
3. **No dependencies at runtime.** Dev dependencies are fine.
4. **Pure logic gets tests.** Views stay thin.
5. `npm run check` must be green.

### Maintainers: repository settings

- Settings → Pages: deploy from branch `main`, folder `/docs`.
- Settings → Actions → General: allow GitHub Actions to create pull requests (needed by `contribute.yml`).
- Create the labels `resource`, `opportunity` and `approved`.
- Enable Discussions. Weekly updates post to the default "Show and tell" category, so no extra setup is needed.
