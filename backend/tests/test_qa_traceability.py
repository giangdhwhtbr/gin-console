"""Pure QA traceability join and milestone counts (REQ-QA-020, REQ-QA-001)."""

from typing import Any

from fake_export import bead, dep
from fake_gin import req, trace
from fake_gin_qa import case, export

from gin_console.beads.snapshot import Snapshot, build_snapshot
from gin_console.qa.models import CaseBead, CaseEpic, CaseExport, CaseMilestone
from gin_console.qa.service import build_list
from gin_console.qa.traceability import build_traceability, cases_for_milestone
from gin_console.requirements.models import Trace


def make_export(*cases: dict[str, Any]) -> CaseExport:
    return CaseExport.model_validate(export(*cases))


def make_trace(*rows: dict[str, Any]) -> Trace:
    return Trace.model_validate(trace(*rows))


def make_snapshot(*rows: dict[str, Any]) -> Snapshot:
    return build_snapshot(list(rows))


def child(ident: str, parent: str, **overrides: Any) -> dict[str, Any]:
    return bead(ident, dependencies=[dep(ident, parent, "parent-child")], **overrides)


# REQ-QA-020: Multi-requirement traceability join, deduplication, person_key, milestone_of
def test_req_qa_020_joins_milestones_epics_beads_assignees() -> None:
    case_export = make_export(
        case(
            "TC-UI-001",
            reqs=[
                {"id": "REQ-UI-010", "hash8": "1111"},
                {"id": "REQ-UI-011", "hash8": "2222"},
            ],
        )
    )
    trace_data = make_trace(
        req(
            "REQ-UI-010",
            changes=[
                {"change": "c-1", "epic": "e-1", "op": "added"},
                {"change": "c-old", "epic": "e-removed", "op": "removed"},
                {"change": "c-no-epic", "epic": None, "op": "modified"},
            ],
            beads=[{"id": "e-1.1", "title": "Old title", "status": "open"}],
        ),
        req(
            "REQ-UI-011",
            changes=[{"change": "c-2", "epic": "e-2", "op": "modified"}],
            beads=[
                {"id": "e-1.1", "title": "Old title", "status": "open"},
                {"id": "e-2.1", "title": "Track 2", "status": "closed"},
            ],
        ),
    )
    snap = make_snapshot(
        bead("m-2", title="Beta Release", issue_type="milestone"),
        bead("m-1", title="alpha release", issue_type="milestone"),
        child(
            "e-1",
            "m-1",
            title="Epic One",
            issue_type="epic",
            status="open",
            assignee="Alice@x.io",
        ),
        child(
            "e-1.1",
            "e-1",
            title="Track One",
            issue_type="task",
            status="in_progress",
            assignee="Bob@x.io",
        ),
        child("e-2", "m-2", title="Epic Two", issue_type="epic", status="closed"),
        child(
            "e-2.1",
            "e-2",
            title="Track Two",
            issue_type="feature",
            status="closed",
            assignee="alice",
        ),
        bead("e-removed", title="Removed Epic", issue_type="epic", assignee="charlie"),
    )

    trace_map, milestones, unavailable = build_traceability(case_export, trace_data, snap)

    assert unavailable is False
    info = trace_map["TC-UI-001"]
    assert info.milestones == [
        CaseMilestone(id="m-1", title="alpha release"),
        CaseMilestone(id="m-2", title="Beta Release"),
    ]
    assert info.epics == [
        CaseEpic(id="e-1", title="Epic One", status="open", assignee="alice"),
        CaseEpic(id="e-2", title="Epic Two", status="closed", assignee=None),
    ]
    assert info.beads == [
        CaseBead(
            id="e-1.1",
            title="Track One",
            status="in_progress",
            issue_type="task",
            assignee="bob",
        ),
        CaseBead(
            id="e-2.1",
            title="Track Two",
            status="closed",
            issue_type="feature",
            assignee="alice",
        ),
    ]
    assert info.assignees == ["alice", "bob"]
    assert milestones == [
        CaseMilestone(id="m-1", title="alpha release"),
        CaseMilestone(id="m-2", title="Beta Release"),
    ]
    assert cases_for_milestone(trace_map, "m-1") == {"TC-UI-001"}
    assert cases_for_milestone(trace_map, "m-2") == {"TC-UI-001"}
    assert cases_for_milestone(trace_map, "m-99") == set()


