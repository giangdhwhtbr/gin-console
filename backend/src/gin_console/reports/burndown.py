"""Overall project burndown report across all dated milestones (REQ-REPORTS-046, REQ-REPORTS-047).

Dates are local (`astimezone()`); working days are Monday to Friday. Historical epic milestone
membership and story points come from `history.py` (REQ-REPORTS-021), and track-level burned
progress reuses `done_share` from `status.py` (REQ-REPORTS-022)."""

import math
from datetime import date, datetime, timedelta

from gin_console.beads.prep import is_prep
from gin_console.reports.history import milestone_on, points_on
from gin_console.reports.models import (
    BurndownDay,
    BurndownMilestone,
    BurndownReport,
    BurndownSummary,
    ReportBead,
)
from gin_console.reports.scope import (
    BeadKey,
    Tree,
    bead_key,
    day_of,
    list_milestones,
    workdays,
)
from gin_console.reports.status import done_share, first_day


def add_workdays(start: date, count: int) -> date:
    """Return `start` advanced by `count` working days (Mon–Fri), or `start` if `count <= 0`."""
    if count <= 0:
        return start
    current = start
    remaining = count
    while remaining > 0:
        current += timedelta(days=1)
        if current.weekday() < 5:
            remaining -= 1
    return current


def _day_totals(
    epics: list[ReportBead],
    tracks_by_epic: dict[BeadKey, list[ReportBead]],
    milestone_ids: set[str],
    day: date,
) -> tuple[float, float, float]:
    """Return rounded (scope_points, burned_points, remaining_points) on `day`."""
    raw_scope = 0.0
    raw_burned = 0.0
    for epic in epics:
        if milestone_on(epic, day) not in milestone_ids:
            continue
        pts = points_on(epic, day) or 0
        raw_scope += pts
        raw_burned += pts * done_share(epic, tracks_by_epic[bead_key(epic)], day)
    scope = round(raw_scope, 1)
    burned = round(raw_burned, 1)
    remaining = round(scope - burned, 1) + 0.0
    return scope, burned, remaining


def _empty_summary() -> BurndownSummary:
    return BurndownSummary(
        scope_points=0.0,
        scope_at_start=0.0,
        burned_points=0.0,
        remaining_points=0.0,
        working_days=0,
        elapsed_days=0,
        days_left=0,
        burn_rate=None,
        needed_rate=None,
        forecast_finish=None,
        overflow_days=0,
    )


