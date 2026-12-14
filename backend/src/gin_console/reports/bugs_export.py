"""Build and serialize a bugs export as Excel (.xlsx) or CSV (.csv).
Pure: no HTTP, no files; the workbook is built in memory."""

import csv
import io
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any

from openpyxl import Workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.styles import Font

from gin_console.beads.definitions import person_key
from gin_console.reports.bugs import NOT_BUG_LABEL, build_bugs, is_bug, source_epic
from gin_console.reports.models import BugPeriod, BugsReport, ReportBead
from gin_console.reports.scope import Scope, Tree, day_of, list_milestones

BUG_HEADERS = [
    "ID",
    "Title",
    "Status",
    "Priority",
    "Assignee",
    "Labels",
    "Source Epic ID",
    "Source Epic",
    "Discovered From",
    "Created",
    "Closed",
    "Age / Days to close",
    "In scope",
]
EPIC_HEADERS = ["Epic ID", "Epic", "Opened", "Closed", "Open now"]
WEEK_HEADERS = ["Week of", "Opened", "Closed"]


@dataclass(frozen=True)
class BugExportRow:
    id: str
    title: str
    status: str
    priority: int | None
    assignee: str
    labels: str
    epic_id: str
    epic_title: str
    discovered_from: str
    created: date
    closed: date | None
    days: int | None
    in_scope: str


@dataclass(frozen=True)
class BugsExportDocument:
    report: BugsReport
    scope_label: str
    rows: list[BugExportRow]


def _safe_cell(value: str) -> str:
    """Prefix a text cell that a spreadsheet would read as a formula."""
    return "'" + value if value[:1] in ("=", "+", "-", "@") else value


def _xlsx_text(value: str) -> str:
    """Drop the control characters openpyxl rejects, then guard against formulas."""
    return _safe_cell(ILLEGAL_CHARACTERS_RE.sub("", value))


def _iso(value: date | None) -> str:
    return value.isoformat() if value else ""


def _priority_text(value: int | None) -> str:
    return "" if value is None else f"P{value}"


def _in_scope(period: BugPeriod | None, created: date, closed: date | None) -> str:
    if period is None:
        return ""
    opened_in = period.start <= created <= period.end
    closed_in = closed is not None and period.start <= closed <= period.end
    if opened_in and closed_in:
        return "Opened & closed"
    if opened_in:
        return "Opened"
    if closed_in:
        return "Closed"
    return "Outside"


def _scope_label(beads: list[ReportBead], report: BugsReport) -> str:
    if report.milestone is not None:
        milestones, _ = list_milestones(beads, report.today)
        match = next((m for m in milestones if m.id == report.milestone), None)
        if match is not None and match.title != match.id:
            return f"{match.title} ({match.id})"
        return report.milestone
    if report.days is not None:
        return f"Last {report.days} days"
    return "All bugs"


def _row_sort_key(row: BugExportRow) -> tuple[int, int, int, str]:
    if row.status != "closed":
        return (
            0,
            -(row.days if row.days is not None else -1),
            row.priority if row.priority is not None else 1 << 30,
            row.id,
        )
    closed_ord = row.closed.toordinal() if row.closed is not None else row.created.toordinal()
    return (1, -closed_ord, -row.created.toordinal(), row.id)


def build_bugs_export(
    beads: list[ReportBead], *, now: datetime, project: str, scope: Scope | None
) -> BugsExportDocument:
    report = build_bugs(beads, now=now, project=project, scope=scope)
    today = report.today
    period = report.period
    bugs = [b for b in beads if is_bug(b)]
    tree = Tree(beads)
    rows: list[BugExportRow] = []
    for bug in bugs:
        created = day_of(bug.created_at)
        closed = (
            day_of(bug.closed_at) if bug.status == "closed" and bug.closed_at is not None else None
        )
        if bug.status != "closed":
            days: int | None = (today - created).days
        elif closed is not None:
            days = max(0, (closed - created).days)
        else:
            days = None
        epic = source_epic(tree, bug)
        rows.append(
            BugExportRow(
                id=bug.id,
                title=bug.title,
                status=bug.status,
                priority=bug.priority,
                assignee=person_key(bug.assignee) or "",
                labels=", ".join(bug.labels),
                epic_id=epic.id if epic else "",
                epic_title=epic.title if epic else "",
                discovered_from=", ".join(bug.found_in),
                created=created,
                closed=closed,
                days=days,
                in_scope=_in_scope(period, created, closed),
            )
        )
    rows.sort(key=_row_sort_key)
    return BugsExportDocument(
        report=report,
        scope_label=_scope_label(beads, report),
        rows=rows,
    )


