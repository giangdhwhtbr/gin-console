import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetConfiguredProjects, rememberProject } from "@/app/project";
import { bead, json } from "@/features/beads/beadFixtures";
import { JumpPalette } from "./JumpPalette";
import { openJumpPalette } from "./trigger";

const projects = [
  { name: "alpha", path: "/a", exists: true, beads: null },
  { name: "beta", path: "/b", exists: true, beads: null },
];

type StubOptions = {
  beadsByProject?: Record<string, () => Response>;
  reqsByProject?: Record<string, () => Response>;
  changesByProject?: Record<string, () => Response>;
  mockupsByProject?: Record<string, () => Response>;
  casesByProject?: Record<string, () => Response>;
  projectsResponse?: () => Response;
};

function stub(options: StubOptions = {}) {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>((url) => {
    if (url === "/api/projects/beads") {
      return Promise.resolve(options.projectsResponse ? options.projectsResponse() : json(projects));
    }
    const project = new URL(url, "http://localhost").searchParams.get("project") ?? "";
    if (url.startsWith("/api/beads")) {
      if (options.beadsByProject?.[project]) return Promise.resolve(options.beadsByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json([
            bead("a-1", { title: "Login page", issue_type: "task", assignee: "alice" }),
            bead("a-2", { title: "Login crash", issue_type: "bug" }),
            bead("a-3", { title: "Login old", status: "closed" }),
            bead("m-1", { title: "M1 Auth Release", issue_type: "milestone", status: "open" }),
          ]),
        );
      }
      return Promise.resolve(json([bead("b-1", { title: "Billing login", issue_type: "bug" })]));
    }
    if (url.startsWith("/api/requirements/mockups")) {
      if (options.mockupsByProject?.[project]) return Promise.resolve(options.mockupsByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json({
            mockups: [
              {
                capability: "login",
                date: "2026-12-20",
                confirmed: "2026-12-20",
                confirmed_by: "alice",
                description: "Login screen mockup",
                html: ["index.html"],
                images: [],
                requirements: ["REQ-AUTH-1"],
                grant: null,
              },
            ],
          }),
        );
      }
      return Promise.resolve(json({ mockups: [] }));
    }
    if (url.startsWith("/api/requirements/changes")) {
      if (options.changesByProject?.[project]) return Promise.resolve(options.changesByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json({
            changes: [
              {
                folder: "2026-12-20-login",
                change: "login-flow",
                title: "Login change spec",
                epic: "a-1",
                archived: null,
                signoff: null,
                added: 1,
                modified: 0,
                removed: 0,
              },
            ],
            error: null,
            cause: null,
          }),
        );
      }
      return Promise.resolve(json({ changes: [], error: null, cause: null }));
    }
    if (url.startsWith("/api/requirements")) {
      if (options.reqsByProject?.[project]) return Promise.resolve(options.reqsByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json({
            layout: "sdd",
            requirements: [
              {
                id: "REQ-AUTH-1",
                title: "Login requirement",
                capability: "auth",
                state: "living",
                status: "covered",
                reasons: [],
                signoff: { state: "current", actor: null, at: null, change: null, evidence: null, source: null },
                changes: [],
                beads: [],
                cases: [],
                tests: [],
              },
            ],
            warnings: [],
            skipped: [],
          }),
        );
      }
      return Promise.resolve(json({ layout: "sdd", requirements: [], warnings: [], skipped: [] }));
    }
    if (url.startsWith("/api/qa/cases")) {
      if (options.casesByProject?.[project]) return Promise.resolve(options.casesByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json({
            cases: [
              {
                id: "tc-login-1",
                title: "Login E2E test",
                capability: "auth",
                type: "e2e",
                priority: "P1",
                result: "passed",
                effective_result: "passed",
                reqs: ["REQ-AUTH-1"],
                bug: null,
                file: "tests/tc-login-1.e2e.md",
              },
            ],
            counts: { by_capability: [], by_type: [] },
          }),
        );
      }
      return Promise.resolve(json({ cases: [], counts: { by_capability: [], by_type: [] } }));
    }
    return Promise.resolve(json({ error: "unexpected" }, 404));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const pressCtrlK = (init: KeyboardEventInit = { key: "k", ctrlKey: true }) => {
  const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
  act(() => {
    document.dispatchEvent(event);
  });
  return event;
};

