import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearOrigin, getOrigin } from "@/app/origin";
import { forgetConfiguredProjects, rememberProject, resolveProject, setFavorite } from "@/app/project";
import { NO_MILESTONE } from "./filters";
import { caseList, caseRow, counts, jsonResponse, milestoneCounts } from "./fixtures";
import { TestsPage } from "./TestsPage";

const LIST = caseList(
  [
    caseRow({
      id: "TC-UI-002",
      title: "Logout",
      effective_result: "passed",
      milestones: [
        { id: "m-1", title: "Release 1" },
        { id: "m-2", title: "Release 2" },
      ],
      beads: [
        { id: "e-1.1", title: "Logout flow", status: "closed", issue_type: "task", assignee: "alice" },
        { id: "e-1.2", title: "Cookie cleanup", status: "closed", issue_type: "task", assignee: "bob" },
      ],
      assignees: ["alice", "bob"],
    }),
    caseRow({
      id: "TC-UI-001",
      title: "Login",
      type: "api",
      result: "passed",
      effective_result: "outdated",
      milestones: [{ id: "m-1", title: "Release 1" }],
      epics: [{ id: "e-1", title: "Auth", status: "open", assignee: "alice" }],
      assignees: ["alice"],
    }),
    caseRow({ id: "TC-BEADS-001", title: "List beads", capability: "beads", result: "not run", effective_result: "not run" }),
    caseRow({ id: "TC-UI-115", title: "Failing", effective_result: "failed", result: "failed", bug: "gin-console-3kd" }),
    caseRow({ id: "TC-UI-116", title: "Fixed", effective_result: "passed", bug: "gin-console-4aa" }),
  ],
  [counts("beads", { not_run: 1, total: 1 }), counts("ui", { passed: 2, outdated: 1, failed: 1, total: 4 })],
  [counts("api", { outdated: 1, total: 1 }), counts("e2e", { passed: 2, not_run: 1, failed: 1, total: 4 })],
  [
    milestoneCounts("Release 1", "m-1", { passed: 1, outdated: 1, total: 2 }),
    milestoneCounts("Release 2", "m-2", { passed: 1, total: 1 }),
    milestoneCounts("No milestone", null, { passed: 1, failed: 1, not_run: 1, total: 3 }),
  ],
);

