import { useMemo, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { BeadSummary } from "./api";
import { CanvasViewport, type FocusInfo } from "./CanvasViewport";
import { nodeTone, surfaceTone, surfaceToneClass } from "./focusTone";
import { NODE, STATE_LABEL, stateOf, type GraphNode, type StepKey } from "./graph";
import { GraphNodeButton } from "./GraphNode";
import { LaneBox } from "./LaneBox";
import {
  LANE_CHIP,
  laneGraphChain,
  laneGraphLines,
  laneGraphNeighbors,
  laneGraphStep,
  type LaneGraph,
} from "./laneGraph";
import type { CanvasNodeItem } from "./NodeJump";
import { progressOf } from "./progress";
import type { Choose } from "./useChoose";

const KEYS: readonly StepKey[] = ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"];
const noop = () => {};

/** REQ-UI-117: lane boxes in tiers, the cards in them, the arrows between, and the merge gates as chips on the arrows. */
export function LaneGraphCanvas({
  graph,
  beads,
  selected,
  tabStop,
  choose,
  onEscape,
  focused = false,
  focusedId,
  isolated = false,
  jumpNodes,
  expanded = false,
  resetKey = "",
  expandedTitle,
  drawer,
  onExpandedChange = noop,
  onFocusNode = noop,
  onExitFocus = noop,
  onToggleIsolate,
  onOpenDetails,
}: {
  graph: LaneGraph;
  /** Every loaded bead, for the child counts of the cards. */
  beads: readonly BeadSummary[];
  selected: string;
  tabStop: string;
  choose: Choose;
  onEscape: () => void;
  focused?: boolean;
  focusedId?: string;
  isolated?: boolean;
  jumpNodes?: readonly CanvasNodeItem[];
  expanded?: boolean;
  resetKey?: string;
  expandedTitle?: ReactNode;
  drawer?: ReactNode;
  onExpandedChange?: (next: boolean) => void;
  onFocusNode?: (id: string) => void;
  onExitFocus?: () => void;
  onToggleIsolate?: () => void;
  onOpenDetails?: () => void;
}) {
  const parents = useMemo(
    () => new Set(beads.flatMap((b) => (b.parent === null ? [] : [b.parent]))),
    [beads],
  );
  const resolvedFocusId = focused ? (focusedId ?? selected) : "";
  const activeId = resolvedFocusId !== "" ? resolvedFocusId : selected;
  const chain = useMemo(
    () => (activeId !== "" && graph.cards.some((c) => c.bead.id === activeId) ? laneGraphChain(graph, activeId) : null),
    [graph, activeId],
  );
  const activeFocused = focused && resolvedFocusId !== "" && chain !== null;

  const nodes: CanvasNodeItem[] = useMemo(
    () =>
      graph.cards.map((c) => ({
        id: c.bead.id,
        title: c.bead.title,
        lane: c.lane,
        rect: { x: c.x, y: c.y, width: NODE.w, height: NODE.h },
      })),
    [graph.cards],
  );

  const focusInfo: FocusInfo | null = useMemo(() => {
    if (!activeFocused || chain === null) return null;
    const target = graph.cards.find((c) => c.bead.id === resolvedFocusId);
    if (target === undefined) return null;
    const { blockers, dependents } = laneGraphNeighbors(graph, resolvedFocusId);
    const toNeighbor = (b: BeadSummary) => ({ id: b.id, title: b.title, state: STATE_LABEL[stateOf(b)] });
    const chainRects = graph.cards
      .filter((c) => chain.nodes.has(c.bead.id))
      .map((c) => ({ x: c.x, y: c.y, width: NODE.w, height: NODE.h }));
    return {
      beadId: target.bead.id,
      title: target.bead.title,
      blockers: blockers.map(toNeighbor),
      dependents: dependents.map(toNeighbor),
      chainRects,
    };
  }, [activeFocused, chain, graph, resolvedFocusId]);

  const relatedBoxes = useMemo(
    () =>
      new Set(
        graph.boxes
          .filter((b) => graph.cards.some((c) => c.lane === b.lane && (chain?.nodes.has(c.bead.id) ?? false)))
          .map((b) => b.lane ?? ""),
      ),
    [graph.boxes, graph.cards, chain],
  );

  const hotGateIds = useMemo(
    () =>
      new Set(
        graph.arrows.flatMap((a) =>
          a.gate !== null && (chain?.arrows.has(`${a.from}>${a.to}`) ?? false) ? [a.gate.id] : [],
        ),
      ),
    [graph.arrows, chain],
  );

  const nodeOf = (bead: BeadSummary, layer: number, stack: number): GraphNode => ({
    bead,
    external: false,
    layer,
    order: stack,
    counts: progressOf(bead).counts,
    hasKids: parents.has(bead.id),
    group: "layer",
  });

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = KEYS.find((k) => k === event.key);
    const from = event.target instanceof HTMLElement ? event.target.dataset.node : undefined;
    if (key === undefined || from === undefined) return;
    const next = laneGraphStep(graph, from, key);
    if (next === null) return;
    event.preventDefault();
    Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-node]"))
      .find((el) => el.dataset.node === next)
      ?.focus();
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <CanvasViewport
        testId="graph-canvas"
        contentSize={{ width: graph.width, height: graph.height }}
        resetKey={resetKey}
        nodes={nodes}
        jumpNodes={jumpNodes}
        selected={selected}
        focused={activeFocused}
        focusedId={resolvedFocusId}
        isolated={isolated}
        focusInfo={focusInfo}
        expanded={expanded}
        expandedTitle={expandedTitle}
        drawer={drawer}
        onExpandedChange={onExpandedChange}
        onFocusNode={onFocusNode}
        onExitFocus={onExitFocus}
        onToggleIsolate={onToggleIsolate}
        onOpenDetails={onOpenDetails}
        onCloseDetails={onEscape}
        onKeyDown={onKeyDown}
      >
        {graph.boxes.map((b) => {
          const boxRelated = relatedBoxes.has(b.lane ?? "");
          return <LaneBox key={b.lane ?? ""} box={b} tone={surfaceTone(boxRelated, chain !== null, activeFocused)} />;
        })}
        <svg aria-hidden width={graph.width} height={graph.height} className="absolute inset-0 text-muted-foreground">
          <defs>
            <marker id="lane-graph-arrow" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0 L6 3 L0 6 z" fill="currentColor" />
            </marker>
          </defs>
          {graph.arrows.map((a) => {
            const hot = chain?.arrows.has(`${a.from}>${a.to}`) ?? false;
            const tone = surfaceTone(hot, chain !== null, activeFocused);
            return (
              <path
                key={`${a.from}>${a.to}>${a.gate?.id ?? ""}`}
                data-arrow={`${a.from}>${a.to}`}
                data-focus-tone={tone}
                d={a.d}
                fill="none"
                stroke="currentColor"
                strokeWidth={hot ? 2 : 1}
                strokeDasharray={a.dashed ? "4 3" : undefined}
                markerEnd="url(#lane-graph-arrow)"
                className={cn(
                  "transition-[opacity,filter] motion-reduce:transition-none",
                  hot && "text-foreground",
                  surfaceToneClass(tone),
                )}
              />
            );
          })}
        </svg>
        {graph.cards.map((c) => (
          <GraphNodeButton
            key={c.bead.id}
            node={nodeOf(c.bead, c.layer, c.stack)}
            at={c}
            selected={c.bead.id === selected}
            dimmed={chain !== null && !chain.nodes.has(c.bead.id)}
            tone={nodeTone(c.bead.id, activeId, activeFocused, chain?.nodes ?? null)}
            tabStop={c.bead.id === tabStop}
            showLane={false}
            choose={choose}
          />
        ))}
        {graph.chips.map((chip) => {
          const chipRelated = chip.box === null ? hotGateIds.has(chip.gate.id) : relatedBoxes.has(chip.box);
          const tone = surfaceTone(chipRelated, chain !== null, activeFocused);
          return (
            <span
              key={`${chip.gate.id}>${chip.box ?? ""}>${chip.x}`}
              data-chip={chip.gate.id}
              data-kind={chip.kind}
              data-focus-tone={tone}
              title={chip.words}
              className={cn(
                "absolute flex items-center bg-card px-1 text-xs text-muted-foreground transition-[opacity,filter] motion-reduce:transition-none",
                surfaceToneClass(tone),
              )}
              style={{ left: chip.x, top: chip.y, width: chip.w, height: LANE_CHIP.h }}
            >
              <span className="min-w-0 truncate">{chip.words}</span>
            </span>
          );
        })}
      </CanvasViewport>
      <ul aria-label="Lanes" className="sr-only">
        {laneGraphLines(graph).map((line) => (
          <li key={line.key}>{line.text}</li>
        ))}
      </ul>
    </div>
  );
}
