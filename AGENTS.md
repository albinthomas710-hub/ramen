# Ramen: notes for AI coding agents (Antigravity, Cursor, Codex and others)

Open-source founder OS. Static site in `docs/` (GitHub Pages, no build step), plain ES modules with JSDoc types.

- Run `npm run check` before saying anything is done (eslint, `tsc --checkJs --strict`, node:test, data validation, security guard).
- After editing `docs/data/resources/*.json` or `docs/data/accelerators/*.json`, run `npm run index`.
- Business logic goes in pure modules in `docs/js/*.js`, with tests in `tests/`. Views (`docs/js/views/`) stay thin.
- Render only through `render.js` (`el`, `link`, `textContent`). Never `innerHTML`. No inline scripts or styles (CSP).
- No runtime dependencies, no new network hosts, no server. User data stays in the browser.
- Resource summaries are written in our own words. Never copy text from linked sources.
- Preview: `python -m http.server 8810 --directory docs`.
- gstack workflow: `/office-hours` → `/plan-ceo-review` → `/plan-eng-review` → build → `/review` → `/qa` → `/ship` (ask before pushing).

See CONTRIBUTING.md for the module map and SECURITY.md for the security model.
