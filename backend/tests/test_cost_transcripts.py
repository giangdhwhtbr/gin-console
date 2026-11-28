"""Transcript lookup, parsing and the parse cache (REQ-COST-002, REQ-COST-003)."""

import os
from pathlib import Path

from cost_fixtures import command, request, skill, write_session

from gin_console.cost.transcripts import (
    SESSION_ID,
    Command,
    Parsed,
    Request,
    SkillUse,
    TranscriptStore,
    find_session,
    parse_transcript,
)


# TC: TC-COST-012@f1973fe8
# REQ-COST-003: Streamed lines
def test_cost_003_streamed_lines_are_one_request(tmp_path: Path) -> None:
    first = request("r1", input=1, output=5)
    last = request("r1", input=2, cache_creation=100, cache_read=900, output=50)
    path = write_session(
        tmp_path, "f", "s1", [command("/gin:plan"), first, request("r1", input=1), last]
    )
    events = parse_transcript(path).events
    assert [type(e) for e in events] == [Command, Request]
    req = events[1]
    assert isinstance(req, Request)
    assert (req.tokens.prompt(), req.tokens.output) == (1002, 50)


# REQ-COST-003: a missing usage field counts 0
def test_cost_003_missing_fields_count_zero(tmp_path: Path) -> None:
    line = request("r1")
    line["message"]["usage"] = {"output_tokens": 7}
    events = parse_transcript(write_session(tmp_path, "f", "s1", [line])).events
    assert isinstance(events[0], Request)
    assert events[0].tokens.total == 7


# REQ-COST-003: the request keeps the place of its first line, tool uses of every line
def test_cost_003_request_at_first_line_with_tool_uses(tmp_path: Path) -> None:
    lines = [
        request("r1", skill="gin:plan", tool_ids=["t1"]),
        skill("gin:sdd", "x", "t2"),
        request("r1", tool_ids=["t2"]),
    ]
    events = parse_transcript(write_session(tmp_path, "f", "s1", lines)).events
    assert [type(e) for e in events] == [Request, SkillUse]
    req = events[0]
    assert isinstance(req, Request)
    assert req.attribution_skill == "gin:plan"
    assert req.tool_use_ids == ("t1", "t2")
    assert events[1] == SkillUse("gin:sdd", "x", ("t2",))


# REQ-COST-004: a command and its args are read from the user line
def test_cost_004_command_name_and_args(tmp_path: Path) -> None:
    path = write_session(tmp_path, "f", "s1", [command("/gin:ship", "alpha-e1"), command("/clear")])
    expected = [Command("/gin:ship", "alpha-e1"), Command("/clear", "")]
    assert parse_transcript(path).events == expected


# TC: TC-COST-007@6cffe5bc
# REQ-COST-002: Session in a worktree folder
def test_cost_002_found_under_a_worktree_folder(tmp_path: Path) -> None:
    path = write_session(tmp_path, "-home-gin-app--planning-worktrees-x", "s2", [request("r")])
    found = find_session(tmp_path, "s2")
    assert found is not None and found.main == path


# REQ-COST-002: Not on this machine
def test_cost_002_absent_session_is_none(tmp_path: Path) -> None:
    write_session(tmp_path, "f", "s1", [])
    assert find_session(tmp_path, "s4") is None
    assert find_session(tmp_path / "nowhere", "s1") is None


# REQ-COST-002: Unsafe id
def test_cost_002_session_id_pattern() -> None:
    assert SESSION_ID.fullmatch("e785d1bc-1099.x_Y")
    for bad in ("../../etc", "a/b", "", "a" * 129, "a b"):
        assert SESSION_ID.fullmatch(bad) is None


# REQ-COST-002: first folder in name order
def test_cost_002_first_folder_in_name_order(tmp_path: Path) -> None:
    write_session(tmp_path, "b", "s1", [])
    first = write_session(tmp_path, "a", "s1", [])
    found = find_session(tmp_path, "s1")
    assert found is not None and found.main == first


# REQ-COST-006: the meta gives agent type and tool use; no meta gives unknown
def test_cost_006_meta_read(tmp_path: Path) -> None:
    meta = {"agentType": "gin:developer", "toolUseId": "toolu_1"}
    write_session(tmp_path, "f", "s1", [], {"a1": (meta, [request("r")])})
    sub = tmp_path / "f" / "s1" / "subagents"
    (sub / "agent-a2.jsonl").write_text("")
    (sub / "agent-a3.jsonl").write_text("")
    (sub / "agent-a3.meta.json").write_text("{nope")
    found = find_session(tmp_path, "s1")
    assert found is not None
    by_name = {s.transcript.name: s for s in found.subagents}
    assert (by_name["agent-a1.jsonl"].agent_type, by_name["agent-a1.jsonl"].tool_use_id) == (
        "gin:developer",
        "toolu_1",
    )
    assert (by_name["agent-a2.jsonl"].agent_type, by_name["agent-a2.jsonl"].problem) == (
        "unknown",
        None,
    )
    assert by_name["agent-a3.jsonl"].agent_type == "unknown"
    assert by_name["agent-a3.jsonl"].problem == "agent-a3.meta.json: not JSON"


# REQ-COST-002: Bad line
def test_cost_002_bad_line_is_a_problem(tmp_path: Path) -> None:
    lines: list[dict[str, object] | str] = [request(f"r{n}") for n in range(1, 7)]
    lines.append("{not json")
    lines.append(request("r8"))
    parsed = parse_transcript(write_session(tmp_path, "f", "s1", lines))
    assert parsed.problems == ["s1.jsonl:7: not JSON"]
    assert len(parsed.events) == 7


# REQ-COST-002: an unreadable file is one problem
def test_cost_002_unreadable_file(tmp_path: Path) -> None:
    parsed = parse_transcript(tmp_path / "gone.jsonl")
    assert parsed.events == [] and len(parsed.problems) == 1
    assert parsed.problems[0].startswith("gone.jsonl: ")


# REQ-COST-002: Parse cache
def test_cost_002_parse_cache_by_size_and_mtime(tmp_path: Path) -> None:
    path = write_session(tmp_path, "f", "s1", [request("r1")])
    calls: list[Path] = []

    def counting(p: Path) -> Parsed:
        calls.append(p)
        return parse_transcript(p)

    store = TranscriptStore(counting)
    store.get(path)
    store.get(path)
    assert calls == [path]
    with path.open("a") as handle:
        handle.write("{}\n")
    store.get(path)
    assert calls == [path, path]
    st = path.stat()
    os.utime(path, ns=(st.st_atime_ns, st.st_mtime_ns + 1_000_000))
    store.get(path)
    assert len(calls) == 3


# REQ-COST-002: a deeply nested line is a problem, not a crash
def test_cost_002_deeply_nested_line_is_a_problem(tmp_path: Path) -> None:
    lines: list[dict[str, object] | str] = [request("r1"), "[" * 100000, request("r3")]
    parsed = parse_transcript(write_session(tmp_path, "f", "s1", lines))
    assert parsed.problems == ["s1.jsonl:2: not JSON"]
