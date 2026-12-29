import { useMemo, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { BeadSummary } from "./api";
import { CanvasViewport, type FocusInfo } from "./CanvasViewport";
import { nodeTone, surfaceTone, surfaceToneClass } from "./focusTone";
import { GraphNodeButton } from "./GraphNode";
import {
  chainOf,
  edgeKey,
  edgePath,
  graphNeighbors,
  linkLabels,
  NODE,
  place,
  STATE_LABEL,
  stateOf,
  step,
  type Graph,
  type StepKey,
} from "./graph";
import type { CanvasNodeItem } from "./NodeJump";
import type { Choose } from "./useChoose";

export { fitWidth, ZOOM } from "./useZoom";

const KEYS: readonly StepKey[] = ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"];
const noop = () => {};

export function GraphCanvas({
  graph,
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
  graph: Graph;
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
  const { at, width, height } = useMemo(() => place(graph), [graph]);

  const labels = useMemo(() => linkLabels(graph, at), [graph, at]);
  const group = useMemo(() => graph.nodes.filter((n) => n.group === "unlinked"), [graph.nodes]);
  const groupTop = group.length === 0 ? null : (at.get(group[0].bead.id)?.y ?? 0) - NODE.head;
  const resolvedFocusId = focused ? (focusedId ?? selected) : "";
  const activeId = resolvedFocusId !== "" ? resolvedFocusId : selected;
  const chain = useMemo(() => (at.has(activeId) ? chainOf(graph, activeId) : null), [at, graph, activeId]);
  const activeFocused = focused && resolvedFocusId !== "" && chain !== null;

  const nodes: CanvasNodeItem[] = useMemo(
    () =>
      graph.nodes.flatMap((n) => {
        const pos = at.get(n.bead.id);
        return pos === undefined
          ? []
          : [
              {
                id: n.bead.id,
                title: n.bead.title,
                lane: n.bead.lane,
                rect: { x: pos.x, y: pos.y, width: NODE.w, height: NODE.h },
              },
            ];
      }),
    [graph.nodes, at],
  );

  const focusInfo: FocusInfo | null = useMemo(() => {
    if (!activeFocused || chain === null) return null;
    const target = graph.nodes.find((n) => n.bead.id === resolvedFocusId);
    if (target === undefined) return null;
    const { blockers, dependents } = graphNeighbors(graph, resolvedFocusId);
    const toNeighbor = (b: BeadSummary) => ({ id: b.id, title: b.title, state: STATE_LABEL[stateOf(b)] });
    const chainRects = [...chain.nodes].flatMap((id) => {
      const pos = at.get(id);
      return pos === undefined ? [] : [{ x: pos.x, y: pos.y, width: NODE.w, height: NODE.h }];
    });
    return {
      beadId: target.bead.id,
      title: target.bead.title,
      blockers: blockers.map(toNeighbor),
      dependents: dependents.map(toNeighbor),
      chainRects,
    };
  }, [activeFocused, chain, graph, resolvedFocusId, at]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = KEYS.find((k) => k === event.key);
    const from = event.target instanceof HTMLElement ? event.target.dataset.node : undefined;
    if (key === undefined || from === undefined) return;
    const next = step(graph, from, key);
    if (next === null) return;
    event.preventDefault();
    Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-node]"))
      .find((el) => el.dataset.node === next)
      ?.focus();
  };

  const groupRelated = group.some((n) => chain?.nodes.has(n.bead.id) ?? false);
  const groupTone = surfaceTone(groupRelated, chain !== null, activeFocused);

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <CanvasViewport
        testId="graph-canvas"
        contentSize={{ width, height }}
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
        <svg aria-hidden width={width} height={height} className="absolute inset-0 text-muted-foreground">
          <defs>
            <marker id="graph-arrow" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0 L6 3 L0 6 z" fill="currentColor" />
            </marker>
          </defs>
          {graph.edges.map((edge) => {
            const from = at.get(edge.from);
            const to = at.get(edge.to);
            if (from === undefined || to === undefined) return null;
            const label = labels.get(edgeKey(edge));
            const hot = chain?.edges.has(edgeKey(edge)) ?? false;
            const tone = surfaceTone(hot, chain !== null, activeFocused);
            return (
              <g
                key={edgeKey(edge)}
                data-focus-tone={tone}
                className={cn(
                  "transition-[opacity,filter] motion-reduce:transition-none",
                  hot && "text-foreground",
                  surfaceToneClass(tone),
                )}
              >
                <path
                  d={edgePath(from, to)}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={hot ? 2 : 1}
                  markerEnd="url(#graph-arrow)"
                />
                {label !== undefined && (
                  <text x={label.x} y={label.y} textAnchor="middle" className="fill-current text-xs">
                    {`${edge.links.length} links`}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {groupTop !== null && (
          <p
            className={cn(
              "absolute m-0 text-xs text-muted-foreground transition-[opacity,filter] motion-reduce:transition-none",
              surfaceToneClass(groupTone),
            )}
            style={{ left: NODE.pad, top: groupTop, height: NODE.head }}
          >{`${group.length} without dependencies`}</p>
        )}
        {graph.nodes.map((node) => {
          const position = at.get(node.bead.id);
          return position === undefined ? null : (
            <GraphNodeButton
              key={node.bead.id}
              node={node}
              at={position}
              selected={node.bead.id === selected}
              dimmed={chain !== null && !chain.nodes.has(node.bead.id)}
              tone={nodeTone(node.bead.id, activeId, activeFocused, chain?.nodes ?? null)}
              tabStop={node.bead.id === tabStop}
              choose={choose}
            />
          );
        })}
      </CanvasViewport>
      {graph.edges.length > 0 && (
        <ul aria-label="Dependencies" className="sr-only">
          {graph.edges.map((edge) => (
            <li key={edgeKey(edge)}>
              <span>{`${edge.to} is blocked by ${edge.from}`}</span>
              {edge.links.some((l) => edgeKey(l) !== edgeKey(edge)) && (
                <ul>
                  {edge.links.map((l) => (
                    <li key={edgeKey(l)}>{`${l.to} is blocked by ${l.from}`}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
