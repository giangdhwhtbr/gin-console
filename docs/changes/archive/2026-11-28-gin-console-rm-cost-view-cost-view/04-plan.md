# Plan: Cost view

Epic: gin-console-rm-cost-view
Spec: `docs/changes/gin-console-rm-cost-view-cost-view/` (`01-proposal.md`, `02-spec-delta.md`, `03-design.md`), ADR `docs/adr/0008-console-reads-bound-transcripts.md`

## Objective

The page of an epic gets a Cost tab that shows the tokens the epic cost in its main sessions and in its subagents, per stage and per subagent type and model, with the median main-session context, the main share and the reopened beads. The figures come from one new endpoint, `GET /api/cost/{project}/{epic}`, which takes the sessions bound to the epic from `gin state --format json` and reads only their Claude Code transcripts (REQ-COST-001 to REQ-COST-008, REQ-CONFIG-011, REQ-DOCKER-004, REQ-UI-119).

Goal: per epic and per stage, the tokens of the main session and of subagents and the median context of a main-session request, without spending agent tokens.
Architecture: a new backend context `gin_console/cost/` (transcript reader with a parse cache per file, pure attribution, one cached route) and a new frontend feature `features/cost/` mounted as a tab of `features/beads/EpicPage.tsx`.
Tech Stack: FastAPI, pydantic; React 19, Tailwind 4, vitest; gin-qa for cases and e2e specs.

Global Constraints (from the spec, ADR 0008 and AGENTS.md):
- Read-only: the console reads only the transcripts of sessions bound to the epic, under `claude.projects_dir`, and writes nothing there; it reads `.agent-workflow/runtime/` only through `gin state`.
- A session id is used in a path only when it matches `[A-Za-z0-9_.-]{1,128}`.
- Tokens only, never prices; no Sessions page, no quota.
- No test starts `gin`, `bd` or `claude`; `gin state` is injected into `create_app` and faked; transcripts are fixture files under `tmp_path`.
- Linux, macOS and native Windows keep working (`Path` globbing only, no shell).
- mypy is strict; every new or changed test names its REQ-ID.

## Route Rubric
- Choose the weakest model that can do the work.
- Raise the model for broad context or design judgement.
- Raise the effort for intrinsic difficulty: intricate logic, many edge cases, or long chains of steps.

| Kind of work | Model | Effort |
|---|---|---|
| Mechanical edits, documentation, boilerplate | weakest | `low` |
| Bounded implementation with a clear spec | middle | `medium` |
| Cross-module change, security, migration, concurrency | strongest | `high` |

Unclear requirements never raise the model or effort.

## Requirement Analysis
- Problem statement: the gin-workflow roadmap gates its phases on tokens per epic and stage (a baseline per epic; median main-session context under 120K; main-session tokens per epic halved), and nothing in the console shows them. gin-workflow now binds each Claude Code session to its workflow (`sessions` of `gin state --format json`, gin-workflow-cost-binding).
- Success criteria: on this host the Cost tab of `gin-console-rm-test-trends` shows its two bound sessions and its totals and per-stage rows match a script over the same transcripts with the same rules; `pytest`, `ruff`, `mypy`, `vitest`, `typecheck`, `lint` and `build` pass with each REQ named in a test; `gin-qa cases check --change gin-console-rm-cost-view` prints `ok`.
- Constraints: the Global Constraints above; 404 before `gin state` for a hidden or unknown project or a bead that is not an epic; 502 on a `gin state` failure; 60 second answer cache per project and epic, cleared on refresh; parse cache per transcript by size and `mtime_ns`.
- Non-goals: Sessions page, quota, prices; budgets or blocking checks; other members' machines and other harnesses; a project-wide table or a comparison across epics; reading transcripts of unbound sessions.

## Approach Options
### Option 1: Read on request, parse cache per file (A in the spec)
- Summary: the route runs `gin state` for the epic, finds each bound session's files, parses them through a cache keyed by path, size and `mtime_ns`, and attributes the requests in pure functions.
- Pros: reads only bound files; a closed session is parsed once; every rule is a pure, unit-tested function; no background job.
- Cons: the first view of a large epic parses a few MB (about 2 MB per long session today).

### Option 2: An index of all transcripts, built on refresh or schedule
- Summary: scan `~/.claude/projects` into an index; the route answers from it.
- Pros: the fastest view.
- Cons: reads every transcript (2 GB here), against ADR 0008; a new scheduled job.

