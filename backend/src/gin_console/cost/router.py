"""GET /api/cost/{project}/{epic} (REQ-COST-001): the cost of an epic from its bound sessions."""

from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse

from gin_console.auth.access import ProjectsOf
from gin_console.beads.service import KeyedCache
from gin_console.beads.snapshot import Snapshot, SnapshotStore
from gin_console.beads.source import BeadsError, valid_id
from gin_console.config import ProjectEntry
from gin_console.cost.attribution import (
    Attributed,
    attribute_main,
    attribute_subagents,
    figures,
    shared_session,
)
from gin_console.cost.models import EpicCost, SessionCount
from gin_console.cost.source import CostError, SessionsRunner
from gin_console.cost.transcripts import (
    SESSION_ID,
    SubagentFile,
    TranscriptStore,
    find_session,
)
from gin_console.reports.interactions import InteractionStore

TTL = timedelta(seconds=60)


def descendants(snapshot: Snapshot, epic: str) -> frozenset[str]:
    """The epic and every bead below it."""
    children: dict[str, list[str]] = {}
    for child, parent in snapshot.parents.items():
        children.setdefault(parent, []).append(child)
    found = {epic}
    todo = [epic]
    while todo:
        for child in children.get(todo.pop(), []):
            if child not in found:
                found.add(child)
                todo.append(child)
    return frozenset(found)


def read_sessions(
    store: TranscriptStore,
    projects_dir: Path,
    session_ids: list[str],
    epic_ids: frozenset[str],
    project_ids: frozenset[str],
) -> tuple[SessionCount, list[Attributed], list[tuple[SubagentFile, Attributed]], list[str]]:
    """Read only the bound sessions whose id is safe to use in a path (REQ-COST-002)."""
    main: list[Attributed] = []
    subs: list[tuple[SubagentFile, Attributed]] = []
    problems: list[str] = []
    missing: list[str] = []
    read = 0
    for ident in dict.fromkeys(session_ids):
        if SESSION_ID.fullmatch(ident) is None:
            problems.append(f"session id not read: {ident[:40]!r} is not a safe id")
            continue
        files = find_session(projects_dir, ident)
        if files is None:
            missing.append(ident)
            continue
        read += 1
        parsed = store.get(files.main)
        problems += parsed.problems
        attributed = attribute_main(parsed.events, epic_ids, project_ids)
        main += attributed
        children = []
        for sub in files.subagents:
            if sub.problem is not None:
                problems.append(sub.problem)
            sub_parsed = store.get(sub.transcript)
            problems += sub_parsed.problems
            children.append((sub, sub_parsed))
        shared = shared_session(parsed.events, epic_ids, project_ids)
        subs += attribute_subagents(attributed, children, shared)
    count = SessionCount(bound=len(session_ids), read=read, missing=missing)
    return count, main, subs, problems


def build_router(
    snapshots: SnapshotStore,
    interactions: InteractionStore,
    clock: Callable[[], datetime],
    run_epic_sessions: SessionsRunner,
    projects_dir: Path,
    on_refresh: list[Callable[[], None]],
    projects: ProjectsOf,
) -> APIRouter:
    router = APIRouter()
    costs = KeyedCache[tuple[str, str], EpicCost](TTL, clock)
    on_refresh.append(costs.clear)
    store = TranscriptStore()

    def project_entry(request: Request, name: str) -> ProjectEntry:
        entry = next((p for p in projects(request) if p.name == name), None)
        if entry is None or not entry.path.is_dir():
            raise HTTPException(status_code=404)
        return entry

    @router.get("/cost/{project}/{epic}", response_model=EpicCost)
    def get_cost(request: Request, project: str, epic: str) -> EpicCost | JSONResponse:
        entry = project_entry(request, project)
        if not valid_id(epic):
            raise HTTPException(status_code=404)
        try:
            snapshot = snapshots.get(entry.path)
        except (BeadsError, RecursionError) as exc:
            message = str(exc) or "issues.jsonl was too deeply nested"
            return JSONResponse(status_code=502, content={"error": message})
        row = snapshot.rows.get(epic)
        if row is None or row.get("issue_type") != "epic":
            raise HTTPException(status_code=404)  # before gin runs

        def fetch() -> EpicCost:
            epic_ids = descendants(snapshot, epic)
            session_ids = run_epic_sessions(entry.path, epic)
            count, main, subs, problems = read_sessions(
                store, projects_dir, session_ids, epic_ids, frozenset(snapshot.rows)
            )
            reopens = interactions.reopens(entry.path)
            reopened = sum(len(reopens.get(i, [])) for i in epic_ids - {epic})
            return figures(epic, count, main, subs, reopened, problems)

        try:
            return costs.get((project, epic), fetch)
        except CostError as exc:
            return JSONResponse(status_code=502, content={"error": str(exc)})

    return router
