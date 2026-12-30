import { Popover } from "@base-ui/react/popover";
import { ChartColumn, Ellipsis, FileCheck, FlaskConical, Flag, House, ListChecks, LogOut, PanelLeftClose, PanelLeftOpen, Search, TriangleAlert, UserCheck } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { openJumpPalette } from "@/features/jump/trigger";
import { useSections } from "@/features/reports/sectionStore";
import { useRequirementSections } from "@/features/requirements/sectionStore";
import { cn } from "@/lib/utils";
import { clearEmail, useEmail } from "./identity";
import { signOut, useSession } from "./session";
import { Link } from "./Link";
import { originFor, useOrigin, type Origin, type OriginKind } from "./origin";
import { forgetConfiguredProjects, projectHref, resolveProject, useConfiguredProjects, useTabProject } from "./project";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { useLocation } from "./route";
import { RefreshButton } from "./RefreshButton";
import { ICON_BUTTON, ThemeToggle } from "./ThemeToggle";

/** The page a bead page was opened from (REQ-UI-073), when it is not the Beads page; null on other pages. */
function beadOrigin(pathname: string, origin: Origin): OriginKind | null {
  const match = /^\/beads\/([^/]+)\/([^/]+)$/.exec(pathname);
  if (!match) return null;
  try {
    const kind = originFor(decodeURIComponent(match[1]), origin)?.kind ?? null;
    return kind === "beads" ? null : kind;
  } catch {
    return null; // an address that does not decode
  }
}

type Place = { path: string; from: OriginKind | null };
const isReports = (path: string) => path === "/reports" || path.startsWith("/reports/");
const isRequirements = (path: string) => path === "/requirements" || path.startsWith("/requirements/");
const NAV = [
  { to: () => "/", label: "Overview", short: null, icon: House, overflow: false, current: ({ path, from }: Place) => path === "/" || from === "overview" },
  { to: (project: string) => projectHref("/beads", project), label: "Beads", short: null, icon: ListChecks, overflow: false, current: ({ path, from }: Place) => path === "/beads" || (path.startsWith("/beads/") && from === null) },
  { to: (project: string) => projectHref("/my-tasks", project), label: "My work", short: null, icon: UserCheck, overflow: false, current: ({ path, from }: Place) => path === "/my-tasks" || from === "my-tasks" },
  { to: (project: string) => projectHref("/milestones", project), label: "Milestones", short: null, icon: Flag, overflow: false, current: ({ path, from }: Place) => path === "/milestones" || path.startsWith("/milestones/") || from === "milestone" },
  { to: (project: string) => projectHref("/requirements", project), label: "Requirements", short: "REQs", icon: FileCheck, overflow: true, current: ({ path, from }: Place) => isRequirements(path) || from === "requirements" },
  { to: (project: string) => projectHref("/tests", project), label: "Tests", short: null, icon: FlaskConical, overflow: true, current: ({ path, from }: Place) => path === "/tests" || path.startsWith("/tests/") || from === "tests" },
  { to: (project: string) => projectHref("/reports/status", project), label: "Reports", short: null, icon: ChartColumn, overflow: true, current: ({ path, from }: Place) => isReports(path) || from === "reports" },
] as const;
const OVERFLOW_NAV = NAV.filter((item) => item.overflow);

const LINK_MOBILE =
  "min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-xs leading-none whitespace-nowrap font-medium text-muted-foreground";
const LINK = cn(
  LINK_MOBILE,
  "aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:shadow-[inset_0_2px_0_0_var(--identity)] aria-[current=page]:[&_svg]:text-identity",
  "md:min-h-14 md:flex-none md:rounded-lg md:hover:bg-muted md:aria-[current=page]:bg-muted md:aria-[current=page]:shadow-[inset_3px_0_0_var(--identity)]",
);
/** The sidebar look of a link from 1024px, left out while the sidebar is collapsed. */
const LINK_WIDE = "lg:min-h-10 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm";

export const SIDEBAR_KEY = "gin-console-sidebar";

function storedCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false; // storage refused: start expanded
  }
}

function shortcutHint(): string {
  if (typeof navigator === "undefined") return "Ctrl K";
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K";
}

/** Three beads on a thread, in the status colours: the only brand mark. */
function Brand({ wordClass }: { wordClass?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-2.5">
      <svg width="30" height="12" viewBox="0 0 30 12" aria-hidden="true">
        <path d="M5 6h20" className="stroke-identity" strokeWidth="2" />
        <circle cx="5" cy="6" r="4.5" className="fill-state-done" />
        <circle cx="15" cy="6" r="4.5" className="fill-state-progress" />
        <circle cx="25" cy="6" r="3.5" className="fill-card stroke-state-ready" strokeWidth="2" />
      </svg>
      <span className={cn("whitespace-nowrap text-sm font-semibold", wordClass)}>gin-console</span>
    </span>
  );
}

