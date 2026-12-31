import { act, cleanup, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearOrigin, getOrigin, rememberOrigin, type Origin } from "@/app/origin";
import { forgetConfiguredProjects, rememberProject, resolveProject, setFavorite } from "@/app/project";
import { navigate } from "@/app/route";
import type { ChangeContent, ChangeList, ChangeRow, Mockup, MockupList, SignoffState, Status } from "./api";
import { DiffCountBadges, RequirementStatusBadge, SignoffBadge } from "./badges";
import { jsonResponse, listOf, requirement, signoff } from "./fixtures";
import {
  externalCrumbFor,
  RequirementsBreadcrumb,
  RequirementsNavProvider,
  useRequirementsNav,
  type RequirementsNav,
} from "./RequirementsBreadcrumb";
import { RequirementsPage } from "./RequirementsPage";
import { clearSections, useRequirementSections } from "./sectionStore";

const observedNav: RequirementsNav[] = [];
vi.mock("./RequirementsBreadcrumb", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./RequirementsBreadcrumb")>();
  return {
    ...actual,
    RequirementsNavProvider: (props: Parameters<typeof actual.RequirementsNavProvider>[0]) => {
      observedNav.push(props.value);
      return actual.RequirementsNavProvider(props);
    },
  };
});

const change = (fields: Partial<ChangeRow> = {}): ChangeRow => ({ folder: "e1-login", change: "e1", title: "Login", epic: "e1", archived: null, signoff: signoff(), added: 1, modified: 0, removed: 0, ...fields });
const changes = (...rows: ChangeRow[]): ChangeList => ({ changes: rows, error: null, cause: null });
const mockup: Mockup = { capability: "ui", date: "2026-11-22", confirmed: "2026-11-23", confirmed_by: "ba", description: "Home", html: ["index.html"], images: [], requirements: [], grant: null };
const mockups: MockupList = { mockups: [mockup] };
const content: ChangeContent = { folder: "e1-login", change: "e1", title: "Login", epic: "e1", archived: null, files: { proposal: "Why" } };
const LIST = listOf(
  requirement({ id: "REQ-UI-001", title: "Covered one" }),
  requirement({ id: "REQ-UI-002", title: "Untested one", status: "untested" }),
  requirement({ id: "REQ-UI-003", title: "Failing one", status: "failing" }),
  requirement({ id: "REQ-UI-004", title: "Removed one", state: "removed", status: null }),
);

type Answer = Response | Promise<Response>;
const defaults: Record<string, () => Answer> = {
  "/api/projects/beads": () => jsonResponse(["a", "b"].map((name) => ({ name, path: `/${name}`, exists: true, beads: null, pull: null }))),
  "/api/requirements": () => jsonResponse(LIST),
  "/api/requirements/changes": () => jsonResponse(changes(change(), change({ folder: "2026-01-01-old", title: "Old", archived: "2026-01-01" }))),
  "/api/requirements/mockups": () => jsonResponse(mockups),
  "/api/requirements/changes/a/e1-login": () => jsonResponse(content),
};
const scrollTo = vi.fn();
const pending = () => new Promise<Response>(() => undefined);

