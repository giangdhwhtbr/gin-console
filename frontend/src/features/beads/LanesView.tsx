import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/app/Link";
import type { BeadSummary } from "./api";
import { DetailsPanel } from "./DetailsPanel";
import { filtersToSearch, type BeadFilters } from "./filters";
import { ancestorsOf, hasChildren } from "./graph";
import { hasLanes, LANE, laneBoardChain, lanesOf } from "./lanes";
import { LanesCanvas } from "./LanesCanvas";
import type { MilestoneInEffect } from "./milestoneChoice";
import type { CanvasNodeItem } from "./NodeJump";
import { scopeOf } from "./scope";
import { ScopeTrail } from "./ScopeTrail";
import { useChoose } from "./useChoose";

type Props = {
  project: string;
  /** Every loaded bead, closed ones, milestone beads and merge gates included. */
  beads: readonly BeadSummary[];
  /** The beads that pass search and filters, closed ones included. */
  matched: readonly BeadSummary[];
  milestone: MilestoneInEffect;
  filters: BeadFilters;
  /** Show the trail of containers above the view; an epic page's tab hides it (REQ-UI-119). */
  trail?: boolean;
  onChange: (next: BeadFilters) => void;
};

/** The lanes of one epic: a row per lane, cards on shared columns (REQ-UI-111). */
export function LanesView(props: Props) {
  const { beads, filters, milestone } = props;
  const scopeId = scopeOf(beads, filters, milestone);
  if (scopeId === null || !hasLanes(beads, scopeId)) {
    return (
      <p className="text-muted-foreground">
        <span>Lanes show for an epic whose tracks have lanes</span>{" "}
        <Link to={`/beads${filtersToSearch({ ...filters, view: "graph" })}`} className="prose-link">
          Show the Graph view
        </Link>
      </p>
    );
  }
  return <LanesBody key={scopeId} {...props} scopeId={scopeId} />;
}

function LanesBody({ project, beads, matched, milestone, filters, trail = true, onChange, scopeId }: Props & { scopeId: string }) {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [isolate, setIsolate] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const fullBoard = useMemo(
    () => lanesOf(beads, scopeId, new Set(matched.map((b) => b.id)), new Date()),
    [beads, scopeId, matched],
  );
  const cards = fullBoard.rows.flatMap((r) => r.cards.map((c) => c.bead.id));
  const asked = filters.select;
  // REQ-UI-148: the panel keeps a selection the view does not draw, with a note
  const panel = asked !== "" && asked !== "none" ? asked : "";
  const selected = panel !== "" && (cards.includes(panel) || panel === scopeId) ? panel : "";
  const activeFocusedId = focusedId !== null && cards.includes(focusedId) ? focusedId : null;
  if (focusedId !== null && activeFocusedId === null) setFocusedId(null);
  const activeFocused = activeFocusedId !== null;
  const activeExpanded = expanded && cards.length > 0;
  if (expanded && !activeExpanded) setExpanded(false);

  // When Focus mode isolates, compactly re-lay out only the focused card and its related dependency chain across lanes.
  const board = useMemo(() => {
    if (activeFocusedId === null || !isolate) return fullBoard;
    const chain = laneBoardChain(fullBoard, activeFocusedId);
    return lanesOf(beads, scopeId, chain.nodes, new Date());
  }, [fullBoard, activeFocusedId, isolate, beads, scopeId]);

  const jumpNodes: CanvasNodeItem[] = useMemo(
    () =>
      fullBoard.rows.flatMap((r) =>
        r.cards.map((c) => ({
          id: c.bead.id,
          title: c.bead.title,
          lane: c.bead.lane,
          rect: { x: c.x, y: c.y, width: LANE.cardW, height: LANE.cardH },
        })),
      ),
    [fullBoard.rows],
  );

  const tabStop = cards.includes(selected) ? selected : (cards[0] ?? "");
  // REQ-UI-147: a double click opens the bead page and never changes the scope
  const choose = useChoose({ project, selected, select: (id) => onChange({ ...filters, select: id }) });
  // closing returns focus to the card that was selected, or to the tab stop when it is gone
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
  const titleById = new Map(beads.map((b) => [b.id, b.title]));
  const nameOf = (id: string) => titleById.get(id) ?? id;
  const plain = beads.filter((b) => b.issue_type !== "milestone");
  const restIds = scopeId === milestone ? [] : [...ancestorsOf(plain, scopeId), scopeId];
  const rest = restIds.map((id) => ({ id, label: nameOf(id) }));
  const top = milestone !== "all" && milestone !== "none" ? nameOf(milestone) : project;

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
          cards.includes(panel)
            ? { active: activeFocusedId === panel, onToggle: () => setFocusedId((cur) => (cur === panel ? null : panel)) }
            : undefined
        }
        note={panelNote}
        graphLink={false}
        onShowChildren={onShowChildren}
        onClose={close}
      />
    ) : undefined;
  const expandedTitle = trail ? <ScopeTrail label="Lanes scope" top={top} rest={rest} onScope={to} /> : <span>{nameOf(scopeId)}</span>;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {trail && !activeExpanded && <ScopeTrail label="Lanes scope" top={top} rest={rest} onScope={to} />}
      {board.cycle.length > 0 && (
        <p role="status" className="text-sm text-state-blocked">{`Dependency cycle between ${board.cycle.map(nameOf).join(", ")}`}</p>
      )}
      {cards.length === 0 ? (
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
      ) : (
        <LanesCanvas
          board={board}
          beads={beads}
          selected={selected}
          tabStop={tabStop}
          choose={choose}
          onSelect={(id) => onChange({ ...filters, select: id })}
          onEscape={() => {
            if (panel !== "") close();
            else onChange({ ...filters, select: "none" });
          }}
          focused={activeFocused}
          focusedId={activeFocusedId ?? ""}
          isolated={activeFocused && isolate}
          jumpNodes={jumpNodes}
          expanded={activeExpanded}
          resetKey={scopeId}
          expandedTitle={expandedTitle}
          drawer={drawer}
          onExpandedChange={setExpanded}
          onFocusNode={(id) => setFocusedId(id)}
          onExitFocus={() => setFocusedId(null)}
          onToggleIsolate={() => setIsolate((v) => !v)}
          onOpenDetails={activeFocusedId !== null ? () => onChange({ ...filters, select: activeFocusedId }) : undefined}
        />
      )}
    </div>
  );
}
