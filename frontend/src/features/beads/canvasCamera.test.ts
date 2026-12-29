import { describe, expect, it } from "vitest";
import { boundsOf, CAMERA_ZOOM, centerOnRect, clampScale, fitRect, zoomAt } from "./canvasCamera";

describe("canvasCamera", () => {
  it("clamps scale to 25%-200% rounded to whole percent", () => {
    expect(clampScale(0.1)).toBe(CAMERA_ZOOM.min);
    expect(clampScale(3.5)).toBe(CAMERA_ZOOM.max);
    expect(clampScale(0.876)).toBe(0.88);
  });

  it("fitRect centers small content at 100% and scales down large content to fit both axes", () => {
    const small = fitRect({ x: 0, y: 0, width: 200, height: 100 }, { width: 1000, height: 600 }, 24);
    expect(small).toEqual({ x: 400, y: 250, scale: 1 });

    const wide = fitRect({ x: 0, y: 0, width: 2000, height: 400 }, { width: 1048, height: 600 }, 24);
    expect(wide.scale).toBe(0.5);
    expect(wide.x).toBe(24);
    expect(wide.y).toBe(200);
  });

  it("fitRect respects left and right insets and handles zero sizes safely", () => {
    const withRail = fitRect(
      { x: 0, y: 0, width: 400, height: 200 },
      { width: 1000, height: 600 },
      20,
      { left: 200, right: 200 },
    );
    expect(withRail.scale).toBe(1);
    expect(withRail.x).toBe(300);
    expect(withRail.y).toBe(200);

    expect(fitRect({ x: 0, y: 0, width: 400, height: 200 }, { width: 0, height: 0 })).toEqual({ x: 0, y: 0, scale: 1 });
    expect(fitRect({ x: 0, y: 0, width: 0, height: 0 }, { width: 800, height: 600 })).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it("zoomAt keeps the world point under the pointer stationary", () => {
    const cam = { x: 100, y: 50, scale: 1 };
    const anchor = { x: 300, y: 250 };
    const worldBefore = { x: (anchor.x - cam.x) / cam.scale, y: (anchor.y - cam.y) / cam.scale };
    const next = zoomAt(cam, 1.5, anchor);
    const worldAfter = { x: (anchor.x - next.x) / next.scale, y: (anchor.y - next.y) / next.scale };
    expect(next.scale).toBe(1.5);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x, 5);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y, 5);
  });

  it("centerOnRect raises low scale to 1.0, preserves >= 0.9 scale, and accounts for right drawer inset", () => {
    const zoomedOut = centerOnRect({ x: 400, y: 300, width: 184, height: 64 }, { width: 1200, height: 800 }, 0.5, {
      insets: { right: 400 },
    });
    expect(zoomedOut.scale).toBe(1);
    // visible center x = 800 / 2 = 400; node center x = 492 => x = 400 - 492 = -92
    expect(zoomedOut.x).toBe(-92);
    expect(zoomedOut.y).toBe(400 - 332);

    const zoomedIn = centerOnRect({ x: 0, y: 0, width: 100, height: 100 }, { width: 1000, height: 600 }, 1.4);
    expect(zoomedIn.scale).toBe(1.4);
    expect(zoomedIn.x).toBeCloseTo(500 - 50 * 1.4, 5);
    expect(zoomedIn.y).toBeCloseTo(300 - 50 * 1.4, 5);
  });

  it("boundsOf computes the enclosing rectangle or null when empty", () => {
    expect(boundsOf([])).toBeNull();
    expect(
      boundsOf([
        { x: 100, y: 200, width: 50, height: 40 },
        { x: 20, y: 80, width: 30, height: 200 },
      ]),
    ).toEqual({ x: 20, y: 80, width: 130, height: 200 });
  });
});
