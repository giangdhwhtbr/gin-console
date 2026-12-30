"""Pure QA traceability join across cases, `gin specs trace`, and Beads snapshots (REQ-QA-020).

Zero I/O: maps each exported test case to its linked milestones, epics, beads, and assignees."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from gin_console.beads.definitions import person_key
from gin_console.beads.milestones import milestone_of
from gin_console.beads.snapshot import Snapshot
from gin_console.qa.models import CaseBead, CaseEpic, CaseExport, CaseMilestone
from gin_console.requirements.models import BeadRef, Trace, TraceRequirement

_CHANGING_OPS = ("added", "modified")


@dataclass(frozen=True)
class CaseTraceability:
    milestones: list[CaseMilestone]
    epics: list[CaseEpic]
    beads: list[CaseBead]
    assignees: list[str]


def _text(raw: Mapping[str, Any], key: str) -> str | None:
    value = raw.get(key)
    return value if isinstance(value, str) else None


def _epic_entry(ident: str, snapshot: Snapshot) -> CaseEpic:
    raw = snapshot.rows.get(ident)
    if raw is None:
        return CaseEpic(id=ident)
    return CaseEpic(
        id=ident,
        title=_text(raw, "title"),
        status=_text(raw, "status"),
        assignee=person_key(_text(raw, "assignee")),
    )


def _bead_entry(ref: BeadRef, snapshot: Snapshot) -> CaseBead:
    raw = snapshot.rows.get(ref.id)
    if raw is None:
        return CaseBead(
            id=ref.id,
            title=ref.title or None,
            status=ref.status or None,
        )
    return CaseBead(
        id=ref.id,
        title=_text(raw, "title") or ref.title or None,
        status=_text(raw, "status") or ref.status or None,
        issue_type=_text(raw, "issue_type"),
        assignee=person_key(_text(raw, "assignee")),
    )


def _milestone_entry(ident: str, snapshot: Snapshot) -> CaseMilestone:
    raw = snapshot.rows.get(ident)
    title = (_text(raw, "title") if raw is not None else None) or ident
    return CaseMilestone(id=ident, title=title)


def build_traceability(
    export: CaseExport,
    trace: Trace | None,
    snapshot: Snapshot | None,
) -> tuple[dict[str, CaseTraceability], list[CaseMilestone], bool]:
    """Return `(per_case_map, all_unique_milestones, trace_unavailable)` for `export`."""
    if trace is None or snapshot is None:
        return {}, [], True

    reqs_by_id: dict[str, TraceRequirement] = {req.id: req for req in trace.requirements}
    per_case: dict[str, CaseTraceability] = {}
    all_milestones: dict[str, CaseMilestone] = {}

    for case in export.cases:
        epic_ids: set[str] = set()
        trace_beads: dict[str, BeadRef] = {}
        for case_req in case.reqs:
            tr = reqs_by_id.get(case_req.id)
            if tr is None:
                continue
            for change in tr.changes:
                if change.op in _CHANGING_OPS and change.epic:
                    epic_ids.add(change.epic)
            for bead_ref in tr.beads or []:
                trace_beads.setdefault(bead_ref.id, bead_ref)

        epics = [_epic_entry(eid, snapshot) for eid in sorted(epic_ids)]
        beads = [_bead_entry(trace_beads[bid], snapshot) for bid in sorted(trace_beads)]

        milestone_ids = {
            mid
            for ident in (*epic_ids, *trace_beads)
            if (mid := milestone_of(snapshot, ident)) is not None
        }
        milestones = sorted(
            (_milestone_entry(mid, snapshot) for mid in milestone_ids),
            key=lambda m: (m.title.lower(), m.id),
        )
        for m in milestones:
            all_milestones[m.id] = m

        assignees = sorted(
            {
                assignee
                for assignee in (*(b.assignee for b in beads), *(e.assignee for e in epics))
                if assignee
            }
        )
        per_case[case.id] = CaseTraceability(
            milestones=milestones,
            epics=epics,
            beads=beads,
            assignees=assignees,
        )

    sorted_milestones = sorted(all_milestones.values(), key=lambda m: (m.title.lower(), m.id))
    return per_case, sorted_milestones, False


def cases_for_milestone(
    trace_map: Mapping[str, CaseTraceability], milestone_id: str
) -> set[str]:
    """Return case IDs linked to `milestone_id`."""
    return {
        case_id
        for case_id, info in trace_map.items()
        if any(m.id == milestone_id for m in info.milestones)
    }
