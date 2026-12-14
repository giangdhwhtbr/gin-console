"""Milestones of a project via `gin milestone`; the only module that knows its JSON."""

from datetime import date, datetime
from pathlib import Path
from typing import Any, Literal, Protocol

from pydantic import ValidationError

from gin_console.beads.definitions import Counts, child_counts
from gin_console.beads.milestones import milestone_of
from gin_console.beads.snapshot import Snapshot
from gin_console.milestones.models import ClosedEpic, MilestoneDetail, MilestoneList
from gin_console.projects.collect import CollectError, run_json

GW_TIMEOUT = 30.0
SCHEMA = 1
_PREFIX = "milestone error: "
Cause = Literal["outdated", "tracking", "schema"]


class MilestonesError(Exception):
    """gin could not answer; `cause` names a reason the page explains with its fix."""

    def __init__(self, message: str, cause: Cause | None = None) -> None:
        super().__init__(message)
        self.cause: Cause | None = cause


class GwRunner(Protocol):
    def __call__(self, args: list[str], cwd: Path) -> Any: ...


def run_gw(args: list[str], cwd: Path) -> Any:
    try:
        return run_json(["gin", *args], cwd, timeout=GW_TIMEOUT)
    except CollectError as exc:
        if exc.returncode == 2 and "invalid choice: 'milestone'" in exc.stderr:
            raise MilestonesError("this gin has no milestone command", "outdated") from None
        if "providers.task_tracking: beads" in exc.stderr:
            raise MilestonesError(
                "milestones need providers.task_tracking: beads", "tracking"
            ) from None
        last = exc.stderr.strip().splitlines()[-1:]
        if last and last[0].startswith(_PREFIX):
            raise MilestonesError(last[0].removeprefix(_PREFIX)[:200]) from None
        raise MilestonesError(str(exc)) from None


def _schema_1(data: Any, what: str) -> dict[str, Any]:
    if not isinstance(data, dict):
        raise MilestonesError(f"gin milestone {what} output was not understood")
    if data.get("schema") != SCHEMA:
        raise MilestonesError(f"gin reports milestone schema {data.get('schema')}", "schema")
    return data


def list_milestones(run: GwRunner, cwd: Path) -> MilestoneList:
    data = _schema_1(run(["milestone", "list", "--all", "--json"], cwd), "list")
    try:
        return MilestoneList.model_validate(data)
    except ValidationError:
        raise MilestonesError("gin milestone list output was not understood") from None


def with_epic_states(listing: MilestoneList, snapshot: Snapshot | None) -> MilestoneList:
    """Epic counts by state from the export; without the milestone bead, open epics are ready."""
    found = {} if snapshot is None else child_counts(snapshot)
    entries = []
    for entry in listing.milestones:
        epics = entry.epics
        if snapshot is not None and entry.id in snapshot.rows:
            now = found.get(entry.id, Counts())
            update = {
                "in_progress": now.in_progress,
                "blocked": now.blocked,
                "ready": now.ready,
                "deferred": now.deferred,
            }
        else:
            spilled = epics.moved_out if entry.status == "closed" else 0
            update = {
                "in_progress": 0,
                "blocked": 0,
                "ready": max(epics.total - epics.closed - spilled, 0),
                "deferred": 0,
            }
        entries.append(entry.model_copy(update={"epics": epics.model_copy(update=update)}))
    return listing.model_copy(update={"milestones": entries})


def _local_date(stamp: Any) -> str:
    return datetime.fromisoformat(stamp).astimezone().date().isoformat()


def closed_epics(snapshot: Snapshot) -> list[ClosedEpic]:
    """Closed roadmap epics with their local start and end dates; a row whose stamps do not
    parse is left out."""
    found: list[ClosedEpic] = []
    for ident, row in snapshot.rows.items():
        if (
            row.get("issue_type") != "epic"
            or row.get("status") != "closed"
            or "roadmap" not in (row.get("labels") or [])
        ):
            continue
        try:
            found.append(
                ClosedEpic(
                    id=ident,
                    title=str(row.get("title")),
                    milestone=milestone_of(snapshot, parent)
                    if (parent := snapshot.parents.get(ident))
                    else None,
                    start=_local_date(row.get("started_at") or row.get("created_at")),
                    end=_local_date(row.get("closed_at")),
                )
            )
        except (TypeError, ValueError, ValidationError):
            continue
    return sorted(found, key=lambda e: (e.start, e.id))


def with_history(listing: MilestoneList, snapshot: Snapshot | None) -> MilestoneList:
    """Closed epics from the export; null when the export is unreadable."""
    return listing.model_copy(
        update={"closed_epics": None if snapshot is None else closed_epics(snapshot)}
    )


def show_milestone(
    run: GwRunner, cwd: Path, milestone_id: str, start: date | None
) -> MilestoneDetail:
    when = [] if start is None else ["--start", start.isoformat()]
    data = _schema_1(run(["milestone", "show", milestone_id, *when, "--json"], cwd), "show")
    try:
        return MilestoneDetail.model_validate(data)
    except ValidationError:
        raise MilestonesError("gin milestone show output was not understood") from None
