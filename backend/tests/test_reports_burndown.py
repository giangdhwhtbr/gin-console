"""Unit tests for the overall project burndown engine (REQ-REPORTS-046, REQ-REPORTS-047)."""

from datetime import UTC, date, datetime
from typing import Any

from gin_console.reports.burndown import add_workdays, build_burndown
from gin_console.reports.history import parse_moves, parse_points
from gin_console.reports.models import BurndownReport, ReportBead


def at(day: str) -> datetime:
    return datetime.fromisoformat(f"{day}T12:00:00+00:00")


def mk(ident: str, issue_type: str = "task", **fields: Any) -> ReportBead:
    """Create a test ReportBead with YYYY-MM-DD shorthand dates."""
    for key in ("created_at", "updated_at", "started_at", "closed_at", "blocked_since"):
        if isinstance(fields.get(key), str):
            fields[key] = at(fields[key])
    if "moves" in fields:
        fields["moves"] = parse_moves(fields["moves"])
    if "points_history" in fields:
        fields["points_history"] = parse_points(fields["points_history"])
    if fields.get("status") == "closed":
        fields.setdefault("closed_at", at("2026-11-10"))
    fields.setdefault("created_at", at("2026-11-01"))
    fields.setdefault("updated_at", at("2026-11-01"))
    return ReportBead(
        project="alpha",
        id=ident,
        issue_type=issue_type,
        **{"title": f"Title of {ident}", "status": "open", **fields},
    )


def ms(
    ident: str,
    start: str | None,
    end: str | None,
    kickoff: str | None = None,
    **fields: Any,
) -> ReportBead:
    return mk(ident, "milestone", start=start, end=end, kickoff=kickoff, **fields)


def run(beads: list[ReportBead], today: str) -> BurndownReport:
    return build_burndown(
        beads,
        now=datetime.fromisoformat(f"{today}T12:00:00+00:00").astimezone(UTC),
        project="alpha",
    )


# REQ-REPORTS-046
def test_req_reports_046_add_workdays_skips_weekends() -> None:
    assert add_workdays(date(2026, 11, 13), 0) == date(2026, 11, 13)
    assert add_workdays(date(2026, 11, 13), -3) == date(2026, 11, 13)
    assert add_workdays(date(2026, 11, 13), 1) == date(2026, 11, 16)
    assert add_workdays(date(2026, 11, 13), 17) == date(2026, 12, 8)


# REQ-REPORTS-046
def test_req_reports_046_track_level_partial_burn_and_scope_addition() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-13")
    m2 = ms("m2", "2026-11-16", "2026-11-27")
    e1 = mk("e-1", "epic", parent="m1", points=8)
    tracks = [
        mk("e-1.1", parent="e-1", created_at="2026-11-02", status="closed", closed_at="2026-11-10"),
        mk("e-1.2", parent="e-1", created_at="2026-11-02", status="closed", closed_at="2026-11-10"),
        mk("e-1.3", parent="e-1", created_at="2026-11-02"),
        mk("e-1.4", parent="e-1", created_at="2026-11-02"),
        mk("p-1", parent="e-1", created_at="2026-11-02", labels=["prep"], status="closed"),
    ]
    e2 = mk(
        "e-2",
        "epic",
        parent="m2",
        points=13,
        moves=[{"from": None, "to": "m2", "at": "2026-11-11T09:00:00Z"}],
    )
    report = run([m1, m2, e1, *tracks, e2], "2026-11-11")
    by_day = {d.day: d for d in report.series}

    d10 = by_day[date(2026, 11, 10)]
    assert (d10.scope_points, d10.burned_points, d10.remaining_points) == (8.0, 4.0, 4.0)

    d11 = by_day[date(2026, 11, 11)]
    assert (d11.scope_points, d11.burned_points, d11.remaining_points) == (21.0, 4.0, 17.0)
    assert (report.summary.scope_at_start, report.summary.scope_points) == (8.0, 21.0)


# REQ-REPORTS-046
def test_req_reports_046_burn_rate_forecast_and_overflow() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-13")
    m2 = ms("m2", "2026-11-16", "2026-11-27")
    e1 = mk("e-1", "epic", parent="m1", points=15, status="closed", closed_at="2026-11-10")
    e2 = mk("e-2", "epic", parent="m2", points=25)
    report = run([m1, m2, e1, e2], "2026-11-13")

    assert (report.project_start, report.project_end) == (date(2026, 11, 2), date(2026, 11, 27))
    s = report.summary
    assert (s.scope_points, s.burned_points, s.remaining_points) == (40.0, 15.0, 25.0)
    assert (s.working_days, s.elapsed_days, s.days_left) == (20, 10, 10)
    assert (s.burn_rate, s.needed_rate) == (1.5, 2.5)
    assert (s.forecast_finish, s.overflow_days) == (date(2026, 12, 8), 7)


