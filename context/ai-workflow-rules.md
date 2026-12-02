# AI Workflow Rules

## Approach

Build CoinTrail in small steps, guided by the spec. The context files are the source of truth:

- `project-overview.md` says what the product is and which features exist.
- `architecture.md` says how the system is built and which invariants must hold.
- `code-standards.md` says how code is written.
- `ui-context.md` says how the interface looks.
- `progress-tracker.md` says what is done, what is in progress, and what questions are open.

Read the relevant files before each step. Do not infer or invent anything the files do not say.

## Scoping Rules

- Work on one feature unit at a time. A feature unit is one feature module built end to end (for example `records`: server module, client feature, tests).
- Prefer small, verifiable increments.
- Do not combine unrelated system boundaries in one step.

## When to Split Work

Split an implementation step if it combines:

- Multiple unrelated API routes
- Behavior that is not clearly defined in the context files
- More than one feature module (for example `records` and `budgets` together)
- Infrastructure changes (Docker, GitHub Actions, deployment settings) together with feature code

If a change cannot be verified end to end quickly, the scope is too broad — split it. "Verified end to end" means the unit's automated tests pass and the feature works in the running app (client and server, with the local database from Docker Compose).

## Handling Missing Requirements

- Do not invent behavior.
- If a requirement is ambiguous, stop and ask Sahan, with a suggestion. Write the answer in the relevant context file before implementing.
- If a requirement is missing, ask Sahan, with a suggestion, and add it as an open question in `progress-tracker.md`.
- Continue only with the parts of the work that do not depend on the answer.

## Protected Files

Do not modify the following unless explicitly instructed:

- Applied Prisma migrations in `server/prisma/migrations/`. Add a new migration instead of editing one.
- Generated files: the Prisma client and the client API types generated from the OpenAPI document. Regenerate them, never edit by hand.
- `node_modules/` and lock files (`package-lock.json`). Only the package manager changes them.
- `.github/workflows/` and `docker-compose.yml`.

## Keeping Docs in Sync

Update the relevant context file whenever implementation changes:

- System architecture, boundaries, storage model, or invariants → `architecture.md`
- Code conventions or standards → `code-standards.md`
- Feature scope or success criteria → `project-overview.md`
- UI colors, typography, or layout patterns → `ui-context.md`
- Progress, decisions, and open questions → `progress-tracker.md`

Do not edit a context file on your own. Propose the exact change, and wait for Sahan's approval.

## Before Moving to the Next Unit

1. The unit works end to end.
2. No invariant in `architecture.md` is violated.
3. `progress-tracker.md` reflects the work.
4. Lint, type check, and the Prettier format check pass in `client/` and `server/`.
5. Automated tests pass, and backend coverage stays at or above 70%.
6. The build passes in `client/` and `server/`.
7. The code follows `code-standards.md`, and UI work follows `ui-context.md`.

Run each check with the matching script in that package's `package.json`.
