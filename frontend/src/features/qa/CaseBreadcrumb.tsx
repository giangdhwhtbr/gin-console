import { Link } from "@/app/Link";
import { originFor, testsOriginLabel, useOrigin, type Origin } from "@/app/origin";
import { testsHref } from "./api";

function milestoneId(path: string): string {
  const raw = path.split("/")[3] ?? "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function firstLink(project: string, origin: Origin | null): { to: string; label: string } {
  if (origin === null) return { to: testsHref(project), label: "Tests" };
  switch (origin.kind) {
    case "tests":
      return { to: origin.path + origin.search, label: testsOriginLabel(origin.search) };
    case "milestone":
      return { to: origin.path + origin.search, label: origin.label ?? (milestoneId(origin.path) || "Milestones") };
    case "requirements":
      return { to: origin.path + origin.search, label: "Requirements" };
    case "overview":
      return { to: origin.path + origin.search, label: "Overview" };
    case "reports":
      return { to: origin.path + origin.search, label: "Reports" };
    case "my-tasks":
      return { to: origin.path + origin.search, label: "My work" };
    case "beads":
      return { to: origin.path + origin.search, label: "Beads" };
  }
}

/** REQ-QA-021: top context-aware breadcrumb returning to the remembered place, capability filter, and current case. */
export function CaseBreadcrumb({
  project,
  id,
  title = null,
  capability = null,
}: {
  project: string;
  id: string;
  title?: string | null;
  capability?: string | null;
}) {
  const origin = originFor(project, useOrigin());
  const first = firstLink(project, origin);
  const fullTitle = title !== null && title !== "" ? `${id} ${title}` : id;

  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        <li>
          <Link to={first.to} className="hover:text-identity">
            {first.label}
          </Link>
        </li>
        {capability !== null && capability !== "" && (
          <li className="hidden items-center gap-2 sm:inline-flex">
            <span aria-hidden="true">›</span>
            <Link to={testsHref(project, { capability })} className="hover:text-identity">
              {capability}
            </Link>
          </li>
        )}
        <li className="hidden items-center gap-2 sm:inline-flex">
          <span aria-hidden="true">›</span>
          <span aria-current="page" title={fullTitle} className="font-mono text-foreground">
            {id}
          </span>
        </li>
      </ol>
    </nav>
  );
}
