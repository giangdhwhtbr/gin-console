# Cost view

Epic: gin-console-rm-cost-view
Kind: capability
Points: 5 (8 new REQs and 2 modified: one transcript source with attribution rules, one endpoint, one epic tab with three sections, one config key, one Docker mount, one ADR; larger than gin-console-rm-test-trends = 3, smaller than gin-console-rm-test-coverage = 8)
Date: 2026-11-28

## Why

The gin-workflow roadmap gates its phases on token numbers: "A baseline per epic is recorded" (Measure), "The median main-session context is under 120K" (Small sessions) and "Main-session tokens per epic are halved" (Cheaper turns). Today these numbers come from a one-off transcript scan. The maintainer needs to read, for one epic, the tokens it and each of its stages cost, without spending agent tokens to work them out.

gin-workflow now ties each Claude Code session to the workflow it worked on (epic gin-workflow-cost-binding, shipped at `472d29b1`): `gin state --format json --workflow-id <epic>` lists `sessions` (`session_id`, `bound_at`). The transcripts hold the usage of every request, the skill of many turns, and the type and model of every subagent. The console joins the two.

Goal and scope after the epic's description, notes and comments: per epic and per stage, the tokens of the main session and of subagents and the median context of a main-session request, read only from the transcripts of the sessions bound to the epic, with the reopened beads beside them as the guard number and a note that bindings are local to this machine; an ADR for reading transcripts again. The contract check shipped (`f73fcab`): the console no longer passes `CLAUDE_CODE_SESSION_ID` to `gin`, so its own `gin state` calls bind no session, and `gin.path` exists. `gin-workflow-stage-brief` is still open, so each epic costs one `gin state` call.

Comments considered: 1, latest 2026-11-28T02:45:31Z

Facts measured on 2026-11-28 on this host (Claude Code 2.1.x, session `e785d1bc-1099-4d41-a30d-104149d087a4`):
- A main transcript is `~/.claude/projects/<cwd slug>/<session_id>.jsonl`; a session started in a worktree has the worktree's slug. Its subagents are `<session_id>/subagents/agent-<id>.jsonl`, each with `agent-<id>.meta.json` holding `agentType`, `model`, `effort` and `toolUseId` (the tool use that spawned it).
- A request is an `assistant` line with `requestId` and `message.usage` (`input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`) and `message.model`; one request is written on several lines with the same `requestId` (160 lines, 98 requests).
- `attributionSkill` (such as `gin:plan`) is set on the first requests of a skill only: the sequence was `/gin:quick`, quick ×6, none ×6, `/gin:discuss`, discuss ×4, none ×21, plan ×12, none ×4, orchestrate ×6, execute ×4, none ×31.
- A slash command is a `user` line whose text holds `<command-name>/gin:ship</command-name>` and `<command-args>…</command-args>`; a skill the model starts is a `Skill` tool use with `skill` and `args`.
- One session can serve several workflows: this session shipped `gin-console-rm-test-trends`, then discussed this epic.
- `~/.claude/projects` holds 2.0 GB in 45 folders; only bound sessions are read.

User decisions 2026-11-28:
- **Place:** a Cost tab on the epic page (`tab=cost`), one `gin state` call per view; no project-wide table.
- **Stage of a request:** the stage skill or slash command last seen before it in the session; `/clear` and `/gin:quick` reset to Other.
- **Epic of a request:** the epic id (or a track id `<epic>.<n>`) in the args of the skill or slash command that started its stage; without one, the epic when the session names no other bead of the project; else the tokens are shown as unassigned.
- **Architecture:** read on request with a parse cache per file (approach A); no index of all transcripts.

Assumptions (defaults taken without a question):
- The unit is tokens, never money; prompt tokens are input + cache creation + cache read; the context of a request is its prompt tokens.
- Subagents take the stage and epic of the request whose tool use spawned them.
- The transcript folder is a new config key `claude.projects_dir`, default `~/.claude/projects`; Docker mounts only that folder, read-only.
- No comparison across epics in this epic; it waits for `gin-workflow-stage-brief`. gin-harness reads `sessions` itself for its budgets.
- Claude Code only; Codex and other harnesses bind no session.

## What Changes

- **Backend (new `cost` context):** `GET /api/cost/{project}/{epic}` over the `sessions` of `gin state` and the bound transcripts, with a parse cache per file and a 60 second answer cache; pure attribution of each request to a stage and an epic.
- **Config:** `claude.projects_dir`.
- **Docker:** compose mounts `~/.claude/projects` read-only and nothing else of `~/.claude`.
- **Epic page:** a Cost tab with the totals, a table per stage and a table per subagent type and model.
- **ADR 0008:** the console reads the transcripts of bound sessions.

## User Stories

### US-1: Cost of an epic
As the maintainer, I want the tokens an epic cost in its main sessions and in its subagents, so that I can record the baseline the gin-workflow roadmap gates on.
REQ: REQ-COST-001, REQ-COST-002, REQ-COST-003, REQ-COST-007, REQ-COST-008, REQ-CONFIG-011, REQ-DOCKER-004, REQ-UI-119

Acceptance criteria:
- The epic page has a Cost tab that shows the main-session tokens, the subagent tokens, the share of prompt tokens in the main session, the median main-session context and the reopened beads of the epic.
- Each figure says that bindings are local to this machine.
- A bound session whose transcript is not on this machine is listed as missing; an epic with no bound session says so.
- The console reads only the transcripts of the sessions bound to the epic and writes nothing.

### US-2: Cost per stage
As the maintainer, I want the same figures per stage, so that I see which stage to make cheaper.
REQ: REQ-COST-004, REQ-COST-005, REQ-COST-007, REQ-COST-008

Acceptance criteria:
- The Cost tab has one row per stage (discuss, plan, orchestrate, execute, review, ship, Other) with main tokens, subagent tokens, requests and median context.
- A request without a skill counts in the stage started last before it.
- In a session bound to two epics, a stage started with the other epic's id does not count, and a stage that names no bead is shown as unassigned.

### US-3: Cost per subagent
As the maintainer, I want the subagent tokens by agent type and model, so that I see whether cheaper models do the work.
REQ: REQ-COST-006, REQ-COST-008

Acceptance criteria:
- The Cost tab lists each agent type, model and stage with its tokens and requests.
- A subagent counts in the stage and epic of the request that spawned it.

## Capabilities Affected

| Capability | REQs | Assets / Diagrams / Use Cases |
|---|---|---|
| `cost` (new) | `REQ-COST-001` to `REQ-COST-008` | `docs/specs/cost/diagrams/cost-activity.md`, `docs/specs/cost/use-cases/review-epic-cost.md` |
| `config` | `REQ-CONFIG-011` | `docs/specs/config/diagrams/transcript-folder-activity.md` |
| `docker` | `REQ-DOCKER-004` (modified) | `docs/specs/docker/diagrams/mounts-activity.md` |
| `ui` | `REQ-UI-119` (modified) | |

## Non-goals

- A Sessions page, quota, or prices in money.
- Budgets or any check that blocks work.
- Cost of sessions on another member's machine, or of harnesses other than Claude Code.
- Reading `.agent-workflow/runtime/` directly, or any transcript of a session not bound to the epic.
- A project-wide cost table or a comparison across epics.

## Success Criteria

- On this host, the Cost tab of `gin-console-rm-test-trends` shows its two bound sessions, and its totals and per-stage rows match a script over the same transcripts with the same rules.
- `pytest`, `ruff`, `mypy`, `vitest`, `typecheck`, `lint` and `build` pass with each REQ named in a test, and `gin-qa cases check --change gin-console-rm-cost-view` prints `ok`.
