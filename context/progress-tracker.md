# Progress Tracker

Update this file after every meaningful implementation change.

## Current Phase

- Authentication, records, budgets (including alerts), savings goals, recurring expenses and
  subscriptions, reports (including the time period and dashboard charts), settings, chat,
  auto-categorize, the unusual spending and duplicate warnings, natural language entry, and AI
  insights are complete. CSV import and export is deferred by decision. Next: receipt scanning,
  which needs the `files` module and object storage first.

## Current Goal

- Build the `files` module (object storage) and then receipt scanning on top of the `ai` gateway.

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
- App shell account menu: replaced the top-bar Settings/name/Sign out controls with a responsive
  avatar and first-name greeting; Settings and Sign out remain available in the dropdown.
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
  - TanStack Query `AuthProvider` for session loading, password and Google sign in, sign up, and
    sign out.
  - Sign-in, sign-up, check-your-inbox, verify-email, forgot-password, and reset-password pages.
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
- Google sign-in:
  - `POST /api/auth/google` accepts the Google Identity Services ID token, verifies it with
    `google-auth-library` against `GOOGLE_CLIENT_ID`, and sets the same auth cookies as password
    sign-in.
  - Users are matched by Google's stable subject (`googleId`). A verified Google email auto-links to
    an existing email/password account, verifies an unverified account, and keeps the password
    working. A different Google account for an already linked email is rejected.
  - New Google users get `passwordHash = null` and an already verified email.
  - Client: "Continue with Google" button on the sign-in and sign-up pages, rendered with Google's
    official button and hidden when `VITE_GOOGLE_CLIENT_ID` is empty.
- Account deletion:
  - `POST /api/auth/delete-account` requires a session and the account's own email address as
    confirmation, then permanently deletes the user. Every user-owned row and token cascades, all
    sessions stop working, and the auth cookies are cleared.
  - Typing the email (instead of a password) is the confirmation because Google-only accounts have
    no password.
  - Client: guarded `/delete-account` page with the permanent-deletion warning and a confirmation
    field; only Settings links to it (the dashboard's Account section was removed on 2026-12-10 so
    account deletion is reachable from Settings alone). After deletion the page confirms the result
    and offers a "Go to sign in" action that drops the cached session.
- Tests: landing page (including signed-in header), `formatMoney`, the time-period presets and custom
  ranges, report trend bucketing, typed API client refresh/retry behaviour, client auth flows
  (including sign-out, forgot password, reset password, password confirmation, Google sign-in, and
  account deletion), settings pages (currency once, theme, alert levels, AI toggles, custom
  categories), chat pages (history, busy state, disabled state), the record dialog's category
  suggestion (use, dismiss, no suggestion, failure, edit mode), the records page warnings (shown
  after save, none without), and the sentence tab (draft pre-fills the form, missing category,
  busy message, request body), plus 127 server tests covering auth, verification, password reset,
  email change, Google sign-in and linking, account deletion, settings and currency, records,
  record warnings, categories, the trash cleanup, budgets, budget periods and alerts, goals,
  recurring rules, due dates and subscription totals, reports, totals, comparisons and PDF export,
  chat with mocked providers, normalization, refresh rotation/reuse revocation, auto-categorize
  (AI match, keyword fallback, limit fallback, AI-off, privacy), natural language drafts (parse,
  amounts, unknown category, AI-off, busy paths, limit, privacy), sign out, validation, health,
  404s, and OpenAPI.
- Verified: `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test` (client 62,
  server 127), and `npm run build` pass.
- Records and categories:
  - Prisma `Record` and `Category` models, the `RecordType` enum (`EXPENSE`, `INCOME`), and the
    `20261208090000_add_records` migration. Records keep money in whole minor units and dates as
    plain dates, and use `deletedAt` for the trash.
  - `GET /api/categories` returns the user's categories. Every user owns a copy of the 15
    predefined categories, seeded lazily and idempotently; names are unique per user and type.
  - `GET /api/records` lists the user's active records with date, type, category, text, tag, amount,
    and trash filters. `POST /api/records` creates a record, `PATCH /api/records/{id}` edits it,
    `DELETE /api/records/{id}` moves it to the trash, and `POST /api/records/{id}/restore` restores
    it.
  - A record's type must match its category's type, and the category must belong to the same user.
    Another user's category or record is never accepted.
  - The cleanup job runs on server startup and once a day, permanently removing records that have
    been in the trash for 30 days.
  - Client: shared `AppShell` (sidebar on desktop, bottom navigation on phones), a `/records` page
    with a desktop table and phone cards, search and filters, an add/edit dialog with an amount input
    converted to minor units, delete with undo, and a trash view with restore.
  - `User.currency` was added (default `USD`) so record amounts and the `Money` component have a
    currency; the one-time currency choice belongs to Settings.
