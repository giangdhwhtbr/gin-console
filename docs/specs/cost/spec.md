# Cost

## Purpose

## Diagrams

- [cost-activity](diagrams/cost-activity.md)

## Use Cases

- [review-epic-cost](use-cases/review-epic-cost.md)

## Requirements

### REQ-COST-001: Cost request
WHEN a client requests `GET /api/cost/{project}/{epic}`, the server SHALL run `gin state --format json --workflow-id <epic>` in the project's directory, take the `session_id` of each entry of its `sessions` (none when the key is absent), read those sessions as REQ-COST-002 says, and answer the figures of REQ-COST-007. The server SHALL answer 404 when the project is not configured or not visible to the user (REQ-AUTH-007) or the bead is not an epic in the project's export, and 502 with `{"error": <message>}` when `gin state` fails or its output cannot be read. It SHALL keep the answer for 60 seconds per project and epic, not keep a failure, and forget it on `POST /api/refresh`.

#### Scenario: Two bound sessions
- GIVEN epic `alpha-e1` of project `alpha` whose `gin state` lists sessions `s1` and `s2`, both with a transcript
- WHEN a client requests `/api/cost/alpha/alpha-e1`
- THEN the response is 200 with `sessions.bound` 2 and `sessions.read` 2

#### Scenario: No sessions key
- GIVEN a `gin state` answer without `sessions`
- WHEN the cost of `alpha-e1` is requested
- THEN the response is 200 with `sessions.bound` 0 and every token count 0

#### Scenario: Not an epic
- GIVEN `alpha-e1.1`, a task
- WHEN a client requests `/api/cost/alpha/alpha-e1.1`
- THEN the response is 404 and `gin state` did not run

#### Scenario: gin fails
- GIVEN `gin state` exits non-zero with `boom`
- WHEN the cost of `alpha-e1` is requested twice
- THEN each response is 502 with `error` holding `boom`, and `gin state` ran twice

#### Scenario: Cache and refresh
- GIVEN the cost of `alpha-e1` was answered 10 seconds ago
- WHEN it is requested again, then after `POST /api/refresh`
- THEN `gin state` did not run for the first request and ran again for the second

### REQ-COST-002: Bound transcripts only
Type: non-functional
Category: security
For each bound session whose id matches `[A-Za-z0-9_.-]{1,128}`, the server SHALL read the main transcript `<projects_dir>/<folder>/<session_id>.jsonl` from the first folder in name order that holds it (`projects_dir` of REQ-CONFIG-011), and the subagent transcripts `<projects_dir>/<folder>/<session_id>/subagents/agent-*.jsonl` with their `.meta.json`, and SHALL read no other file under `projects_dir` and write nothing there. A session id that does not match SHALL be read from nowhere and named in `problems`; a session without a main transcript SHALL be listed in `sessions.missing`. A line that is not JSON, or a file that cannot be read, SHALL be named in `problems` as `<file name>:<line>: <reason>` or `<file name>: <reason>` and SHALL NOT fail the answer. The server SHALL parse a file again only when its size or modification time changed.

#### Scenario: Only bound files
- GIVEN `projects_dir` holds transcripts of sessions `s1`, `s2` and `s3`, and the epic is bound to `s1`
- WHEN its cost is requested
- THEN only the files of `s1` were opened

#### Scenario: Session in a worktree folder
- GIVEN the transcript of `s2` is under `projects_dir/-home-gin-app--planning-worktrees-x/`
- WHEN its cost is requested
- THEN `s2` is read

#### Scenario: Not on this machine
- GIVEN session `s4` is bound and has no transcript under `projects_dir`
- WHEN the cost is requested
- THEN `sessions.missing` holds `s4` and the response is 200

#### Scenario: Unsafe id
- GIVEN a bound session id `../../etc`
- WHEN the cost is requested
- THEN no file is opened for it and `problems` names it

#### Scenario: Bad line
- GIVEN line 7 of `s1.jsonl` is `{not json`
- WHEN the cost is requested
- THEN `problems` holds `s1.jsonl:7: not JSON` and the other lines count

