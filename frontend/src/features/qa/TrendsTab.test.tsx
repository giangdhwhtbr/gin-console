import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetConfiguredProjects, rememberProject, setFavorite } from "@/app/project";
import { caseList, caseRow, jsonResponse, trends } from "./fixtures";
import { TestsPage } from "./TestsPage";

const projects = ["alpha", "beta"].map((name) => ({ name, path: `/${name}`, exists: true, beads: null, pull: null }));
type Answer = () => Response;
function serve(answer: Answer = () => jsonResponse(trends())) {
  const fetched = vi.fn((url: string) =>
    Promise.resolve(
      url === "/api/projects/beads"
        ? jsonResponse(projects)
        : url.startsWith("/api/qa/trends")
          ? answer()
          : url.startsWith("/api/qa/cases")
            ? jsonResponse(caseList([caseRow({ id: "TC-UI-009", title: "Only on Cases" })]))
            : jsonResponse({}, 404),
    ),
  );
  vi.stubGlobal("fetch", fetched);
  return fetched;
}
const open = (url: string) => {
  window.history.replaceState(null, "", url);
  return render(<TestsPage />);
};
const url = () => window.location.pathname + window.location.search;
const requests = (fetched: ReturnType<typeof serve>) => fetched.mock.calls.map(([u]) => u).filter((u) => u.startsWith("/api/qa/trends"));

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  rememberProject("alpha");
  setFavorite(null);
  forgetConfiguredProjects();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const passRateChart = () => screen.findByRole("img", { name: /^Pass rate per day by capability/ });

