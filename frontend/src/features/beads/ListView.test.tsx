import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bead, json, stubBeads } from "./beadFixtures";
import { BeadsPage } from "./BeadsPage";
import { clearOrigin, rememberOpen } from "@/app/origin";

beforeEach(() => {
  clearOrigin();
  window.history.replaceState(null, "", "/beads");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ListView", () => {
  it("REQ-UI-044 REQ-UI-107 Long id keeps the title and the first block does not wrap on a phone", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    const id = "ex-payments-provider-migration-and-reconciliation-2026";
    stubBeads(() =>
      json([
        bead(id, { issue_type: "epic", child_counts: { total: 1, closed: 0, prep_total: 1, prep_closed: 0 }, title: "Payments migration", assignee: "a-very-long-assignee-name", labels: ["p-label"] }),
        bead("c-1", { parent: id, title: "Child" }),
        bead("c-2", { parent: id, title: "Prep child", labels: ["prep"] }),
      ]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");
    const row = within(tree).getByRole("treeitem", { name: /Payments migration/ });
    expect(within(row).getByRole("button", { name: `Expand ${id}` })).toBeInTheDocument();
    const shown = within(row).getByText(id);
    expect(shown).toHaveAttribute("title", id);
    expect(shown).toHaveClass("min-w-0", "truncate");
    expect(shown.parentElement).toHaveClass("min-w-0", "shrink");
    // the title owns the full primary line while the id and metadata sit cleanly below it
    expect(within(row).getByText("Payments migration").parentElement).toHaveClass("min-w-32", "truncate");
    // the strand gives way to the title when the title cell is narrow
    const strand = within(row).getByRole("img", { name: /of 1 tracks/ });
    expect(strand.parentElement).toHaveClass("hidden", "@xl:flex");
    expect(within(row).getByText(/^Prep /)).toHaveClass("hidden", "@xl:inline");
    expect(within(row).getByText("p-label").parentElement).toHaveClass("hidden", "@3xl:flex");
    // the extras clip before the title does
    const group = strand.parentElement!.parentElement!;
    expect(group).toHaveClass("min-w-0", "shrink", "overflow-hidden");
    expect(group).toContainElement(within(row).getByText("p-label"));
    expect(within(row).getByText("Payments migration").parentElement).toHaveAttribute("title", "Payments migration");
    expect(within(row).getByText("a-very-long-assignee-name")).toBeInTheDocument();
  });

  it("REQ-UI-030 List view: shown by default and kept when switching from the Board", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("t-1", { title: "Test task" })]));
    render(<BeadsPage />);
    expect(await screen.findByRole("tree")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tree" })).toBeNull();

    cleanup();

    window.history.replaceState(null, "", "/beads?project=alpha&view=board&q=fix");
    const fetchMock = stubBeads(() => json([bead("t-1", { title: "Fix login", ready: true })]));
    render(<BeadsPage />);
    expect(await screen.findByText("Fix login")).toBeInTheDocument();

    const callsBefore = fetchMock.mock.calls.length;
    await userEvent.click(screen.getByRole("button", { name: "List" }));

    expect(screen.getByRole("tree")).toBeInTheDocument();
    expect(window.location.search).toContain("q=fix");
    expect(fetchMock.mock.calls.length).toBe(callsBefore);
  });

  it("REQ-UI-041 hierarchy: roots, children, unparented, and order", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([
        bead("e-1", { issue_type: "epic", title: "Epic One" }),
        bead("t-1", { parent: "e-1", priority: 1, updated_at: "2026-10-10T00:00:00Z", title: "Task 1" }),
        bead("t-2", { parent: "e-1", priority: 1, updated_at: "2026-10-12T00:00:00Z", title: "Task 2" }),
        bead("t-3", { parent: "e-1", priority: 2, updated_at: "2026-10-11T00:00:00Z", title: "Task 3" }),
        bead("x-1", { title: "Root X" }),
        bead("orphan-1", { parent: "closed-parent", title: "Orphan child" }),
      ]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");

    expect(within(tree).getByRole("treeitem", { name: /e-1/ })).toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /x-1/ })).toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /orphan-1/ })).toBeInTheDocument();
    expect(within(tree).queryByRole("treeitem", { name: /t-1/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Expand e-1" }));
    const t1 = within(tree).getByRole("treeitem", { name: /t-1/ });
    const t2 = within(tree).getByRole("treeitem", { name: /t-2/ });
    const t3 = within(tree).getByRole("treeitem", { name: /t-3/ });
    expect(t1).toHaveAttribute("aria-level", "2");
    expect(t2).toHaveAttribute("aria-level", "2");
    expect(t3).toHaveAttribute("aria-level", "2");

    const items = within(tree).getAllByRole("treeitem");
    const idxT2 = items.indexOf(t2);
    const idxT1 = items.indexOf(t1);
    const idxT3 = items.indexOf(t3);
    expect(idxT2).toBeLessThan(idxT1);
    expect(idxT1).toBeLessThan(idxT3);

    await userEvent.click(screen.getByRole("button", { name: "Collapse e-1" }));
    expect(within(tree).queryByRole("treeitem", { name: /t-1/ })).not.toBeInTheDocument();
  });

  it("REQ-UI-044 row limit: 2100 root beads", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    const beads = Array.from({ length: 2100 }, (_, i) => bead(`r-${i}`, { title: `Root ${i}` }));
    stubBeads(() => json(beads));
    render(<BeadsPage />);

    const tree = await screen.findByRole("tree");
    const items = within(tree).getAllByRole("treeitem");
    expect(items).toHaveLength(2000);
    expect(screen.getByText("100 more not shown")).toBeInTheDocument();
  }, 30_000); // 2000 full rows are slow to build in jsdom, much more so on a loaded machine

  it("REQ-UI-043 filters: match with ancestors, closed beads, assignee, and sprint", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list&q=login");
    stubBeads((url) => {
      const closed = url.searchParams.get("closed") === "1";
      const list = [
        bead("e-1", { issue_type: "epic", title: "Epic Auth" }),
        bead("t-login", { parent: "e-1", title: "Fix login" }),
        bead("t-search", { parent: "e-1", title: "Add search" }),
        bead("e-2", { issue_type: "epic", title: "Epic Closed" }),
        bead("t-open", { parent: "e-2", title: "Open task" }),
        bead("t-closed", { parent: "e-2", title: "Closed task", status: "closed" }),
        bead("e-3", { issue_type: "epic", title: "Epic Assignees" }),
        bead("t-fe", { parent: "e-3", title: "Frontend task", assignee: "alice" }),
        bead("t-be", { parent: "e-3", title: "Backend task", assignee: "bob" }),
        bead("e-4", { issue_type: "epic", title: "Epic Sprints", labels: ["sprint:sprint-1"] }),
        bead("t-closed-sprint", { parent: "e-4", title: "Closed Sprint task", status: "closed" }),
      ];
      return json(closed ? list : list.filter((b) => b.status !== "closed"));
    });
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");

    expect(within(tree).getByRole("treeitem", { name: /e-1/ })).toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /t-login/ })).toBeInTheDocument();
    expect(within(tree).queryByRole("treeitem", { name: /t-search/ })).not.toBeInTheDocument();

    cleanup();

    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    render(<BeadsPage />);
    const tree2 = await screen.findByRole("tree");

    await userEvent.click(within(tree2).getByRole("button", { name: "Expand e-2" }));
    expect(within(tree2).getByRole("treeitem", { name: /t-open/ })).toBeInTheDocument();
    expect(within(tree2).queryByRole("treeitem", { name: /t-closed/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText("Show closed"));
    const tree2Updated = await screen.findByRole("tree");
    expect(within(tree2Updated).getByRole("treeitem", { name: /t-closed/ })).toBeInTheDocument();

    cleanup();

    window.history.replaceState(null, "", "/beads?project=alpha&view=list&assignee=alice");
    render(<BeadsPage />);
    const tree3 = await screen.findByRole("tree");

    expect(within(tree3).getByRole("treeitem", { name: /e-3/ })).toBeInTheDocument();
    expect(within(tree3).getByRole("treeitem", { name: /t-fe/ })).toBeInTheDocument();
    expect(within(tree3).queryByRole("treeitem", { name: /t-be/ })).not.toBeInTheDocument();

    cleanup();

    window.history.replaceState(null, "", "/beads?project=alpha&view=list&sprint=sprint-1");
    render(<BeadsPage />);
    const tree4 = await screen.findByRole("tree");

    expect(within(tree4).getByRole("treeitem", { name: /e-4/ })).toBeInTheDocument();
    expect(within(tree4).getByRole("treeitem", { name: /t-closed-sprint/ })).toBeInTheDocument();

    cleanup();

    window.history.replaceState(null, "", "/beads?project=alpha&view=list&status=ready");
    stubBeads(() =>
      json([
        bead("e-state", { issue_type: "epic", title: "State Epic" }),
        bead("t-ready", { parent: "e-state", title: "Ready task", status: "open", ready: true }),
        bead("t-blocked", { parent: "e-state", title: "Blocked task", status: "open", blocked: true }),
      ]),
    );
    render(<BeadsPage />);
    const treeState = await screen.findByRole("tree");
    expect(within(treeState).getByRole("treeitem", { name: /t-ready/ })).toBeInTheDocument();
    expect(within(treeState).queryByRole("treeitem", { name: /t-blocked/ })).not.toBeInTheDocument();
  });

  it("REQ-UI-044 rows: node fields, epic progress, expand/collapse all, and plain text", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list&closed=1");
    stubBeads(() =>
      json([
        bead("e-progress", { issue_type: "epic", title: "Progress Epic", child_counts: { total: 5, closed: 3, prep_total: 0, prep_closed: 0 } }),
        bead("k-1", { parent: "e-progress", status: "closed", priority: 1, issue_type: "task", title: "Task 1" }),
        bead("k-2", { parent: "e-progress", status: "closed", priority: 2, issue_type: "bug", title: "Bug 2" }),
        bead("k-3", { parent: "e-progress", status: "closed", priority: 3, issue_type: "feature", title: "Feature 3" }),
        bead("k-4", { parent: "e-progress", status: "open", priority: 1, issue_type: "task", title: "Task 4" }),
        bead("k-5", { parent: "e-progress", status: "open", priority: 2, issue_type: "task", title: "Task 5" }),
        bead("xss-1", { title: "<script>window.hacked = 1</script>" }),
      ]),
    );
    const { container } = render(<BeadsPage />);
    const tree = await screen.findByRole("tree");

    // REQ-UI-138 REQ-UI-044 epic progress: a strand of 5 beads and "3/5"
    const strand = within(tree).getByRole("img", { name: /^3 done, 2 ready of 5 tracks$/ });
    expect(strand).toHaveTextContent("3/5");
    expect(strand.querySelectorAll("g[data-bead]")).toHaveLength(5);
    expect(within(tree).getByText("<script>window.hacked = 1</script>")).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Expand all" }));
    const k1 = within(tree).getByRole("treeitem", { name: /k-1/ });
    expect(k1).toBeInTheDocument();

    expect(within(k1).getByText("k-1")).toBeInTheDocument();
    expect(within(k1).getByText("Task 1")).toBeInTheDocument();
    expect(within(k1).getByText("Done")).toBeInTheDocument();
    expect(within(k1).getByText("P1")).toBeInTheDocument();
    expect(within(k1).queryByText("task")).toBeNull(); // REQ-UI-067 only a bug shows its type

    await userEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(within(tree).queryByRole("treeitem", { name: /k-1/ })).not.toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /e-progress/ })).toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /xss-1/ })).toBeInTheDocument();
  });

  it("REQ-UI-130 a list row shows the strand 3/5 from the child counts with Show closed off and the closed children not loaded", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([
        bead("e-hid", { issue_type: "epic", title: "Hidden closed", child_counts: { total: 5, closed: 3, prep_total: 0, prep_closed: 0 } }),
        bead("h-4", { parent: "e-hid", title: "Open 4" }),
        bead("h-5", { parent: "e-hid", title: "Open 5" }),
      ]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");
    expect(within(tree).getByRole("img", { name: /3 done.*of 5 tracks/ })).toHaveTextContent("3/5");
  });

  it("REQ-UI-044 epic with a prep task: strand 1/2, Prep 0/1 and a chip on p-1 only", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list&closed=1");
    stubBeads(() =>
      json([
        bead("e-1", { issue_type: "epic", title: "Epic", child_counts: { total: 2, closed: 1, prep_total: 1, prep_closed: 0 } }),
        bead("t-1", { parent: "e-1", status: "closed", title: "Track 1" }),
        bead("t-2", { parent: "e-1", title: "Track 2" }),
        bead("p-1", { parent: "e-1", title: "Prep 1", labels: ["prep", "prep:mockup"] }),
      ]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");
    // REQ-UI-138 Prep apart: a strand of 2 beads, "1/2" and "Prep 0/1"
    const strand = within(tree).getByRole("img", { name: /1 done, 1 ready of 2 tracks/ });
    expect(strand).toHaveTextContent("1/2");
    expect(strand.querySelectorAll("g[data-bead]")).toHaveLength(2);
    expect(within(tree).getByText("Prep 0/1")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Expand all" }));
    const chip = (id: string) => within(within(tree).getByRole("treeitem", { name: new RegExp(id) })).queryByText("Prep");
    expect(chip("p-1")).toHaveClass("text-muted-foreground"); // REQ-UI-140 the word, no pill
    expect(chip("p-1")).not.toHaveAttribute("data-slot", "badge");
    expect(chip("t-1")).toBeNull();
    expect(chip("t-2")).toBeNull();
  });

  it("REQ-UI-044 an epic with only prep tasks shows no strand", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([bead("e-1", { issue_type: "epic", child_counts: { total: 0, closed: 0, prep_total: 1, prep_closed: 0 } }), bead("p-1", { parent: "e-1", labels: ["prep"] })]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");
    expect(within(tree).getByText("Prep 0/1")).toBeInTheDocument();
    expect(within(tree).queryByRole("img")).toBeNull();
  });

  it("REQ-UI-045 selection: clicking updates URL and initial selection opens branch", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([
        bead("e-1", { issue_type: "epic", title: "Epic 1" }),
        bead("t-1", { parent: "e-1", title: "Task 1" }),
      ]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");

    await userEvent.click(screen.getByRole("button", { name: "Expand e-1" }));
    const t1 = within(tree).getByRole("treeitem", { name: /t-1/ });
    expect(t1).toHaveAttribute("aria-selected", "false");

    const historyLenBefore = window.history.length;
    await userEvent.click(within(t1).getByText("t-1"));

    expect(t1).toHaveAttribute("aria-selected", "true");
    expect(window.location.search).toContain("select=t-1");
    // REQ-UI-141 the selected row: identity wash and a bar inside its left edge
    expect(t1).toHaveClass("bg-identity-wash", "shadow-[inset_3px_0_0_var(--identity)]");
    expect(window.history.length).toBe(historyLenBefore);

    cleanup();

    window.history.replaceState(null, "", "/beads?project=alpha&view=list&select=t-1");
    render(<BeadsPage />);
    const tree2 = await screen.findByRole("tree");

    const t1Initial = within(tree2).getByRole("treeitem", { name: /t-1/ });
    expect(t1Initial).toBeInTheDocument();
    expect(t1Initial).toHaveAttribute("aria-selected", "true");
  });

  describe("details panel only while selected", () => {
    const two = () => stubBeads(() => json([bead("t-1", { title: "Task 1" }), bead("t-2", { title: "Task 2" })]));

    it("REQ-UI-045 nothing selected: no panel and a single column", async () => {
      window.history.replaceState(null, "", "/beads?project=alpha&view=list");
      two();
      render(<BeadsPage />);
      const tree = await screen.findByRole("tree");
      expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
      expect(tree.parentElement?.parentElement?.parentElement).not.toHaveClass("lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]");
    });

    it("REQ-UI-045 select a row: the panel shows and the grid has two columns", async () => {
      window.history.replaceState(null, "", "/beads?project=alpha&view=list");
      two();
      render(<BeadsPage />);
      const tree = await screen.findByRole("tree");
      await userEvent.click(within(tree).getByRole("treeitem", { name: /t-1/ }));
      expect(screen.getByRole("complementary", { name: "Bead details" })).toBeInTheDocument();
      expect(tree.parentElement?.parentElement?.parentElement).toHaveClass("lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]");
    });

    it("REQ-UI-045 close button clears the selection and focuses the row", async () => {
      window.history.replaceState(null, "", "/beads?project=alpha&view=list&select=t-1");
      two();
      render(<BeadsPage />);
      await screen.findByRole("tree");
      await userEvent.click(screen.getByRole("button", { name: "Close details" }));
      expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
      expect(window.location.search).not.toContain("select=");
      expect(document.querySelector('[role="treeitem"][data-id="t-1"]')).toHaveFocus();
    });

    it("REQ-UI-045 Escape on a row closes the panel and keeps focus on the row", async () => {
      window.history.replaceState(null, "", "/beads?project=alpha&view=list&select=t-1");
      two();
      render(<BeadsPage />);
      const tree = await screen.findByRole("tree");
      within(tree).getByRole("treeitem", { name: /t-1/ }).focus();
      await userEvent.keyboard("{Escape}");
      expect(window.location.search).not.toContain("select=");
      expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
      expect(document.querySelector('[role="treeitem"][data-id="t-1"]')).toHaveFocus();
    });

    it("REQ-UI-045 closing a selection missing from the list focuses the first row", async () => {
      window.history.replaceState(null, "", "/beads?project=alpha&view=list&select=zz");
      two();
      render(<BeadsPage />);
      await screen.findByRole("tree");
      expect(screen.getByText("Not in the current list")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Close details" }));
      expect(document.querySelector('[role="treeitem"][data-id="t-1"]')).toHaveFocus();
    });
  });

  it("REQ-UI-045 refresh keeps state", async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([
        bead("e-1", { issue_type: "epic", title: "Epic 1" }),
        bead("t-1", { parent: "e-1", title: "Task 1" }),
      ]),
    );
    render(<BeadsPage />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    const tree = screen.getByRole("tree");
    expect(tree).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Expand e-1" }));
    const t1 = within(tree).getByRole("treeitem", { name: /t-1/ });
    expect(t1).toBeInTheDocument();

    fireEvent.click(within(t1).getByText("t-1"));
    expect(t1).toHaveAttribute("aria-selected", "true");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    const treeAfter = screen.getByRole("tree");
    const t1After = within(treeAfter).getByRole("treeitem", { name: /t-1/ });
    expect(t1After).toBeInTheDocument();
    expect(t1After).toHaveAttribute("aria-selected", "true");
  });

  it("REQ-UI-064 REQ-UI-066 tree rows show the state, the type pill and the indicators", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() => json([bead("t-1", { title: "Task One", blocked: true, comment_count: 2 })]));
    render(<BeadsPage />);
    const row = await screen.findByRole("treeitem");
    expect(within(row).getByText("Blocked")).toBeInTheDocument();
    expect(within(row).getByRole("img", { name: "2 comments" })).toBeInTheDocument();
  });

  it("REQ-UI-044 a row shows the id, title link, state, type, priority, indicators, assignee and three labels", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() =>
      json([
        bead("t-1", {
          title: "Fix it",
          blocked: true,
          priority: 1,
          issue_type: "bug",
          assignee: "alice",
          comment_count: 2,
          labels: ["ui", "qa", "a", "b"],
        }),
      ]),
    );
    render(<BeadsPage />);
    const row = await screen.findByRole("treeitem");
    expect(within(row).getByRole("link", { name: "Fix it" })).toHaveAttribute("href", "/beads/alpha/t-1");
    expect(within(row).getByText("Blocked")).toBeInTheDocument();
    expect(within(row).getByText("bug")).toHaveAttribute("data-type", "bug");
    expect(within(row).getByText("bug")).toHaveClass("text-type-bug");
    expect(within(row).getByText("P1")).toHaveClass("font-semibold", "text-foreground");
    expect(within(row).getByRole("img", { name: "2 comments" })).toBeInTheDocument();
    expect(within(row).getByText("alice")).toBeInTheDocument();
    expect(within(row).getAllByText(/^(ui|qa|a)$/)).toHaveLength(3);
    expect(within(row).getByText("ui")).toHaveClass("truncate");
    expect(within(row).getByText("ui")).toHaveAttribute("title", "ui");
    expect(within(row).queryByText("b")).toBeNull();
  });

  it("REQ-UI-045 under 1024px a click opens the bead page", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("t-1", { title: "Task One" })]));
    render(<BeadsPage />);
    await userEvent.click(await screen.findByRole("treeitem", { name: /t-1/ }));
    expect(window.location.pathname).toBe("/beads/alpha/t-1");
  });

  it("REQ-UI-147 Double click on a row opens the bead page", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("t-1", { title: "Task One" })]));
    render(<BeadsPage />);
    await userEvent.dblClick(within(await screen.findByRole("treeitem", { name: /t-1/ })).getByText("t-1"));
    expect(window.location.pathname).toBe("/beads/alpha/t-1");
  });

  it("REQ-UI-147 Double click when the layout moved: the second click on another row is dropped and the first row opens", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("t-1", { title: "Task One" }), bead("t-2", { title: "Task Two" })]));
    render(<BeadsPage />);
    const row1 = await screen.findByRole("treeitem", { name: /t-1/ });
    const row2 = screen.getByRole("treeitem", { name: /t-2/ });
    const selects: string[] = [];
    const record = () => selects.push(new URLSearchParams(window.location.search).get("select") ?? "");
    window.addEventListener("popstate", record);
    fireEvent.click(within(row1).getByText("t-1"), { detail: 1 });
    expect(window.location.search).toContain("select=t-1");
    fireEvent.click(within(row2).getByText("t-2"), { detail: 2 });
    fireEvent.dblClick(within(row2).getByText("t-2"));
    window.removeEventListener("popstate", record);
    expect(window.location.pathname).toBe("/beads/alpha/t-1");
    expect(selects).not.toContain("t-2");
  });

  it("REQ-UI-147 Open/close control: it opens the branch with no select and no navigation", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() =>
      json([bead("e-1", { issue_type: "epic", title: "Epic" }), bead("t-1", { parent: "e-1", title: "Child" })]),
    );
    render(<BeadsPage />);
    const epic = await screen.findByRole("treeitem", { name: /e-1/ });
    await userEvent.click(screen.getByRole("button", { name: "Expand e-1" }));
    expect(epic).toHaveAttribute("aria-expanded", "true");
    expect(window.location.search).not.toContain("select=");
    expect(window.location.pathname).toBe("/beads");
  });

  it("REQ-UI-074 the open branches come back", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() =>
      json([bead("e-1", { issue_type: "epic", title: "Epic" }), bead("t-1", { parent: "e-1", title: "Child" })]),
    );
    render(<BeadsPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Expand e-1" }));
    expect(screen.getByText("Child")).toBeInTheDocument();
    cleanup();
    render(<BeadsPage />);
    expect(await screen.findByText("Child")).toBeInTheDocument();
  });

  it("REQ-UI-074 a remembered bead that is gone is ignored and other projects stay closed", async () => {
    rememberOpen("alpha", ["e-9"]);
    rememberOpen("beta", ["e-1"]);
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() =>
      json([bead("e-1", { issue_type: "epic", title: "Epic" }), bead("t-1", { parent: "e-1", title: "Child" })]),
    );
    render(<BeadsPage />);
    expect(await screen.findByText("Epic")).toBeInTheDocument();
    expect(screen.queryByText("Child")).toBeNull();
  });

  it("REQ-UI-046 Enter on the title link follows the link instead of selecting", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("t-1", { title: "Task One" })]));
    render(<BeadsPage />);
    const link = await screen.findByRole("link", { name: "Task One" });
    link.focus();
    await userEvent.keyboard("{Enter}");
    expect(window.location.pathname).toBe("/beads/alpha/t-1");
  });

  it("REQ-UI-044 the columns follow the width of the list and keep assignee visible at every width", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("t-1", { title: "Task One", assignee: "alice" })]));
    render(<BeadsPage />);
    const row = await screen.findByRole("treeitem");
    expect(row.parentElement?.parentElement).toHaveClass("@container");
    expect(row).toHaveClass("@2xl:grid-cols-[minmax(0,1fr)_6.25rem_2.75rem_2rem_4.25rem_6.5rem]");
    const assignee = within(row).getByText("alice");
    expect(assignee).toHaveClass("block", "truncate");
    expect(assignee).not.toHaveClass("hidden");
    expect(within(row).getByRole("link", { name: "Task One" }).closest("div")).toHaveClass("overflow-hidden");
  });

  it("REQ-UI-044 REQ-UI-067 a row without a type keeps its Type cell, so the priority and later cells stay in their columns", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("b-1", { title: "A bug", issue_type: "bug" }), bead("t-1", { title: "A task" })]));
    render(<BeadsPage />);
    const cellsOf = async (name: RegExp) => Array.from((await screen.findByRole("treeitem", { name })).lastElementChild?.children ?? []);
    const bug = await cellsOf(/A bug/);
    const task = await cellsOf(/A task/);
    expect(task).toHaveLength(bug.length);
    expect(task.findIndex((cell) => cell.hasAttribute("data-priority"))).toBe(2);
    expect(bug.findIndex((cell) => cell.hasAttribute("data-priority"))).toBe(2);
  });

  it("REQ-UI-147 the row is the one tab stop: its title link and open/close control are not", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("e-1", { issue_type: "epic", title: "Epic one" }), bead("t-1", { parent: "e-1", title: "Task one" })]));
    render(<BeadsPage />);
    const row = await screen.findByRole("treeitem", { name: /Epic one/ });
    expect(within(row).getByRole("link", { name: "Epic one" })).toHaveAttribute("tabIndex", "-1");
    expect(within(row).getByRole("button", { name: "Expand e-1" })).toHaveAttribute("tabIndex", "-1");
    expect(within(row).getByRole("button", { name: "Copy id e-1" })).toHaveAttribute("tabIndex", "-1");
  });

  it("REQ-UI-147 a click on the title cell beside the link selects the row", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha");
    stubBeads(() => json([bead("t-1", { title: "Task One" })]));
    render(<BeadsPage />);
    const cell = (await screen.findByRole("link", { name: "Task One" })).parentElement;
    expect(cell).not.toBeNull();
    if (cell !== null) await userEvent.click(cell);
    expect(window.location.pathname).toBe("/beads");
    expect(window.location.search).toContain("select=t-1");
  });

  it("REQ-UI-109 Technical epic: the row shows the kind badge and the complexity and estimate chip", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([
        bead("e-1", { issue_type: "epic", title: "Tech epic", kind: "technical", capabilities: ["beads", "ui"], complexity: "medium", estimate_minutes: 1440 }),
        bead("e-3", { issue_type: "epic", title: "Sized epic", complexity: "high" }),
      ]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");
    const row = within(tree).getByRole("treeitem", { name: /Tech epic/ });
    const badge = within(row).getByText("Technical");
    expect(badge).toHaveClass("min-w-0", "shrink");
    expect(badge).not.toHaveClass("shrink-0");
    expect(badge).toHaveAttribute("title", "Technical");
    expect(within(row).getByText("medium")).toHaveClass("min-w-0", "shrink", "truncate");
    const chip = within(row).getByText("3d");
    // the size badge stays whole: the id and the complexity give way before it (REQ-UI-044)
    expect(chip).toHaveClass("shrink-0");
    expect(chip).not.toHaveClass("hidden");
    expect(chip?.parentElement).not.toHaveClass("hidden");
    expect(within(row).getByText("Tech epic").parentElement).toHaveClass("min-w-32", "truncate");
    expect(within(within(tree).getByRole("treeitem", { name: /Sized epic/ })).getByText("high")).toBeInTheDocument();
  });

  it("REQ-UI-109 Size at every width: the row shows the complexity and the size badge, or the badge alone, outside the hidden group", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([
        bead("e-3", { issue_type: "epic", title: "Pointed epic", complexity: "medium", points: 5, estimate_minutes: 1440 }),
        bead("e-4", { issue_type: "epic", title: "Bare points", points: 3 }),
      ]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");
    expect(within(within(tree).getByRole("treeitem", { name: /Pointed epic/ })).getByText("medium")).toBeInTheDocument();
    expect(within(within(tree).getByRole("treeitem", { name: /Pointed epic/ })).getByText("5 pt")).toBeInTheDocument();
    expect(within(within(tree).getByRole("treeitem", { name: /Bare points/ })).getByText("3 pt")).toBeInTheDocument();
  });

  it("REQ-UI-109 Capability epic: no kind badge and no estimate", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() => json([bead("e-2", { issue_type: "epic", title: "Cap epic", kind: "capability" })]));
    render(<BeadsPage />);
    const row = within(await screen.findByRole("tree")).getByRole("treeitem", { name: /Cap epic/ });
    expect(row).not.toHaveTextContent(/Technical|Parity/);
    expect(row).not.toHaveTextContent(/\d+(\.\d)?d\b/);
    expect(row).not.toHaveTextContent("·");
  });

  it("REQ-UI-110 REQ-UI-140 Priority: P0 and P1 bold in the text colour, P2 muted on the rows", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([bead("p-0", { priority: 0, title: "Zero" }), bead("p-1", { priority: 1, title: "One" }), bead("p-2", { priority: 2, title: "Two" })]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");
    expect(within(within(tree).getByRole("treeitem", { name: /Zero/ })).getByText("P0")).toHaveClass("font-semibold", "text-foreground");
    expect(within(within(tree).getByRole("treeitem", { name: /One/ })).getByText("P1")).toHaveClass("font-semibold", "text-foreground");
    expect(within(within(tree).getByRole("treeitem", { name: /Two/ })).getByText("P2")).toHaveClass("text-muted-foreground");
  });

  it("collapse and expand work while a filter, milestone, or child selection is active", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list&q=Task");
    stubBeads(() =>
      json([
        bead("e-1", { issue_type: "epic", title: "Epic One" }),
        bead("t-1", { parent: "e-1", title: "Task One" }),
        bead("e-2", { issue_type: "epic", title: "Epic Two" }),
        bead("t-2", { parent: "e-2", title: "Task Two" }),
      ]),
    );
    const user = userEvent.setup();
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");

    // matching branches auto-open when filtered
    expect(within(tree).getByRole("treeitem", { name: /t-1/ })).toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /t-2/ })).toBeInTheDocument();

    // collapsing a single branch works even though the filter is active
    await user.click(within(tree).getByRole("button", { name: "Collapse e-1" }));
    expect(within(tree).queryByRole("treeitem", { name: /t-1/ })).toBeNull();
    expect(within(tree).getByRole("treeitem", { name: /t-2/ })).toBeInTheDocument();

    // expanding it back works
    await user.click(within(tree).getByRole("button", { name: "Expand e-1" }));
    expect(within(tree).getByRole("treeitem", { name: /t-1/ })).toBeInTheDocument();

    // Collapse all collapses every branch even while a child is selected
    await user.click(within(tree).getByRole("treeitem", { name: /t-1/ }));
    expect(window.location.search).toContain("select=t-1");
    await user.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(within(tree).queryByRole("treeitem", { name: /t-1/ })).toBeNull();
    expect(within(tree).queryByRole("treeitem", { name: /t-2/ })).toBeNull();

    // Expand all opens every branch again
    await user.click(screen.getByRole("button", { name: "Expand all" }));
    expect(within(tree).getByRole("treeitem", { name: /t-1/ })).toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /t-2/ })).toBeInTheDocument();
  });

  it("clicking Copy or Expand right after selecting a row is not swallowed as a double click", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    stubBeads(() =>
      json([
        bead("e-1", { issue_type: "epic", title: "Epic One" }),
        bead("t-1", { parent: "e-1", title: "Task One" }),
      ]),
    );
    render(<BeadsPage />);
    const row = await screen.findByRole("treeitem", { name: /Epic One/ });

    // click row (detail 1), then immediately click Copy button with detail 2 + dblclick
    fireEvent.click(within(row).getByText("e-1"), { detail: 1 });
    expect(window.location.search).toContain("select=e-1");
    const copyBtn = within(row).getByRole("button", { name: "Copy id e-1" });
    await act(async () => {
      fireEvent.click(copyBtn, { detail: 2 });
      fireEvent.dblClick(copyBtn);
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith("e-1");
    expect(window.location.pathname).toBe("/beads");
  });

  it("REQ-UI-140 List row without chips: priority, type, kind, size, labels and Prep carry no badge", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() => json([bead("e-9", { issue_type: "epic", title: "Chipless", kind: "technical", estimate_minutes: 1440, labels: ["ui"], priority: 0 })]));
    render(<BeadsPage />);
    const row = within(await screen.findByRole("tree")).getByRole("treeitem", { name: /Chipless/ });
    expect(row.querySelector('[data-slot="badge"]')).toBeNull();
    for (const text of ["P0", "Technical", "3d", "ui"]) expect(within(row).getByText(text).className).not.toMatch(/\bbg-|border/);
  });
});

