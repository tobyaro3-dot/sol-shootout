# Sol SC Shootout

Penalty shootout game for Sol SC. Plain HTML and JavaScript: no build step.

Deploy on Vercel: import this repo, leave Framework Preset as "Other", leave build and output settings empty, deploy.

## Head 2 Head (online)

Players challenge each other by link. Server code lives in `api/` (Vercel Functions) and `lib/`; it stores players and matches in Upstash Redis using the `KV_REST_API_URL` and `KV_REST_API_TOKEN` environment variables that Vercel adds when the database is connected. The game rules both sides use are in `rules.js`.

- `npm install`, then `npm test` runs the server tests.
- `node scripts/dev.mjs` serves the game on http://localhost:8124 with an in-memory database (no Redis needed).
- `python3 -m pytest tests/e2e` runs the browser tests (needs Playwright).
