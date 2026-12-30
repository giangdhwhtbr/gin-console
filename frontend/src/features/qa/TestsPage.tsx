import { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { rememberOrigin } from "@/app/origin";
import { isUnknownProject, rememberProject, resolveProject, useConfiguredProjects } from "@/app/project";
import { navigate, useLocation } from "@/app/route";
import { UnknownProject } from "@/app/UnknownProject";
import { usePageTitle } from "@/app/usePageTitle";
import { Tabs, type TabItem } from "@/components/Tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fetchCases, RESULT_KEYS, testsHref, useFetched, type CaseList as Cases, type CaseMilestone, type ResultKey } from "./api";
import { CaseList } from "./CaseList";
import { CountsTable } from "./CountsTable";
import { caseFiltersToSearch, filterCases, NO_MILESTONE, parseCaseFilters, type CaseFilters } from "./filters";
import { QaError } from "./QaError";
import { StatusKpiStrip } from "./StatusKpiStrip";
import { TrendsTab } from "./TrendsTab";

const SELECT = "min-w-0 max-w-full rounded border bg-background px-2 py-1 text-sm text-foreground";
const RESULT_LABELS: Record<ResultKey, string> = { passed: "Passed", failed: "Failed", blocked: "Blocked", not_run: "Not run", outdated: "Outdated", other: "Other" };
const NO_FILTERS = { capability: null, type: null, result: null, milestone: null, assignee: null, q: "" };
const TABS: readonly TabItem<CaseFilters["tab"]>[] = [
  { value: "cases", label: "Cases" },
  { value: "trends", label: "Trends" },
];

type BreakdownGroup = "capability" | "type" | "milestone";

/** REQ-QA-010, REQ-UI-124: the Tests page of the current project, written into the URL without adding a history entry. */
export function TestsPage() {
  const { pathname, search } = useLocation();
  const projects = useConfiguredProjects();
  const asked = new URLSearchParams(search).get("project") ?? "";
  const names = projects.status === "ok" ? projects.names : [];
  const unknown = projects.status === "ok" && isUnknownProject(asked, names);
  const selected = projects.status === "ok" && !unknown ? resolveProject(asked, names) : "";

  usePageTitle(projects.status === "loading" ? null : "Tests", selected);

  useEffect(() => {
    if (selected === "") return;
    rememberProject(selected);
    if (asked === selected) return;
    if (window.location.pathname !== pathname) return; // the user moved on
    const params = new URLSearchParams(search);
    params.set("project", selected);
    navigate(`${pathname}?${params.toString()}`, { replace: true });
  }, [selected, asked, pathname, search]);

  if (projects.status === "loading") return <p className="text-muted-foreground">Loading projects…</p>;
  if (projects.status === "error")
    return (
      <Alert variant="destructive">
        <AlertTitle>Projects could not be loaded</AlertTitle>
        <AlertDescription>{projects.message}</AlertDescription>
      </Alert>
    );
  if (unknown) return <UnknownProject name={asked} names={names} hrefOf={(name) => testsHref(name)} />;
  if (selected === "") return <p className="text-muted-foreground">No projects configured.</p>;
  return <TestsView key={selected} project={selected} search={search} />;
}

function TestsView({ project, search }: { project: string; search: string }) {
  const filters = parseCaseFilters(search);
  const change = (next: CaseFilters) => navigate(`/tests${caseFiltersToSearch(project, next)}`, { replace: true });

  useEffect(() => {
    const rememberedSearch = new URLSearchParams(search).get("project") === project ? search : caseFiltersToSearch(project, parseCaseFilters(search));
    rememberOrigin("tests", "/tests", rememberedSearch, project);
  }, [project, search]);

  const switchTab = (tab: CaseFilters["tab"]) =>
    change({
      ...filters,
      tab,
      milestone: tab === "trends" && filters.milestone === NO_MILESTONE ? null : filters.milestone,
    });

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <h1 className="text-2xl font-semibold">Tests</h1>
      <Tabs tabs={TABS} tab={filters.tab} onChange={switchTab} label="Tests views" />
      <div role="tabpanel" id={`panel-${filters.tab}`} aria-labelledby={`tab-${filters.tab}`} className="flex min-w-0 flex-col gap-4">
        {filters.tab === "trends" ? <TrendsTab project={project} filters={filters} onChange={change} /> : <CasesTab project={project} filters={filters} onChange={change} />}
      </div>
    </section>
  );
}

