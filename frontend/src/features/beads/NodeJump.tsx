import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Rect } from "./canvasCamera";

export type CanvasNodeItem = {
  id: string;
  title: string;
  lane: string | null;
  rect: Rect;
};

/** Top-left quick node finder that selects, focuses, and pans directly to a matching node. */
export function NodeJump({
  nodes,
  open,
  onOpenChange,
  onPick,
  leftOffset = 0,
}: {
  nodes: readonly CanvasNodeItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (id: string) => void;
  leftOffset?: number;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list =
      q === ""
        ? nodes
        : nodes.filter(
            (n) =>
              n.id.toLowerCase().includes(q) ||
              n.title.toLowerCase().includes(q) ||
              (n.lane?.toLowerCase().includes(q) ?? false),
          );
    return list.slice(0, 20);
  }, [nodes, query]);

  const clampedIndex = matches.length === 0 ? 0 : Math.min(activeIndex, matches.length - 1);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const pick = (id: string) => {
    onPick(id);
    setQuery("");
    setActiveIndex(0);
    onOpenChange(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onOpenChange(false);
      return;
    }
    if (event.key === "ArrowDown" && matches.length > 0) {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % matches.length);
      return;
    }
    if (event.key === "ArrowUp" && matches.length > 0) {
      event.preventDefault();
      setActiveIndex((i) => (i - 1 + matches.length) % matches.length);
      return;
    }
    if (event.key === "Enter" && matches[clampedIndex] !== undefined) {
      event.preventDefault();
      pick(matches[clampedIndex].id);
    }
  };

  return (
    <div
      data-canvas-ui
      style={leftOffset > 0 ? { marginLeft: leftOffset } : undefined}
      className="pointer-events-auto relative shrink-0 select-text"
    >
      {!open ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onOpenChange(true)}
          className="h-8 gap-1.5 bg-card/95 px-2.5 text-xs text-muted-foreground shadow-sm backdrop-blur-sm hover:text-foreground"
        >
          <Search aria-hidden className="size-3.5" />
          Jump to node
        </Button>
      ) : (
        <div className="w-72 max-w-[calc(100vw-2rem)] rounded-lg border bg-card/95 p-2 shadow-lg backdrop-blur-sm">
          <div className="flex items-center gap-1.5 rounded-md border bg-background px-2">
            <Search aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-label="Jump to node"
              aria-expanded={open}
              aria-controls="canvas-node-jump-list"
              placeholder="Filter by ID, title, or lane..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onKeyDown}
              className="h-8 min-w-0 flex-1 border-0 bg-transparent text-xs outline-none"
            />
            <button
              type="button"
              aria-label="Close node jump"
              onClick={() => onOpenChange(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </div>
          <ul id="canvas-node-jump-list" role="listbox" className="mt-1.5 max-h-60 overflow-y-auto">
            {matches.length === 0 ? (
              <li className="px-2 py-2 text-xs text-muted-foreground">No matching nodes</li>
            ) : (
              matches.map((n, index) => (
                <li key={n.id} role="option" aria-selected={index === clampedIndex}>
                  <button
                    type="button"
                    onClick={() => pick(n.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs",
                      index === clampedIndex ? "bg-muted text-foreground" : "hover:bg-muted/60",
                    )}
                  >
                    <span className="shrink-0 font-mono text-muted-foreground">{n.id}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{n.title}</span>
                    {n.lane !== null && <span className="shrink-0 text-muted-foreground">{n.lane}</span>}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
