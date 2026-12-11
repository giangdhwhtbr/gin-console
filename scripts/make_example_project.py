#!/usr/bin/env python3
"""Build a gin-console example project with sample beads, for testing and demos.

The project gets a real Beads database (`bd init` + `bd import`) and a minimal
gin-workflow config, so every page works on it: Beads, My work, Milestones (Gantt,
forecast), Reports (Status, Team, Delivery, Velocity, Rework). Dates are relative
to today, so the charts always show recent work. Running it again rebuilds the project.

    python3 scripts/make_example_project.py            # writes examples/example-project
    python3 scripts/make_example_project.py --out DIR --today 2026-11-12

Then add it to ~/.config/gin-console/config.yaml:

    projects:
      - name: example
        path: <absolute path printed by this script>

Needs `bd` (Beads) on PATH; `gin` is only used by the final check when present.
"""

from __future__ import annotations

import argparse
import json
import os
import random
import shutil
import subprocess
import tempfile
from collections import Counter
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

PREFIX = "ex"
MEMBERS = ["ann", "bao", "chi", "dung"]
OWNER = "lead@example.com"
REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = REPO_ROOT / "examples" / "example-project"

Row = dict[str, Any]


# ---------- dates ----------
def workday(d: date, back: bool = False) -> date:
    """The nearest Monday-to-Friday day, forward (or backward)."""
    while d.weekday() >= 5:
        d += timedelta(days=-1 if back else 1)
    return d


