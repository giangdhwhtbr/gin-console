import { GitMerge, Layers } from "lucide-react";
import { Strand } from "@/components/Strand";
import { cn } from "@/lib/utils";
import type { FocusTone } from "./focusTone";
import { LaneChip } from "./LaneChip";
import { gateState, gateWords } from "./mergeGates";
import { PrepChip } from "./PrepChip";
import { isPrep } from "./prep";
import { NODE, type GraphNode as Node, type Placed } from "./graph";
import { StateMark } from "./StateMark";
import type { Choose } from "./useChoose";

export function GraphNodeButton({
  node,
  at,
  selected,
  dimmed,
  tone,
  tabStop,
  choose,
  showLane = true,
}: {
  node: Node;
  at: Placed;
  selected: boolean;
  dimmed: boolean;
  tone?: FocusTone;
  tabStop: boolean;
  /** REQ-UI-147: a click and Enter follow the click rule; useChoose opens on a double click. */
  choose: Choose;
  showLane?: boolean;
}) {
  const gate = node.bead.waits_for ?? null;
  const words = gate === null ? node.bead.title : `Waits for ${gateWords(gate)} to merge`;
  const resolvedTone: FocusTone = tone ?? (dimmed ? "dim" : "none");
  const isDimmed = resolvedTone === "dim" || resolvedTone === "blur";
  return (
    <button
      type="button"
      data-node={node.bead.id}
      data-id={node.bead.id}
      data-external={node.external}
      data-dimmed={isDimmed}
      data-focus-tone={resolvedTone}
      aria-pressed={selected}
      tabIndex={tabStop ? 0 : -1}
      title={words}
      onClick={() => choose.click(node.bead.id)}
      onKeyDown={(event) => choose.onKey(event, node.bead.id)}
      style={{ left: at.x, top: at.y, width: NODE.w, height: NODE.h }}
      className={cn(
        "absolute flex flex-col justify-center overflow-hidden gap-0.5 rounded border px-2 text-left text-xs transition-[opacity,filter,box-shadow] motion-reduce:transition-none",
        (node.external || gate !== null) && "border-dashed",
        node.external && resolvedTone === "none" && "opacity-60",
        resolvedTone === "dim" && "opacity-40",
        resolvedTone === "blur" && "opacity-15 blur-[2px]",
        resolvedTone === "focused" && "z-10 ring-2 ring-identity shadow-md",
        selected ? "bg-identity-wash shadow-[inset_3px_0_0_var(--identity)]" : "bg-card",
      )}
    >
      <span className="flex items-center justify-between gap-1 font-mono text-muted-foreground">
        <span className="min-w-0 truncate" title={node.bead.id}>
          {node.bead.id}
        </span>
        <span className="shrink-0">{`P${node.bead.priority}`}</span>
      </span>
      <span className="flex min-w-0 items-center gap-1 text-sm font-medium text-card-foreground">
        {gate !== null && <GitMerge aria-hidden className="size-3.5 shrink-0" />}
        <span className="truncate">{words}</span>
      </span>
      <span className="flex min-w-0 items-center gap-2 whitespace-nowrap">
        <span className="flex min-w-0">
          {gate === null ? (
            <StateMark bead={node.bead} className="text-xs" />
          ) : (
            <span className="min-w-0 truncate text-xs font-medium" title={gateState(node.bead.status)}>
              {gateState(node.bead.status)}
            </span>
          )}
        </span>
        {isPrep(node.bead.labels) && <PrepChip />}
        {showLane && node.bead.lane !== null && <LaneChip lane={node.bead.lane} />}
        {node.hasKids && (
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-muted-foreground">
            <Layers aria-hidden className="size-3.5" />
            {/* node 184px: 8 padding each side, icon 14 + gap 4 + gap 8 + count ~30 leave ~72px for the drawing and ~32px for the state label */}
            <Strand counts={node.counts} noun="tracks" maxWidth={72} />
          </span>
        )}
      </span>
    </button>
  );
}
