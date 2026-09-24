# Security

Ramen is a static site with no server. Its security model:

- **Your data stays in your browser** (localStorage). Nothing is sent anywhere unless you export it yourself or press an AI button.
- **Your Gemini key** is stored in sessionStorage by default (gone when the tab closes), or in localStorage only if you tick "Remember on this device". It is sent only to `generativelanguage.googleapis.com` in a request header. It is never put in a URL, a log or an export. "Forget key" and "Delete all my Ramen data" remove it.
- **Everything untrusted is rendered as text**: community resources, imported backups and AI answers. The app never parses HTML from strings, and CI fails if `innerHTML`, `eval` or similar APIs appear.
- **A strict Content Security Policy** allows scripts only from this site, and network requests only to this site, Google's Gemini API, and the keyless public APIs the pain radar and build-log viewer use (HN Algolia, Stack Exchange, api.github.com, raw.githubusercontent.com). The radar sends only your search topic.
- **Publishing is always your click on github.com.** Ramen builds a prefilled link; GitHub asks you to confirm. Ramen never holds a GitHub token.
- **Imported backups are sanitised**: unknown fields are dropped, strings are capped, and invalid records are skipped.
- **AI prompts treat your text as data** and tell the model to ignore instructions inside it. Treat AI output as advice, not truth.
- **The contribution workflow** reads issue text only as data (from the event file, never interpolated into shell commands), validates it, and opens a pull request that a human reviews.

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting ("Security" tab → "Report a vulnerability") instead of a public issue. Never include real API keys or personal backups in a report.