def stamp(d: date, hour: int = 10) -> str:
    return datetime(d.year, d.month, d.day, hour, 0, tzinfo=UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def points_meta(n: int, reason: str, when: date, stage: str = "roadmap") -> dict[str, Any]:
    """Epic metadata as `gin milestone points` writes it: points, reason and one history entry."""
    return {
        "points": n,
        "points_reason": reason,
        "points_history": [
            {"from": None, "to": n, "stage": stage, "at": stamp(when, 11), "actor": "lead"}
        ],
    }


# ---------- builders ----------
class Project:
    def __init__(self, today: date, seed: int) -> None:
        self.today = today
        self.rng = random.Random(seed)
        self.rows: list[Row] = []
        self.counter: Counter[str] = Counter()

    def add(self, ident: str, title: str, issue_type: str, created: date, **extra: Any) -> Row:
        row: Row = {
            "id": ident,
            "title": title,
            "description": extra.pop(
                "description", f"Sample {issue_type} for the gin-console example project."
            ),
            "issue_type": issue_type,
            "status": extra.pop("status", "open"),
            "priority": extra.pop("priority", 2),
            "owner": OWNER,
            "created_by": "lead",
            "created_at": stamp(created, 9),
            "updated_at": stamp(created, 9),
        }
        parent = extra.pop("parent", None)
        deps: list[Row] = []
        if parent:
            deps.append(self.dep(ident, parent, "parent-child", created))
        for target, kind in extra.pop("deps", []):
            deps.append(self.dep(ident, target, kind, created))
        if deps:
            row["dependencies"] = deps
        row.update({k: v for k, v in extra.items() if v is not None})
        self.rows.append(row)
        return row

    @staticmethod
    def dep(issue: str, target: str, kind: str, when: date) -> Row:
        return {
            "issue_id": issue,
            "depends_on_id": target,
            "type": kind,
            "created_at": stamp(when, 9),
            "created_by": "lead",
            "metadata": "{}",
        }

    def child_id(self, parent: str) -> str:
        self.counter[parent] += 1
        return f"{parent}.{self.counter[parent]}"

    def task(
        self,
        parent: str,
        title: str,
        status: str,
        *,
        start: date,
        end: date,
        assignee: str | None = "auto",
        issue_type: str = "task",
        labels: list[str] | None = None,
        **extra: Any,
    ) -> Row:
        """A child bead with its times between `start` and `end`; a closed one closes there."""
        ident = self.child_id(parent)
        who = self.rng.choice(MEMBERS) if assignee == "auto" else assignee
        span = max((end - start).days, 1)
        created = start - timedelta(days=self.rng.randint(1, 4))
        fields: Row = {
            "status": status,
            "parent": parent,
            "assignee": who,
            "labels": labels,
            "priority": self.rng.choice([1, 2, 2, 3]),
        }
        if status in ("in_progress", "closed", "blocked"):
            began = workday(start + timedelta(days=self.rng.randint(0, max(span - 3, 0))))
            fields["started_at"] = stamp(min(began, self.today), 11)
        if status == "closed":
            began_on = date.fromisoformat(fields["started_at"][:10])
            done = workday(began_on + timedelta(days=self.rng.randint(0, 4)), back=False)
            done = min(done, end, self.today)
            done = max(done, began_on)
            fields["closed_at"] = stamp(done, 16)
            fields["updated_at"] = stamp(done, 16)
            fields["close_reason"] = "Done"
        elif status == "in_progress":
            fields["updated_at"] = stamp(min(self.today, start + timedelta(days=span)), 12)
        fields.update(extra)
        return self.add(ident, title, issue_type, created, **fields)


# ---------- the story ----------
TITLES = [
    "Design API contract",
    "Add database migration",
    "Build list endpoint",
    "Wire UI table",
    "Empty and error states",
    "Keyboard navigation",
    "Mobile layout",
    "Write unit tests",
    "Write e2e test",
    "Docs update",
    "Fix rounding bug",
    "Cache invalidation",
    "Accessibility pass",
    "Loading skeleton",
    "Analytics events",
]


def build(today: date, seed: int = 7) -> list[Row]:
    p = Project(today, seed)

    def p_id(suffix: str) -> str:
        return f"{PREFIX}-{suffix}"

    # Milestones: three closed (for Across milestones trend), one active, one planned.
    m0a_start, m0a_end = (
        workday(today - timedelta(days=95)),
        workday(today - timedelta(days=74), back=True),
    )
    m0a_closed = workday(m0a_end - timedelta(days=1), back=True)
    m0b_start, m0b_end = (
        workday(today - timedelta(days=70)),
        workday(today - timedelta(days=49), back=True),
    )
    m0b_closed = workday(m0b_end, back=True)
    m1_start, m1_end = (
        workday(today - timedelta(days=45)),
        workday(today - timedelta(days=24), back=True),
    )
    m1_closed = workday(m1_end + timedelta(days=3))
    late = sum(
        (m1_end + timedelta(days=n)).weekday() < 5 for n in range(1, (m1_closed - m1_end).days + 1)
    )
    m2_start, m2_end = (
        workday(today - timedelta(days=10)),
        workday(today + timedelta(days=11), back=True),
    )
    m3_start, m3_end = (
        workday(today + timedelta(days=14)),
        workday(today + timedelta(days=35), back=True),
    )
    p.add(
        p_id("m0a"),
        "Foundation & auth",
        "milestone",
        m0a_start - timedelta(days=7),
        status="closed",
        metadata={
            "start": m0a_start.isoformat(),
            "end": m0a_end.isoformat(),
            "kickoff": m0a_start.isoformat(),
            "committed_points": 8,
            "planned_days_per_point": 2.0,
        },
        closed_at=stamp(m0a_closed, 17),
        updated_at=stamp(m0a_closed, 17),
        close_reason="Finished on time",
    )
    p.add(
        p_id("m0b"),
        "Catalogue & search",
        "milestone",
        m0b_start - timedelta(days=7),
        status="closed",
        metadata={
            "start": m0b_start.isoformat(),
            "end": m0b_end.isoformat(),
            "kickoff": m0b_start.isoformat(),
            "committed_points": 11,
            "planned_days_per_point": 2.0,
        },
        closed_at=stamp(m0b_closed, 17),
        updated_at=stamp(m0b_closed, 17),
        close_reason="Finished on time",
    )
    p.add(
        p_id("m1"),
        "Onboarding revamp",
        "milestone",
        m1_start - timedelta(days=7),
        status="closed",
        metadata={
            "start": m1_start.isoformat(),
            "end": m1_end.isoformat(),
            "kickoff": m1_start.isoformat(),
            "committed_points": 13,
            "planned_days_per_point": 2.0,
        },
        closed_at=stamp(m1_closed, 17),
        updated_at=stamp(m1_closed, 17),
        close_reason=f"Finished {late} working days late",
    )
    p.add(
        p_id("m2"),
        "Checkout v2",
        "milestone",
        m2_start - timedelta(days=7),
        metadata={
            "start": m2_start.isoformat(),
            "end": m2_end.isoformat(),
            "kickoff": m2_start.isoformat(),
            "committed_points": 24,
            "planned_days_per_point": 2.0,
        },
    )
    p.add(
        p_id("m3"),
        "Mobile parity",
        "milestone",
        today - timedelta(days=3),
        metadata={"start": m3_start.isoformat(), "end": m3_end.isoformat()},
    )

    def epic(ident: str, title: str, milestone: str | None, created: date, **extra: Any) -> Row:
        return p.add(
            p_id(ident),
            title,
            "epic",
            created,
            parent=p_id(milestone) if milestone else None,
            **extra,
        )

    # m0a & m0b: earlier closed milestones with pointed closed epics for Across milestones trend.
    e01_end = workday(m0a_start + timedelta(days=11), back=True)
    e03_end = workday(m0b_start + timedelta(days=13), back=True)
    for m_id, m_start, sprint, specs in (
        (
            "m0a",
            m0a_start,
            "sprint:s11",
            (
                ("e01", "User auth", 5, m0a_start, e01_end, "ann", 4),
                (
                    "e02",
                    "Session store",
                    3,
                    workday(e01_end + timedelta(days=1)),
                    m0a_closed,
                    "bao",
                    3,
                ),
            ),
        ),
        (
            "m0b",
            m0b_start,
            "sprint:s12",
            (
                ("e03", "Product catalogue", 8, m0b_start, e03_end, "chi", 5),
                (
                    "e04",
                    "Quick search",
                    3,
                    workday(e03_end + timedelta(days=1)),
                    m0b_closed,
                    "dung",
                    3,
                ),
            ),
        ),
    ):
        for ident, title, pts, e_start, e_end, owner, n_tasks in specs:
            e = epic(
                ident,
                title,
                m_id,
                m_start - timedelta(days=5),
                status="closed",
                priority=1,
                labels=["roadmap", sprint],
                metadata=points_meta(
                    pts,
                    f"{pts} points: scored at planning",
                    m_start - timedelta(days=4),
                ),
                assignee=owner,
                started_at=stamp(e_start),
                closed_at=stamp(e_end, 16),
                updated_at=stamp(e_end, 16),
            )
            for title_ in p.rng.sample(TITLES, n_tasks):
                p.task(e["id"], title_, "closed", start=e_start, end=e_end)

    # m1: closed milestone, everything done (some closed after its end date).
    # e1 runs first and e2 after it, so each closed epic measures its own days per point.
    e1_end = workday(m1_start + timedelta(days=13), back=True)
    for ident, title, pts, e_start, e_end in (
        ("e1", "Signup flow", 5, m1_start, e1_end),
        ("e2", "Welcome tour", 3, workday(e1_end + timedelta(days=1)), m1_closed),
    ):
        e = epic(
            ident,
            title,
            "m1",
            m1_start - timedelta(days=5),
            status="closed",
            priority=1,
            labels=["roadmap", "sprint:s13"],
            metadata=points_meta(
                pts,
                f"{pts} points: scored at planning",
                m1_start - timedelta(days=4),
            ),
            assignee="ann",
            started_at=stamp(e_start),
            closed_at=stamp(e_end, 16),
            updated_at=stamp(e_end, 16),
        )
        for title_ in p.rng.sample(TITLES, 7):
            p.task(e["id"], title_, "closed", start=e_start, end=e_end)

    # m2: active milestone with every kind of epic.
    reest_day = min(workday(m2_start + timedelta(days=3)), today)
    e3 = epic(
        "e3",
        "Payment page",
        "m2",
        m2_start - timedelta(days=4),
        status="in_progress",
        priority=1,
        labels=["roadmap", "sprint:s15"],
        metadata={
            "points": 8,
            "points_reason": "Two forms, card validation and a 3-D Secure redirect",
            # Stored as JSON text, as `bd` stores it, with a re-estimate after kickoff.
            "points_history": json.dumps(
                [
                    {
                        "from": None,
                        "to": 5,
                        "stage": "roadmap",
                        "at": stamp(m2_start - timedelta(days=3), 11),
                        "actor": "lead",
                    },
                    {
                        "from": 5,
                        "to": 8,
                        "stage": "plan",
                        "at": stamp(reest_day, 14),
                        "actor": "bao",
                    },
                ]
            ),
        },
        assignee="bao",
        started_at=stamp(m2_start),
        description=(
            "Sample epic for the gin-console example project.\n"
            "Capabilities: checkout, ui\n"
            "Complexity: medium (payment and address forms)"
        ),
    )
    statuses = ["closed"] * 5 + ["in_progress"] * 2 + ["blocked", "open", "open"]
    tasks3 = [
        p.task(e3["id"], t, s, start=m2_start, end=today, labels=[f"req:REQ-CHECKOUT-00{n}"])
        for n, (t, s) in enumerate(
            zip(p.rng.sample(TITLES, len(statuses)), statuses, strict=True), 1
        )
    ]
    blocker = next(t for t in tasks3 if t["status"] == "open")
    blocked = next(t for t in tasks3 if t["status"] == "blocked")
    blocked.setdefault("dependencies", []).append(
        p.dep(blocked["id"], blocker["id"], "blocks", m2_start)
    )
    bug = p.task(
        e3["id"],
        "Bug: total shows NaN for empty cart",
        "open",
        start=m2_start,
        end=today,
        issue_type="bug",
        priority=0,
        assignee="chi",
    )
    bug["dependencies"].append(p.dep(bug["id"], tasks3[0]["id"], "discovered-from", m2_start))
    # Bug created after kickoff under a track (appears in Status changes as bug_added).
    bug_day = min(workday(m2_start + timedelta(days=5)), today)
    p.add(
        p.child_id(tasks3[0]["id"]),
        "Bug: 3-D Secure callback drops coupon code",
        "bug",
        bug_day,
        parent=tasks3[0]["id"],
        priority=1,
        assignee="bao",
    )
    tasks3[1]["comments"] = [
        {
            "id": "ex-c1",
            "issue_id": tasks3[1]["id"],
            "author": "bao",
            "created_at": stamp(m2_start + timedelta(days=1), 14),
            "text": "The button stays disabled until the card is valid. **Agreed** with design.",
        },
        {
            "id": "ex-c2",
            "issue_id": tasks3[1]["id"],
            "author": "ann",
            "created_at": stamp(m2_start + timedelta(days=2), 9),
            "text": "Done in the last commit; see `CheckoutButton.tsx`.",
        },
    ]

    e4 = epic(
        "e4",
        "Address book",
        "m2",
        m2_start - timedelta(days=3),
        status="in_progress",
        estimated_minutes=480 * 5,
        labels=["roadmap", "sprint:s15"],
        assignee="chi",
        started_at=stamp(m2_start),
    )
    for n, (t, s) in enumerate(
        zip(
            p.rng.sample(TITLES, 5),
            ["closed", "closed", "in_progress", "open", "open"],
            strict=True,
        ),
        1,
    ):
        p.task(e4["id"], t, s, start=m2_start, end=today, labels=[f"req:REQ-UI-00{n}"])
    p.task(
        e4["id"],
        "Capture the legacy address form",
        "closed",
        start=m2_start - timedelta(days=6),
        end=m2_start,
        labels=["prep", "prep:capture"],
        assignee="chi",
    )

    # Epics assigned but not yet split into tasks (they count in the Team tab).
    epic(
        "e5",
        "Gift cards",
        "m2",
        m2_start - timedelta(days=3),
        assignee="dung",
        labels=["roadmap"],
        metadata={
            **points_meta(
                3,
                "Known pattern from the voucher code",
                m2_start - timedelta(days=2),
            ),
            # spilled out of ex-m1 into ex-m2 before ex-m2 kick-off
            "milestone_moves": [
                {
                    "from": p_id("m1"),
                    "to": p_id("m2"),
                    "at": stamp(m1_closed, 15),
                    "actor": "lead",
                }
            ],
        },
    )
    epic(
        "e6",
        "Saved payment methods",
        "m2",
        today - timedelta(days=5),
        assignee="dung",
        labels=["roadmap"],
    )
    epic(
        "e7",
        "Order history export",
        "m2",
        today - timedelta(days=4),
        assignee="ann",
        status="in_progress",
        started_at=stamp(today - timedelta(days=2)),
        labels=["roadmap"],
        metadata={
            **points_meta(3, "CSV export of the order list", today - timedelta(days=4)),
            # moved into ex-m2 after its kick-off, so the milestone's added_points is 3
            "milestone_moves": [
                {
                    "from": None,
                    "to": p_id("m2"),
                    "at": stamp(today - timedelta(days=4), 12),
                    "actor": "lead",
                }
            ],
        },
    )

    # An epic whose only children are prep tasks.
    e8 = epic(
        "e8",
        "Loyalty points",
        "m2",
        today - timedelta(days=7),
        assignee="bao",
        labels=["roadmap", "kind:technical"],
    )
    p.task(
        e8["id"],
        "Mockup the points widget",
        "open",
        start=today,
        end=today,
        labels=["prep", "prep:mockup"],
        assignee="bao",
    )
    p.task(
        e8["id"],
        "Spike: points ledger storage",
        "closed",
        start=today - timedelta(days=5),
        end=today,
        labels=["prep", "prep:spike"],
        assignee="bao",
    )

    # Status report extras in ex-m2:
    # 1) Epic created without points and estimated after kickoff (changes: estimated).
    est_day = min(workday(m2_start + timedelta(days=4)), today)
    epic(
        "e19",
        "Promo codes",
        "m2",
        m2_start - timedelta(days=2),
        assignee="chi",
        labels=["roadmap"],
        metadata={
            "points": 3,
            "points_reason": "Discount rules and redemption cap",
            "points_history": [
                {
                    "from": None,
                    "to": 3,
                    "stage": "plan",
                    "at": stamp(est_day, 10),
                    "actor": "chi",
                }
            ],
        },
    )
    # 2) Closed pointed epic with 4 unassigned closed tracks (>= 20% of closed scope unassigned,
    #    and gives ex-m2 real Points delivered + Estimate accuracy).
    e20_done = min(workday(m2_start + timedelta(days=5)), today)
    e20 = epic(
        "e20",
        "Cart summary",
        "m2",
        m2_start - timedelta(days=4),
        status="closed",
        assignee="ann",
        labels=["roadmap", "sprint:s15"],
        started_at=stamp(m2_start),
        closed_at=stamp(e20_done, 16),
        updated_at=stamp(e20_done, 16),
        metadata=points_meta(3, "Totals and tax line", m2_start - timedelta(days=3)),
    )
    for title_ in (
        "Subtotal rounding",
        "Tax line item",
        "Shipping estimate row",
        "Empty cart summary state",
    ):
        p.task(e20["id"], title_, "closed", start=m2_start, end=e20_done, assignee=None)
    # 3) Blocked chain: chain_tail waits on chain_mid which is itself blocked by chain_root.
    chain_dep_day = m2_start - timedelta(days=2)
    chain_root = p.task(
        e3["id"],
        "Approve merchant gateway credentials",
        "open",
        start=m2_start,
        end=today,
        assignee="ann",
    )
    chain_mid = p.task(
        e3["id"],
        "Configure live payment webhook",
        "blocked",
        start=m2_start,
        end=today,
        assignee="bao",
    )
    chain_mid.setdefault("dependencies", []).append(
        p.dep(chain_mid["id"], chain_root["id"], "blocks", chain_dep_day)
    )
    chain_tail = p.task(
        e3["id"],
        "Run live checkout smoke test",
        "blocked",
        start=m2_start,
        end=today,
        assignee="chi",
    )
    chain_tail.setdefault("dependencies", []).append(
        p.dep(chain_tail["id"], chain_mid["id"], "blocks", chain_dep_day)
    )

    # m3: planned milestone, work not started.
    e9 = epic(
        "e9",
        "Mobile checkout",
        "m3",
        today - timedelta(days=3),
        labels=["roadmap"],
        metadata={
            **points_meta(5, "Reuse the web flow, new native inputs", today - timedelta(days=2)),
            # moved out of active ex-m2 into ex-m3 after ex-m2 kick-off
            "milestone_moves": [
                {
                    "from": p_id("m2"),
                    "to": p_id("m3"),
                    "at": stamp(today - timedelta(days=3), 11),
                    "actor": "lead",
                }
            ],
        },
    )
    for t in p.rng.sample(TITLES, 4):
        p.task(e9["id"], t, "open", start=today, end=today, assignee=None)
    epic("e10", "Mobile push notifications", "m3", today - timedelta(days=2), labels=["roadmap"])

    # Outside milestones: an epic with work (spilled out of ex-m1 to unassigned), and stray beads.
    e11 = epic(
        "e11",
        "Tech debt",
        None,
        today - timedelta(days=30),
        labels=["kind:parity"],
        status="in_progress",
        started_at=stamp(today - timedelta(days=20)),
        metadata={
            **points_meta(2, "Cleanup deferred at ex-m1 close", m1_start - timedelta(days=1)),
            "milestone_moves": [
                {
                    "from": p_id("m1"),
                    "to": None,
                    "at": stamp(m1_closed, 16),
                    "actor": "lead",
                }
            ],
        },
    )
    for t, s in zip(
        p.rng.sample(TITLES, 6),
        ["closed", "closed", "closed", "deferred", "open", "in_progress"],
        strict=True,
    ):
        p.task(
            e11["id"],
            t,
            s,
            start=today - timedelta(days=20),
            end=today,
            assignee=p.rng.choice([*MEMBERS, None]),
        )
    p.add(
        p_id("t1"),
        "Investigate flaky CI job",
        "chore",
        today - timedelta(days=3),
        assignee=None,
        priority=3,
    )
    p.add(
        p_id("t2"),
        "Bug: date picker ignores locale",
        "bug",
        today - timedelta(days=1),
        assignee="chi",
        priority=1,
    )
    definitions_block(p, epic, today, m2_start)
    lanes_block(p, epic, today, m2_start)
    strung_block(p, epic, today, m2_start)
    long_text(p, today, m2_start, p_id("m2"), m3_end)
    # Quality: two bugs found after a closed task shipped (`discovered-from`).
    recent = sorted(
        (r for r in p.rows if r["status"] == "closed" and r.get("issue_type") == "task"),
        key=lambda r: r["closed_at"],
    )[-4:]
    for n, src in enumerate(recent[:2], 1):
        p.add(
            p_id(f"qb{n}"),
            f"Bug: regression after {src['title'].lower()}",
            "bug",
            today - timedelta(days=n + 1),
            assignee=src.get("assignee"),
            deps=[(src["id"], "discovered-from")],
        )
    return p.rows


def reopen_lines(rows: list[Row], today: date) -> str:
    """About five `reopened` field changes for closed tasks closed in the last 28 days."""
    closed = [
        r
        for r in rows
        if r["status"] == "closed"
        and r.get("issue_type") == "task"
        and r.get("assignee")
        and date.fromisoformat(r["closed_at"][:10]) >= today - timedelta(days=28)
    ]
    out = ""
    for n, r in enumerate(closed[:5], 1):
        when = date.fromisoformat(r["closed_at"][:10]) + timedelta(days=1)
        out += json.dumps(
            {
                "id": f"int-{n}",
                "kind": "field_change",
                "created_at": stamp(min(when, today), 14),
                "actor": r["assignee"],
                "issue_id": r["id"],
                "extra": {
                    "field": "status",
                    "old_value": "closed",
                    "new_value": "open",
                    "reason": "reopened",
                },
            }
        ) + "\n"
    return out


def definitions_block(p: Project, epic: Callable[..., Row], today: date, m2_start: date) -> None:
    """Cases for the one set of definitions (blocked, assignee, owner, late milestone)."""
    saved, p.rng = p.rng, random.Random(21)
    try:
        # Late forecast: more points than the days left to ex-m2's end allow.
        epic(
            "e13",
            "Multi-currency pricing",
            "m2",
            m2_start - timedelta(days=1),
            labels=["roadmap"],
            assignee="dung",
            metadata=points_meta(21, "New pricing engine and rounding rules", m2_start),
        )
        # A task marked blocked, with no blocker.
        p.task(
            f"{PREFIX}-e4", "Waiting on legal review", "blocked", start=m2_start, end=today,
            assignee="chi",
        )
        # An in-progress task held by an open task.
        holder = p.task(
            f"{PREFIX}-e4", "Choose the address provider", "open", start=m2_start, end=today,
            assignee="chi",
        )
        moving = p.task(
            f"{PREFIX}-e4", "Integrate the address provider", "in_progress", start=m2_start,
            end=today, assignee="chi",
        )
        moving["dependencies"].append(p.dep(moving["id"], holder["id"], "blocks", m2_start))
        # An open epic blocked by an open bead, with one open child.
        gate = epic("e14", "Refund flow", "m2", today - timedelta(days=2), labels=["roadmap"])
        gate["dependencies"].append(p.dep(gate["id"], holder["id"], "blocks", today))
        p.task(gate["id"], "Refund API", "open", start=today, end=today, assignee="bao")
        # Assignee spelled as a handle and as an email.
        p.task(
            f"{PREFIX}-e4", "Assigned by handle", "open", start=today, end=today,
            assignee="giangdhwhtbr",
        )
        p.task(
            f"{PREFIX}-e4", "Assigned by email", "open", start=today, end=today,
            assignee="giangdhwhtbr@gmail.com",
        )
        # An owner and no assignee.
        p.task(
            f"{PREFIX}-e4", "Owner only, nobody assigned", "open", start=today, end=today,
            assignee=None,
        )
    finally:
        p.rng = saved


# Long titles, ids, names and labels, to catch layout problems in every view.
LONG_MEMBER = "nguyen.thi.thanh.huong.payments-team@example-company.com.vn"
LONG_URL = "https://payments.example.com/api/v3/settlements/reconciliation/reports/daily"
LONG_TOKEN = "PaymentReconciliationServiceTimeoutExceptionHandlerFactoryProviderBean"
LONG_TITLES = [
    f"Handle {LONG_TOKEN} in the worker",
    "Xử lý đối soát giao dịch thanh toán đa tiền tệ khi nhà cung cấp trả về mã lỗi không xác định",
    f"Document {LONG_URL}?currency=VND",
    "Retry failed webhooks with exponential backoff, jitter, a dead letter queue, alerting, a "
    "manual replay screen for support, and an audit trail that finance can export each month",
    "Ok",
]
LONG_DESCRIPTION = "\n".join(
    [
        "Move every checkout payment to the new provider.",
        "",
        "| Currency | Old gateway fee | New gateway fee | Settlement delay | Reconciliation file |",
        "|---|---|---|---|---|",
        "| VND | 2.2% | 1.6% | T+2 | settlement_report_vnd_daily_reconciliation_2026_11_15.csv |",
        "| USD | 2.9% + 0.30 | 2.4% + 0.25 | T+1 | settlement_report_usd_daily_2026_11_15.csv |",
        "",
        "```",
        f"curl -X POST {LONG_URL} -H 'Authorization: Bearer <token>' "
        + """-d '{"currency":"VND","provider":"new-gateway"}'""",
        "```",
        "",
        "See https://wiki.example.com/payments/migration/2026/checkout-v2/provider-switch-runbook",
    ]
)


def lanes_block(p: Project, epic: Callable[..., Row], today: date, m2_start: date) -> None:
    """Epic e12: tracks in lanes, two claims and two merge gates (one open, one merged)."""
    # A private random sequence, so the rows after this block keep their values.
    saved, p.rng = p.rng, random.Random(12)
    try:
        plan = f".planning/plans/{(today - timedelta(days=3)).isoformat()}-team-checkout.md"
        start = m2_start
        e12 = epic(
            "e12",
            "Team checkout",
            "m2",
            m2_start - timedelta(days=2),
            status="in_progress",
            labels=["roadmap", "kind:capability"],
            started_at=stamp(m2_start),
        )

        def claim(holder: str, expires: date, hour: int) -> dict[str, Any]:
            return {
                "claim": {
                    "holder": holder,
                    "expires_at": f"{expires.isoformat()}T{hour:02d}:00:00Z",
                }
            }

        def track(
            n: int, title: str, lane: str | None, status: str, who: str | None, **extra: Any
        ) -> Row:
            text = f"Plan: {plan}, Track {n}" + (f"\nLane: {lane}" if lane else "")
            labels = [f"lane:{lane}"] if lane else []
            return p.task(
                e12["id"],
                title,
                status,
                start=start,
                end=today,
                assignee=who,
                labels=[*labels, f"track:{n}"],
                description=text,
                **extra,
            )

        def blocked_by(row: Row, blocker: Row) -> None:
            row.setdefault("dependencies", []).append(
                p.dep(row["id"], blocker["id"], "blocks", start)
            )

        t1 = track(1, "Order API", "be", "closed", "ann")
        t2 = track(
            2,
            "Payment API",
            "be",
            "in_progress",
            "ann",
            metadata=claim("ann@example.com", today + timedelta(days=1), 16),
        )
        blocked_by(t2, t1)
        track(3, "Checkout page", "fe", "closed", "bao")
        t4 = track(4, "End-to-end checkout QA", "qa", "open", None)
        t5 = track(5, "Deploy pipeline", "infra", "closed", "chi")
        t6 = track(
            6,
            "Monitoring",
            "infra",
            "open",
            "chi",
            metadata=claim("chi@example.com", today - timedelta(days=1), 9),
        )
        blocked_by(t6, t5)
        track(7, "Release notes", None, "open", "dung")
        track(8, "Old checkout cleanup", None, "closed", "dung")
        done = stamp(min(start + timedelta(days=2), today), 16)
        gates = (
            p.add(p.child_id(e12["id"]), f"external: {plan}#2", "task", start, parent=e12["id"]),
            p.add(
                f"{PREFIX}-g3",
                f"external: {plan}#3",
                "task",
                start,
                status="closed",
                closed_at=done,
                updated_at=done,
                close_reason="Merged",
                metadata={"merge_commit": "3f2c1ab"},
            ),
        )
        for gate in gates:
            blocked_by(t4, gate)
    finally:
        p.rng = saved


def strung_block(p: Project, epic: Callable[..., Row], today: date, m2_start: date) -> None:
    """Cases of the strand check: long and short strands, a lane of 13, a P1 bug, warnings."""
    saved, p.rng = p.rng, random.Random(33)
    try:
        far = today - timedelta(days=20)

        def strand(ident: str, title: str, statuses: list[str], lane: str | None = None) -> Row:
            e = epic(
                ident, title, None, far, status="in_progress", labels=["roadmap"], assignee="ann",
                started_at=stamp(far),
            )
            for n, status in enumerate(statuses, 1):
                p.task(
                    e["id"], f"{title} track {n}", status, start=far, end=today,
                    assignee=p.rng.choice(MEMBERS),
                    labels=[f"track:{n}", *([f"lane:{lane}"] if lane else [])],
                    description=f"Plan: .planning/plans/strung.md, Track {n}"
                    + (f"\nLane: {lane}" if lane else ""),
                )
            return e

        strand(
            "e15", "Catalogue import",
            ["closed"] * 11 + ["in_progress"] + ["open"] * 6 + ["deferred"],
        )
        strand(
            "e16", "Search filters",
            ["closed"] * 2 + ["in_progress", "blocked"] + ["open"] * 3,
        )
        strand("e18", "Backend lane", ["closed"] * 11 + ["in_progress", "open"], lane="be")
        p.add(
            f"{PREFIX}-t3", "Bug: filter chips overlap on narrow screens", "bug",
            today - timedelta(days=2), assignee="bao", priority=1,
            labels=["area:ui", "lane:fe"],
        )
        # Warnings for the Gantt: overflow, open_bugs and late (an active milestone has no spec_due)
        e17 = epic(
            "e17", "Inventory sync", "m2", m2_start - timedelta(days=1), status="in_progress",
            labels=["roadmap"], assignee="chi", started_at=stamp(m2_start),
            estimated_minutes=480 * 30,
        )
        p.task(e17["id"], "Sync worker", "open", start=today, end=today, assignee="chi")
        p.add(
            f"{PREFIX}-qb3", "Bug: stock count drifts", "bug", today - timedelta(days=1),
            assignee="chi", deps=[(e17["id"], "discovered-from")],
        )
    finally:
        p.rng = saved


def long_text(p: Project, today: date, start: date, milestone: str, after: date) -> None:
    epic = p.add(
        f"{PREFIX}-payments-provider-migration-and-reconciliation-2026",
        "Migrate every checkout payment to the new provider, reconcile settlements across "
        "currencies, and retire the legacy gateway without downtime",
        "epic",
        start - timedelta(days=4),
        parent=milestone,
        status="in_progress",
        assignee=LONG_MEMBER,
        priority=1,
        metadata=points_meta(
            13,
            "Several providers, currencies and a cut-over plan",
            start - timedelta(days=3),
        ),
        started_at=stamp(start),
        labels=[
            "roadmap",
            "sprint:s15",
            "area:payments-reconciliation-service",
            "domain:multi-currency-settlement",
            "risk:high-regulatory-review",
            "team:checkout-platform-squad",
        ],
        description=LONG_DESCRIPTION,
    )
    statuses = ["closed", "in_progress", "open", "blocked", "closed"]
    tasks = [
        p.task(
            epic["id"],
            title,
            status,
            start=start,
            end=today,
            assignee=LONG_MEMBER if i % 2 == 0 else "bao",
            labels=["area:payments-reconciliation-service", "needs:security-review"],
        )
        for i, (title, status) in enumerate(zip(LONG_TITLES, statuses, strict=True))
    ]
    tasks[0]["comments"] = [
        {
            "id": "ex-c3",
            "issue_id": tasks[0]["id"],
            "author": LONG_MEMBER,
            "created_at": stamp(start + timedelta(days=1), 15),
            "text": "Stack trace: com.example.payments.reconciliation.SettlementWorker"
            f".handleTimeout(SettlementWorker.java:418) caused by {LONG_TOKEN}",
        }
    ]
    p.task(
        epic["id"],
        "Capture the legacy gateway's settlement export format, field by field, with samples",
        "open",
        start=today,
        end=today,
        labels=["prep", "prep:capture"],
        assignee=LONG_MEMBER,
    )
    # Three levels under the epic: long ids such as ex-payments-...-2026.2.1.1
    sub = p.task(
        tasks[1]["id"],
        "Split the settlement worker into fetch and match",
        "open",
        start=today,
        end=today,
        assignee="chi",
    )
    p.task(
        sub["id"],
        "Match settlements by provider reference, then by amount and date",
        "open",
        start=today,
        end=today,
        assignee=None,
    )
    m_start, m_end = (
        workday(after + timedelta(days=7)),
        workday(after + timedelta(days=28), back=True),
    )
    p.add(
        f"{PREFIX}-m4",
        "Platform hardening: performance budgets, an accessibility audit, and "
        "observability for every critical journey",
        "milestone",
        today - timedelta(days=1),
        metadata={"start": m_start.isoformat(), "end": m_end.isoformat()},
    )


# ---------- writing ----------
WORKFLOW_CONFIG = "providers:\n  task_tracking: beads\n"
# Written into every project this script builds; only such a folder is ever replaced.
MARKER = Path(".agent-workflow") / "example-project"


def run(cmd: list[str], cwd: Path) -> str:
    # Drop Beads environment overrides so `bd` only ever touches the folder it runs in.
    env = {k: v for k, v in os.environ.items() if not k.startswith(("BEADS_", "BD_"))}
    done = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, check=False, env=env)
    if done.returncode != 0:
        raise SystemExit(f"{' '.join(cmd)} failed in {cwd}:\n{done.stderr or done.stdout}")
    return done.stdout