# REQ-REPORTS-046
def test_req_reports_046_zero_burn_rate_omits_forecast() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-13")
    e1 = mk("e-1", "epic", parent="m1", points=20)
    report = run([m1, e1], "2026-11-06")

    s = report.summary
    assert (s.elapsed_days, s.scope_points, s.burned_points, s.remaining_points) == (
        5,
        20.0,
        0.0,
        20.0,
    )
    assert (s.burn_rate, s.forecast_finish, s.overflow_days) == (0.0, None, 0)
    assert s.needed_rate == 4.0


# REQ-REPORTS-046
def test_req_reports_046_all_milestones_closed_stops_at_latest_closed_on() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-13", status="closed", closed_at="2026-11-12")
    m2 = ms("m2", "2026-11-16", "2026-11-27", status="closed", closed_at="2026-11-17")
    e1 = mk("e-1", "epic", parent="m1", points=8, status="closed", closed_at="2026-11-12")
    e2 = mk("e-2", "epic", parent="m2", points=13, status="closed", closed_at="2026-11-17")
    report = run([m1, m2, e1, e2], "2026-11-25")

    assert report.series[-1].day == date(2026, 11, 17)
    assert (report.summary.days_left, report.summary.needed_rate) == (0, None)
    assert report.summary.forecast_finish == date(2026, 11, 17)
    assert report.summary.overflow_days == 0
    by_id = {m.id: m for m in report.milestones}
    assert by_id["m1"].projected_burn is None
    assert by_id["m1"].projected_remaining_at_end == 13.0
    assert by_id["m2"].projected_burn is None
    assert by_id["m2"].projected_remaining_at_end == 0.0


# REQ-REPORTS-046
def test_req_reports_046_before_project_start() -> None:
    m1 = ms("m1", "2026-12-07", "2026-12-18")
    e1 = mk("e-1", "epic", parent="m1", points=20, created_at="2026-11-20")
    report = run([m1, e1], "2026-11-25")

    assert report.series == []
    s = report.summary
    assert (s.scope_points, s.scope_at_start, s.burned_points, s.remaining_points) == (
        20.0,
        20.0,
        0.0,
        20.0,
    )
    assert (s.elapsed_days, s.burn_rate, s.forecast_finish, s.overflow_days) == (0, None, None, 0)
    assert report.milestones[0].scope_points == 20.0
    assert report.milestones[0].projected_burn is None
    assert report.milestones[0].projected_remaining_at_end is None


# REQ-REPORTS-046
def test_req_reports_046_unestimated_and_unassigned_counts() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-27")
    m_undated = ms("m-undated", None, None)
    beads = [
        m1,
        m_undated,
        mk("e-open-unest", "epic", parent="m1"),
        mk("e-closed-unest", "epic", parent="m1", status="closed", closed_at="2026-11-05"),
        mk("e-est", "epic", parent="m1", points=5),
        mk("e-unassigned", "epic", parent=None, points=8),
    ]
    report = run(beads, "2026-11-10")

    assert report.undated_milestones == 1
    assert report.unestimated_epics == 1
    assert report.unassigned_points == 8.0
    assert report.milestones[0].unestimated_epics == 1


# REQ-REPORTS-046
def test_req_reports_046_no_dated_milestones_returns_empty_summary() -> None:
    beads = [
        ms("m-undated", None, "2026-11-30"),
        mk("e-1", "epic", parent="m-undated", points=5),
        mk("e-2", "epic", parent=None, points=3),
    ]
    report = run(beads, "2026-11-10")

    assert (report.project_start, report.project_end) == (None, None)
    assert (report.series, report.milestones) == ([], [])
    assert (report.undated_milestones, report.unestimated_epics, report.unassigned_points) == (
        1,
        0,
        8.0,
    )
    s = report.summary
    assert (s.scope_points, s.scope_at_start, s.burned_points, s.remaining_points) == (
        0.0,
        0.0,
        0.0,
        0.0,
    )
    assert (s.working_days, s.elapsed_days, s.days_left, s.overflow_days) == (0, 0, 0, 0)
    assert (s.burn_rate, s.needed_rate, s.forecast_finish) == (None, None, None)


