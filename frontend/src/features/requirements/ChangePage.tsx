import { useCallback } from "react";
import { Link } from "@/app/Link";
import { useLocation } from "@/app/route";
import { MarkdownView } from "@/features/beads/MarkdownView";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { fetchChange, type ChangeContent, type ChangeRow, type Signoff } from "./api";
import { SignoffBadge } from "./badges";
import { signoffText } from "./labels";
import { sectionHref } from "./paths";
import { RequirementsBreadcrumb, useRequirementsNav, type ExternalCrumb } from "./RequirementsBreadcrumb";
import { RequirementsError } from "./RequirementsError";
import { useFetched } from "./useFetched";

const enc = encodeURIComponent;
const TABS = [
  { key: "proposal", label: "Proposal" },
  { key: "spec-delta", label: "Spec delta" },
  { key: "design", label: "Design" },
  { key: "plan", label: "Plan" },
  { key: "tests", label: "Tests" },
];

const showSignoffDetail = (signoff: Signoff | null): boolean => signoff !== null && signoff.state !== "none" && signoff.state !== "waived";

function Body({
  project,
  data,
  row,
  externalCrumb,
  changesHref,
}: {
  project: string;
  data: ChangeContent;
  row: ChangeRow | null;
  externalCrumb: ExternalCrumb | null;
  changesHref: string;
}) {
  const { pathname, search } = useLocation();
  const tabs = TABS.filter((t) => t.key in data.files);
  const asked = new URLSearchParams(search).get("tab");
  const current = tabs.find((t) => t.key === asked) ?? tabs[0];
  const hrefOf = (key: string) => {
    const params = new URLSearchParams(search);
    params.set("tab", key);
    return `${pathname}?${params.toString()}`;
  };
  const signoff = row === null ? null : row.signoff;
  const milestone = data.milestone ?? row?.milestone ?? null;
  const assignee = data.assignee ?? row?.assignee ?? null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <RequirementsBreadcrumb
        items={[
          externalCrumb ?? { label: "Requirements", to: sectionHref("matrix", project) },
          { label: "Changes", to: changesHref },
        ]}
        current={data.title}
      />
      <header className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold [overflow-wrap:anywhere]">{data.title}</h1>
          {data.archived === null ? (
            <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-state-progress/12 px-2 py-0.5 text-xs font-medium text-state-progress whitespace-nowrap">
              Open
            </span>
          ) : (
            <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground whitespace-nowrap">
              {`Archived ${formatDate(data.archived)}`}
            </span>
          )}
        </div>
        <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <div className="flex min-w-0 max-w-full items-center gap-1.5">
            <dt className="text-muted-foreground">Sign-off</dt>
            <dd className="inline-flex flex-wrap items-center gap-1.5">
              <SignoffBadge state={signoff?.state ?? null} />
              {showSignoffDetail(signoff) && <span className="text-xs text-muted-foreground">{signoffText(signoff)}</span>}
            </dd>
          </div>
          {milestone !== null && (
            <div className="flex min-w-0 max-w-full items-center gap-1.5">
              <dt className="text-muted-foreground">Milestone</dt>
              <dd className="min-w-0 max-w-full">
                <Link
                  to={`/milestones/${enc(project)}/${enc(milestone.id)}`}
                  title={milestone.title}
                  className="inline-flex min-w-0 max-w-full items-center truncate rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground hover:text-identity"
                >
                  {milestone.title}
                </Link>
              </dd>
            </div>
          )}
          <div className="flex min-w-0 max-w-full items-center gap-1.5">
            <dt className="text-muted-foreground">Epic</dt>
            <dd className="min-w-0 max-w-full">
              {data.epic === null ? (
                <span className="text-muted-foreground">None</span>
              ) : (
                <Link
                  to={`/beads/${enc(project)}/${enc(data.epic)}`}
                  className="inline-flex min-w-0 max-w-full items-center truncate rounded-full bg-muted px-2 py-0.5 font-mono text-xs text-foreground hover:text-identity"
                >
                  {data.epic}
                </Link>
              )}
            </dd>
          </div>
          {assignee !== null && assignee !== "" && (
            <div className="flex min-w-0 max-w-full items-center gap-1.5">
              <dt className="text-muted-foreground">Assignee</dt>
              <dd className="min-w-0 max-w-full">
                <span className="inline-flex min-w-0 max-w-full items-center truncate rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
                  {assignee}
                </span>
              </dd>
            </div>
          )}
        </dl>
      </header>
      {current === undefined ? (
        <p className="rounded-lg border bg-card p-5 text-sm text-muted-foreground">This change has no documents yet.</p>
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          <nav aria-label="Change documents" className="flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <Link
                key={t.key}
                to={hrefOf(t.key)}
                aria-current={t === current ? "page" : undefined}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                  t === current
                    ? "border-identity bg-identity-wash/50 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="min-w-0 rounded-lg border bg-card p-5">
            <MarkdownView text={data.files[current.key] ?? ""} />
          </div>
        </div>
      )}
    </div>
  );
}

/** REQ-REQUIREMENTS-017, 021: one change, read-only; `row` supplies the sign-off from the trace (null: unknown). */
export function ChangePage({
  project,
  folder,
  row,
  externalCrumb,
  changesHref,
}: {
  project: string;
  folder: string;
  row: ChangeRow | null;
  externalCrumb?: ExternalCrumb | null;
  changesHref?: string | null;
}) {
  const nav = useRequirementsNav();
  const { state, retry } = useFetched(useCallback(() => fetchChange(project, folder), [project, folder]));
  const effectiveExternalCrumb = externalCrumb !== undefined ? externalCrumb : nav.externalCrumb;
  const effectiveChangesHref = changesHref ?? nav.changesHref ?? sectionHref("changes", project);

  if (state.status === "loading") return <p className="text-muted-foreground">Loading change</p>;
  if (state.status === "error") {
    if (state.error.status === 404)
      return (
        <section className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold [overflow-wrap:anywhere]">{`Change ${folder} was not found`}</h1>
          <Link to={effectiveChangesHref} className="prose-link">
            Changes
          </Link>
        </section>
      );
    return <RequirementsError error={state.error} onRetry={retry} />;
  }
  return (
    <Body
      project={project}
      data={state.data}
      row={row !== null && row.folder === folder ? row : null}
      externalCrumb={effectiveExternalCrumb}
      changesHref={effectiveChangesHref}
    />
  );
}
