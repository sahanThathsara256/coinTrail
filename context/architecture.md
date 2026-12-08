# Architecture Context

## Stack

| Layer                | Technology                                                                         | Role                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Language             | TypeScript (frontend and backend)                                                  | One language everywhere; API types can be shared between `client/` and `server/`                        |
| Repository           | One monorepo with `client/` and `server/`                                          | One GitHub repo and one CI/CD pipeline                                                                  |
| Frontend framework   | React + Vite (single-page app)                                                     | Landing page and the signed-in app in one frontend                                                      |
| UI                   | Material UI                                                                        | Components and the light and dark theme                                                                 |
| Routing and data     | React Router + TanStack Query                                                      | Pages, data fetching and caching; the chosen time period lives in the URL                               |
| Charts               | Recharts                                                                           | Dashboard charts; the calendar view is built as a separate component                                    |
| Backend framework    | Node.js + Express (TypeScript)                                                     | REST API, business rules, AI gateway                                                                    |
| Validation and docs  | Zod + OpenAPI (Swagger UI)                                                         | Checks all API input; the Swagger docs are generated from the same Zod schemas                          |
| ORM                  | Prisma                                                                             | Typed database access and migrations                                                                    |
| Database             | PostgreSQL on Neon                                                                 | All relational data                                                                                     |
| File storage         | S3-compatible object storage (for example Cloudflare R2)                           | Receipt files and profile photos                                                                        |
| Auth                 | Own code: JWT in httpOnly cookies, `google-auth-library`, bcrypt/argon2                 | Email/password and Google sign-in, password hashing                                                      |
| Email                | Resend (with a custom domain verified in Resend)                                   | Sign-up verification, new-email verification, password reset                                            |
| AI                   | Backend `ai` module with providers: Google Gemini, Groq, Mistral, OpenRouter (free models) | Tried in this order; the first provider that answers is used                                    |
| PDF reports          | PDFKit or pdfmake (backend)                                                        | Builds the report PDF for the chosen period                                                             |
| Rate limiting        | `express-rate-limit` + PostgreSQL counters                                         | Login and general limits; per-user AI request limits                                                    |
| Logging and errors   | Pino (JSON logs) + Sentry                                                          | Structured logs and error reports                                                                       |
| Testing              | Vitest + Supertest (backend, real test PostgreSQL), React Testing Library (frontend) | Backend coverage target is 70%                                                                        |
| Containers and CI/CD | Docker (Compose for local development), GitHub Actions                             | Local environment; lint, type check, tests, build, and database migrations                              |
| Hosting              | Vercel (frontend), Render (backend), Neon (database)                               | Free plans; a ping service keeps the backend awake                                                      |

## System Boundaries

- `client/` — The React single-page app. It owns the landing page, sign-up and sign-in pages, the dashboard, records, budgets, goals, recurring expenses and subscriptions, reports, chat, and settings. It owns the time period selector and keeps the chosen period in the URL. It only talks to the backend API. It never calls an AI provider, the database, or object storage directly.
- `server/` — The Express API. It owns all business rules, validation, authentication, and every call to the database, object storage, email, and AI providers.
- `server/src/modules/auth/` — Sign-up, sign-in (email/password and Google), email verification, password reset, sessions, and account actions (profile, account settings, delete account). The module list has no separate users module, so account settings also live here.
- `server/src/modules/records/` — Income and expense records, tags and notes, search and filters, the trash bin, and CSV import and export. When a record is created it asks the `ai` module for a category suggestion and runs the duplicate and unusual spending checks.
- `server/src/modules/categories/` — Predefined and custom categories.
- `server/src/modules/budgets/` — The shared budget period, per-category and overall budgets, period conversion, and budget alerts.
- `server/src/modules/goals/` — Savings goals and their progress.
- `server/src/modules/recurring/` — Recurring rules (weekly, monthly, yearly), the "due now" list, and the subscription flag used by the subscription tracker.
- `server/src/modules/ai/` — The AI gateway: provider adapters, failover, output checking, and the AI features (auto-categorize, natural language entry, chat with my data, insights, receipt scanning, and the AI part of duplicate and unusual spending detection). It checks the user's AI settings before every call.
- `server/src/modules/reports/` — Dashboard totals and chart data, the "compare with the previous period" data, calendar data, and the PDF report. All of it works on a `from` and `to` date range.
- `server/src/modules/files/` — Upload, storage, and removal of receipt files and profile photos in object storage.
- `server/prisma/` — The Prisma schema and migrations.
- `docker-compose.yml` (repository root) — Local development: PostgreSQL, `server/`, and `client/`.
- `.github/workflows/` — GitHub Actions pipelines.

## Storage Model

