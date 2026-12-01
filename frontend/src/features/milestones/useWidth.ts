import { useLayoutEffect, useState, type RefObject } from "react";

const DEFAULT_WIDTH = 960; // until the first measure, and in tests, which have no layout

/** The element's width, followed with a ResizeObserver where the browser has one; `fallback` until the first measure. */
export function useWidth(ref: RefObject<HTMLElement | null>, fallback: number = DEFAULT_WIDTH) {
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