- Budgets and alerts:
  - Prisma `Budget` and `BudgetAlert` models plus the `BudgetPeriod`, `BudgetScope`,
    `BudgetAlertLevel`, and `BudgetAlertPreference` enums, and the
    `20261208120000_add_budgets` migration. `User.budgetPeriod` stores the shared period and
    `User.budgetAlertPreference` stores the alert levels (default both).
  - `GET /api/budgets` returns the current period boundaries and every budget with `spent`,
    `remaining`, and `percent`. `PUT /api/budgets/period` converts all budget amounts with the exact
    days of the current week, month, or year. `PUT`/`DELETE /api/budgets/overall` and
    `PUT`/`DELETE /api/budgets/categories/{categoryId}` manage the two budget types.
  - Budgets are spending-only: category budgets must use an expense category. One overall budget and
    one budget per category are enforced, and every budget is user-scoped.
  - Alerts are stored once per budget, level, and period start. Records are evaluated after create,
    edit, and restore, and budgets after a change. `GET /api/alerts` returns the recent alerts and
    the unread count; `POST /api/alerts/{id}/read` and `POST /api/alerts/read-all` update read state.
  - Client: `/budgets` page with a weekly/monthly/yearly selector, overall and category progress,
    amount dialogs, and an alerts bell in the shared app shell showing unread counts.
- Goals:
  - Prisma `Goal` model and the `20261208140000_add_goals` migration. A goal stores a name, target
    amount, saved amount, and optional target date, all in the user's currency (minor units).
  - `GET`/`POST /api/goals` and `PATCH`/`DELETE /api/goals/{id}` list, create, edit, and delete goals
    with computed `remaining` and `percent`; every query is user-scoped.
  - Client: `/goals` page with goal cards, progress bars, add/edit dialog, and delete.
- Recurring expenses and subscriptions:
  - Prisma `RecurringRule` model, the `RecurringFrequency` enum (`WEEKLY`, `MONTHLY`, `YEARLY`), and
    the `20261208160000_add_recurring_rules` migration. A rule stores a title, amount, expense
    category, frequency, next due date, and subscription flag.
  - `GET /api/recurring?today=…` lists the rules with `isDue`, each rule's exact `monthlyAmount`, the
    due count, and the subscription monthly total. `POST /api/recurring`,
    `PATCH`/`DELETE /api/recurring/{id}` create, edit, and delete rules; every query is user-scoped.
  - `POST /api/recurring/{id}/confirm` creates one expense dated the stored due date, and
    `POST /api/recurring/{id}/skip` advances without creating a record. Both move the next due date
    to the first occurrence after today, counting from the stored date, so missed periods are not
    prompted one by one and clamped month ends do not drift.
  - The subscription tracker converts weekly amounts with `amount × 52 ÷ 12` and yearly amounts with
    `amount ÷ 12`, rounded to the nearest minor unit.
  - Client: `/recurring` page with the subscription monthly total, the rule list, due badges,
    confirm/skip actions, and an add/edit dialog. A due dialog appears in the app shell on launch
    (except on the recurring page) so due items are confirmed when the app is opened.