def to_bugs_csv(doc: BugsExportDocument) -> str:
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(BUG_HEADERS)
    for row in doc.rows:
        cells = [
            row.id,
            row.title,
            row.status,
            _priority_text(row.priority),
            row.assignee,
            row.labels,
            row.epic_id,
            row.epic_title,
            row.discovered_from,
            _iso(row.created),
            _iso(row.closed),
            "" if row.days is None else str(row.days),
            row.in_scope,
        ]
        writer.writerow([_safe_cell(c) for c in cells])
    return out.getvalue()


def _style_table(sheet: Any, headers: list[str]) -> None:
    for cell in sheet[1]:
        cell.font = Font(bold=True)
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = f"A1:{sheet.cell(1, len(headers)).column_letter}{sheet.max_row}"


def to_bugs_xlsx(doc: BugsExportDocument) -> bytes:
    book = Workbook()
    sheet: Any = book.active
    sheet.title = "Bugs"
    sheet.append(BUG_HEADERS)
    for row in doc.rows:
        sheet.append(
            [
                _xlsx_text(row.id),
                _xlsx_text(row.title),
                _xlsx_text(row.status),
                _priority_text(row.priority),
                _xlsx_text(row.assignee),
                _xlsx_text(row.labels),
                _xlsx_text(row.epic_id),
                _xlsx_text(row.epic_title),
                _xlsx_text(row.discovered_from),
                row.created,
                row.closed,
                row.days,
                row.in_scope,
            ]
        )
        number = sheet.max_row
        sheet.cell(number, 10).number_format = "YYYY-MM-DD"
        sheet.cell(number, 11).number_format = "YYYY-MM-DD"
    _style_table(sheet, BUG_HEADERS)

    report = doc.report
    figures = report.figures
    summary: Any = book.create_sheet("Summary")
    summary.append(["Project", _xlsx_text(report.project)])
    summary.append(["Scope", _xlsx_text(doc.scope_label)])
    summary.append(["Period start", report.period.start if report.period else ""])
    if report.period:
        summary.cell(summary.max_row, 2).number_format = "YYYY-MM-DD"
    summary.append(["Period end", report.period.end if report.period else ""])
    if report.period:
        summary.cell(summary.max_row, 2).number_format = "YYYY-MM-DD"
    summary.append(["Generated at", report.generated_at.isoformat()])
    summary.append(["Total bugs", figures.total])
    summary.append(["Opened in scope", figures.opened])
    summary.append(["Closed in scope", figures.closed])
    summary.append(["Open now", figures.open_now])
    summary.append(["Oldest open (days)", figures.oldest_open_days])
    summary.append(["Median days to close", figures.median_close_days])
    summary.append(["Note", f'Beads with label "{NOT_BUG_LABEL}" are excluded'])

    by_epic: Any = book.create_sheet("By Epic")
    by_epic.append(EPIC_HEADERS)
    for epic in report.epics:
        by_epic.append(
            [
                _xlsx_text(epic.id) if epic.id is not None else "",
                _xlsx_text(epic.title or epic.id) if epic.id is not None else "Source unknown",
                epic.opened,
                epic.closed,
                epic.open_now,
            ]
        )
    _style_table(by_epic, EPIC_HEADERS)

    by_week: Any = book.create_sheet("By Week")
    by_week.append(WEEK_HEADERS)
    for week in report.weeks:
        by_week.append([week.start, week.opened, week.closed])
        by_week.cell(by_week.max_row, 1).number_format = "YYYY-MM-DD"
    _style_table(by_week, WEEK_HEADERS)

    out = io.BytesIO()
    book.save(out)
    return out.getvalue()