### Recommended Approach
- Selected option: Option 1 (confirmed in discuss, 2026-11-28).
- Rationale: it keeps the ADR's promise to read only bound sessions, and the parse cache makes repeat views cheap.

## Scope
- In scope: REQ-COST-001 to REQ-COST-008, REQ-CONFIG-011, REQ-DOCKER-004, REQ-UI-119; README sections "Epic cost" (new), the config paragraph and "Docker Deployment"; `config.example.yaml`; `docker-compose.yml` and `scripts/docker-smoke.sh`; gin-qa cases and an e2e spec.
- Out of scope: everything under Non-goals; the contract check of `sessions` (see Notes).

## Execution Strategy

```yaml
execution_strategy:
  mode: worker
  workers:
    mode: parallel
  rationale: Track 1 (backend, config, Docker) and Track 2 (frontend) touch disjoint files and meet only at the JSON contract written in Interfaces, so they run together; Track 3 (QA cases and e2e) needs both.
```

## Tasks

### Track 1: Cost endpoint over bound transcripts (backend, config, Docker)
- **Dependencies**: none
- **Requirements**: REQ-COST-001, REQ-COST-002, REQ-COST-003, REQ-COST-004, REQ-COST-005, REQ-COST-006, REQ-COST-007, REQ-CONFIG-011, REQ-DOCKER-004
- **Files**:
  - Create `backend/src/gin_console/cost/__init__.py`
  - Create `backend/src/gin_console/cost/models.py`
  - Create `backend/src/gin_console/cost/source.py` (`collect_epic_sessions` over `gin state`)
  - Create `backend/src/gin_console/cost/transcripts.py` (lookup, parse, `TranscriptStore`)
  - Create `backend/src/gin_console/cost/attribution.py` (pure rules and figures)
  - Create `backend/src/gin_console/cost/router.py`
  - Modify `backend/src/gin_console/config.py:135-148` (`ClaudeSettings`, `Settings.claude`)
  - Modify `backend/src/gin_console/app.py:34-45` (imports), `:85-98` (parameters `run_epic_sessions`, `claude_projects_dir`), and the router includes (`api.include_router(build_cost_router(...))`)
  - Modify `config.example.yaml:13-15` (a commented `claude: {projects_dir: ...}` block after `gin`)
  - Modify `docker-compose.yml:19-21` (mount `${HOME}/.claude/projects:${HOME}/.claude/projects:ro`)
  - Modify `scripts/docker-smoke.sh:17-18` (REQ-DOCKER-004 checks)
  - Modify `README.md:162` (config paragraph for `claude.projects_dir`), `:186-205` (Docker: the read-only transcript mount), and add a section "Epic cost" after "Tests" (`:493-504`)
  - Modify `backend/tests/test_auth_access_api.py:39-75` (route `/api/cost/{project}/{epic}` with sample `/api/cost/b/e-1`), `:110-126` (`run_epic_sessions` fake in `make`, bead `e-1` of type `epic` in project `b`)
  - Create `backend/tests/cost_fixtures.py` (transcript line builders)
  - Test `backend/tests/test_cost_transcripts.py`
  - Test `backend/tests/test_cost_attribution.py`
  - Test `backend/tests/test_cost_api.py`
  - Test `backend/tests/test_config.py` (REQ-CONFIG-011)
