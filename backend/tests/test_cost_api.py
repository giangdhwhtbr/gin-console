"""The cost endpoint over HTTP (REQ-COST-001, REQ-COST-002, REQ-COST-007)."""

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from cost_fixtures import command, request, write_session
from fake_bd import FakeBd
from fake_export import bead, dep, write_export
from fake_git import FakeGit
from fastapi.testclient import TestClient

from gin_console.app import create_app
from gin_console.config import ProjectEntry, Settings
from gin_console.cost import router, source
from gin_console.cost.source import CostError, collect_epic_sessions, parse_sessions
from gin_console.cost.transcripts import Parsed, TranscriptStore, parse_transcript
from gin_console.projects.collect import CollectError

START = datetime(2026, 11, 28, 5, 0, tzinfo=UTC)


class Clock:
    def __init__(self) -> None:
        self.now = START

    def __call__(self) -> datetime:
        return self.now


class FakeSessions:
    """Stands in for `gin state`: canned session ids, or an error, and the calls made."""

    def __init__(self, ids: list[str] | CostError) -> None:
        self.ids = ids
        self.calls: list[tuple[Path, str]] = []

    def __call__(self, path: Path, epic: str) -> list[str]:
        self.calls.append((path, epic))
        if isinstance(self.ids, CostError):
            raise self.ids
        return self.ids


def make(tmp_path: Path, fake: FakeSessions, clock: Clock | None = None) -> TestClient:
    project = tmp_path / "alpha"
    write_export(
        project,
        [
            bead("alpha-e1", issue_type="epic"),
            bead("alpha-e1.1", dependencies=[dep("alpha-e1.1", "alpha-e1", "parent-child")]),
            bead("alpha-e1.2", dependencies=[dep("alpha-e1.2", "alpha-e1", "parent-child")]),
            bead("alpha-e2", issue_type="epic"),
        ],
    )
    dist = tmp_path / "dist"
    dist.mkdir(exist_ok=True)
    (dist / "index.html").write_text("<html></html>")
    settings = Settings(projects=[ProjectEntry(name="alpha", path=project)])
    app = create_app(
        settings,
        static_dir=dist,
        clock=clock or Clock(),
        run_bd=FakeBd(),
        run_git=FakeGit(),
        schedule_pulls=False,
        run_epic_sessions=fake,
        claude_projects_dir=tmp_path / "projects",
    )
    return TestClient(app)


def transcripts(tmp_path: Path) -> Path:
    return tmp_path / "projects"


def cost(client: TestClient, epic: str = "alpha-e1") -> Any:
    return client.get(f"/api/cost/alpha/{epic}")


def seed(tmp_path: Path, *ids: str) -> None:
    for ident in ids:
        lines = [command("/gin:plan", "alpha-e1"), request(f"r-{ident}", input=10, output=5)]
        write_session(transcripts(tmp_path), "folder", ident, lines)


# TC: TC-COST-001@367ae5db
# REQ-COST-001: Two bound sessions
def test_cost_001_two_bound_sessions(tmp_path: Path) -> None:
    seed(tmp_path, "s1", "s2")
    fake = FakeSessions(["s1", "s2"])
    res = cost(make(tmp_path, fake))
    assert res.status_code == 200
    body = res.json()
    assert body["sessions"] == {"bound": 2, "read": 2, "missing": []}
    assert body["epic"] == "alpha-e1"
    assert body["totals"]["main"] == {
        "input": 20,
        "cache_creation": 0,
        "cache_read": 0,
        "output": 10,
        "total": 30,
    }
    assert [s["stage"] for s in body["stages"]] == ["plan"]
    assert fake.calls == [(tmp_path / "alpha", "alpha-e1")]


# TC: TC-COST-002@c98e6e09
# REQ-COST-001: No sessions key
def test_cost_001_no_sessions_key(tmp_path: Path) -> None:
    assert parse_sessions({"stage": "plan"}) == []
    body = cost(make(tmp_path, FakeSessions(parse_sessions({"stage": "plan"})))).json()
    assert body["sessions"]["bound"] == 0
    assert body["totals"]["main"]["total"] == 0 and body["totals"]["subagents"]["total"] == 0


# REQ-COST-001: gin output that cannot be read
@pytest.mark.parametrize(
    "data",
    [[], {"sessions": "x"}, {"sessions": [{"bound_at": "t"}]}, {"sessions": [1]}],
)
def test_cost_001_unreadable_output(data: Any) -> None:
    with pytest.raises(CostError, match="gin: unexpected output"):
        parse_sessions(data)


# REQ-COST-001: sessions in order
def test_cost_001_sessions_in_order() -> None:
    data = {"sessions": [{"session_id": "b"}, {"session_id": "a"}]}
    assert parse_sessions(data) == ["b", "a"]


# TC: TC-COST-003@8412a801
# REQ-COST-001: Not an epic
def test_cost_001_not_an_epic(tmp_path: Path) -> None:
    fake = FakeSessions(["s1"])
    client = make(tmp_path, fake)
    for ident in ("alpha-e1.1", "ghost-1", "..%2Fx"):
        assert cost(client, ident).status_code == 404
    assert client.get("/api/cost/ghost/alpha-e1").status_code == 404
    assert fake.calls == []


# TC: TC-COST-004@abe811ab
# REQ-COST-001: gin fails
def test_cost_001_gin_fails_twice(tmp_path: Path) -> None:
    fake = FakeSessions(CostError("boom"))
    client = make(tmp_path, fake)
    for _ in range(2):
        res = cost(client)
        assert res.status_code == 502 and "boom" in res.json()["error"]
    assert len(fake.calls) == 2