#### Scenario: Parse cache
- GIVEN `s1.jsonl` was parsed and has not changed
- WHEN the cost is requested again after `POST /api/refresh`
- THEN `s1.jsonl` is not parsed again

### REQ-COST-003: Requests and tokens
Type: business-rule
A request SHALL be an `assistant` line with a `requestId` and a `message.usage`; lines with the same `requestId` in one file SHALL be one request, counted from the last of them. Its tokens SHALL be `input` (`input_tokens`), `cache_creation` (`cache_creation_input_tokens`), `cache_read` (`cache_read_input_tokens`) and `output` (`output_tokens`), a missing field counting 0; its prompt tokens SHALL be `input` + `cache_creation` + `cache_read`, and its context SHALL be its prompt tokens.

#### Scenario: Streamed lines
- GIVEN three `assistant` lines with `requestId` `r1`, the last with usage input 2, cache creation 100, cache read 900 and output 50
- WHEN the request is counted
- THEN it is one request with prompt tokens 1002, context 1002 and output 50

### REQ-COST-004: Stage of a request
Type: business-rule
In a main transcript, a stage SHALL start at each of these, in line order: a `user` line whose text holds `<command-name>/<skill></command-name>`, an `assistant` line with a `Skill` tool use of `<skill>`, and a request whose `attributionSkill` is a stage skill other than the current one. The stage skills SHALL be `gin:discuss`, `gin:plan`, `gin:orchestrate`, `gin:execute`, `gin:review` and `gin:review-response` (`review`), and `gin:ship`; `gin:quick` and `/clear` SHALL start the stage `other`; any other skill or command SHALL leave the stage as it is. A request SHALL count in the stage last started before it, and in `other` before any.

#### Scenario: Carried forward
- GIVEN a session with `/gin:discuss`, two requests with `attributionSkill` `gin:discuss`, then five requests without it
- WHEN its requests are attributed
- THEN all seven count in `discuss`

#### Scenario: Helper skill keeps the stage
- GIVEN a `plan` stage followed by a `Skill` tool use of `gin:sdd` and three requests
- WHEN its requests are attributed
- THEN the three requests count in `plan`

#### Scenario: Reset
- GIVEN an `execute` stage, then `/clear`, then two requests, then `/gin:quick` and one request
- WHEN its requests are attributed
- THEN the three later requests count in `other`

### REQ-COST-005: Epic of a request
Type: business-rule
Each started stage SHALL take the args of what started it (`<command-args>` of the command, `args` of the `Skill` tool use, none for an `attributionSkill` start or for the requests before any start). A stage SHALL belong to the requested epic WHEN its args hold the epic id or the id of one of its descendants as a word; SHALL NOT belong to it WHEN its args hold, as a word, the id of another bead of the project's export; and otherwise SHALL belong to it only WHEN no stage of the session names another bead of the project that way (the session serves only this epic). Requests of a stage that does not belong to the epic SHALL not count in it, and those of a stage that names no bead in a session that names another one SHALL be summed in `unassigned`.

#### Scenario: Session bound to two epics
- GIVEN session `s1` bound to `alpha-e1` and `alpha-e2`, with `/gin:ship alpha-e1` and 4 requests, then `/gin:discuss alpha-e2` and 6 requests
- WHEN the cost of `alpha-e1` is requested
- THEN the 4 requests count in `ship` and the 6 do not count

#### Scenario: Track id
- GIVEN a `Skill` tool use of `gin:execute` with args `alpha-e1.2` in a session that also ran `/gin:discuss alpha-e2`
- WHEN the cost of `alpha-e1` is requested
- THEN the requests of that stage count in `execute`

#### Scenario: Unnamed stage in a shared session
- GIVEN session `s1` with 3 requests before any command, then `/gin:ship alpha-e1`, then `/gin:discuss alpha-e2`
- WHEN the cost of `alpha-e1` is requested
- THEN the 3 requests do not count in a stage and their tokens are in `unassigned`

#### Scenario: Only bound epic
- GIVEN session `s2` bound to `alpha-e1`, with 2 requests before any command and no args naming another bead
- WHEN the cost of `alpha-e1` is requested
- THEN the 2 requests count in `other`

