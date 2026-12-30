import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearOrigin, getOrigin, rememberOrigin } from "@/app/origin";
import { forgetConfiguredProjects, rememberProject, resolveProject, setFavorite } from "@/app/project";
import { CasePage } from "./CasePage";
import { caseDetail, jsonResponse } from "./fixtures";

const projects = ["alpha", "c"].map((name) => ({ name, path: `/${name}`, exists: true, beads: null, pull: null }));
function serve(detail: () => Response) {
  const fetched = vi.fn((url: string) => Promise.resolve(url === "/api/projects/beads" ? jsonResponse(projects) : url.startsWith("/api/qa/cases/") ? detail() : jsonResponse({}, 404)));
  vi.stubGlobal("fetch", fetched);
  return fetched;
}

const RUN = {
  folder: "qa/evidence/2026-11-23T10-34-33",
  status: "failed",
  started: "2026-11-23T10:34:33Z",
  finished: "2026-11-23T10:37:03Z",
  error: null,
  steps: [
    { n: 1, title: "Open the page", status: "passed", error: null, screenshot: true },
    { n: 2, title: "Press save", status: "failed", error: "Button missing", screenshot: false },
  ],
};

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  clearOrigin();
  rememberProject("alpha");
  setFavorite(null);
  forgetConfiguredProjects();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("CasePage", () => {
  it("REQ-QA-011 REQ-QA-021 renders upgraded badge header, top breadcrumb, Traceability panel, and specification cards without bottom All tests link", async () => {
    const fetched = serve(() =>
      jsonResponse(
        caseDetail({
          id: "TC-UI-115",
          title: "Save works",
          capability: "ui",
          type: "e2e",
          priority: "P1",
          result: "passed",
          effective_result: "failed",
          reqs: ["REQ-UI-001", "REQ-UI-002"],
          milestones: [{ id: "m-1", title: "Release 1" }],
          epics: [{ id: "e-1", title: "Settings epic", status: "open", assignee: "alice" }],
          beads: [{ id: "e-1.1", title: "Save button", status: "in_progress", issue_type: "task", assignee: "bob" }],
          assignees: ["alice", "bob"],
          preconditions: ["Signed in"],
          steps: ["Open it", { do: "Press save" }],
          expected: ["It saves"],
          bug: { id: "gin-console-3kd", title: "Save fails", status: "open", priority: 1 },
        }),
      ),
    );
    render(<CasePage project="alpha" id="TC-UI-115" />);
    expect(await screen.findByRole("heading", { name: "Save works" })).toBeInTheDocument();
    expect(fetched).toHaveBeenCalledWith("/api/qa/cases/alpha/TC-UI-115");

    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Tests" })).toHaveAttribute("href", "/tests?project=alpha");
    expect(within(nav).getByRole("link", { name: "ui" })).toHaveAttribute("href", "/tests?project=alpha&capability=ui");
    const current = within(nav).getByText("TC-UI-115");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveAttribute("title", "TC-UI-115 Save works");
    expect(screen.queryByRole("link", { name: "All tests" })).toBeNull();

    expect(screen.getByText("failed")).toBeInTheDocument();
    expect(screen.getByText("Last recorded: passed")).toBeInTheDocument();

    const trace = screen.getByRole("region", { name: "Traceability" });
    expect(within(trace).getByRole("link", { name: "Release 1" })).toHaveAttribute("href", "/milestones/alpha/m-1");
    expect(within(trace).getByRole("link", { name: "e-1" })).toHaveAttribute("href", "/beads/alpha/e-1");
    expect(within(trace).getByRole("link", { name: "e-1.1" })).toHaveAttribute("href", "/beads/alpha/e-1.1");
    expect(within(trace).getByRole("link", { name: "REQ-UI-001" })).toHaveAttribute("href", "/requirements/matrix?project=alpha&req=REQ-UI-001");
    expect(within(trace).getByRole("link", { name: "REQ-UI-002" })).toHaveAttribute("href", "/requirements/matrix?project=alpha&req=REQ-UI-002");
    expect(within(trace).getByRole("link", { name: "gin-console-3kd" })).toHaveAttribute("href", "/beads/alpha/gin-console-3kd");
    expect(within(trace).getByText("Save fails")).toBeInTheDocument();
    expect(within(trace).getByText("P1")).toBeInTheDocument();
    expect(within(trace).getAllByText("alice").length).toBeGreaterThan(0);
    expect(within(trace).getAllByText("bob").length).toBeGreaterThan(0);

    expect(screen.getByText("Signed in")).toBeInTheDocument();
    expect(screen.getByText('{"do":"Press save"}')).toBeInTheDocument();
    expect(screen.getByText("It saves")).toBeInTheDocument();
  });

  it("REQ-QA-021 REQ-UI-073 renders breadcrumb returning to filtered Tests page without overwriting remembered origin", async () => {
    rememberOrigin("tests", "/tests", "?project=alpha&milestone=m-1&result=failed", "alpha");
    serve(() => jsonResponse(caseDetail({ id: "TC-UI-001", title: "Login", capability: "ui" })));
    render(<CasePage project="alpha" id="TC-UI-001" />);
    await screen.findByRole("heading", { name: "Login" });
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Tests, 2 filters" })).toHaveAttribute("href", "/tests?project=alpha&milestone=m-1&result=failed");
    expect(within(nav).getByRole("link", { name: "ui" })).toHaveAttribute("href", "/tests?project=alpha&capability=ui");
    expect(getOrigin().kind).toBe("tests");
    expect(getOrigin().search).toBe("?project=alpha&milestone=m-1&result=failed");
  });

  it("REQ-QA-021 renders Milestone Readiness origin in breadcrumb and hides secondary crumbs below sm", async () => {
    rememberOrigin("milestone", "/milestones/alpha/m-1", "?tab=readiness", "alpha", "Release 1");
    serve(() => jsonResponse(caseDetail({ id: "TC-UI-001", title: "Login", capability: "ui" })));
    render(<CasePage project="alpha" id="TC-UI-001" />);
    await screen.findByRole("heading", { name: "Login" });
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Release 1" })).toHaveAttribute("href", "/milestones/alpha/m-1?tab=readiness");
    const items = within(nav).getAllByRole("listitem");
    expect(items[0].className).not.toContain("hidden");
    expect(items[1]).toHaveClass("hidden", "sm:inline-flex");
    expect(items[2]).toHaveClass("hidden", "sm:inline-flex");
  });

  it("REQ-QA-021 defaults breadcrumb to Tests when remembered origin is from another project", async () => {
    rememberOrigin("tests", "/tests", "?project=c&result=failed", "c");
    serve(() => jsonResponse(caseDetail({ id: "TC-UI-001", title: "Login" })));
    render(<CasePage project="alpha" id="TC-UI-001" />);
    await screen.findByRole("heading", { name: "Login" });
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Tests" })).toHaveAttribute("href", "/tests?project=alpha");
  });

  it.each([
    ["tests", "/tests", "?project=alpha&tab=trends&capability=ui", "alpha", "Tests › Trends, 1 filter", "/tests?project=alpha&tab=trends&capability=ui"],
    ["overview", "/", "", null, "Overview", "/"],
    ["requirements", "/requirements/matrix", "?project=alpha&req=REQ-UI-001", "alpha", "Requirements", "/requirements/matrix?project=alpha&req=REQ-UI-001"],
    ["reports", "/reports/rework", "?project=alpha", "alpha", "Reports", "/reports/rework?project=alpha"],
    ["my-tasks", "/my-tasks", "?project=alpha", "alpha", "My work", "/my-tasks?project=alpha"],
    ["beads", "/beads", "?project=alpha&view=board", "alpha", "Beads", "/beads?project=alpha&view=board"],
  ] as const)("REQ-QA-021 maps %s origin in CaseBreadcrumb", async (kind, path, search, originProject, label, href) => {
    rememberOrigin(kind, path, search, originProject);
    serve(() => jsonResponse(caseDetail({ id: "TC-UI-001", title: "Login" })));
    render(<CasePage project="alpha" id="TC-UI-001" />);
    await screen.findByRole("heading", { name: "Login" });
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: label })).toHaveAttribute("href", href);
  });

  it("REQ-QA-011 shows non-blocking notice when trace_unavailable is true", async () => {
    serve(() => jsonResponse(caseDetail({ id: "TC-UI-001", title: "Login", trace_unavailable: true })));
    render(<CasePage project="alpha" id="TC-UI-001" />);
    await screen.findByRole("heading", { name: "Login" });
    expect(screen.getByRole("status")).toHaveTextContent("Milestone and bead links are currently unavailable.");
  });

  it("REQ-QA-011 a bug known only by its id shows the id and nothing else", async () => {
    serve(() => jsonResponse(caseDetail({ bug: { id: "gone-1", title: null, status: null, priority: null } })));
    render(<CasePage project="alpha" id="TC-UI-001" />);
    expect(await screen.findByRole("link", { name: "gone-1" })).toHaveAttribute("href", "/beads/alpha/gone-1");
    expect(screen.queryByText(/^P\d$/)).toBeNull();
  });

  it("REQ-QA-011 Run with screenshots and duration: shows duration, ResultBadge on run and steps, step error, and lightbox", async () => {
    serve(() => jsonResponse(caseDetail({ id: "TC-UI-115", latest_run: RUN, latest_run_reason: null })));
    render(<CasePage project="alpha" id="TC-UI-115" />);
    const run = await screen.findByRole("region", { name: "Latest run" });
    expect(within(run).getByText("qa/evidence/2026-11-23T10-34-33")).toBeInTheDocument();
    expect(within(run).getByText("2 min")).toBeInTheDocument();
    const steps = within(run).getAllByRole("listitem");
    expect(steps).toHaveLength(2);
    expect(steps[0]).toHaveTextContent("passed");
    expect(steps[1]).toHaveTextContent("Press save");
    expect(steps[1]).toHaveTextContent("failed");
    expect(steps[1]).toHaveTextContent("Button missing");
    expect(within(steps[1]).queryByRole("button")).toBeNull();
    await userEvent.click(within(steps[0]).getByRole("button", { name: "Open screenshot of step 1" }));
    const dialog = await screen.findByRole("dialog", { name: "1. Open the page" });
    expect(within(dialog).getByRole("img", { name: "1. Open the page" })).toHaveAttribute("src", "/api/qa/cases/alpha/TC-UI-115/run/steps/1/screenshot");
    expect(within(dialog).getByText("1 of 1")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it.each([
    ["no_run", "No run recorded"],
    ["not_on_host", "Run folder is not on this host"],
    ["invalid", "Run files cannot be read"],
  ] as const)("REQ-QA-011 Run not here: the reason %s reads %s", async (reason, text) => {
    serve(() => jsonResponse(caseDetail({ latest_run: null, latest_run_reason: reason })));
    render(<CasePage project="alpha" id="TC-UI-121" />);
    expect(await within(await screen.findByRole("region", { name: "Latest run" })).findByText(text)).toBeInTheDocument();
  });

  it("REQ-QA-013 a case that cannot be read shows the cause instead of its content, and Try again loads it again", async () => {
    serve(() => jsonResponse({ error: "gin-qa not found", cause: "missing" }, 502));
    render(<CasePage project="alpha" id="TC-UI-001" />);
    expect(await screen.findByText("gin-qa is not installed on the console host")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Latest run" })).toBeNull();
    cleanup();
    let answers = 0;
    serve(() => (answers++ === 0 ? jsonResponse({ error: "boom", cause: null }, 502) : jsonResponse(caseDetail({ title: "Back" }))));
    render(<CasePage project="alpha" id="TC-UI-001" />);
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Back" })).toBeInTheDocument();
  });

  it("REQ-UI-124 Tests of the current project: after the case page the current project is c", async () => {
    serve(() => jsonResponse(caseDetail({ title: "Project check" })));
    render(<CasePage project="c" id="TC-UI-001" />);
    await screen.findByRole("heading", { name: "Project check" });
    expect(resolveProject("", ["alpha", "c"])).toBe("c");
  });

  it("REQ-UI-126 a project that is not configured is named instead of the case", async () => {
    serve(() => jsonResponse(caseDetail()));
    render(<CasePage project="ghost" id="TC-UI-001" />);
    expect(await screen.findByText("No project ghost is configured")).toBeInTheDocument();
  });
});
