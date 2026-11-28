"""The answer of GET /api/cost/{project}/{epic} (REQ-COST-007)."""

from pydantic import BaseModel, computed_field


class Tokens(BaseModel):
    input: int = 0
    cache_creation: int = 0
    cache_read: int = 0
    output: int = 0

    @computed_field  # type: ignore[prop-decorator]
    @property
    def total(self) -> int:
        return self.input + self.cache_creation + self.cache_read + self.output

    def prompt(self) -> int:
        return self.input + self.cache_creation + self.cache_read

    def __add__(self, other: "Tokens") -> "Tokens":
        return Tokens(
            input=self.input + other.input,
            cache_creation=self.cache_creation + other.cache_creation,
            cache_read=self.cache_read + other.cache_read,
            output=self.output + other.output,
        )


class SessionCount(BaseModel):
    bound: int
    read: int
    missing: list[str]


class Totals(BaseModel):
    main: Tokens
    subagents: Tokens
    main_requests: int
    subagent_requests: int
    median_context: int | None
    main_share: float | None


class StageCost(BaseModel):
    stage: str
    main: Tokens
    subagents: Tokens
    main_requests: int
    median_context: int | None


class SubagentCost(BaseModel):
    agent_type: str
    model: str
    stage: str
    tokens: Tokens
    requests: int


class EpicCost(BaseModel):
    epic: str
    sessions: SessionCount
    totals: Totals
    stages: list[StageCost]
    subagents: list[SubagentCost]
    unassigned: int
    reopened: int
    problems: list[str]