def guard(out: Path) -> None:
    """Refuse an output folder that this script did not build, so a typo deletes nothing."""
    protected = {REPO_ROOT, Path.cwd().resolve(), Path.home().resolve()}
    if any(out == p or out in p.parents for p in protected):
        raise SystemExit(f"{out} is the repository, the current folder, home, or a parent of one")
    if out.is_symlink() or (out.exists() and not out.is_dir()):
        raise SystemExit(f"{out} is a symlink or a file; refusing to replace it")
    if out.exists() and any(out.iterdir()) and not (out / MARKER).is_file():
        raise SystemExit(
            f"{out} is not empty and was not built by this script; refusing to replace it"
        )


def write(out: Path, rows: list[Row], today: date) -> None:
    guard(out)
    # Build outside any repository: `bd init` inside another Beads project picks up that
    # project's database and prefix (here, gin-console's own beads).
    with tempfile.TemporaryDirectory(prefix="gin-example-") as tmp:
        work = Path(tmp) / "project"
        work.mkdir()
        run(["git", "init", "-q"], work)
        run(["bd", "init", "--prefix", PREFIX, "--non-interactive", "--quiet"], work)
        source = Path(tmp) / "beads.jsonl"
        source.write_text("".join(json.dumps(row) + "\n" for row in rows))
        run(["bd", "import", str(source)], work)
        run(["bd", "export", "-o", ".beads/issues.jsonl"], work)
        (work / ".beads" / "interactions.jsonl").write_text(reopen_lines(rows, today))
        (work / ".agent-workflow").mkdir()
        (work / ".agent-workflow" / "config.yaml").write_text(WORKFLOW_CONFIG)
        (work / MARKER).write_text("built by gin-console scripts/make_example_project.py\n")
        if out.exists():
            shutil.rmtree(out)
        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(work), str(out))


