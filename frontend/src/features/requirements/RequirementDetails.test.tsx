import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Requirement, SignoffState } from "./api";
import { jsonResponse, requirement, signoff } from "./fixtures";
import { RequirementDetails } from "./RequirementDetails";
import { RequirementsNavProvider, type ExternalCrumb } from "./RequirementsBreadcrumb";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const scenarios = (id: string) =>
  jsonResponse({
    id,
    title: "t",
    source: null,
    scenarios: [{ title: `S of ${id}`, given: ["a user"], when: ["they act"], then: ["it succeeds"] }],
  });

function open(
  row: Requirement | undefined,
  id = row?.id ?? "REQ-X-001",
  respond: (url: string) => Response | Promise<Response> = () => scenarios(id),
  options: { externalCrumb?: ExternalCrumb | null; onPickCapability?: (cap: string) => void } = {},
) {
  const fetchMock = vi.fn((url: string) => Promise.resolve(respond(url)));
  vi.stubGlobal("fetch", fetchMock);
  const onClose = vi.fn();
  const view = render(
    <RequirementDetails
      project="a"
      id={id}
      row={row}
      onClose={onClose}
      externalCrumb={options.externalCrumb}
      onPickCapability={options.onPickCapability}
    />,
  );
  return { onClose, fetchMock, view };
}
const panel = (id = "REQ-UI-001") => screen.getByRole("complementary", { name: id });

