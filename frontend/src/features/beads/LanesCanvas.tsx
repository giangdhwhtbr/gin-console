import { Check, Clock } from "lucide-react";
import { useMemo, type KeyboardEvent, type ReactNode } from "react";
import { FactList, type Fact } from "@/components/FactList";
import { Strand } from "@/components/Strand";
import { cn } from "@/lib/utils";
import type { BeadSummary } from "./api";
import type { Camera } from "./canvasCamera";
import { CanvasViewport, type FocusInfo } from "./CanvasViewport";
import { nodeTone, surfaceTone, surfaceToneClass } from "./focusTone";
import { STATE_LABEL, stateOf, type GraphNode } from "./graph";
import { GraphNodeButton } from "./GraphNode";
import {
  GRAPH_STATE_OF,
  LANE,
  laneArrowKey,
  laneBoardChain,
  laneLines,
  laneMarkerKey,
  laneStep,
  MARKER,
  type LaneBoard,
  type LaneKey,
  type LaneRow,
} from "./lanes";
import type { CanvasNodeItem } from "./NodeJump";
import { progressOf } from "./progress";
import { StateWord } from "./StateMark";
import type { Choose } from "./useChoose";
import { useLaneHeaderWidth } from "./useLaneHeaderWidth";

const KEYS: readonly LaneKey[] = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
const noop = () => {};

/** The header is 168px on a phone, 144px inside; the label "Tracks" takes ~44px, so the drawing keeps 56px for its count (~30px) to stay in line. */
function factsOf(row: LaneRow): Fact[] {
  const tracks = { label: "Tracks", value: <Strand counts={row.tracks.counts} noun="tracks" maxWidth={56} /> };
  if (row.state === null) return [tracks];
  const facts: Fact[] = [
    { label: "State", value: <StateWord state={GRAPH_STATE_OF[row.state.kind]} words={row.state.words} />, title: row.state.words },
  ];
  if (row.state.kind !== "closed") {
    facts.push({ label: "Held by", value: row.holders.length > 0 ? row.holders.join(", ") : "Unclaimed" });
    if (row.lease !== null) facts.push({ label: "Lease", value: row.lease.text });
  }
  return [...facts, tracks];
}

