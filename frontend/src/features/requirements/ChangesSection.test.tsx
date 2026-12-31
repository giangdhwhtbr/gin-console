import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDate } from "@/lib/dates";
import type { ChangeList, ChangeRow } from "./api";
import { RequirementsFailure } from "./api";
import { NO_MILESTONE } from "./filters";
import { signoff } from "./fixtures";
import { ChangesSection } from "./ChangesSection";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/requirements/changes?project=a");
});

const row = (fields: Partial<ChangeRow> = {}): ChangeRow => ({
  folder: "my-change",
  change: "my-change",
  title: "My change",
  epic: "gin-console-abc",
  archived: null,
  milestone: { id: "m-1", title: "Release 1" },
  assignee: "alice",
  signoff: signoff({ state: "current", actor: "ba", at: "2026-10-05T09:30:00" }),
  added: 3,
  modified: 1,
  removed: 0,
  ...fields,
});
const show = (data: ChangeList, legacy = false, url = "/requirements/changes?project=a") => {
  window.history.replaceState(null, "", url);
  return render(<ChangesSection project="a" legacy={legacy} list={{ status: "ok", data }} retry={() => undefined} />);
};
const listOf = (...changes: ChangeRow[]): ChangeList => ({ changes, error: null, cause: null, snapshot_unavailable: false });

