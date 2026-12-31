import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RequirementsFailure } from "./api";
import { NO_MILESTONE } from "./filters";
import { jsonResponse, listOf, requirement, signoff } from "./fixtures";
import { MatrixSection } from "./MatrixSection";
import { RequirementsNavProvider, type ExternalCrumb } from "./RequirementsBreadcrumb";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ok = (...rows: ReturnType<typeof requirement>[]) => ({ status: "ok", data: listOf(...rows) }) as const;
function show(
  list: Parameters<typeof MatrixSection>[0]["list"],
  url = "/requirements/matrix?project=a",
  scenarios: () => Response = () => jsonResponse({ id: "x", title: "t", source: null, scenarios: [] }),
  externalCrumb?: ExternalCrumb | null,
) {
  window.history.replaceState(null, "", url);
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(scenarios())),
  );
  render(<MatrixSection project="a" list={list} retry={() => undefined} externalCrumb={externalCrumb} />);
}

describe("MatrixSection", () => {
  it("REQ-REQUIREMENTS-013 renders 6 clickable KPI cards with coverage % and toggles status filter", async () => {
    show(
      ok(
        requirement({ id: "R1", status: "covered" }),
        requirement({ id: "R2", status: "failing" }),
        requirement({ id: "R3", status: "untested" }),
        requirement({ id: "R4", status: "untested" }),
        requirement({ id: "R5", status: "building" }),
        requirement({ id: "R6", status: "unknown" }),
        requirement({ id: "R7", status: "failing", state: "removed" }),
      ),
    );
    const strip = screen.getByRole("group", { name: "Requirement status summary" });
    const buttons = within(strip).getAllByRole("button");
    expect(buttons).toHaveLength(6);
    expect(within(strip).getByRole("button", { name: "Total 6" })).toHaveAttribute("aria-pressed", "true");
    expect(within(strip).getByRole("button", { name: "Covered 1 17% covered" })).toBeInTheDocument();
    expect(within(strip).getByRole("button", { name: "Failing 1" })).toBeInTheDocument();
    expect(within(strip).getByRole("button", { name: "Untested 2" })).toBeInTheDocument();
    expect(within(strip).getByRole("button", { name: "Building 1" })).toBeInTheDocument();
    expect(within(strip).getByRole("button", { name: "Unknown 1" })).toBeInTheDocument();

    await userEvent.click(within(strip).getByRole("button", { name: "Untested 2" }));
    expect(window.location.search).toContain("status=untested");
    expect(within(strip).getByRole("button", { name: "Untested 2" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Showing 2 of 6 requirements")).toBeInTheDocument();

    // Clicking active status card toggles back to all
    await userEvent.click(within(strip).getByRole("button", { name: "Untested 2" }));
    expect(window.location.search).toBe("?project=a");
    expect(within(strip).getByRole("button", { name: "Total 6" })).toHaveAttribute("aria-pressed", "true");

    // Clicking Total clears an active status filter
    await userEvent.click(within(strip).getByRole("button", { name: "Failing 1" }));
    expect(window.location.search).toContain("status=failing");
    await userEvent.click(within(strip).getByRole("button", { name: "Total 6" }));
    expect(window.location.search).toBe("?project=a");
  });

  it("REQ-REQUIREMENTS-013 renders collapsible capability cards with semantic badges and milestone/assignee chips", async () => {
    show(
      ok(
        requirement({
          id: "REQ-UI-001",
          status: "untested",
          reasons: ["outdated"],
          signoff: signoff({ state: "current" }),
          milestones: [
            { id: "m-1", title: "Release 1" },
            { id: "m-2", title: "Release 2" },
          ],
          assignees: ["alice", "bob"],
          beads: [
            { id: "b1", title: "x", status: "closed" },
            { id: "b2", title: "y", status: "closed" },
          ],
          cases: [
            { id: "c1", effective_result: "passed" },
            { id: "c2", effective_result: "outdated" },
          ],
        }),
        requirement({
          id: "REQ-UI-002",
          status: "covered",
          milestones: [],
          assignees: [],
        }),
      ),
    );
    const header = screen.getByRole("button", { name: /ui.*2.*1\/2 covered/ });
    expect(header).toHaveAttribute("aria-expanded", "true");

    const row = screen.getByRole("link", { name: "REQ-UI-001" }).closest("tr");
    if (row === null) throw new Error("no row");
    expect(within(row).getByText("Untested")).toBeInTheDocument();
    expect(within(row).getByText("outdated")).toBeInTheDocument();
    expect(within(row).getByText("Current")).toBeInTheDocument();
    expect(within(row).getByRole("link", { name: "Release 1" })).toHaveAttribute("href", "/milestones/a/m-1");
    expect(within(row).getAllByText("+1")).toHaveLength(2);
    expect(within(row).getByText("alice")).toBeInTheDocument();
    expect(within(row).getByText("2/2")).toBeInTheDocument();
    expect(within(row).getByText("1/2")).toBeInTheDocument();

    const unlinkedRow = screen.getByRole("link", { name: "REQ-UI-002" }).closest("tr");
    if (unlinkedRow === null) throw new Error("no unlinked row");
    expect(within(unlinkedRow).getByText("—")).toBeInTheDocument();

    // Collapse and re-expand capability card
    await userEvent.click(header);
    expect(header).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "REQ-UI-001" })).toBeNull();

    await userEvent.click(header);
    expect(header).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "REQ-UI-001" })).toBeInTheDocument();
  });

  it("REQ-REQUIREMENTS-013 renders stacked mobile cards below 1024px", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })),
    );
    show(
      ok(
        requirement({
          id: "REQ-UI-001",
          title: "Mobile title",
          status: "untested",
          reasons: ["outdated"],
          milestones: [{ id: "m-1", title: "Release 1" }],
          assignees: ["alice"],
          beads: [{ id: "b1", title: "x", status: "closed" }],
          cases: [{ id: "c1", effective_result: "passed" }],
        }),
      ),
    );
    expect(screen.queryByRole("table")).toBeNull();
    const list = screen.getByRole("list", { name: "ui requirements" });
    expect(within(list).getByRole("link", { name: "REQ-UI-001" })).toBeInTheDocument();
    expect(within(list).getByText("Mobile title")).toBeInTheDocument();
    expect(within(list).getByText("Untested")).toBeInTheDocument();
    expect(within(list).getByText("outdated")).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "Release 1" })).toHaveAttribute("href", "/milestones/a/m-1");
    expect(within(list).getByText("alice")).toBeInTheDocument();
    expect(within(list).getAllByText("1/1")).toHaveLength(2);
  });

  it("REQ-REQUIREMENTS-013 beads and cases unknown", () => {
    show(ok(requirement({ beads: null, cases: null })));
    expect(screen.getAllByText("unknown")).toHaveLength(2);
  });

  it("REQ-REQUIREMENTS-013 removed rows show with Show removed and do not change the counts", async () => {
    show(ok(requirement({ id: "REQ-UI-001" }), requirement({ id: "REQ-UI-002", state: "removed", status: null })));
    expect(screen.queryByText("REQ-UI-002")).toBeNull();
    const strip = screen.getByRole("group", { name: "Requirement status summary" });
    const before = within(strip).getByRole("button", { name: /^Covered/ }).textContent;
    await userEvent.click(screen.getByRole("checkbox", { name: "Show removed" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "REQ-UI-002" })).toBeTruthy());
    expect(screen.getByText("Removed")).toBeTruthy();
    expect(within(strip).getByRole("button", { name: /^Covered/ }).textContent).toBe(before);
    expect(before).toContain("100% covered");
  });

  it("REQ-REQUIREMENTS-013 a row with a null status reads Unknown and only a removed state reads Removed", () => {
    show(
      ok(requirement({ id: "REQ-UI-001", status: null }), requirement({ id: "REQ-UI-002", status: "covered", state: "removed" })),
      "/requirements/matrix?project=a&removed=1",
    );
    const cell = (id: string) => screen.getByRole("link", { name: id }).closest("tr")?.querySelectorAll("td")[2]?.textContent;
    expect(cell("REQ-UI-001")).toContain("Unknown");
    expect(cell("REQ-UI-002")).toContain("Removed");
  });

  it("REQ-REQUIREMENTS-013 unknown reads per column", () => {
    show(ok(requirement({ id: "REQ-UI-001", beads: null, cases: [] }), requirement({ id: "REQ-UI-002", beads: [], cases: null })));
    const cells = (id: string) => [...(screen.getByRole("link", { name: id }).closest("tr")?.querySelectorAll("td") ?? [])].map((td) => td.textContent);
    expect(cells("REQ-UI-001").slice(5)).toEqual(["unknown", "0/0"]);
    expect(cells("REQ-UI-002").slice(5)).toEqual(["0/0", "unknown"]);
  });

  it("REQ-REQUIREMENTS-013 shows non-blocking snapshot_unavailable notice while keeping requirements visible", () => {
    show({
      status: "ok",
      data: {
        ...listOf(requirement({ id: "REQ-UI-001", milestones: [], assignees: [] })),
        snapshot_unavailable: true,
      },
    });
    expect(screen.getByRole("status")).toHaveTextContent("Milestone and assignee links are currently unavailable.");
    expect(screen.getByRole("link", { name: "REQ-UI-001" })).toBeInTheDocument();
    // "No milestone" option is hidden when snapshot is unavailable
    const milestoneSelect = screen.getByLabelText("Milestone");
    expect(within(milestoneSelect).queryByRole("option", { name: "No milestone" })).toBeNull();
  });

  it("REQ-REQUIREMENTS-014 filters by milestone, __none__, assignee, and expanded q in URL", async () => {
    const rows = [
      requirement({
        id: "REQ-UI-001",
        status: "untested",
        milestones: [{ id: "m-1", title: "Release 1" }],
        assignees: ["alice"],
      }),
      requirement({
        id: "REQ-UI-002",
        status: "covered",
        milestones: [{ id: "m-2", title: "Release 2" }],
        assignees: ["bob"],
      }),
      requirement({
        id: "REQ-AUTH-001",
        capability: "auth",
        status: "untested",
        milestones: [],
        assignees: [],
      }),
    ];
    show(ok(...rows), "/requirements/matrix?project=a&status=untested&capability=ui&milestone=m-1&assignee=alice");
    expect(screen.getByRole("link", { name: "REQ-UI-001" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "REQ-UI-002" })).toBeNull();
    expect(screen.queryByRole("link", { name: "REQ-AUTH-001" })).toBeNull();
    expect(screen.getByText("Showing 1 of 3 requirements")).toBeInTheDocument();

    // Clear filters via filter bar button and test No milestone (__none__)
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(window.location.search).toBe("?project=a");
    expect(screen.getByText("Showing 3 of 3 requirements")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Milestone"), NO_MILESTONE);
    expect(window.location.search).toContain(`milestone=${NO_MILESTONE}`);
    expect(screen.getByRole("link", { name: "REQ-AUTH-001" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "REQ-UI-001" })).toBeNull();

    // Expanded q matching milestone title or assignee
    await userEvent.selectOptions(screen.getByLabelText("Milestone"), "");
    await userEvent.type(screen.getByLabelText("Search"), "bob");
    expect(window.location.search).toContain("q=bob");
    expect(screen.getByRole("link", { name: "REQ-UI-002" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "REQ-UI-001" })).toBeNull();
  });

  it("REQ-REQUIREMENTS-014 no match offers to clear the filters", async () => {
    show(ok(requirement()), "/requirements/matrix?project=a&q=zzz");
    expect(screen.getByText("No requirements match")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "REQ-UI-001" })).toBeTruthy());
    expect(window.location.search).toBe("?project=a");
  });

  it("REQ-REQUIREMENTS-014 clear filters resets every filter and keeps project and req", async () => {
    show(
      ok(requirement()),
      "/requirements/matrix?project=a&req=REQ-UI-001&status=failing&capability=ui&signoff=current&milestone=m-1&assignee=alice&q=zzz&removed=1",
    );
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(window.location.search).toBe("?project=a&req=REQ-UI-001"));
  });

  it("REQ-REQUIREMENTS-014 each filter control writes the URL", async () => {
    show(
      ok(
        requirement({ capability: "ui", milestones: [{ id: "m-1", title: "Release 1" }], assignees: ["alice"] }),
        requirement({ id: "REQ-AUTH-001", capability: "auth" }),
      ),
    );
    await userEvent.selectOptions(screen.getByLabelText("Status"), "covered");
    expect(window.location.search).toContain("status=covered");
    await userEvent.selectOptions(screen.getByLabelText("Capability"), "auth");
    expect(window.location.search).toContain("capability=auth");
    await userEvent.selectOptions(screen.getByLabelText("Sign-off"), "none");
    expect(window.location.search).toContain("signoff=none");
    await userEvent.selectOptions(screen.getByLabelText("Milestone"), "m-1");
    expect(window.location.search).toContain("milestone=m-1");
    await userEvent.selectOptions(screen.getByLabelText("Assignee"), "alice");
    expect(window.location.search).toContain("assignee=alice");
    await userEvent.type(screen.getByLabelText("Search"), "a");
    expect(window.location.search).toContain("q=a");
    await userEvent.click(screen.getByRole("checkbox", { name: "Show removed" }));
    expect(window.location.search).toContain("removed=1");
  });

  it("REQ-REQUIREMENTS-015 REQ-REQUIREMENTS-021 renders sticky split panel with external origin breadcrumb", async () => {
    window.history.replaceState(null, "", "/requirements/matrix?project=a&req=REQ-AUTH-001");
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          jsonResponse({
            id: "REQ-AUTH-001",
            title: "Auth",
            source: null,
            scenarios: [{ title: "Login", given: ["a user"], when: ["they sign in"], then: ["they are in"] }],
          }),
        ),
      ),
    );
    render(
      <RequirementsNavProvider value={{ externalCrumb: { label: "Tests, 1 filter", to: "/tests?project=a&result=failed" }, changesHref: null }}>
        <MatrixSection
          project="a"
          list={ok(
            requirement({
              id: "REQ-AUTH-001",
              capability: "auth",
              signoff: signoff({ state: "waived", evidence: "no time" }),
            }),
          )}
          retry={() => undefined}
        />
      </RequirementsNavProvider>,
    );
    const panel = screen.getByRole("complementary", { name: "REQ-AUTH-001" });
    expect(panel).toHaveClass("lg:sticky");
    expect(panel).toHaveClass("order-first");
    expect(panel).toHaveClass("lg:order-last");
    const crumb = within(panel).getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumb).getByRole("link", { name: "Tests, 1 filter" })).toHaveAttribute("href", "/tests?project=a&result=failed");
    expect(within(crumb).getByRole("button", { name: "Matrix" })).toBeInTheDocument();
    expect(within(crumb).getByText("REQ-AUTH-001")).toHaveAttribute("aria-current", "page");

    expect(await within(panel).findByText("Login")).toBeInTheDocument();
    expect(within(panel).getByText("Given")).toBeInTheDocument();
    expect(within(panel).getByText("a user")).toBeInTheDocument();
    expect(within(panel).getByText("no time")).toBeInTheDocument();
  });

  it("REQ-REQUIREMENTS-021 clicking capability breadcrumb in details closes panel and filters Matrix to capability", async () => {
    show(
      ok(
        requirement({ id: "REQ-UI-001", capability: "ui" }),
        requirement({ id: "REQ-AUTH-001", capability: "auth" }),
      ),
      "/requirements/matrix?project=a&req=REQ-AUTH-001",
    );
    const panel = screen.getByRole("complementary", { name: "REQ-AUTH-001" });
    const crumb = within(panel).getByRole("navigation", { name: "Breadcrumb" });
    await userEvent.click(within(crumb).getByRole("button", { name: "auth" }));
    expect(window.location.search).toBe("?project=a&capability=auth");
    expect(screen.queryByRole("complementary", { name: "REQ-AUTH-001" })).toBeNull();
    expect(screen.getByRole("link", { name: "REQ-AUTH-001" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "REQ-UI-001" })).toBeNull();
  });

  it("REQ-REQUIREMENTS-015 scenarios fail: says so and lists the beads and cases", async () => {
    show(
      ok(
        requirement({
          id: "REQ-UI-001",
          beads: [{ id: "b1", title: "Do it", status: "closed", assignee: "alice" }],
          cases: [{ id: "TC-1", effective_result: "passed" }],
        }),
      ),
      "/requirements/matrix?project=a&req=REQ-UI-001",
      () => jsonResponse({ error: "boom" }, 502),
    );
    const panel = screen.getByRole("complementary", { name: "REQ-UI-001" });
    expect(await within(panel).findByText("Scenarios could not be loaded")).toBeTruthy();
    expect(within(panel).getByRole("link", { name: /Do it/ }).getAttribute("href")).toBe("/beads/a/b1");
    expect(within(panel).getByText("Done")).toBeTruthy();
    expect(within(panel).getByText("alice")).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "TC-1" })).toHaveAttribute("href", "/tests/a/TC-1");
    expect(within(panel).getByText("passed")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-015 unknown requirement: not found, matrix shown", () => {
    show(ok(requirement()), "/requirements/matrix?project=a&req=REQ-NOPE-001");
    expect(screen.getByText("Requirement REQ-NOPE-001 was not found")).toBeTruthy();
    expect(screen.getByRole("link", { name: "REQ-UI-001" })).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-015 closing the panel removes req and keeps the rest", async () => {
    show(ok(requirement()), "/requirements/matrix?project=a&req=REQ-UI-001&status=covered");
    await userEvent.click(within(screen.getByRole("complementary", { name: "REQ-UI-001" })).getByRole("button", { name: "Close" }));
    expect(window.location.search).toBe("?project=a&status=covered");
  });

  it("REQ-REQUIREMENTS-015 a removed requirement opens from req", () => {
    show(ok(requirement({ id: "REQ-UI-002", state: "removed", status: null })), "/requirements/matrix?project=a&req=REQ-UI-002");
    expect(screen.getByRole("complementary", { name: "REQ-UI-002" })).toBeTruthy();
    expect(screen.queryByText("was not found", { exact: false })).toBeNull();
  });

  it("REQ-REQUIREMENTS-019 legacy layout", () => {
    show({ status: "ok", data: { ...listOf(), layout: "legacy" } });
    expect(screen.getByText("This project uses the legacy layout, which has no requirement ids.")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-019 no requirements yet", () => {
    show(ok());
    expect(screen.getByText("This project has no requirements yet.")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-019 warning above the table", () => {
    show({ status: "ok", data: { ...listOf(requirement()), warnings: ["beads: bd exited 1"] } });
    const warning = screen.getByRole("status");
    expect(warning.textContent).toContain("beads: bd exited 1");
    expect(warning.compareDocumentPosition(screen.getByRole("table")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-019 old gin shows the update command", () => {
    show({ status: "error", error: new RequirementsFailure("x", 502, "outdated") });
    expect(screen.getByText("Requirements need a newer gin")).toBeTruthy();
    expect(screen.getByText("gin-workflow/install.sh")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-019 a malformed list, given as an error state, shows its message", () => {
    window.history.replaceState(null, "", "/requirements/matrix?project=a");
    render(<MatrixSection project="a" list={{ status: "error", error: new RequirementsFailure("unexpected response", 200) }} retry={() => undefined} />);
    expect(screen.getByText("Requirements couldn't be loaded")).toBeTruthy();
    expect(screen.getByText("unexpected response")).toBeTruthy();
  });

  it("REQ-REQUIREMENTS-019 Retry calls the retry of the page", async () => {
    const retry = vi.fn();
    window.history.replaceState(null, "", "/requirements/matrix?project=a");
    render(<MatrixSection project="a" list={{ status: "error", error: new RequirementsFailure("boom", 502) }} retry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

