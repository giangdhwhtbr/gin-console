# Cost view: tokens per epic and stage from bound transcripts

**Context**
Epic `gin-console-rm-cost-view` (2026-11-28) adds a Cost tab to the epic page: main-session and subagent tokens per stage and per subagent type and model, the median main-session context, the main share and the reopened beads. These are the numbers the gin-workflow roadmap gates on (a baseline per epic; median main-session context under 120K; main-session tokens per epic halved). gin-workflow binds each Claude Code session to its workflow (`session.bound`, epic gin-workflow-cost-binding); `gin state --format json --workflow-id <epic>` lists them as `sessions` (`session_id`, `bound_at`), and only for the requested workflow. ADR 0008 lets the console read the transcripts of those sessions again, after the retirement of Sessions and Quota ([retired-sessions-quota](retired-sessions-quota.md)).

**Decision/Solution**
- Backend `gin_console/cost/`: `source.collect_epic_sessions` (injected into `create_app` as `run_epic_sessions`), `transcripts.py` (`find_session`, `parse_transcript`, `TranscriptStore` keyed by size and `mtime_ns`, kept across refreshes), `attribution.py` (pure rules), `router.py` (`GET /api/cost/{project}/{epic}`, 404 before `gin` for a hidden project or a bead that is not an epic, 60 s `KeyedCache` cleared on refresh, 502 not cached). Config `claude.projects_dir` (default `~/.claude/projects`; `create_app(claude_projects_dir=...)` in tests).
- Transcript facts (Claude Code 2.1.x): main file `<projects_dir>/<cwd slug>/<session_id>.jsonl` (a worktree session has the worktree's slug); subagents `<session_id>/subagents/agent-<id>.jsonl` with `.meta.json` (`agentType`, `toolUseId`); one request is several `assistant` lines with the same `requestId`, counted once from the last; `attributionSkill` is set on the first requests of a skill only.
- Stage of a request: the stage skill or `/gin:` command last started before it; `/clear` and `gin:quick` start `other`; other skills keep the stage; an `attributionSkill` starts a stage only when its stage differs from the current one (so `gin:review` after `gin:review-response` keeps the owner). A request that holds a `Skill` tool use counts in the stage before the one that tool use starts.
- Epic of a stage: args words (trailing `.`, `-`, `_` stripped) that are the epic or a descendant id; another bead id of the project excludes it; no id counts for the epic unless the session names another bead, then the tokens go to `unassigned`. Subagents follow the request holding their `toolUseId`, nested ones included.
- Session ids reach a path only when they match `[A-Za-z0-9_.-]{1,128}`. `json.loads` raises `RecursionError`, not `ValueError`, on a deeply nested line: catch both, so the line becomes `<file>:<line>: not JSON` in `problems`.
- Frontend `features/cost/` (`fetchEpicCost`, `formatTokens`, `CostTab`) mounted only while `tab=cost` is open; Docker mounts `~/.claude/projects` read-only and no other part of `~/.claude`.

**Consequences**
- Figures are per machine: bindings and transcripts are local, so a team's cost is split across members.
- On 2026-11-28 `gin-console-rm-test-trends` cost 18.07M main-session and 6.47M subagent tokens (median context 138K, main share 0.738); execute took 7.85M main and 6.35M subagent tokens. An independent script with the same rules matched every figure.
- `check-contract` reports `sessions` of `gin state` as a `new:` key; validating it there is a follow-up.
- QA: the api cases link the pytest tests by `# TC:` comments. `gin-qa tests run` maps results by the TC-ID in the JUnit test name, so it reports those cases `blocked` and rewrites Result/Run lines of unrelated cases; do not run it on comment-linked cases, or put the TC-ID in the test name. Review minors left open: `tc-cost-028` clicks "Try again" only when visible; the no-request checks of `tc-ui-222` and `tc-ui-422` do not wait.
- The Docker manual cases (TC-DOCKER-003, TC-DOCKER-007) were not run in the epic.

**References**
- `docs/changes/archive/2026-11-28-gin-console-rm-cost-view-cost-view/`, `docs/specs/cost/spec.md`, `docs/adr/0008-console-reads-bound-transcripts.md`
- `backend/src/gin_console/cost/`, `backend/tests/test_cost_*.py`, `frontend/src/features/cost/`, `qa/e2e/cost/`, `qa/e2e/support/cost.ts`, `docker-compose.yml`, `scripts/docker-smoke.sh`
- Beads: `gin-console-rm-cost-view` (`.1` to `.3`); gin-workflow `gin-workflow-cost-binding`; related [test-trends](test-trends.md), [shared-attachments](shared-attachments.md) (`FakeGit` on refresh), [e2e-parallel-runs-and-ellipsis](e2e-parallel-runs-and-ellipsis.md) (fresh worktree installs)

**Scope**
Anything that reads Claude Code transcripts or the `sessions` of `gin state`, token figures per epic or stage, and the Docker mounts of `~/.claude`.