- **Interfaces**:
  - Consumes: `run_json`, `CollectError` (`projects/collect.py:23-30`, `:141-157`), `KeyedCache` (`beads/service.py:8-51`), `SnapshotStore`, `Snapshot.rows` and `Snapshot.parents` (`beads/snapshot.py:24-30`), `valid_id` (`beads/source.py:92`), `InteractionStore.reopens(project_dir) -> dict[str, list[date]]` (`reports/interactions.py:60-80`), `projects_of`/`ProjectsOf` and the `project_entry` pattern of `beads/router.py:78-84`, the `on_refresh` list and `clock` of `create_app` (`app.py:91-111`), `AbsolutePath` of `config.py`.
  - Produces (`cost/models.py`, pydantic):
    ```python
    class Tokens(BaseModel):
        input: int = 0; cache_creation: int = 0; cache_read: int = 0; output: int = 0
        @computed_field
        @property
        def total(self) -> int: return self.input + self.cache_creation + self.cache_read + self.output
        def prompt(self) -> int: return self.input + self.cache_creation + self.cache_read
    class SessionCount(BaseModel): bound: int; read: int; missing: list[str]
    class Totals(BaseModel):
        main: Tokens; subagents: Tokens; main_requests: int; subagent_requests: int
        median_context: int | None; main_share: float | None
    class StageCost(BaseModel):
        stage: str; main: Tokens; subagents: Tokens; main_requests: int; median_context: int | None
    class SubagentCost(BaseModel):
        agent_type: str; model: str; stage: str; tokens: Tokens; requests: int
    class EpicCost(BaseModel):
        epic: str; sessions: SessionCount; totals: Totals; stages: list[StageCost]
        subagents: list[SubagentCost]; unassigned: int; reopened: int; problems: list[str]
    ```
  - Produces (`cost/source.py`):
    ```python
    class CostError(Exception): ...
    SessionsRunner = Callable[[Path, str], list[str]]
    def parse_sessions(data: Any) -> list[str]
        # data["sessions"] absent -> []; else [s["session_id"] for s in it] in order;
        # not a dict, "sessions" not a list, or an entry without a str session_id -> CostError("gin: unexpected output (...)")
    def collect_epic_sessions(path: Path, epic: str) -> list[str]
        # run_json(["gin", "state", "--workflow-id", epic, "--format", "json"], path, json_on_failure=True)
        # CollectError -> CostError(str(exc)); returns parse_sessions(data)
    ```
  - Produces (`cost/transcripts.py`):
    ```python
    SESSION_ID = re.compile(r"[A-Za-z0-9_.-]{1,128}")
    @dataclass(frozen=True)
    class Command: name: str; args: str          # "/gin:ship", "gin-console-rm-x"
    @dataclass(frozen=True)
    class SkillUse: skill: str; args: str; tool_use_ids: tuple[str, ...]
    @dataclass(frozen=True)
    class Request:
        request_id: str; attribution_skill: str | None; model: str
        tokens: Tokens; tool_use_ids: tuple[str, ...]
    Event = Command | SkillUse | Request
    @dataclass(frozen=True)
    class Parsed: events: list[Event]; problems: list[str]
    @dataclass(frozen=True)
    class SubagentFile: transcript: Path; agent_type: str; tool_use_id: str | None
    @dataclass(frozen=True)
    class SessionFiles: main: Path; subagents: list[SubagentFile]
    def find_session(projects_dir: Path, session_id: str) -> SessionFiles | None
        # caller checks SESSION_ID first; sorted(projects_dir.glob(f"*/{session_id}.jsonl"))[0];
        # subagents: sorted((folder / session_id / "subagents").glob("agent-*.jsonl")), meta next to each
        # (agent-<id>.meta.json: agentType -> agent_type, "unknown" when unreadable; toolUseId)
    def parse_transcript(path: Path) -> Parsed
        # line order kept; a user line whose message text holds <command-name>X</command-name> -> Command(X, <command-args> text or "");
        # an assistant line: each content item {"type": "tool_use", "name": "Skill"} -> SkillUse(input.skill, input.args or "", (item.id,));
        # an assistant line with requestId and message.usage -> Request; lines sharing a requestId are one Request placed at its
        # first line, with the usage, model, attributionSkill and the union of tool_use ids of the last line;
        # not JSON -> problem f"{path.name}:{n}: not JSON"; unreadable file -> Parsed([], [f"{path.name}: {reason}"])
    class TranscriptStore:
        def __init__(self, parse: Callable[[Path], Parsed] = parse_transcript) -> None
        def get(self, path: Path) -> Parsed   # reparses only when (st_size, st_mtime_ns) changed; thread-safe as InteractionStore
    ```
  - Produces (`cost/attribution.py`, no I/O):
    ```python
    STAGES = ("discuss", "plan", "orchestrate", "execute", "review", "ship", "other")
    STAGE_OF_SKILL = {"gin:discuss": "discuss", "gin:plan": "plan", "gin:orchestrate": "orchestrate",
                      "gin:execute": "execute", "gin:review": "review", "gin:review-response": "review",
                      "gin:ship": "ship", "gin:quick": "other"}
    # commands: "/gin:<x>" maps as the skill "gin:<x>"; "/clear" -> "other"; anything else keeps the stage
    @dataclass(frozen=True)
    class Attributed: request: Request; stage: str; belongs: bool | None   # None: unassigned
    def attribute_main(events: Sequence[Event], epic_ids: frozenset[str], project_ids: frozenset[str]) -> list[Attributed]
        # REQ-COST-004/005: walk events; a stage start keeps its args; args words = re.findall(r"[A-Za-z0-9_.-]+", args);
        # belongs True if a word is in epic_ids (the epic and its descendants); False if a word is in project_ids - epic_ids;
        # else True when no start of the session names a project id outside epic_ids, otherwise None
    def attribute_subagents(main: list[Attributed], subagents: Sequence[tuple[SubagentFile, Parsed]], shared: bool) -> list[tuple[SubagentFile, Attributed]]
        # REQ-COST-006: tool_use_id -> the Attributed holding it (main first, then subagents in an order that resolves nesting);
        # not found -> stage "other", belongs = None if shared else True
    def median(values: Sequence[int]) -> int | None    # even count: (a + b) // 2
    def figures(epic: str, sessions: SessionCount, main: list[Attributed], subs: list[tuple[SubagentFile, Attributed]], reopened: int, problems: list[str]) -> EpicCost
        # REQ-COST-007: only belongs is True counts; unassigned = sum of total for belongs None (main and subagents);
        # main_share = round(main prompt / all prompt, 3) or None; stages in STAGES order, only with a request;
        # subagents grouped by (agent_type, model, stage), sorted by -tokens.total then agent_type
    ```
  - Produces (`cost/router.py`):
    ```python
    TTL = 60.0
    def build_router(snapshots: SnapshotStore, interactions: InteractionStore, clock: Callable[[], datetime],
                     run_epic_sessions: SessionsRunner, projects_dir: Path, on_refresh: list[Callable[[], None]],
                     projects: ProjectsOf) -> APIRouter
    @router.get("/cost/{project}/{epic}", response_model=EpicCost)
    # 404: project not visible (REQ-AUTH-007), not valid_id, not in the snapshot, or issue_type != "epic" -- before gin runs
    # epic_ids = the epic and its descendants from snapshot.parents; project_ids = set(snapshot.rows)
    # reopened = sum(len(reopens.get(i, [])) for i in epic_ids - {epic})
    # costs = KeyedCache[tuple[str, str], EpicCost](TTL, clock), registered in on_refresh; CostError -> 502 {"error": str}
    ```
  - Produces (`config.py`): `class ClaudeSettings(BaseModel): model_config = ConfigDict(extra="forbid"); projects_dir: AbsolutePath = Field(default_factory=lambda: Path.home() / ".claude" / "projects")`; `Settings.claude: ClaudeSettings = Field(default_factory=ClaudeSettings)`. A relative path fails through the existing `AbsolutePath` check, whose message names the field path `claude.projects_dir`.
  - Produces (`app.py`): `create_app(..., run_epic_sessions: SessionsRunner = collect_epic_sessions, claude_projects_dir: Path | None = None)`; the router gets `claude_projects_dir or settings.claude.projects_dir`.
  - Produces (`tests/cost_fixtures.py`):
    ```python
    def command(name: str, args: str = "") -> dict[str, Any]    # a user line with <command-name>/<command-args>
    def skill(name: str, args: str = "", tool_id: str = "toolu_s") -> dict[str, Any]   # an assistant line with a Skill tool use
    def request(rid: str, *, skill: str | None = None, model: str = "claude-opus-5-5", input: int = 1,
                cache_creation: int = 0, cache_read: int = 0, output: int = 1, tool_ids: Sequence[str] = ()) -> dict[str, Any]
    def write_session(root: Path, folder: str, session_id: str, lines: Sequence[dict[str, Any] | str],
                      subagents: Mapping[str, tuple[dict[str, Any], Sequence[dict[str, Any] | str]]] = {}) -> Path
        # writes <root>/<folder>/<id>.jsonl and <root>/<folder>/<id>/subagents/agent-<name>.jsonl + .meta.json; a str line is written raw
    ```
