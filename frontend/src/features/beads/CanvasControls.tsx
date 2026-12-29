import { Crosshair, Maximize2, Minimize2, Minus, Plus, Scan } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Floating bottom-center Miro/n8n-style toolbar for Graph and Lanes canvases. */
export function CanvasControls({
  scale,
  hasSelection,
  focused,
  expanded,
  onOut,
  onIn,
  onResetZoom,
  onFit,
  onToggleFocus,
  onToggleExpand,
}: {
  scale: number;
  hasSelection: boolean;
  focused: boolean;
  expanded: boolean;
  onOut: () => void;
  onIn: () => void;
  onResetZoom: () => void;
  onFit: () => void;
  onToggleFocus: () => void;
  onToggleExpand: () => void;
}) {
  return (
    <div
      data-canvas-ui
      className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-lg border bg-card/95 p-1 shadow-md backdrop-blur-sm"
    >
      <div role="group" aria-label="Zoom" className="flex items-center gap-1">
        <Button size="sm" variant="ghost" aria-label="Zoom out" onClick={onOut} className="size-8 p-0">
          <Minus aria-hidden className="size-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label="Reset zoom to 100%"
          title="Reset zoom to 100%"
          onClick={onResetZoom}
          className="h-8 min-w-12 px-1.5 text-xs tabular-nums"
        >
          {`${Math.round(scale * 100)}%`}
        </Button>
        <Button size="sm" variant="ghost" aria-label="Zoom in" onClick={onIn} className="size-8 p-0">
          <Plus aria-hidden className="size-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={onFit} className="h-8 gap-1.5 px-2 text-xs">
          <Scan aria-hidden className="size-3.5" />
          Fit to view
        </Button>
      </div>
      <span aria-hidden className="mx-0.5 h-4 w-px bg-border" />
      <Button
        size="sm"
        variant={focused ? "secondary" : "ghost"}
        disabled={!hasSelection}
        aria-pressed={focused}
        onClick={onToggleFocus}
        title={hasSelection ? "Focus on selected node (F)" : "Select a node to focus"}
        className={cn("h-8 gap-1.5 px-2 text-xs", focused && "text-identity")}
      >
        <Crosshair aria-hidden className="size-3.5" />
        Focus
      </Button>
      <Button
        size="sm"
        variant="ghost"
        aria-label={expanded ? "Collapse canvas" : "Expand canvas"}
        title={expanded ? "Collapse canvas (E)" : "Expand canvas (E)"}
        onClick={onToggleExpand}
        className="h-8 gap-1.5 px-2 text-xs"
      >
        {expanded ? <Minimize2 aria-hidden className="size-3.5" /> : <Maximize2 aria-hidden className="size-3.5" />}
        {expanded ? "Collapse" : "Expand"}
      </Button>
    </div>
  );
}
