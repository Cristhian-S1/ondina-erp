# Orca Orchestration

Use this section when supervised execution is requested. Claude Code coordinates Claude Code and OpenCode workers; the user selects models, recorded per role in [roles](#worker-roles-and-ownership). Read the task's Beads issue and load the version-matched `orca-cli`/`orchestration` guides before runtime actions.

| Need | Reference |
| --- | --- |
| Roles, models, ownership and "done" | [Roles](#worker-roles-and-ownership) |
| Handoffs, human review and escalation | [Handoffs](#handoffs-review-and-escalation) |
| Dispatch specification | [Task template](#worker-task-specification) |
| Sprint 2 stages to dispatch (product plan, not orchestration) | [Sprint 2 plan](../status/sprint-2/README.md) |
| Profile template (values for commands) | [Example profile](profiles.example.json) |

## Execution boundaries

The catalog has eight worker slots and one coordinator. Start with at most three concurrent workers plus the coordinator, activating only independent work. The coordinator does a small task itself, with review where required.
The example has `enabled: false` and `model: null`. It is a project planning template, not native Orca configuration; reading it does not configure or start a fleet. The role/model table in [roles](#worker-roles-and-ownership) is the current user assignment; reconcile the ignored local profile with it before dispatch.
Beads owns product tasks/acceptance. Orca Run/Task/Dispatch owns execution attempts and references the Beads ID. Runtime receipts and verified results establish progress; a live terminal does not establish completion.

## Coordinator prompt

> Read docs/orchestration/README.md and the orca-cli/orchestration skills. Load the guides from the selected Orca executable. Review my local profiles and the Beads issue/dependencies. Select an independent wave with explicit file ownership, verified effective models and at most three workers. Within the requested execution scope, prepare runtime/worktrees from origin/develop, validate each delivery, settle its Dispatch and integrate authorized changes.

Requested Orca supervision must use its actual runtime rather than unregistered native subagents. Do not choose models for an empty profile or a profile missing from the assignment table. See [agent tools](../agents/tools.md) for client-specific MCP and memory configuration.

## Orca Setup

### Resolve and load the guide

Read `orca-cli` first. Use `ORCA_CLI_COMMAND` when supplied, otherwise `orca-dev` in an Orca dev session, `orca-ide` on Linux outside a managed terminal, or `orca` in the other supported managed environments. Reuse the selected executable; do not fall through to another build.
Bare Linux `orca` can launch GNOME's screen reader. The examples below use `orca-ide`; substitute the executable verified for the session.

```bash
orca-ide skills get orca-cli --json
orca-ide skills get orchestration --json
orca-ide status --json
```

When startup is authorized and the app is stopped, use `open --json` and check status. For `runtime_access_denied`, fix sandbox access rather than restarting. Do not create Runs/workers while the runtime is inaccessible; discover unsupported flags with `--help`.

### Coordinator, repository and profiles

Run Claude Code in an Orca-managed coordinator terminal so the caller/inbox identity is known. Outside that terminal, use the selectors required by the guide; never infer IDs from a role name.
Discover the repository with `repo list --json`, register its real path if needed using the documented command, and retain the returned full ID. Verify the repo and base reference before changing settings.
Copy `profiles.example.json` to ignored `profiles.local.json`, fill it from the user's assignment in [roles](#worker-roles-and-ownership) and review concurrency. This template supplies values for commands; it does not replace Orca's native configuration.

### Worktrees and dispatch

Use separate implementation worktrees from `origin/develop`, with one writer per shared path. Load conditional references before remote placement or uncertain recovery:

```bash
orca-ide skills get orchestration --reference references/placement-and-remote.md --json
orca-ide skills get orchestration --reference references/coordinator-loop.md --json
```

For the documented OpenCode model override, prepare an existing worktree before dispatch and verify host/client support. Inspect existing terminals; remove only an unused shell confirmed to belong to this setup.
Install dependencies and development-only environments per worker. Keep credentials out of Git and production out of fixtures.
The repo's Orca setup hook is `npm ci --prefix frontend` (verified with `repo list --json` on 2026-10-21); the root has no `package.json`, so a `pnpm install` setup would fail with `ERR_PNPM_NO_PKG_MANIFEST`. If `repo list` shows a different setup script, create worktrees with `--setup skip` and run `npm ci --prefix frontend` inside each worker's worktree.

### Supervised loop

Create a Run and dispatch the first independent wave using the current guide and [task template](#worker-task-specification). Wait in bounded intervals for `worker_done`, `escalation` and `question`; use the Run selector when the guide requires it.
Validate receipts, active Dispatch identity, outcome, diff and evidence before integration. Reply to questions through the coordinator, settle the delivery before its ack, and release/reuse workers through the documented lifecycle.
For `outcome_unknown`, residual resources or timeouts, inspect the worker and follow its recovery action instead of blind retries. The selected executable's guide is authoritative for command syntax.

## Claude Code and OpenCode Clients

Orca owns workspaces, execution and the message/lifecycle protocol. Claude Code and OpenCode are agent clients; providers/models are configured for the client running each role. Claude can coordinate OpenCode without sharing their MCP, credentials or memory automatically.

### Instructions and tools

Claude uses `CLAUDE.md` and its imported common instructions, path-scoped rules and shared skill symlinks. OpenCode retains its existing configuration/plugins and discovers the shared `.agents/skills/` source.
Check `opencode --version` and the installed CLI/API documentation before choosing a diagnostic. OpenCode 2 removed the V1 `debug skill`/`--pure` commands. Inspect the registered catalog through its skill API with the intended project location, and verify returned paths/content rather than accepting a global catalog as project discovery.
OpenCode 2 recognizes `disable-model-invocation`; its `metadata.opencode/autoinvoke` can override that setting. Verify version-specific behavior and permissions; the worker specification retains explicit workflow and authorization boundaries.

### Model overrides

Use the user's assignment in [roles](#worker-roles-and-ownership); leave a role's model unset until the user chooses it, then verify the exact available ID and client/host support. Roles assigned the OpenCode client default run without a model override, so the existing-worktree constraint below does not apply; confirm the effective default instead. Compare `launch.requested` with `launch.effective`; arguments alone do not establish the effective model.
The installed guide permits `--model` for a new Claude terminal; `--effort` requires a supported model. OpenCode's documented override requires an existing worktree and host validation, and does not accept `--effort`. Reload the version-matched guide before relying on these constraints.

Workers ask blocking questions through the Dispatch preamble and retain exact Run/Task/Dispatch/terminal identities. The coordinator verifies results before integration/publication; a chosen model does not replace evidence.

Sources: [Claude instructions](https://code.claude.com/docs/en/memory), [OpenCode 2 agents](https://dev.opencode.ai/v2/docs/agents/) and [skills](https://dev.opencode.ai/v2/docs/skills/), plus the selected Orca executable's guide.

## Worker Roles and Ownership

This catalog records the user's client/model assignment (2026-10-21) for supervised Orca work. It is a menu of clients, models and write permissions, not a team to staff: activate a profile only when a task needs it. Model choices belong to the user; do not change them, substitute another model or invent a model ID. Handoffs, human review points and escalation are in [handoffs](#handoffs-review-and-escalation).

### When to delegate

The coordinator decides per task whether to delegate at all. Do small or single-context work directly: a worker must re-read the code it touches, so a handoff costs more than it saves when the coordinator already holds that context. Delegate when the work splits into independent pieces that are each large enough to repay that start-up reading, such as stories in different domains, an isolated CI change or a parallel investigation.
Split by the context each piece needs, not by layer. A story that touches a migration, its `api.ts`, a page and their tests is one vertical slice owned by one worker; splitting it into backend, frontend and testing workers makes each re-read the same code and passes the contract between them as a lossy summary. Give each worker a compact result to return, and do not repeat a lookup a worker already reported.

### Assignment

| Profile | Use for | Client | Model (user-selected) | Slots | Default access |
| --- | --- | --- | --- | ---: | --- |
| Coordinator | Planning, small or single-context changes, integration | Claude Code | Opus 5.5 (`claude-opus-5-5`) | 1 | Read all; write what it implements or integrates |
| `app-slice` | A story or fix led by UI/domain work, end to end with its tests | Claude Code | Sonnet 5.5 (`claude-sonnet-5-5`) | 2 | Write the slice's assigned paths |
| `database-slice` | A story or fix led by schema, RLS/grants, RPC or triggers, end to end with its tests | Claude Code | Unset (user to choose; Codex retired 2026-12-14) | 2 | Write the slice's assigned paths, migrations included |
| `tests-docs` | Test-only or documentation-only tasks (e2e coverage, story status after verification) | OpenCode | Client default (DeepSeek v4.1 Flash) | 2 | Write assigned tests, fixtures or docs |
| `ci-cd` | Workflows, Vercel configuration, operations | Claude Code | Unset (user to choose; Codex retired 2026-12-14) | 1 | Write assigned workflow/ops paths |
| `security-review` | Independent review of candidates that need it | Claude Code | Sonnet 5.5 (`claude-sonnet-5-5`) | 1 | Read-only |

The IDs in parentheses are the ones this session's client documents; verify each against the client before launch and compare `launch.requested` with `launch.effective` ([clients](#claude-code-and-opencode-clients)). For the OpenCode profile, do not pass a model override: confirm that the effective default is DeepSeek v4.1 Flash and stop if it is not.
The ignored `profiles.local.json` uses these profile names; keep it in line with this table before dispatch. Neither profile file is native Orca configuration.

**Capacity:** eight worker slots plus one coordinator. **Initial concurrency:** at most three workers plus the coordinator. Reduce it for small work; increase only for independent tasks and an explicit capacity/budget decision.

### Coordinator

- **Responsibilities:** decide what to do directly and what to delegate, select an independent wave from Beads, write each task specification, assign exclusive paths, verify effective models, answer worker questions, validate deliveries, integrate authorized changes into `develop` by cherry-pick and keep Beads current.
- **Inputs:** user request and authorization scope, Beads issues/dependencies, [story status](../status/user-stories.md), requirements, worker reports.
- **Outputs:** its own changes when it implements them, task specifications, settled Dispatches, integration commits within scope, Beads updates, a wave summary for the user.
- **Done:** every Dispatch in the wave is settled; integrated changes passed the area checks below and security review where required; Beads reflects the verified result; open questions are listed for the user.

### Area rules and done criteria

These apply to whoever changes the paths, coordinator or worker. Every worker reads `AGENTS.md`, its Beads issue and the [task specification](#worker-task-specification). "Done" always includes a runtime `worker_done` for the active Dispatch with changed files, commands run with results, limits and open questions; terminal liveness or a commit alone is not completion.

- **Frontend** (`frontend/src/domains/<domain>/**`; `frontend/src/components/**` and `frontend/src/lib/**` only when listed in the task): follow [frontend conventions](../engineering/frontend.md) and the domain layout in `CLAUDE.md`. Never edit `frontend/src/types/database-generated.types.ts`, `package.json`/`package-lock.json`, `vercel.json` or `supabase/**` unless the task grants that path. Done: `npm run lint`, `npm run build` and `npm run test` pass from `frontend/`; colocated tests cover the change; responsive checks at 375/768/1280 px; no direct Supabase client use outside `api.ts`; stock, cancellation and audit logic not reimplemented in the frontend.
- **Database** (`supabase/migrations/**` with one writer per wave, `supabase/tests/**`, `supabase/functions/**`, `supabase/config.toml` when granted, `bd/**`, and `frontend/src/types/database-generated.types.ts` with one writer): follow [database](../engineering/database.md) and the identity/role/sucursal security contract. Done: migrations apply on a clean local stack; pgTAP passes, including foreign-identity, wrong-sucursal and wrong-role cases; types regenerated; no production `supabase db push` or remote change; secrets referenced only by name.
- **Tests** (`frontend/tests/**`, assigned `*.test.ts(x)` files not being edited by another worker in the same wave, `supabase/tests/**` when granted): synthetic fixtures only, against an isolated local Supabase. Done: every acceptance criterion has a named test or a recorded manual check with result; failures that belong to someone else's change go back through the coordinator.
- **Documentation** (assigned paths under `docs/**`, not `docs/orchestration/**` unless granted, and `README.md` files): document only verified results. Done: English for engineering text, Spanish business wording preserved; links resolve; dates and evidence sources recorded; no unverified acceptance claim.
- **CI/CD and operation** (`.github/**`, `frontend/vercel.json` when granted, `docs/engineering/{deployment,security,observability,backups}.md` when granted): follow [deployment](../engineering/deployment.md), [security](../engineering/security.md) and [observability](../engineering/observability.md). Done: workflows validate and the relevant CI run passes on the branch; no secrets in Git; production deploys, secret changes and provider settings are left as human actions.

### Security/review

- **Responsibilities:** independent review of candidate diffs for auth, RLS/grants, Storage access, secrets, data privacy and integrity; uses the `code-review`/`security-review` skills.
- **Inputs:** candidate diff, contracts, test evidence.
- **Outputs:** findings ranked by severity with file/line and a pass/block verdict.
- **Allowed files:** none (read-only). A fix goes back to whoever owns the change.
- **Done:** verdict recorded for every candidate touching auth, RLS, Storage, external integrations or personal data; blocking findings are resolved or accepted by the user.

### Ownership

Assign explicit paths to every delegated task. Reserve one writer for shared client/types, lockfiles, migrations and root rules. Workers use their own worktrees from `origin/develop`; a shared database still requires serialized migrations and isolated test data.

### Waves

1. Coordinator confirms scope, acceptance and dependencies, and decides what it does directly.
2. Independent slices proceed in parallel, each with its own tests. When one slice changes a schema another slice consumes, the schema change lands first.
3. Security/review checks the candidates that need it; owners address findings and the coordinator checks the result.
4. The coordinator integrates within authorization, updates story status or delegates it to `tests-docs`, and settles each attempt.

## Handoffs, Review and Escalation

Applies to the roles in [roles](#worker-roles-and-ownership). Orca's runtime protocol (Run/Task/Dispatch, `worker_done`, `question`, `escalation`) carries every handoff; the selected executable's guide is authoritative for command syntax.

### Handoff rules

1. **Coordinator → worker:** a complete [task specification](#worker-task-specification) with Beads ID, profile, verified model, exclusive paths, acceptance criteria and validation commands. A worker without exclusive paths does not start.
2. **Schema change → dependent slice:** only when separate slices share a schema change. The contract (table/RPC/Storage path names, argument and error shapes, policies) plus regenerated `database-generated.types.ts` arrives as a reviewed branch; the dependent slice starts against that branch, not against an assumed schema.
3. **Candidate → Security/review:** required for any change to auth, RLS/grants, Storage, Edge Functions, external integrations, secrets handling or personal data. The reviewer returns pass/block with findings.
4. **Verified result → story status:** only after the coordinator accepts the result; documentation cites the Beads issue and the evidence date.
5. **Worker → Coordinator:** `worker_done` with changed files, commands run with results, limits and open questions. The coordinator validates the diff and evidence before settling the Dispatch.
6. **Integration:** worker branches reach `develop` by cherry-pick of reviewed commits, not by merge, preserving other sessions' work.

### Human review points

The coordinator stops and asks the user before:

- approving scope for a story marked as a decision (`question` label) or changing acceptance criteria;
- any migration that changes existing tables or policies, and before any remote database action (`supabase db push`, `apply_migration`, branch merge) — see [database](../engineering/database.md);
- creating or changing secrets, provider accounts (Meta/WhatsApp, Vercel, Supabase), paid services or data-retention rules;
- adding or upgrading dependencies;
- push, pull request, deployment, issue closing or GitHub comments;
- switching a profile's model or client, including any quota fallback;
- accepting an unresolved Security/review block.

### Escalation

A worker sends `question` (blocking) or `escalation` to the coordinator when:

- the task needs a path it does not own, a dependency, or a schema change outside its contract;
- the effective model differs from the assignment, or the client cannot start (quota, login, hook review prompt);
- acceptance criteria conflict with code, requirements or another task;
- a validation command fails twice for a reason outside the task;
- data could leave the system (external API, sharing, export) or real personal data would be needed.

The coordinator resolves the question within the authorized scope or forwards it to the user. Stop a worker after three failed attempts at the same step and report the evidence instead of retrying. For `outcome_unknown` or timeouts, inspect the worker and follow the guide's recovery action.

## Worker Task Specification

Provide a bounded specification, retaining IDs emitted by Orca rather than inventing them.

### Context

- Beads issue and optional GitHub link; parent/real blockers.
- Objective, relevant requirement/story and verified current behavior.
- Profile from [roles](#worker-roles-and-ownership), existing worktree/base, assigned client/model and effective launch evidence.
- Upstream handoff consumed (contract branch, candidate commit or approved decision) per [handoffs](#handoffs-review-and-escalation).

### Ownership and constraints

- Paths the worker may write and shared paths owned elsewhere.
- Required contracts, runtime/environment and permitted side effects.
- Scope exclusions and questions that must go to the coordinator, including the [escalation](#escalation) triggers.
- Human review points that apply to this task.

### Acceptance and delivery

- Observable result as binary acceptance checks, the area "done" criteria for the paths touched and focused validation commands/fixtures (frontend commands run from `frontend/`).
- Downstream handoff: the coordinator, plus Security/review when the change requires it.
- Report changed files, tests/evidence, limits and unresolved questions.
- Return the exact active Dispatch outcome through the runtime protocol; do not infer completion from terminal liveness.
- Commit/push/deploy only within the task's authorization; preserve other workers' changes and resources.

Use the [tooling](../agents/tools.md) and [development](../engineering/development.md) guides only as needed.