/** Answers by path; `over` replaces an answer, keyed by the path or by the whole URL. */
function serve(over: Record<string, () => Answer> = {}) {
  const fetched = vi.fn((url: string) => {
    const answer = over[url] ?? over[url.split("?")[0]] ?? defaults[url.split("?")[0]];
    return Promise.resolve(answer === undefined ? jsonResponse({ error: "not found" }, 404) : answer());
  });
  vi.stubGlobal("fetch", fetched);
  return fetched;
}
const open = (url: string) => {
  window.history.replaceState(null, "", url);
  return render(<RequirementsPage />);
};
const url = () => window.location.pathname + window.location.search;
const row = () => screen.findByRole("navigation", { name: "Requirement sections" });
const rowTexts = async () => within(await row()).getAllByRole("link").map((link) => link.textContent);

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  observedNav.length = 0;
  rememberProject("a");
  setFavorite(null);
  clearOrigin();
  forgetConfiguredProjects();
  scrollTo.mockClear();
  vi.stubGlobal("scrollTo", scrollTo);
});
afterEach(() => {
  cleanup();
  clearSections();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("RequirementsPage paths", () => {
  it.each([
    ["/requirements?project=a", "/requirements/matrix?project=a"],
    ["/requirements/?project=a&status=untested&q=x", "/requirements/matrix?project=a&status=untested&q=x"],
  ])("REQ-REQUIREMENTS-012 Redirect: %s becomes %s without a history entry", async (from, to) => {
    serve();
    const before = window.history.length;
    open(from);
    await waitFor(() => expect(url()).toBe(to));
    expect(await screen.findByRole("button", { name: "Untested 1" })).toBeInTheDocument();
    expect(window.history.length).toBe(before);
  });

  it.each(["/requirements/nope", "/requirements/matrix/x", "/requirements/changes/", "/requirements/changes/a/b", "/requirements/changes/%E0%A4%A"])(
    "REQ-REQUIREMENTS-012 Unknown section: %s shows Page not found and asks for nothing",
    async (path) => {
      const fetched = serve();
      open(path);
      expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
      expect(screen.getByText(path)).toBeInTheDocument();
      await waitFor(() => expect(document.title).toBe("Page not found · gin-console"));
      expect(fetched.mock.calls.filter(([asked]) => asked.startsWith("/api/requirements"))).toEqual([]);
      expect(getOrigin().kind).toBe("beads");
    },
  );

  it("REQ-REQUIREMENTS-017 a change folder is decoded from its path", async () => {
    const fetched = serve();
    open("/requirements/changes/my%20change?project=a");
    expect(await screen.findByRole("heading", { name: "Change my change was not found" })).toBeInTheDocument();
    expect(fetched.mock.calls.some(([asked]) => asked === "/api/requirements/changes/a/my%20change")).toBe(true);
  });
});

describe("RequirementsPage project", () => {
  it("REQ-UI-124 a page without project shows the current one and writes it, keeping the path and the query, without a history entry", async () => {
    serve();
    rememberProject("b");
    const before = window.history.length;
    open("/requirements/matrix?status=untested&q=one");
    await waitFor(() => expect(url()).toBe("/requirements/matrix?status=untested&q=one&project=b"));
    expect(window.history.length).toBe(before);
    expect(await screen.findByText("Untested one")).toBeInTheDocument();
  });

  it("REQ-UI-124 /requirements without project goes to the Matrix of the current project", async () => {
    serve();
    rememberProject("b");
    open("/requirements");
    await waitFor(() => expect(url()).toBe("/requirements/matrix?project=b"));
  });

  it("REQ-UI-124 a change page without project keeps its folder and tab", async () => {
    serve();
    open("/requirements/changes/e1-login?tab=proposal");
    await waitFor(() => expect(url()).toBe("/requirements/changes/e1-login?tab=proposal&project=a"));
    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
  });

  it("REQ-UI-124 the project shown becomes the current one", async () => {
    serve();
    open("/requirements/matrix?project=b");
    await screen.findByText("Untested one");
    expect(resolveProject("", ["a", "b"])).toBe("b");
  });

  it("REQ-UI-126 Requirements query: an unknown project shows the notice with links, no requirements, and is not remembered", async () => {
    const fetched = serve();
    rememberProject("b");
    open("/requirements/matrix?project=zzz");
    expect(await screen.findByText("No project zzz is configured")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "a" })).toHaveAttribute("href", "/requirements/matrix?project=a");
    expect(screen.getByRole("link", { name: "b" })).toHaveAttribute("href", "/requirements/matrix?project=b");
    expect(fetched.mock.calls.filter(([asked]) => asked.startsWith("/api/requirements"))).toEqual([]);
    expect(url()).toBe("/requirements/matrix?project=zzz");
    expect(resolveProject("", ["a", "b"])).toBe("b");
    expect(getOrigin().kind).toBe("beads");
  });

  it("REQ-UI-126 the links of a change page keep its path", async () => {
    serve();
    open("/requirements/changes/e1-login?project=zzz&tab=plan");
    expect(await screen.findByRole("link", { name: "b" })).toHaveAttribute("href", "/requirements/changes/e1-login?project=b");
  });

  it("REQ-UI-124 the project list that fails is said, and none configured too", async () => {
    serve({ "/api/projects/beads": () => jsonResponse({}, 500) });
    open("/requirements/matrix?project=a");
    expect(await screen.findByText("Projects could not be loaded")).toBeInTheDocument();
    cleanup();
    forgetConfiguredProjects();
    serve({ "/api/projects/beads": () => jsonResponse([]) });
    open("/requirements/matrix");
    expect(await screen.findByText("No projects configured.")).toBeInTheDocument();
  });

  it("REQ-UI-123 a project switch drops the data of the old project", async () => {
    serve({ "/api/requirements?project=b": pending, "/api/requirements/changes?project=b": pending, "/api/requirements/mockups?project=b": pending });
    open("/requirements/matrix?project=a");
    await screen.findByText("Untested one");
    await waitFor(async () => expect(await rowTexts()).toEqual(["Matrix 2", "Changes 1", "Mockups 1"]));
    act(() => navigate("/requirements/matrix?project=b"));
    expect(screen.queryByText("Untested one")).toBeNull();
    expect(screen.getByText("Loading requirements")).toBeInTheDocument();
    expect(await rowTexts()).toEqual(["Matrix", "Changes", "Mockups"]);
  });

  it("REQ-UI-123 a late answer for the old project is dropped", async () => {
    let answer: (response: Response) => void = () => undefined;
    const late = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    serve({ "/api/requirements?project=a": () => late, "/api/requirements?project=b": () => jsonResponse(listOf(requirement({ title: "Of b" }))) });
    open("/requirements/matrix?project=a");
    await screen.findByText("Loading requirements");
    act(() => navigate("/requirements/matrix?project=b"));
    await screen.findByText("Of b");
    await act(async () => {
      answer(jsonResponse(LIST));
      await late;
    });
    expect(screen.queryByText("Untested one")).toBeNull();
    expect(screen.getByText("Of b")).toBeInTheDocument();
  });
});

