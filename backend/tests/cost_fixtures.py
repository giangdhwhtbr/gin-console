"""Builders of Claude Code transcript lines and files for the cost tests."""

import json
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any


def command(name: str, args: str = "") -> dict[str, Any]:
    text = f"<command-name>{name}</command-name><command-args>{args}</command-args>"
    return {"type": "user", "message": {"role": "user", "content": text}}


def skill(name: str, args: str = "", tool_id: str = "toolu_s") -> dict[str, Any]:
    given = {"skill": name, "args": args}
    use = {"type": "tool_use", "id": tool_id, "name": "Skill", "input": given}
    return {"type": "assistant", "message": {"role": "assistant", "content": [use]}}


def request(
    rid: str,
    *,
    skill: str | None = None,
    model: str = "claude-opus-5-5",
    input: int = 1,
    cache_creation: int = 0,
    cache_read: int = 0,
    output: int = 1,
    tool_ids: Sequence[str] = (),
) -> dict[str, Any]:
    usage = {
        "input_tokens": input,
        "cache_creation_input_tokens": cache_creation,
        "cache_read_input_tokens": cache_read,
        "output_tokens": output,
    }
    content = [{"type": "tool_use", "id": t, "name": "Task", "input": {}} for t in tool_ids]
    line: dict[str, Any] = {
        "type": "assistant",
        "requestId": rid,
        "message": {"role": "assistant", "model": model, "usage": usage, "content": content},
    }
    if skill is not None:
        line["attributionSkill"] = skill
    return line


def _write(path: Path, lines: Sequence[dict[str, Any] | str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = "".join((ln if isinstance(ln, str) else json.dumps(ln)) + "\n" for ln in lines)
    path.write_text(text, encoding="utf-8")


def write_session(
    root: Path,
    folder: str,
    session_id: str,
    lines: Sequence[dict[str, Any] | str],
    subagents: Mapping[str, tuple[dict[str, Any], Sequence[dict[str, Any] | str]]] = {},
) -> Path:
    """`<root>/<folder>/<id>.jsonl` and, per subagent name, `<id>/subagents/agent-<name>.jsonl`
    with its `.meta.json`; a str line is written raw."""
    main = root / folder / f"{session_id}.jsonl"
    _write(main, lines)
    for name, (meta, sub_lines) in subagents.items():
        base = root / folder / session_id / "subagents"
        _write(base / f"agent-{name}.jsonl", sub_lines)
        (base / f"agent-{name}.meta.json").write_text(json.dumps(meta), encoding="utf-8")
    return main
