"""Unit tests for bugs_export: building rows, CSV, and multi-sheet Excel output."""

import csv
import io
from datetime import UTC, datetime
from typing import Any

from fake_export import dep
from openpyxl import load_workbook
from report_beads import closed, row, snap

from gin_console.reports.bugs_export import (
    BUG_HEADERS,
    EPIC_HEADERS,
    WEEK_HEADERS,
    BugsExportDocument,
    build_bugs_export,
    to_bugs_csv,
    to_bugs_xlsx,
)
from gin_console.reports.scope import MilestoneScope, PeriodScope, Scope
from gin_console.reports.source import read_beads

NOW = datetime(2026, 11, 25, 12, 0, tzinfo=UTC)


def _at(day: str) -> str:
    return f"{day}T12:00:00Z"


def _milestone(ident: str, title: str, start: str, end: str) -> dict[str, Any]:
    return row(ident, issue_type="milestone", title=title, metadata={"start": start, "end": end})


def _sample_rows() -> list[dict[str, Any]]:
    return [
        _milestone("m2", "Release 2", "2026-11-16", "2026-12-04"),
        row("e-1", issue_type="epic", title="Checkout", parent="m2"),
        row("t-1", issue_type="task", title="Pay step", parent="e-1"),
        row(
            "b-open-old",
            issue_type="bug",
            title="=Crash on save",
            status="open",
            priority=0,
            assignee="Ann@Example.com",
            labels=["p0", "ui"],
            created_at=_at("2026-10-13"),
            dependencies=[dep("b-open-old", "t-1", "discovered-from")],
        ),
        row(
            "b-open-in",
            issue_type="bug",
            title="Wrong total",
            status="in_progress",
            priority=2,
            created_at=_at("2026-11-20"),
        ),
        closed(
            "b-closed-in",
            _at("2026-11-22"),
            issue_type="bug",
            title="Fixed bug",
            priority=1,
            assignee="bob",
            created_at=_at("2026-11-18"),
            parent="e-1",
        ),
        closed(
            "b-closed-cross",
            _at("2026-11-21"),
            issue_type="bug",
            title="Old bug closed in scope",
            created_at=_at("2026-10-01"),
        ),
        row(
            "b-excluded",
            issue_type="bug",
            title="Not actually a bug",
            status="open",
            labels=["not:bug", "triage"],
            created_at=_at("2026-11-21"),
            parent="e-1",
        ),
    ]


def _doc(
    rows: list[dict[str, Any]] | None = None, scope: Scope | None = None
) -> BugsExportDocument:
    beads = read_beads(snap(_sample_rows() if rows is None else rows), "alpha", {})
    return build_bugs_export(beads, now=NOW, project="alpha", scope=scope)


def test_build_bugs_export_excludes_not_bug_and_computes_scope_and_order() -> None:
    doc = _doc(scope=MilestoneScope("m2"))
    assert doc.scope_label == "Release 2 (m2)"
    assert [r.id for r in doc.rows] == [
        "b-open-old",
        "b-open-in",
        "b-closed-in",
        "b-closed-cross",
    ]
    by_id = {r.id: r for r in doc.rows}
    assert by_id["b-open-old"].in_scope == "Outside"
    assert by_id["b-open-old"].epic_id == "e-1"
    assert by_id["b-open-old"].epic_title == "Checkout"
    assert by_id["b-open-old"].discovered_from == "t-1"
    assert by_id["b-open-old"].assignee == "ann"
    assert by_id["b-open-old"].days == 43
    assert by_id["b-open-in"].in_scope == "Opened"
    assert by_id["b-open-in"].epic_id == ""
    assert by_id["b-closed-in"].in_scope == "Opened & closed"
    assert by_id["b-closed-in"].days == 4
    assert by_id["b-closed-cross"].in_scope == "Closed"
    assert by_id["b-closed-cross"].days == 51


def test_to_bugs_csv_contains_all_columns_and_guards_formulas() -> None:
    doc = _doc(scope=PeriodScope(7))
    assert doc.scope_label == "Last 7 days"
    parsed = list(csv.reader(io.StringIO(to_bugs_csv(doc))))
    assert parsed[0] == BUG_HEADERS
    assert len(parsed) == 5  # header + 4 bugs (not:bug excluded)
    first = dict(zip(BUG_HEADERS, parsed[1], strict=True))
    assert first["ID"] == "b-open-old"
    assert first["Title"] == "'=Crash on save"
    assert first["Priority"] == "P0"
    assert first["Assignee"] == "ann"
    assert first["Labels"] == "p0, ui"
    assert first["Source Epic ID"] == "e-1"
    assert first["Source Epic"] == "Checkout"
    assert first["Discovered From"] == "t-1"
    assert first["Created"] == "2026-10-13"
    assert first["Closed"] == ""
    assert first["Age / Days to close"] == "43"
    assert first["In scope"] == "Outside"


def test_to_bugs_xlsx_has_all_sheets_and_values() -> None:
    doc = _doc(scope=MilestoneScope("m2"))
    book = load_workbook(io.BytesIO(to_bugs_xlsx(doc)))
    assert book.sheetnames == ["Bugs", "Summary", "By Epic", "By Week"]

    bugs_sheet = book["Bugs"]
    assert [c.value for c in bugs_sheet[1]] == BUG_HEADERS
    assert bugs_sheet.freeze_panes == "A2"
    assert bugs_sheet.auto_filter.ref == "A1:M5"
    assert bugs_sheet["B2"].value == "'=Crash on save"
    assert bugs_sheet["J2"].number_format == "YYYY-MM-DD"
    assert bugs_sheet["L2"].value == 43

    summary = dict(
        (summary_row[0].value, summary_row[1].value) for summary_row in book["Summary"].iter_rows()
    )
    assert summary["Project"] == "alpha"
    assert summary["Scope"] == "Release 2 (m2)"
    assert summary["Total bugs"] == 4
    assert summary["Opened in scope"] == 2
    assert summary["Closed in scope"] == 2
    assert summary["Open now"] == 2
    assert "not:bug" in str(summary["Note"])

    by_epic = book["By Epic"]
    assert [c.value for c in by_epic[1]] == EPIC_HEADERS
    epic_rows = [[c.value for c in r] for r in by_epic.iter_rows(min_row=2)]
    assert epic_rows == [
        ["e-1", "Checkout", 1, 1, 1],
        [None, "Source unknown", 1, 1, 1],
    ]

    by_week = book["By Week"]
    assert [c.value for c in by_week[1]] == WEEK_HEADERS
    assert by_week.max_row == 3  # header + 2 weeks (Nov 16 and Nov 23)


def test_to_bugs_export_when_no_period_leaves_in_scope_blank() -> None:
    rows = [row("b-1", issue_type="bug", title="Lone bug", created_at=_at("2026-11-20"))]
    doc = _doc(rows=rows, scope=None)
    assert doc.scope_label == "All bugs"
    assert doc.rows[0].in_scope == ""