describe("RequirementsPage sections", () => {
  it("REQ-REQUIREMENTS-012 the row of links: names, numbers, targets, and the current one; hidden in the wide expanded shell", async () => {
    serve();
    open("/requirements/changes?project=a&x=1");
    await waitFor(async () => expect(await rowTexts()).toEqual(["Matrix 2", "Changes 1", "Mockups 1"]));
    const nav = await row();
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/requirements/matrix?project=a", "/requirements/changes?project=a", "/requirements/mockups?project=a"]);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page", null]);
    expect(nav).toHaveClass("overflow-x-auto"); // Phone: the row scrolls, the page does not
    expect(nav.closest(".lg\\:group-data-\\[sidebar\\=expanded\\]\\/shell\\:hidden")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument();
  });

  it("REQ-REQUIREMENTS-012 the mockups section is shown and marked", async () => {
    serve();
    open("/requirements/mockups?project=a");
    expect(await screen.findByRole("heading", { name: "ui" })).toBeInTheDocument();
    expect(within(await row()).getByRole("link", { name: "Mockups 1" })).toHaveAttribute("aria-current", "page");
  });

  it("REQ-REQUIREMENTS-012 publishes the sections for the sidebar, and clears them on unmount", async () => {
    serve();
    const view = open("/requirements/changes?project=a");
    const { result } = renderHook(() => useRequirementSections());
    await waitFor(() => expect(result.current.sections.map((s) => [s.section, s.count])).toEqual([["matrix", 2], ["changes", 1], ["mockups", 1]]));
    expect(result.current.selected).toBe("changes");
    const first = result.current;
    view.rerender(<RequirementsPage />);
    expect(result.current).toBe(first); // publishing the same sections again changes nothing
    act(() => view.unmount());
    expect(result.current).toEqual({ sections: [], selected: null });
  });

  it("REQ-REQUIREMENTS-012 the sections go away for an unknown project and on the not-found page", async () => {
    serve();
    open("/requirements/changes?project=a");
    await row();
    const { result } = renderHook(() => useRequirementSections());
    act(() => navigate("/requirements/changes?project=zzz"));
    expect(result.current.sections).toEqual([]);
    act(() => navigate("/requirements/changes?project=a"));
    expect(result.current.sections).toHaveLength(3);
    act(() => navigate("/requirements/nope?project=a"));
    expect(result.current.sections).toEqual([]);
  });

  it("REQ-REQUIREMENTS-012 a change page belongs to Changes and keeps the links", async () => {
    serve();
    open("/requirements/changes/e1-login?project=a");
    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
    expect(within(await row()).getByRole("link", { name: /^Changes/ })).toHaveAttribute("aria-current", "page");
    expect(await screen.findByText("None")).toBeInTheDocument(); // the sign-off of the change's row
  });

  it("REQ-REQUIREMENTS-012 the three requests start together, and a pending or failed one leaves the others and its own number out", async () => {
    const fetched = serve({ "/api/requirements": pending, "/api/requirements/mockups": () => jsonResponse({ error: "boom" }, 500) });
    open("/requirements/changes?project=a");
    expect(await screen.findByRole("link", { name: "Login" })).toBeInTheDocument();
    expect(await rowTexts()).toEqual(["Matrix", "Changes 1", "Mockups"]);
    expect(fetched.mock.calls.map(([asked]) => asked).filter((asked) => asked.startsWith("/api/requirements")).sort()).toEqual([
      "/api/requirements/changes?project=a",
      "/api/requirements/mockups?project=a",
      "/api/requirements?project=a",
    ]);
    act(() => navigate("/requirements/mockups?project=a"));
    expect(await screen.findByText("boom")).toBeInTheDocument();
  });

  it("REQ-REQUIREMENTS-012 changing the section does not ask again", async () => {
    const fetched = serve();
    open("/requirements/matrix?project=a");
    await screen.findByText("Untested one");
    await waitFor(async () => expect(await rowTexts()).toEqual(["Matrix 2", "Changes 1", "Mockups 1"]));
    const before = fetched.mock.calls.length;
    act(() => navigate("/requirements/changes?project=a"));
    expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument();
    expect(fetched.mock.calls.length).toBe(before);
  });

  it.each([
    ["changes", "Loading changes", "This project has no changes yet."],
    ["mockups", "Loading mockups", "This project has no confirmed mockups yet."],
  ])("REQ-REQUIREMENTS-019 an empty %s section shows loading until the list answers, and its normal text once the list failed", async (section, loading, empty) => {
    let fail: () => void = () => undefined;
    const list = new Promise<Response>((resolve) => {
      fail = () => resolve(jsonResponse({ error: "boom" }, 502));
    });
    serve({ "/api/requirements": () => list, "/api/requirements/changes": () => jsonResponse(changes()), "/api/requirements/mockups": () => jsonResponse({ mockups: [] }) });
    open(`/requirements/${section}?project=a`);
    await waitFor(async () => expect(await rowTexts()).toEqual(["Matrix", "Changes 0", "Mockups 0"]));
    expect(screen.getByText(loading)).toBeInTheDocument();
    expect(screen.queryByText(empty)).toBeNull();
    act(() => fail());
    expect(await screen.findByText(empty)).toBeInTheDocument();
    expect(screen.queryByText(loading)).toBeNull();
  });

  it("REQ-REQUIREMENTS-019 Legacy: every section says the layout has no requirement ids", async () => {
    serve({
      "/api/requirements": () => jsonResponse({ ...listOf(), layout: "legacy" }),
      "/api/requirements/changes": () => jsonResponse(changes()),
      "/api/requirements/mockups": () => jsonResponse({ mockups: [] }),
    });
    open("/requirements/matrix?project=a");
    for (const section of ["matrix", "changes", "mockups"]) {
      act(() => navigate(`/requirements/${section}?project=a`));
      expect(await screen.findByText("This project uses the legacy layout, which has no requirement ids.")).toBeInTheDocument();
    }
  });
});