- **Provider role**: `backend`
- **Model:** `sonnet`
- **Effort:** `high`
- **Why:** a new bounded context with every rule and scenario written in the spec, but the attribution has many edge cases (carry-forward, resets, shared sessions, track ids, nested subagents, streamed duplicates, even medians) and a path-safety rule, so the effort is raised, not the model.
- **Steps**:
  1. Run `gin rules --files <the files above>` and follow its output.
  2. `test_config.py`: `claude` absent gives `Path.home() / ".claude" / "projects"`; `claude: {projects_dir: transcripts}` makes `load_settings` raise `ConfigError` naming `claude.projects_dir`; an absolute folder that does not exist loads (REQ-CONFIG-011). Run `uv --directory backend run pytest tests/test_config.py -k CONFIG_011`; expect failures. Add `ClaudeSettings`; run; expect pass.
  3. `test_cost_transcripts.py` with `cost_fixtures.py`: three lines of `r1` give one `Request` with the last usage (prompt 1002, output 50) at the first line's position (REQ-COST-003); a session found under a worktree folder name; `find_session` returns `None` for an absent id; `{not json` on line 7 gives `s1.jsonl:7: not JSON` and keeps the other lines; an unreadable file gives one problem; the meta's `agentType` and `toolUseId` are read and a missing meta gives `unknown`; `TranscriptStore` with a counting `parse` parses once for an unchanged file and again after a write that changes size (REQ-COST-002). Run; expect failures. Write `models.py` and `transcripts.py`; run; expect pass.
  4. `test_cost_attribution.py`, one test per scenario of REQ-COST-004, REQ-COST-005, REQ-COST-006 and REQ-COST-007 with the spec's exact data, plus: an `attributionSkill` of `gin:execute` inside `plan` starts `execute` with no args; requests before any start count in `other`; `/gin:workflow` and `gin:sdd` keep the stage; a word `alpha-e10` does not match epic `alpha-e1`; `median([])` is `None` and `median([5])` is 5; `main_share` is `None` with no prompt tokens; a stage with no request is left out of `stages`. Run; expect failures. Write `attribution.py`; run; expect pass.
  5. `test_cost_api.py` through `create_app(settings, static_dir=..., read_beads=..., run_epic_sessions=fake, claude_projects_dir=tmp_path / "projects", clock=...)` with beads `alpha-e1` (epic), `alpha-e1.1`, `alpha-e1.2` (tasks under it) and an interactions log with three reopens: the scenarios of REQ-COST-001 (two sessions, no sessions key through `parse_sessions({"stage": "plan"})`, a task id gives 404 with `fake.calls == []`, `CostError("boom")` gives 502 twice and two calls, cache then `POST /api/refresh`); only the bound files are opened (patch `TranscriptStore.get` to record paths, REQ-COST-002); `../../etc` is in `problems` and opens nothing; a missing session is in `sessions.missing`; `reopened` is 3 (REQ-COST-007); `collect_epic_sessions` with a patched `run_json` raising `CollectError("gin exited 1")` raises `CostError`. Add the route, sample and fake to `test_auth_access_api.py`. Run; expect failures. Write `source.py`, `router.py` and the `app.py` wiring; run; expect pass.
  6. Docker and docs: in `docker-compose.yml` add the read-only mount with a comment naming REQ-DOCKER-004 and ADR 0008; in `scripts/docker-smoke.sh` replace the `test -e "$HOME/.claude"` line by: `exec_in 'test -d "$HOME/.claude/projects"' || fail "the transcript folder is not mounted"`, `if exec_in 'touch "$HOME/.claude/projects/.gin-console-smoke"' 2>/dev/null; then fail "the transcript folder is writable"; fi`, `if exec_in 'test -e "$HOME/.claude/.credentials.json" || test -e "$HOME/.claude/settings.json" || test -e "$HOME/.codex"'; then fail "a login file is mounted"; fi`; update `config.example.yaml` and the three README places (the "Epic cost" section: what the tab shows, that only sessions bound by gin on this machine count, `claude.projects_dir`, ADR 0008).
  7. Run `uv --directory backend run pytest`, `uv --directory backend run ruff check .`, `uv --directory backend run mypy`; commit `feat(cost): cost endpoint over bound transcripts (gin-console-rm-cost-view)`.