- Reports and the shared time period:
  - `server/src/modules/reports/` exposes `GET /api/reports?from=…&to=…` with totals (income,
    expenses, net, record count), expense spending by category with percentages, daily
    income/expense totals, and a comparison with the immediately preceding period of the same
    length (current, previous, change, percent change).
  - Without `from`/`to`, the report covers the user's full data range and skips the comparison. A
    partial range is rejected with `INVALID_REPORT_RANGE`, and all queries are user-scoped.
  - `GET /api/reports/pdf` renders the same report with PDFKit in the user's currency, named
    `cointrail-report-<end date>.pdf`.
  - Client: `useTimePeriod` keeps the chosen preset (Today, Last 7 days, This week, This month,
    Last month, This year, All time, or a custom range) in the URL so it survives navigation and
    refresh. The app shell shows the selector on Dashboard, Records, Reports, and Chat.
  - Client: `/reports` shows totals, the previous-period comparison, spending by category, income
    vs expenses, a trend chart bucketed by day/week/month, and a spending calendar, plus a
    Download PDF action. The records list also uses the chosen period and shows "No records in
    this period" when it is empty. Budgets keep their own budget period.
  - Client: the dashboard shows the period totals, spending by category, income vs expenses,
    spending trend, and budget progress, with links to reports, budgets, records, goals, and
    recurring. It handles loading, error, and "No records in this period" states.
- Settings and account management:
  - Prisma `ThemePreference` enum and `User.currencyChosenAt`, `themePreference`, `aiEnabled`,
    `receiptScanningEnabled`, `chatInsightsEnabled`, plus the `EmailChangeToken` model and the
    `20261208180000_add_settings` migration.
  - `PATCH /api/auth/settings` updates the name, theme, and AI privacy toggles;
    `PUT /api/auth/currency` sets the currency once and returns `CURRENCY_ALREADY_SET` afterwards;
    `POST /api/auth/change-password` verifies the current password when one exists;
    `POST /api/auth/email-change` emails a token and `POST /api/auth/email-change/confirm` switches
    the address. Email-change tokens are random, SHA-256 hashed, single-use, and expire after 1 hour.
  - `POST`/`PATCH`/`DELETE /api/categories` add, rename, and delete custom categories; predefined
    categories stay read-only, duplicate names per type are rejected, and a category still used by
    records or recurring rules cannot be deleted.
  - Client: guarded `/settings` page with profile and email change, password, one-time currency,
    theme, budget alert levels, custom category management, AI privacy toggles with the privacy
    notice, a deferred CSV export note, and a link to account deletion. The app shell links to
    Settings from the sidebar and a top-bar icon. The theme provider follows the saved preference.
  - Client: `/verify-email-change?token=…` page confirms the new address and refreshes the cached
    session; the shared theme provider now sits inside `AuthProvider` so it can read the preference.
- AI gateway and chat:
  - `server/src/modules/ai/` implements the gateway: provider adapters for Google Gemini, Groq,
    Mistral, and OpenRouter tried in that order, an answer shape check, and one response protocol
    (JSON `{"tool": …}` or `{"answer": …}`) that works across every provider.
  - Chat exposes exactly four fixed, user-scoped tools: spending by category, income vs expense
    totals, top N expenses, and search/list records (text, tag, category, amount, dates). The
    signed-in user's ID is added by the tool code; arguments can never widen the scope, and tool
    failures are returned to the model as an error message instead of failing the request.
  - The AI prompt carries only the currency, today's date, the chosen period, and record data in
    tool results. Names, emails, and API keys never reach a provider, and formatted money strings
    are included so the model does not do unit math.
  - Every chat request consumes one per-user daily request (`ai_usage` table, migration
    `20261208200000_add_ai`); over the limit returns `AI_LIMIT_REACHED`. Requests check
    `aiEnabled` and `chatInsightsEnabled` first and return `AI_DISABLED` otherwise. When every
    provider fails or the answer fails the shape check, chat returns 503 `AI_BUSY` with the
    "AI is busy, try again later" message.
  - Client: `/chat` page with the message list, welcome suggestions, history sent with each
    question (last 10 messages), the chosen URL period passed as `from`/`to`, a pending indicator,
    and the info-coloured busy alert. Chat is reachable from the sidebar, the top bar icon, and the
    phone "More" menu; the phone bottom navigation now has four main pages plus a "More" item.