const projects = ["a", "b", "qwikfone", "beta"].map((name) => ({ name, path: `/${name}`, exists: true, beads: null, pull: null }));
type Answer = () => Response;
function serve(cases: Answer = () => jsonResponse(LIST)) {
  const fetched = vi.fn((url: string) => Promise.resolve(url === "/api/projects/beads" ? jsonResponse(projects) : url.startsWith("/api/qa/cases") ? cases() : jsonResponse({}, 404)));
  vi.stubGlobal("fetch", fetched);
  return fetched;
}
const open = (url: string) => {
  window.history.replaceState(null, "", url);
  return render(<TestsPage />);
};
const url = () => window.location.pathname + window.location.search;
const casesTable = () => screen.findByRole("table", { name: "Cases" });
const casesList = () => screen.findByRole("list", { name: "Cases" });

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  clearOrigin();
  rememberProject("a");
  setFavorite(null);
  forgetConfiguredProjects();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("TestsPage", () => {
  it("REQ-QA-010 renders 6 clickable KPI cards with pass rate and toggles result filter", async () => {
    const fetched = serve();
    open("/tests?project=a");
    await casesTable();
    expect(fetched).toHaveBeenCalledWith("/api/qa/cases?project=a");
    const strip = screen.getByRole("group", { name: "Case status summary" });
    const buttons = within(strip).getAllByRole("button");
    expect(buttons).toHaveLength(6);
    expect(within(strip).getByRole("button", { name: /Total.*5/ })).toHaveAttribute("aria-pressed", "true");
    expect(within(strip).getByRole("button", { name: /Passed.*2.*40% pass rate/ })).toBeInTheDocument();

    await userEvent.click(within(strip).getByRole("button", { name: /Failed.*1/ }));
    expect(url()).toBe("/tests?project=a&result=failed");
    expect(within(strip).getByRole("button", { name: /Failed.*1/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Showing 1 of 5 cases")).toBeInTheDocument();

    // clicking active status card clears result filter
    await userEvent.click(within(strip).getByRole("button", { name: /Failed.*1/ }));
    expect(url()).toBe("/tests?project=a");
    expect(screen.getByText("Showing 5 of 5 cases")).toBeInTheDocument();
  });

  it("REQ-QA-010 expands collapsible tabbed breakdown, switches By capability / By type / By milestone, and filters by count", async () => {
    serve();
    open("/tests?project=a");
    await casesTable();

    const toggle = screen.getByRole("button", { name: /Breakdown/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("table", { name: "By capability" })).toBeNull();

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const capTable = screen.getByRole("table", { name: "By capability" });
    const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map((cell) => cell.textContent);
    const [, beads, ui] = within(capTable).getAllByRole("row");
    expect(cells(beads)).toEqual(["beads", "0", "0", "0", "1", "0", "0", "1"]);
    expect(cells(ui)).toEqual(["ui", "2", "1", "0", "0", "1", "0", "4"]);

    await userEvent.click(screen.getByRole("button", { name: "By type" }));
    expect(screen.getByRole("table", { name: "By type" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "By milestone" }));
    expect(screen.getByRole("table", { name: "By milestone" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "No milestone failed: 1" }));
    expect(url()).toBe(`/tests?project=a&result=failed&milestone=${NO_MILESTONE}`);
    expect(screen.getByText("Showing 1 of 5 cases")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "By capability" }));
    await userEvent.click(screen.getByRole("button", { name: "ui outdated: 1" }));
    expect(url()).toBe("/tests?project=a&capability=ui&result=outdated");
    const table = await casesTable();
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(within(table).getByRole("link", { name: "TC-UI-001" })).toBeInTheDocument();
  });

  it("REQ-QA-010 renders traceability table and cards with milestone links, bead/assignee chips, +N overflow, and outdated hint", async () => {
    serve();
    open("/tests?project=a");
    const table = await casesTable();
    const list = await casesList();

    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    const loginRow = within(table).getByRole("link", { name: "TC-UI-001" }).closest("tr")!;
    expect(loginRow).toHaveTextContent("outdated");
    expect(loginRow).toHaveTextContent("Last recorded: passed");
    expect(within(loginRow).getByRole("link", { name: "TC-UI-001" })).toHaveAttribute("href", "/tests/a/TC-UI-001");
    expect(within(loginRow).getByRole("link", { name: "Release 1" })).toHaveAttribute("href", "/milestones/a/m-1");
    expect(within(loginRow).getByRole("link", { name: "e-1" })).toHaveAttribute("href", "/beads/a/e-1");

    const logoutRow = within(table).getByRole("link", { name: "TC-UI-002" }).closest("tr")!;
    expect(within(logoutRow).getByRole("link", { name: "e-1.1" })).toHaveAttribute("href", "/beads/a/e-1.1");
    expect(within(logoutRow).getAllByText("+1")).toHaveLength(3);
  });

  it("REQ-QA-010 Failed with bug: filtering on failed lists the failed case with a link to its bead and not a passed case with a bug", async () => {
    serve();
    open("/tests?project=a");
    await casesTable();
    await userEvent.selectOptions(screen.getByLabelText("Result"), "failed");
    expect(url()).toBe("/tests?project=a&result=failed");
    const table = await casesTable();
    expect(within(table).getByRole("link", { name: "gin-console-3kd" })).toHaveAttribute("href", "/beads/a/gin-console-3kd");
    expect(within(table).queryByRole("link", { name: "TC-UI-116" })).toBeNull();
    expect(within(table).queryByText("gin-console-4aa")).toBeNull();
  });

  it("REQ-QA-010 filters by milestone, assignee, and expanded q search from URL and controls", async () => {
    serve();
    open("/tests?project=a&type=e2e&q=LOG");
    const table = await casesTable();
    expect(within(table).getByRole("link", { name: "TC-UI-002" })).toBeInTheDocument();
    expect(within(table).queryByRole("link", { name: "TC-UI-001" })).toBeNull();
    expect(screen.getByLabelText("Type")).toHaveValue("e2e");

    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(url()).toBe("/tests?project=a");

    await userEvent.selectOptions(screen.getByLabelText("Milestone"), "m-1");
    await userEvent.selectOptions(screen.getByLabelText("Assignee"), "bob");
    expect(url()).toBe("/tests?project=a&milestone=m-1&assignee=bob");
    expect(screen.getByText("Showing 1 of 5 cases")).toBeInTheDocument();
    expect(within(await casesTable()).getByRole("link", { name: "TC-UI-002" })).toBeInTheDocument();
  });

  it("REQ-QA-010 a filter that matches nothing offers Clear filters", async () => {
    serve();
    open("/tests?project=a&q=zzz");
    expect(await screen.findByText("No cases match")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(url()).toBe("/tests?project=a");
    expect(await casesTable()).toBeInTheDocument();
  });

  it("REQ-QA-010 shows non-blocking trace_unavailable notice while keeping all cases visible", async () => {
    serve(() => jsonResponse(caseList([caseRow({ id: "TC-UI-001", title: "Login" })], [counts("ui", { passed: 1, total: 1 })], [counts("e2e", { passed: 1, total: 1 })], [], true)));
    open("/tests?project=a");
    const table = await casesTable();
    expect(screen.getByRole("status")).toHaveTextContent("Milestone and bead links are currently unavailable.");
    expect(within(table).getByRole("link", { name: "TC-UI-001" })).toBeInTheDocument();
  });

  it("REQ-UI-073 remembers tests origin with active filters and clears __none__ milestone when switching to Trends", async () => {
    serve();
    open(`/tests?project=a&milestone=${NO_MILESTONE}&result=failed`);
    await casesTable();
    await waitFor(() => {
      expect(getOrigin().kind).toBe("tests");
      expect(getOrigin().project).toBe("a");
      expect(getOrigin().search).toBe(`?project=a&milestone=${NO_MILESTONE}&result=failed`);
    });
    await userEvent.click(screen.getByRole("tab", { name: "Trends" }));
    expect(url()).toBe("/tests?project=a&tab=trends&result=failed");
  });

  it("REQ-QA-010 tables sit in overflow-x-auto frames with no fixed width so 390px does not scroll sideways", async () => {
    serve();
    open("/tests?project=a");
    await casesTable();
    await userEvent.click(screen.getByRole("button", { name: /Breakdown/ }));
    const tables = screen.getAllByRole("table");
    expect(tables).toHaveLength(2);
    for (const table of tables) {
      expect(table.parentElement).toHaveClass("overflow-x-auto");
      expect(table.className).not.toMatch(/\bw-\[\d|\bmin-w-\[\d/);
    }
  });

  it("REQ-QA-018 the tabs Cases and Trends: Cases is selected by default, ?tab=trends selects Trends and does not fetch the cases", async () => {
    const fetched = serve();
    open("/tests?project=a");
    await casesTable();
    expect(screen.getByRole("tab", { name: "Cases" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Trends" })).toHaveAttribute("aria-selected", "false");
    cleanup();
    fetched.mockClear();
    open("/tests?project=a&tab=trends");
    expect(await screen.findByText("Loading trends…")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Trends" })).toHaveAttribute("aria-selected", "true");
    expect(fetched.mock.calls.some(([u]) => String(u).startsWith("/api/qa/cases"))).toBe(false);
  });

  it("REQ-QA-018 the capability filter is shared: choosing Trends keeps it, and the Cases URL stays without tab", async () => {
    serve();
    open("/tests?project=a&capability=ui");
    await casesTable();
    await userEvent.click(screen.getByRole("tab", { name: "Trends" }));
    expect(url()).toBe("/tests?project=a&tab=trends&capability=ui");
    await userEvent.click(screen.getByRole("tab", { name: "Cases" }));
    expect(url()).toBe("/tests?project=a&capability=ui");
  });

  it("REQ-QA-013 Project without gin-qa: the page says so and shows no table", async () => {
    serve(() => jsonResponse({ error: "gin-qa not found", cause: "missing" }, 502));
    open("/tests?project=qwikfone");
    expect(await screen.findByText("gin-qa is not installed on the console host")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("REQ-QA-013 an old gin-qa, and any other failure with Try again that loads again", async () => {
    serve(() => jsonResponse({ error: "old", cause: "outdated" }, 502));
    open("/tests?project=a");
    expect(await screen.findByRole("alert")).toHaveTextContent("This gin-qa is too old; run gin-workflow/install.sh --plugin gin-qa");
    cleanup();
    let answers = 0;
    serve(() => (answers++ === 0 ? jsonResponse({ error: "gin-qa timed out", cause: null }, 502) : jsonResponse(LIST)));
    open("/tests?project=a");
    expect(await screen.findByText("gin-qa timed out")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await casesTable()).toBeInTheDocument();
  });

  it("REQ-QA-013 No cases: a project whose export holds no case is told how to write them", async () => {
    serve(() => jsonResponse(caseList([])));
    open("/tests?project=beta");
    expect(await screen.findByText(/No test cases yet\. Write them with/)).toHaveTextContent("No test cases yet. Write them with /gin-qa:cases.");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("REQ-UI-124 Tests of the current project: /tests shows the remembered project and writes it into the URL with replace", async () => {
    serve();
    rememberProject("b");
    const before = window.history.length;
    open("/tests");
    await waitFor(() => expect(url()).toBe("/tests?project=b"));
    expect(window.history.length).toBe(before);
    await casesTable();
    expect(window.location.search).toBe("?project=b");
    expect(resolveProject("", ["a", "b"])).toBe("b");
  });

  it("REQ-UI-124 the project the Tests page shows becomes the current one", async () => {
    serve();
    open("/tests?project=beta");
    await casesTable();
    expect(resolveProject("", ["a", "beta"])).toBe("beta");
  });

  it("REQ-UI-126 a project that is not configured is named, with the configured ones", async () => {
    serve();
    open("/tests?project=ghost");
    expect(await screen.findByText("No project ghost is configured")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "beta" })).toHaveAttribute("href", "/tests?project=beta");
  });
});
