# Progress Tracker

Update this file after every meaningful implementation change.

## Current Phase

- Authentication slice: email/password sign-in and password reset are complete. Next: Google sign-in,
  2FA, and account deletion.

## Current Goal

- Finish the remaining authentication methods (Google sign-in, authenticator-app 2FA, and account
  deletion), then start the real dashboard screens.

## Completed

- Read all six context files in order.
- Restructured the repo into an npm-workspaces monorepo with `client/` and `server/` per
  `architecture.md`; root scripts delegate to both workspaces.
- Client tooling: React + Vite + TypeScript with `strict` and `noUncheckedIndexedAccess`,
  ESLint, Vitest + React Testing Library, and Prettier.
- MUI theme in `client/src/theme/`: light and dark palettes, custom `income`, `expense`,
  `inputBorder`, and chart tokens, Roboto + JetBrains Mono typography, and component overrides.
  The theme follows the device colour scheme until Settings adds an override.
- Self-hosted fonts via `@fontsource` (latin subsets only).
- Public landing page (`client/src/features/landing/`):
  - Sticky top bar with the CoinTrail logo, Sign in, and Sign up.
  - Hero with headline, description, Sign up/Sign in actions, and a dashboard preview.
  - Previews section with Dashboard, Records, Budgets & goals, and Chat with AI, all built with
    sample data and labelled "Sample data".
  - Privacy section covering user scoping, AI data minimisation, AI settings, and the 30-day trash
    bin.
  - Signed-in state: the header and hero show "Go to dashboard" instead of account actions.
- `Money` component and `formatMoney` helper: amounts are whole numbers in the smallest currency
  unit and use the mono font.
- Server foundation (`server/`):
  - Express 5 with Helmet, CORS restricted to `CLIENT_ORIGIN`, JSON parsing, cookie parsing, and
    Pino request logging.
  - Zod-validated environment configuration, typed errors, one central error handler, rate limiting,
    and a health endpoint.
  - Prisma 7 schema with `User`, `EmailVerificationToken`, and `RefreshToken`, plus the
    `20261202225156_add_auth` migration.
  - OpenAPI document generated from the Zod schemas and served through Swagger UI.
- Email/password authentication:
  - Sign up, email verification, resend verification, sign in, session refresh, session lookup, and
    sign out.
  - Short-lived JWT access token (`jose`, HS256, httpOnly `ct_access` cookie, 15 minutes) and a
    rotating opaque refresh token (httpOnly `ct_refresh` cookie, path `/api/auth`, 7 days,
    SHA-256 hash stored in `refresh_tokens`).
  - Refresh-token reuse revokes every active session for that user.
  - Unverified accounts cannot sign in; duplicate accounts and invalid input return consistent
    error shapes.
  - Passwords are hashed with bcrypt (8–72 characters); emails are trimmed and lowercased.
  - Login rate limiting; local verification emails are JSON files in `server/.dev-mail/`, and
    Resend is used when `RESEND_API_KEY` is set.
- Client authentication:
  - Client API types generated from `server/openapi.json` with `@hey-api/openapi-ts`.
  - One typed API client with `credentials: 'include'`, `{ data }` unwrapping, `ApiError`, and one
    refresh-and-retry on 401.
  - TanStack Query `AuthProvider` for session loading, sign in, sign up, and sign out.
  - Sign-in, sign-up, check-your-inbox, and verify-email pages.
  - `RequireAuth` route guard and a signed-in dashboard placeholder at `/dashboard`.
  - Vite dev proxy for `/api` and `/openapi.json` to `http://localhost:4000`; `VITE_API_URL` stays
    empty locally and points at the API origin in production.