describe("ListView lanes", () => {
  it("REQ-UI-115 REQ-UI-116 Lane chip in the list, no lane: or track: chip, no merge gate row", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() =>
      json([
        bead("e-1", { issue_type: "epic", title: "Checkout", child_counts: { total: 2, closed: 0, prep_total: 0, prep_closed: 0 } }),
        bead("e-1.1", { parent: "e-1", title: "Track one", lane: "be", track: { plan: null, number: 1 }, labels: ["lane:be", "track:1", "x-label"] }),
        bead("e-1.2", { parent: "e-1", title: "No lane" }),
        bead("e-1.3", { parent: "e-1", title: "external: p#2", waits_for: { plan: "p", number: 2, track_id: null, lane: null } }),
      ]),
    );
    render(<BeadsPage />);
    const tree = await screen.findByRole("tree");
    const epic = within(tree).getByRole("treeitem", { name: /Checkout/ });
    // the gate is not counted as a child: one track and one task
    expect(within(epic).getByRole("img", { name: /2 ready of 2 tracks/ })).toHaveTextContent("0/2");
    await userEvent.click(within(epic).getByRole("button", { name: "Expand e-1" }));
    const row = within(tree).getByRole("treeitem", { name: /Track one/ });
    expect(within(row).getByText("be")).toBeInTheDocument();
    expect(within(row).queryByText("lane:be")).toBeNull();
    expect(within(row).queryByText("track:1")).toBeNull();
    expect(within(row).getByText("x-label")).toBeInTheDocument();
    expect(within(tree).getByRole("treeitem", { name: /No lane/ }).querySelector("[title^='Lane ']")).toBeNull();
    expect(within(tree).queryByText("external: p#2")).toBeNull();
  });
});

describe("ListView without a lane", () => {
  it("REQ-UI-115 Bead without a lane: no chip on its row", async () => {
    window.history.replaceState(null, "", "/beads?project=alpha&view=list");
    stubBeads(() => json([bead("a-1", { title: "Plain", lane: null })]));
    render(<BeadsPage />);
    const row = within(await screen.findByRole("tree")).getByRole("treeitem", { name: /Plain/ });
    expect(row.querySelector("[title^='Lane ']")).toBeNull();
  });
});
