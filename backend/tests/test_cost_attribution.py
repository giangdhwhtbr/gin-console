"""Stage, epic and figures of requests (REQ-COST-004 to REQ-COST-007), over parsed events."""

from collections.abc import Sequence
from pathlib import Path
from typing import Any

from cost_fixtures import command, request, skill, write_session

from gin_console.cost.attribution import (
    Attributed,
    attribute_main,
    attribute_subagents,
    figures,
    median,
)
from gin_console.cost.models import EpicCost, SessionCount
from gin_console.cost.transcripts import Event, Parsed, Request, SubagentFile, parse_transcript

EPIC = frozenset({"alpha-e1", "alpha-e1.1", "alpha-e1.2"})
PROJECT = EPIC | {"alpha-e2", "alpha-e10"}


def req(tmp_path: Path, rid: str, **kw: Any) -> Request:
    """The one Request of a transcript with a request `rid`."""
    events = parse_transcript(write_session(tmp_path, "g", rid, [request(rid, **kw)])).events
    found = events[0]
    assert isinstance(found, Request)
    return found


def events_of(tmp_path: Path, *lines: dict[str, object]) -> list[Event]:
    return parse_transcript(write_session(tmp_path, "f", "s", list(lines))).events


def stages_of(items: Sequence[Attributed]) -> list[tuple[str, bool | None]]:
    return [(a.stage, a.belongs) for a in items]


def run(tmp_path: Path, *lines: dict[str, object]) -> list[Attributed]:
    return attribute_main(events_of(tmp_path, *lines), EPIC, PROJECT)


def costs(
    main: list[Attributed], subs: Sequence[tuple[SubagentFile, Attributed]] = ()
) -> EpicCost:
    return figures("alpha-e1", SessionCount(bound=1, read=1, missing=[]), main, list(subs), 0, [])


# TC: TC-COST-013@83760f8a
# REQ-COST-004: Carried forward
def test_cost_004_carried_forward(tmp_path: Path) -> None:
    lines = [command("/gin:discuss", "alpha-e1")]
    lines += [request(f"a{n}", skill="gin:discuss") for n in range(2)]
    lines += [request(f"b{n}") for n in range(5)]
    assert stages_of(run(tmp_path, *lines)) == [("discuss", True)] * 7


# TC: TC-COST-014@0f7ce5e0
# REQ-COST-004: Helper skill keeps the stage
def test_cost_004_helper_skill_keeps_stage(tmp_path: Path) -> None:
    lines = [command("/gin:plan", "alpha-e1"), skill("gin:sdd")]
    lines += [request(f"r{n}") for n in range(3)]
    assert stages_of(run(tmp_path, *lines)) == [("plan", True)] * 3


# REQ-COST-004: /gin:workflow keeps the stage too
def test_cost_004_workflow_command_keeps_stage(tmp_path: Path) -> None:
    lines = [command("/gin:plan", "alpha-e1"), command("/gin:workflow"), request("r")]
    assert stages_of(run(tmp_path, *lines)) == [("plan", True)]


# TC: TC-COST-015@a7146522
# REQ-COST-004: Reset
def test_cost_004_reset(tmp_path: Path) -> None:
    lines = [command("/gin:execute", "alpha-e1"), request("a"), command("/clear")]
    lines += [request("b"), request("c"), command("/gin:quick"), request("d")]
    got = [s for s, _ in stages_of(run(tmp_path, *lines))]
    assert got == ["execute", "other", "other", "other"]


# REQ-COST-004: an attributionSkill start inside another stage, with no args
def test_cost_004_attribution_skill_starts_a_stage(tmp_path: Path) -> None:
    lines = [command("/gin:plan", "alpha-e1"), request("a"), request("b", skill="gin:execute")]
    lines += [request("c")]
    assert [s for s, _ in stages_of(run(tmp_path, *lines))] == ["plan", "execute", "execute"]


# REQ-COST-004: requests before any start count in other
def test_cost_004_before_any_start_is_other(tmp_path: Path) -> None:
    assert stages_of(run(tmp_path, request("a"), request("b"))) == [("other", True)] * 2