describe("RequirementsPage title and place", () => {
  it.each([
    ["/requirements/matrix?project=a", "Requirements · Matrix · a · gin-console"],
    ["/requirements/changes?project=a", "Requirements · Changes · a · gin-console"],
    ["/requirements/mockups?project=a", "Requirements · Mockups · a · gin-console"],
    ["/requirements/changes/e1-login?project=a", "e1-login · a · gin-console"],
  ])("REQ-UI-063 %s is titled %s", async (address, title) => {
    serve();
    open(address);
    expect(document.title).toBe("gin-console"); // the project is still loading
    await waitFor(() => expect(document.title).toBe(title));
  });

  it.each(["/requirements/matrix?project=a&status=untested", "/requirements/changes/e1-login?project=a&tab=plan"])("REQ-UI-073 %s is remembered for the project", async (address) => {
    serve();
    open(address);
    await row();
    await waitFor(() => expect(getOrigin()).toMatchObject({ kind: "requirements", path: address.split("?")[0], search: `?${address.split("?")[1]}`, project: "a" }));
  });

  it("REQ-UI-073 the place remembered carries the project written into the URL", async () => {
    serve();
    open("/requirements/matrix?status=untested");
    await waitFor(() => expect(getOrigin()).toMatchObject({ kind: "requirements", search: "?status=untested&project=a" }));
  });

  it("REQ-UI-127 Back to the matrix restores its scroll once its list is shown", async () => {
    serve();
    navigate("/requirements/matrix?project=a");
    Object.defineProperty(window, "scrollY", { value: 640, configurable: true });
    const left: unknown = window.history.state;
    navigate("/beads/a/a-1");
    window.history.replaceState(left, "", "/requirements/matrix?project=a");
    window.dispatchEvent(new PopStateEvent("popstate"));
    render(<RequirementsPage />);
    await screen.findByText("Untested one");
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 640));
  });
});