- **PostgreSQL (Neon)**: All relational data. This covers users and account settings, income and expense records, categories, budgets, budget alerts, savings goals, recurring rules, and per-user AI request counters. Every user-owned row belongs to exactly one user.
  - Money amounts are whole numbers in the smallest unit of the user's currency (for example, cents).
  - A record's date is a plain date with no time.
  - Records are soft-deleted with a `deleted_at` date. A cleanup job removes them for good after 30 days.
  - A budget alert row is stored once per budget, per level (80% or 100%), per budget period, and has a read state.
  - A recurring rule stores its next due date.
- **Object storage (S3-compatible)**: Receipt files (JPG, PNG, or PDF, up to 5 MB) and profile photos. A receipt file is attached to one record and is removed when that record is deleted for good.
- **Browser**: The auth cookies and the chosen time period (in the URL).
- **Environment variables**: Secrets and settings, such as the database URL, provider API keys, and the AI and rate limit values. They stay on the server and in CI/CD secrets.

## Auth and Access Model

- Users sign in with email/password or Google. Email/password users must verify their email first; Google users are already verified.
- A session is a short-lived JWT access token plus a refresh token, both stored in httpOnly cookies. Because the frontend (Vercel) and the backend (Render) are on different domains, the cookies use `SameSite=None; Secure`, and CORS allows only the frontend origin with credentials.
- Every record, category, budget, alert, goal, recurring rule, and file belongs to a single user. There is one user role and no admin.
- Only the owner can read or change a resource. The user's ID always comes from the verified session, never from request input or from AI output.
- Route protection is applied in two places: the API rejects requests without a valid session, and the client only shows app pages to signed-in users.

## Invariants

1. User scoping: every database query and file access uses the signed-in user's ID taken from the session, never from request input or AI output.
2. AI is called only through the backend `ai` module. A user's name and email are never in an AI request, and every AI call first checks the user's AI settings.
3. Request handlers do no long-running background work. The only scheduled work is the small daily cleanup job.
4. Money is always a whole number in the smallest unit, never a floating-point number. Record dates are plain dates.
5. Nothing is saved from AI or from a recurring rule without the user's confirmation (auto-categorize, natural language entry, receipt scanning, recurring expenses).
6. Deleted records are soft-deleted. Only the cleanup job removes them for good, together with their receipt files.
7. Budgets always follow the budget period. The time period selector only changes what is shown.
8. All API input is checked with Zod, and the Swagger docs are generated from the same schemas.

## API Communication

- The client talks to the server over HTTPS with a REST JSON API. Requests send the auth cookies (credentials included).
- Each feature module exposes its own routes. Zod schemas validate every request, and the OpenAPI document (served as Swagger UI) is generated from the same schemas.
- **Time period**: the browser turns the chosen period (for example "This month") into `from` and `to` dates in the user's own timezone and keeps them in the URL. Every endpoint that returns data for review (records list, dashboard, reports, PDF, insights, chat) receives these two dates. Budgets do not use them.
- TanStack Query caches responses per request, and refetches data after a change.
- The frontend never receives provider API keys and never calls AI providers.
- Login and general requests are rate-limited; AI endpoints also have per-user limits.

## AI Integration and Data Flow

All AI features go through one `ai` module in `server/`.

1. A feature module (for example `records`) asks the `ai` module for a result.
2. The `ai` module checks the user's AI settings (all AI on or off, receipt scanning on or off, chat and insights on or off) and the user's AI request counter.
3. It builds the request with only the data that feature needs (see the privacy list in `project-overview.md`). The user's name and email are never added.
4. It tries the providers in this order: Google Gemini, Groq, Mistral, OpenRouter (free models). If a provider fails or hits its limit, it tries the next one.
5. It checks the answer with Zod. An answer that does not match the expected shape counts as a failure.
6. It returns the result to the feature module. Suggestions are shown to the user, who confirms or edits them before anything is saved.

**Failure behaviour**: Auto-categorize falls back to simple keyword rules when all providers fail. Other AI features return the message "AI is busy, try again later". The rest of the app keeps working.

**Feature details**

- **Auto-categorize and natural language entry**: The AI returns a suggested category or a draft record. The user confirms.
- **Receipt scanning**: A vision-capable model in the provider chain reads the receipt file directly. Only providers that accept files are used for this feature. The result is a draft record for the user to confirm, and the file is stored in object storage.
- **Chat with my data**: The AI can only call four fixed query tools. It never writes SQL. Each tool adds the signed-in user's ID itself.
  - Spending by category for a period
  - Income vs expense totals for a period
  - Top N largest expenses for a period
  - Search and list records (text, tag, amount, category, dates)

  The period is the chosen time period, or one the user names in the question. The AI supplies the dates as tool arguments.
- **Insights**: The backend sends only amounts, dates, and categories from the chosen time period.
- **Unusual spending and duplicate detection**: Backend rules decide the result. Unusual spending means a single expense is more than 3 times the user's average expense in that category. A duplicate means the same title, amount, and date as an existing record. The AI only judges whether the descriptions are similar (duplicates) and writes the warning text.

## Recurring Expenses and Subscriptions

