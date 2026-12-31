"""GET /api/reports/burndown (REQ-REPORTS-045), through the app with snapshot fakes."""

import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fake_bd import FakeBd
from fake_export import FakeExport, bead, write_export
from fake_gw import FakeGw
from fastapi.testclient import TestClient
from test_auth_api import auth_app, sign_in

from gin_console.app import create_app
from gin_console.beads.source import BeadsError
from gin_console.config import ProjectEntry, Settings


class Clock:
    def __init__(self, when: datetime | None = None) -> None:
        self.now = when or datetime(2026, 11, 13, 12, 0, tzinfo=UTC)  # Friday

    def __call__(self) -> datetime:
        return self.now


class Runners:
    """External runners that must never be invoked by /api/reports/burndown."""

    def __init__(self) -> None:
        self.bd = FakeBd()
        self.gw = FakeGw()

    def calls(self) -> int:
        return len(self.bd.calls) + len(self.gw.calls)


def make(
    tmp_path: Path,
    exports: dict[str, Any],
    clock: Clock | None = None,
    runners: Runners | None = None,
) -> TestClient:
    (tmp_path / "dist").mkdir(exist_ok=True)
    for name in ("alpha", "beta"):
        write_export(tmp_path / name, [])
    settings = Settings(
        projects=[
            ProjectEntry(name="alpha", path=tmp_path / "alpha"),
            ProjectEntry(name="beta", path=tmp_path / "beta"),
        ]
    )
    held = runners or Runners()
    app = create_app(
        settings,
        static_dir=tmp_path / "dist",
        read_beads=lambda cwd: exports[cwd.name](cwd),
        run_gw=held.gw,
        run_bd=held.bd,
        clock=clock or Clock(),
    )
    return TestClient(app, raise_server_exceptions=False)


def milestone(
    ident: str,
    start: str | None = None,
    end: str | None = None,
    **fields: Any,
) -> dict[str, Any]:
    meta: dict[str, Any] = {**fields.pop("meta", {})}
    if start is not None:
        meta["start"] = start
    if end is not None:
        meta["end"] = end
    return bead(ident, issue_type="milestone", metadata=meta, **fields)


def alpha() -> FakeExport:
    return FakeExport(
        [
            milestone(
                "m1",
                "2026-11-02",
                "2026-11-06",
                status="closed",
                closed_at="2026-11-06T12:00:00Z",
            ),
            milestone("m2", "2026-11-09", "2026-11-20"),
            milestone("m3", "2026-11-23", "2026-12-04"),
            milestone("m-undated"),
            bead(
                "e1",
                issue_type="epic",
                parent="m1",
                status="closed",
                created_at="2026-11-01T10:00:00Z",
                closed_at="2026-11-06T12:00:00Z",
                metadata={"points": 21},
            ),
            bead(
                "e2a",
                issue_type="epic",
                parent="m2",
                created_at="2026-11-01T10:00:00Z",
                metadata={"points": 21},
            ),
            bead(
                "e2b",
                issue_type="epic",
                parent="m2",
                created_at="2026-11-01T10:00:00Z",
                metadata={"points": 13},
            ),
            bead(
                "e3a",
                issue_type="epic",
                parent="m3",
                created_at="2026-11-01T10:00:00Z",
                metadata={"points": 21},
            ),
            bead(
                "e3b",
                issue_type="epic",
                parent="m3",
                created_at="2026-11-01T10:00:00Z",
                metadata={"points": 21},
            ),
            bead(
                "e3c",
                issue_type="epic",
                parent="m3",
                created_at="2026-11-01T10:00:00Z",
                metadata={"points": 3},
            ),
        ]
    )


def get(api: TestClient, **params: str) -> Any:
    return api.get("/api/reports/burndown", params={"project": "alpha", **params})