describe("RequirementsPage external origin and Changes navigation (REQ-REQUIREMENTS-021)", () => {
  it("REQ-REQUIREMENTS-021 landing on ?req= from Tests preserves Tests origin without clobbering it", async () => {
    serve({
      "/api/requirements/reqs/a/REQ-UI-001": () => jsonResponse({ id: "REQ-UI-001", title: "Covered one", source: null, scenarios: [] }),
    });
    rememberOrigin("tests", "/tests", "?project=a&result=failed", "a");
    open("/requirements/matrix?project=a&req=REQ-UI-001");
    await row();
    await waitFor(() =>
      expect(observedNav.at(-1)).toEqual({
        externalCrumb: { label: "Tests, 1 filter", to: "/tests?project=a&result=failed" },
        changesHref: null,
      }),
    );
    expect(getOrigin()).toMatchObject({ kind: "tests", path: "/tests", search: "?project=a&result=failed", project: "a" });

    // Leaving detail mode clears externalCrumb and remembers the Requirements Matrix place.
    act(() => navigate("/requirements/matrix?project=a"));
    await waitFor(() =>
      expect(observedNav.at(-1)).toEqual({
        externalCrumb: null,
        changesHref: null,
      }),
    );
    await waitFor(() => expect(getOrigin()).toMatchObject({ kind: "requirements", path: "/requirements/matrix", search: "?project=a", project: "a" }));
  });

  it("REQ-REQUIREMENTS-021 landing on a change page from Milestone preserves Milestone origin without clobbering it", async () => {
    serve();
    rememberOrigin("milestone", "/milestones/a/m-1", "?tab=overview", "a", "Release 1");
    open("/requirements/changes/e1-login?project=a");
    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
    expect(observedNav.at(-1)).toEqual({
      externalCrumb: { label: "Release 1", to: "/milestones/a/m-1?tab=overview" },
      changesHref: null,
    });
    expect(getOrigin()).toMatchObject({ kind: "milestone", path: "/milestones/a/m-1", search: "?tab=overview", project: "a", label: "Release 1" });
  });

  it("REQ-REQUIREMENTS-021 remembers Changes list filters per project for ChangePage breadcrumb", async () => {
    serve({
      "/api/requirements/changes": () => jsonResponse(changes(change({ milestone: { id: "m-1", title: "Release 1" } }))),
      "/api/requirements/changes/b/e1-login": () => jsonResponse(content),
    });
    open("/requirements/changes?project=a&milestone=m-1");
    await screen.findByRole("link", { name: "Login" });
    expect(observedNav.at(-1)).toEqual({
      externalCrumb: null,
      changesHref: "/requirements/changes?project=a&milestone=m-1",
    });

    act(() => navigate("/requirements/changes/e1-login?project=a"));
    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
    expect(observedNav.at(-1)).toEqual({
      externalCrumb: null,
      changesHref: "/requirements/changes?project=a&milestone=m-1",
    });

    // Switching projects does not leak project a's remembered Changes URL into project b.
    act(() => navigate("/requirements/changes/e1-login?project=b"));
    await waitFor(() =>
      expect(observedNav.at(-1)).toEqual({
        externalCrumb: null,
        changesHref: null,
      }),
    );
  });

  it("REQ-REQUIREMENTS-021 restores remembered Changes URL from origin on fresh ChangePage mount", async () => {
    serve();
    rememberOrigin("requirements", "/requirements/changes", "?project=a&assignee=alice", "a");
    open("/requirements/changes/e1-login?project=a");
    expect(await screen.findByRole("heading", { name: "Login" })).toBeInTheDocument();
    await waitFor(() => expect(getOrigin()).toMatchObject({ kind: "requirements", path: "/requirements/changes/e1-login" }));
    expect(observedNav.at(-1)).toEqual({
      externalCrumb: null,
      changesHref: "/requirements/changes?project=a&assignee=alice",
    });
  });
});

