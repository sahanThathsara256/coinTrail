# CoinTrail

CoinTrail is a responsive web app that helps individuals and young professionals track income and expenses, set budgets and savings goals, and understand their spending with AI.

This is an npm-workspaces monorepo:

- `client/` — React + Vite single-page app (landing page and the signed-in app).
- `server/` — Express API, Prisma schema, and authentication.
- `context/` — product, architecture, UI, standards, workflow, and progress docs.

## Status

The public landing page and the authentication slice are implemented: sign up, email verification,
sign in, password reset, Google sign-in, account deletion, rotating sessions, a route guard, the
signed-in landing header, and a dashboard placeholder. Authenticator-app 2FA is deferred until after
the first version.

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
    auth/         Auth pages, provider, route guard, and API calls
    dashboard/    Signed-in dashboard placeholder
    landing/      Landing page, preview components, and sample data
  shared/         Typed API client and shared components/helpers
  theme/          MUI light and dark theme, theme provider
  test/           Vitest setup and test render helpers
```

## Server structure

```text
server/src/
  modules/auth/   Auth routes, service, schemas, and tests
  openapi/        OpenAPI registry and document writer
  shared/         Config, logger, errors, Prisma client, middleware
server/prisma/    Prisma schema and migrations
```

## Documentation

Product and engineering context lives in [`context/`](./context). Start with `project-overview.md`, then `architecture.md`.