# REQ-COST-004: review-response is review
def test_cost_004_review_response_is_review(tmp_path: Path) -> None:
    lines = [command("/gin:review-response", "alpha-e1"), request("a")]
    assert stages_of(run(tmp_path, *lines)) == [("review", True)]


# TC: TC-COST-016@5bb025fb
# REQ-COST-005: Session bound to two epics
def test_cost_005_two_epics_in_one_session(tmp_path: Path) -> None:
    lines = [command("/gin:ship", "alpha-e1")] + [request(f"a{n}") for n in range(4)]
    lines += [command("/gin:discuss", "alpha-e2")] + [request(f"b{n}") for n in range(6)]
    got = stages_of(run(tmp_path, *lines))
    assert got == [("ship", True)] * 4 + [("discuss", False)] * 6


# TC: TC-COST-017@da1f4ddb
# REQ-COST-005: Track id
def test_cost_005_track_id_belongs_to_the_epic(tmp_path: Path) -> None:
    lines = [command("/gin:discuss", "alpha-e2"), request("a"), skill("gin:execute", "alpha-e1.2")]
    lines += [request("b")]
    assert stages_of(run(tmp_path, *lines)) == [("discuss", False), ("execute", True)]


# TC: TC-COST-018@574432cb
# REQ-COST-005: Unnamed stage in a shared session
def test_cost_005_unnamed_stage_is_unassigned(tmp_path: Path) -> None:
    lines = [request(f"a{n}", output=10) for n in range(3)]
    lines += [command("/gin:ship", "alpha-e1"), command("/gin:discuss", "alpha-e2")]
    main = run(tmp_path, *lines)
    assert stages_of(main) == [("other", None)] * 3
    cost = costs(main)
    assert cost.unassigned == 33 and cost.totals.main_requests == 0


# TC: TC-COST-019@9d01e7d5
# REQ-COST-005: Only bound epic
def test_cost_005_only_bound_epic(tmp_path: Path) -> None:
    lines = [request("a"), request("b"), command("/gin:plan", "no bead here")]
    assert stages_of(run(tmp_path, *lines))[:2] == [("other", True)] * 2


# REQ-COST-005: a word alpha-e10 is not alpha-e1
def test_cost_005_word_match_is_exact(tmp_path: Path) -> None:
    lines = [command("/gin:plan", "alpha-e10"), request("a")]
    assert stages_of(run(tmp_path, *lines)) == [("plan", False)]


# TC: TC-COST-020@154064a1
# REQ-COST-006: Spawned in execute
def test_cost_006_spawned_in_execute(tmp_path: Path) -> None:
    main = run(tmp_path, command("/gin:execute", "alpha-e1"), request("a", tool_ids=["toolu_1"]))
    file = SubagentFile(tmp_path / "agent-a1.jsonl", "gin:developer", "toolu_1")
    parsed = Parsed([req(tmp_path, "s1", input=10)], [])
    got = attribute_subagents(main, [(file, parsed)], shared=False)
    assert [(f.agent_type, a.stage, a.belongs) for f, a in got] == [
        ("gin:developer", "execute", True)
    ]


# TC: TC-COST-021@c9484d01
# REQ-COST-006: Nested subagent, listed before its parent
def test_cost_006_nested_subagent(tmp_path: Path) -> None:
    main = run(tmp_path, command("/gin:plan", "alpha-e1"), request("a", tool_ids=["t1"]))
    outer = SubagentFile(tmp_path / "agent-a1.jsonl", "x", "t1")
    inner = SubagentFile(tmp_path / "agent-a2.jsonl", "y", "t2")
    first = parse_transcript(write_session(tmp_path, "g", "p1", [request("p1", tool_ids=["t2"])]))
    second = parse_transcript(write_session(tmp_path, "g", "p2", [request("p2")]))
    got = attribute_subagents(main, [(inner, second), (outer, first)], shared=False)
    assert {f.agent_type: (a.stage, a.belongs) for f, a in got} == {
        "x": ("plan", True),
        "y": ("plan", True),
    }