# REQ-REPORTS-045
def test_req_reports_045_multi_milestone_project(tmp_path: Path) -> None:
    api = make(tmp_path, {"alpha": alpha()})
    r = get(api)
    assert r.status_code == 200
    body = r.json()
    assert body["project"] == "alpha"
    assert body["today"] == "2026-11-13"
    assert body["project_start"] == "2026-11-02"
    assert body["project_end"] == "2026-12-04"
    assert body["undated_milestones"] == 1
    assert body["unestimated_epics"] == 0
    assert body["unassigned_points"] == 0.0
    assert [m["id"] for m in body["milestones"]] == ["m1", "m2", "m3"]
    assert body["summary"]["scope_points"] == 100.0
    assert body["summary"]["burned_points"] == 21.0
    assert body["summary"]["remaining_points"] == 79.0
    assert len(body["series"]) == 10
    assert body["series"][0]["day"] == "2026-11-02"
    assert body["series"][-1]["day"] == "2026-11-13"


# REQ-REPORTS-045
def test_req_reports_045_no_dated_milestones(tmp_path: Path) -> None:
    api = make(
        tmp_path,
        {
            "beta": FakeExport(
                [bead("e-1", issue_type="epic", created_at="2026-11-01T10:00:00Z")]
            )
        },
    )
    r = api.get("/api/reports/burndown", params={"project": "beta"})
    assert r.status_code == 200
    body = r.json()
    assert body["project"] == "beta"
    assert body["project_start"] is None
    assert body["project_end"] is None
    assert body["series"] == []
    assert body["milestones"] == []
    assert body["summary"]["scope_points"] == 0.0


# REQ-REPORTS-045
def test_req_reports_045_cache_and_refresh_invalidation(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def boom(*args: Any, **kwargs: Any) -> None:
        raise AssertionError("a subprocess was started")

    monkeypatch.setattr(subprocess, "run", boom)
    monkeypatch.setattr(subprocess, "Popen", boom)
    clock = Clock()
    runners = Runners()
    fake = alpha()
    api = make(tmp_path, {"alpha": fake}, clock, runners)

    first = get(api).json()["generated_at"]
    clock.now += timedelta(seconds=20)
    assert get(api).json()["generated_at"] == first
    assert len(fake.calls) == 1
    assert runners.calls() == 0

    assert api.post("/api/refresh").status_code == 204
    second = get(api).json()["generated_at"]
    assert second != first

    # Also expires naturally after 60s
    clock.now += timedelta(seconds=61)
    assert get(api).json()["generated_at"] != second


# REQ-REPORTS-045
def test_req_reports_045_unknown_and_all_project_404(tmp_path: Path) -> None:
    fake = alpha()
    api = make(tmp_path, {"alpha": fake})
    assert get(api, project="nope").status_code == 404
    assert get(api, project="all").status_code == 404
    assert api.get("/api/reports/burndown").status_code == 404
    assert fake.calls == []  # rejected before reading snapshot


# REQ-REPORTS-045
def test_req_reports_045_unauthorized_project_404(tmp_path: Path) -> None:
    client = auth_app(tmp_path)
    sign_in(client, "an")
    assert client.get("/api/reports/burndown", params={"project": "a"}).status_code == 200
    assert client.get("/api/reports/burndown", params={"project": "b"}).status_code == 404


# REQ-REPORTS-045
def test_req_reports_045_unreadable_snapshot_502_not_cached(tmp_path: Path) -> None:
    good = alpha()
    calls: list[Path] = []

    def flaky(cwd: Path) -> Any:
        calls.append(cwd)
        if len(calls) <= 2:
            raise BeadsError("corrupt snapshot")
        return good(cwd)

    api = make(tmp_path, {"alpha": flaky})
    for _ in range(2):
        r = get(api)
        assert r.status_code == 502
        assert r.json() == {"error": "corrupt snapshot"}
    assert len(calls) == 2

    recovered = get(api)
    assert recovered.status_code == 200
    assert len(calls) == 3

    # Also verify RecursionError returns uncached 502
    rec_calls: list[Path] = []

    def too_deep(cwd: Path) -> Any:
        rec_calls.append(cwd)
        raise RecursionError()

    api_rec = make(tmp_path, {"alpha": too_deep})
    for _ in range(2):
        r = get(api_rec)
        assert r.status_code == 502
        assert "error" in r.json()
    assert len(rec_calls) == 2