- **Acceptance criteria**:
  - Every scenario of REQ-COST-001 to REQ-COST-007 and REQ-CONFIG-011 has a test naming the REQ-ID; `test_auth_007_other_project` covers the new route.
  - No test starts `gin`; no test reads outside `tmp_path`.
  - `pytest`, `ruff check .` and `mypy` pass; `sh -n scripts/docker-smoke.sh` passes.
- **Estimated complexity**: high

### Track 2: Cost tab on the epic page (frontend)
- **Dependencies**: none
- **Requirements**: REQ-COST-008, REQ-UI-119
- **Files**:
  - Create `frontend/src/features/cost/api.ts`
  - Create `frontend/src/features/cost/tokens.ts`
  - Create `frontend/src/features/cost/CostTab.tsx`
  - Create `frontend/src/features/cost/fixtures.ts`
  - Modify `frontend/src/features/beads/EpicPage.tsx:15-17` (`EpicTab` and `TABS` gain `cost`), `:38-43` (tab item "Cost" after Discussion), `:69-71` (`{tab === "cost" && <CostTab project={project} epic={bead.id} />}`)
  - Test `frontend/src/features/cost/tokens.test.ts`
  - Test `frontend/src/features/cost/CostTab.test.tsx`
  - Test `frontend/src/features/beads/EpicPage.test.tsx` (the Cost tab)