- Password reset:
  - `POST /api/auth/forgot-password` always returns the same response, whether or not the email
    exists, and emails a single-use reset link when it does.
  - `POST /api/auth/reset-password` hashes the new password, deletes every reset token for the user,
    and rejects missing, expired, or already-used tokens with `INVALID_RESET_TOKEN`.
  - Reset tokens are random, stored as SHA-256 hashes, expire after 1 hour
    (`PASSWORD_RESET_TOKEN_TTL_MINUTES`), and the `password_reset_tokens` migration stores them.
  - Resetting a password keeps existing sessions signed in and keeps an unverified email
    unverified (the user must still verify before signing in).
  - Client: `/forgot-password` and `/reset-password?token=…` pages, plus a "Forgot password?" link
    on the sign-in page.
- Tests: landing page (including signed-in header), `formatMoney`, typed API client refresh/retry
  behaviour, client auth flows (including sign-out, forgot password, reset password, and password
  confirmation), and 20 server tests covering auth, verification, password reset, normalization,
  refresh rotation/reuse revocation, sign out, validation, health, 404s, and OpenAPI.
- Verified: `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test` (client 20,
  server 20), and `npm run build` pass.

## In Progress

- None.

## Next Up

- Remaining authentication: Google sign-in, authenticator-app 2FA, and delete account.
- Dashboard feature units: records, budgets and goals, recurring expenses and subscriptions,
  reports, chat, and settings.
- Connect production infrastructure: Neon `DATABASE_URL`, Resend domain/API key, Render API, and
  Vercel client.

## Open Questions

- Which Neon project and connection string should production use? Local development currently uses
  Prisma's local PostgreSQL.
- Which domain and sender address should Resend use in production?
- Should the landing page add a footer or a closing call-to-action? `ui-context.md` lists only the
  top bar, hero, screenshots, and privacy sections, so none was added.
- Replace the sample-data previews with real screenshots once the dashboard screens exist.

## Architecture Decisions

- Landing previews are React components rendered with sample data, as allowed by
  `project-overview.md` ("screenshots ... made with sample data"). They are labelled "Sample data"
  and are not presented as real account data.
- `@fontsource/roboto` and `@fontsource/jetbrains-mono` are used to self-host the fonts required by
  `ui-context.md`; only latin subsets are imported.
- Vitest + React Testing Library and Prettier were added because `code-standards.md` requires tests
  and Prettier formatting.
- Auth uses our own code as listed in `architecture.md`: JWT access tokens in httpOnly cookies plus
  rotating opaque refresh tokens. Cookies use `SameSite=None; Secure` in production and `Lax` in
  development/test.
- Refresh-token reuse is treated as theft and revokes every active session for that user.
- Password reset tokens follow the verification-token pattern: random, stored as SHA-256 hashes,
  single-use, and valid for 1 hour. Forgot-password responses are identical whether or not the email
  exists, so the endpoint does not reveal account state.
- Resetting a password keeps existing sessions signed in and leaves `emailVerifiedAt` unchanged, so
  an unverified account must still verify its email before signing in (decided with Sahan on
  2026-12-06).
- Local development runs Prisma 7's `prisma dev` (PGlite over TCP) instead of Docker. Tests use a
  separate `cointrail_test` schema selected through `TEST_DATABASE_URL`.
- Client API types are generated from the server's OpenAPI document; no hand-written duplicate
  types.
- The Vite proxy keeps `/api` same-origin in local development so httpOnly cookies work without
  cross-site configuration. Production uses `VITE_API_URL` and credentialed CORS.

## Session Notes

- Repo is an npm-workspaces monorepo. Run scripts from the repo root; each workspace has its own
  `package.json`.
- Start the local database with `npx prisma dev --name cointrail --detach` from `server/` before
  running server tests or the API.
- `TEST_DATABASE_URL` uses the same local server with `&schema=cointrail_test`; global test setup
  creates the schema and runs migrations. Tests skip when it is absent.
- MUI v9's `Stack` accepts only `direction`, `spacing`, `divider`, `useFlexGap`, and `sx`. Flex
  props like `alignItems` and `justifyContent` must go in `sx`.
- Windows is case-insensitive: do not keep `Money.tsx` and `money.ts` in the same folder. The money
  helper is `format-money.ts`.
- Imports use the `@fontsource/.../latin-*.css` files to avoid shipping every font subset.
