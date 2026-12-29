import { Minimize2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Camera, Rect, Size } from "./canvasCamera";
import { CanvasControls } from "./CanvasControls";
import { FocusBanner } from "./FocusBanner";
import type { FocusNeighbor } from "./focusTone";
import { NodeJump, type CanvasNodeItem } from "./NodeJump";
import { useCanvasCamera } from "./useCanvasCamera";

export type FocusInfo = {
  beadId: string;
  title: string;
  blockers: readonly FocusNeighbor[];
  dependents: readonly FocusNeighbor[];
  chainRects: readonly Rect[];
};

const DRAWER_INSET = 396;
const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/** Shared interactive pan/zoom viewport shell for Graph and Lanes canvases. */
export function CanvasViewport({
  testId,
  contentSize,
  resetKey,
  nodes,
  jumpNodes,
  selected,
  focused,
  focusedId,
  isolated = false,
  focusInfo,
  expanded,
  expandedTitle,
  drawer,
  leftRail,
  leftRailWidth,
  onExpandedChange,
  onFocusNode,
  onExitFocus,
  onToggleIsolate,
  onOpenDetails,
  onCloseDetails,
  onKeyDown,
  children,
}: {
  testId: string;
  contentSize: Size;
  resetKey: string;
  nodes: readonly CanvasNodeItem[];
  /** Full list of scope nodes for Jump to node (keeps all nodes searchable while isolated). */
  jumpNodes?: readonly CanvasNodeItem[];
  selected: string;
  focused: boolean;
  /** Focused node id when decoupled from Details drawer selection; falls back to `selected` when omitted. */
  focusedId?: string;
  /** When true in Focus mode, the canvas draws only the isolated subgraph and frames its bounds. */
  isolated?: boolean;
  focusInfo: FocusInfo | null;
  expanded: boolean;
  expandedTitle?: ReactNode;
  drawer?: ReactNode;
  leftRail?: (camera: Camera, animated: boolean) => ReactNode;
  leftRailWidth?: (scale: number) => number;
  onExpandedChange: (expanded: boolean) => void;
  onFocusNode: (id: string) => void;
  onExitFocus: () => void;
  onToggleIsolate?: () => void;
  onOpenDetails?: () => void;
  onCloseDetails: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  children: ReactNode;
}) {
  const [jumpOpen, setJumpOpen] = useState(false);
  const drawerOpen = drawer !== undefined && drawer !== null && drawer !== false;
  const rightInset = drawerOpen ? DRAWER_INSET : 0;
  const activeFocusId = focused ? (focusedId ?? selected) : "";
  const searchableNodes = jumpNodes ?? nodes;

  const {
    boxRef,
    camera,
    panning,
    animated,
    wasDragRef,
    zoomIn,
    zoomOut,
    resetZoom,
    fitAll,
    focusOn,
    fitBounds,
    handlers,
  } = useCanvasCamera({
    contentSize,
    expanded,
    resetKey,
    leftRailWidth,
    rightInset,
  });

  // Automatically frame isolated chain or center on target node when Focus activates, switches, or toggles isolation
  const lastFocusKeyRef = useRef<string | null>(null);
  const wasIsolatedRef = useRef(false);
  useEffect(() => {
    if (!focused || activeFocusId === "") {
      const shouldRefitFull = wasIsolatedRef.current;
      wasIsolatedRef.current = false;
      lastFocusKeyRef.current = null;
      if (shouldRefitFull) fitAll();
      return;
    }
    const key = `${activeFocusId}:${isolated ? "iso" : "blur"}`;
    if (lastFocusKeyRef.current === key) return;
    lastFocusKeyRef.current = key;
    wasIsolatedRef.current = isolated;
    if (isolated && focusInfo !== null && focusInfo.chainRects.length > 0) {
      fitBounds(focusInfo.chainRects, { right: rightInset });
      return;
    }
    const item = nodes.find((n) => n.id === activeFocusId);
    if (item !== undefined) focusOn(item.rect, { right: rightInset });
  }, [activeFocusId, fitAll, fitBounds, focusInfo, focusOn, focused, isolated, nodes, rightInset]);

  // Lock page scroll while expanded full-viewport
  useEffect(() => {
    if (!expanded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [expanded]);

  const handleEscape = useCallback(() => {
    if (jumpOpen) return setJumpOpen(false);
    if (focused) return onExitFocus();
    if (drawerOpen || selected !== "") return onCloseDetails();
    if (expanded) return onExpandedChange(false);
    onCloseDetails();
  }, [drawerOpen, expanded, focused, jumpOpen, onCloseDetails, onExitFocus, onExpandedChange, selected]);

  // Keep Escape and E working in Expanded mode even when focus moves outside boxRef (e.g. top bar or document.body)
  useEffect(() => {
    if (!expanded) return;
    const onWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || isEditable(event.target)) return;
      if (event.target instanceof Node && boxRef.current?.contains(event.target)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        handleEscape();
        return;
      }
      if (!event.ctrlKey && !event.metaKey && !event.altKey && (event.key === "e" || event.key === "E")) {
        event.preventDefault();
        onExpandedChange(false);
      }
    };
    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, [boxRef, expanded, handleEscape, onExpandedChange]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isEditable(event.target)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      handleEscape();
      return;
    }
    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === "f" || event.key === "F") {
        const targetId =
          selected ||
          (event.target instanceof HTMLElement ? (event.target.closest<HTMLElement>("[data-node]")?.dataset.node ?? "") : "") ||
          activeFocusId;
        if (targetId !== "") {
          event.preventDefault();
          if (focused && targetId === activeFocusId) onExitFocus();
          else onFocusNode(targetId);
          return;
        }
      }
      if (event.key === "e" || event.key === "E") {
        event.preventDefault();
        onExpandedChange(!expanded);
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        fitAll();
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        zoomIn();
        return;
      }
      if (event.key === "-") {
        event.preventDefault();
        zoomOut();
        return;
      }
    }
    onKeyDown?.(event);
  };

  const handleNodeJumpPick = (id: string) => {
    if (focused && id === activeFocusId) {
      if (isolated && focusInfo !== null && focusInfo.chainRects.length > 0) {
        fitBounds(focusInfo.chainRects, { right: rightInset });
      } else {
        const item = nodes.find((n) => n.id === id);
        if (item !== undefined) focusOn(item.rect, { right: rightInset });
      }
    }
    onFocusNode(id);
  };

  const handleBackgroundClick = (event: MouseEvent<HTMLDivElement>) => {
    if (wasDragRef.current) {
      wasDragRef.current = false;
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("button, a, input, select, textarea, [data-canvas-ui], aside") !== null) return;
    if (jumpOpen) setJumpOpen(false);
    else if (focused) onExitFocus();
  };

  const dotStep = Math.max(12, Math.round(24 * camera.scale));
  const gridStyle: CSSProperties = {
    backgroundImage:
      "radial-gradient(circle, color-mix(in srgb, var(--border) 90%, transparent) 1.25px, transparent 1.25px)",
    backgroundSize: `${dotStep}px ${dotStep}px`,
    backgroundPosition: `${camera.x}px ${camera.y}px`,
  };

  const railWidth = leftRailWidth?.(camera.scale) ?? 0;

  return (
    <div
      data-expanded={expanded ? "true" : "false"}
      className={cn(
        "flex flex-col bg-background",
        expanded ? "fixed inset-0 z-40 rounded-none border-0" : "rounded-lg border",
      )}
    >
      {expanded && (
        <div data-canvas-ui className="flex shrink-0 items-center justify-between gap-3 border-b bg-card px-4 py-2">
          <div className="min-w-0 flex-1">{expandedTitle}</div>
          <Button size="sm" variant="outline" onClick={() => onExpandedChange(false)} className="h-8 gap-1.5 text-xs">
            <Minimize2 aria-hidden className="size-3.5" />
            Collapse
          </Button>
        </div>
      )}
      <div
        ref={boxRef}
        data-testid={testId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        onClick={handleBackgroundClick}
        {...handlers}
        style={gridStyle}
        className={cn(
          "relative isolate min-w-0 overflow-hidden outline-none",
          expanded ? "flex-1" : "h-[65vh] min-h-[380px] sm:h-[72vh] sm:min-h-[460px] sm:max-h-[820px]",
          panning ? "cursor-grabbing select-none" : "cursor-grab",
        )}
      >
        <div
          data-canvas-world
          className={cn(
            "absolute top-0 left-0 origin-top-left select-none will-change-transform",
            animated && "transition-transform duration-200 ease-out motion-reduce:transition-none",
          )}
          style={{
            width: contentSize.width,
            height: contentSize.height,
            transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
          }}
        >
          {children}
        </div>

        {leftRail !== undefined && leftRail(camera, animated)}

        <div
          data-canvas-hud
          style={{ left: railWidth, right: rightInset }}
          className={cn(
            "pointer-events-none absolute inset-y-0 z-20 min-w-0",
            animated && "transition-[left] duration-200 ease-out motion-reduce:transition-none",
          )}
        >
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start gap-2">
            <NodeJump
              nodes={searchableNodes}
              open={jumpOpen}
              onOpenChange={setJumpOpen}
              onPick={handleNodeJumpPick}
            />

            {focused && focusInfo !== null && (
              <div className="pointer-events-none flex min-w-0 flex-1 justify-center">
                <FocusBanner
                  key={focusInfo.beadId}
                  beadId={focusInfo.beadId}
                  title={focusInfo.title}
                  blockers={focusInfo.blockers}
                  dependents={focusInfo.dependents}
                  isolated={isolated}
                  onToggleIsolate={onToggleIsolate}
                  onOpenDetails={onOpenDetails}
                  onJump={onFocusNode}
                  onFitChain={() => fitBounds(focusInfo.chainRects, { right: rightInset })}
                  onExit={() => {
                    onExitFocus();
                    boxRef.current?.focus();
                  }}
                />
              </div>
            )}
          </div>

          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
            <CanvasControls
              scale={camera.scale}
              hasSelection={focused || (selected !== "" && nodes.some((n) => n.id === selected))}
              focused={focused}
              expanded={expanded}
              onOut={zoomOut}
              onIn={zoomIn}
              onResetZoom={resetZoom}
              onFit={fitAll}
              onToggleFocus={() => {
                if (focused) onExitFocus();
                else if (selected !== "") onFocusNode(selected);
              }}
              onToggleExpand={() => onExpandedChange(!expanded)}
            />
          </div>
        </div>

        {drawerOpen && (
          <div
            data-canvas-ui
            className="pointer-events-auto absolute top-3 right-3 bottom-3 z-30 w-[380px] max-w-[calc(100%-1.5rem)] select-text"
          >
            {drawer}
          </div>
        )}
      </div>
    </div>
  );
}
