import { useCallback, type ReactElement, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Hint } from "@/components/ui/tooltip";
import { useLoad } from "@/features/milestones/useLoad";
import { fetchEpicCost, type EpicCost } from "./api";
import { formatTokens } from "./tokens";

const BOUND_ONLY = "Sessions bound on this machine only";
const percent = (share: number | null) => (share === null ? "–" : `${Math.round(share * 1000) / 10}%`);
const tokensOrDash = (n: number | null) => (n === null ? "–" : formatTokens(n));
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="m-0 text-base font-medium">
        <Hint text={BOUND_ONLY}>
          <span tabIndex={0} className="cursor-help rounded">
            {children}
          </span>
        </Hint>
      </dd>
    </div>
  );
}

function Frame({ label, heads, children }: { label: string; heads: readonly string[]; children: ReactNode }): ReactElement {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="m-0 text-base font-bold">{label}</h2>
      <div className="min-w-0 rounded-lg border bg-card">
        <Table aria-label={label}>
          <TableHeader>
            <TableRow>
              {heads.map((head) => (
                <TableHead key={head}>{head}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>{children}</TableBody>
        </Table>
      </div>
    </section>
  );
}

function Figures({ cost }: { cost: EpicCost }) {
  const { totals, sessions } = cost;
  return (
    <>
      <section aria-label="Summary" className="rounded-lg border bg-card p-4">
        <dl className="m-0 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Figure label="Main session">{formatTokens(totals.main.total)}</Figure>
          <Figure label="Subagents">{formatTokens(totals.subagents.total)}</Figure>
          <Figure label="Main share">{percent(totals.main_share)}</Figure>
          <Figure label="Median context">{tokensOrDash(totals.median_context)}</Figure>
          <Figure label="Reopened">{cost.reopened}</Figure>
        </dl>
      </section>
      <Frame label="Cost by stage" heads={["Stage", "Main", "Subagents", "Requests", "Median context"]}>
        {cost.stages.map((row) => (
          <TableRow key={row.stage}>
            <TableCell>{row.stage}</TableCell>
            <TableCell>{formatTokens(row.main.total)}</TableCell>
            <TableCell>{formatTokens(row.subagents.total)}</TableCell>
            <TableCell>{row.main_requests}</TableCell>
            <TableCell>{tokensOrDash(row.median_context)}</TableCell>
          </TableRow>
        ))}
      </Frame>
      <Frame label="Cost by subagent" heads={["Agent", "Model", "Stage", "Tokens", "Requests"]}>
        {cost.subagents.map((row) => (
          <TableRow key={`${row.agent_type}:${row.model}:${row.stage}`}>
            <TableCell>{row.agent_type}</TableCell>
            <TableCell>{row.model}</TableCell>
            <TableCell>{row.stage}</TableCell>
            <TableCell>{formatTokens(row.tokens.total)}</TableCell>
            <TableCell>{row.requests}</TableCell>
          </TableRow>
        ))}
      </Frame>
      <p className="m-0 text-sm wrap-anywhere">
        {`${sessions.read} of ${sessions.bound} sessions read`}
        {sessions.missing.length > 0 && <span className="text-muted-foreground">{`, not on this machine: ${sessions.missing.join(", ")}`}</span>}
      </p>
      {cost.unassigned > 0 && (
        <p className="m-0 text-sm text-muted-foreground">{`${formatTokens(cost.unassigned)} tokens could not be assigned to a stage of this epic`}</p>
      )}
      {cost.problems.length > 0 && (
        <div className="text-sm text-muted-foreground">
          <p className="m-0">{`${plural(cost.problems.length, "problem", "problems")} reading transcripts`}</p>
          <ul className="m-0 pl-5">
            {cost.problems.map((problem, i) => (
              <li key={`${i}:${problem}`} className="wrap-anywhere">
                {problem}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

/** REQ-COST-008: the cost of an epic over the transcripts of its bound sessions, with its own loading and error. */
export function CostTab({ project, epic }: { project: string; epic: string }) {
  const fetcher = useCallback(() => fetchEpicCost(project, epic), [project, epic]);
  const { state, retry } = useLoad(fetcher, false);
  if (state.status === "loading") return <p className="text-muted-foreground">Loading cost…</p>;
  if (state.status === "error")
    return (
      <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-destructive">
        <span className="min-w-0 wrap-anywhere">{state.error.message}</span>
        <button type="button" className="hover:text-identity" onClick={retry}>
          Try again
        </button>
      </p>
    );
  if (state.data.sessions.bound === 0) return <p className="text-muted-foreground">No sessions bound to this epic on this machine</p>;
  return <Figures cost={state.data} />;
}
