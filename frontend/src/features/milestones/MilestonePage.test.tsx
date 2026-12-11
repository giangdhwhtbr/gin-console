import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetConfiguredProjects, rememberProject, resolveProject, setFavorite } from "@/app/project";
import { bead, json } from "@/features/beads/beadFixtures";
import type { BeadSummary } from "@/features/beads/api";
import type { MilestoneDetail } from "./api";
import { clearEmail, setEmail } from "@/app/identity";
import { getOrigin } from "@/app/origin";
import { detail, epicPlan, stubMilestones } from "./milestoneFixtures";
import { MilestonePage } from "./MilestonePage";

beforeEach(() => {
  forgetConfiguredProjects();
  setFavorite(null);
  rememberProject("first");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(current: MilestoneDetail, preview: (start: string) => Response | Promise<Response> = (start) => json({ ...current, schedule_start: start, preview: true }), search = "") {
  window.history.replaceState(null, "", `/milestones/alpha/m-1${search}`);
  const fetchMock = stubMilestones((url) => {
    const start = url.searchParams.get("start");
    return start === null ? json(current) : preview(start);
  });
  render(<MilestonePage project="alpha" id="m-1" />);
  return fetchMock;
}
const row = async (id: string) => (await screen.findByRole("link", { name: id })).closest("li") ?? document.body;
const bars = (li: HTMLElement) => [...li.querySelectorAll<HTMLElement>("[data-bar]")];
/** The left edge and the width of the one bar of a row, in px. */
const placed = (li: HTMLElement) => {
  const [bar] = bars(li);
  return { x: parseFloat(bar.style.transform.replace("translateX(", "")), width: parseFloat(bar.style.width) };
};
const line = (name: string) => document.querySelector<HTMLElement>(`[data-line="${name}"]`);

const OVERFLOW = detail(
  [
    epicPlan("e-a", {
      planned_start: "2026-11-02",
      planned_end: "2026-11-06",
      estimate_days: 5,
      warnings: [{ code: "overflow", days: 2, count: null }],
    }),
  ],
  { end: "2026-11-04", finish: "2026-11-06", overflow_days: 2, today: "2026-11-04" },
);

describe("MilestonePage", () => {
  it("REQ-UI-063 titles the page with the milestone once it has loaded", async () => {
    open(detail([epicPlan("e-a")], { title: "Autumn" }));
    await waitFor(() => expect(document.title).toBe("Autumn · alpha · gin-console"));
  });

  it("REQ-UI-124 a known project of the path becomes current", async () => {
    open(detail([epicPlan("e-a")]));
    await row("e-a");
    expect(resolveProject("", ["alpha", "first"])).toBe("alpha");
  });

  it("REQ-UI-126 an unknown project of the path gets a notice and leaves the current project alone", async () => {
    window.history.replaceState(null, "", "/milestones/zzz/m-1");
    const mock = stubMilestones(() => json({}));
    render(<MilestonePage project="zzz" id="m-1" />);
    expect(await screen.findByText("No project zzz is configured")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "alpha" })).toHaveAttribute("href", "/milestones?project=alpha");
    expect(mock.mock.calls.some(([input]) => (typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url).startsWith("/api/milestones"))).toBe(false);
    expect(resolveProject("", ["alpha", "first"])).toBe("first");
  });

  it("REQ-MILESTONE-UI-032 the header exports the WBS of this milestone", async () => {
    open(OVERFLOW);
    await userEvent.click(await screen.findByRole("button", { name: "Export WBS" }));
    expect(await screen.findByRole("menuitem", { name: "Excel (.xlsx)" })).toHaveAttribute("href", "/api/milestones/alpha/wbs?milestone=m-1&format=xlsx");
  });

  it("REQ-MILESTONE-UI-003 header states the outcome", async () => {
    open(OVERFLOW);
    expect(await screen.findByRole("heading", { name: "Beta readiness" })).toBeInTheDocument();
    expect(screen.getByText("Finishes 6 Nov, 2 working days past the end")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-003 REQ-MILESTONE-UI-024 overflow shown: one bar runs past the end line, hatched there, with its verdict", async () => {
    open(OVERFLOW);
    const a = await row("e-a");
    const [bar, ...others] = bars(a);
    expect(others).toHaveLength(0);
    expect([bar.style.width, bar.style.transform]).toEqual(["660px", "translateX(0px)"]); // 5 working days of 132px
    expect(bar.querySelector<HTMLElement>("[data-overflow]")?.style.width).toBe("264px"); // from the end line (3 days) to the bar's end
    expect(a).toHaveTextContent("2 working days past the end");
    expect(line("end")?.style.left).toBe(`${300 + 3 * 132}px`); // label 300, 660 px over 5 working days
  });

  it("REQ-MILESTONE-UI-003 today from the JSON, whatever the browser's date", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2030-01-01T12:00:00Z") });
    try {
      open(OVERFLOW);
      await row("e-a");
      expect(line("today")?.style.left).toBe(`${300 + 2 * 132 + 66}px`);
    } finally {
      vi.useRealTimers();
    }
  });

  it("REQ-MILESTONE-UI-003 external blocker named", async () => {
    open(
      detail([
        epicPlan("e-a", {
          warnings: [{ code: "external_blocker", days: null, count: null }],
          external_depends_on: [{ id: "E9", milestone: "M2" }],
        }),
      ]),
    );
    expect(await row("e-a")).toHaveTextContent("Blocked by E9 (in M2)");
  });

  it("REQ-MILESTONE-UI-003 weekend skipped", async () => {
    open(detail([epicPlan("e-a", { planned_start: "2026-11-05", planned_end: "2026-11-09" })], { finish: "2026-11-09" }));
    const a = await row("e-a");
    expect(bars(a)).toHaveLength(1);
    // Thu, Fri, the weekend (2 x 8px) and Mon: 3 working days of 64.4px (the plot shares the 10 working days of the axis)
    expect(placed(a).width).toBeCloseTo(3 * 64.4 + 16);
  });

  it("REQ-MILESTONE-UI-004 preview: picker defaults to kickoff, redraws from the picked date with the command", async () => {
    const fetchMock = open(detail([epicPlan("e-a")], { status: "scheduled", kickoff: "2026-11-09" }), (start) =>
      json(detail([epicPlan("e-a", { planned_start: "2026-11-16", planned_end: "2026-11-18" })], { status: "scheduled", schedule_start: start, preview: true, finish: "2026-11-18" })),
    );
    const picker = await screen.findByLabelText("Kick-start date");
    expect(picker).toHaveValue("2026-11-09");
    fireEvent.change(picker, { target: { value: "2026-11-16" } });
    await waitFor(() => expect(placed(document.querySelector<HTMLElement>("[data-epic='e-a']") ?? document.body).x).toBeGreaterThan(0));
    expect(screen.getByText(/Preview from Mon 16 Nov\. Nothing changes until you run:/)).toBeInTheDocument();
    expect(screen.getByText("gin milestone kickstart m-1 --date 2026-11-16")).toBeInTheDocument();
    expect(window.location.search).toBe("?start=2026-11-16");
    expect(fetchMock.mock.calls.some(([input]) => typeof input === "string" && input.includes("start=2026-11-16"))).toBe(true);
  });

  it("REQ-MILESTONE-UI-004 Reset returns to the current plan", async () => {
    open(detail([epicPlan("e-a")]), undefined, "?start=2026-11-16");
    await userEvent.click(await screen.findByRole("button", { name: "Reset" }));
    expect(window.location.search).toBe("");
    await waitFor(() => expect(screen.queryByText(/Preview from/)).toBeNull());
  });

  it("REQ-MILESTONE-UI-004 preview loading: the banner shows and no plan is drawn", async () => {
    open(detail([epicPlan("e-a")]), () => new Promise<Response>(() => undefined), "?start=2026-11-16");
    expect(await screen.findByText(/Preview from Mon 16 Nov\./)).toBeInTheDocument();
    expect(screen.getByText("Loading preview…")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-bar]")).toHaveLength(0);
  });

  const later = (start: string) =>
    json(detail([epicPlan("e-a", { planned_start: "2026-11-16", planned_end: "2026-11-18" })], { schedule_start: start, preview: true }));

  it("REQ-MILESTONE-UI-004 picking a second date never draws the first preview under it", async () => {
    open(detail([epicPlan("e-a")]), (start) => (start === "2026-11-16" ? later(start) : new Promise<Response>(() => undefined)), "?start=2026-11-16");
    await waitFor(() => expect(document.querySelectorAll("[data-bar]").length).toBeGreaterThan(0));
    fireEvent.change(screen.getByLabelText("Kick-start date"), { target: { value: "2026-11-23" } });
    expect(await screen.findByText(/Preview from Mon 23 Nov\./)).toBeInTheDocument();
    expect(document.querySelectorAll("[data-bar]")).toHaveLength(0);
  });

  it("REQ-MILESTONE-UI-004 a second date that fails shows the error and no bars", async () => {
    open(
      detail([epicPlan("e-a")]),
      (start) => (start === "2026-11-16" ? later(start) : json({ error: "dependency cycle: A -> B -> A", cause: null }, 502)),
      "?start=2026-11-16",
    );
    await waitFor(() => expect(document.querySelectorAll("[data-bar]").length).toBeGreaterThan(0));
    fireEvent.change(screen.getByLabelText("Kick-start date"), { target: { value: "2026-11-23" } });
    expect(await screen.findByText("dependency cycle: A -> B -> A")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-bar]")).toHaveLength(0);
  });

  it.each(["2026-02-31", "2026-13-45", "2026-00-10"])("REQ-MILESTONE-UI-004 an impossible ?start=%s is ignored: no banner, the current plan", async (date) => {
    open(detail([epicPlan("e-a")]), undefined, `?start=${date}`);
    expect(bars(await row("e-a"))).toHaveLength(1);
    expect(screen.queryByText(/Preview from/)).toBeNull();
  });

  it.each(["active", "closed"])("REQ-MILESTONE-UI-004 %s milestone: no picker", async (status) => {
    open(detail([epicPlan("e-a")], { status }));
    await row("e-a");
    expect(screen.queryByLabelText("Kick-start date")).toBeNull();
  });

  it("REQ-MILESTONE-UI-004 preview fails: the error and no bars", async () => {
    open(detail([epicPlan("e-a")]), () => json({ error: "dependency cycle: A -> B -> A", cause: null }, 502));
    fireEvent.change(await screen.findByLabelText("Kick-start date"), { target: { value: "2026-11-16" } });
    expect(await screen.findByText("dependency cycle: A -> B -> A")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-bar]")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-005 a milestone that cannot be read names the cause", async () => {
    window.history.replaceState(null, "", "/milestones/alpha/m-1");
    stubMilestones(() => json({ error: "milestones need providers.task_tracking: beads", cause: "tracking" }, 502));
    render(<MilestonePage project="alpha" id="m-1" />);
    expect(await screen.findByText("This project tracks tasks in markdown")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-003 an empty milestone says how to add epics", async () => {
    open(detail([], { finish: null }));
    expect(await screen.findByText(/No epics in this milestone/)).toBeInTheDocument();
    expect(within(document.body).getByText("/roadmap --milestone m-1")).toBeInTheDocument();
  });

  const mBeads = [
    bead("m2", { issue_type: "milestone" }),
    bead("m3", { issue_type: "milestone" }),
    bead("e1", { issue_type: "epic", parent: "m2", milestone: "m2", blocked_by: ["x"] }),
    bead("e2", { issue_type: "epic", parent: "m2", milestone: "m2", status: "in_progress" }),
    bead("x", { issue_type: "epic", parent: "m3", milestone: "m3" }),
  ];
  const openBeads = (search: string, id = "m2", beads: BeadSummary[] | ((url: URL) => Response) = mBeads) => {
    window.history.replaceState(null, "", `/milestones/alpha/${id}${search}`);
    const fetchMock = stubMilestones(() => json(detail([epicPlan("e1"), epicPlan("e2")], { id })), beads);
    render(<MilestonePage project="alpha" id={id} />);
    return fetchMock;
  };
  const graphNode = (id: string) => screen.findByRole("button", { name: new RegExp(`^${id}`) });

  it("REQ-MILESTONE-UI-018 the Beads tab lists the milestone's beads and has no Milestone filter", async () => {
    openBeads("?tab=beads");
    expect(await screen.findByText("Title e1")).toBeInTheDocument();
    expect(screen.getByText("Title e2")).toBeInTheDocument();
    expect(screen.queryByText("Title x")).toBeNull();
    expect(screen.queryByText("Milestone")).toBeNull();
  });

  it("REQ-BEADS-024 the Beads tab of a milestone offers Me first and filters by it", async () => {
    setEmail("ann@example.com");
    openBeads("?tab=beads", "m2", [
      bead("m2", { issue_type: "milestone" }),
      bead("e1", { issue_type: "epic", parent: "m2", milestone: "m2", assignee: "ann@example.com" }),
      bead("e2", { issue_type: "epic", parent: "m2", milestone: "m2", assignee: "bob" }),
    ]);
    await screen.findByText("Title e1");
    await userEvent.click(screen.getByRole("button", { name: "Assignee" }));
    const me = await screen.findByRole("checkbox", { name: "Me" });
    expect(screen.getAllByRole("checkbox").filter((box) => box !== screen.queryByRole("switch", { name: "Show closed" }))[0]).toBe(me);
    await userEvent.click(me);
    await waitFor(() => expect(window.location.search).toContain("assignee=me"));
    expect(screen.queryByText("Title e2")).toBeNull();
    expect(screen.getByText("Title e1")).toBeInTheDocument();
    clearEmail();
  });

  it("REQ-MILESTONE-UI-018 the view and the filters are kept in the URL", async () => {
    openBeads("?tab=beads");
    await userEvent.click(await screen.findByRole("button", { name: "Board" }));
    await waitFor(() => expect(window.location.search).toBe("?tab=beads&view=board"));
    await userEvent.click(screen.getByRole("button", { name: "Status" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "open" }));
    await waitFor(() => expect(window.location.search).toBe("?tab=beads&status=open&view=board"));
  });

  it("REQ-MILESTONE-UI-018 changing the tab keeps only start and zoom", async () => {
    openBeads("?tab=beads&view=board&status=open&start=2026-11-10&zoom=2w");
    await userEvent.click(await screen.findByRole("tab", { name: "Gantt" }));
    expect(window.location.search).toBe("?start=2026-11-10&zoom=2w");
    await userEvent.click(screen.getByRole("tab", { name: "Beads" }));
    expect(window.location.search).toBe("?tab=beads&start=2026-11-10&zoom=2w");
  });

  const retroNotes = [
    { id: "1", author: "lead", created_at: "2026-11-10T10:00:00Z", text: "[gin close] m2\nDelivered: shipped", truncated: false },
    { id: "2", author: "ann", created_at: "2026-11-11T10:00:00Z", text: "[gin retro] m2 ann\nWent well: x", truncated: false },
    { id: "3", author: "bao", created_at: "2026-11-11T11:00:00Z", text: "[gin retro] m2 bao\nWent well: y", truncated: false },
  ];
  const openRetro = (search: string, notes: typeof retroNotes) => {
    window.history.replaceState(null, "", `/milestones/alpha/m2${search}`);
    stubMilestones(() => json(detail([epicPlan("e1")], { id: "m2" })), mBeads, notes);
    render(<MilestonePage project="alpha" id="m2" />);
  };

  it("REQ-MILESTONE-UI-018 the tabs are Gantt, Beads, Retro and Readiness", async () => {
    openRetro("", []);
    expect((await screen.findAllByRole("tab")).map((t) => t.id)).toEqual(["tab-gantt", "tab-beads", "tab-retro", "tab-readiness"]);
  });

  it("REQ-MILESTONE-UI-018 tab=readiness opens the Readiness tab, and changing tab keeps only start and zoom", async () => {
    openRetro("?tab=readiness&status=open&start=2026-11-10&zoom=2w", []);
    expect(await screen.findByRole("tab", { name: "Readiness", selected: true })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Gantt" }));
    expect(window.location.search).toBe("?start=2026-11-10&zoom=2w");
    await userEvent.click(screen.getByRole("tab", { name: "Readiness" }));
    expect(window.location.search).toBe("?tab=readiness&start=2026-11-10&zoom=2w");
  });

  it("REQ-MILESTONE-UI-019 tab=retro opens the Retro tab, counted by member", async () => {
    openRetro("?tab=retro", retroNotes);
    expect(await screen.findByRole("tab", { name: "Retro 2", selected: true })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Close" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ann" })).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-019 no retros: the tab has no number and the panel says how to add one", async () => {
    openRetro("?tab=retro", []);
    expect(await screen.findByText(/No retros yet/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Retro" })).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-019 a comments failure shows in the tab and the label has no number", async () => {
    window.history.replaceState(null, "", "/milestones/alpha/m2?tab=retro");
    stubMilestones(() => json(detail([epicPlan("e1")], { id: "m2" })), mBeads, () => json({ error: "boom" }, 500));
    render(<MilestonePage project="alpha" id="m2" />);
    expect(await screen.findByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Retro" })).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-018 changing from the Retro tab keeps only start and zoom", async () => {
    openRetro("?tab=retro&start=2026-11-10&zoom=2w", retroNotes);
    await userEvent.click(await screen.findByRole("tab", { name: /^Retro/ }));
    await userEvent.click(screen.getByRole("tab", { name: "Gantt" }));
    expect(window.location.search).toBe("?start=2026-11-10&zoom=2w");
    await userEvent.click(screen.getByRole("tab", { name: /^Retro/ }));
    expect(window.location.search).toBe("?tab=retro&start=2026-11-10&zoom=2w");
  });

  it("REQ-MILESTONE-UI-018 the old Graph link opens the Graph view of the Beads tab", async () => {
    openBeads("?tab=graph");
    expect(await screen.findByRole("tab", { name: "Beads", selected: true })).toBeInTheDocument();
    expect(window.location.search).toBe("?tab=beads&view=graph");
    expect(await graphNode("e1")).toHaveAttribute("data-external", "false");
    expect(await graphNode("x")).toHaveAttribute("data-external", "true");
  });

  it("REQ-MILESTONE-UI-018 REQ-UI-143 Clear filters keeps the milestone", async () => {
    openBeads("?tab=beads&view=board&status=open");
    await userEvent.click(await screen.findByRole("button", { name: "Clear filters" }));
    expect(window.location.pathname + window.location.search).toBe("/milestones/alpha/m2?tab=beads&view=board");
  });

  it("REQ-MILESTONE-UI-018 a closed milestone shows its closed beads without Show closed", async () => {
    const fetchMock = openBeads("?tab=beads", "m1", (url) =>
      json(url.searchParams.get("closed") === "1" ? [bead("c1", { status: "closed", milestone: "m1" })] : []),
    );
    expect(await screen.findByText("Title c1")).toBeInTheDocument();
    const urls = fetchMock.mock.calls.map(([u]) => (typeof u === "string" ? u : u instanceof URL ? u.href : u.url));
    expect(urls.some((u) => u.startsWith("/api/beads?") && u.includes("closed=1"))).toBe(true);
  });

  it("REQ-UI-073 the Beads tab remembers its place and the milestone title for the breadcrumb of a bead page", async () => {
    window.history.replaceState(null, "", "/milestones/alpha/m2?tab=beads&view=board");
    stubMilestones(() => json(detail([epicPlan("e1")], { id: "m2", title: "Checkout v2" })), []);
    render(<MilestonePage project="alpha" id="m2" />);
    await screen.findByRole("button", { name: "Board" });
    expect(getOrigin()).toMatchObject({
      kind: "milestone",
      path: "/milestones/alpha/m2",
      search: "?tab=beads&view=board",
      project: "alpha",
      label: "Checkout v2",
    });
  });

  it("REQ-UI-073 a milestone that is still loading is not remembered under the title of the previous one", async () => {
    window.history.replaceState(null, "", "/milestones/alpha/m1");
    stubMilestones((url) =>
      url.pathname.endsWith("/m2") ? new Promise<Response>(() => {}) : json(detail([epicPlan("e1")], { id: "m1", title: "First" })),
    );
    const { rerender } = render(<MilestonePage project="alpha" id="m1" />);
    await waitFor(() => expect(getOrigin().label).toBe("First"));
    window.history.replaceState(null, "", "/milestones/alpha/m2");
    rerender(<MilestonePage project="alpha" id="m2" />);
    await waitFor(() => expect(getOrigin()).toMatchObject({ path: "/milestones/alpha/m2", label: null }));
  });

  it("REQ-UI-073 every tab of the milestone page remembers its place", async () => {
    window.history.replaceState(null, "", "/milestones/alpha/m2");
    stubMilestones(() => json(detail([epicPlan("e1")], { id: "m2", title: "Checkout v2" })), []);
    render(<MilestonePage project="alpha" id="m2" />);
    await waitFor(() => expect(getOrigin()).toMatchObject({ kind: "milestone", path: "/milestones/alpha/m2", search: "", project: "alpha", label: "Checkout v2" }));
  });

  const LONG = detail([epicPlan("e-a", { planned_start: "2026-11-02", planned_end: "2026-11-27", estimate_days: 20 })], {
    end: "2026-11-27",
    finish: "2026-11-27",
    today: "2026-11-11",
  });
  const range = () => document.querySelector("[data-range]")?.textContent;
  const pressed = () => within(screen.getByRole("group", { name: "Zoom" })).getByRole("button", { pressed: true });

  it("REQ-MILESTONE-UI-011 whole milestone by default fills the width", async () => {
    open(OVERFLOW);
    await row("e-a");
    expect(pressed()).toHaveTextContent("Whole milestone");
    expect(document.querySelector<HTMLElement>("[data-scroller] > div")?.style.width).toBe("960px");
    expect(range()).toBeUndefined();
  });

  it("REQ-MILESTONE-UI-011 two weeks from today, kept in the URL", async () => {
    open(LONG);
    await row("e-a");
    await userEvent.click(screen.getByRole("button", { name: "2 weeks" }));
    expect(window.location.search).toBe("?zoom=2w");
    expect(pressed()).toHaveTextContent("2 weeks");
    expect(range()).toBe("9 Nov – 22 Nov");
  });

  it("REQ-MILESTONE-UI-011 unknown zoom is the whole milestone", async () => {
    open(LONG, undefined, "?zoom=3w");
    await row("e-a");
    expect(pressed()).toHaveTextContent("Whole milestone");
  });

  it("REQ-MILESTONE-UI-011 zoom kept with the preview and the tabs", async () => {
    open(detail([epicPlan("e-a")], { status: "scheduled", kickoff: "2026-11-09" }), (start) =>
      json(detail([epicPlan("e-a", { planned_start: "2026-11-16", planned_end: "2026-11-18" })], { status: "scheduled", schedule_start: start, preview: true, finish: "2026-11-18" })),
      "?zoom=1w",
    );
    fireEvent.change(await screen.findByLabelText("Kick-start date"), { target: { value: "2026-11-16" } });
    expect(window.location.search).toBe("?start=2026-11-16&zoom=1w");
    await waitFor(() => expect(placed(document.querySelector<HTMLElement>("[data-epic='e-a']") ?? document.body).x).toBeGreaterThan(0));
    expect(pressed()).toHaveTextContent("1 week");
    await userEvent.click(screen.getByRole("tab", { name: "Beads" }));
    expect(window.location.search).toBe("?tab=beads&start=2026-11-16&zoom=1w");
  });

  const epicBeads = [
    bead("e-a", { issue_type: "epic", child_counts: { total: 2, closed: 1, prep_total: 0, prep_closed: 0 } }),
    bead("e-a.2", { parent: "e-a", status: "in_progress", title: "Wire the pager" }),
    bead("e-a.1", { parent: "e-a", status: "closed", closed_at: "2026-11-01T04:15:36Z" }),
    bead("e-b.1", { parent: "e-b" }),
  ];
  const openWithBeads = (beadsAnswer: BeadSummary[] | ((url: URL) => Response)) => {
    window.history.replaceState(null, "", "/milestones/alpha/m-1");
    const fetchMock = stubMilestones(() => json(detail([epicPlan("e-a"), epicPlan("e-b"), epicPlan("e-c")])), beadsAnswer);
    render(<MilestonePage project="alpha" id="m-1" />);
    return fetchMock;
  };

  it("REQ-MILESTONE-UI-015 expand an epic to list its children; the others stay collapsed", async () => {
    const fetchMock = openWithBeads(epicBeads);
    const toggle = await screen.findByRole("button", { name: "Show 2 child beads of e-a" });
    expect(await row("e-a")).toHaveTextContent("1/2");
    expect(fetchMock.mock.calls.some(([input]) => typeof input === "string" && input.startsWith("/api/beads") && input.includes("closed=1"))).toBe(true);
    expect(within(await row("e-c")).queryByRole("button")).toBeNull();
    expect(await row("e-c")).not.toHaveTextContent("closed");
    expect(document.querySelectorAll("[data-child]")).toHaveLength(0);
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const children = [...document.querySelectorAll<HTMLElement>("[data-child]")];
    expect(children.map((c) => c.dataset.child)).toEqual(["e-a.1", "e-a.2"]);
    expect(children[0]).toHaveTextContent("closed 1 Nov");
    expect(children[1]).toHaveTextContent("Wire the pager");
    expect(children[1]).toHaveTextContent("In progress");
    expect(within(children[0]).getByRole("link", { name: ".1" })).toHaveAttribute("href", "/beads/alpha/e-a.1");
    expect(children[0].querySelector("[data-shade]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Show 1 child bead of e-b" })).toHaveAttribute("aria-expanded", "false");
  });

  it("REQ-MILESTONE-UI-015 beads unavailable: no expand buttons, the plan still drawn", async () => {
    openWithBeads(() => json({ error: "bd failed" }, 502));
    const a = await row("e-a");
    expect(bars(a)).toHaveLength(1);
    await waitFor(() => expect(within(a).queryByRole("button")).toBeNull());
    expect(a).not.toHaveTextContent("closed");
  });

  it("REQ-MILESTONE-UI-017 lanes shown in the header", async () => {
    open({ ...OVERFLOW, lanes: 2 });
    const header = (await screen.findByRole("heading", { name: "Beta readiness" })).closest("header") ?? document.body;
    expect(within(header).getByText("2 lanes")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-017 older gin-workflow: no lane count", async () => {
    open(OVERFLOW);
    const header = (await screen.findByRole("heading", { name: "Beta readiness" })).closest("header") ?? document.body;
    expect(within(header).queryByText(/\blanes?\b/)).toBeNull();
  });

  it("REQ-MILESTONE-UI-020 integration, deadline and away in the header", async () => {
    open({ ...OVERFLOW, integration: "2026-11-24", deadline: "2026-11-28", away: { ann: ["2026-11-18..2026-11-20"], bao: ["2026-11-25"] } });
    const header = (await screen.findByRole("heading", { name: "Beta readiness" })).closest("header") ?? document.body;
    expect(within(header).getByText("Integration 24 Nov")).toBeInTheDocument();
    expect(within(header).getByText("Deadline 28 Nov")).toBeInTheDocument();
    expect(within(header).getByText("Away: ann 18–20 Nov, bao 25 Nov")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-020 older gin-workflow: none of them shown", async () => {
    open(OVERFLOW);
    const header = (await screen.findByRole("heading", { name: "Beta readiness" })).closest("header") ?? document.body;
    expect(within(header).queryByText(/Integration|Deadline|Away/)).toBeNull();
    expect(within(header).getByText("Beta readiness")).toBeInTheDocument();
  });

  const headerOf = async () => (await screen.findByRole("heading", { name: "Beta readiness" })).closest("header") ?? document.body;

  it("REQ-MILESTONE-UI-021 Kicked off", async () => {
    open({ ...OVERFLOW, velocity: { committed_points: 13, completed_points: 8, added_points: 3, spilled_points: 0, spilled_epics: [], say_do: 0.62, days_per_point: 1.4, planned_days_per_point: 1.2, accuracy: 0.86 } });
    const header = await headerOf();
    const fact = (label: string) => within(header).getByText(label).nextElementSibling;
    expect(["Committed", "Completed", "Added", "Commitment met", "Days per point"].map((label) => `${label} ${fact(label)?.textContent}`)).toEqual([
      "Committed 13 pt",
      "Completed 8 pt",
      "Added 3 pt",
      "Commitment met 62%",
      "Days per point 1.4 (planned 1.2, accuracy 0.86)",
    ]);
    expect(within(header).queryByText("Spilled")).toBeNull();
    // REQ-UI-110: labels muted, values strong
    expect(within(header).getByText("Committed")).toHaveClass("text-muted-foreground");
    expect(within(header).getByText("13 pt")).toHaveClass("font-medium");
  });

  it("shows spilled points in the header and moved-out epics with destination links", async () => {
    open({
      ...OVERFLOW,
      status: "closed",
      velocity: { committed_points: 52, completed_points: 39, added_points: 0, spilled_points: 13, spilled_epics: ["e-9", "e-10"], say_do: 0.75, days_per_point: null, planned_days_per_point: null, accuracy: null },
      moved_out: [
        { id: "e-9", title: "Carry-over work", status: "open", points: 8, moved_out_to: "m-2" },
        { id: "e-10", title: "Dropped scope", status: "deferred", points: 5, moved_out_to: null },
      ],
    });
    const header = await headerOf();
    expect(within(header).getByText("Spilled").nextElementSibling).toHaveTextContent("13 pt");
    const list = screen.getByRole("list", { name: "Moved out epics" });
    expect(screen.getByRole("heading", { name: "Moved out (2)" })).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "Carry-over work" })).toHaveAttribute("href", "/beads/alpha/e-9");
    expect(within(list).getByRole("link", { name: "m-2" })).toHaveAttribute("href", "/milestones/alpha/m-2");
    expect(within(list).getByText("8 pt")).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "Dropped scope" })).toHaveAttribute("href", "/beads/alpha/e-10");
    expect(within(list).getByText(/Unassigned/)).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-021 Not kicked off", async () => {
    open({ ...OVERFLOW, velocity: { committed_points: null, completed_points: 0, added_points: 0, spilled_points: 0, spilled_epics: [], say_do: null, days_per_point: null, planned_days_per_point: null, accuracy: null } });
    const header = await headerOf();
    expect(within(header).getByText("Not kicked off")).toBeInTheDocument();
    expect([...header.querySelectorAll("dt")].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent])).toEqual([
      ["Kick-off", "Not kicked off"],
      ["Completed", "0 pt"],
    ]);
    expect(header).not.toHaveTextContent("Days per point");
  });

  it("REQ-MILESTONE-UI-021 Older gin-workflow: no velocity in the header", async () => {
    open(OVERFLOW);
    const header = await headerOf();
    expect(header).not.toHaveTextContent(/Committed|Not kicked off|Days per point|Commitment met/);
    expect(within(header).getByText("Beta readiness")).toBeInTheDocument();
  });

  it("REQ-MILESTONE-UI-003 lane-bound dates: B starts after A on one lane", async () => {
    open(
      detail(
        [
          epicPlan("e-a", { planned_start: "2026-11-09", planned_end: "2026-11-10", estimate_days: 2 }),
          epicPlan("e-b", { planned_start: "2026-11-11", planned_end: "2026-11-12", estimate_days: 2 }),
        ],
        { start: "2026-11-09", end: "2026-11-13", schedule_start: "2026-11-09", finish: "2026-11-12", lanes: 1 },
      ),
    );
    const a = placed(await row("e-a"));
    const b = placed(await row("e-b"));
    expect(b.x).toBe(a.x + a.width);
  });
});

describe("MilestonePage Gantt merge gates", () => {
  it("REQ-MILESTONE-UI-015 merge gate and lane", async () => {
    window.history.replaceState(null, "", "/milestones/alpha/m-1");
    const kids = [
      bead("e-1", { issue_type: "epic", child_counts: { total: 1, closed: 0, prep_total: 0, prep_closed: 0 } }),
      bead("t-1", { parent: "e-1", lane: "be", labels: ["track:1"] }),
      bead("g-1", { parent: "e-1", title: "external: p#2", waits_for: { plan: "p", number: 2, track_id: null, lane: null } }),
    ];
    stubMilestones(() => json(detail([epicPlan("e-1")])), kids);
    render(<MilestonePage project="alpha" id="m-1" />);
    await userEvent.click(await screen.findByRole("button", { name: /child bead of e-1/ }));
    expect(document.querySelector("[data-epic='e-1']")).toHaveTextContent("0/1");
    const rows = [...document.querySelectorAll<HTMLElement>("[data-child]")];
    expect(rows.map((r) => r.dataset.child)).toEqual(["t-1"]);
    expect(within(rows[0]).getByText("be")).toBeInTheDocument();
  });
});