function CasesTab({ project, filters, onChange }: { project: string; filters: CaseFilters; onChange: (next: CaseFilters) => void }) {
  const { state, retry } = useFetched(useCallback(() => fetchCases(project), [project]));
  return (
    <>
      {state.status === "loading" && <p className="text-muted-foreground">Loading cases…</p>}
      {state.status === "error" && <QaError failure={state.failure} onRetry={retry} />}
      {state.status === "ok" &&
        (state.data.cases.length === 0 ? (
          <p>
            No test cases yet. Write them with <code>/gin-qa:cases</code>.
          </p>
        ) : (
          <Loaded project={project} filters={filters} change={onChange} data={state.data} />
        ))}
    </>
  );
}

function milestoneOptionsOf(data: Cases, activeMilestone: string | null): { named: CaseMilestone[]; hasUnlinked: boolean } {
  const byId = new Map<string, string>();
  for (const row of data.counts.by_milestone) {
    if (row.id !== null) byId.set(row.id, row.name);
  }
  for (const item of data.cases) {
    for (const m of item.milestones ?? []) {
      if (!byId.has(m.id)) byId.set(m.id, m.title);
    }
  }
  if (activeMilestone !== null && activeMilestone !== NO_MILESTONE && !byId.has(activeMilestone)) {
    byId.set(activeMilestone, activeMilestone);
  }
  const named = [...byId.entries()].map(([id, title]) => ({ id, title }));
  const hasUnlinked = activeMilestone === NO_MILESTONE || data.cases.some((item) => (item.milestones ?? []).length === 0);
  return { named, hasUnlinked };
}

function assigneesOf(data: Cases, activeAssignee: string | null): string[] {
  const set = new Set<string>();
  for (const item of data.cases) {
    for (const a of item.assignees ?? []) set.add(a);
  }
  if (activeAssignee !== null) set.add(activeAssignee);
  return [...set].sort((a, b) => a.localeCompare(b));
}