- **Interfaces**:
  - Consumes: `apiFetch` (`@/app/session`), guards `field`, `isFiniteNumber`, `isString`, `isStringOrNull` (`@/lib/guards`), `useLoad` (`features/milestones/useLoad.ts:19`, `poll` false), `Tabs`/`TabItem` (`components/Tabs.tsx`), the error and retry presentation used by the epic Workflow card (`EpicOverview`), the JSON of Track 1:
    ```ts
    export type Tokens = { input: number; cache_creation: number; cache_read: number; output: number; total: number };
    export type EpicCost = {
      epic: string;
      sessions: { bound: number; read: number; missing: string[] };
      totals: { main: Tokens; subagents: Tokens; main_requests: number; subagent_requests: number; median_context: number | null; main_share: number | null };
      stages: { stage: string; main: Tokens; subagents: Tokens; main_requests: number; median_context: number | null }[];
      subagents: { agent_type: string; model: string; stage: string; tokens: Tokens; requests: number }[];
      unassigned: number; reopened: number; problems: string[];
    };
    ```
  - Produces: `fetchEpicCost(project: string, epic: string): Promise<EpicCost>` (`GET /api/cost/{project}/{epic}`, a non-OK answer throws with its `error`, an unexpected body throws "Could not load the cost (unexpected response)"); `formatTokens(n: number): string` (`950`, `12.3K`, `1.2M`: below 1000 as is, then one decimal with `K` up to 999.9K, then `M`, trailing `.0` dropped); `CostTab({ project, epic }: { project: string; epic: string })`; `EpicTab = "overview" | "graph" | "lanes" | "discussion" | "cost"`.
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Effort:** `medium`
- **Why:** one tab in an existing page with the layout, texts and states written in REQ-COST-008 and REQ-UI-119, following the epic page's tab and `useLoad` patterns.
- **Steps**:
  1. Run `gin rules --files <the files above>` and follow its output.
  2. `tokens.test.ts` (REQ-COST-008): 950 → `950`, 12 300 → `12.3K`, 1 234 567 → `1.2M`, 1000 → `1K`, 0 → `0`. Run `pnpm -C frontend test --run src/features/cost`; expect failures. Write `tokens.ts`; run; expect pass.
  3. `CostTab.test.tsx` with `fixtures.ts` (an `EpicCost` with two stages, one subagent row, one missing session, `unassigned` 500 and one problem) and a mocked `apiFetch`: the summary reads `1.2M` and `12.3K`, the main share as a percent, the median context and "Reopened"; each summary figure has the note "Sessions bound on this machine only" on hover and focus; the stage table has the columns Stage, Main, Subagents, Requests, Median context in the order of the answer; the subagent table has Agent, Model, Stage, Tokens, Requests; "1 of 2 sessions read" names the missing id; a note for unassigned tokens and for problems; `sessions.bound` 0 shows "No sessions bound to this epic on this machine" and no table; a 502 shows the error and "Try again", which requests again; at 390px the tab has no horizontal overflow (the tables scroll inside their own box, as the epic Tracks table does). Run; expect failures. Write `api.ts` and `CostTab.tsx`; run; expect pass.
  4. `EpicPage.test.tsx` (REQ-UI-119): the tabs read Overview, Graph, Lanes, "Discussion (2)", Cost; no request to `/api/cost/` while Overview is open; choosing Cost puts `tab=cost` in the URL and shows the Cost tab; an epic without lanes offers Overview, Graph, Discussion, Cost. Run; expect failures. Change `EpicPage.tsx`; run; expect pass.
  5. Run `pnpm -C frontend test --run`, `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend build`; commit `feat(cost): Cost tab on the epic page (gin-console-rm-cost-view)`.