def build_burndown(beads: list[ReportBead], *, now: datetime, project: str) -> BurndownReport:
    """Build the project-wide burndown report from snapshot beads (REQ-REPORTS-046..047)."""
    today = day_of(now)
    listed, undated = list_milestones(beads, today)
    epics = [b for b in beads if b.issue_type == "epic"]

    if not listed:
        unassigned_points = round(sum(float(points_on(e, today) or 0) for e in epics), 1)
        return BurndownReport(
            generated_at=now,
            project=project,
            today=today,
            project_start=None,
            project_end=None,
            summary=_empty_summary(),
            series=[],
            milestones=[],
            undated_milestones=undated,
            unestimated_epics=0,
            unassigned_points=unassigned_points,
        )

    raw_by_id = {b.id: b for b in beads if b.issue_type == "milestone"}
    listed_ids = {m.id for m in listed}
    project_start = min(first_day(raw_by_id[m.id]) for m in listed)
    project_end = max(m.end for m in listed)
    all_closed = all(m.status == "closed" for m in listed)
    last_day = max((m.closed_on or m.end) for m in listed) if all_closed else today

    tree = Tree(beads)
    tracks_by_epic: dict[BeadKey, list[ReportBead]] = {
        bead_key(e): [c for c in tree.children.get(bead_key(e), []) if not is_prep(c.labels)]
        for e in epics
    }

    series: list[BurndownDay] = []
    for day in workdays(project_start, last_day):
        scope_pts, burned_pts, remaining_pts = _day_totals(epics, tracks_by_epic, listed_ids, day)
        series.append(
            BurndownDay(
                day=day,
                scope_points=scope_pts,
                burned_points=burned_pts,
                remaining_points=remaining_pts,
            )
        )

    if series:
        scope_points = series[-1].scope_points
        burned_points = series[-1].burned_points
        remaining_points = series[-1].remaining_points
        scope_at_start = series[0].scope_points
    else:
        scope_points, burned_points, remaining_points = _day_totals(
            epics, tracks_by_epic, listed_ids, today
        )
        scope_at_start = scope_points

    elapsed_days = len(series)
    working_days = len(workdays(project_start, project_end))
    days_left = (
        0
        if all_closed or today >= project_end
        else len(workdays(today + timedelta(days=1), project_end))
    )
    burn_rate = round(burned_points / elapsed_days, 2) if elapsed_days > 0 else None
    needed_rate = (
        round(remaining_points / days_left, 2)
        if days_left > 0 and remaining_points > 0 and not all_closed
        else None
    )

    if remaining_points == 0 and scope_points > 0:
        forecast_finish: date | None = last_day
    elif burn_rate is not None and burn_rate > 0:
        forecast_finish = add_workdays(today, math.ceil(remaining_points / burn_rate))
    else:
        forecast_finish = None

    overflow_days = (
        len(workdays(project_end + timedelta(days=1), forecast_finish))
        if forecast_finish is not None and forecast_finish > project_end
        else 0
    )

    summary = BurndownSummary(
        scope_points=scope_points,
        scope_at_start=scope_at_start,
        burned_points=burned_points,
        remaining_points=remaining_points,
        working_days=working_days,
        elapsed_days=elapsed_days,
        days_left=days_left,
        burn_rate=burn_rate,
        needed_rate=needed_rate,
        forecast_finish=forecast_finish,
        overflow_days=overflow_days,
    )

    eval_day = last_day if series else today
    tomorrow = today + timedelta(days=1)
    milestones: list[BurndownMilestone] = []
    for m in listed:
        m_scope, m_burned, m_remaining = _day_totals(epics, tracks_by_epic, {m.id}, eval_day)
        m_unestimated = sum(
            1
            for e in epics
            if e.status != "closed"
            and milestone_on(e, today) == m.id
            and points_on(e, today) is None
        )

        if (
            m.end > today
            and not all_closed
            and burn_rate is not None
            and burn_rate > 0
            and remaining_points > 0
        ):
            window_start = max(tomorrow, m.start)
            projected_burn: float | None = round(
                min(remaining_points, burn_rate * len(workdays(window_start, m.end))), 1
            )
        else:
            projected_burn = None

        if (m.end <= today or all_closed) and series:
            by_end = [entry for entry in series if entry.day <= m.end]
            projected_remaining_at_end: float | None = (
                by_end[-1].remaining_points if by_end else None
            )
        elif m.end > today and not all_closed and burn_rate is not None and burn_rate > 0:
            projected_remaining_at_end = round(
                max(0.0, remaining_points - burn_rate * len(workdays(tomorrow, m.end))), 1
            )
        else:
            projected_remaining_at_end = None

        milestones.append(
            BurndownMilestone(
                id=m.id,
                title=m.title,
                status=m.status,
                start=m.start,
                end=m.end,
                closed_on=m.closed_on,
                scope_points=m_scope,
                burned_points=m_burned,
                remaining_points=m_remaining,
                unestimated_epics=m_unestimated,
                projected_burn=projected_burn,
                projected_remaining_at_end=projected_remaining_at_end,
            )
        )

    unestimated_epics = sum(m.unestimated_epics for m in milestones)
    unassigned_points = round(
        sum(
            float(points_on(e, today) or 0)
            for e in epics
            if milestone_on(e, today) not in listed_ids
        ),
        1,
    )

    return BurndownReport(
        generated_at=now,
        project=project,
        today=today,
        project_start=project_start,
        project_end=project_end,
        summary=summary,
        series=series,
        milestones=milestones,
        undated_milestones=undated,
        unestimated_epics=unestimated_epics,
        unassigned_points=unassigned_points,
    )
