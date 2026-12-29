import { Dialog } from "@base-ui/react/dialog";
import {
  Bug,
  FileCheck,
  Flag,
  FlaskConical,
  GitPullRequestDraft,
  LayoutTemplate,
  ListChecks,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { rememberProject, resolveProject, useConfiguredProjects, useTabProject } from "@/app/project";
import { navigate, useLocation } from "@/app/route";
import { StateMark } from "@/features/beads/StateMark";
import { cn } from "@/lib/utils";
import {
  emptyProjectState,
  flattenProjectItems,
  loadExistingProjects,
  loadProjectProgressive,
  loadProjectsBatch,
} from "./load";
import { searchItems } from "./search";
import { subscribeJumpOpen } from "./trigger";
import { FILTER_CHIPS, type FilterChip, type ProjectLoadState, type SearchItem, type SearchKind, type SourceSlot } from "./types";

type Scope = "current" | "all";

const KIND_ICON: Record<SearchKind, typeof ListChecks> = {
  bead: ListChecks,
  bug: Bug,
  milestone: Flag,
  req: FileCheck,
  test: FlaskConical,
  change: GitPullRequestDraft,
  mockup: LayoutTemplate,
};

const KIND_BADGE: Record<SearchKind, string> = {
  bead: "bg-muted text-muted-foreground",
  bug: "bg-state-blocked/15 text-state-blocked",
  milestone: "bg-identity/15 text-identity",
  req: "bg-state-progress/15 text-state-progress",
  test: "bg-state-done/15 text-state-done",
  change: "bg-muted text-foreground",
  mockup: "bg-muted text-foreground",
};

/**
 * REQ-UI-154: Global top-bar & Ctrl+K / Cmd+K multi-entity spotlight.
 * Searches Beads, Bugs, Milestones, Requirements, Test cases, Changes, and Mockups
 * with current-project default and lazy All-projects toggle.
 */
export function JumpPalette() {
  const { search } = useLocation();
  const configured = useConfiguredProjects();
  useTabProject();

  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [chip, setChip] = useState<FilterChip>("all");
  const [scope, setScope] = useState<Scope>("current");
  const [selected, setSelected] = useState(0);
  const [projectNames, setProjectNames] = useState<string[] | null>(null);
  const [projectsFailed, setProjectsFailed] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [cache, setCache] = useState<Record<string, ProjectLoadState>>({});

  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const keyboardNavRef = useRef(false);
  const mountedRef = useRef(true);
  const inFlightRef = useRef<Set<string>>(new Set());
  const projectsPromiseRef = useRef<Promise<string[] | null> | null>(null);
  const scopeTouchedRef = useRef(false);
  const cacheRef = useRef<Record<string, ProjectLoadState>>(cache);

  useEffect(() => {
    cacheRef.current = cache;
  }, [cache]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const knownProjects = useMemo(
    () => (projectNames !== null ? projectNames : configured.status === "ok" ? configured.names : []),
    [projectNames, configured],
  );

  const urlProject = new URLSearchParams(search).get("project") ?? "";
  const currentProject = resolveProject(urlProject, knownProjects);

  const applySlot = useCallback((project: string, slot: SourceSlot, items: SearchItem[], failed: boolean) => {
    if (!mountedRef.current) return;
    setCache((prev) => {
      const existing = prev[project] ?? emptyProjectState();
      return {
        ...prev,
        [project]: {
          slots: { ...existing.slots, [slot]: items },
          pending: Math.max(0, existing.pending - 1),
          beadsFailed: slot === "beads" ? failed : existing.beadsFailed,
          started: true,
        },
      };
    });
  }, []);

  const ensureProject = useCallback(
    (project: string) => {
      if (project === "") return;
      const existing = cacheRef.current[project];
      if (inFlightRef.current.has(project)) return;
      if (existing?.started && !existing.beadsFailed) return;

      inFlightRef.current.add(project);
      setCache((prev) => {
        const cur = prev[project] ?? emptyProjectState();
        return {
          ...prev,
          [project]: { ...cur, pending: cur.pending + 5, beadsFailed: false, started: true },
        };
      });
      void loadProjectProgressive(project, (slot, items, failed) => {
        applySlot(project, slot, items, failed);
      }).finally(() => {
        inFlightRef.current.delete(project);
      });
    },
    [applySlot],
  );

  const ensureProjectsList = useCallback(async (): Promise<string[] | null> => {
    if (projectNames !== null) return projectNames;
    if (projectsPromiseRef.current !== null) return projectsPromiseRef.current;
    setProjectsLoading(true);
    setProjectsFailed(false);
    const request = loadExistingProjects().then(
      (names) => {
        projectsPromiseRef.current = null;
        if (!mountedRef.current) return null;
        setProjectNames(names);
        setProjectsLoading(false);
        return names;
      },
      () => {
        projectsPromiseRef.current = null;
        if (!mountedRef.current) return null;
        setProjectsFailed(true);
        setProjectsLoading(false);
        return null;
      },
    );
    projectsPromiseRef.current = request;
    return request;
  }, [projectNames]);

  const ensureAllProjects = useCallback(
    async (namesOverride?: readonly string[]) => {
      const names = namesOverride ?? (await ensureProjectsList());
      if (!names || !mountedRef.current) return;
      const missing = names.filter((name) => {
        if (inFlightRef.current.has(name)) return false;
        const existing = cacheRef.current[name];
        return !existing?.started || existing.beadsFailed;
      });
      if (missing.length === 0) return;

      for (const name of missing) inFlightRef.current.add(name);
      setCache((prev) => {
        const next = { ...prev };
        for (const name of missing) {
          const cur = next[name] ?? emptyProjectState();
          next[name] = { ...cur, pending: cur.pending + 5, beadsFailed: false, started: true };
        }
        return next;
      });
      void loadProjectsBatch(missing, (project, slot, items, failed) => {
        applySlot(project, slot, items, failed);
      }).finally(() => {
        for (const name of missing) inFlightRef.current.delete(name);
      });
    },
    [applySlot, ensureProjectsList],
  );

  const openSpotlight = useCallback(() => {
    scopeTouchedRef.current = false;
    keyboardNavRef.current = false;
    setText("");
    setChip("all");
    setScope("current");
    setSelected(0);
    setOpen(true);
    inputRef.current?.focus();

    void ensureProjectsList().then((names) => {
      if (!names || !mountedRef.current || scopeTouchedRef.current) return;
      const asked = new URLSearchParams(window.location.search).get("project") ?? "";
      const resolved = resolveProject(asked, names);
      if (resolved !== "") {
        setScope("current");
        ensureProject(resolved);
      } else {
        setScope("all");
        void ensureAllProjects(names);
      }
    });
  }, [ensureAllProjects, ensureProject, ensureProjectsList]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      openSpotlight();
    };
    document.addEventListener("keydown", onKeyDown);
    const unsubscribe = subscribeJumpOpen(openSpotlight);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unsubscribe();
    };
  }, [openSpotlight]);

  const effectiveScope: Scope = scope === "current" && currentProject !== "" ? "current" : "all";
  const activeProjects = useMemo(
    () => (effectiveScope === "current" && currentProject !== "" ? [currentProject] : knownProjects),
    [effectiveScope, currentProject, knownProjects],
  );

  const scopedItems = useMemo(() => {
    const all: SearchItem[] = [];
    for (const name of activeProjects) {
      const state = cache[name];
      if (state) all.push(...flattenProjectItems(state));
    }
    return all;
  }, [activeProjects, cache]);

  const isLoading = projectsLoading || activeProjects.some((name) => (cache[name]?.pending ?? 0) > 0);
  const failedProjects = activeProjects.filter((name) => cache[name]?.beadsFailed);

  const { results, counts } = useMemo(
    () => searchItems(scopedItems, text, chip, currentProject),
    [scopedItems, text, chip, currentProject],
  );

  const current = Math.min(selected, Math.max(results.length - 1, 0));

  useEffect(() => {
    if (!open || results.length === 0 || !keyboardNavRef.current) return;
    keyboardNavRef.current = false;
    optionRefs.current[current]?.scrollIntoView?.({ block: "nearest" });
  }, [open, current, results.length]);

  const jump = (item: SearchItem) => {
    setOpen(false);
    if (item.project !== currentProject) rememberProject(item.project);
    navigate(item.href);
  };

  const switchToAll = () => {
    scopeTouchedRef.current = true;
    setScope("all");
    setSelected(0);
    inputRef.current?.focus();
    void ensureAllProjects();
  };

  const switchToCurrent = () => {
    if (currentProject === "") return;
    scopeTouchedRef.current = true;
    setScope("current");
    setSelected(0);
    inputRef.current?.focus();
    ensureProject(currentProject);
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (results.length > 0) {
        const next = (current + step + results.length) % results.length;
        if (next !== current) {
          keyboardNavRef.current = true;
          setSelected(next);
        }
      }
    } else if (event.key === "Enter" && results.length > 0) {
      event.preventDefault();
      jump(results[current]);
    }
  };

  const hasQuery = text.trim() !== "";
  const canSwitchScope = knownProjects.length > 1 && currentProject !== "";
  const activeChipLabel = FILTER_CHIPS.find((c) => c.id === chip)?.label ?? "items";

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Popup
          initialFocus={inputRef}
          className="fixed left-1/2 top-16 z-50 flex max-h-[calc(100vh-5rem)] w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-background shadow-2xl outline-none"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>

          <div className="flex items-center gap-2 border-b px-3.5 py-2.5">
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              type="text"
              aria-label="Search objects"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setSelected(0);
              }}
              onKeyDown={onInputKeyDown}
              placeholder="Search ID, title, assignee, capability…"
              className="h-8 min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            {isLoading && (
              <span className="flex shrink-0 items-center text-muted-foreground" aria-label="Loading search data">
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              </span>
            )}
            {text !== "" && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setText("");
                  setSelected(0);
                  inputRef.current?.focus();
                }}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-3.5 py-2">
            <div role="group" aria-label="Filter by type" className="flex flex-wrap items-center gap-1">
              {FILTER_CHIPS.map(({ id, label }) => {
                const active = chip === id;
                const count = counts[id];
                const muted = hasQuery && count === 0 && !active;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setChip(id);
                      setSelected(0);
                      inputRef.current?.focus();
                    }}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                      active
                        ? "bg-foreground text-background"
                        : muted
                          ? "text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground"
                          : "bg-background text-muted-foreground ring-1 ring-border hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span>{label}</span>
                    {hasQuery && <span className="tabular-nums opacity-80">{count}</span>}
                  </button>
                );
              })}
            </div>

            {canSwitchScope && (
              <div role="group" aria-label="Search scope" className="inline-flex shrink-0 items-center rounded-md border bg-background p-0.5 text-xs">
                <button
                  type="button"
                  aria-pressed={effectiveScope === "current"}
                  onClick={switchToCurrent}
                  className={cn(
                    "max-w-32 cursor-pointer truncate rounded px-2 py-0.5 font-medium transition-colors",
                    effectiveScope === "current" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {currentProject}
                </button>
                <button
                  type="button"
                  aria-pressed={effectiveScope === "all"}
                  onClick={switchToAll}
                  className={cn(
                    "cursor-pointer whitespace-nowrap rounded px-2 py-0.5 font-medium transition-colors",
                    effectiveScope === "all" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  All projects
                </button>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            <div className="px-1.5 text-sm" aria-live="polite">
              {projectsFailed && (
                <p role="alert" className="mb-1.5 text-state-blocked">
                  Could not load projects
                </p>
              )}
              {failedProjects.map((project) => (
                <p key={project} role="alert" className="mb-1.5 text-state-blocked">
                  Could not load {project}
                </p>
              ))}
              {!projectsFailed && !hasQuery && chip === "all" && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {isLoading && scopedItems.length === 0
                    ? "Loading project data…"
                    : "Type an ID, title, assignee, or capability — or pick a category above to browse"}
                </p>
              )}
              {!projectsFailed && !hasQuery && chip !== "all" && results.length === 0 && !isLoading && (
                <p className="py-6 text-center text-sm text-muted-foreground">No {activeChipLabel.toLowerCase()} found</p>
              )}
              {!projectsFailed && hasQuery && results.length === 0 && !isLoading && (
                <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
                  <p>No matches found</p>
                  {effectiveScope === "current" && canSwitchScope && (
                    <button
                      type="button"
                      onClick={switchToAll}
                      className="cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      Search all projects
                    </button>
                  )}
                </div>
              )}
            </div>

            {results.length > 0 && (
              <ul role="listbox" aria-label="Search results" className="flex flex-col gap-0.5 text-sm">
                {results.map((item, i) => {
                  const Icon = KIND_ICON[item.kind];
                  return (
                    <li
                      key={item.key}
                      ref={(el) => {
                        optionRefs.current[i] = el;
                      }}
                      role="option"
                      aria-selected={i === current}
                      onMouseEnter={() => {
                        keyboardNavRef.current = false;
                        setSelected(i);
                      }}
                      onClick={() => jump(item)}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 aria-selected:bg-muted"
                    >
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium",
                          KIND_BADGE[item.kind],
                        )}
                      >
                        <Icon aria-hidden="true" className="size-3.5" />
                        <span>{item.kindLabel}</span>
                      </span>
                      <span title={item.id} className="max-w-[30%] shrink-0 truncate font-mono text-xs text-muted-foreground">
                        {item.id}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-foreground">{item.title}</span>
                      {item.subtitle !== null && (
                        <span className="hidden max-w-28 shrink-0 truncate text-xs text-muted-foreground sm:inline">
                          {item.subtitle}
                        </span>
                      )}
                      {item.bead !== undefined ? (
                        <StateMark bead={item.bead} />
                      ) : item.statusLabel !== null ? (
                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                          {item.statusLabel}
                        </span>
                      ) : null}
                      {effectiveScope === "all" && (
                        <span className="shrink-0 rounded border px-1.5 py-0.5 text-xs text-muted-foreground">
                          {item.project}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t bg-muted/20 px-3.5 py-1.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>Esc Close</span>
            </div>
            {effectiveScope === "current" && currentProject !== "" && (
              <span className="truncate">Project: {currentProject}</span>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