### REQ-COST-006: Subagents
Type: business-rule
A subagent transcript SHALL take the stage and epic of the request that holds the tool use named by `toolUseId` in its `.meta.json`, in the main transcript or in another subagent transcript of the same session; IF that tool use is not found, THEN it SHALL count in `other` and belong to the epic only WHEN the session serves only this epic (REQ-COST-005), else count in `unassigned`. Its agent type SHALL be the meta's `agentType` and its model the `message.model` of its requests (`unknown` when absent).

#### Scenario: Spawned in execute
- GIVEN an `execute` stage whose request holds the tool use `toolu_1`, and `agent-a1.meta.json` with `toolUseId` `toolu_1` and `agentType` `gin:developer`
- WHEN the cost is requested
- THEN the requests of `agent-a1.jsonl` count as subagent tokens of `execute` under `gin:developer`

#### Scenario: Nested subagent
- GIVEN `agent-a2.meta.json` names a tool use held by a request of `agent-a1.jsonl`
- WHEN the cost is requested
- THEN `agent-a2` counts in the stage and epic of `agent-a1`

### REQ-COST-007: Cost figures
The answer SHALL hold `epic`; `sessions` with `bound`, `read` and `missing`; `totals` with `main` and `subagents` (each `input`, `cache_creation`, `cache_read`, `output` and `total`), `main_requests`, `subagent_requests`, `median_context` (the median context of the main requests that count, the mean of the two middle values rounded down for an even count, `null` with none) and `main_share` (main prompt tokens over all prompt tokens that count, rounded to three decimals, `null` when 0); `stages`, one per stage in the order of the stage list, each with `stage`, `main`, `subagents`, `main_requests` and `median_context`, only stages with a request; `subagents`, one row per agent type, model and stage with `agent_type`, `model`, `stage`, `tokens` and `requests`, most `total` first; `unassigned` (the `total` of REQ-COST-005); `reopened` (the reopens of REQ-REPORTS-019 summed over the epic's children and their descendants); and `problems`.

#### Scenario: Totals
- GIVEN the main requests that count have contexts 100, 300, 200 and 400 and the subagents 1000 prompt tokens
- WHEN the cost is requested
- THEN `median_context` is 250 and `main_share` is 0.5

#### Scenario: Reopened
- GIVEN track `alpha-e1.1` was reopened twice and `alpha-e1.2` once
- WHEN the cost of `alpha-e1` is requested
- THEN `reopened` is 3

### REQ-COST-008: Cost tab
The Cost tab of an epic page (REQ-UI-119) SHALL request REQ-COST-001 for the epic and show: a summary with main-session tokens, subagent tokens, the main share as a percent, the median context and "Reopened" with `reopened`, each with the note "Sessions bound on this machine only" on hover and focus; a table per stage with the columns Stage, Main, Subagents, Requests and Median context; a table of subagents with Agent, Model, Stage, Tokens and Requests; the count of sessions read of those bound, with the missing ones named; and a note when `unassigned` or `problems` is not empty. Token counts SHALL read as `950`, `12.3K` or `1.2M`. WHEN `sessions.bound` is 0, the tab SHALL show "No sessions bound to this epic on this machine" instead of the tables. IF the request fails, THEN the tab SHALL show the error with "Try again" and the other tabs SHALL keep working. The tab SHALL NOT make the page scroll sideways at 390px.

#### Scenario: Figures
- GIVEN the cost of `ex-e12` has main total 1 234 567 and subagent total 12 300
- WHEN the Cost tab of `ex-e12` is open
- THEN the summary reads `1.2M` and `12.3K`

#### Scenario: No sessions
- GIVEN the cost of `ex-e3` has `sessions.bound` 0
- WHEN its Cost tab is open
- THEN it reads "No sessions bound to this epic on this machine"

#### Scenario: Error
- GIVEN the cost request of `ex-e12` answers 502
- WHEN its Cost tab is open
- THEN the tab shows the error with "Try again" and the Overview tab still shows its cards

## Retired
