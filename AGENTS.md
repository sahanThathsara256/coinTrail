<!-- BEGIN:react-vite-agent-rules -->

# This is a React + Vite project

Built with React and Vite (see `client/package.json` for exact versions). Do not assume Next.js APIs, file conventions, routing, or data-fetching patterns — none of them apply here.

- This is an npm-workspaces monorepo: `client/` holds the React app, and `server/` will hold the Express API.
- Frontend entry point is `client/index.html` → `client/src/main.tsx`; application code lives in `client/src/`.
- Static assets go in `client/public/` and are served from the site root.
- Use Vite conventions for environment variables (`import.meta.env`, `VITE_` prefix) — not `process.env`.
- Run `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, and `npm test` from the repository root.

<!-- END:react-vite-agent-rules -->

## Application Building Context

Read the following files in order before implementing or making any architectural decision:

1. `context/project-overview.md` — product definition, goals, features, and scope
2. `context/architecture.md` — system structure, boundaries, storage model, and invariants
3. `context/ui-context.md` — theme, colors, typography, canvas design, and component conventions
4. `context/code-standards.md` — implementation rules and conventions
5. `context/ai-workflow-rules.md` — development workflow, scoping rules, and delivery approach
6. `context/progress-tracker.md` — current phase, completed work, open questions, and next steps

Update `context/progress-tracker.md` after each meaningful implementation change.

If implementation changes the architecture, scope, or standards documented in the context files, update the relevant file before continuing.
