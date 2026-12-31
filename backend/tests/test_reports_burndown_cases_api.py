"""API cases of the overall burndown report (REQ-REPORTS-045..047) with fake exports."""

import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fake_export import FakeExport, bead
from fastapi.testclient import TestClient
from test_reports_burndown_api import Clock, Runners, alpha, get, make, milestone

from gin_console.beads.source import BeadsError


def at(day: str) -> str:
    return f"{day}T12:00:00Z"


def epic(
    ident: str,
    parent: str | None = None,
    points: int | None = None,
    *,
    created: str = "2026-11-01",
    closed: str | None = None,
    meta: dict[str, Any] | None = None,
) -> dict[str, Any]:
    metadata: dict[str, Any] = {**(meta or {})}
    if points is not None:
        metadata["points"] = points
    fields: dict[str, Any] = {
        "issue_type": "epic",
        "created_at": at(created),
        "metadata": metadata,
    }
    if parent is not None:
        fields["parent"] = parent
    if closed is not None:
        fields["status"] = "closed"
        fields["closed_at"] = at(closed)
    return bead(ident, **fields)


def serve(tmp_path: Path, name: str, rows: list[dict[str, Any]], today: str) -> TestClient:
    sub = tmp_path / name
    sub.mkdir()
    now = datetime.fromisoformat(f"{today}T12:00:00+00:00").astimezone(UTC)
    return make(sub, {"alpha": FakeExport(rows)}, Clock(now))