# REQ-COST-001: a failed gin state call becomes a CostError
def test_cost_001_collect_error(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    seen: list[list[str]] = []

    def failing(cmd: list[str], cwd: Path, **kw: Any) -> Any:
        seen.append(cmd)
        raise CollectError("gin exited 1")

    monkeypatch.setattr(source, "run_json", failing)
    with pytest.raises(CostError, match="gin exited 1"):
        collect_epic_sessions(tmp_path, "alpha-e1")
    assert seen == [["gin", "state", "--workflow-id", "alpha-e1", "--format", "json"]]


# TC: TC-COST-005@a371a466
# REQ-COST-001: Cache and refresh
def test_cost_001_cache_and_refresh(tmp_path: Path) -> None:
    clock = Clock()
    fake = FakeSessions([])
    client = make(tmp_path, fake, clock)
    cost(client)
    clock.now += timedelta(seconds=10)
    cost(client)
    assert len(fake.calls) == 1
    assert client.post("/api/refresh").status_code == 204
    cost(client)
    assert len(fake.calls) == 2
    clock.now += timedelta(seconds=61)
    cost(client)
    assert len(fake.calls) == 3


# TC: TC-COST-006@f4a2099b
# REQ-COST-002: Only bound files
def test_cost_002_only_bound_files(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    seed(tmp_path, "s1", "s2", "s3")
    write_session(
        transcripts(tmp_path),
        "folder",
        "s1",
        [request("r")],
        {"a1": ({"agentType": "x", "toolUseId": "t"}, [request("q")])},
    )
    opened: list[Path] = []
    real = TranscriptStore.get

    def recording(self: TranscriptStore, path: Path) -> Parsed:
        opened.append(path)
        return real(self, path)

    monkeypatch.setattr(TranscriptStore, "get", recording)
    assert cost(make(tmp_path, FakeSessions(["s1"]))).status_code == 200
    folder = transcripts(tmp_path) / "folder"
    assert sorted(opened) == [folder / "s1" / "subagents" / "agent-a1.jsonl", folder / "s1.jsonl"]


# TC: TC-COST-009@d44aa03a
# REQ-COST-002: Unsafe id
def test_cost_002_unsafe_id_opens_nothing(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    opened: list[Path] = []

    def recording(self: TranscriptStore, path: Path) -> Parsed:
        opened.append(path)
        return Parsed([], [])

    monkeypatch.setattr(TranscriptStore, "get", recording)
    body = cost(make(tmp_path, FakeSessions(["../../etc"]))).json()
    assert opened == []
    assert body["sessions"] == {"bound": 1, "read": 0, "missing": []}
    assert any("../../etc" in p for p in body["problems"])


# TC: TC-COST-008@32741ed6
# REQ-COST-002: Not on this machine
def test_cost_002_missing_session_is_listed(tmp_path: Path) -> None:
    seed(tmp_path, "s1")
    res = cost(make(tmp_path, FakeSessions(["s1", "s4"])))
    assert res.status_code == 200
    assert res.json()["sessions"] == {"bound": 2, "read": 1, "missing": ["s4"]}


# REQ-COST-002: the folder of transcripts does not exist
def test_cost_002_no_projects_dir(tmp_path: Path) -> None:
    body = cost(make(tmp_path, FakeSessions(["s1", "s2"]))).json()
    assert body["sessions"] == {"bound": 2, "read": 0, "missing": ["s1", "s2"]}


# TC: TC-COST-010@5c14a835
# REQ-COST-002: Bad line
def test_cost_002_bad_line_in_problems(tmp_path: Path) -> None:
    lines: list[dict[str, Any] | str] = [command("/gin:plan", "alpha-e1")]
    lines += [request(f"r{n}") for n in range(5)] + ["{not json", request("r9")]
    write_session(transcripts(tmp_path), "folder", "s1", lines)
    body = cost(make(tmp_path, FakeSessions(["s1"]))).json()
    assert body["problems"] == ["s1.jsonl:7: not JSON"]
    assert body["totals"]["main_requests"] == 6


# TC: TC-COST-011@b23f7c00
# REQ-COST-002: Parse cache across a refresh
def test_cost_002_parse_cache_survives_refresh(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    seed(tmp_path, "s1")
    parsed: list[Path] = []

    def counting(path: Path) -> Parsed:
        parsed.append(path)
        return parse_transcript(path)

    monkeypatch.setattr(router, "TranscriptStore", lambda: TranscriptStore(counting))
    client = make(tmp_path, FakeSessions(["s1"]))
    cost(client)
    client.post("/api/refresh")
    cost(client)
    assert len(parsed) == 1


# TC: TC-COST-023@24d9acbe
# REQ-COST-007: Reopened
def test_cost_007_reopened(tmp_path: Path) -> None:
    client = make(tmp_path, FakeSessions([]))

    def change(ident: str) -> dict[str, Any]:
        extra = {"field": "status", "old_value": "closed", "new_value": "open"}
        return {"kind": "field_change", "issue_id": ident, "extra": extra}

    log = tmp_path / "alpha" / ".beads" / "interactions.jsonl"
    log.write_text(
        "".join(json.dumps(change(i)) + "\n" for i in ("alpha-e1.1", "alpha-e1.1", "alpha-e1.2"))
    )
    assert cost(client).json()["reopened"] == 3
    assert cost(client, "alpha-e2").json()["reopened"] == 0
