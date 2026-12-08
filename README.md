# CoinTrail

CoinTrail is a responsive web app that helps individuals and young professionals track income and expenses, set budgets and savings goals, and understand their spending with AI.

This is an npm-workspaces monorepo:

- `client/` — React + Vite single-page app (landing page and the signed-in app).
- `server/` — Express API, Prisma schema, and authentication.
- `context/` — product, architecture, UI, standards, workflow, and progress docs.

## Status

The public landing page and the authentication, records, budgets, goals, recurring-expense, and
reports slices are implemented: sign up, email verification, sign in, password reset, Google
sign-in, account deletion, rotating sessions, a route guard, the signed-in landing header, and a
dashboard. Records support categories, search and filters, a 30-day trash, and a daily cleanup job.
Budgets support a shared weekly/monthly/yearly period with automatic amount conversion, overall and
per-category progress, and 80%/100% alerts with a read state. Goals track a manual saved amount
against a target. Recurring expenses repeat weekly, monthly, or yearly, are confirmed or skipped when
due, and feed a subscription tracker with an exact monthly total. Reports show totals, category
spending, the spending trend, a comparison with the previous period, and a spending calendar for the
shared time period, and download as a PDF. The dashboard shows the same period's totals, charts, and
budget progress. Settings cover the profile, email change, password, one-time currency choice,
theme, budget alert levels, custom categories, and AI privacy toggles. Chat answers questions about
the user's own records through four fixed, user-scoped tools behind the AI gateway (Gemini, Groq,
Mistral, and OpenRouter with failover), and shows "AI is busy, try again later" when no provider can
answer. The remaining AI features (auto-categorize, natural language entry, insights, receipt
scanning, unusual and duplicate detection) are next; CSV import and export and authenticator-app 2FA
are deferred until after the first version.

## Requirements

- Node.js 22 or newer (developed on Node 26)
- npm 11 or newer

## Getting started

```bash
npm install
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Fill in `server/.env`. For local development, start Prisma's local PostgreSQL (no Docker needed),
copy the connection string it prints into `DATABASE_URL`, then apply the migrations:

```bash
cd server
npx prisma dev --name cointrail --detach
npx prisma migrate deploy
cd ..
```

Then run the API and the client in separate terminals:

```bash
npm run dev:server
```

```bash
npm run dev
```

The client runs at `http://localhost:5173` and proxies `/api` to `http://localhost:4000`. Local
verification and password-reset emails are written as JSON files to `server/.dev-mail/`.

### Google sign-in

Create an OAuth 2.0 Web application client in Google Cloud Console and add
`http://localhost:5173` (plus the production client origin) as an authorized JavaScript origin.
Then set `GOOGLE_CLIENT_ID` in `server/.env` and `VITE_GOOGLE_CLIENT_ID` in `client/.env` to the
same client ID. Leave both empty to hide the Google button.

To run the server tests against a separate schema, set `TEST_DATABASE_URL` in `server/.env` (for
example with `&schema=cointrail_test`). Without it, the database-backed tests are skipped.

### AI providers

Chat goes through the server's AI gateway, which tries Google Gemini, Groq, Mistral, and OpenRouter
in that order. Set at least one of `GEMINI_API_KEY`, `GROQ_API_KEY`, `MISTRAL_API_KEY`, or
`OPENROUTER_API_KEY` in `server/.env`; leave them all empty to keep the "AI is busy, try again
later" fallback. Chat answers use only the signed-in user's record data, and each user is limited to
`AI_DAILY_REQUEST_LIMIT` requests per day.

## Root scripts

| Script                | What it does                                             |
| --------------------- | -------------------------------------------------------- |
| `npm run dev`         | Start the Vite dev server for `client/`                  |
| `npm run dev:client`  | Same as `npm run dev`                                    |
| `npm run dev:server`  | Start the Express API with watch mode                    |
| `npm run build`       | Type-check and build the client, then build the server   |
| `npm run preview`     | Serve the production client build                        |
| `npm run lint`        | Run ESLint for both workspaces                           |
| `npm run typecheck`   | Run the TypeScript project builds for both workspaces    |
| `npm test`            | Run both Vitest suites once                              |
| `npm run test:client` | Run the client suite                                     |
| `npm run test:server` | Run the server suite                                     |
| `npm run api:types`   | Regenerate `server/openapi.json` and the client API types |
| `npm run format`      | Format the repo with Prettier                            |
| `npm run format:check`| Check formatting with Prettier                           |

## Client structure

```text
client/src/
  api/generated/  Types generated from the server's OpenAPI document
  features/
    alerts/       Alerts bell, unread badge, and API calls
    auth/         Auth pages, provider, route guard, and API calls
    budgets/      Budgets page, budget dialog, and API calls
    categories/   Category API calls
    chat/         Chat page, message history, and API calls
    dashboard/    Signed-in dashboard
    goals/        Goals page, goal dialog, and API calls
    landing/      Landing page, preview components, and sample data
    records/      Records page, add/edit dialog, and API calls
    recurring/    Recurring and subscriptions page, due dialog, and API calls
    reports/      Reports page, charts, calendar, PDF download, and API calls
    settings/     Settings page sections and API calls
  shared/         Typed API client, app shell, and shared components/helpers
  theme/          MUI light and dark theme, theme provider
  test/           Vitest setup and test render helpers
```

## Server structure

```text
server/src/
  modules/ai/          AI gateway, providers, chat tools, chat routes, and tests
  modules/auth/        Auth routes, service, schemas, and tests
  modules/budgets/     Budget periods, conversion, progress, alerts, and tests
  modules/categories/  Predefined and custom categories
  modules/goals/       Savings goals and tests
  modules/records/     Records, filters, the trash, cleanup job, and tests
  modules/recurring/   Recurring rules, due dates, subscriptions, and tests
  modules/reports/     Totals, category and daily data, comparison, PDF, and tests
  openapi/             OpenAPI registry and document writer
  shared/              Config, logger, errors, Prisma client, middleware
server/prisma/    Prisma schema and migrations
```

## Documentation

Product and engineering context lives in [`context/`](./context). Start with `project-overview.md`, then `architecture.md`.