- Auto-categorize:
  - `POST /api/ai/categorize` in the `ai` module takes the record's title, optional description,
    and type, and returns `{ suggestion: { categoryId, categoryName, source } | null }` where
    source is `AI` or `KEYWORD`. It always answers 200 with `suggestion: null` instead of an
    error, so the record dialog simply shows nothing.
  - It checks `aiEnabled` first (the receipt scanning and chat/insights toggles do not apply) and
    consumes one per-user daily AI request like chat. It seeds the default categories lazily and
    only ever suggests one of the user's own categories of the matching record type, matched
    case-insensitively.
  - The prompt sends only the record text and the user's category names of that type; names,
    emails, and amounts never reach a provider. The JSON answer is checked with Zod; anything
    unparseable or naming an unknown category counts as a failure.
  - Keyword rules are the final backup: they run when the providers fail, when the answer cannot
    be used, and when the daily limit was already reached (success criterion 2). They only point
    at the predefined category names, and the match still resolves against the user's own rows.
  - Client: the add-record dialog asks for a suggestion (debounced 700 ms) only while the
    category field is still empty on a new record, keyed by type + text so a dismissed text is not
    asked about again. The suggestion shows as an info alert ("AI suggests Food." or "Suggested
    category: Food.") with a Use action and a dismiss button; using it is the user's confirmation,
    so nothing is ever saved from AI without confirmation (invariant 5).
- Collapsible desktop sidebar (2026-12-10):
  - `client/src/shared/use-sidebar-collapsed.ts` holds the state: it reads and writes
    `cointrail.sidebar.collapsed` in localStorage wrapped in try/catch and starts expanded when
    storage fails.
  - The AppShell sidebar collapses between 260px and 72px: expanded shows the logo mark and
    "CoinTrail" text plus the menu labels; collapsed shows only the mark and centered icons with a
    right-placed tooltip per item. Items, order, the active highlight, the divider, and the
    Settings entry at the bottom are unchanged, and links keep the URL time period.
  - The toggle sits in the sidebar header with `aria-label` "Collapse sidebar" / "Expand sidebar"
    and `aria-expanded`; it uses ChevronLeft/ChevronRight outlined icons. Width animates through
    `theme.transitions`, disabled when `prefers-reduced-motion` is set.
  - The content column is now a flex sibling of a sticky sidebar, so it fills the space without a
    fixed left margin. The sidebar is still desktop-only (`md` up); phones keep the bottom
    navigation. `Logo` gained an optional `showText` prop (defaults to true) used by the collapsed
    header; landing and auth pages are unaffected.
  - Tests: `client/src/shared/AppShell.test.tsx` covers the default expanded state, the toggle and
    aria-label changes, collapsed labels and tooltips, and localStorage persistence including the
    read-failure fallback.
- Unusual spending and duplicate detection (2026-12-10):
  - `POST /api/records` now returns `{ record, warnings }` where warnings is
    `{ type: 'UNUSUAL_SPENDING' | 'DUPLICATE', message }[]`. The checks run before the write, are
    never stored, and never block saving; editing a record does not run them.
  - Unusual spending (`server/src/modules/records/records.warnings.ts`): a pure backend rule with
    no AI call. An expense warns when it is more than 3 times the user's average expense in the
    same category; the average covers the user's own non-deleted records saved before this one, so
    a first expense in a category never warns.
  - Duplicate detection: backend rules find the candidate — the same title (case-insensitive), the
    same amount, and the exact same date, expenses only. The AI (`ai.judgeDuplicate` in the `ai`
    module) only judges whether the descriptions look like an accidental repeat and writes the
    warning text, sending only title, description, formatted amount, and date.
  - When AI is off, the daily limit was reached, or every provider failed, the duplicate still
    warns with the rule-based message, so saving always works and the feature never blocks a
    record on AI. When the AI says the records are not duplicates, no warning is shown.
  - Client: after saving, the records page shows one dismissible warning-coloured alert per
    warning; creating another record replaces them, editing clears them.
  - Tests: 12 server tests (rule thresholds, category/user scoping of the average, trash
    exclusion, AI confirm/reject/off/limit/failure paths, privacy of the prompt, case-insensitive
    titles, income exclusion) and 2 client tests (warnings shown after save, none without).
- Natural language entry (2026-12-13):
  - `POST /api/ai/draft` (`ai.drafts.ts`) takes a typed sentence and returns
    `{ draft: { title, amount, type, date, categoryId, categoryName } }`. It checks `aiEnabled`,
    consumes one daily AI request, and has no keyword fallback: AI off returns 403 `AI_DISABLED`,
    over the limit 429 `AI_LIMIT_REACHED`, and an unusable answer or provider failure 503
    `AI_BUSY` with the standard message.
  - The prompt sends only the sentence, the user's expense and income category names, and today's
    date. The AI extracts the amount as plain digits (`amountText`), resolves date words such as
    "yesterday" against today, and picks one category; the server converts the amount text to
    minor units with the same digit-based math as the client and never asks the model to do unit
    math. An unparseable answer, an unusable amount, or an impossible date counts as a provider
    failure.
  - The draft's category must match one of the user's own categories of the draft's type
    (case-insensitive); an unknown name returns a draft without a category for the user to pick.
  - Client: the add-record dialog now has the Form and "Type a sentence" tabs (the "Scan a
    receipt" tab comes with the `files` module). The sentence tab drafts, then switches to the
    Form tab pre-filled with the draft — the user confirms by reviewing and saving the form, so
    nothing is ever saved from AI without confirmation (invariant 5). The busy message shows in
    the info colour; AI-off and limit messages in the warning colour.
  - Tests: 10 server tests (happy path, decimal/comma amounts, unknown category, AI-off, provider
    failure, unparseable answer/amount/impossible date, limit, privacy) and 4 client tests (draft
    pre-fills the form, missing category, busy message stays on the tab, request body).
- AI insights (2026-12-13):
  - `POST /api/ai/insights` (`ai.insights.ts`) returns
    `{ insight: { summary, period: { from, to } } }` for the chosen time period. With no dates it
    covers all of the user's records, like the reports endpoint. It checks `aiEnabled` and
    `chatInsightsEnabled` (403 `AI_DISABLED` otherwise), consumes one per-user daily AI request,
    and has no fallback: over the limit 429 `AI_LIMIT_REACHED`, an unusable answer or provider
    failure 503 `AI_BUSY`.
  - The prompt sends aggregates built only from amounts, dates, and categories (decided with
    Sahan): the period totals with formatted money, expense totals per category with percentages,
    a trend bucketed by day for periods up to 92 days and by month beyond that, and the top 5
    expenses as amount + date + category. Titles, descriptions, tags, and the user's identity
    never reach a provider, and the money is pre-formatted so the model never does unit math.
  - A period with no records is refused with 400 `NO_RECORDS_IN_PERIOD` before the daily request
    is consumed, so a deterministic refusal never costs the user a request. A `from` after `to`
    returns 400 `INVALID_INSIGHTS_RANGE`.
  - The insight is momentary text and is never stored — like the record warnings, no migration or
    read state is needed. Nothing is saved from AI (invariant 5) because the summary is only
    displayed.
  - Client: the shared `InsightsCard` (`client/src/features/insights/`) appears on both the
    dashboard and the reports page (decided with Sahan), after the spending trend chart. It has
    the Generate insights button, a pending state, the summary text, and the privacy caption; the
    busy message shows in the info colour and AI-off and limit messages in the warning colour with
    a Settings link. When AI or chat and insights are off, the card warns and disables the button.
    Call sites pass the period as a `key`, so a period change starts from a fresh card.
  - Tests: 13 server tests (happy path and prompt aggregates, all-records period, privacy of
    titles/tags/descriptions/identity, monthly buckets for long periods, empty period consuming no
    request, invalid range, AI-off, chat-off, limit, provider failure, unparseable and empty
    answers) and 7 client tests (period and body, All time body, info busy message, warning limit
    message with Settings link, both AI-off states, and generating again after a failure).
  - Verified: `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm test` (client 71,
    server 140), and `npm run build` pass.

## In Progress

- None.

## Next Up

- The remaining AI feature: receipt scanning (needs the `files` module and object storage first;
  the "Scan a receipt" dialog tab is still missing and comes with it).
- CSV import/export for records is deferred; revisit it after the core dashboard features.
- Connect production infrastructure: Neon `DATABASE_URL`, Resend domain/API key, Render API, and
  Vercel client.
- Add AI provider keys (`GEMINI_API_KEY` or any of Groq, Mistral, OpenRouter) to `server/.env` so
  real AI answers (chat, categorize, drafts, and duplicate texts) replace the fallbacks locally.

## Open Questions

- When the user turns AI off in Settings, auto-categorize shows no suggestion at all — the keyword
  backup is treated as part of the AI feature chain, so the "turn all AI features on or off" toggle
  silences it too. Confirm this reading (the alternative would keep keyword suggestions working
  without AI, since keyword rules send nothing to any provider).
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
- Google sign-in uses Google Identity Services on the client and verifies the returned ID token on
  the server with `google-auth-library`; there is no client secret or redirect flow.
- Google identities are stored by their stable `sub` in `users.googleId`. A verified Google email
  auto-links to an existing account (decided with Sahan on 2026-12-07), and `passwordHash` is
  nullable so Google-only accounts have no password until they set one.
- Authenticator-app 2FA is out of scope for the first version (decided with Sahan on 2026-12-07)
  and is listed under Out of Scope in `project-overview.md`.
- Account deletion is permanent and immediate rather than a 30-day trash item. Confirmation is the
  account's email address, not the password, so Google-only accounts can delete themselves; deleting
  the user cascades to every user-owned row.
- Categories are user-owned rows. Each user gets a copy of the 15 predefined categories, seeded
  lazily with `createMany({ skipDuplicates: true })` and a unique `(userId, type, name)` constraint,
  so category rows stay inside the user-scoping invariant.
- Records store a positive `amount` in whole minor units plus a `type` (`EXPENSE` or `INCOME`); the
  sign is derived for display. A record's `type` must match its category's `type`.
- Record dates are plain dates (`@db.Date`) and cross the API as `YYYY-MM-DD` strings, so a record
  does not shift when the server or browser timezone changes.
- The trash is a `deletedAt` timestamp. Restore clears it; a cleanup job started with the API runs at
  startup and once a day and permanently deletes records that have been in the trash for 30 days.
- `User.currency` defaults to `USD` for now. The one-time, immutable currency choice is a Settings
  feature; records always display amounts in the signed-in user's currency.
- CSV import/export is deferred (decided with Sahan on 2026-12-08). Records ship without it for now;
  the context files still list it as a Tracking feature, so it remains in `Next Up` rather than
  being removed from scope.
- Budgets share one period per user (`User.budgetPeriod`, default `MONTHLY`). Changing it converts
  every budget amount using the exact number of days in the current week, month, or year and rounds
  to the nearest minor unit (decided with Sahan on 2026-12-08). Weeks start on Monday.
- Budgets cover expenses only. A user can keep one overall budget and one budget per expense
  category; category budgets reject income categories.
- Budget alerts are rows, not notifications: one row per budget, level (`EIGHTY` or `HUNDRED`), and
  period start, so the same alert is not recreated within a period. Each alert stores its own read
  state, and `User.budgetAlertPreference` (default `BOTH`) controls which levels are created.
- Savings goals progress comes from a manually updated saved amount against the target (decided with
  Sahan on 2026-12-08); no records or accounts are linked to a goal.
- Recurring expenses are expense-only rules with no scheduler. Confirming a due rule creates one
  record dated the stored due date and jumps the next due date to the first occurrence after today;
  skipping does the same without a record (decided with Sahan on 2026-12-08). The subscription
  monthly total uses exact calendar math, `amount × 52 ÷ 12` for weekly and `amount ÷ 12` for yearly
  (decided with Sahan on 2026-12-08).
- The review period is owned by the URL (`period`, `from`, `to`) and applied to the dashboard,
  records, reports, and chat; budgets are not affected because they follow the budget period. Weeks
  start on Monday. Reports compare against the immediately preceding period of the same length and
  skip the comparison for All time (decided with Sahan on 2026-12-08).
- Reports return money in whole minor units and percentages rounded to one decimal place. The PDF is
  built with PDFKit on the server so it works for every client and never calls a PDF service.
- The account currency is chosen once and never converted (decided with Sahan on 2026-12-08).
  `currencyChosenAt` records the choice; the API rejects later changes instead of silently
  converting stored amounts.
- The theme preference is stored on the user (`SYSTEM`, `LIGHT`, or `DARK`) and applied by a theme
  provider inside the auth provider. `SYSTEM` follows the device.
- Changing an email requires the current password when the account has one, sends a single-use token
  to the new address, and keeps the current address active until confirmation. The signed-in
  session survives because access tokens identify the user, not the email.
- AI privacy switches are stored independently. Turning AI off leaves the receipt and chat
  preferences intact so re-enabling AI restores the previous choice.
- A profile photo is deferred until file storage is connected (decided with Sahan on 2026-12-08);
  the profile section documents this instead of shipping a broken upload.
- The AI gateway uses one JSON reply protocol (`{"tool": …}` or `{"answer": …}`) instead of
  provider-native function calling, so the same gateway, prompt, and tool layer work for Gemini,
  Groq, Mistral, and OpenRouter. The reply is checked with Zod; anything that does not parse counts
  as a provider failure and the next provider is tried.
- Chat tools receive their dates from the AI or fall back to the URL's chosen period, and every
  tool adds the signed-in user's ID itself (invariant 1). Tool errors are handed back to the model
  as text so one bad argument does not end the conversation.
- AI usage is counted per user per UTC day in the `ai_usage` table, so limits survive restarts and
  protect free provider quotas. The first request over the limit returns `AI_LIMIT_REACHED`.
- When no AI provider is configured or every provider fails, chat answers with 503 `AI_BUSY` and
  the "AI is busy, try again later" message; the rest of the app keeps working.
- The phone bottom navigation keeps four main pages (Dashboard, Records, Budgets, Goals) plus a
  "More" menu for Recurring, Reports, Chat, and Settings, matching the layout pattern in
  `ui-context.md`; Settings is also always reachable from the top bar.
- The overall budget is a single row with a null `categoryId`. Because `@@unique([userId,
  categoryId])` treats nulls as distinct, a partial unique index (`budgets_user_overall_key`) enforces
  one overall budget per user.
- Local development runs Prisma 7's `prisma dev` (PGlite over TCP) instead of Docker. Tests use a
  separate `cointrail_test` schema selected through `TEST_DATABASE_URL`.
- Client API types are generated from the server's OpenAPI document; no hand-written duplicate
  types.
- Auto-categorize is a suggestion endpoint, never a silent write: the client pre-fills the category
  only after the user presses Use, so the confirmation requirement (invariant 5) is met. The
  suggestion request runs only while the category is empty on a new record, so the user's own
  choice is never second-guessed and edits never re-suggest.
- Auto-categorize consumes one per-user daily AI request before calling the providers (same as
  chat). Hitting the limit is not an error for this feature: it returns the keyword suggestion, per
  success criterion 2. There is no `AI_BUSY` path because the keyword rules always run when the
  providers fail; the endpoint answers 200 with `suggestion: null` when there is nothing to suggest.
- The auto-categorize prompt carries only the record's title and description plus the category
  names of the matching type — the narrowest data that can still pick a good category, per the
  privacy list in `project-overview.md`.
- Unusual spending and duplicate warnings are computed per create request, returned with the
  response, and never stored — unlike budget alerts, they are momentary advice about the record the
  user just saved, so no migration or read state is needed (decided with the spec's wording "the
  app warns when a new record has ...").
- The duplicate rule matches expenses only (the feature is "Duplicate expense detection") with the
  same title compared case-insensitively, the same amount, and the exact same date; the category is
  deliberately not part of the match, because the same purchase miscategorized twice is still a
  duplicate. Unusual spending is expense-only by its rule ("a single expense is more than 3 times
  the user's average expense in that category").
- The duplicate check degrades gracefully instead of failing: when AI is off, over its daily limit,
  or every provider fails, the backend rule still warns with a fixed message, so a record can never
  be blocked or lost because AI is unavailable. Only the AI-refined text and the
  description-similarity judgment are lost in that case.
- Warnings are computed before the record is written, so the new record never counts toward its own
  category average or duplicate candidates and no exclusion logic is needed.
- Natural language entry pre-fills the form instead of saving: the AI returns a draft, the
  sentence tab switches to the form tab with the fields filled, and the existing Save path (with
  all its validation) is the confirmation. This keeps invariant 5 trivially true and reuses one
  tested create flow instead of adding a second one.
- The AI returns the draft amount as plain digits (`amountText`) and the server converts it to
  minor units with the same digit-based math as the client's parser, capped at the record column's
  range — the model never does unit math, matching how chat receives pre-formatted money strings.
- The draft prompt sends only the sentence, the category names, and today's date (the privacy list
  for natural language entry). A category that does not resolve against the user's own categories
  of the draft's type is returned as null, so the user picks one instead of the draft failing.
- The Vite proxy keeps `/api` same-origin in local development so httpOnly cookies work without
  cross-site configuration. Production uses `VITE_API_URL` and credentialed CORS.
- Insights shows one shared `InsightsCard` on both the dashboard and the reports page (decided with
  Sahan on 2026-12-13), placed after the spending trend chart on each. The spec does not name a
  page for the button, and both pages already carry the period selector the insights follow.
- The insights prompt receives aggregates, not raw record rows (decided with Sahan on 2026-12-13):
  period totals, expense totals per category with percentages, a trend, and the top 5 expenses,
  each an amount, date, or category with pre-formatted money strings. Titles, descriptions, and
  tags are outside the insights privacy list and never reach a provider, and aggregates keep the
  prompt small even for a year of data.
- The insights trend is bucketed by day for periods up to 92 days and by month beyond that. This
  is prompt-size engineering like chat's 10-message history cap: a year of daily rows would bloat
  the prompt, while monthly rows are still dates and amounts within the privacy list.
- Insights are momentary text and never stored, like the record warnings: the user clicks
  Generate and reads the summary, so no table, migration, or read state is needed. Regenerating
  calls the endpoint again.
- A period with no records refuses insights with 400 `NO_RECORDS_IN_PERIOD` before the daily
  request is consumed. The client disables the button in that state (like Download PDF), so the
  error is a server-side guard against stale UI, and a deterministic refusal never costs the user
  a daily AI request.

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
- Google sign-in needs a matching `GOOGLE_CLIENT_ID` (server) and `VITE_GOOGLE_CLIENT_ID` (client)
  plus the client origins in the Google Cloud OAuth client; the button stays hidden while unset.
- `prisma migrate dev` cannot create a shadow database against the local `prisma dev` server, so add
  the migration SQL by hand and apply it with `prisma migrate deploy`.
- No AI provider key is set locally, so real chat answers wait for `GEMINI_API_KEY` (or one of
  Groq, Mistral, OpenRouter) in `server/.env`; until then `/chat` shows the "AI is busy" message by
  design. Server chat tests mock the provider module, so they run without keys. Auto-categorize
  works without keys by returning the keyword suggestion.
- The local Prisma database (`prisma dev`, port 51214) can die between sessions. When server tests
  fail late in the run with 401s and "The development mailbox is empty", check the port first and
  restart with `npx prisma dev --name cointrail --detach` from `server/` — those failures are
  database connection loss cascading through sign-up, not code problems.
- `server/src/test/setup-env.ts` now treats an empty `GOOGLE_CLIENT_ID` from `.env` as unset. The
  old `??=` kept the empty string, so every Google test failed with 503 `GOOGLE_NOT_CONFIGURED`
  once the server `.env` gained a `GOOGLE_CLIENT_ID=""` line.
- When mocking `ai.providers.js` in a test, spread the real module with `importOriginal` and
  override only `completeWithProviders` — `ai.categorize.ts` and `ai.duplicates.ts` also import
  `extractJsonObject` from that module, and a mock factory that omits it makes the AI answer
  parsing throw with a 500 instead of falling back.
- Transient `ECONNRESET`/socket errors from `fetch` (AI providers, Resend, npm) are network drops,
  not code bugs: the AI gateway already falls through to the next provider or the fallback, and a
  failed npm/prisma command can simply be rerun.
- The add-record dialog keeps its tab and draft state across a close, so `RecordDialog` resets
  them in its close/submit handlers (not in an effect) — MUI keeps the closed dialog mounted, and
  the react-hooks lint rule forbids synchronous setState inside effects.
- `AuthProvider` renders children while the session query is still pending, so client tests that
  click an AI-gated button (anything reading `user.aiEnabled`) must wait for the session first —
  for example `await waitFor(() => expect(button).toBeEnabled())` before firing the click. A
  synchronous `fireEvent.click` right after render is a silent no-op on the disabled button.
- MUI v9 Alert sets the classes `MuiAlert-colorInfo` and `MuiAlert-colorWarning` (plus a bare
  `MuiAlert-standard`), not the older `MuiAlert-standardInfo`/`standardWarning` names.
- The OpenAPI generator script imports every router (`server/src/openapi/write-document.ts`); a new
  module must be added there or its routes stay out of `openapi.json` and the client types.