# REQ-QA-020: Missing snapshot entries fall back to trace fields or id
def test_req_qa_020_missing_snapshot_entries_fall_back() -> None:
    case_export = make_export(case("TC-UI-002", reqs=[{"id": "REQ-UI-020", "hash8": "1111"}]))
    trace_data = make_trace(
        req(
            "REQ-UI-020",
            changes=[{"change": "c-1", "epic": "e-missing", "op": "added"}],
            beads=[{"id": "b-missing", "title": "Trace Title", "status": "in_progress"}],
        )
    )
    snap = make_snapshot(
        bead("m-notitle", title="", issue_type="milestone"),
        child("b-linked", "m-notitle", title="Linked"),
    )
    # Add a second case pointing to a milestone with an empty title
    case_export = make_export(
        case("TC-UI-002", reqs=[{"id": "REQ-UI-020", "hash8": "1111"}]),
        case("TC-UI-003", reqs=[{"id": "REQ-UI-021", "hash8": "1111"}]),
    )
    trace_data = make_trace(
        req(
            "REQ-UI-020",
            changes=[{"change": "c-1", "epic": "e-missing", "op": "added"}],
            beads=[{"id": "b-missing", "title": "Trace Title", "status": "in_progress"}],
        ),
        req(
            "REQ-UI-021",
            changes=[],
            beads=[{"id": "b-linked", "title": "Fallback", "status": "open"}],
        ),
    )

    trace_map, milestones, unavailable = build_traceability(case_export, trace_data, snap)

    assert unavailable is False
    assert trace_map["TC-UI-002"].epics == [CaseEpic(id="e-missing")]
    assert trace_map["TC-UI-002"].beads == [
        CaseBead(
            id="b-missing",
            title="Trace Title",
            status="in_progress",
            issue_type=None,
            assignee=None,
        )
    ]
    assert trace_map["TC-UI-002"].milestones == []
    assert trace_map["TC-UI-002"].assignees == []
    assert trace_map["TC-UI-003"].milestones == [CaseMilestone(id="m-notitle", title="m-notitle")]
    assert milestones == [CaseMilestone(id="m-notitle", title="m-notitle")]


# REQ-QA-020: Unlinked case has empty lists
def test_req_qa_020_unlinked_case_has_empty_lists() -> None:
    case_export = make_export(
        case("TC-QA-099", reqs=[]),
        case("TC-QA-100", reqs=[{"id": "REQ-UNKNOWN-001", "hash8": "0000"}]),
    )
    trace_map, milestones, unavailable = build_traceability(
        case_export, make_trace(), make_snapshot()
    )

    assert unavailable is False
    assert milestones == []
    for ident in ("TC-QA-099", "TC-QA-100"):
        info = trace_map[ident]
        assert info.milestones == []
        assert info.epics == []
        assert info.beads == []
        assert info.assignees == []


# REQ-QA-020: Missing trace or snapshot marks trace_unavailable
def test_req_qa_020_missing_trace_or_snapshot_marks_unavailable() -> None:
    case_export = make_export(case("TC-UI-001"))

    assert build_traceability(case_export, None, make_snapshot()) == ({}, [], True)
    assert build_traceability(case_export, make_trace(), None) == ({}, [], True)
    assert build_traceability(case_export, None, None) == ({}, [], True)


# REQ-QA-001, REQ-QA-020: by_milestone counts sort named milestones and append No milestone last
def test_req_qa_020_by_milestone_counts_and_unavailable() -> None:
    case_export = make_export(
        case("TC-UI-001", effective_result="passed", reqs=[{"id": "REQ-1", "hash8": "1"}]),
        case("TC-UI-002", effective_result="failed", reqs=[{"id": "REQ-2", "hash8": "1"}]),
        case("TC-UI-003", effective_result="not run", reqs=[]),
    )
    trace_data = make_trace(
        req("REQ-1", changes=[{"change": "c-1", "epic": "e-1", "op": "added"}]),
        req("REQ-2", changes=[{"change": "c-2", "epic": "e-2", "op": "added"}]),
    )
    snap = make_snapshot(
        bead("m-b", title="Release B", issue_type="milestone"),
        bead("m-a", title="release a", issue_type="milestone"),
        child("e-1", "m-b", issue_type="epic"),
        child("e-2", "m-a", issue_type="epic"),
    )

    trace_map, _, unavailable = build_traceability(case_export, trace_data, snap)
    listed = build_list(case_export, trace_map, unavailable)

    assert listed.trace_unavailable is False
    assert [
        (row.id, row.name, row.passed, row.failed, row.not_run, row.total)
        for row in listed.counts.by_milestone
    ] == [
        ("m-a", "release a", 0, 1, 0, 1),
        ("m-b", "Release B", 1, 0, 0, 1),
        (None, "No milestone", 0, 0, 1, 1),
    ]

    degraded = build_list(case_export, {}, trace_unavailable=True)
    assert degraded.trace_unavailable is True
    assert degraded.counts.by_milestone == []
    assert all(row.milestones == [] for row in degraded.cases)