export function Layout({ children, onRefreshed }: { children: ReactNode; onRefreshed: () => void }) {
  const { pathname, search } = useLocation();
  const projects = useConfiguredProjects();
  useTabProject(); // a choice that leaves the address as it is (the Overview) still renders the links again
  const place: Place = { path: pathname, from: beadOrigin(pathname, useOrigin()) };
  const project = resolveProject(new URLSearchParams(search).get("project") ?? "", projects.status === "ok" ? projects.names : []);
  const refreshed = () => {
    forgetConfiguredProjects();
    onRefreshed();
  };
  const [collapsed, setCollapsed] = useState(storedCollapsed);
  const wide = !collapsed;
  const email = useEmail();
  const session = useSession();
  const signedIn = session.status === "signed-in";
  const shown = session.status === "signed-in" ? session.user.name : email;
  const leave = signedIn ? () => void signOut() : clearEmail;
  const leaveLabel = signedIn ? `Sign out ${shown}` : `Log out ${shown}`;
  const toggle = () => {
    setCollapsed(wide);
    try {
      window.localStorage.setItem(SIDEBAR_KEY, wide ? "collapsed" : "expanded");
    } catch {
      // storage refused: the choice lasts for this visit only
    }
  };
  const { sections, selected } = useSections();
  const requirements = useRequirementSections();
  const [moreOpenPath, setMoreOpenPath] = useState<string | null>(null);
  const moreOpen = moreOpenPath === pathname;
  const setMoreOpen = (open: boolean) => setMoreOpenPath(open ? pathname : null);
  const moreActive = OVERFLOW_NAV.some((item) => item.current(place));
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const shortcut = shortcutHint();
  return (
    <div data-sidebar={wide ? "expanded" : "collapsed"} className="group/shell flex min-h-screen flex-col bg-background text-foreground md:flex-row">
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:border focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground"
      >
        Skip to content
      </a>
      <header className="flex h-12 shrink-0 items-center justify-between border-b bg-card pl-4 pr-1 md:hidden">
        <Brand wordClass="max-sm:sr-only" />
        <ProjectSwitcher variant="bar" />
        <div className="flex shrink-0">
          <button
            type="button"
            onClick={openJumpPalette}
            aria-label="Search"
            title={`Search (${shortcut})`}
            className={ICON_BUTTON}
          >
            <Search aria-hidden="true" className="size-5" />
          </button>
          <RefreshButton onRefreshed={refreshed} />
          <ThemeToggle />
          {shown !== null && (
            <button
              type="button"
              onClick={leave}
              aria-label={leaveLabel}
              title={leaveLabel}
              className={ICON_BUTTON}
            >
              <LogOut aria-hidden className="size-5" />
            </button>
          )}
        </div>
      </header>
      <div
        className={cn(
          "md:flex md:min-h-screen md:w-20 md:shrink-0 md:flex-col md:gap-4 md:border-r md:bg-card md:px-2 md:py-4",
          wide && "lg:w-64 lg:px-3",
        )}
      >
        <div className={cn("hidden items-center gap-2 md:flex md:flex-col", wide && "lg:flex-row lg:justify-between lg:gap-1 lg:pl-2")}>
          <Brand wordClass={wide ? "max-lg:hidden" : "hidden"} />
          <div className={cn("flex flex-col", wide && "lg:flex-row")}>
            <RefreshButton onRefreshed={refreshed} />
            <ThemeToggle />
            <button
              type="button"
              onClick={toggle}
              aria-expanded={wide}
              aria-label={wide ? "Collapse sidebar" : "Expand sidebar"}
              title={wide ? "Collapse sidebar" : "Expand sidebar"}
              className={cn(ICON_BUTTON, "hidden lg:flex")}
            >
              <ToggleIcon aria-hidden className="size-5" />
            </button>
          </div>
        </div>
        <div className={cn("hidden md:flex md:justify-center", wide && "lg:justify-stretch")}>
          {wide && (
            <div className="hidden w-full lg:block">
              <ProjectSwitcher variant="sidebar" />
            </div>
          )}
          <div className={cn(wide && "lg:hidden")}>
            <ProjectSwitcher variant="rail" />
          </div>
        </div>
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:static md:flex-col md:gap-1 md:border-t-0 md:pb-0"
        >
          {NAV.map(({ to, label, short, icon: Icon, overflow, current }) => (
            <Fragment key={label}>
              <Link to={to(project)} aria-current={current(place) ? "page" : undefined} className={cn(overflow ? "hidden md:flex" : "flex", LINK, wide && LINK_WIDE)}>
                <Icon aria-hidden className="size-5" />
                {short === null ? (
                  label
                ) : (
                  <>
                    <span className={cn(wide && "lg:hidden")}>
                      {`${short} `}
                      <span className="sr-only">{`(${label})`}</span>
                    </span>
                    {wide && <span className="hidden lg:inline">{label}</span>}
                  </>
                )}
              </Link>
              {label === "Requirements" && wide && isRequirements(pathname) && requirements.sections.length > 0 && (
                <ul aria-label="Requirement sections" className="ml-4 hidden flex-col gap-0.5 border-l pl-2 lg:flex">
                  {requirements.sections.map((section) => (
                    <li key={section.section}>
                      <Link
                        to={section.href}
                        aria-current={section.section === requirements.selected ? "page" : undefined}
                        className="flex flex-col rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
                      >
                        {section.label}
                        {section.count !== null && " "}
                        {section.count !== null && <span className="text-xs font-normal">{section.count}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {label === "Reports" && wide && isReports(pathname) && sections.length > 0 && (
                <ul aria-label="Report sections" className="ml-4 hidden flex-col gap-0.5 border-l pl-2 lg:flex">
                  {sections.map((section) => (
                    <li key={section.section}>
                      <Link
                        to={section.href}
                        aria-current={section.section === selected ? "page" : undefined}
                        className="flex flex-col rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
                      >
                        {section.label}
                        {section.headline !== "" && " "}
                        {section.headline !== "" && (
                          <span className={cn("inline-flex items-center gap-1 text-xs font-normal", section.warn && "text-state-blocked")}>
                            {section.warn && <TriangleAlert aria-hidden className="size-3.5" />}
                            {section.headline}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Fragment>
          ))}
          <Popover.Root open={moreOpen} onOpenChange={setMoreOpen}>
            <Popover.Trigger
              type="button"
              data-active={moreActive ? "true" : undefined}
              className={cn(
                "flex md:hidden cursor-pointer",
                LINK_MOBILE,
                "data-[active=true]:font-semibold data-[active=true]:text-foreground data-[active=true]:shadow-[inset_0_2px_0_0_var(--identity)] data-[active=true]:[&_svg]:text-identity",
              )}
            >
              <Ellipsis className="size-5 shrink-0" aria-hidden="true" />
              <span>More</span>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner side="top" align="end" sideOffset={8} collisionPadding={8} className="z-30">
                <Popover.Popup
                  aria-label="More"
                  onClick={(event) => {
                    if (event.target instanceof Element && event.target.closest("a") !== null) setMoreOpen(false);
                  }}
                  className="min-w-48 rounded-lg border bg-popover p-1 shadow-md"
                >
                  {OVERFLOW_NAV.map(({ to, label, icon: Icon, current }) => (
                    <Link
                      key={label}
                      to={to(project)}
                      aria-current={current(place) ? "page" : undefined}
                      className="flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:[&_svg]:text-identity"
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      <span>{label}</span>
                    </Link>
                  ))}
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </nav>
        {shown !== null && (
          <div
            className={cn(
              "hidden md:mt-auto md:flex md:flex-col md:items-center md:gap-1 md:border-t md:pt-3",
              wide && "lg:flex-row lg:justify-between lg:px-2",
            )}
          >
            <span
              aria-hidden
              title={shown}
              className={cn(
                "flex size-8 items-center justify-center rounded-full bg-muted text-xs font-semibold",
                wide && "lg:hidden",
              )}
            >
              {shown[0]?.toUpperCase()}
            </span>
            <span className={cn("hidden truncate text-sm", wide && "lg:block")}>{shown}</span>
            <button
              type="button"
              onClick={leave}
              aria-label={leaveLabel}
              title={leaveLabel}
              className={ICON_BUTTON}
            >
              <LogOut aria-hidden className="size-5" />
            </button>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div
          role="search"
          className="sticky top-0 z-20 hidden h-12 shrink-0 items-center border-b bg-card/95 px-6 backdrop-blur-sm md:flex"
        >
          <button
            type="button"
            onClick={openJumpPalette}
            className="flex h-8 w-full max-w-xl cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-sm text-muted-foreground transition-colors hover:border-ring/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Search aria-hidden="true" className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-left">Search beads, bugs, REQs, milestones…</span>
            <kbd className="shrink-0 rounded border bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
              {shortcut}
            </kbd>
          </button>
        </div>
        <main id="main" tabIndex={-1} className="min-w-0 outline-none flex-1 p-4 pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
