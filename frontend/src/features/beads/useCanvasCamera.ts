import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  boundsOf,
  CAMERA_ZOOM,
  centerOnRect,
  clampScale,
  fitRect,
  zoomAt,
  type Camera,
  type Insets,
  type Rect,
  type Size,
} from "./canvasCamera";

const DRAG_THRESHOLD = 4;

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const reducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function fitContentCamera(
  vp: Size,
  content: Size,
  leftRailWidth: ((scale: number) => number) | undefined,
  rightInset: number,
): Camera {
  const rect: Rect = { x: 0, y: 0, width: content.width, height: content.height };
  const baseInsets: Insets = { right: rightInset };
  const first = fitRect(rect, vp, 24, baseInsets);
  const railW = leftRailWidth?.(first.scale) ?? 0;
  return railW > 0 ? fitRect(rect, vp, 24, { ...baseInsets, left: railW }) : first;
}

/** Camera pan/zoom state, wheel/pointer/Space-pan interactions, and animated focus helpers for a graph canvas. */
export function useCanvasCamera({
  contentSize,
  expanded,
  resetKey,
  leftRailWidth,
  rightInset = 0,
}: {
  contentSize: Size;
  expanded: boolean;
  resetKey: string;
  leftRailWidth?: (scale: number) => number;
  rightInset?: number;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const [panning, setPanning] = useState(false);
  const [spacePan, setSpacePan] = useState(false);
  const [animated, setAnimated] = useState(false);
  const animTimer = useRef<number | null>(null);
  const wasDragRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    camX: number;
    camY: number;
    moved: boolean;
  } | null>(null);
  const contentRef = useRef(contentSize);
  const railRef = useRef(leftRailWidth);
  const rightRef = useRef(rightInset);

  useLayoutEffect(() => {
    contentRef.current = contentSize;
    railRef.current = leftRailWidth;
    rightRef.current = rightInset;
  }, [contentSize, leftRailWidth, rightInset]);

  const viewportSize = useCallback((): Size => {
    const el = boxRef.current;
    return el === null ? { width: 0, height: 0 } : { width: el.clientWidth, height: el.clientHeight };
  }, []);

  const triggerAnim = useCallback(() => {
    if (reducedMotion()) {
      setAnimated(false);
      return;
    }
    setAnimated(true);
    if (animTimer.current !== null) window.clearTimeout(animTimer.current);
    animTimer.current = window.setTimeout(() => {
      setAnimated(false);
      animTimer.current = null;
    }, 240);
  }, []);

  useEffect(
    () => () => {
      if (animTimer.current !== null) window.clearTimeout(animTimer.current);
    },
    [],
  );

  const computeFit = useCallback(
    (animate: boolean) => {
      const vp = viewportSize();
      const next = fitContentCamera(vp, contentRef.current, railRef.current, rightRef.current);
      if (animate) triggerAnim();
      setCamera(next);
    },
    [triggerAnim, viewportSize],
  );

  // Fit whenever the scope/resetKey changes (initial mount included)
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (el === null) return;
    setCamera(
      fitContentCamera(
        { width: el.clientWidth, height: el.clientHeight },
        contentRef.current,
        railRef.current,
        rightRef.current,
      ),
    );
  }, [resetKey]);

  const zoomStep = useCallback(
    (delta: number) => {
      const vp = viewportSize();
      const anchor = { x: vp.width / 2, y: vp.height / 2 };
      setAnimated(false);
      setCamera((c) => zoomAt(c, clampScale(c.scale + delta), anchor));
    },
    [viewportSize],
  );

  const zoomIn = useCallback(() => zoomStep(CAMERA_ZOOM.step), [zoomStep]);
  const zoomOut = useCallback(() => zoomStep(-CAMERA_ZOOM.step), [zoomStep]);

  const resetZoom = useCallback(() => {
    const vp = viewportSize();
    const anchor = { x: vp.width / 2, y: vp.height / 2 };
    triggerAnim();
    setCamera((c) => zoomAt(c, 1, anchor));
  }, [triggerAnim, viewportSize]);

  const fitAll = useCallback(() => computeFit(true), [computeFit]);

  const focusOn = useCallback(
    (target: Rect, insets?: Insets) => {
      const vp = viewportSize();
      triggerAnim();
      setCamera((c) => {
        const nextScale = clampScale(c.scale < 0.9 ? 1 : c.scale);
        const merged: Insets = {
          left: insets?.left ?? railRef.current?.(nextScale) ?? 0,
          right: insets?.right ?? rightRef.current,
          top: insets?.top,
          bottom: insets?.bottom,
        };
        return centerOnRect(target, vp, c.scale, { minScale: 0.9, insets: merged });
      });
    },
    [triggerAnim, viewportSize],
  );

  const fitBounds = useCallback(
    (rects: readonly Rect[], insets?: Insets) => {
      const bounds = boundsOf(rects);
      if (bounds === null) return;
      const vp = viewportSize();
      triggerAnim();
      const base: Insets = { right: insets?.right ?? rightRef.current, top: insets?.top, bottom: insets?.bottom };
      const first = fitRect(bounds, vp, 48, base);
      const left = insets?.left ?? railRef.current?.(first.scale) ?? 0;
      setCamera(left > 0 ? fitRect(bounds, vp, 48, { ...base, left }) : first);
    },
    [triggerAnim, viewportSize],
  );

  // Context-smart wheel zoom: inline requires Ctrl/Cmd; expanded zooms on plain wheel.
  useEffect(() => {
    const el = boxRef.current;
    if (el === null) return;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      if (!expanded && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const delta =
        Math.abs(event.deltaY) < 10 ? -event.deltaY * 0.01 : event.deltaY < 0 ? CAMERA_ZOOM.step : -CAMERA_ZOOM.step;
      setAnimated(false);
      setCamera((c) => zoomAt(c, c.scale + delta, anchor));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [expanded]);

  // Hold Space for temporary hand-pan mode
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || isEditable(event.target)) return;
      if (
        event.target instanceof Element &&
        event.target.closest("button, a, [role='button'], [role='switch'], [role='option'], [role='menuitem'], [data-canvas-ui]") !== null
      ) {
        return;
      }
      const el = boxRef.current;
      if (el === null || (!expanded && !el.contains(document.activeElement))) return;
      event.preventDefault();
      setSpacePan(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpacePan(false);
    };
    const onBlur = () => setSpacePan(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [expanded]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const isMiddle = event.button === 1;
    const isPrimary = event.button === 0;
    if (!isMiddle && !isPrimary) return;
    const target = event.target instanceof Element ? event.target : null;
    if (isPrimary && !spacePan && target?.closest("button, a, input, select, textarea, [data-canvas-ui]") !== null) {
      return;
    }
    if (isMiddle) event.preventDefault();
    wasDragRef.current = false;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      camX: camera.x,
      camY: camera.y,
      moved: false,
    };
    if (typeof event.currentTarget.setPointerCapture === "function") {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // jsdom / synthetic pointer events may not support capture
      }
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag === null || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!drag.moved) {
      drag.moved = true;
      wasDragRef.current = true;
      setAnimated(false);
      setPanning(true);
    }
    setCamera((c) => ({ ...c, x: drag.camX + dx, y: drag.camY + dy }));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag === null || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.type === "pointercancel") wasDragRef.current = false;
    setPanning(false);
    if (typeof event.currentTarget.releasePointerCapture === "function") {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // ignore
      }
    }
  };

  return {
    boxRef,
    camera,
    panning,
    spacePan,
    animated,
    wasDragRef,
    zoomIn,
    zoomOut,
    resetZoom,
    fitAll,
    focusOn,
    fitBounds,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
}