- **Acceptance criteria**:
  - Every scenario of REQ-COST-008 and REQ-UI-119 has a test naming the REQ-ID; the existing EpicPage tests pass.
  - `vitest`, `typecheck`, `lint` and `build` pass.
- **Estimated complexity**: medium

### Track 3: QA cases and e2e spec for the cost view
- **Dependencies**: Track 1, Track 2
- **Requirements**: REQ-COST-001, REQ-COST-002, REQ-COST-003, REQ-COST-004, REQ-COST-005, REQ-COST-006, REQ-COST-007, REQ-COST-008, REQ-CONFIG-011, REQ-DOCKER-004, REQ-UI-119
- **Files**:
  - Create `qa/cases/cost/TC-COST-*-*.api.md` (api cases for REQ-COST-001 to REQ-COST-007)
  - Create `qa/cases/cost/TC-COST-*-*.e2e.md` (e2e cases for REQ-COST-008: figures, no sessions, error on the Cost tab only)
  - Create `qa/cases/config/TC-CONFIG-*-*.api.md` (REQ-CONFIG-011), `qa/cases/docker/TC-DOCKER-*-*.manual.md` (REQ-DOCKER-004), and update the existing REQ-UI-119 e2e case under `qa/cases/ui/` for the Cost tab
  - Create `qa/e2e/cost/tc-cost-*.spec.ts` (one spec per e2e case, built with the `gin-qa:e2e` skill)
  - Modify `docs/changes/gin-console-rm-cost-view-cost-view/05-tests.md` (the manual check row's result)
- **Interfaces**:
  - Consumes: the endpoint of Track 1 and the tab of Track 2; the e2e helpers of `qa/e2e/support/`; `gin-qa cases next-id <cap>` for numbers.
  - Produces: cases traced to every REQ of the change that `gin-qa cases check --change gin-console-rm-cost-view` accepts; passing e2e specs.
- **Provider role**: `general`
- **Model:** `sonnet`
- **Effort:** `medium`
- **Why:** QA work in the project's existing gin-qa conventions (the `qa-track` and `gin-console-qa` skills), bounded by the written scenarios.
- **Steps**:
  1. Follow the `qa-track` and `gin-console-qa` skills: write the cases with `/gin-qa:cases` from `02-spec-delta.md`; run `gin-qa cases check --change gin-console-rm-cost-view`; expect `ok`.
  2. Build the e2e specs with `/gin-qa:e2e` against the running app (`pnpm -C frontend build`, then `uv run --directory backend -m gin_console`), with a config whose `claude.projects_dir` points at a fixture folder and a project whose epic `gin state` lists its sessions; run them; expect each to pass.
  3. Manual check on this host: open the Cost tab of `gin-console-rm-test-trends` in gin-console and compare its totals and per-stage rows with a one-off script over the same transcripts and rules (run outside the repo, not committed); record the result in `05-tests.md`.
  4. Commit `test(qa): cases and e2e for the cost view (gin-console-rm-cost-view)`.
- **Acceptance criteria**:
  - `gin-qa cases check --change gin-console-rm-cost-view` prints `ok`; every new or modified REQ has at least one case.
  - The new e2e specs pass on Chromium; the manual check is recorded.
- **Estimated complexity**: medium

## Integration
- **Branch**: `feat/cost-view`
- **Merge strategy**: parallel-then-merge (Tracks 1 and 2 in their own worktrees, merged into `feat/cost-view`, then Track 3 on the merged branch)

## Validation
- [ ] `uv --directory backend run pytest`, `ruff check .`, `mypy` pass
- [ ] `pnpm -C frontend test --run`, `typecheck`, `lint`, `build` pass
- [ ] `gin specs lint --change gin-console-rm-cost-view --against master` exits 0 and `gin specs trace --change gin-console-rm-cost-view` has no missing REQ
- [ ] Manual: the Cost tab of `gin-console-rm-test-trends` on this host matches a script over the same transcripts

## Notes
- The user may override `Model:` and `Effort:` before plan approval.
- Provider roles describe responsibility rather than filename patterns.
- The Parent Bead `gin-console-rm-cost-view` stays open until the human-confirmed merge; track beads close after tests and review pass.
- The contract check (`check-contract`) reports `sessions` of `gin state` as a `new:` key; validating it there is left to a follow-up so this epic does not touch `projects/contract.py`.
- ADR 0008 moves from `proposed` to `accepted` at ship, with the archive of the change.
