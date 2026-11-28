"""Stage and epic of each request, and the figures of an epic (REQ-COST-004 to REQ-COST-007).
Pure: no file or process access."""

import re
from collections.abc import Sequence
from dataclasses import dataclass

from gin_console.cost.models import (
    EpicCost,
    SessionCount,
    StageCost,
    SubagentCost,
    Tokens,
    Totals,
)
from gin_console.cost.transcripts import (
    Command,
    Event,
    Parsed,
    Request,
    SkillUse,
    SubagentFile,
)

STAGES = ("discuss", "plan", "orchestrate", "execute", "review", "ship", "other")
STAGE_OF_SKILL = {
    "gin:discuss": "discuss",
    "gin:plan": "plan",
    "gin:orchestrate": "orchestrate",
    "gin:execute": "execute",
    "gin:review": "review",
    "gin:review-response": "review",
    "gin:ship": "ship",
    "gin:quick": "other",
}
_WORD = re.compile(r"[A-Za-z0-9_.-]+")


@dataclass(frozen=True)
class Attributed:
    request: Request
    stage: str
    belongs: bool | None  # None: unassigned


def _skill_of(event: Command | SkillUse) -> str:
    """The skill a command or Skill tool use names: `/gin:plan` is the skill `gin:plan`."""
    name = event.name if isinstance(event, Command) else event.skill
    return "clear" if name == "/clear" else name.removeprefix("/")


def _starts(events: Sequence[Event]) -> list[tuple[str, str]]:
    """(skill, args) of each command or Skill tool use that starts a stage."""
    found: list[tuple[str, str]] = []
    for event in events:
        if isinstance(event, Command | SkillUse):
            skill = _skill_of(event)
            if skill in STAGE_OF_SKILL or skill == "clear":
                found.append((skill, event.args))
    return found


def _words(args: str) -> list[str]:
    return _WORD.findall(args)


def shared_session(
    events: Sequence[Event], epic_ids: frozenset[str], project_ids: frozenset[str]
) -> bool:
    """True when a stage start of the session names a bead of the project outside the epic."""
    others = project_ids - epic_ids
    return any(w in others for _, args in _starts(events) for w in _words(args))


def attribute_main(
    events: Sequence[Event], epic_ids: frozenset[str], project_ids: frozenset[str]
) -> list[Attributed]:
    shared = shared_session(events, epic_ids, project_ids)
    others = project_ids - epic_ids

    def belongs(args: str) -> bool | None:
        words = _words(args)
        if any(w in epic_ids for w in words):
            return True
        if any(w in others for w in words):
            return False
        return None if shared else True

    skill: str | None = None  # the skill that started the current stage
    stage, owner = "other", belongs("")
    out: list[Attributed] = []
    for event in events:
        if isinstance(event, Command | SkillUse):
            started = _skill_of(event)
            if started in STAGE_OF_SKILL or started == "clear":
                skill, stage = started, STAGE_OF_SKILL.get(started, "other")
                owner = belongs(event.args)
        else:
            given = event.attribution_skill
            if given in STAGE_OF_SKILL and given != skill:
                skill, stage = given, STAGE_OF_SKILL[given]
                owner = belongs("")
            out.append(Attributed(event, stage, owner))
    return out


def attribute_subagents(
    main: list[Attributed],
    subagents: Sequence[tuple[SubagentFile, Parsed]],
    shared: bool,
) -> list[tuple[SubagentFile, Attributed]]:
    holders: dict[str, Attributed] = {}
    for item in main:
        for ident in item.request.tool_use_ids:
            holders.setdefault(ident, item)
    pending = list(subagents)
    out: list[tuple[SubagentFile, Attributed]] = []

    def take(file: SubagentFile, parsed: Parsed, stage: str, belongs: bool | None) -> None:
        for event in parsed.events:
            if isinstance(event, Request):
                item = Attributed(event, stage, belongs)
                out.append((file, item))
                for ident in event.tool_use_ids:
                    holders.setdefault(ident, item)

    progress = True
    while pending and progress:
        progress = False
        for entry in list(pending):
            file, parsed = entry
            parent = holders.get(file.tool_use_id) if file.tool_use_id is not None else None
            if parent is not None:
                take(file, parsed, parent.stage, parent.belongs)
                pending.remove(entry)
                progress = True
    for file, parsed in pending:  # the spawning tool use is not in the session
        take(file, parsed, "other", None if shared else True)
    return out


def median(values: Sequence[int]) -> int | None:
    if not values:
        return None
    ordered = sorted(values)
    middle = len(ordered) // 2
    if len(ordered) % 2:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) // 2


def _sum(items: Sequence[Tokens]) -> Tokens:
    total = Tokens()
    for item in items:
        total = total + item
    return total


def figures(
    epic: str,
    sessions: SessionCount,
    main: list[Attributed],
    subs: list[tuple[SubagentFile, Attributed]],
    reopened: int,
    problems: list[str],
) -> EpicCost:
    mine = [a for a in main if a.belongs is True]
    sub_mine = [(f, a) for f, a in subs if a.belongs is True]
    main_tokens = _sum([a.request.tokens for a in mine])
    sub_tokens = _sum([a.request.tokens for _, a in sub_mine])
    prompt = main_tokens.prompt() + sub_tokens.prompt()
    share = round(main_tokens.prompt() / prompt, 3) if prompt else None
    unassigned = sum(a.request.tokens.total for a in main if a.belongs is None) + sum(
        a.request.tokens.total for _, a in subs if a.belongs is None
    )
    stages: list[StageCost] = []
    for stage in STAGES:
        here = [a for a in mine if a.stage == stage]
        sub_here = [a for _, a in sub_mine if a.stage == stage]
        if here or sub_here:
            stages.append(
                StageCost(
                    stage=stage,
                    main=_sum([a.request.tokens for a in here]),
                    subagents=_sum([a.request.tokens for a in sub_here]),
                    main_requests=len(here),
                    median_context=median([a.request.tokens.prompt() for a in here]),
                )
            )
    groups: dict[tuple[str, str, str], list[Tokens]] = {}
    for file, item in sub_mine:
        key = (file.agent_type, item.request.model, item.stage)
        groups.setdefault(key, []).append(item.request.tokens)
    rows = [
        SubagentCost(
            agent_type=kind, model=model, stage=stage, tokens=_sum(tokens), requests=len(tokens)
        )
        for (kind, model, stage), tokens in groups.items()
    ]
    rows.sort(key=lambda r: (-r.tokens.total, r.agent_type, r.model, r.stage))
    return EpicCost(
        epic=epic,
        sessions=sessions,
        totals=Totals(
            main=main_tokens,
            subagents=sub_tokens,
            main_requests=len(mine),
            subagent_requests=len(sub_mine),
            median_context=median([a.request.tokens.prompt() for a in mine]),
            main_share=share,
        ),
        stages=stages,
        subagents=rows,
        unassigned=unassigned,
        reopened=reopened,
        problems=problems,
    )