describe("RequirementsBreadcrumb (REQ-REQUIREMENTS-021)", () => {
  const origin = (fields: Partial<Origin>): Origin => ({
    kind: "beads",
    path: "/beads",
    search: "",
    project: "a",
    label: null,
    milestone: null,
    open: {},
    ...fields,
  });

  it("REQ-REQUIREMENTS-021 maps external origins and returns null for requirements or mismatched projects", () => {
    expect(externalCrumbFor("a", null)).toBeNull();
    expect(externalCrumbFor("a", origin({ kind: "requirements", path: "/requirements/matrix", search: "?project=a" }))).toBeNull();
    expect(externalCrumbFor("a", origin({ kind: "tests", path: "/tests", search: "?project=b", project: "b" }))).toBeNull();
    expect(externalCrumbFor("a", origin({ kind: "tests", path: "/tests", search: "?project=a&result=failed&assignee=alice" }))).toEqual({
      label: "Tests, 2 filters",
      to: "/tests?project=a&result=failed&assignee=alice",
    });
    expect(externalCrumbFor("a", origin({ kind: "milestone", path: "/milestones/a/m-1", label: "Release 1" }))).toEqual({
      label: "Release 1",
      to: "/milestones/a/m-1",
    });
    expect(externalCrumbFor("a", origin({ kind: "milestone", path: "/milestones/a/m-1", label: null }))).toEqual({
      label: "Milestones",
      to: "/milestones/a/m-1",
    });
    expect(externalCrumbFor("a", origin({ kind: "overview", path: "/", project: null }))).toEqual({ label: "Overview", to: "/" });
    expect(externalCrumbFor("a", origin({ kind: "reports", path: "/reports", search: "?project=a" }))).toEqual({
      label: "Reports",
      to: "/reports?project=a",
    });
    expect(externalCrumbFor("a", origin({ kind: "my-tasks", path: "/my-work", search: "?project=a" }))).toEqual({
      label: "My work",
      to: "/my-work?project=a",
    });
    expect(externalCrumbFor("a", origin({ kind: "beads", path: "/beads", search: "?project=a" }))).toEqual({
      label: "Beads",
      to: "/beads?project=a",
    });
  });

  it("REQ-REQUIREMENTS-021 renders links, action buttons, and current page span inside Breadcrumb landmark", async () => {
    const onMatrix = vi.fn();
    render(
      <RequirementsBreadcrumb
        items={[
          { label: "Tests, 1 filter", to: "/tests?project=a&result=failed" },
          { label: "Matrix", onClick: onMatrix },
        ]}
        current="REQ-UI-010"
        currentTitle="REQ-UI-010 Matrix filter"
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(nav).getByRole("link", { name: "Tests, 1 filter" })).toHaveAttribute("href", "/tests?project=a&result=failed");
    await userEvent.click(within(nav).getByRole("button", { name: "Matrix" }));
    expect(onMatrix).toHaveBeenCalledTimes(1);
    const current = within(nav).getByText("REQ-UI-010");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveAttribute("title", "REQ-UI-010 Matrix filter");
  });

  it("REQ-REQUIREMENTS-021 useRequirementsNav returns defaults outside provider and context inside provider", () => {
    const standalone = renderHook(() => useRequirementsNav());
    expect(standalone.result.current).toEqual({ externalCrumb: null, changesHref: null });

    const provided: RequirementsNav = {
      externalCrumb: { label: "Overview", to: "/" },
      changesHref: "/requirements/changes?project=a",
    };
    const wrapped = renderHook(() => useRequirementsNav(), {
      wrapper: ({ children }) => <RequirementsNavProvider value={provided}>{children}</RequirementsNavProvider>,
    });
    expect(wrapped.result.current).toEqual(provided);
  });
});

