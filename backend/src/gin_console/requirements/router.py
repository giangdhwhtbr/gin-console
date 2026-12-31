from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, Response

from gin_console.auth.access import MockupGrant, ProjectsOf, via_grant
from gin_console.beads.errors import BeadsError
from gin_console.beads.service import KeyedCache
from gin_console.beads.snapshot import Snapshot, SnapshotStore
from gin_console.config import Settings
from gin_console.requirements.files import (
    list_changes,
    list_mockups,
    mockup_file,
    read_change,
)
from gin_console.requirements.models import (
    ChangeContent,
    ChangeList,
    Mockup,
    MockupList,
    Reqs,
    RequirementList,
    RequirementScenarios,
    Trace,
)
from gin_console.requirements.service import build_changes, build_list, find_scenarios
from gin_console.requirements.source import (
    GinRunner,
    RequirementsError,
    load_reqs,
    load_trace,
)
from gin_console.requirements.traceability import change_traceability

TTL = timedelta(seconds=60)
# mockups run scripts of a project checkout: no console origin, calls, forms or frames, and
# nothing of another origin (ADR 0004, REQ-REQUIREMENTS-011)
POLICY = (
    "sandbox allow-scripts; default-src 'self' 'unsafe-inline' data: blob:; "
    "connect-src 'none'; form-action 'none'; frame-src 'none'"
)


def build_router(
    settings: Settings,
    snapshots: SnapshotStore,
    run: GinRunner,
    clock: Callable[[], datetime],
    on_refresh: list[Callable[[], None]],
    projects: ProjectsOf,
    mockup_grant: MockupGrant,
) -> APIRouter:
    router = APIRouter()
    traces = KeyedCache[str, Trace](TTL, clock)
    reqs = KeyedCache[str, Reqs](TTL, clock)
    on_refresh += [traces.clear, reqs.clear]

    def project_dir(request: Request, name: str | None) -> Path:
        """A project the request may see (REQ-AUTH-007); 404 for any other, before a cache."""
        entry = next((p for p in projects(request) if p.name == name), None)
        if entry is None or not entry.path.is_dir():
            raise HTTPException(status_code=404)
        return entry.path

    def snapshot_of(root: Path) -> Snapshot | None:
        """The project's export snapshot; None when it cannot be read (REQ-REQUIREMENTS-020)."""
        try:
            return snapshots.get(root)
        except (BeadsError, RecursionError):
            return None

    def failure(exc: RequirementsError) -> JSONResponse:
        return JSONResponse(status_code=502, content={"error": str(exc), "cause": exc.cause})

    @router.get("/requirements", response_model=RequirementList)
    def get_requirements(
        request: Request, project: str | None = None
    ) -> RequirementList | JSONResponse:
        cwd = project_dir(request, project)
        try:
            trace = traces.get(str(project), lambda: load_trace(run, cwd))
        except RequirementsError as exc:
            return failure(exc)
        snap = snapshot_of(cwd)
        return build_list(trace, snapshot=snap, snapshot_unavailable=snap is None)

    @router.get("/requirements/reqs/{project}/{req_id}", response_model=RequirementScenarios)
    def get_scenarios(
        request: Request, project: str, req_id: str
    ) -> RequirementScenarios | JSONResponse:
        cwd = project_dir(request, project)
        try:
            found = find_scenarios(reqs.get(project, lambda: load_reqs(run, cwd)), req_id)
        except RequirementsError as exc:
            return failure(exc)
        if found is None:
            raise HTTPException(status_code=404)
        return found

    @router.get("/requirements/changes", response_model=ChangeList)
    def get_changes(request: Request, project: str | None = None) -> ChangeList:
        cwd = project_dir(request, project)
        folders = list_changes(cwd)
        snap = snapshot_of(cwd)
        try:
            trace = traces.get(str(project), lambda: load_trace(run, cwd))
        except RequirementsError as exc:
            return build_changes(
                folders,
                None,
                str(exc),
                exc.cause,
                snapshot=snap,
                snapshot_unavailable=snap is None,
            )
        return build_changes(
            folders, trace, None, None, snapshot=snap, snapshot_unavailable=snap is None
        )

    @router.get("/requirements/changes/{project}/{change}", response_model=ChangeContent)
    def get_change(request: Request, project: str, change: str) -> ChangeContent:
        cwd = project_dir(request, project)
        found = read_change(cwd, change)
        if found is None:
            raise HTTPException(status_code=404)
        milestone, assignee = change_traceability(found.epic, snapshot_of(cwd))
        return found.model_copy(update={"milestone": milestone, "assignee": assignee})

    @router.get("/requirements/mockups", response_model=MockupList)
    def get_mockups(request: Request, project: str | None = None) -> MockupList:
        """The confirmed mockups, each with its folder grant for the session (REQ-AUTH-016)."""
        mockups = list_mockups(project_dir(request, project))
        name = str(project)  # a project of the request, once project_dir has passed

        def granted(m: Mockup) -> Mockup:
            return m.model_copy(update={"grant": mockup_grant(request, name, m.capability, m.date)})

        return MockupList(mockups=[granted(m) for m in mockups])

    @router.get("/requirements/mockups/{project}/files/{capability}/{day}/{path:path}")
    def get_mockup_file(
        request: Request, project: str, capability: str, day: str, path: str
    ) -> Response:
        found = mockup_file(project_dir(request, project), capability, day, path)
        if found is None:
            raise HTTPException(status_code=404)
        content, media = found
        # a plain response: FileResponse answers a bad Range header without these headers
        return Response(
            content,
            media_type=media,
            headers={"Content-Security-Policy": POLICY, "X-Content-Type-Options": "nosniff"},
        )

    @router.get("/requirements/mockups/{project}/g/{grant}/files/{capability}/{day}/{path:path}")
    def get_granted_mockup_file(
        request: Request, project: str, grant: str, capability: str, day: str, path: str
    ) -> Response:
        """A mockup's file for its sandboxed page, which sends no cookie (REQ-AUTH-016); only a
        GET the middleware let in by this grant, so 404 while auth is off."""
        if not via_grant(request, grant):
            raise HTTPException(status_code=404)
        return get_mockup_file(request, project, capability, day, path)

    return router
