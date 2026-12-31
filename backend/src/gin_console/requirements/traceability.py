"""Pure Beads snapshot enrichment for requirements and changes (REQ-REQUIREMENTS-020).

Zero I/O: resolves bead assignees, requirement milestones/assignees, and change epic metadata
from an in-memory Beads Snapshot."""

from collections.abc import Mapping
from typing import Any

from gin_console.beads.definitions import person_key
from gin_console.beads.milestones import milestone_of
from gin_console.beads.snapshot import Snapshot
from gin_console.requirements.models import BeadRef, ChangeRef, MilestoneLink

_CHANGING_OPS = ("added", "modified")


def _text(row: Mapping[str, Any] | None, key: str) -> str | None:
    if row is None:
        return None
    value = row.get(key)
    if not isinstance(value, str):
        return None
    stripped = value.strip()
    return stripped or None


def _milestone_link(ident: str, snapshot: Snapshot) -> MilestoneLink:
    title = _text(snapshot.rows.get(ident), "title") or ident
    return MilestoneLink(id=ident, title=title)


def enrich_beads(
    beads: list[BeadRef] | None,
    snapshot: Snapshot | None,
) -> list[BeadRef] | None:
    """Attach normalized `assignee` from `snapshot` to each bead; preserve `None`."""
    if beads is None or snapshot is None:
        return beads
    return [
        bead.model_copy(
            update={"assignee": person_key(_text(snapshot.rows.get(bead.id), "assignee"))}
        )
        for bead in beads
    ]


def requirement_traceability(
    beads: list[BeadRef] | None,
    changes: list[ChangeRef],
    snapshot: Snapshot | None,
) -> tuple[list[MilestoneLink], list[str]]:
    """Resolve sorted unique milestones and assignees for a requirement's beads and epics."""
    if snapshot is None:
        return [], []
    ids = [
        *(bead.id for bead in (beads or [])),
        *(change.epic for change in changes if change.op in _CHANGING_OPS and change.epic),
    ]
    milestone_ids = {
        mid for ident in ids if (mid := milestone_of(snapshot, ident)) is not None
    }
    milestones = sorted(
        (_milestone_link(mid, snapshot) for mid in milestone_ids),
        key=lambda m: (m.title.lower(), m.id),
    )
    assignees = sorted(
        {
            assignee
            for ident in ids
            if (assignee := person_key(_text(snapshot.rows.get(ident), "assignee"))) is not None
        }
    )
    return milestones, assignees


def change_traceability(
    epic: str | None,
    snapshot: Snapshot | None,
) -> tuple[MilestoneLink | None, str | None]:
    """Resolve `(milestone, assignee)` for a change folder's epic from `snapshot`."""
    if epic is None or snapshot is None:
        return None, None
    mid = milestone_of(snapshot, epic)
    milestone = _milestone_link(mid, snapshot) if mid is not None else None
    assignee = person_key(_text(snapshot.rows.get(epic), "assignee"))
    return milestone, assignee