function Loaded({ project, filters, change, data }: { project: string; filters: CaseFilters; change: (next: CaseFilters) => void; data: Cases }) {
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [breakdownGroup, setBreakdownGroup] = useState<BreakdownGroup>("capability");

  const rows = filterCases(data.cases, filters);
  const capabilities = data.counts.by_capability.map((row) => row.name);
  const types = data.counts.by_type.map((row) => row.name);
  const { named: milestones, hasUnlinked } = milestoneOptionsOf(data, filters.milestone);
  const assignees = assigneesOf(data, filters.assignee);
  const hasMilestoneBreakdown = data.counts.by_milestone.length > 0;
  const activeGroup: BreakdownGroup = breakdownGroup === "milestone" && !hasMilestoneBreakdown ? "capability" : breakdownGroup;

  const hasActiveFilters =
    filters.capability !== null ||
    filters.type !== null ||
    filters.result !== null ||
    filters.milestone !== null ||
    filters.assignee !== null ||
    filters.q.trim() !== "";

  return (
    <>
      {data.trace_unavailable && (
        <p role="status" className="rounded-md border border-border bg-muted/40 px-3 py-2 text-13 text-muted-foreground">
          Milestone and bead links are currently unavailable.
        </p>
      )}

      <StatusKpiStrip cases={data.cases} activeResult={filters.result} onSelect={(result) => change({ ...filters, result })} />

      <div className="rounded-lg border bg-card">
        <button
          type="button"
          aria-expanded={breakdownOpen}
          onClick={() => setBreakdownOpen((open) => !open)}
          className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-left text-base font-semibold hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span className="flex items-center gap-2">
            {breakdownOpen ? <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" /> : <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />}
            <span>Breakdown</span>
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {breakdownOpen ? "Hide counts" : "By capability, type, and milestone"}
          </span>
        </button>

        {breakdownOpen && (
          <div className="flex min-w-0 flex-col gap-3 border-t px-4 py-3">
            <div role="group" aria-label="Breakdown grouping" className="flex flex-wrap gap-1.5">
              {(
                [
                  { value: "capability", label: "By capability", show: true },
                  { value: "type", label: "By type", show: true },
                  { value: "milestone", label: "By milestone", show: hasMilestoneBreakdown },
                ] as const
              )
                .filter((option) => option.show)
                .map((option) => {
                  const pressed = activeGroup === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => setBreakdownGroup(option.value)}
                      className={cn(
                        "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                        pressed ? "border-identity bg-identity-wash/60 text-foreground" : "border-border text-muted-foreground hover:bg-muted/50",
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
            </div>

            {activeGroup === "capability" && (
              <CountsTable
                title="By capability"
                hideTitle
                rows={data.counts.by_capability}
                groupKey="capability"
                onPick={(group, result) => change({ ...filters, ...NO_FILTERS, capability: group, result })}
              />
            )}
            {activeGroup === "type" && (
              <CountsTable
                title="By type"
                hideTitle
                rows={data.counts.by_type}
                groupKey="type"
                onPick={(group, result) => change({ ...filters, ...NO_FILTERS, type: group, result })}
              />
            )}
            {activeGroup === "milestone" && (
              <CountsTable
                title="By milestone"
                hideTitle
                rows={data.counts.by_milestone}
                groupKey="milestone"
                onPick={(group, result) => change({ ...filters, ...NO_FILTERS, milestone: group, result })}
              />
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <label className="flex items-center gap-1">
            Capability
            <select className={SELECT} value={filters.capability ?? ""} onChange={(e) => change({ ...filters, capability: e.target.value || null })}>
              <option value="">All</option>
              {capabilities.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Type
            <select className={SELECT} value={filters.type ?? ""} onChange={(e) => change({ ...filters, type: e.target.value || null })}>
              <option value="">All</option>
              {types.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Result
            <select className={SELECT} value={filters.result ?? ""} onChange={(e) => change({ ...filters, result: RESULT_KEYS.find((key) => key === e.target.value) ?? null })}>
              <option value="">All</option>
              {RESULT_KEYS.map((key) => (
                <option key={key} value={key}>
                  {RESULT_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Milestone
            <select className={SELECT} value={filters.milestone ?? ""} onChange={(e) => change({ ...filters, milestone: e.target.value || null })}>
              <option value="">All</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
              {hasUnlinked && <option value={NO_MILESTONE}>No milestone</option>}
            </select>
          </label>
          <label className="flex items-center gap-1">
            Assignee
            <select className={SELECT} value={filters.assignee ?? ""} onChange={(e) => change({ ...filters, assignee: e.target.value || null })}>
              <option value="">All</option>
              {assignees.map((assignee) => (
                <option key={assignee} value={assignee}>
                  {assignee}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-1 items-center gap-1 sm:flex-initial">
            Search
            <input
              type="search"
              className={SELECT}
              value={filters.q}
              onChange={(e) => change({ ...filters, q: e.target.value })}
              placeholder="Id, title, milestone, bead, or assignee"
            />
          </label>
          {hasActiveFilters && rows.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => change({ ...filters, ...NO_FILTERS })}>
              Clear filters
            </Button>
          )}
        </div>
        <p className="text-13 text-muted-foreground">{`Showing ${rows.length} of ${data.cases.length} cases`}</p>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-lg border bg-card p-4">
          <p>No cases match</p>
          <Button variant="outline" size="sm" onClick={() => change({ ...filters, ...NO_FILTERS })}>
            Clear filters
          </Button>
        </div>
      ) : (
        <CaseList project={project} cases={rows} />
      )}
    </>
  );
}
