export type FocusTone = "none" | "related" | "dim" | "blur" | "focused";
export type SurfaceTone = "none" | "dim" | "blur";
export type FocusNeighbor = { id: string; title: string; state: string };

/** Compute the visual isolation tone for a graph node under selection or focus mode. */
export function nodeTone(
  id: string,
  selected: string,
  focused: boolean,
  chainNodes: ReadonlySet<string> | null,
): FocusTone {
  if (chainNodes === null) return "none";
  if (focused && id === selected) return "focused";
  if (chainNodes.has(id)) return "related";
  return focused ? "blur" : "dim";
}

/** Compute the visual isolation tone for a non-node surface such as a lane box or edge. */
export function surfaceTone(related: boolean, active: boolean, focused: boolean): SurfaceTone {
  if (!active || related) return "none";
  return focused ? "blur" : "dim";
}

/** Map a surface tone to its Tailwind opacity/filter classes. */
export function surfaceToneClass(tone: SurfaceTone): string {
  if (tone === "blur") return "opacity-15 blur-[2px]";
  if (tone === "dim") return "opacity-40";
  return "";
}
