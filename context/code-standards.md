# Code Standards

## General

- Keep modules small and single-purpose.
- Fix root causes, do not layer workarounds.
- Do not mix unrelated concerns in one component or route.
- Every change comes with tests. Lint, type check, and tests must pass in CI before merge.
- Prettier formats all code, and the format check runs in CI.
- Stay within `project-overview.md` and `architecture.md`: do not add features, technologies, or folders they do not list. If a change needs one, ask first.
- Use the libraries already named in `architecture.md`. Adding a new dependency needs a written reason.
- Never commit secrets. Configuration comes from environment variables and CI/CD secrets.

## TypeScript

- Strict mode is required in both `client/` and `server/` (`"strict": true` in every tsconfig).
- `noUncheckedIndexedAccess` is on.
- Avoid `any`. Use explicit interfaces, or `unknown` and narrow it.
- Types come from the Zod schemas (`z.infer`). Do not write the same type a second time.
- Validate unknown external input at the boundary with Zod: request input, AI provider answers, and environment variables.
- Do not use non-null assertions (`!`) or `as` casts to silence errors, unless a comment explains why.
- Do not use `@ts-ignore` or `@ts-expect-error` without a reason in a comment.
- ESLint with typescript-eslint enforces these rules, and lint must pass in CI.
- Client API types are generated from the server's OpenAPI document, which is generated from the Zod schemas. Do not write them by hand, and do not add a shared types folder.

## React

- Use function components and hooks only. Do not use class components.
- Server data goes through TanStack Query via one typed API client module. Components never call `fetch` directly.
- Keep business rules out of React (budget conversion, alerts, duplicate and unusual spending checks). The server owns them, and the client only shows the results.
- Read the chosen time period from the URL (React Router). Do not copy it into component state or a global store.
- Every screen that loads data handles loading, error, and empty states, including "No records in this period".
- Every button, input, and chart has an accessible label, and everything works with the keyboard.
- Show money only through one shared formatting helper that converts from the smallest unit using the user's currency. Do not format or calculate money inline.
- App pages sit behind one route guard. The landing page is public.

## Express

- Each module has a thin route file, a service with the business rules, and a Zod schema file. Routes call services and contain no business logic.
- Use one central error-handling middleware. Services throw typed errors, and routes never build error responses by hand.
- Do not run long-running work inside request handlers.
- Log only with Pino (no `console.log`). Never log secrets, tokens, or receipt and personal data.

## Styling

- All colors, spacing, and type sizes come from the MUI theme. Do not use hardcoded hex values.
- Both the light and the dark theme are defined in the theme, and every component must work in both.
- Style with the `sx` prop or `styled` using theme values. Avoid inline `style` attributes and global CSS.
- Make layouts responsive with MUI breakpoints. Keep text contrast readable in both themes.
- The MUI theme in `client/src/theme/` is the single source for shape and spacing.

## API Routes

- Validate and parse request input with Zod before any logic runs.
- Enforce auth and ownership before any mutation. The user's ID comes only from the verified session.
- Return consistent response shapes:
  - Success: `{ "data": ... }`
  - Error: `{ "error": { "code", "message", "details" } }`, with the correct HTTP status code
- Document every route in Swagger from its Zod schema. Routes that return data for review accept `from` and `to` dates.

## Data and Storage

- Structured data belongs in PostgreSQL. Files (receipts and profile photos) belong in object storage, and the database keeps only a reference to the file.
- Do not store file contents (receipts, photos) in the database.
- All schema changes go through Prisma migrations. Never change the database by hand.
- Money is a whole number in the smallest unit, record dates are plain dates, and deletes are soft deletes with `deleted_at`.

## File Organization

- `client/` — The React single-page app.
- `client/src/features/<feature>/` — Pages, components, and API hooks for one feature. Feature names mirror the server modules.
- `client/src/shared/` — Shared components, the typed API client, hooks, and helpers such as the money formatter.
- `client/src/theme/` — The MUI light and dark theme.
- `server/src/modules/<name>/` — One feature: `<name>.routes.ts`, `<name>.service.ts`, `<name>.schema.ts`, and its tests.
- `server/src/shared/` — Middleware, error classes, config, the logger, and the Prisma client.
- `server/prisma/` — The Prisma schema and migrations.
- `docker-compose.yml` — Local development: PostgreSQL, `server/`, and `client/`.
- `.github/workflows/` — GitHub Actions pipelines.
- Tests live next to the code they test (`*.test.ts` or `*.test.tsx`).
- Naming:
  - Files and folders use kebab-case. React component files use PascalCase.
  - Variables and functions use camelCase.
  - Types, interfaces, and components use PascalCase.
  - Zod schemas use camelCase and end with `Schema`.
