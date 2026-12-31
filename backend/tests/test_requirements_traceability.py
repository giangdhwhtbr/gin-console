"""Pure snapshot enrichment for requirements and changes (REQ-REQUIREMENTS-020)."""

from fake_export import bead, dep

from gin_console.beads.snapshot import Snapshot, build_snapshot
from gin_console.requirements.models import BeadRef, ChangeRef, MilestoneLink
from gin_console.requirements.traceability import (
    change_traceability,
    enrich_beads,
    requirement_traceability,
)


def _snapshot() -> Snapshot:
    return build_snapshot(
        [
            bead("m-2", issue_type="milestone", title="beta release"),
            bead("m-1", issue_type="milestone", title="Alpha Release"),
            bead("m-3", issue_type="milestone", title="alpha release"),
            bead("m-untitled", issue_type="milestone", title="   "),
            bead(
                "e-1",
                issue_type="epic",
                assignee="Alice@example.com",
                dependencies=[dep("e-1", "m-2", "parent-child")],
            ),
            bead(
                "e-1.1",
                assignee="bob@example.com",
                dependencies=[dep("e-1.1", "e-1", "parent-child")],
            ),
            bead(
                "e-2",
                issue_type="epic",
                assignee="carol",
                dependencies=[dep("e-2", "m-1", "parent-child")],
            ),
            bead(
                "e-3",
                issue_type="epic",
                assignee="alice@other.org",
                dependencies=[dep("e-3", "m-3", "parent-child")],
            ),
            bead(
                "e-removed",
                issue_type="epic",
                assignee="dave@example.com",
                dependencies=[dep("e-removed", "m-untitled", "parent-child")],
            ),
            bead(
                "e-untitled",
                issue_type="epic",
                assignee="  ",
                dependencies=[dep("e-untitled", "m-untitled", "parent-child")],
            ),
        ]
    )


# REQ-REQUIREMENTS-020
def test_req_requirements_020_enriches_requirement_milestones_beads_and_assignees() -> None:
    snap = _snapshot()
    beads = [
        BeadRef(id="e-1.1", title="Subtask", status="in_progress"),
        BeadRef(id="missing-1", title="Missing", status="open"),
    ]
    changes = [
        ChangeRef(folder="c-1", change="c-1", epic="e-1", op="added", archived=None),
        ChangeRef(folder="c-2", change="c-2", epic="e-2", op="modified", archived=None),
        ChangeRef(folder="c-3", change="c-3", epic="e-3", op="added", archived=None),
        ChangeRef(folder="c-4", change="c-4", epic="e-removed", op="removed", archived=None),
    ]

    enriched = enrich_beads(beads, snap)
    assert enriched is not None
    assert [(b.id, b.assignee) for b in enriched] == [("e-1.1", "bob"), ("missing-1", None)]

    milestones, assignees = requirement_traceability(beads, changes, snap)
    assert milestones == [
        MilestoneLink(id="m-1", title="Alpha Release"),
        MilestoneLink(id="m-3", title="alpha release"),
        MilestoneLink(id="m-2", title="beta release"),
    ]
    assert assignees == ["alice", "bob", "carol"]


# REQ-REQUIREMENTS-020
def test_req_requirements_020_null_beads_stays_null_and_uses_epic() -> None:
    snap = _snapshot()
    changes = [
        ChangeRef(folder="c-1", change="c-1", epic="e-1", op="added", archived=None),
    ]

    assert enrich_beads(None, snap) is None
    milestones, assignees = requirement_traceability(None, changes, snap)
    assert milestones == [MilestoneLink(id="m-2", title="beta release")]
    assert assignees == ["alice"]


# REQ-REQUIREMENTS-020
def test_req_requirements_020_enriches_change_epic() -> None:
    snap = _snapshot()
    milestone, assignee = change_traceability("e-1", snap)
    assert milestone == MilestoneLink(id="m-2", title="beta release")
    assert assignee == "alice"

    untitled_ms, blank_assignee = change_traceability("e-untitled", snap)
    assert untitled_ms == MilestoneLink(id="m-untitled", title="m-untitled")
    assert blank_assignee is None

    assert change_traceability(None, snap) == (None, None)
    assert change_traceability("unknown-epic", snap) == (None, None)


# REQ-REQUIREMENTS-020
def test_req_requirements_020_missing_snapshot_returns_empty() -> None:
    beads = [BeadRef(id="e-1.1", title="Subtask", status="open")]
    changes = [ChangeRef(folder="c-1", change="c-1", epic="e-1", op="added", archived=None)]

    assert enrich_beads(beads, None) == beads
    assert enrich_beads(None, None) is None
    assert requirement_traceability(beads, changes, None) == ([], [])
    assert change_traceability("e-1", None) == (None, None)
