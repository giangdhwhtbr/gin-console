"""The sessions bound to an epic, from `gin state` (REQ-COST-001)."""

from collections.abc import Callable
from pathlib import Path
from typing import Any

from gin_console.projects.collect import CollectError, run_json


class CostError(Exception):
    """`gin state` failed or printed what the console cannot read; the message is shown."""


SessionsRunner = Callable[[Path, str], list[str]]


def parse_sessions(data: Any) -> list[str]:
    """`session_id` of each entry of `sessions`, in order; none when the key is absent."""
    if not isinstance(data, dict):
        raise CostError("gin: unexpected output (not an object)")
    sessions = data.get("sessions")
    if sessions is None:
        return []
    if not isinstance(sessions, list):
        raise CostError("gin: unexpected output (sessions is not a list)")
    ids: list[str] = []
    for entry in sessions:
        ident = entry.get("session_id") if isinstance(entry, dict) else None
        if not isinstance(ident, str):
            raise CostError("gin: unexpected output (a session has no session_id)")
        ids.append(ident)
    return ids


def collect_epic_sessions(path: Path, epic: str) -> list[str]:
    cmd = ["gin", "state", "--workflow-id", epic, "--format", "json"]
    try:
        data = run_json(cmd, path, json_on_failure=True)
    except CollectError as exc:
        raise CostError(str(exc)) from None
    return parse_sessions(data)
