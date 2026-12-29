import type { BeadSummary } from "@/features/beads/api";

export type SearchKind = "bead" | "bug" | "milestone" | "req" | "test" | "change" | "mockup";

export type FilterChip = "all" | "beads" | "bugs" | "milestones" | "reqs" | "tests" | "changes" | "mockups";

export const FILTER_CHIPS: readonly { id: FilterChip; label: string }[] = [
  { id: "all", label: "All" },
  { id: "beads", label: "Beads" },
  { id: "bugs", label: "Bugs" },
  { id: "milestones", label: "Milestones" },
  { id: "reqs", label: "REQs" },
  { id: "tests", label: "Tests" },
  { id: "changes", label: "Changes" },
  { id: "mockups", label: "Mockups" },
];

export type SearchItem = {
  key: string;
  kind: SearchKind;
  project: string;
  id: string;
  title: string;
  subtitle: string | null;
  kindLabel: string;
  statusLabel: string | null;
  bead?: BeadSummary;
  closed: boolean;
  href: string;
  idLower: string;
  titleLower: string;
  extraLower: string;
};

export type SourceSlot = "beads" | "mockups" | "requirements" | "changes" | "cases";

export type ProjectLoadState = {
  slots: Record<SourceSlot, SearchItem[]>;
  pending: number;
  beadsFailed: boolean;
  started: boolean;
};
