"""Claude Code transcripts of bound sessions: lookup, parsing and a parse cache (REQ-COST-002,
REQ-COST-003). Only the few keys the cost view uses are read (ADR 0008)."""

import json
import re
import threading
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from gin_console.cost.models import Tokens

SESSION_ID = re.compile(r"[A-Za-z0-9_.-]{1,128}")
_COMMAND_NAME = re.compile(r"<command-name>(.*?)</command-name>", re.DOTALL)
_COMMAND_ARGS = re.compile(r"<command-args>(.*?)</command-args>", re.DOTALL)


@dataclass(frozen=True)
class Command:
    name: str  # "/gin:ship"
    args: str


@dataclass(frozen=True)
class SkillUse:
    skill: str
    args: str
    tool_use_ids: tuple[str, ...]


@dataclass(frozen=True)
class Request:
    request_id: str
    attribution_skill: str | None
    model: str
    tokens: Tokens
    tool_use_ids: tuple[str, ...]


Event = Command | SkillUse | Request


@dataclass(frozen=True)
class Parsed:
    events: list[Event]
    problems: list[str]


@dataclass(frozen=True)
class SubagentFile:
    transcript: Path
    agent_type: str
    tool_use_id: str | None
    problem: str | None = None  # the meta could not be read


@dataclass(frozen=True)
class SessionFiles:
    main: Path
    subagents: list[SubagentFile]


def _meta(transcript: Path) -> SubagentFile:
    meta = transcript.with_name(transcript.name.removesuffix(".jsonl") + ".meta.json")
    try:
        data = json.loads(meta.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return SubagentFile(transcript, "unknown", None)
    except (OSError, ValueError) as exc:
        reason = exc.strerror if isinstance(exc, OSError) and exc.strerror else "not JSON"
        return SubagentFile(transcript, "unknown", None, f"{meta.name}: {reason}")
    if not isinstance(data, dict):
        return SubagentFile(transcript, "unknown", None, f"{meta.name}: not an object")
    kind, tool = data.get("agentType"), data.get("toolUseId")
    return SubagentFile(
        transcript,
        kind if isinstance(kind, str) and kind else "unknown",
        tool if isinstance(tool, str) else None,
    )


def find_session(projects_dir: Path, session_id: str) -> SessionFiles | None:
    """The files of a session; the caller has checked `session_id` against SESSION_ID."""
    try:
        found = sorted(projects_dir.glob(f"*/{session_id}.jsonl"))
    except OSError:
        return None
    if not found:
        return None
    main = found[0]
    try:
        names = sorted((main.parent / session_id / "subagents").glob("agent-*.jsonl"))
    except OSError:
        names = []
    return SessionFiles(main, [_meta(name) for name in names])


def _text_of(message: Any) -> str:
    content = message.get("content") if isinstance(message, dict) else None
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "\n".join(
            item["text"]
            for item in content
            if isinstance(item, dict) and isinstance(item.get("text"), str)
        )
    return ""


def _count(value: object) -> int:
    return value if isinstance(value, int) and not isinstance(value, bool) else 0


def _tokens(usage: dict[str, Any]) -> Tokens:
    return Tokens(
        input=_count(usage.get("input_tokens")),
        cache_creation=_count(usage.get("cache_creation_input_tokens")),
        cache_read=_count(usage.get("cache_read_input_tokens")),
        output=_count(usage.get("output_tokens")),
    )


@dataclass
class _Draft:
    """A request while its lines are read: the last usage wins, tool uses are joined."""

    request_id: str
    attribution_skill: str | None
    model: str
    tokens: Tokens
    tool_use_ids: list[str]


def _line_events(
    line: dict[str, Any], drafts: dict[str, _Draft], events: list[Event | str]
) -> None:
    kind = line.get("type")
    message = line.get("message")
    if kind == "user":
        text = _text_of(message)
        name = _COMMAND_NAME.search(text)
        if name is not None:
            args = _COMMAND_ARGS.search(text)
            events.append(Command(name.group(1).strip(), args.group(1).strip() if args else ""))
        return
    if kind != "assistant" or not isinstance(message, dict):
        return
    content = message.get("content")
    tool_ids: list[str] = []
    for item in content if isinstance(content, list) else []:
        if not isinstance(item, dict) or item.get("type") != "tool_use":
            continue
        ident = item.get("id")
        if isinstance(ident, str):
            tool_ids.append(ident)
        given = item.get("input")
        skill = given.get("skill") if isinstance(given, dict) else None
        if item.get("name") == "Skill" and isinstance(skill, str):
            args = given.get("args") if isinstance(given, dict) else None
            ids = (ident,) if isinstance(ident, str) else ()
            events.append(SkillUse(skill, args if isinstance(args, str) else "", ids))
    rid, usage = line.get("requestId"), message.get("usage")
    if not isinstance(rid, str) or not isinstance(usage, dict):
        return
    attribution = line.get("attributionSkill")
    model = message.get("model")
    draft = drafts.get(rid)
    if draft is None:
        draft = drafts[rid] = _Draft(rid, None, "unknown", Tokens(), [])
        events.append(rid)  # the request stays where its first line was
    if isinstance(attribution, str) and draft.attribution_skill is None:
        draft.attribution_skill = attribution
    draft.model = model if isinstance(model, str) and model else draft.model
    draft.tokens = _tokens(usage)
    draft.tool_use_ids.extend(i for i in tool_ids if i not in draft.tool_use_ids)


def parse_transcript(path: Path) -> Parsed:
    events: list[Event | str] = []
    drafts: dict[str, _Draft] = {}
    problems: list[str] = []
    try:
        with path.open(encoding="utf-8", errors="replace") as handle:
            for number, text in enumerate(handle, 1):
                if not text.strip():
                    continue
                try:
                    line = json.loads(text)
                except (ValueError, RecursionError):
                    problems.append(f"{path.name}:{number}: not JSON")
                    continue
                if isinstance(line, dict):
                    _line_events(line, drafts, events)
    except OSError as exc:
        return Parsed([], [f"{path.name}: {exc.strerror or 'unreadable'}"])
    done: list[Event] = []
    for event in events:
        if isinstance(event, str):
            d = drafts[event]
            done.append(
                Request(
                    d.request_id, d.attribution_skill, d.model, d.tokens, tuple(d.tool_use_ids)
                )
            )
        else:
            done.append(event)
    return Parsed(done, problems)


class TranscriptStore:
    """Parsed files, parsed again only when a file's size or mtime changed."""

    def __init__(self, parse: Callable[[Path], Parsed] = parse_transcript) -> None:
        self._parse = parse
        self._guard = threading.Lock()
        self._items: dict[Path, tuple[tuple[int, int], Parsed]] = {}

    def get(self, path: Path) -> Parsed:
        try:
            st = path.stat()
        except OSError:
            return self._parse(path)  # names the problem; nothing to keep
        key = (st.st_size, st.st_mtime_ns)
        with self._guard:
            hit = self._items.get(path)
            if hit is not None and hit[0] == key:
                return hit[1]
            parsed = self._parse(path)
            self._items[path] = (key, parsed)
            return parsed
