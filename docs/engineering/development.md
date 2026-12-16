# Development Workflow

## Local work

Setup, environment variables and quality commands are in the [root README](../../README.md).
Read [architecture](architecture.md), [frontend](frontend.md) or [database](database.md) for the area being changed.
For demos or manual QA with synthetic data, the [local demo kit](../../scripts/demo/README.md) starts the local stack, seeds demo accounts and runs the app (Linux/macOS and Windows).

## Role journeys against a local Supabase (B5)

`frontend/tests/integration/*.journey.ts` exercise the real frontend service layer (`src/domains/*/api.ts`, `src/lib/*.ts`) against the isolated local stack, authenticated as real Supabase Auth users. Start the stack, reset it to the synthetic seed and run:

```bash
supabase start
supabase db reset --local
cd frontend
npm ci
npm run test:integration
```

The global setup creates one login-capable synthetic account per role and branch (plus an inactive seller and a global administrator) with the service-role key, and the teardown disables and soft-deletes them; the journeys only use each user's authenticated client and reserve the service-role client for balance/audit assertions. CI runs the suite in the `Validar migraciones Supabase` job after `supabase test db`, exporting `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from `supabase status -o env`; those variables override the CLI lookup when running elsewhere. The unit suite does not collect `tests/integration/*.journey.ts`.

## Git and review

- `develop` is integration; `main` is the production release branch.
- Branch flow: create a short-lived branch from `develop` (for example `fix/<topic>` or `feature/<topic>`), open a PR to `develop`, and release with a PR from `develop` to `main`. The PR follows `.github/pull_request_template.md` (summary, linked issues, Beads ID, validation, database impact, UI evidence) and `.github/CODEOWNERS` requests the maintainer's review. The historical `feature/{ventas,bodega,produccion,administracion}` branches were archived as `archive/feature-*` tags on 2026-10-13.
- Archive a branch that is no longer active as a tag before deleting it (`git tag archive/<branch> <branch>`, push the tag, then delete the branch) so its commits remain reachable; do not archive or delete without a team decision.
- Integrate through reviewed PRs, normally with squash. Explicit user requests can authorize direct work on `develop`.
- Use Conventional Commits, an imperative summary and at most 72 characters; reference the HU or issue when useful.
- Review the diff and preserve other sessions' files, branches and stashes. Match commit/push/PR/deployment actions to the actual authorization.
- Explain the problem, resulting behavior, validation and material limits in the PR or handoff; link existing evidence instead of copying it.

## CI and deploy

`.github/workflows/ci.yml` runs lint, build, a privileged-key scan of `dist/`, the bundle budget and tests plus a basic migration-text check on PRs and pushes to develop/main. On a push to develop, the development deploy runs only after both jobs succeed; production deploys from `main` run lint/build/tests first and then wait for the `production` environment approval. Manual redeploy/rollback uses the `ref` input of the deploy workflows, available once those files exist on `main`. `.github/workflows/health.yml` checks production availability every 30 minutes and maintains the incident issue; see [CI and deployment](deployment.md) for details, the runbook and the limits that remain open.

## Quality

For frontend changes, run lint/build and tests exercising the affected behavior. Vitest/Testing Library does not certify remote RPC, RLS or trigger behavior; use isolated integration evidence for those changes.
For documentation/configuration, check syntax, references and dated claims. For changed scripts, verify the relevant real workflow without production fixtures. Repeat checks when new changes or unresolved failures justify it.
Keep tasks and execution status in Beads: run `bd prime` to recover durable context and close work only when its acceptance criteria are met. A screen or successful build does not establish a user story's acceptance; consult [implementation status](../status/user-stories.md).

## Browser QA walk and monkey test

`frontend/scripts/qa/recorrer.mjs` signs in as each role in `scripts/qa/plan.dev.json` and visits its routes at 390px and 1280px. It reports console and page errors, HTTP responses of 400 or more, horizontal overflow, error alerts, unexpected redirects, and denied routes that open. `npm run qa:monkey` also runs [gremlins.js](https://github.com/marmelab/gremlins.js) with a fixed seed (400 random actions per page), except on the `sinMonkey` pages, where random clicks could deactivate users or change the catalog.

Run it against a local Vite server connected to ondina-dev, never against production (the script refuses the production URL):

```bash
npm run dev -- --port 5199
QA_BASE_URL=http://localhost:5199 QA_CUENTAS=/path/outside/repo/ondina-dev-usuarios.txt npm run qa:monkey
```

`QA_CUENTAS` points to a local file with `email password` lines; it never goes into the repository. Set `CHROME` to a browser path if Playwright's own browser is not installed (`npx playwright install chromium`). The monkey can create test records in ondina-dev.