describe("ChangesSection", () => {
  it("REQ-REQUIREMENTS-016 signed off: Open pill, title, milestone, epic, assignee, sign-off badge with person/time, and diff pills", () => {
    show(listOf(row()));
    expect(screen.getByRole("heading", { name: "Open" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "My change" })).toHaveAttribute("href", "/requirements/changes/my-change?project=a");
    expect(screen.getByRole("link", { name: "Release 1" })).toHaveAttribute("href", "/milestones/a/m-1");
    expect(screen.getByRole("link", { name: "gin-console-abc" })).toHaveAttribute("href", "/beads/a/gin-console-abc");
    const openSection = screen.getByRole("heading", { name: "Open" }).closest("section");
    if (openSection === null) throw new Error("no open section");
    expect(within(openSection).getByText("Open", { selector: "span" })).toBeTruthy();
    expect(within(openSection).getByText("alice")).toBeTruthy();
    expect(within(openSection).getByText("Current")).toBeTruthy();
    expect(within(openSection).getByText(/ba, 5 Oct, 09:30/)).toBeTruthy();
    expect(within(openSection).getByLabelText("3 added, 1 modified, 0 removed")).toBeTruthy();
    expect(within(openSection).getByText("+3")).toBeTruthy();
    expect(within(openSection).getByText("~1")).toBeTruthy();
    expect(within(openSection).getByText("-0")).toBeTruthy();
    expect(screen.getByText("Showing 1 of 1 changes")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-016 open before archived, each in its own list with archived status pill and summary counts", () => {
    show(listOf(row({ folder: "old", title: "Old one", archived: "2026-09-01" }), row(), row({ folder: "c2", title: "Second open" })));
    const summary = screen.getByRole("group", { name: "Change counts" });
    expect(within(summary).getByText("Open").parentElement?.textContent).toBe("Open2");
    expect(within(summary).getByText("Archived").parentElement?.textContent).toBe("Archived1");
    expect(within(summary).getByText("Total").parentElement?.textContent).toBe("Total3");
    const open = screen.getByRole("heading", { name: "Open" }).closest("section");
    const archived = screen.getByRole("heading", { name: "Archived" }).closest("section");
    if (open === null || archived === null) throw new Error("no sections");
    expect(within(open).getByText("My change")).toBeTruthy();
    expect(within(archived).getByText("Old one")).toBeTruthy();
    expect(within(archived).getByText(`Archived ${formatDate("2026-09-01")}`)).toBeTruthy();
    expect(open.compareDocumentPosition(archived) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-016 clicking an assignee chip filters changes by that assignee in the URL", async () => {
    const user = userEvent.setup();
    show(
      listOf(
        row({ folder: "c-1", title: "Checkout", assignee: "alice" }),
        row({ folder: "c-2", title: "Billing", assignee: "bob" }),
      ),
    );
    const chip = screen.getByRole("button", { name: "alice" });
    expect(chip).toHaveAttribute("title", "Filter by alice");
    await user.click(chip);
    expect(window.location.search).toContain("assignee=alice");
    expect(screen.getByText("Showing 1 of 2 changes")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Checkout" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Billing" })).toBeNull();
  });

  it("REQ-REQUIREMENTS-016 waived and none sign-offs render SignoffBadge labels", () => {
    show(listOf(row({ signoff: signoff({ state: "waived" }) }), row({ folder: "b", title: "B", signoff: signoff({ state: "none" }) })));
    const open = screen.getByRole("heading", { name: "Open" }).closest("section");
    if (open === null) throw new Error("no open section");
    expect(within(open).getByText("Waived")).toBeTruthy();
    expect(within(open).getByText("None")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-016 trace failed: changes listed, sign-offs Unknown, error shown", () => {
    show({ changes: [row({ signoff: null, added: null, modified: null, removed: null, epic: null })], error: "trace failed", cause: null });
    expect(screen.getByText("trace failed")).toBeTruthy();
    expect(screen.getByRole("link", { name: "My change" })).toBeTruthy();
    const open = screen.getByRole("heading", { name: "Open" }).closest("section");
    if (open === null) throw new Error("no open section");
    expect(within(open).getByText("Unknown")).toBeTruthy();
    expect(within(open).getByText("Counts unknown")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-016 filters changes by milestone, NO_MILESTONE, assignee, signoff, and q in URL and clears filters", async () => {
    const user = userEvent.setup();
    const data = listOf(
      row({ folder: "c-1", title: "Checkout", epic: "e-1", milestone: { id: "m-1", title: "Release 1" }, assignee: "alice", signoff: signoff({ state: "current", actor: "ba" }) }),
      row({ folder: "c-2", title: "Billing", epic: "e-2", archived: "2026-09-01", milestone: null, assignee: "bob", signoff: signoff({ state: "waived" }) }),
    );
    show(data);
    expect(screen.getByText("Showing 2 of 2 changes")).toBeTruthy();

    await user.selectOptions(screen.getByLabelText("Milestone"), "m-1");
    expect(window.location.search).toContain("milestone=m-1");
    expect(screen.getByText("Showing 1 of 2 changes")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Checkout" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Billing" })).toBeNull();

    await user.selectOptions(screen.getByLabelText("Milestone"), NO_MILESTONE);
    expect(window.location.search).toContain(`milestone=${NO_MILESTONE}`);
    expect(screen.getByRole("link", { name: "Billing" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Checkout" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("Showing 2 of 2 changes")).toBeTruthy();

    await user.selectOptions(screen.getByLabelText("Assignee"), "bob");
    expect(window.location.search).toContain("assignee=bob");
    expect(screen.getByRole("link", { name: "Billing" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Checkout" })).toBeNull();

    await user.selectOptions(screen.getByLabelText("Sign-off"), "current");
    expect(window.location.search).toContain("signoff=current");
    expect(screen.getByText("No changes match")).toBeTruthy();

    await user.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(screen.getByText("Showing 2 of 2 changes")).toBeTruthy();

    await user.type(screen.getByLabelText("Search"), "e-1");
    expect(window.location.search).toContain("q=e-1");
    expect(screen.getByRole("link", { name: "Checkout" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Billing" })).toBeNull();
  });

  it("REQ-REQUIREMENTS-016 shows non-blocking snapshot_unavailable notice while keeping changes listed and hiding No milestone", () => {
    show({ changes: [row({ milestone: null, assignee: null })], error: null, cause: null, snapshot_unavailable: true });
    expect(screen.getByText("Milestone and assignee links are currently unavailable.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "My change" })).toBeTruthy();
    const milestoneSelect = screen.getByLabelText("Milestone");
    expect(within(milestoneSelect).queryByRole("option", { name: "No milestone" })).toBeNull();
  });

  it("REQ-REQUIREMENTS-019 empty", () => {
    show(listOf());
    expect(screen.getByText("This project has no changes yet.")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-019 failure shows the error and Retry works", async () => {
    const retry = vi.fn();
    render(<ChangesSection project="a" legacy={false} list={{ status: "error", error: new RequirementsFailure("boom", 500) }} retry={retry} />);
    expect(screen.getByText("boom")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("REQ-REQUIREMENTS-019 outdated cause shows the update command and keeps the changes listed", () => {
    show({ changes: [row()], error: "gin too old", cause: "outdated" });
    expect(screen.getByText("Requirements need a newer gin")).toBeTruthy();
    expect(screen.getByText("gin-workflow/install.sh")).toBeTruthy();
    expect(screen.getByRole("link", { name: "My change" })).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-019 schema cause shows its text and keeps the changes listed", () => {
    show({ changes: [row()], error: "unsupported schema 2", cause: "schema" });
    expect(screen.getByText("unsupported schema 2")).toBeTruthy();
    expect(screen.getByText(/This console reads schema 1/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "My change" })).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-019 legacy and empty says the layout has no requirement ids", () => {
    show(listOf(), true);
    expect(screen.getByText("This project uses the legacy layout, which has no requirement ids.")).toBeTruthy();
    expect(screen.queryByText("This project has no changes yet.")).toBeNull();
  });

  it("REQ-REQUIREMENTS-016 legacy with changes still lists them", () => {
    show(listOf(row()), true);
    expect(screen.getByRole("link", { name: "My change" })).toBeTruthy();
    expect(screen.queryByText(/legacy layout/)).toBeNull();
  });

  it("REQ-REQUIREMENTS-019 empty list with a trace error keeps both the error and the empty text", () => {
    show({ changes: [], error: "trace failed", cause: null });
    expect(screen.getByText("trace failed")).toBeTruthy();
    expect(screen.getByText("This project has no changes yet.")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-016 a change without an epic shows no epic link", () => {
    show(listOf(row({ epic: null })));
    const open = screen.getByRole("heading", { name: "Open" }).closest("section");
    if (open === null) throw new Error("no open section");
    expect(within(open).queryByText("Epic")).toBeNull();
  });
});
