# Ramen: notes for AI coding agents (Antigravity, Cursor, Codex and others)

Open-source founder "Season OS": pain radar, pipeline, outreach, weekly updates, AI partner. Static site in `docs/` (GitHub Pages, no build step), plain ES modules with JSDoc types.

- Run `npm run check` before saying anything is done (eslint, `tsc --checkJs --strict`, node:test, data validation, security guard).
- After editing `docs/data/resources/*.json` or `docs/data/opportunities/*.json`, run `npm run index`.
- Business logic goes in pure modules in `docs/js/*.js`, with tests in `tests/`. Views (`docs/js/views/`) stay thin.
- Render only through `render.js` (`el`, `link`, `textContent`). Never `innerHTML`. No inline scripts or styles (CSP).
- No runtime dependencies, no server. Network hosts are fixed by the CSP in docs/index.html (Gemini, HN Algolia, Stack Exchange, GitHub API, raw.githubusercontent.com); adding one needs a strong reason. User data stays in the browser.
- Resource summaries are written in our own words. Never copy text from linked sources.
- Preview: `python -m http.server 8820 --directory docs`.
- gstack workflow: `/office-hours` → `/plan-ceo-review` → `/plan-eng-review` → build → `/review` → `/qa` → `/ship` (ask before pushing).

See CONTRIBUTING.md for the module map and SECURITY.md for the security model.
