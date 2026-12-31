import { createContext, useContext, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link } from "@/app/Link";
import { originFor, testsOriginLabel, type Origin } from "@/app/origin";

export type CrumbLink = { label: string; to?: string; onClick?: () => void };
export type ExternalCrumb = { label: string; to: string };
export type RequirementsNav = { externalCrumb: ExternalCrumb | null; changesHref: string | null };

const DEFAULT_NAV: RequirementsNav = { externalCrumb: null, changesHref: null };
const RequirementsNavContext = createContext<RequirementsNav>(DEFAULT_NAV);

/** Provides preserved external origin and remembered Changes list href to Requirements detail views (REQ-REQUIREMENTS-021). */
export function RequirementsNavProvider({ value, children }: { value: RequirementsNav; children: ReactNode }) {
  return <RequirementsNavContext.Provider value={value}>{children}</RequirementsNavContext.Provider>;
}

/** Reads the preserved external origin and remembered Changes list href when rendered inside RequirementsPage (REQ-REQUIREMENTS-021). */
export function useRequirementsNav(): RequirementsNav {
  return useContext(RequirementsNavContext);
}

/** Formats a remembered non-Requirements origin for a project as a breadcrumb link, or null when absent/internal (REQ-REQUIREMENTS-021). */
export function externalCrumbFor(project: string, origin: Origin | null): ExternalCrumb | null {
  if (origin === null) return null;
  const scoped = originFor(project, origin);
  if (scoped === null || scoped.kind === "requirements") return null;
  const to = scoped.path + scoped.search;
  switch (scoped.kind) {
    case "tests":
      return { label: testsOriginLabel(scoped.search), to };
    case "milestone":
      return { label: scoped.label || "Milestones", to };
    case "overview":
      return { label: "Overview", to };
    case "reports":
      return { label: "Reports", to };
    case "my-tasks":
      return { label: "My work", to };
    case "beads":
      return { label: "Beads", to };
  }
}

/** Top context-aware breadcrumb landmark for requirement details and change pages (REQ-REQUIREMENTS-021). */
export function RequirementsBreadcrumb({
  items,
  current,
  currentTitle,
}: {
  items: readonly CrumbLink[];
  current: string;
  currentTitle?: string;
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        {items.map((item, index) => (
          <li key={`${index}-${item.label}`} className="inline-flex min-w-0 items-center gap-1.5">
            {item.to !== undefined ? (
              <Link to={item.to} className="truncate hover:text-identity">
                {item.label}
              </Link>
            ) : item.onClick !== undefined ? (
              <button type="button" onClick={item.onClick} className="cursor-pointer truncate hover:text-identity">
                {item.label}
              </button>
            ) : (
              <span className="truncate">{item.label}</span>
            )}
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
          </li>
        ))}
        <li className="min-w-0">
          <span aria-current="page" title={currentTitle ?? current} className="block truncate font-medium text-foreground">
            {current}
          </span>
        </li>
      </ol>
    </nav>
  );
}