describe("Requirements badges (REQ-REQUIREMENTS-013, REQ-REQUIREMENTS-016)", () => {
  it("REQ-REQUIREMENTS-013 renders RequirementStatusBadge for every status, null, and removed", () => {
    const cases: [Status | null, boolean | undefined, string, string][] = [
      ["covered", undefined, "Covered", "text-state-ready"],
      ["failing", undefined, "Failing", "text-type-bug"],
      ["building", undefined, "Building", "text-state-progress"],
      ["untested", undefined, "Untested", "text-state-blocked"],
      ["unknown", undefined, "Unknown", "text-muted-foreground"],
      [null, undefined, "Unknown", "text-muted-foreground"],
      ["covered", true, "Removed", "text-muted-foreground"],
    ];
    for (const [status, removed, label, tone] of cases) {
      const view = render(<RequirementStatusBadge status={status} removed={removed} />);
      const badge = view.getByText(label).closest("span.inline-flex");
      expect(badge).toHaveClass(tone);
      view.unmount();
    }
  });

  it("REQ-REQUIREMENTS-016 renders SignoffBadge using SIGNOFF_LABELS and Unknown for null", () => {
    const cases: [SignoffState | null, string, string][] = [
      ["current", "Current", "text-state-ready"],
      ["changed", "Changed", "text-state-blocked"],
      ["waived", "Waived", "text-state-progress"],
      ["unknown version", "Unknown version", "text-muted-foreground"],
      ["none", "None", "text-muted-foreground"],
      [null, "Unknown", "text-muted-foreground"],
    ];
    for (const [state, label, tone] of cases) {
      const view = render(<SignoffBadge state={state} />);
      const badge = view.getByText(label).closest("span.inline-flex");
      expect(badge).toHaveClass(tone);
      view.unmount();
    }
  });

  it("REQ-REQUIREMENTS-016 renders DiffCountBadges pills and Counts unknown when all null", () => {
    const unknown = render(<DiffCountBadges added={null} modified={null} removed={null} />);
    expect(unknown.getByText("Counts unknown")).toBeInTheDocument();
    unknown.unmount();

    const pills = render(<DiffCountBadges added={2} modified={1} removed={0} />);
    expect(pills.getByLabelText("2 added, 1 modified, 0 removed")).toBeInTheDocument();
    expect(pills.getByText("+2")).toHaveClass("text-state-ready");
    expect(pills.getByText("~1")).toHaveClass("text-state-progress");
    expect(pills.getByText("-0")).toHaveClass("text-type-bug");
  });
});