def check(out: Path, rows: list[Row]) -> list[str]:
    """Problems found in the written project; empty when it is usable."""
    problems: list[str] = []
    exported = [
        json.loads(line)
        for line in (out / ".beads" / "issues.jsonl").read_text().splitlines()
        if line.strip()
    ]
    if len(exported) != len(rows):
        problems.append(f"exported {len(exported)} beads, expected {len(rows)}")
    by_id = {r["id"]: r for r in exported}
    for row in rows:
        got = by_id.get(row["id"])
        if got is None:
            problems.append(f"{row['id']} missing from the export")
            continue
        for key in ("status", "created_at", "closed_at", "started_at"):
            if row.get(key) != got.get(key):
                problems.append(
                    f"{row['id']}.{key}: wrote {row.get(key)!r}, exported {got.get(key)!r}"
                )
    kinds = Counter(r["issue_type"] for r in exported)
    if kinds["milestone"] != 6 or kinds["epic"] < 9:
        problems.append(f"unexpected bead kinds: {dict(kinds)}")
    if not any("prep" in (r.get("labels") or []) for r in exported):
        problems.append("no prep task")
    epic_labels = [r.get("labels") or [] for r in exported if r["issue_type"] == "epic"]
    for kind in ("technical", "parity"):
        if not any(f"kind:{kind}" in labels for labels in epic_labels):
            problems.append(f"no {kind} epic")
    if not any("Capabilities:" in (r.get("description") or "") for r in exported):
        problems.append("no Capabilities: line")
    if not any(label.startswith("req:") for r in exported for label in (r.get("labels") or [])):
        problems.append("no req: label")
    e12_kids = [
        r
        for r in exported
        if r["id"].startswith(f"{PREFIX}-e12.") and not r["title"].startswith("external: ")
    ]
    if len(e12_kids) != 8:
        problems.append(f"{PREFIX}-e12 has {len(e12_kids)} tracks, expected 8")
    lanes = {
        label for r in e12_kids for label in (r.get("labels") or []) if label.startswith("lane:")
    }
    if len(lanes) != 4:
        problems.append(f"{PREFIX}-e12 has {len(lanes)} lanes, expected 4")
    if sum(r["title"].startswith("external: ") for r in exported) != 2:
        problems.append("expected 2 merge gates")
    if shutil.which("gin"):
        listed = subprocess.run(
            ["gin", "milestone", "list", "--all", "--json"],
            cwd=out,
            capture_output=True,
            text=True,
            check=False,
        )
        if listed.returncode != 0:
            problems.append(f"gin milestone list failed: {listed.stderr.strip()[-300:]}")
        else:
            statuses = sorted(m["status"] for m in json.loads(listed.stdout)["milestones"])
            if statuses != ["active", "closed", "closed", "closed", "planned", "planned"]:
                problems.append(f"gin milestone list statuses: {statuses}")
    return problems


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "--out", type=Path, default=DEFAULT_OUT, help="project directory (default: %(default)s)"
    )
    parser.add_argument(
        "--today", type=date.fromisoformat, default=date.today(), help="anchor date, YYYY-MM-DD"
    )
    parser.add_argument("--seed", type=int, default=7, help="random seed for the sample data")
    args = parser.parse_args()
    if shutil.which("bd") is None:
        raise SystemExit("bd (Beads) is not on PATH")
    out = args.out.resolve()
    rows = build(args.today, args.seed)
    write(out, rows, args.today)
    problems = check(out, rows)
    if problems:
        raise SystemExit("example project written but not usable:\n- " + "\n- ".join(problems))
    kinds = Counter(r["issue_type"] for r in rows)
    print(f"example project ready: {out}")
    print(f"beads: {len(rows)} ({', '.join(f'{n} {k}' for k, n in sorted(kinds.items()))})")
    print(f"add to the gin-console config:  - name: example\n    path: {out}")


if __name__ == "__main__":
    main()
