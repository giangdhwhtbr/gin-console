import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HintProvider } from "@/components/HintProvider";
import type { EpicCost } from "./api";
import { CostTab } from "./CostTab";
import { epicCost } from "./fixtures";

const reply = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
function serve(answer: () => Promise<Response> = () => reply(epicCost())) {
  const fetched = vi.fn((url: string) => (url === "" ? Promise.reject(new Error("empty url")) : answer()));
  vi.stubGlobal("fetch", fetched);
  return fetched;
}
const open = (cost?: EpicCost) => {
  if (cost !== undefined) serve(() => reply(cost));
  return render(
    <HintProvider>
      <CostTab project="example" epic="ex-e12" />
    </HintProvider>,
  );
};
const headers = (table: HTMLElement) => within(table).getAllByRole("columnheader").map((h) => h.textContent);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("CostTab", () => {
  it("REQ-COST-008 Figures: the summary reads 1.2M and 12.3K, the share as a percent, the median context and Reopened", async () => {
    const fetched = serve();
    open();
    const summary = await screen.findByRole("region", { name: "Summary" });
    expect(fetched.mock.calls[0][0]).toBe("/api/cost/example/ex-e12");
    expect(within(summary).getByText("1.2M")).toBeInTheDocument();
    expect(within(summary).getByText("12.3K")).toBeInTheDocument();
    expect(within(summary).getByText("50%")).toBeInTheDocument();
    expect(within(summary).getByText("45K")).toBeInTheDocument();
    expect(within(summary).getByText("Reopened")).toBeInTheDocument();
    expect(within(summary).getByText("2")).toBeInTheDocument();
  });

  it("REQ-COST-008 each summary figure has the note on focus", async () => {
    open(epicCost());
    const summary = await screen.findByRole("region", { name: "Summary" });
    const figures = within(summary).getAllByText(/^(1\.2M|12\.3K|50%|45K|2)$/);
    expect(figures).toHaveLength(5);
    for (const figure of figures) expect(figure).toHaveAttribute("data-hint", "Sessions bound on this machine only");
    await userEvent.tab();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Sessions bound on this machine only");
  });

  it("REQ-COST-008 stage table: the columns and the rows in the order of the answer", async () => {
    open(epicCost());
    const table = await screen.findByRole("table", { name: "Cost by stage" });
    expect(headers(table)).toEqual(["Stage", "Main", "Subagents", "Requests", "Median context"]);
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((r) => within(r).getAllByRole("cell")[0].textContent)).toEqual(["plan", "execute"]);
    expect(within(rows[1]).getAllByRole("cell").map((c) => c.textContent)).toEqual(["execute", "1M", "12.3K", "30", "52K"]);
  });

  it("REQ-COST-008 subagent table: Agent, Model, Stage, Tokens, Requests", async () => {
    open(epicCost());
    const table = await screen.findByRole("table", { name: "Cost by subagent" });
    expect(headers(table)).toEqual(["Agent", "Model", "Stage", "Tokens", "Requests"]);
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent("gin:developerclaude-sonnet-5-5execute12.3K7");
  });

  it("REQ-COST-008 sessions read of those bound, with the missing ones named", async () => {
    open(epicCost());
    expect(await screen.findByText("1 of 2 sessions read")).toBeInTheDocument();
    expect(screen.getByText(/s-missing/)).toBeInTheDocument();
  });

  it("REQ-COST-008 notes for unassigned tokens and for problems", async () => {
    open(epicCost());
    expect(await screen.findByText("500 tokens could not be assigned to a stage of this epic")).toBeInTheDocument();
    expect(screen.getByText("1 problem reading transcripts")).toBeInTheDocument();
    expect(screen.getByText("s1.jsonl:7: not JSON")).toBeInTheDocument();
  });

  it("REQ-COST-008 no notes when unassigned is 0 and there are no problems", async () => {
    open(epicCost({ unassigned: 0, problems: [] }));
    await screen.findByRole("table", { name: "Cost by stage" });
    expect(screen.queryByText(/could not be assigned/)).toBeNull();
    expect(screen.queryByText(/problem/)).toBeNull();
  });

  it("REQ-COST-008 No sessions: the text instead of the tables", async () => {
    open(epicCost({ sessions: { bound: 0, read: 0, missing: [] } }));
    expect(await screen.findByText("No sessions bound to this epic on this machine")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("REQ-COST-008 Error: the error with Try again, which requests again", async () => {
    let answers = 0;
    const fetched = serve(() => (answers++ === 0 ? reply({ error: "boom" }, 502) : reply(epicCost())));
    open();
    expect(await screen.findByText("boom")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table", { name: "Cost by stage" })).toBeInTheDocument();
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it("REQ-COST-008 an unexpected body shows the unexpected-response error", async () => {
    open({ epic: "ex-e12" } as unknown as EpicCost);
    expect(await screen.findByText("Could not load the cost (unexpected response)")).toBeInTheDocument();
  });

  it("REQ-COST-008 no sideways scroll at 390px: each table sits in an overflow-x-auto frame", async () => {
    open(epicCost());
    await screen.findByRole("table", { name: "Cost by stage" });
    const tables = screen.getAllByRole("table");
    expect(tables).toHaveLength(2);
    for (const table of tables) {
      expect(table.parentElement).toHaveClass("overflow-x-auto");
      expect(table.className).not.toMatch(/\bw-\[\d/);
    }
  });
});
