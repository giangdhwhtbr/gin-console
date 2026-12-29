import { ArrowDownRight, ArrowUpLeft, Crosshair, Filter, PanelRight, Scan, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FocusNeighbor } from "./focusTone";

/** Top-center floating status pill active during Focus mode with upstream/downstream quick-hop popovers. */
export function FocusBanner({
  beadId,
  title,
  blockers,
  dependents,
  isolated = false,
  onToggleIsolate,
  onOpenDetails,
  onJump,
  onFitChain,
  onExit,
}: {
  beadId: string;
  title: string;
  blockers: readonly FocusNeighbor[];
  dependents: readonly FocusNeighbor[];
  isolated?: boolean;
  onToggleIsolate?: () => void;
  onOpenDetails?: () => void;
  onJump: (id: string) => void;
  onFitChain: () => void;
  onExit: () => void;
}) {
  const [menu, setMenu] = useState<"up" | "down" | null>(null);
  const items = menu === "up" ? blockers : menu === "down" ? dependents : [];

  return (
    <div
      data-canvas-ui
      role="status"
      aria-label="Focus mode"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menu !== null) {
          event.stopPropagation();
          setMenu(null);
        }
      }}
      className="pointer-events-auto flex max-w-[min(100%,48rem)] flex-col items-center gap-1.5 select-text"
    >
      <div className="flex max-w-full flex-wrap items-center gap-1.5 rounded-lg border bg-card/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur-sm">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Crosshair aria-hidden className="size-3.5 shrink-0 text-identity" />
          <span className="shrink-0 font-mono text-muted-foreground">{beadId}</span>
          <span className="max-w-44 truncate font-medium text-foreground" title={title}>
            {title}
          </span>
        </span>
        <span aria-hidden className="h-3.5 w-px bg-border" />
        <Button
          size="sm"
          variant={menu === "up" ? "secondary" : "ghost"}
          disabled={blockers.length === 0}
          onClick={() => setMenu((m) => (m === "up" ? null : "up"))}
          className="h-6 gap-1 px-1.5 text-xs tabular-nums"
        >
          <ArrowUpLeft aria-hidden className="size-3" />
          {`${blockers.length} upstream`}
        </Button>
        <Button
          size="sm"
          variant={menu === "down" ? "secondary" : "ghost"}
          disabled={dependents.length === 0}
          onClick={() => setMenu((m) => (m === "down" ? null : "down"))}
          className="h-6 gap-1 px-1.5 text-xs tabular-nums"
        >
          <ArrowDownRight aria-hidden className="size-3" />
          {`${dependents.length} downstream`}
        </Button>
        <span aria-hidden className="h-3.5 w-px bg-border" />
        {onToggleIsolate !== undefined && (
          <Button
            size="sm"
            variant={isolated ? "secondary" : "ghost"}
            aria-pressed={isolated}
            onClick={onToggleIsolate}
            title={isolated ? "Showing only related nodes — click to show full graph blurred" : "Showing full graph blurred — click to isolate only related nodes"}
            className={cn("h-6 gap-1 px-1.5 text-xs", isolated && "text-identity")}
          >
            <Filter aria-hidden className="size-3" />
            {isolated ? "Only related" : "Blur others"}
          </Button>
        )}
        {onOpenDetails !== undefined && (
          <Button size="sm" variant="ghost" onClick={onOpenDetails} className="h-6 gap-1 px-1.5 text-xs">
            <PanelRight aria-hidden className="size-3" />
            Details
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onFitChain} className="h-6 gap-1 px-1.5 text-xs">
          <Scan aria-hidden className="size-3" />
          Fit chain
        </Button>
        <Button size="sm" variant="ghost" aria-label="Exit focus" onClick={onExit} className="h-6 gap-1 px-1.5 text-xs">
          <X aria-hidden className="size-3" />
          Exit
        </Button>
      </div>
      {menu !== null && items.length > 0 && (
        <ul className="max-h-56 w-72 overflow-y-auto rounded-lg border bg-card/95 p-1 shadow-lg backdrop-blur-sm">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  setMenu(null);
                  onJump(item.id);
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-muted"
              >
                <span className="shrink-0 font-mono text-muted-foreground">{item.id}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
                <span className="shrink-0 text-muted-foreground">{item.state}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
