# Design: Cost view

Epic: gin-console-rm-cost-view

## Architecture

Backend, new context `gin_console/cost/`:
- `transcripts.py`: `find_session(projects_dir, session_id)` checks the id against `[A-Za-z0-9_.-]{1,128}`, globs `<projects_dir>/*/<id>.jsonl` (first folder in name order) and lists `<folder>/<id>/subagents/agent-*.jsonl` with their `.meta.json`. `parse_file(path)` returns the file's events in line order (`Command(name, args)`, `SkillUse(skill, args, tool_use_ids)`, `Request(request_id, attribution_skill, model, tokens, tool_use_ids)`) and its problems, deduplicating by `requestId` (last line wins). `TranscriptStore` keeps the parse per path and parses again only when `size` or `mtime_ns` changes, as `reports/interactions.py` `InteractionStore` does.
- `attribution.py`: pure functions. `stages(events, epic_ids, project_ids)` walks the main events, tracks the current stage and its args (REQ-COST-004, REQ-COST-005), and gives each request a stage and an epic flag; `spawned_by(tool_use_id)` maps a subagent to the request holding its tool use (REQ-COST-006); `figures(...)` sums tokens and computes medians and the share (REQ-COST-007).
- `models.py`: `Tokens`, `StageCost`, `SubagentCost`, `SessionCount`, `EpicCost`.
- `router.py`: `GET /api/cost/{project}/{epic}`. The project check (REQ-AUTH-007) and the epic check against the Beads export run first; then `gin state` through the existing runner of `projects/collect.py` (with `gin.path` and without `CLAUDE_CODE_SESSION_ID`, REQ-CONFIG-010). `gin state --workflow-id` lists only the epic's own sessions, so other epics of a session are found in its own args: an args word that is a bead id of the project's export and neither the epic nor one of its descendants names another bead (REQ-COST-005); `attribution.py` takes the epic's id set and the export's id set. `reopened` comes from the existing `InteractionStore` (REQ-REPORTS-019) over the epic's descendants. A `KeyedCache[tuple[str, str], EpicCost]` (60 s, one run at a time, failures not kept) is registered in `on_refresh`.
- `config.py`: `claude.projects_dir` (REQ-CONFIG-011); `create_app(claude_projects_dir=...)` overrides it in tests.
- Docker: `docker-compose.yml` mounts `${HOME}/.claude/projects:${HOME}/.claude/projects:ro`; `scripts/docker-smoke.sh` checks REQ-DOCKER-004.

Frontend:
- `features/cost/`: `api.ts` (`fetchEpicCost` and guards for the fields used), `CostTab.tsx` (summary, stage table, subagent table, sessions line, notes), `tokens.ts` (`950`, `12.3K`, `1.2M`).
- `features/beads/EpicPage.tsx`: a Cost tab after Discussion; the tab mounts `CostTab` only while open, so the cost is requested only then.

Rules of the change: the console reads only the transcripts of bound sessions and never writes under `projects_dir` (ADR 0008); `.agent-workflow/runtime/` is read only through `gin state`.

## Data Flow

- [Epic cost activity](docs/specs/cost/diagrams/cost-activity.md) (use case: [Review epic cost](docs/specs/cost/use-cases/review-epic-cost.md)).
- [Transcript folder](docs/specs/config/diagrams/transcript-folder-activity.md).
- [Container mounts](docs/specs/docker/diagrams/mounts-activity.md).

## Error Handling

- Project not configured or hidden, or the bead not an epic: 404 before `gin state` runs.
- `gin state` fails or its output does not parse: 502 with `error`; not cached.
- `projects_dir` missing: 200 with every session in `missing`.
- An unsafe session id, a line that is not JSON, a file that cannot be read, a meta that cannot be read: named in `problems`, the rest counts; a subagent without a readable meta counts with agent type `unknown`.
- Frontend: the Cost tab shows its own error with "Try again"; the other tabs do not read the cost.

## Testing

- `pytest` with transcript fixtures written by the test into `tmp_path` and the fake runner for `gin state`:
  - `test_cost_transcripts.py`: lookup across folders, unsafe id, streamed lines, bad lines, the parse cache by `mtime_ns`, no file outside the bound sessions opened.
  - `test_cost_attribution.py` (pure): carry-forward, helper skills, `/clear` and `/gin:quick`, an `attributionSkill` start, two epics in one session, a track id, unassigned, subagents nested and without a meta, medians odd and even, the share.
  - `test_cost_api.py`: 200 shape, no `sessions` key, 404 for a task and a hidden project, 502, cache and refresh; the route added to `PROJECT_ROUTES` of `test_auth_access_api.py`.
  - `test_config.py`: `claude.projects_dir` default and relative path.
- `vitest`: `CostTab.test.tsx` (summary, tables, no sessions, missing, notes, error with "Try again", 390px), `tokens.test.ts`, `EpicPage.test.tsx` (Cost tab, `tab=cost`, no request while closed).
- QA track: gin-qa cases for REQ-COST-001 to REQ-COST-008, REQ-CONFIG-011, REQ-DOCKER-004 and REQ-UI-119, an e2e spec for the Cost tab, and a manual check on this host against `gin-console-rm-test-trends` with a script over the same transcripts.

## Open Technical Questions
