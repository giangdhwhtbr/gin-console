import { useEffect, useMemo, useRef, useState } from "react";
import type { BeadSummary } from "./api";
import { DetailsPanel } from "./DetailsPanel";
import type { BeadFilters } from "./filters";
import { GraphCanvas } from "./GraphCanvas";
import { ancestorsOf, chainOf, hasChildren, isolateGraph, keepWithAncestors, NODE, scopeGraph } from "./graph";
import { laneGraph, laneGraphChain } from "./laneGraph";
import { LaneGraphCanvas } from "./LaneGraphCanvas";
import { hasLanes } from "./lanes";
import type { CanvasNodeItem } from "./NodeJump";
import { scopeOf } from "./scope";
import { ScopeTrail } from "./ScopeTrail";
import type { MilestoneInEffect } from "./milestoneChoice";
import { useChoose } from "./useChoose";

type Props = {
  project: string;
  /** Every loaded bead, milestone beads included. */
  beads: readonly BeadSummary[];
  /** The beads that pass search, filters and Show closed. */
  matched: readonly BeadSummary[];
  milestone: MilestoneInEffect;
  filters: BeadFilters;
  /** Show the trail of containers above the view; an epic page's tab hides it (REQ-UI-119). */
  trail?: boolean;
  onChange: (next: BeadFilters) => void;
};

/** The dependency graph of one container: a milestone, an epic, or the project (REQ-UI-106). */
export function GraphView(props: Props) {
  const { beads, milestone, filters } = props;
  const scopeId = scopeOf(beads, filters, milestone);
  return <GraphBody key={scopeId ?? ""} {...props} scopeId={scopeId} />;
}