- A recurring rule stores its frequency (weekly, monthly, or yearly) and its next due date. There is no scheduler.
- When the user opens the app, the backend returns the rules that are due now (next due date on or before today). The user confirms or skips each one. Confirm creates the expense dated the stored due date and records nothing for the other missed periods; skip records nothing. Either action moves the next due date to the first occurrence after today, counting intervals from the stored date so a clamped month end does not drift.
- The subscription tracker is a view of the recurring rules that are marked as a subscription. It shows the total monthly cost: weekly is `amount × 52 ÷ 12` and yearly is `amount ÷ 12`, rounded to the nearest minor unit.

## Security and Privacy

- Passwords are hashed with bcrypt or argon2. Everything uses HTTPS only.
- Login attempts are limited (`express-rate-limit`). AI requests are limited per user with counters in PostgreSQL, and the limit values come from environment variables, so they survive a server restart and protect the free provider quotas.
- Cookies are httpOnly, `Secure`, and `SameSite=None`. CORS allows only the frontend origin.
- Zod validates all input. Uploads are limited to JPG, PNG, or PDF, up to 5 MB.
- Every query is scoped to the signed-in user (see Invariant 1).
- AI privacy: provider API keys stay on the server, the name and email are never sent, each feature sends only the data it needs, and the user can turn AI features off in settings. The app shows a privacy notice.
- Errors go to Sentry and structured logs go through Pino.

## Deployment Architecture

```
Browser
  ├── Vercel: client/ (React + Vite static build)
  └── Render: server/ (Express, running as a Docker container)
        ├── Neon: PostgreSQL
        ├── Object storage: receipt files and profile photos
        ├── Resend: transactional email
        └── AI providers: Gemini → Groq → Mistral → OpenRouter
```

- **Environments**: Local and production only. Local uses Docker Compose (PostgreSQL, `server/`, and `client/`).
- **CI/CD (GitHub Actions)**: lint, type check, tests with the 70% backend coverage check, and build. A pipeline step applies the Prisma migrations before the deploy.
- **Deploy**: Vercel deploys `client/` from the main branch. Render deploys `server/` as a Docker image.
- **Free hosting**: A free ping service keeps the backend awake. The 3-second page load target applies once the server is awake.
- **Cleanup job**: Runs when the backend starts and once a day. It removes records that have been in the trash for 30 days, together with their receipt files.
- **Backups**: The database is backed up automatically on a regular schedule, using the database host's features. Check the free plan's backup limits.
- **Email**: Resend needs your own domain verified to send to real users.

## Architectural Decisions

| Decision | Reason |
| -------- | ------ |
| Monorepo with `client/` and `server/` | One repo, one CI/CD pipeline; Vercel builds `client/` and Render builds `server/` |
| TypeScript on both sides | Fewer bugs; shared API types |
| React + Vite single-page app with Material UI | Fast builds, ready-made components, and a light and dark theme |
| TanStack Query with the time period in the URL | Caching and refetching are built in, and the period survives a refresh |
| Recharts for charts | Popular and simple for React; the calendar view is built separately |
| Feature modules in `server/` | Code is found by feature, matching the overview's feature groups |
| Prisma | Typed queries and built-in migrations |
| Zod schemas generate the Swagger docs | One source of truth; docs cannot drift from the code |
| JWT in httpOnly cookies (access + refresh) | Safer against XSS than localStorage; works across Vercel and Render with `SameSite=None; Secure` and CORS |
| Own auth code instead of a hosted auth service | Full control over email verification and data rules |
| Recurring due items found when the user opens the app (no scheduler) | A free Render server can sleep, so a scheduled job could miss days; the stored next due date keeps missed items listed |
| Soft delete with a daily cleanup job | Backs the 30-day trash bin and removes receipt files at the same time |
| Money in the smallest unit; plain record dates; browser sends `from`/`to` in the user's timezone | Exact totals; "today" and "this month" match what the user sees; no timezone setting is needed |
| One `ai` gateway with a provider adapter each | Failover, output checking, and settings checks are in one place; API keys stay on the server |
| Vision-capable models read receipts directly | Matches the overview, which sends the receipt file to the AI; the file does not need extra OCR software on a free server |
| Backend rules decide unusual spending and duplicates | Results are exact and testable; AI only judges description similarity and writes the warning |
| Per-user AI counters in PostgreSQL | Limits survive restarts and protect the free provider quotas |
| Budget alerts are stored, one per budget, level, and budget period | No repeated alerts, and the user can mark them as read |
| Budget period conversion uses the exact days of the current month or year | The converted amount follows the real calendar. The same monthly amount can convert to a different weekly amount in different months, so tests must use fixed dates |
| Backend PDF generation (PDFKit or pdfmake) | Light on a free server; the PDF does not depend on the user's device |
| Render deploys the backend as a Docker image | The backend runs the same container locally and in production |
| Prisma migrations run in GitHub Actions before deploy | Database changes are applied by the pipeline, not by hand |
