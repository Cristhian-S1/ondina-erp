# Agent Tools

## Instructions and discovery

`CLAUDE.md` imports the common `AGENTS.md`; `.claude/rules/` scopes additional guidance by path. Skills share `.agents/skills/` through relative symlinks. Confirm loaded context with `/context` and connections with `/mcp` in the relevant client.
Claude Code and OpenCode have independent credentials, MCP and memory configuration. Availability in one client does not establish it in another.

## Beads

Beads is the durable task tracker: `bd prime`, `bd ready`, `bd show`, `bd update --claim`, `bd stats`, `bd close`. Use native blocking edges with `bd dep add <issue> <blocker>`.
Keep acceptance and evidence on the issue; link GitHub with `external_ref` when used. Publish or update external issues only within authorization. Do not create a Markdown tracker or close a parent merely because child tasks were created.
The embedded database and passive exports are local/ignored. Recovery and separate Dolt sync are documented in [.beads/README.md](../../.beads/README.md); never reinitialize the existing database or import a branch's stale export.

## Graphify

When `graphify-out/graph.json` exists, use `graphify query "<question>"` for architecture and cross-module questions. After code changes, `graphify update .` refreshes the code graph without an LLM; refreshing docs (semantic extraction) uses a model and costs tokens.
A graph answers structural questions; compilation, integration tests and runtime evidence establish correctness.

## Client configuration

Use each client's configured user identity and keep credentials and personal conversation history out of Git. Claude requires its own verified connection rather than inheriting another client's access.
Share portable settings, rules, skills and environment templates. Ignore personal settings, local profiles, caches and databases. Add `.mcp.json` only for real shared servers with environment-based credentials.

## Supervised work

Read [Orca orchestration](../orchestration/README.md) only when requested. Beads tracks product work; Orca Run/Task/Dispatch tracks execution attempts and references the Beads ID. Treat historical memories as dated evidence and use the documentation index for current paths.
