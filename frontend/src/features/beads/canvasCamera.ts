export type Camera = { x: number; y: number; scale: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };
export type Insets = { top?: number; right?: number; bottom?: number; left?: number };

export const CAMERA_ZOOM = { min: 0.25, max: 2, step: 0.1 } as const;

/** Clamp `scale` to [CAMERA_ZOOM.min, CAMERA_ZOOM.max] rounded to whole percent. */
export function clampScale(scale: number): number {
  return Math.min(CAMERA_ZOOM.max, Math.max(CAMERA_ZOOM.min, Math.round(scale * 100) / 100));
}

function usableBox(viewport: Size, insets: Insets = {}) {
  const left = insets.left ?? 0;
  const right = insets.right ?? 0;
  const top = insets.top ?? 0;
  const bottom = insets.bottom ?? 0;
  return {
    left,
    top,
    width: Math.max(0, viewport.width - left - right),
    height: Math.max(0, viewport.height - top - bottom),
  };
}

/** Fit `content` centered inside `viewport` (minus `insets` and `padding`), never exceeding 100% scale. */
export function fitRect(content: Rect, viewport: Size, padding = 24, insets?: Insets): Camera {
  if (content.width <= 0 || content.height <= 0 || viewport.width <= 0 || viewport.height <= 0) {
    return { x: 0, y: 0, scale: 1 };
  }
  const box = usableBox(viewport, insets);
  const availW = Math.max(1, box.width - padding * 2);
  const availH = Math.max(1, box.height - padding * 2);
  const raw = Math.min(1, availW / content.width, availH / content.height);
  const scale = clampScale(Math.floor(raw * 100 + 1e-6) / 100);
  const x = box.left + (box.width - content.width * scale) / 2 - content.x * scale;
  const y = box.top + (box.height - content.height * scale) / 2 - content.y * scale;
  return { x, y, scale };
}

/** Zoom to `nextScale` while keeping the canvas point under `anchor` stationary in viewport space. */
export function zoomAt(camera: Camera, nextScale: number, anchor: { x: number; y: number }): Camera {
  const scale = clampScale(nextScale);
  if (scale === camera.scale) return camera;
  const worldX = (anchor.x - camera.x) / camera.scale;
  const worldY = (anchor.y - camera.y) / camera.scale;
  return {
    x: anchor.x - worldX * scale,
    y: anchor.y - worldY * scale,
    scale,
  };
}

/** Center `target` in the unobstructed viewport area; lifts scale to 1.0 when currently below `minScale` (default 0.9). */
export function centerOnRect(
  target: Rect,
  viewport: Size,
  currentScale: number,
  opts: { minScale?: number; insets?: Insets } = {},
): Camera {
  if (viewport.width <= 0 || viewport.height <= 0) return { x: 0, y: 0, scale: clampScale(currentScale) };
  const minScale = opts.minScale ?? 0.9;
  const scale = clampScale(currentScale < minScale ? 1 : currentScale);
  const box = usableBox(viewport, opts.insets);
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  return {
    x: box.left + box.width / 2 - cx * scale,
    y: box.top + box.height / 2 - cy * scale,
    scale,
  };
}

/** Smallest bounding rectangle enclosing all `rects`, or `null` when empty. */
export function boundsOf(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.width);
    maxY = Math.max(maxY, r.y + r.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