# REQ-REPORTS-045
# TC: TC-REPORTS-106@64249c1b
def test_tc_reports_106_burndown_report_request_and_cache(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def boom(*args: Any, **kwargs: Any) -> None:
        raise AssertionError("a process was started")

    monkeypatch.setattr(subprocess, "run", boom)
    monkeypatch.setattr(subprocess, "Popen", boom)

    clock = Clock()
    runners = Runners()
    good = alpha()
    fail_reads = False

    def alpha_reader(cwd: Path) -> Any:
        if fail_reads:
            raise BeadsError("corrupt snapshot")
        return good(cwd)

    beta = FakeExport([epic("e-1")])
    api = make(tmp_path, {"alpha": alpha_reader, "beta": beta}, clock, runners)

    # Step 1: Multi-milestone project
    r1 = get(api)
    assert r1.status_code == 200
    body1 = r1.json()
    assert (body1["project_start"], body1["project_end"]) == ("2026-11-02", "2026-12-04")
    assert body1["summary"]["scope_points"] == 100.0
    assert [m["id"] for m in body1["milestones"]] == ["m1", "m2", "m3"]
    assert body1["undated_milestones"] == 1
    assert len(body1["series"]) == 10

    # Step 2: 20s later, cached and no subprocess started
    clock.now += timedelta(seconds=20)
    r2 = get(api)
    assert r2.status_code == 200
    assert r2.json()["generated_at"] == body1["generated_at"]
    assert runners.calls() == 0

    # Step 3: POST /api/refresh drops cache
    assert api.post("/api/refresh").status_code == 204
    clock.now += timedelta(seconds=1)
    r3 = get(api)
    assert r3.status_code == 200
    assert r3.json()["generated_at"] > body1["generated_at"]

    # Step 4: Project with no dated milestones
    r4 = api.get("/api/reports/burndown", params={"project": "beta"})
    assert r4.status_code == 200
    body4 = r4.json()
    assert (body4["project_start"], body4["project_end"]) == (None, None)
    assert (body4["series"], body4["milestones"]) == ([], [])
    assert body4["summary"]["scope_points"] == 0.0

    # Step 5: Unknown, all, and missing project return 404
    assert get(api, project="nope").status_code == 404
    assert get(api, project="all").status_code == 404
    assert api.get("/api/reports/burndown").status_code == 404

    # Step 6: Unreadable snapshot returns uncached 502 twice, then 200 when restored
    assert api.post("/api/refresh").status_code == 204
    fail_reads = True
    for _ in range(2):
        bad = get(api)
        assert bad.status_code == 502
        assert "error" in bad.json()
    fail_reads = False
    assert get(api).status_code == 200


# REQ-REPORTS-046
# TC: TC-REPORTS-107@178710f1
def test_tc_reports_107_burndown_series_burn_rate_and_forecast(tmp_path: Path) -> None:
    # Step 1: Track-level partial burn and scope addition
    f1 = [
        milestone("m1", "2026-11-02", "2026-11-13"),
        milestone("m2", "2026-11-16", "2026-11-27"),
        epic("e-1", "m1", 8),
        bead(
            "e-1.1",
            parent="e-1",
            created_at=at("2026-11-02"),
            status="closed",
            closed_at=at("2026-11-10"),
        ),
        bead(
            "e-1.2",
            parent="e-1",
            created_at=at("2026-11-02"),
            status="closed",
            closed_at=at("2026-11-10"),
        ),
        bead("e-1.3", parent="e-1", created_at=at("2026-11-02")),
        bead("e-1.4", parent="e-1", created_at=at("2026-11-02")),
        bead(
            "p-1",
            parent="e-1",
            created_at=at("2026-11-02"),
            labels=["prep"],
            status="closed",
            closed_at=at("2026-11-05"),
        ),
        epic(
            "e-2",
            "m2",
            13,
            meta={"milestone_moves": [{"from": None, "to": "m2", "at": "2026-11-11T09:00:00Z"}]},
        ),
    ]
    b1 = get(serve(tmp_path, "f1", f1, "2026-11-11")).json()
    by_day = {d["day"]: d for d in b1["series"]}
    d10, d11 = by_day["2026-11-10"], by_day["2026-11-11"]
    assert (d10["scope_points"], d10["burned_points"], d10["remaining_points"]) == (8.0, 4.0, 4.0)
    assert (d11["scope_points"], d11["burned_points"], d11["remaining_points"]) == (21.0, 4.0, 17.0)

    # Step 2: Burn rate, needed rate, forecast finish, and overflow (15 burned of 40 scope)
    f2 = [
        milestone("m1", "2026-11-02", "2026-11-13"),
        milestone("m2", "2026-11-16", "2026-11-27"),
        epic("e-1a", "m1", 13, closed="2026-11-10"),
        epic("e-1b", "m1", 2, closed="2026-11-10"),
        epic("e-2a", "m2", 21),
        epic("e-2b", "m2", 3),
        epic("e-2c", "m2", 1),
    ]
    s2 = get(serve(tmp_path, "f2", f2, "2026-11-13")).json()["summary"]
    assert (s2["elapsed_days"], s2["days_left"]) == (10, 10)
    assert (s2["burn_rate"], s2["needed_rate"]) == (1.5, 2.5)
    assert (s2["forecast_finish"], s2["overflow_days"]) == ("2026-12-08", 7)

    # Step 3: Zero burn rate (20 scope, 0 burned)
    f3 = [
        milestone("m1", "2026-11-02", "2026-11-13"),
        epic("e-1a", "m1", 13),
        epic("e-1b", "m1", 5),
        epic("e-1c", "m1", 2),
    ]
    s3 = get(serve(tmp_path, "f3", f3, "2026-11-06")).json()["summary"]
    assert (s3["elapsed_days"], s3["burn_rate"], s3["forecast_finish"], s3["overflow_days"]) == (
        5,
        0.0,
        None,
        0,
    )

    # Step 4: All milestones closed
    f4 = [
        milestone("m1", "2026-11-02", "2026-11-13", status="closed", closed_at=at("2026-11-12")),
        milestone("m2", "2026-11-16", "2026-11-27", status="closed", closed_at=at("2026-11-17")),
        epic("e-1", "m1", 8, closed="2026-11-12"),
        epic("e-2", "m2", 13, closed="2026-11-17"),
    ]
    b4 = get(serve(tmp_path, "f4", f4, "2026-11-25")).json()
    assert b4["series"][-1]["day"] == "2026-11-17"
    assert (b4["summary"]["days_left"], b4["summary"]["needed_rate"]) == (0, None)

    # Step 5: Before project start (20 scope)
    f5 = [
        milestone("m1", "2026-12-07", "2026-12-18"),
        epic("e-1a", "m1", 13, created="2026-11-20"),
        epic("e-1b", "m1", 5, created="2026-11-20"),
        epic("e-1c", "m1", 2, created="2026-11-20"),
    ]
    b5 = get(serve(tmp_path, "f5", f5, "2026-11-25")).json()
    assert b5["series"] == []
    s5 = b5["summary"]
    assert (s5["scope_points"], s5["burned_points"], s5["elapsed_days"]) == (20.0, 0.0, 0)
    assert (s5["burn_rate"], s5["forecast_finish"]) == (None, None)

    # Step 6: Unestimated and unassigned counts
    f6 = [
        milestone("m1", "2026-11-02", "2026-11-27"),
        epic("e-unest", "m1"),
        epic("e-est", "m1", 5),
        epic("e-unassigned", None, 8),
    ]
    b6 = get(serve(tmp_path, "f6", f6, "2026-11-10")).json()
    assert (b6["unestimated_epics"], b6["unassigned_points"]) == (1, 8.0)


# REQ-REPORTS-047
# TC: TC-REPORTS-108@d97db0f3
def test_tc_reports_108_burndown_per_milestone_projections(tmp_path: Path) -> None:
    # Step 1: Past, active, and upcoming milestones (m1=6, m2=14+10, m3=20)
    f1 = [
        milestone("m3", "2026-11-23", "2026-12-04"),
        milestone("m1", "2026-11-02", "2026-11-06", status="closed", closed_at=at("2026-11-06")),
        milestone("m2", "2026-11-09", "2026-11-20"),
        epic("e-1a", "m1", 5, closed="2026-11-06"),
        epic("e-1b", "m1", 1, closed="2026-11-06"),
        epic("e-2a", "m2", 13, closed="2026-11-12"),
        epic("e-2b", "m2", 1, closed="2026-11-12"),
        epic("e-3a", "m2", 8),
        epic("e-3b", "m2", 2),
        epic("e-4a", "m3", 13),
        epic("e-4b", "m3", 5),
        epic("e-4c", "m3", 2),
    ]
    b1 = get(serve(tmp_path, "f1", f1, "2026-11-13")).json()
    assert [m["id"] for m in b1["milestones"]] == ["m1", "m2", "m3"]
    assert (b1["summary"]["remaining_points"], b1["summary"]["burn_rate"]) == (30.0, 2.0)
    m1, m2, m3 = b1["milestones"]
    assert (m1["projected_burn"], m1["projected_remaining_at_end"]) == (None, 44.0)
    assert (m2["projected_burn"], m2["projected_remaining_at_end"]) == (10.0, 20.0)
    assert (m3["projected_burn"], m3["projected_remaining_at_end"]) == (20.0, 0.0)

    # Step 2: Upcoming milestone with zero burn rate
    f2 = [
        milestone("m1", "2026-11-02", "2026-11-13"),
        milestone("m2", "2026-11-16", "2026-11-27"),
        epic("e-1", "m1", 8),
        epic("e-2", "m2", 13),
    ]
    b2 = get(serve(tmp_path, "f2", f2, "2026-11-13")).json()
    assert b2["summary"]["burn_rate"] == 0.0
    m2_zero = {m["id"]: m for m in b2["milestones"]}["m2"]
    assert (m2_zero["projected_burn"], m2_zero["projected_remaining_at_end"]) == (None, None)