/** REQ-UI-111..114: left-pinned lane headers, cards on shared columns, orthogonal arrows in the gaps, and the merge markers above them. */
export function LanesCanvas({
  board,
  beads,
  selected,
  tabStop,
  choose,
  onSelect,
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
  board: LaneBoard;
  /** Every loaded bead, for the child counts of the cards. */
  beads: readonly BeadSummary[];
  selected: string;
  tabStop: string;
  choose: Choose;
  /** The arrow keys move the focus and the selection together (REQ-UI-114). */
  onSelect: (id: string) => void;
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
  const headerW = useLaneHeaderWidth();
  const parents = useMemo(
    () => new Set(beads.flatMap((b) => (b.parent === null ? [] : [b.parent]))),
    [beads],
  );
  const allCards = useMemo(() => board.rows.flatMap((r) => r.cards), [board.rows]);
  const resolvedFocusId = focused ? (focusedId ?? selected) : "";
  const activeId = resolvedFocusId !== "" ? resolvedFocusId : selected;
  const chain = useMemo(
    () => (activeId !== "" && allCards.some((c) => c.bead.id === activeId) ? laneBoardChain(board, activeId) : null),
    [board, allCards, activeId],
  );
  const activeFocused = focused && resolvedFocusId !== "" && chain !== null;

  const nodes: CanvasNodeItem[] = useMemo(
    () =>
      allCards.map((c) => ({
        id: c.bead.id,
        title: c.bead.title,
        lane: c.bead.lane,
        rect: { x: c.x, y: c.y, width: LANE.cardW, height: LANE.cardH },
      })),
    [allCards],
  );

  const focusInfo: FocusInfo | null = useMemo(() => {
    if (!activeFocused || chain === null) return null;
    const target = allCards.find((c) => c.bead.id === resolvedFocusId);
    if (target === undefined) return null;
    const toNeighbor = (b: BeadSummary) => ({ id: b.id, title: b.title, state: STATE_LABEL[stateOf(b)] });
    const chainRects = allCards
      .filter((c) => chain.nodes.has(c.bead.id))
      .map((c) => ({ x: c.x, y: c.y, width: LANE.cardW, height: LANE.cardH }));
    return {
      beadId: target.bead.id,
      title: target.bead.title,
      blockers: chain.blockers.map(toNeighbor),
      dependents: chain.dependents.map(toNeighbor),
      chainRects,
    };
  }, [activeFocused, allCards, chain, resolvedFocusId]);

  const nodeOf = (bead: BeadSummary, row: number, column: number): GraphNode => ({
    bead,
    external: false,
    layer: row,
    order: column,
    counts: progressOf(bead).counts,
    hasKids: parents.has(bead.id),
    group: "layer",
  });

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = KEYS.find((k) => k === event.key);
    const from = event.target instanceof HTMLElement ? event.target.dataset.node : undefined;
    if (key === undefined || from === undefined) return;
    const next = laneStep(board, from, key);
    if (next === null) return;
    event.preventDefault();
    onSelect(next);
    Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-node]"))
      .find((el) => el.dataset.node === next)
      ?.focus();
  };

  const leftRail = (camera: Camera, animated: boolean) => (
    <div
      data-canvas-ui
      className={cn(
        "pointer-events-auto absolute top-0 bottom-0 left-0 z-10 overflow-hidden border-r bg-card select-text",
        animated && "transition-[width] duration-200 ease-out motion-reduce:transition-none",
      )}
      style={{ width: headerW * camera.scale }}
    >
      <div
        className={cn(
          "relative origin-top-left bg-card",
          animated && "transition-transform duration-200 ease-out motion-reduce:transition-none",
        )}
        style={{
          width: headerW,
          height: board.height,
          transform: `translate3d(0, ${camera.y}px, 0) scale(${camera.scale})`,
        }}
      >
        {board.rows.map((row) => {
          const related = row.cards.some((c) => chain?.nodes.has(c.bead.id) ?? false);
          const rowTone = surfaceTone(related, chain !== null, activeFocused);
          return (
            <section
              key={row.lane ?? ""}
              aria-label={`Lane ${row.lane ?? "No lane"}`}
              data-focus-tone={rowTone}
              className={cn(
                "absolute flex flex-col gap-1 overflow-hidden px-3 py-2 transition-[opacity,filter] motion-reduce:transition-none",
                surfaceToneClass(rowTone),
              )}
              style={{ top: row.top, height: LANE.rowH, width: headerW }}
            >
              <h3 className="shrink-0 truncate text-sm font-semibold" title={row.lane ?? "No lane"}>
                {row.lane ?? "No lane"}
              </h3>
              <FactList facts={factsOf(row)} layout="inline" />
            </section>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <CanvasViewport
        testId="lanes-canvas"
        contentSize={{ width: board.width, height: board.height }}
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
        leftRail={leftRail}
        leftRailWidth={(s) => headerW * s}
        onExpandedChange={onExpandedChange}
        onFocusNode={onFocusNode}
        onExitFocus={onExitFocus}
        onToggleIsolate={onToggleIsolate}
        onOpenDetails={onOpenDetails}
        onCloseDetails={onEscape}
        onKeyDown={onKeyDown}
      >
        {board.rows.map((row) => {
          const related = row.cards.some((c) => chain?.nodes.has(c.bead.id) ?? false);
          const rowTone = surfaceTone(related, chain !== null, activeFocused);
          return (
            <div
              key={row.lane ?? ""}
              aria-hidden
              data-focus-tone={rowTone}
              className={cn(
                "absolute inset-x-0 bg-muted/40 transition-[opacity,filter] motion-reduce:transition-none",
                surfaceToneClass(rowTone),
              )}
              style={{ top: row.top, height: LANE.rowH }}
            />
          );
        })}
        <svg aria-hidden width={board.width} height={board.height} className="absolute inset-0 text-muted-foreground">
          <defs>
            <marker id="lanes-arrow" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0 L6 3 L0 6 z" fill="currentColor" />
            </marker>
          </defs>
          {board.arrows.map((arrow) => {
            const key = laneArrowKey(arrow);
            const hot = chain?.arrows.has(key) ?? false;
            const tone = surfaceTone(hot, chain !== null, activeFocused);
            return (
              <polyline
                key={key}
                data-arrow={key}
                data-focus-tone={tone}
                points={arrow.points.map((p) => `${p.x},${p.y}`).join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth={hot ? 2 : 1}
                markerEnd="url(#lanes-arrow)"
                className={cn(
                  "transition-[opacity,filter] motion-reduce:transition-none",
                  hot && "text-foreground",
                  surfaceToneClass(tone),
                )}
              />
            );
          })}
        </svg>
        {board.markers.map((m) => {
          const Icon = m.gate.status === "closed" ? Check : Clock;
          const key = laneMarkerKey(m);
          const hot = chain?.markers.has(key) ?? false;
          const tone = surfaceTone(hot, chain !== null, activeFocused);
          return (
            <span
              key={key}
              data-marker={m.gate.id}
              data-focus-tone={tone}
              title={m.words}
              className={cn(
                "absolute flex items-center gap-1 rounded border bg-card px-1.5 text-xs text-foreground transition-[opacity,filter] motion-reduce:transition-none",
                surfaceToneClass(tone),
              )}
              style={{ left: m.x, top: m.y, width: m.w, height: MARKER.h }}
            >
              <Icon aria-hidden className={cn("size-3 shrink-0", m.gate.status === "closed" ? "text-state-done" : "text-state-blocked")} />
              <span className="truncate">{m.words}</span>
            </span>
          );
        })}
        {allCards.map((c) => (
          <GraphNodeButton
            key={c.bead.id}
            node={nodeOf(c.bead, c.row, c.column)}
            at={c}
            selected={c.bead.id === selected}
            dimmed={chain !== null && !chain.nodes.has(c.bead.id)}
            tone={nodeTone(c.bead.id, activeId, activeFocused, chain?.nodes ?? null)}
            tabStop={c.bead.id === tabStop}
            showLane={false}
            choose={choose}
          />
        ))}
      </CanvasViewport>
      <ul aria-label="Lanes" className="sr-only">
        {laneLines(board).map((line) => (
          <li key={line.key}>{line.text}</li>
        ))}
      </ul>
    </div>
  );
}