# REQ-COST-006: spawner not found
def test_cost_006_unknown_spawner(tmp_path: Path) -> None:
    file = SubagentFile(tmp_path / "agent-a1.jsonl", "unknown", None)
    parsed = parse_transcript(write_session(tmp_path, "g", "p", [request("p")]))
    for shared, belongs in ((False, True), (True, None)):
        got = attribute_subagents([], [(file, parsed)], shared)
        assert [(a.stage, a.belongs) for _, a in got] == [("other", belongs)]


# TC: TC-COST-022@29250c62
# REQ-COST-007: Totals
def test_cost_007_median_and_share(tmp_path: Path) -> None:
    lines = [command("/gin:plan", "alpha-e1")]
    lines += [request(f"r{n}", input=c) for n, c in enumerate((100, 300, 200, 400))]
    main = attribute_main(events_of(tmp_path, *lines), EPIC, PROJECT)
    sub = SubagentFile(tmp_path / "agent-a.jsonl", "gin:developer", None)
    sub_item = Attributed(req(tmp_path, "q", input=1000), "plan", True)
    cost = costs(main, [(sub, sub_item)])
    assert cost.totals.median_context == 250
    assert cost.totals.main_share == 0.5
    assert cost.totals.subagents.total == 1000 + 1  # input 1000, output 1


# REQ-COST-007: median
def test_cost_007_median_edges() -> None:
    assert median([]) is None
    assert median([5]) == 5
    assert median([1, 2, 4]) == 2
    assert median([1, 2, 3, 4]) == 2
    assert median([100, 300, 200, 400]) == 250


# REQ-COST-007: share is None without prompt tokens; empty answer
def test_cost_007_empty_figures() -> None:
    cost = costs([])
    assert cost.totals.main_share is None and cost.totals.median_context is None
    assert cost.stages == [] and cost.subagents == [] and cost.unassigned == 0


# REQ-COST-007: stages in order, only with a request
def test_cost_007_stages_in_order_and_only_with_requests(tmp_path: Path) -> None:
    lines = [command("/gin:ship", "alpha-e1"), request("a"), command("/gin:plan", "alpha-e1")]
    lines += [request("b")]
    cost = costs(run(tmp_path, *lines))
    assert [s.stage for s in cost.stages] == ["plan", "ship"]


# REQ-COST-007: subagents grouped by agent, model and stage, most tokens first
def test_cost_007_subagent_rows(tmp_path: Path) -> None:
    def item(rid: str, stage: str, model: str, **kw: int) -> Attributed:
        return Attributed(req(tmp_path, rid, model=model, **kw), stage, True)

    dev = SubagentFile(tmp_path / "a.jsonl", "gin:developer", None)
    rev = SubagentFile(tmp_path / "b.jsonl", "gin:reviewer", None)
    subs = [
        (rev, item("r1", "review", "m1", input=5)),
        (dev, item("r2", "execute", "m1", input=50)),
        (dev, item("r3", "execute", "m1", input=50)),
        (dev, item("r4", "execute", "m2", input=1)),
    ]
    rows = costs([], subs).subagents
    assert [(r.agent_type, r.model, r.requests, r.tokens.total) for r in rows] == [
        ("gin:developer", "m1", 2, 102),
        ("gin:reviewer", "m1", 1, 6),
        ("gin:developer", "m2", 1, 2),
    ]


# REQ-COST-005: trailing sentence punctuation does not hide the id
def test_cost_005_trailing_punctuation_is_stripped(tmp_path: Path) -> None:
    lines = [command("/gin:ship", "alpha-e2."), request("a")]
    assert stages_of(run(tmp_path, *lines)) == [("ship", False)]


# REQ-COST-004: a request of the same stage keeps the epic named at the start
def test_cost_004_same_stage_skill_keeps_the_owner(tmp_path: Path) -> None:
    lines = [command("/gin:review-response", "alpha-e2"), request("a", skill="gin:review")]
    assert stages_of(run(tmp_path, *lines)) == [("review", False)]