describe("TrendsTab", () => {
  it("REQ-QA-018 REQ-QA-022 Open the tab: 30 days pressed, 5 KPI cards, both charts, flaky case, median and bug link", async () => {
    const fetched = serve();
    open("/tests?project=alpha&tab=trends");
    const chart = await screen.findByRole("img", { name: "Pass rate per day by capability, 2026-06-01 to 2026-06-03" });
    expect(chart).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Daily run volume, 2026-06-01 to 2026-06-03: 7 passed, 2 failed" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Daily run volume" })).toBeInTheDocument();

    const kpis = screen.getByRole("group", { name: "Trends summary" });
    expect(within(kpis).getByText("Pass rate")).toBeInTheDocument();
    expect(within(kpis).getByText("78%")).toBeInTheDocument();
    expect(within(kpis).getByText("7 of 9 runs passed")).toBeInTheDocument();
    expect(within(kpis).getByText("Runs executed")).toBeInTheDocument();
    expect(within(kpis).getByText("9")).toBeInTheDocument();
    expect(within(kpis).getByText("7 passed, 2 failed in 30 days")).toBeInTheDocument();
    expect(within(kpis).getByText("Flaky cases")).toBeInTheDocument();
    expect(within(kpis).getByText("Flipped pass and fail on the same commit")).toBeInTheDocument();
    expect(within(kpis).getByText("Median time to fix")).toBeInTheDocument();
    expect(within(kpis).getByText("Over 2 completed fixes")).toBeInTheDocument();
    expect(within(kpis).getByText("Still failing")).toBeInTheDocument();
    expect(within(kpis).getByText("Open failure streaks not yet passing")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "7 days" })).toHaveAttribute("aria-pressed", "false");
    expect(requests(fetched)[0]).toMatch(/^\/api\/qa\/trends\/alpha\?days=30&tz=/);
    expect(screen.getByRole("link", { name: "TC-UI-001" })).toHaveAttribute("href", "/tests/alpha/TC-UI-001");
    expect(screen.getAllByText("1 h 45 min").length).toBeGreaterThan(0);
    const bugLink = screen.getByRole("link", { name: "gin-console-3kd" });
    expect(bugLink).toHaveAttribute("href", "/beads/alpha/gin-console-3kd");
    expect(bugLink).toHaveClass("bg-type-bug/10", "text-type-bug");
    expect(screen.getByRole("link", { name: "TC-BEADS-001" })).toHaveAttribute("href", "/tests/alpha/TC-BEADS-001");
    expect(screen.getByRole("heading", { name: "Flaky cases" })).toBeInTheDocument();
    expect(screen.getByText("Cases that both passed and failed on the same commit (hash8), ranked by flip count.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Time to fix" })).toBeInTheDocument();
    expect(screen.getByText("Elapsed time from a case's first failed run to its next passing run.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Trends" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("Only on Cases")).toBeNull();
  });

  it("REQ-QA-022 applies KPI threshold colors and singular fix text", async () => {
    serve(() =>
      jsonResponse(
        trends({
          summary: {
            total_runs: 10,
            passed: 6,
            failed: 4,
            pass_rate: 0.6,
            flaky_count: 0,
            still_failing_count: 0,
            median_fix_seconds: 30,
            fixes: 1,
          },
          flaky: [],
          still_failing: [],
        }),
      ),
    );
    open("/tests?project=alpha&tab=trends");
    await passRateChart();
    const kpis = screen.getByRole("group", { name: "Trends summary" });
    expect(within(kpis).getByText("60%")).toHaveClass("text-type-bug");
    expect(within(kpis).getByText("Over 1 completed fix")).toBeInTheDocument();
    expect(within(kpis).getByText("< 1 min")).toBeInTheDocument();
    const zeros = within(kpis).getAllByText("0");
    expect(zeros).toHaveLength(2);
    for (const el of zeros) expect(el).toHaveClass("text-state-ready");
  });

  it("REQ-QA-018 Change window, capability, and milestone: 7 days, ui, and m-1 go into URL and request", async () => {
    const fetched = serve(() =>
      jsonResponse(
        trends({
          milestones: [
            { id: "m-1", title: "Release 1" },
            { id: "m-2", title: "Release 2" },
          ],
        }),
      ),
    );
    open("/tests?project=alpha&tab=trends");
    await passRateChart();
    await userEvent.click(screen.getByRole("button", { name: "7 days" }));
    expect(url()).toBe("/tests?project=alpha&tab=trends&days=7");
    await userEvent.selectOptions(await screen.findByLabelText("Capability"), "ui");
    expect(url()).toBe("/tests?project=alpha&tab=trends&days=7&capability=ui");
    await passRateChart();
    await userEvent.selectOptions(await screen.findByLabelText("Milestone"), "m-1");
    expect(url()).toBe("/tests?project=alpha&tab=trends&days=7&capability=ui&milestone=m-1");
    await passRateChart();
    expect(requests(fetched).at(-1)).toMatch(/^\/api\/qa\/trends\/alpha\?days=7&tz=.*&capability=ui&milestone=m-1$/);
  });

  it("REQ-QA-018 ignores __none__ milestone sentinel when fetching trends", async () => {
    const fetched = serve(() => jsonResponse(trends({ milestones: [{ id: "m-1", title: "Release 1" }] })));
    open("/tests?project=alpha&tab=trends&milestone=__none__");
    await passRateChart();
    expect(requests(fetched)[0]).not.toContain("milestone=");
    expect(screen.getByLabelText("Milestone")).toHaveValue("");
  });

  it("REQ-QA-018 No fix yet: a capability with no fix and a case with no bug", async () => {
    serve(() =>
      jsonResponse(
        trends({
          summary: {
            total_runs: 5,
            passed: 5,
            failed: 0,
            pass_rate: 1,
            flaky_count: 0,
            still_failing_count: 1,
            median_fix_seconds: null,
            fixes: 0,
          },
          time_to_fix: { overall: { fixes: 0, median_seconds: null }, by_capability: [{ name: "ui", fixes: 0, median_seconds: null }] },
        }),
      ),
    );
    open("/tests?project=alpha&tab=trends");
    await passRateChart();
    const kpis = screen.getByRole("group", { name: "Trends summary" });
    expect(within(kpis).getByText("100%")).toHaveClass("text-state-ready");
    expect(screen.getAllByText("No fix yet")).toHaveLength(3);
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("REQ-QA-018 shows non-blocking trace_unavailable notice while keeping trends visible", async () => {
    serve(() => jsonResponse(trends({ trace_unavailable: true })));
    open("/tests?project=alpha&tab=trends");
    await passRateChart();
    expect(screen.getByRole("status")).toHaveTextContent("Milestone links are currently unavailable.");
    expect(screen.getByRole("group", { name: "Trends summary" })).toBeInTheDocument();
  });

  it("REQ-QA-019 No runs: the window text and no chart", async () => {
    serve(() =>
      jsonResponse(
        trends({
          summary: {
            total_runs: 0,
            passed: 0,
            failed: 0,
            pass_rate: null,
            flaky_count: 0,
            still_failing_count: 0,
            median_fix_seconds: null,
            fixes: 0,
          },
          volume: [],
          pass_rate: [],
          flaky: [],
          still_failing: [],
        }),
      ),
    );
    open("/tests?project=beta&tab=trends");
    expect(await screen.findByText(/^No test runs in the last 30 days\./)).toHaveTextContent(
      "No test runs in the last 30 days. gin-qa records them when a case result, an e2e run or a tests run is written.",
    );
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("REQ-QA-019 Old gin-qa on the Trends tab only: the outdated text, then the Cases tab lists the cases", async () => {
    serve(() => jsonResponse({ error: "old", cause: "outdated" }, 502));
    open("/tests?project=alpha&tab=trends");
    expect(await screen.findByRole("alert")).toHaveTextContent("This gin-qa is too old; run gin-workflow/install.sh --plugin gin-qa");
    await userEvent.click(screen.getByRole("tab", { name: "Cases" }));
    expect(url()).toBe("/tests?project=alpha");
    expect(await screen.findByRole("list", { name: "Cases" })).toBeInTheDocument();
  });

  it("REQ-QA-019 missing and other failures: the missing text, and Try again that loads again", async () => {
    serve(() => jsonResponse({ error: "no gin-qa", cause: "missing" }, 502));
    open("/tests?project=alpha&tab=trends");
    expect(await screen.findByText("gin-qa is not installed on the console host")).toBeInTheDocument();
    cleanup();
    let answers = 0;
    serve(() => (answers++ === 0 ? jsonResponse({ error: "gin-qa timed out", cause: null }, 502) : jsonResponse(trends())));
    open("/tests?project=alpha&tab=trends");
    expect(await screen.findByText("gin-qa timed out")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await passRateChart()).toBeInTheDocument();
  });

  it("REQ-QA-019 problems: a note counts one or more lines that could not be read", async () => {
    serve(() => jsonResponse(trends({ problems: ["run 3: bad", "run 7: bad"] })));
    open("/tests?project=alpha&tab=trends");
    expect(await screen.findByText("2 lines of the run history could not be read")).toBeInTheDocument();
    cleanup();
    serve(() => jsonResponse(trends({ problems: ["run 3: bad"] })));
    open("/tests?project=alpha&tab=trends");
    expect(await screen.findByText("1 line of the run history could not be read")).toBeInTheDocument();
  });

  it("REQ-QA-018 no sideways scroll at 390px: each table sits in an overflow-x-auto frame with no fixed width", async () => {
    serve();
    open("/tests?project=alpha&tab=trends");
    await passRateChart();
    const tables = screen.getAllByRole("table");
    expect(tables.length).toBeGreaterThanOrEqual(3);
    for (const table of tables) {
      const parent = table.parentElement;
      expect(parent).not.toBeNull();
      if (parent !== null) {
        expect(within(parent).getAllByRole("table")).toHaveLength(1);
        expect(parent).toHaveClass("overflow-x-auto");
      }
      expect(table.className).not.toMatch(/\bw-\[\d|\bmin-w-\[\d/);
    }
  });
});