# REQ-REPORTS-046
def test_req_reports_046_kickoff_weekend_close_and_re_estimate() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-20", kickoff="2026-11-04")
    history = [
        {"from": None, "to": 5, "at": "2026-11-01T08:00:00Z"},
        {"from": 5, "to": 8, "at": "2026-11-09T08:00:00Z"},
    ]
    e1 = mk("e-1", "epic", parent="m1", points=8, points_history=history)
    # Closed on Saturday 2026-11-07 -> visible on Monday 2026-11-09
    t1 = mk("e-1.1", parent="e-1", created_at="2026-11-04", status="closed", closed_at="2026-11-07")
    t2 = mk("e-1.2", parent="e-1", created_at="2026-11-04")
    t3 = mk("e-1.3", parent="e-1", created_at="2026-11-04")
    report = run([m1, e1, t1, t2, t3], "2026-11-10")

    assert report.project_start == date(2026, 11, 4)
    by_day = {d.day: d for d in report.series}
    assert by_day[date(2026, 11, 6)].burned_points == 0.0
    assert by_day[date(2026, 11, 6)].scope_points == 5.0
    # 8 * (1/3) = 2.666... -> 2.7; remaining = 8.0 - 2.7 = 5.3
    d9 = by_day[date(2026, 11, 9)]
    assert (d9.scope_points, d9.burned_points, d9.remaining_points) == (8.0, 2.7, 5.3)


# REQ-REPORTS-047
def test_req_reports_047_past_active_and_upcoming_milestone_projections() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-06", status="closed", closed_at="2026-11-06")
    m2 = ms("m2", "2026-11-09", "2026-11-20")
    m3 = ms("m3", "2026-11-23", "2026-12-04")
    beads = [
        m3,
        m1,
        m2,  # intentionally unsorted to verify (start, id) ordering
        mk("e-1", "epic", parent="m1", points=6, status="closed", closed_at="2026-11-06"),
        mk("e-2", "epic", parent="m2", points=14, status="closed", closed_at="2026-11-12"),
        mk("e-3", "epic", parent="m2", points=10),
        mk("e-4", "epic", parent="m3", points=20),
    ]
    report = run(beads, "2026-11-13")

    assert [m.id for m in report.milestones] == ["m1", "m2", "m3"]
    assert (report.summary.remaining_points, report.summary.burn_rate) == (30.0, 2.0)

    r_m1, r_m2, r_m3 = report.milestones
    assert (r_m1.scope_points, r_m1.burned_points, r_m1.remaining_points) == (6.0, 6.0, 0.0)
    assert (r_m1.projected_burn, r_m1.projected_remaining_at_end) == (None, 44.0)

    assert (r_m2.scope_points, r_m2.burned_points, r_m2.remaining_points) == (24.0, 14.0, 10.0)
    assert (r_m2.projected_burn, r_m2.projected_remaining_at_end) == (10.0, 20.0)

    assert (r_m3.scope_points, r_m3.burned_points, r_m3.remaining_points) == (20.0, 0.0, 20.0)
    assert (r_m3.projected_burn, r_m3.projected_remaining_at_end) == (20.0, 0.0)


# REQ-REPORTS-047
def test_req_reports_047_zero_burn_rate_milestone_projections_null() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-13")
    m2 = ms("m2", "2026-11-16", "2026-11-27")
    beads = [
        m1,
        m2,
        mk("e-1", "epic", parent="m1", points=10),
        mk("e-2", "epic", parent="m2", points=15),
    ]
    report = run(beads, "2026-11-13")

    assert report.summary.burn_rate == 0.0
    by_id = {m.id: m for m in report.milestones}
    assert (by_id["m2"].projected_burn, by_id["m2"].projected_remaining_at_end) == (None, None)


# REQ-REPORTS-047
def test_req_reports_047_closed_milestone_without_closed_at_falls_back_to_end() -> None:
    m1 = ms("m1", "2026-11-02", "2026-11-06", status="closed", closed_at=None)
    e1 = mk("e-1", "epic", parent="m1", points=5, status="closed", closed_at="2026-11-05")
    report = run([m1, e1], "2026-11-20")

    assert report.series[-1].day == date(2026, 11, 6)
    assert report.milestones[0].closed_on is None
    assert report.milestones[0].projected_remaining_at_end == 0.0
    assert report.summary.forecast_finish == date(2026, 11, 6)