beforeEach(() => {
  window.history.replaceState(null, "", "/beads?project=alpha");
  window.sessionStorage.clear();
  window.localStorage.clear();
  forgetConfiguredProjects();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("JumpPalette", () => {
  it("REQ-UI-154 opens via Ctrl+K, Cmd+K (even inside another input), and openJumpPalette()", async () => {
    stub();
    render(
      <>
        <input aria-label="other" />
        <JumpPalette />
      </>,
    );
    screen.getByLabelText("other").focus();
    const event = pressCtrlK({ key: "K", metaKey: true });
    expect(event.defaultPrevented).toBe(true);
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Search objects" }));
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    act(() => openJumpPalette());
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeTruthy();
  });

  it("REQ-UI-154 ignores other modifier combinations", () => {
    stub();
    render(<JumpPalette />);
    expect(pressCtrlK({ key: "k", ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false);
    expect(pressCtrlK({ key: "k", ctrlKey: true, altKey: true }).defaultPrevented).toBe(false);
    expect(pressCtrlK({ key: "k" }).defaultPrevented).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("REQ-UI-154 defaults to current project and lazily loads other projects only when All projects is toggled", async () => {
    const fetchMock = stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.type(input, "login");
    await screen.findByText("Login page");

    expect(fetchMock.mock.calls.some(([u]) => u.includes("project=beta"))).toBe(false);
    expect(screen.queryByText("Billing login")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "All projects" }));
    expect(await screen.findByText("Billing login")).toBeTruthy();
    expect(fetchMock.mock.calls.some(([u]) => u.includes("project=beta"))).toBe(true);
  });

  it("REQ-UI-154 filters by type chips and supports empty-query browsing when a chip is selected", async () => {
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    await screen.findByRole("dialog", { name: "Search" });

    const chipGroup = screen.getByRole("group", { name: "Filter by type" });
    await userEvent.click(within(chipGroup).getByRole("button", { name: /^Milestones/ }));
    expect(await screen.findByText("M1 Auth Release")).toBeTruthy();
    expect(screen.queryByText("Login page")).toBeNull();

    await userEvent.click(within(chipGroup).getByRole("button", { name: /^Bugs/ }));
    expect(await screen.findByText("Login crash")).toBeTruthy();
    expect(screen.queryByText("Login page")).toBeNull();
  });

  it("REQ-UI-154 navigates to exact URLs for beads, bugs, milestones, REQs, tests, changes, and mockups", async () => {
    stub();
    render(<JumpPalette />);

    const cases: { query: string; expectedPath: string }[] = [
      { query: "a-1", expectedPath: "/beads/alpha/a-1" },
      { query: "a-2", expectedPath: "/beads/alpha/a-2" },
      { query: "m-1", expectedPath: "/milestones/alpha/m-1" },
      { query: "REQ-AUTH-1", expectedPath: "/requirements/matrix?project=alpha&req=REQ-AUTH-1" },
      { query: "tc-login-1", expectedPath: "/tests/alpha/tc-login-1" },
      { query: "login-flow", expectedPath: "/requirements/changes/2026-12-20-login?project=alpha" },
      { query: "login/2026-12-20", expectedPath: "/requirements/mockups?project=alpha&mockup=login%2F2026-12-20" },
    ];

    for (const { query, expectedPath } of cases) {
      act(() => openJumpPalette());
      const input = await screen.findByRole("textbox", { name: "Search objects" });
      await userEvent.type(input, query);
      await screen.findAllByRole("option");
      await userEvent.keyboard("{Enter}");
      await vi.waitFor(() => expect(window.location.pathname + window.location.search).toBe(expectedPath));
    }
  });

  it("REQ-UI-154 navigates with ArrowDown/ArrowUp and updates active project when jumping across projects", async () => {
    rememberProject("alpha");
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.click(await screen.findByRole("button", { name: "All projects" }));
    expect(document.activeElement).toBe(input);
    const chipGroup = screen.getByRole("group", { name: "Filter by type" });
    await userEvent.click(within(chipGroup).getByRole("button", { name: /^Bugs/ }));
    await userEvent.type(input, "login");
    await screen.findByText("Login crash");
    await screen.findByText("Billing login");
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(2);
    expect(options[0].textContent).toContain("alpha");
    expect(options[0].getAttribute("aria-selected")).toBe("true");
    expect(options[1].textContent).toContain("beta");
    expect(options[1].getAttribute("aria-selected")).toBe("false");

    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[1].getAttribute("aria-selected")).toBe("true");
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("false");

    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getAllByRole("option")[0].getAttribute("aria-selected")).toBe("true");

    await userEvent.keyboard("{ArrowDown}{Enter}");
    await vi.waitFor(() => expect(window.location.pathname).toBe("/beads/beta/b-1"));
    expect(window.sessionStorage.getItem("gin-console-project")).toBe("beta");
  });

  it("REQ-UI-154 alerts on failed beads while keeping other projects searchable and silently skipping missing QA", async () => {
    stub({
      beadsByProject: {
        beta: () => json({ error: "boom" }, 500),
      },
      casesByProject: {
        alpha: () => json({ error: "no qa", cause: "missing" }, 502),
      },
    });
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.click(await screen.findByRole("button", { name: "All projects" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load beta");
    await userEvent.type(input, "a-1");
    expect(await screen.findByText("Login page")).toBeTruthy();
  });

  it("REQ-UI-154 shows quick 'Search all projects' action when 0 matches in current project", async () => {
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.type(input, "billing");
    expect(await screen.findByText("No matches found")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Search all projects" }));
    expect(document.activeElement).toBe(input);
    expect(await screen.findByText("Billing login")).toBeTruthy();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(window.location.pathname).toBe("/beads/beta/b-1"));
  });

  it("REQ-UI-154 clicking an option navigates to its URL and closes the dialog", async () => {
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.type(input, "a-1");
    const option = await screen.findByRole("option", { name: /Login page/ });
    await userEvent.click(option);
    await vi.waitFor(() => expect(window.location.pathname).toBe("/beads/alpha/a-1"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("REQ-UI-154 reopening without Refresh reuses cached project data and resets typed text", async () => {
    const fetchMock = stub();
    render(<JumpPalette />);
    const beadsCalls = () => fetchMock.mock.calls.filter(([u]) => u.startsWith("/api/beads")).length;

    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.type(input, "login");
    await screen.findByText("Login page");
    await vi.waitFor(() => expect(screen.queryByLabelText("Loading search data")).toBeNull());
    const beforeReopen = beadsCalls();
    expect(beforeReopen).toBe(1);

    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    act(() => openJumpPalette());
    const reopenedInput = await screen.findByRole("textbox", { name: "Search objects" });
    expect(reopenedInput).toHaveValue("");
    await userEvent.type(reopenedInput, "login");
    expect(await screen.findByText("Login page")).toBeTruthy();
    expect(beadsCalls()).toBe(beforeReopen);
  });

  it("REQ-UI-154 reopening after an initial /api/projects/beads failure retries and succeeds", async () => {
    let failProjects = true;
    stub({
      projectsResponse: () => (failProjects ? json({ error: "projects failed" }, 502) : json(projects)),
    });
    render(<JumpPalette />);

    act(() => openJumpPalette());
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load projects");

    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    failProjects = false;
    act(() => openJumpPalette());
    await vi.waitFor(() => expect(screen.queryByText("Could not load projects")).toBeNull());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.type(input, "a-1");
    expect(await screen.findByText("Login page")).toBeTruthy();
  });

  it("REQ-UI-154 pressing Ctrl+K while already open returns focus to the input", async () => {
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    const allBtn = await screen.findByRole("button", { name: "All projects" });
    allBtn.focus();
    expect(document.activeElement).toBe(allBtn);

    pressCtrlK();
    expect(document.activeElement).toBe(input);
  });

  it("REQ-UI-154 scrolls selected option into view on keyboard navigation but not on mouse hover", async () => {
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.type(input, "login");
    await screen.findByText("Login page");
    await screen.findByText("Login crash");

    const options = screen.getAllByRole("option");
    const spies = options.map((opt) => {
      const spy = vi.fn();
      opt.scrollIntoView = spy;
      return spy;
    });

    await userEvent.hover(options[1]);
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    expect(spies[1]).not.toHaveBeenCalled();

    await userEvent.keyboard("{ArrowUp}");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(spies[0]).toHaveBeenCalledWith({ block: "nearest" });
  });
});