describe("RequirementDetails breadcrumb (REQ-REQUIREMENTS-021)", () => {
  it("REQ-REQUIREMENTS-021 renders internal Matrix > capability > REQ breadcrumb and filters capability on click", async () => {
    const onPickCapability = vi.fn();
    const { onClose } = open(requirement({ id: "REQ-UI-010", title: "Filter bar", capability: "ui" }), "REQ-UI-010", undefined, {
      onPickCapability,
    });
    const nav = within(panel("REQ-UI-010")).getByRole("navigation", { name: "Breadcrumb" });
    await userEvent.click(within(nav).getByRole("button", { name: "ui" }));
    expect(onPickCapability).toHaveBeenCalledWith("ui");

    await userEvent.click(within(nav).getByRole("button", { name: "Matrix" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    const current = within(nav).getByText("REQ-UI-010");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveAttribute("title", "REQ-UI-010 Filter bar");
    await screen.findByText("S of REQ-UI-010");
  });

  it("REQ-REQUIREMENTS-021 renders external Tests breadcrumb returning to Tests", async () => {
    const { onClose } = open(requirement({ id: "REQ-UI-010", title: "Filter bar" }), "REQ-UI-010", undefined, {
      externalCrumb: { label: "Tests, 1 filter", to: "/tests?project=a&result=failed" },
    });
    const nav = within(panel("REQ-UI-010")).getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Tests, 1 filter" })).toHaveAttribute("href", "/tests?project=a&result=failed");
    expect(within(nav).queryByRole("button", { name: "ui" })).toBeNull();
    await userEvent.click(within(nav).getByRole("button", { name: "Matrix" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(within(nav).getByText("REQ-UI-010")).toHaveAttribute("aria-current", "page");
    await screen.findByText("S of REQ-UI-010");
  });

  it("REQ-REQUIREMENTS-021 defaults externalCrumb from RequirementsNavProvider when prop is omitted", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(scenarios("REQ-UI-010"))),
    );
    render(
      <RequirementsNavProvider value={{ externalCrumb: { label: "Release 1", to: "/milestones/a/m-1" }, changesHref: null }}>
        <RequirementDetails project="a" id="REQ-UI-010" row={requirement({ id: "REQ-UI-010" })} onClose={() => undefined} />
      </RequirementsNavProvider>,
    );
    const nav = within(panel("REQ-UI-010")).getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Release 1" })).toHaveAttribute("href", "/milestones/a/m-1");
    await screen.findByText("S of REQ-UI-010");
  });

  it("REQ-REQUIREMENTS-021 unknown requirement renders Matrix > id breadcrumb", async () => {
    const { onClose } = open(undefined, "REQ-NOPE-001");
    const nav = within(panel("REQ-NOPE-001")).getByRole("navigation", { name: "Breadcrumb" });
    await userEvent.click(within(nav).getByRole("button", { name: "Matrix" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(within(nav).getByText("REQ-NOPE-001")).toHaveAttribute("aria-current", "page");
  });
});

describe("RequirementDetails sign-off", () => {
  const AT = "2026-10-05T09:30:00";
  const states: SignoffState[] = ["current", "changed", "unknown version", "waived"];
  it.each(states)("REQ-REQUIREMENTS-015 %s shows state, person, time, change and evidence", (state) => {
    open(requirement({ signoff: signoff({ state, actor: "ba", at: AT, change: "my-change", evidence: "why" }) }));
    const p = within(panel());
    expect(p.getByText("ba")).toBeTruthy();
    expect(p.getByText("5 Oct, 09:30", { exact: false })).toBeTruthy();
    expect(p.getByText("my-change")).toBeTruthy();
    expect(p.getByText("why")).toBeTruthy();
    expect(p.getByText(state === "waived" ? "Reason" : "Evidence")).toBeTruthy();
  });
  it("REQ-REQUIREMENTS-015 uses the sign-off labels", () => {
    open(requirement({ signoff: signoff({ state: "unknown version", actor: "ba" }) }));
    expect(within(panel()).getAllByText("Unknown version").length).toBeGreaterThanOrEqual(1);
  });
  it("REQ-REQUIREMENTS-015 omits person and time rows when both are null, without inventing a person", () => {
    open(requirement({ signoff: signoff({ state: "waived", evidence: "why" }) }));
    const p = within(panel());
    expect(p.queryByText("Person")).toBeNull();
    expect(p.queryByText("Time")).toBeNull();
    expect(p.queryByText(/Unknown person/)).toBeNull();
  });
  it("REQ-REQUIREMENTS-015 none shows no person or time", () => {
    open(requirement({ signoff: signoff({ state: "none" }) }));
    const traceHeading = within(panel()).getByRole("heading", { name: "Traceability" });
    const traceSection = traceHeading.closest("section");
    if (traceSection === null) throw new Error("no traceability section");
    expect(within(traceSection).queryByText("Person")).toBeNull();
    expect(within(traceSection).getByText("None")).toBeInTheDocument();
  });
});

describe("RequirementDetails parts", () => {
  const row = requirement({
    milestones: [{ id: "m-1", title: "Release 1" }],
    assignees: ["alice", "bob"],
    changes: [{ folder: "2026-10-01-add-x", change: "add-x", epic: null, op: "added", archived: "2026-10-01" }],
    beads: [
      { id: "b1", title: "Done bead", status: "closed", assignee: "alice" },
      { id: "b2", title: "Working bead", status: "in_progress", assignee: null },
    ],
    cases: [{ id: "TC-9", effective_result: "failed" }],
    tests: ["tests/test_x.py"],
  });
  it("REQ-REQUIREMENTS-015 renders Given/When/Then cues, milestones, assignees, bead assignee, and ResultBadge links to case pages", async () => {
    open(row);
    const p = within(panel());
    expect(panel()).toHaveClass("lg:sticky");

    // Traceability milestones and assignees
    expect(p.getByRole("link", { name: "Release 1" })).toHaveAttribute("href", "/milestones/a/m-1");
    expect(p.getAllByText("alice").length).toBeGreaterThanOrEqual(2); // traceability + bead assignee
    expect(p.getByText("bob")).toBeInTheDocument();

    // Changes with op and archived badges
    expect(p.getByRole("link", { name: "add-x" })).toHaveAttribute("href", "/requirements/changes/2026-10-01-add-x?project=a");
    expect(p.getByText("added")).toBeInTheDocument();
    expect(p.getByText("Archived 2026-10-01")).toBeInTheDocument();

    // Cases linked to /tests/<project>/<id> with ResultBadge
    const caseLink = p.getByRole("link", { name: "TC-9" });
    expect(caseLink).toHaveAttribute("href", "/tests/a/TC-9");
    const caseItem = caseLink.closest("li");
    if (caseItem === null) throw new Error("no case item");
    expect(within(caseItem).getByText("failed").closest("span.inline-flex")).toHaveClass("text-type-bug");

    expect(p.getByText("tests/test_x.py")).toBeInTheDocument();

    // Scenarios with Given / When / Then cues
    await screen.findByText("S of REQ-UI-001");
    expect(p.getByText("Given")).toBeInTheDocument();
    expect(p.getByText("a user")).toBeInTheDocument();
    expect(p.getByText("When")).toBeInTheDocument();
    expect(p.getByText("they act")).toBeInTheDocument();
    expect(p.getByText("Then")).toBeInTheDocument();
    expect(p.getByText("it succeeds")).toBeInTheDocument();
  });
  it("REQ-REQUIREMENTS-015 beads link to their pages and show their state in visible words", async () => {
    open(row);
    const p = within(panel());
    expect(p.getByRole("link", { name: /Done bead/ }).getAttribute("href")).toBe("/beads/a/b1");
    for (const [title, word] of [
      ["Done bead", "Done"],
      ["Working bead", "In progress"],
    ] as const) {
      const item = p.getByRole("link", { name: new RegExp(title) }).closest("li");
      const label = item === null ? null : within(item).getByText(word);
      expect(label?.className).not.toContain("sr-only");
    }
    await screen.findByText("S of REQ-UI-001");
  });
  it("REQ-REQUIREMENTS-015 an open or unknown status shows itself, never Ready", async () => {
    open(
      requirement({
        beads: [
          { id: "b3", title: "Open bead", status: "open" },
          { id: "b4", title: "Odd bead", status: "weird_one" },
          { id: "b5", title: "Blocked bead", status: "blocked" },
        ],
      }),
    );
    const p = within(panel());
    const word = (title: string, text: string) => within(p.getByRole("link", { name: new RegExp(title) }).closest("li") ?? document.body).getByText(text);
    expect(word("Open bead", "Open").className).not.toContain("sr-only");
    expect(word("Odd bead", "Weird one")).toBeTruthy();
    expect(word("Blocked bead", "Blocked")).toBeTruthy();
    expect(p.queryByText("Ready")).toBeNull();
    await screen.findByText("S of REQ-UI-001");
  });
  it("REQ-REQUIREMENTS-015 a malformed scenarios body says so and shows the rest", async () => {
    open(row, "REQ-UI-001", () => jsonResponse({ nope: 1 }));
    const p = within(panel());
    expect(await p.findByText("Scenarios could not be loaded")).toBeTruthy();
    expect(p.getByRole("link", { name: /Done bead/ })).toBeTruthy();
    expect(p.getByText("tests/test_x.py")).toBeTruthy();
  });
  it("REQ-REQUIREMENTS-015 unknown beads and cases read unknown", async () => {
    open(requirement({ beads: null, cases: null }));
    expect(within(panel()).getAllByText("unknown")).toHaveLength(2);
    await screen.findByText("S of REQ-UI-001");
  });
  it("REQ-REQUIREMENTS-015 close calls onClose", async () => {
    const { onClose } = open(row);
    await userEvent.click(within(panel()).getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
    await screen.findByText("S of REQ-UI-001");
  });
  it("REQ-REQUIREMENTS-015 an answer for an older requirement is dropped when the id changes", async () => {
    let release: (r: Response) => void = () => undefined;
    const slow = new Promise<Response>((resolve) => (release = resolve));
    const fetchMock = vi.fn((url: string) => (url.endsWith("/REQ-UI-001") ? slow : Promise.resolve(scenarios("REQ-UI-002"))));
    vi.stubGlobal("fetch", fetchMock);
    const first = requirement({ id: "REQ-UI-001" });
    const second = requirement({ id: "REQ-UI-002" });
    const view = render(<RequirementDetails project="a" id="REQ-UI-001" row={first} onClose={() => undefined} />);
    view.rerender(<RequirementDetails project="a" id="REQ-UI-002" row={second} onClose={() => undefined} />);
    await screen.findByText("S of REQ-UI-002");
    release(scenarios("REQ-UI-001"));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText("S of REQ-UI-001")).toBeNull();
  });
  it("REQ-REQUIREMENTS-015 a removed requirement opens by req", async () => {
    open(requirement({ id: "REQ-UI-009", state: "removed", status: null }));
    expect(screen.getByRole("complementary", { name: "REQ-UI-009" })).toBeTruthy();
    expect(within(panel("REQ-UI-009")).getByText("Removed")).toBeInTheDocument();
    await screen.findByText("S of REQ-UI-009");
  });
  it("REQ-REQUIREMENTS-015 focus moves to the heading on open and when the id changes", async () => {
    const view = open(requirement({ id: "REQ-UI-001" })).view;
    await waitFor(() => expect(document.activeElement).toBe(within(panel()).getByRole("heading", { level: 2 })));
    view.rerender(<RequirementDetails project="a" id="REQ-UI-002" row={requirement({ id: "REQ-UI-002" })} onClose={() => undefined} />);
    await waitFor(() => expect(document.activeElement).toBe(within(panel("REQ-UI-002")).getByRole("heading", { level: 2 })));
  });
  it("REQ-REQUIREMENTS-015 focus moves to the heading of the not-found panel", () => {
    open(undefined, "REQ-NOPE-001");
    expect(document.activeElement).toBe(within(panel("REQ-NOPE-001")).getByRole("heading", { level: 2 }));
  });
});

