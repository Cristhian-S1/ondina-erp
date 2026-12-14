# Orca Orchestration

Use this section when supervised execution is requested. Claude Code coordinates Claude Code, Codex and OpenCode workers; the user selects models, recorded per role in [roles](#worker-roles-and-ownership). Read the task's Beads issue and load the version-matched `orca-cli`/`orchestration` guides before runtime actions.

| Need | Reference |
| --- | --- |
| Roles, models, ownership and "done" | [Roles](#worker-roles-and-ownership) |
| Handoffs, human review and escalation | [Handoffs](#handoffs-review-and-escalation) |
| Dispatch specification | [Task template](#worker-task-specification) |
| Sprint 2 stages to dispatch (product plan, not orchestration) | [Sprint 2 plan](../status/sprint-2/README.md) |
| Profile template (values for commands) | [Example profile](profiles.example.json) |

## Execution boundaries

The catalog has eight worker slots and one coordinator. Start with at most three concurrent workers plus the coordinator, activating only independent work. A small task usually needs one implementer and a review.
The example has `enabled: false` and `model: null`. It is a project planning template, not native Orca configuration; reading it does not configure or start a fleet. The role/model table in [roles](#worker-roles-and-ownership) is the current user assignment; reconcile the ignored local profile with it before dispatch.
Beads owns product tasks/acceptance. Orca Run/Task/Dispatch owns execution attempts and references the Beads ID. Runtime receipts and verified results establish progress; a live terminal does not establish completion.

## Coordinator prompt

> Read docs/orchestration/README.md and the orca-cli/orchestration skills. Load the guides from the selected Orca executable. Review my local profiles and the Beads issue/dependencies. Select an independent wave with explicit file ownership, verified effective models and at most three workers. Within the requested execution scope, prepare runtime/worktrees from origin/develop, validate each delivery, settle its Dispatch and integrate authorized changes.

Requested Orca supervision must use its actual runtime rather than unregistered native subagents. Do not choose models for an empty profile or a role missing from the roles table. See [agent tools](../agents/tools.md) for client-specific MCP and memory configuration.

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

## Claude Code, Codex and OpenCode Clients

Orca owns workspaces, execution and the message/lifecycle protocol. Claude Code, Codex and OpenCode are agent clients; providers/models are configured for the client running each role. Claude can coordinate Codex and OpenCode without sharing their MCP, credentials or memory automatically.

### Codex

Codex runs as a TUI in an Orca terminal. The installed guide has no per-call model flags on `worktree create --agent codex`, so select the model at launch with `terminal create --command`, for example `codex --model gpt-6.1-sol`, then wait for `tui-idle` before sending the task. Use `-c model_reasoning_effort="..."` only when the chosen model supports that effort. Codex has its own credentials and configuration (`~/.codex/`, `.codex/` in the repo); verify its login separately from Claude and OpenCode.
The repo's `.codex/hooks.json` runs `bd prime` on `SessionStart` and `PreCompact` (the earlier file called the unsupported `bd codex-hook` and was removed). Codex also reads `AGENTS.md`, which tells it to run `bd prime`. A new TUI stops at a "Hooks need review" prompt for new or changed hooks: trust them once to enable the Beads context, or choose "Continue without trusting"; until answered, `terminal wait --for tui-idle` never settles and `worker-start` reports `agent-hooks-review-prompt`.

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

This catalog records the user's role/model assignment (2026-10-21) for supervised Orca work. It is a capacity catalog, not a default fleet: activate a role only when a task needs it. Model choices belong to the user; do not change them, substitute another model or invent a model ID. Handoffs, human review points and escalation are in [handoffs](#handoffs-review-and-escalation).

### Assignment

| Role | Client | Model (user-selected) | Slots | Default access |
| --- | --- | --- | ---: | --- |
| Coordinator | Claude Code | Opus 5.5 (`claude-opus-5-5`) | 1 | Read all; write coordination files only |
| Frontend | Claude Code | Sonnet 5.5 (`claude-sonnet-5-5`) | 2 | Write assigned frontend paths |
| Backend/Supabase | Codex | GPT 6.1 Sol (`gpt-6.1-sol`) | 2 | Write assigned database paths |
| Testing | OpenCode | Client default (DeepSeek v4.1 Flash) | 1 | Write assigned tests/fixtures |
| Documentation | OpenCode | Client default (DeepSeek v4.1 Flash) | 1 | Write assigned docs |
| CI/CD and operation | Codex | GPT 6.1 Sol (`gpt-6.1-sol`) | 1 | Write assigned workflow/ops paths |
| Security/review | Claude Code | Sonnet 5.5 (`claude-sonnet-5-5`) | 1 | Read-only |

The IDs in parentheses are the ones this session's client documents; verify each against the client before launch and compare `launch.requested` with `launch.effective` ([clients](#claude-code-codex-and-opencode-clients)). For the OpenCode roles, do not pass a model override: confirm that the effective default is DeepSeek v4.1 Flash and stop if it is not. If Codex quota is exhausted, ask the user before any fallback (the user's standing fallback is Haiku 5.5 for Codex roles, only while the quota is exhausted).
The ignored `profiles.local.json` predates this assignment (it lists a Sonnet coordinator, Codex frontend/security and OpenCode CI/CD). Reconcile it with this table before dispatch; neither profile file is native Orca configuration.

**Capacity:** eight worker slots plus one coordinator. **Initial concurrency:** at most three workers plus the coordinator. Reduce it for small work; increase only for independent tasks and an explicit capacity/budget decision.

### Role contracts

Every role reads `AGENTS.md`, its Beads issue and the [task specification](#worker-task-specification). "Done" always includes a runtime `worker_done` for the active Dispatch with the report listed under Outputs; terminal liveness or a commit alone is not completion.

#### Coordinator

- **Responsibilities:** select an independent wave from Beads, write each task specification, assign exclusive paths, verify effective models, answer worker questions, validate deliveries, integrate authorized changes into `develop` by cherry-pick and keep Beads current.
- **Inputs:** user request and authorization scope, Beads issues/dependencies, [story status](../status/user-stories.md), requirements, worker reports.
- **Outputs:** task specifications, settled Dispatches, integration commits within scope, Beads updates, a wave summary for the user.
- **Allowed files:** `docs/orchestration/**`, Beads state, and integration commits of already reviewed worker changes. No application code authored by the coordinator.
- **Done:** every Dispatch in the wave is settled; integrated changes passed the role's checks and security review where required; Beads reflects the verified result; open questions are listed for the user.

#### Frontend

- **Responsibilities:** pages, components, hooks, forms, domain services (`api.ts`), Zod schemas and colocated unit tests, following [frontend conventions](../engineering/frontend.md) and the domain layout in `CLAUDE.md`.
- **Inputs:** task specification, the database contract (tables/RPC/policies) agreed with Backend, regenerated types, story acceptance criteria.
- **Outputs:** branch with the change and its colocated tests; report with lint/build/test results and responsive checks (375/768/1280 px).
- **Allowed files:** the assigned `frontend/src/domains/<domain>/**` paths; `frontend/src/components/**` and `frontend/src/lib/**` only when listed in the task. Never `frontend/src/types/database-generated.types.ts`, `package.json`/`package-lock.json`, `vercel.json` or `supabase/**` unless the task grants that path explicitly.
- **Done:** `npm run lint`, `npm run build` and `npm run test` pass from `frontend/`; no direct Supabase client use outside `api.ts`; stock, cancellation and audit logic not reimplemented in the frontend.

#### Backend/Supabase

- **Responsibilities:** migrations, RLS/grants, RPC, triggers, Storage buckets and policies, Edge Functions, pgTAP tests and regenerated types, following [database](../engineering/database.md).
- **Inputs:** task specification, current migrations, `bd/` design, the security contract for identity/role/sucursal.
- **Outputs:** branch with migration(s), pgTAP tests and regenerated `database-generated.types.ts`; report with local reset/test results and the contract the frontend consumes.
- **Allowed files:** `supabase/migrations/**` (one writer per wave), `supabase/tests/**`, `supabase/functions/**`, `supabase/config.toml` when granted, `bd/**` design notes, `frontend/src/types/database-generated.types.ts` (sole writer).
- **Done:** migrations apply on a clean local stack; pgTAP passes, including foreign-identity, wrong-sucursal and wrong-role cases; no production `supabase db push` or remote change; secrets referenced only by name.

#### Testing

- **Responsibilities:** integration and browser tests, role journeys against an isolated local Supabase, fixtures with synthetic data; reproduce and report defects.
- **Inputs:** candidate branch, acceptance criteria, contracts from Frontend/Backend.
- **Outputs:** tests and fixtures in owned paths; a report mapping each acceptance criterion to a passing/failing test; defect notes returned to the owning role.
- **Allowed files:** `frontend/tests/**`, assigned `*.test.ts(x)` files not being edited by an implementer in the same wave, `supabase/tests/**` only when granted. Implementation fixes go back to the owner.
- **Done:** every acceptance criterion has a named test or a recorded manual check with result; suite passes or failures are filed as defects; no real customer or supplier data in fixtures.

#### Documentation

- **Responsibilities:** story status, procedures, operational and decision records after a decision or result is verified.
- **Inputs:** coordinator-approved results, Beads evidence, merged diffs.
- **Outputs:** documentation diff and a list of verified references.
- **Allowed files:** assigned paths under `docs/**` (not `docs/orchestration/**` unless granted), `README.md` files. Never application code.
- **Done:** English for engineering text, Spanish business wording preserved; links resolve; dates and evidence sources recorded; no unverified acceptance claim.

#### CI/CD and operation

- **Responsibilities:** GitHub Actions, Vercel configuration, security headers, backups/recovery rehearsal, observability, following [deployment](../engineering/deployment.md), [security](../engineering/security.md) and [observability](../engineering/observability.md).
- **Inputs:** task specification, current workflows, provider settings documented by the user.
- **Outputs:** workflow/config diff and a dry-run or CI evidence report.
- **Allowed files:** `.github/**`, `frontend/vercel.json` when granted, `docs/engineering/{deployment,security,observability,backups}.md` when granted.
- **Done:** workflows validate and the relevant CI run passes on the branch; no secrets in Git; production deploys, secret changes and provider settings are left as human actions.

#### Security/review

- **Responsibilities:** independent review of candidate diffs for auth, RLS/grants, Storage access, secrets, data privacy and integrity; uses the `code-review`/`security-review` skills.
- **Inputs:** candidate diff, contracts, test evidence.
- **Outputs:** findings ranked by severity with file/line and a pass/block verdict.
- **Allowed files:** none (read-only). A fix needs an explicit task assigned to the owning role.
- **Done:** verdict recorded for every candidate touching auth, RLS, Storage, external integrations or personal data; blocking findings are resolved or accepted by the user.

### Ownership

Assign explicit paths to every implementation task. Reserve one writer for shared client/types, lockfiles, migrations and root rules. Frontend workers coordinate shared forms; Backend workers agree on contracts and migration order.
Workers use their own worktrees from `origin/develop`; a shared database still requires serialized migrations and isolated test data.

### Waves

1. Coordinator confirms scope, contracts, acceptance and dependencies.
2. Backend lands the contract first when the frontend depends on it; independent frontend/backend work proceeds in parallel; testing may prepare separate fixtures.
3. Testing and Security/review verify candidates; owners address findings and the coordinator checks the result.
4. Documentation and CI/CD finish delivery work; the coordinator integrates within authorization and settles each attempt.

## Handoffs, Review and Escalation

Applies to the roles in [roles](#worker-roles-and-ownership). Orca's runtime protocol (Run/Task/Dispatch, `worker_done`, `question`, `escalation`) carries every handoff; the selected executable's guide is authoritative for command syntax.

### Handoff rules

1. **Coordinator → worker:** a complete [task specification](#worker-task-specification) with Beads ID, role, verified model, exclusive paths, contract, acceptance criteria and validation commands. A worker without exclusive paths does not start.
2. **Backend → Frontend:** the contract (table/RPC/Storage path names, argument and error shapes, policies) plus regenerated `database-generated.types.ts`, delivered as a reviewed branch. Frontend starts against that branch, not against an assumed schema.
3. **Implementer → Testing:** branch name/commit, the acceptance criteria covered and how to run the change locally. Testing returns defects to the implementer through the coordinator; it does not patch implementation files.
4. **Candidate → Security/review:** required for any change to auth, RLS/grants, Storage, Edge Functions, external integrations, secrets handling or personal data. The reviewer returns pass/block with findings.
5. **Verified result → Documentation:** only after the coordinator accepts the result; documentation cites the Beads issue and the evidence date.
6. **Worker → Coordinator:** `worker_done` with changed files, commands run with results, limits and open questions. The coordinator validates the diff and evidence before settling the Dispatch.
7. **Integration:** worker branches reach `develop` by cherry-pick of reviewed commits, not by merge, preserving other sessions' work.

### Human review points

The coordinator stops and asks the user before:

- approving scope for a story marked as a decision (`question` label) or changing acceptance criteria;
- any migration that changes existing tables or policies, and before any remote database action (`supabase db push`, `apply_migration`, branch merge) — see [database](../engineering/database.md);
- creating or changing secrets, provider accounts (Meta/WhatsApp, Vercel, Supabase), paid services or data-retention rules;
- adding or upgrading dependencies;
- push, pull request, deployment, issue closing or GitHub comments;
- switching a role's model or client, including the Codex-quota fallback;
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
- Role from [roles](#worker-roles-and-ownership), existing worktree/base, assigned client/model and effective launch evidence.
- Upstream handoff consumed (contract branch, candidate commit or approved decision) per [handoffs](#handoffs-review-and-escalation).

### Ownership and constraints

- Paths the worker may write and shared paths owned elsewhere.
- Required contracts, runtime/environment and permitted side effects.
- Scope exclusions and questions that must go to the coordinator, including the role's escalation triggers.
- Human review points that apply to this task.

### Acceptance and delivery

- Observable result as binary acceptance checks, the role's "done" criteria and focused validation commands/fixtures (frontend commands run from `frontend/`).
- Downstream handoff: who receives the result (Testing, Security/review, Documentation).
- Report changed files, tests/evidence, limits and unresolved questions.
- Return the exact active Dispatch outcome through the runtime protocol; do not infer completion from terminal liveness.
- Commit/push/deploy only within the task's authorization; preserve other workers' changes and resources.

Use the [tooling](../agents/tools.md) and [development](../engineering/development.md) guides only as needed.