function GraphBody({ project, beads, matched, milestone, filters, trail = true, onChange, scopeId }: Props & { scopeId: string | null }) {
  const [onlyLinked, setOnlyLinked] = useState(scopeId === null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [isolate, setIsolate] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const graphBeads = useMemo(
    () => (scopeId === milestone ? beads : beads.filter((b) => b.issue_type !== "milestone")),
    [beads, milestone, scopeId],
  );
  const keep = useMemo(() => keepWithAncestors(beads, matched), [beads, matched]);
  // REQ-UI-117: a scope with lanes draws a box per lane instead of the layers
  const fullLanes = useMemo(
    () => (scopeId !== null && hasLanes(beads, scopeId) ? laneGraph(beads, scopeId, keep, new Date()) : null),
    [beads, scopeId, keep],
  );
  const fullGraph = useMemo(
    () => (fullLanes === null ? scopeGraph(graphBeads, scopeId, { onlyLinked, keep }) : null),
    [fullLanes, graphBeads, scopeId, onlyLinked, keep],
  );
  const ids = fullGraph !== null ? fullGraph.nodes.map((n) => n.bead.id) : (fullLanes?.cards.map((c) => c.bead.id) ?? []);
  const known = new Set(ids);
  const asked = filters.select;
  // REQ-UI-148: the panel keeps a selection the view does not draw, with a note
  const panel = asked !== "" && asked !== "none" ? asked : "";
  const selected = panel !== "" && (known.has(panel) || panel === scopeId) ? panel : "";
  const activeFocusedId = focusedId !== null && known.has(focusedId) ? focusedId : null;
  if (focusedId !== null && activeFocusedId === null) setFocusedId(null);
  const activeFocused = activeFocusedId !== null;
  const activeExpanded = expanded && ids.length > 0;
  if (expanded && !activeExpanded) setExpanded(false);

  // When Focus mode isolates, compactly re-lay out only the focused bead and its related dependency chain.
  const lanes = useMemo(() => {
    if (fullLanes === null) return null;
    if (activeFocusedId === null || !isolate || scopeId === null) return fullLanes;
    const chain = laneGraphChain(fullLanes, activeFocusedId);
    return laneGraph(beads, scopeId, chain.nodes, new Date());
  }, [fullLanes, activeFocusedId, isolate, beads, scopeId]);

  const graph = useMemo(() => {
    if (fullGraph === null) return null;
    if (activeFocusedId === null || !isolate) return fullGraph;
    const chain = chainOf(fullGraph, activeFocusedId);
    return isolateGraph(fullGraph, chain.nodes);
  }, [fullGraph, activeFocusedId, isolate]);

  const jumpNodes: CanvasNodeItem[] = useMemo(() => {
    const zero = { x: 0, y: 0, width: NODE.w, height: NODE.h };
    if (fullGraph !== null) {
      return fullGraph.nodes.map((n) => ({ id: n.bead.id, title: n.bead.title, lane: n.bead.lane, rect: zero }));
    }
    if (fullLanes !== null) {
      return fullLanes.cards.map((c) => ({
        id: c.bead.id,
        title: c.bead.title,
        lane: c.lane,
        rect: { x: c.x, y: c.y, width: NODE.w, height: NODE.h },
      }));
    }
    return [];
  }, [fullGraph, fullLanes]);

  const tabStop = known.has(selected) ? selected : (ids[0] ?? "");
  // REQ-UI-147: a double click opens the bead page and never changes the scope
  const choose = useChoose({ project, selected, select: (id) => onChange({ ...filters, select: id }) });
  // closing returns focus to the node that was selected, or to the canvas tab stop when it is gone
  const closed = useRef<string | null>(null);
  useEffect(() => {
    if (panel !== "" || closed.current === null) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-node]"));
    (nodes.find((el) => el.dataset.node === closed.current) ?? nodes.find((el) => el.tabIndex === 0))?.focus();
    closed.current = null;
  }, [panel]);
  const close = () => {
    closed.current = panel;
    onChange({ ...filters, select: "none" });
  };
  const to = (scope: string) => onChange({ ...filters, scope, select: "" });
  // Milestone beads are never drawn outside their own scope, so the trail skips them; "" returns to the top item.
  const titleById = new Map(beads.map((b) => [b.id, b.title]));
  const nameOf = (id: string) => titleById.get(id) ?? id;
  const plain = beads.filter((b) => b.issue_type !== "milestone");
  const restIds = scopeId === null || scopeId === milestone ? [] : [...ancestorsOf(plain, scopeId), scopeId];
  const rest = restIds.map((id) => ({ id, label: nameOf(id) }));
  const top = milestone !== "all" && milestone !== "none" ? nameOf(milestone) : project;

  const cycle = graph !== null ? graph.cycle : (lanes?.cycle ?? []);
  const panelNote = selected === panel ? undefined : "Not in the current list";
  const onShowChildren =
    panel !== "" && trail && hasChildren(beads, panel)
      ? () => onChange({ ...filters, scope: panel, select: "" })
      : undefined;
  const drawer =
    panel !== "" ? (
      <DetailsPanel
        project={project}
        id={panel}
        floating
        focusAction={
          known.has(panel)
            ? { active: activeFocusedId === panel, onToggle: () => setFocusedId((cur) => (cur === panel ? null : panel)) }
            : undefined
        }
        note={panelNote}
        graphLink={false}
        onShowChildren={onShowChildren}
        onClose={close}
      />
    ) : undefined;
  const expandedTitle = trail ? <ScopeTrail label="Graph scope" top={top} rest={rest} onScope={to} /> : <span>{nameOf(scopeId ?? "")}</span>;
  const canvasProps = {
    choose,
    onEscape: () => {
      if (panel !== "") close();
      else onChange({ ...filters, select: "none" });
    },
    focused: activeFocused,
    focusedId: activeFocusedId ?? "",
    isolated: activeFocused && isolate,
    jumpNodes,
    expanded: activeExpanded,
    resetKey: scopeId ?? "",
    expandedTitle,
    drawer,
    onExpandedChange: setExpanded,
    onFocusNode: (id: string) => setFocusedId(id),
    onExitFocus: () => setFocusedId(null),
    onToggleIsolate: () => setIsolate((v) => !v),
    onOpenDetails: activeFocusedId !== null ? () => onChange({ ...filters, select: activeFocusedId }) : undefined,
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {trail && !activeExpanded && <ScopeTrail label="Graph scope" top={top} rest={rest} onScope={to} />}
      <div className="flex flex-wrap items-center gap-4 text-sm">
        {lanes === null && (
          <label className="flex items-center gap-2">
            <input type="checkbox" role="switch" checked={onlyLinked} onChange={(e) => setOnlyLinked(e.target.checked)} />
            Only linked
          </label>
        )}
        {graph !== null && graph.unlinked > 0 && <span className="text-muted-foreground">{`${graph.unlinked} without dependencies`}</span>}
        {scopeId === milestone && <span className="text-muted-foreground">Dashed nodes are outside this milestone.</span>}
      </div>
      {cycle.length > 0 && <p role="status" className="text-sm text-state-blocked">{`Dependency cycle between ${cycle.map(nameOf).join(", ")}`}</p>}
      {ids.length === 0 ? (
        panel !== "" ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <p className="text-muted-foreground">No beads match these filters</p>
            <DetailsPanel
              project={project}
              id={panel}
              note={panelNote}
              graphLink={false}
              onShowChildren={onShowChildren}
              onClose={close}
            />
          </div>
        ) : (
          <p className="text-muted-foreground">No beads match these filters</p>
        )
      ) : lanes !== null ? (
        <LaneGraphCanvas graph={lanes} beads={beads} selected={selected} tabStop={tabStop} {...canvasProps} />
      ) : graph !== null ? (
        <GraphCanvas graph={graph} selected={selected} tabStop={tabStop} {...canvasProps} />
      ) : null}
    </div>
  );
}
