import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rememberProject, resolveProject, setFavorite, switchProject } from "@/app/project";
import { bead, json } from "@/features/beads/beadFixtures";
import { entry, forecast, forecastEpic, list, stubMilestones } from "./milestoneFixtures";
import { MilestonesPage } from "./MilestonesPage";

beforeEach(() => {
  setFavorite(null);
  rememberProject("alpha");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(body: Response, beads: Parameters<typeof stubMilestones>[1] = []) {
  window.history.replaceState(null, "", "/milestones?project=alpha&view=list");
  stubMilestones(() => body, beads);
  render(<MilestonesPage />);
}
const rowOf = async (title: string) => (await screen.findByRole("link", { name: title })).closest("li") ?? document.body;

describe("MilestonesPage", () => {
  it("REQ-UI-124 shows the current project in the URL, with no project select of its own", async () => {
    window.history.replaceState(null, "", "/milestones");
    stubMilestones(() => json(list([entry("m-1", { title: "Beta" })])));
    render(<MilestonesPage />);
    await rowOf("Beta");
    expect(window.location.search).toBe("?project=alpha");
    expect(screen.queryByLabelText("Project")).not.toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-032 the header exports the WBS of the project, without a milestone", async () => {
    open(json(list([entry("m-1", { title: "Beta" })])));
    await userEvent.click(await screen.findByRole("button", { name: "Export WBS" }));
    expect(await screen.findByRole("menuitem", { name: "Markdown (.md)" })).toHaveAttribute("href", "/api/milestones/alpha/wbs?format=md");
  });

  it("REQ-UI-126 an unknown project gets a notice and no milestones request", async () => {
    window.history.replaceState(null, "", "/milestones?project=zzz");
    const mock = stubMilestones(() => json(list([])));
    render(<MilestonesPage />);
    expect(await screen.findByText("No project zzz is configured")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "alpha" })).toHaveAttribute("href", "/milestones?project=alpha");
    expect(mock.mock.calls.some(([input]) => (typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url).startsWith("/api/milestones"))).toBe(false);
    expect(resolveProject("", ["alpha"])).toBe("alpha");
  });

  it("REQ-UI-107 the seven-column grid starts only when the list container is wide, so the title column never collapses", async () => {
    open(json(list([entry("m-1", { title: "Beta" })])));
    const row = await rowOf("Beta");
    const list_ = screen.getByRole("list", { name: "Milestones" });
    expect(list_.parentElement).toHaveClass("@container");
    expect(row).toHaveClass("@min-[60rem]:grid-cols-[8rem_minmax(0,1fr)_11rem_4rem_5.5rem_8.5rem_6rem]");
    expect(row.className).not.toMatch(/(^|\s)md:/);
    expect(list_.firstElementChild).toHaveClass("hidden", "@min-[60rem]:grid");
    expect(list_.firstElementChild?.className).not.toMatch(/(^|\s)md:/);
  });

  it("REQ-MILESTONE-UI-001 lists milestones with status, period, progress and warnings", async () => {
    open(
      json(
        list([
          entry("m-2", { title: "Hardening", status: "planned", start: "2026-12-01", end: "2026-12-18", warnings: 0 }),
          entry("m-1", { title: "Beta", status: "active", kickoff: "2026-11-02", epics: { total: 6, closed: 2 }, warnings: 2 }),
        ]),
      ),
    );
    const beta = await rowOf("Beta");
    expect(within(beta).getByText("Active")).toBeInTheDocument();
    expect(beta).toHaveTextContent("Kicks off 2 Nov");
    expect(beta).toHaveTextContent("2 Nov – 18 Dec");
    // REQ-MILESTONE-UI-001: the epics as a strand, the warnings after a dashed glyph
    expect(within(beta).getByRole("img", { name: "2 done, 4 ready of 6 epics" })).toHaveTextContent("2/6");
    expect(beta).toHaveTextContent("2 warnings");
    expect(beta.querySelector('svg[data-glyph="deferred"]')).not.toBeNull();
    const hardening = await rowOf("Hardening");
    expect(within(hardening).getByText("Planned")).toBeInTheDocument();
    expect(hardening).toHaveTextContent("None");
    const titles = screen.getAllByRole("link").map((a) => a.textContent);
    expect(titles.indexOf("Beta")).toBeLessThan(titles.indexOf("Hardening"));
    expect(screen.getByRole("link", { name: "Beta" })).toHaveAttribute("href", "/milestones/alpha/m-1");
  });

  it("REQ-MILESTONE-UI-001 a milestone without dates shows No dates and its error, after the dated ones; a long title has a tooltip", async () => {
    const long = "A".repeat(120);
    open(
      json(
        list([
          entry("m-4", { title: "M4", start: null, end: null, error: "M4 has no start/end metadata" }),
          entry("m-1", { title: long }),
        ]),
      ),
    );
    const m4 = await rowOf("M4");
    expect(m4).toHaveTextContent("No dates");
    expect(m4).toHaveTextContent("M4 has no start/end metadata");
    expect(screen.getByRole("link", { name: long }).closest("[title]")).toHaveAttribute("title", long);
    const titles = screen.getAllByRole("link").map((a) => a.textContent);
    expect(titles.indexOf(long)).toBeLessThan(titles.indexOf("M4"));
    expect(await rowOf(long)).toHaveTextContent("2 Nov – 18 Dec");
  });

  it("REQ-MILESTONE-UI-001 does not show the unassigned_epics count", async () => {
    open(json(list([entry("m-1", { title: "Beta" })], { unassigned_epics: 4 })));
    await rowOf("Beta");
    expect(screen.queryByText(/roadmap epics? (isn't|aren't) in a milestone/)).toBeNull();
  });

  const epic = (id: string, overrides: Parameters<typeof bead>[1] = {}) => bead(id, { issue_type: "epic", title: `Epic ${id}`, ...overrides });

  it("REQ-MILESTONE-UI-010 lists the epics without a parent, with links and a matching count", async () => {
    open(json(list([entry("m-1")])), [
      epic("e-a", { labels: ["roadmap"] }),
      epic("e-b"),
      epic("e-c", { parent: "m-1" }),
      epic("e-d", { parent: "e-a" }),
      bead("t-1", { title: "Task t-1" }),
    ]);
    expect(await screen.findByRole("heading", { name: "Epics not in a milestone (2)" })).toBeInTheDocument();
    const section = within(screen.getByRole("list", { name: "Epics not in a milestone" }));
    expect(section.getAllByRole("listitem")).toHaveLength(2);
    expect(section.getByRole("link", { name: "Epic e-a" })).toHaveAttribute("href", "/beads/alpha/e-a");
    expect(section.getByRole("link", { name: "Epic e-b" })).toHaveAttribute("href", "/beads/alpha/e-b");
    expect(section.getByText("roadmap")).toBeInTheDocument();
    expect(screen.getByText("Add them with /roadmap --milestone <id>.")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-010 Show closed fetches closed beads and lists closed epics dimmed", async () => {
    const fetchMock = stubMilestones(() => json(list([entry("m-1")])), [epic("e-a"), epic("e-e", { status: "closed" })]);
    window.history.replaceState(null, "", "/milestones?project=alpha&view=list");
    render(<MilestonesPage />);
    expect(await screen.findByRole("heading", { name: "Epics not in a milestone (1)" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "Show closed" }));
    expect(await screen.findByRole("heading", { name: "Epics not in a milestone (2)" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Epic e-e" }).closest("li")).toHaveClass("text-muted-foreground");
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([input]) => typeof input === "string" && input.includes("/api/beads?project=alpha&closed=1"))).toBe(true),
    );
  });

  it("REQ-MILESTONE-UI-010 says every epic is in a milestone when none is left", async () => {
    open(json(list([entry("m-1")])), [epic("e-c", { parent: "m-1" })]);
    expect(await screen.findByRole("heading", { name: "Epics not in a milestone (0)" })).toBeInTheDocument();
    expect(screen.getByText("Every epic is in a milestone.")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-010 a beads failure stays in the section and Retry refetches", async () => {
    let fail = true;
    open(json(list([entry("m-1", { title: "Beta" })])), () => (fail ? json({ error: "bd failed" }, 502) : json([epic("e-a")])));
    expect(await screen.findByText("Epics couldn't be loaded")).toBeInTheDocument();
    expect(await rowOf("Beta")).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { name: "Epics not in a milestone (1)" })).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-001 shows a list entry's error in place of progress and warnings", async () => {
    open(
      json(
        list([
          entry("m-1", { title: "Beta" }),
          entry("m-2", { title: "Hardening", error: "dependency cycle: A -> B -> A", warnings: null, finish: null }),
        ]),
      ),
    );
    const hardening = await rowOf("Hardening");
    expect(hardening).toHaveTextContent("dependency cycle: A -> B -> A");
    expect(within(hardening).queryByRole("img", { name: /epics$/ })).toBeNull();
    expect(within(await rowOf("Beta")).getByRole("img", { name: /epics$/ })).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-001 an empty project says how to create a milestone", async () => {
    open(json(list([])));
    expect(await screen.findByText(/No milestones in alpha yet/)).toBeInTheDocument();
    expect(screen.getByText(/gin milestone create/)).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-005 old gin-workflow: says to run the installer", async () => {
    open(json({ error: "this gin has no milestone command", cause: "outdated" }, 502));
    expect(await screen.findByText("Milestones need a newer gin")).toBeInTheDocument();
    expect(screen.getByText("gin-workflow/install.sh")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-005 markdown tracking: says milestones need Beads", async () => {
    open(json({ error: "milestones need providers.task_tracking: beads", cause: "tracking" }, 502));
    expect(await screen.findByText("This project tracks tasks in markdown")).toBeInTheDocument();
    expect(screen.getByText(/providers\.task_tracking: beads/)).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-005 unknown schema: names it and lists nothing", async () => {
    open(json({ error: "gin reports milestone schema 2", cause: "schema" }, 502));
    expect(await screen.findByText("gin reports milestone schema 2")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Milestones" })).toBeNull();
  });

  it("REQ-MILESTONE-UI-016 shows the forecast card above the list", async () => {
    open(json(list([entry("m-1", { title: "Beta" })], { forecast: forecast(), today: "2026-11-08" })));
    const card = await screen.findByRole("region", { name: "Project forecast" });
    const listEl = screen.getByRole("list", { name: "Milestones" });
    expect(card.compareDocumentPosition(listEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("REQ-MILESTONE-UI-016 no card without a forecast", async () => {
    open(json(list([entry("m-1", { title: "Beta" })])));
    await rowOf("Beta");
    expect(screen.queryByRole("region", { name: "Project forecast" })).toBeNull();
  });

  it("REQ-MILESTONE-UI-001 lanes and finish", async () => {
    open(
      json(
        list(
          [
            entry("m-1", { title: "Beta", lanes: 2, start: "2026-11-02", end: "2026-11-12", finish: "2026-11-23" }),
            entry("m-2", { title: "Hardening", lanes: 1, start: "2026-11-16", end: "2026-12-04", finish: "2026-12-01" }),
          ],
          { today: "2026-11-08" },
        ),
      ),
    );
    const beta = await rowOf("Beta");
    expect(beta).toHaveTextContent("2 lanes");
    expect(within(beta).getByText("Finishes 23 Nov")).toHaveClass("text-state-blocked");
    const hardening = await rowOf("Hardening");
    expect(hardening).toHaveTextContent("1 lane");
    expect(within(hardening).getByText("Finishes 1 Dec")).not.toHaveClass("text-state-blocked");
  });

  it("REQ-MILESTONE-UI-001 finish is in the warning color when late by today, never for a closed milestone", async () => {
    open(
      json(
        list(
          [
            entry("m-1", { title: "Beta", status: "active", start: "2026-11-02", end: "2026-11-12", finish: "2026-11-10" }),
            entry("m-2", { title: "Old", status: "closed", start: "2026-10-01", end: "2026-10-12", finish: "2026-10-30" }),
          ],
          { today: "2026-11-16" },
        ),
      ),
    );
    expect(within(await rowOf("Beta")).getByText("Finishes 10 Nov")).toHaveClass("text-state-blocked");
    expect(within(await rowOf("Old")).getByText("Finishes 30 Oct")).not.toHaveClass("text-state-blocked");
  });

  it("REQ-MILESTONE-UI-001 say/do", async () => {
    const v = { committed_points: 13, completed_points: 8, added_points: 3, spilled_points: 0, spilled_epics: [], say_do: 0.62, days_per_point: 1.4, planned_days_per_point: 1.2, accuracy: 0.86 };
    open(
      json(
        list([
          entry("m-1", { title: "Beta", velocity: v }),
          entry("m-2", { title: "Hardening", velocity: { ...v, say_do: null } }),
          entry("m-3", { title: "Launch", velocity: null }),
        ]),
      ),
    );
    expect(await rowOf("Beta")).toHaveTextContent("Commitment met 62%");
    for (const title of ["Hardening", "Launch"]) {
      const row = await rowOf(title);
      expect(row).not.toHaveTextContent("Commitment met");
      expect(within(row).getByText("–", { selector: "span.tabular-nums" })).toBeInTheDocument();
    }
    expect(within(screen.getByRole("list", { name: "Milestones" })).getByText("Commitment met", { selector: "li[aria-hidden] span" })).toBeInTheDocument();
  });

  it("draws moved-out epics in the strand of a closed milestone and as a note on an open milestone", async () => {
    open(
      json(
        list([
          entry("m-1", {
            title: "Sprint 1",
            status: "closed",
            epics: { total: 12, closed: 7, moved_out: 5, in_progress: 0, blocked: 0, ready: 0, deferred: 0 },
          }),
          entry("m-2", {
            title: "Sprint 2",
            status: "active",
            epics: { total: 6, closed: 2, moved_out: 1, in_progress: 1, blocked: 0, ready: 3, deferred: 0 },
          }),
        ]),
      ),
    );
    const closed = await rowOf("Sprint 1");
    expect(within(closed).getByRole("img", { name: "7 done, 5 moved out of 12 epics" })).toHaveTextContent("7/12");
    expect(within(closed).getByText("5 moved out")).toBeInTheDocument();
    const active = await rowOf("Sprint 2");
    expect(within(active).getByRole("img", { name: "2 done, 1 in progress, 3 ready of 6 epics" })).toHaveTextContent("2/6");
    expect(within(active).getByText("1 moved out")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-001 older gin-workflow: a dash for lanes", async () => {
    open(json(list([entry("m-1", { title: "Beta", lanes: null })])));
    expect(within(await rowOf("Beta")).getAllByText("–")).toHaveLength(2); // lanes and say/do
  });
  describe("views", () => {
    const openAt = (path: string, data = list([entry("m-1", { title: "Beta" })], { forecast: forecast({ epics: [forecastEpic("e-1")] }) })) => {
      window.history.replaceState(null, "", path);
      const mock = stubMilestones(() => json(data));
      render(<MilestonesPage />);
      return mock;
    };
    const milestoneCalls = (mock: ReturnType<typeof stubMilestones>) =>
      mock.mock.calls.filter(([input]) => (typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url).startsWith("/api/milestones")).length;
    const nav = () => within(screen.getByRole("navigation", { name: "View" }));

    it("REQ-MILESTONE-UI-033 Default view: the Timeline, marked current, with no view in the URL", async () => {
      openAt("/milestones?project=alpha");
      expect(await screen.findByRole("region", { name: "Timeline" })).toBeInTheDocument();
      expect(nav().getByRole("link", { name: "Timeline" })).toHaveAttribute("aria-current", "page");
      expect(nav().getByRole("link", { name: "List" })).not.toHaveAttribute("aria-current");
      expect(window.location.search).toBe("?project=alpha");
      expect(screen.queryByRole("list", { name: "Milestones" })).not.toBeInTheDocument();
    });

    it("REQ-MILESTONE-UI-033 another view value shows the Timeline and is left alone", async () => {
      openAt("/milestones?project=alpha&view=grid");
      expect(await screen.findByRole("region", { name: "Timeline" })).toBeInTheDocument();
      expect(window.location.search).toBe("?project=alpha&view=grid");
    });

    it("REQ-MILESTONE-UI-033 List: the URL gets view=list, the list and the forecast card show, and nothing is requested again", async () => {
      const mock = openAt("/milestones?project=alpha");
      await screen.findByRole("region", { name: "Timeline" });
      await userEvent.click(nav().getByRole("link", { name: "List" }));
      expect(await screen.findByRole("list", { name: "Milestones" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Project forecast" })).toBeInTheDocument();
      expect(window.location.search).toBe("?project=alpha&view=list");
      expect(nav().getByRole("link", { name: "List" })).toHaveAttribute("aria-current", "page");
      await userEvent.click(nav().getByRole("link", { name: "Timeline" }));
      expect(await screen.findByRole("region", { name: "Timeline" })).toBeInTheDocument();
      expect(window.location.search).toBe("?project=alpha");
      expect(milestoneCalls(mock)).toBe(1);
    });

    it("REQ-MILESTONE-UI-033 changing the view keeps closed and zoom", async () => {
      openAt("/milestones?project=alpha&closed=1&zoom=quarters");
      await screen.findByRole("region", { name: "Timeline" });
      await userEvent.click(nav().getByRole("link", { name: "List" }));
      expect(new URLSearchParams(window.location.search).toString()).toBe("project=alpha&closed=1&zoom=quarters&view=list");
    });

    it("REQ-MILESTONE-UI-033 choosing another project keeps view and closed, not zoom", () => {
      expect(switchProject("/milestones", "?project=alpha&view=list&closed=1&zoom=weeks", "beta")).toBe("/milestones?project=beta&view=list&closed=1");
    });

    it("REQ-MILESTONE-UI-033 the project redirect keeps view, closed and zoom, in place", async () => {
      const length = window.history.length;
      openAt("/milestones?view=list&closed=1&zoom=weeks");
      expect(await screen.findByRole("list", { name: "Milestones" })).toBeInTheDocument();
      const query = new URLSearchParams(window.location.search);
      expect(Object.fromEntries(query)).toEqual({ project: "alpha", view: "list", closed: "1", zoom: "weeks" });
      expect(window.history.length).toBe(length);
    });

    it("REQ-MILESTONE-UI-036 the zoom buttons write zoom, Months removes it", async () => {
      openAt("/milestones?project=alpha");
      await userEvent.click(await screen.findByRole("button", { name: "Quarters" }));
      expect(window.location.search).toBe("?project=alpha&zoom=quarters");
      expect(screen.getByRole("button", { name: "Quarters" })).toHaveAttribute("aria-pressed", "true");
      await userEvent.click(screen.getByRole("button", { name: "Months" }));
      expect(window.location.search).toBe("?project=alpha");
    });

    it("REQ-MILESTONE-UI-037 Show closed writes closed=1 and removes it again", async () => {
      openAt("/milestones?project=alpha");
      const box = await screen.findByRole("checkbox", { name: "Show closed" });
      await userEvent.click(box);
      expect(window.location.search).toBe("?project=alpha&closed=1");
      expect(screen.getByRole("checkbox", { name: "Show closed" })).toBeChecked();
      await userEvent.click(screen.getByRole("checkbox", { name: "Show closed" }));
      expect(window.location.search).toBe("?project=alpha");
    });

    it("REQ-MILESTONE-UI-034 the project finish shows under the title in both views", async () => {
      const data = list([entry("m-1", { title: "Beta" })], { today: "2026-11-26", forecast: forecast({ finish: "2026-12-22", deadline: "2026-12-11", overflow_days: 7, epics: [] }) });
      openAt("/milestones?project=alpha", data);
      expect(await screen.findByText("Project finishes 22 Dec")).toBeInTheDocument();
      expect(screen.getByText("7 working days late")).toBeInTheDocument();
      await userEvent.click(nav().getByRole("link", { name: "List" }));
      expect(screen.getByText("Project finishes 22 Dec")).toBeInTheDocument();
    });

    it("REQ-MILESTONE-UI-001 the List view keeps the columns, the forecast card and the rows", async () => {
      openAt("/milestones?project=alpha&view=list");
      const header = (await screen.findByRole("list", { name: "Milestones" })).firstElementChild as HTMLElement;
      for (const column of ["Status", "Milestone", "Period", "Parallel lanes", "Commitment met", "Epics", "Warnings"]) expect(within(header).getByText(column)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Beta" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Project forecast" })).toBeInTheDocument();
    });
  });
});
