import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Link } from "@/app/Link";
import { useLocation } from "@/app/route";
import { Button } from "@/components/ui/button";
import { MarkdownView } from "@/features/beads/MarkdownView";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Mockup, MockupList } from "./api";
import { MockupFrame } from "./MockupFrame";
import { LEGACY_TEXT } from "./labels";
import { mockupFileHref, sectionHref } from "./paths";
import { RequirementsError } from "./RequirementsError";
import type { Fetched } from "./useFetched";

const keyOf = (m: Mockup) => `${m.capability}/${m.date}`;
const LOADING = "Loading mockups";
/** REQ-UI-131: how a folder is named; the key stays in addresses. */
const nameOf = (capability: string, date: string) => `${capability} ${formatDate(date)}`;
const confirmedLabel = (m: Mockup) => `Confirmed ${formatDate(m.confirmed)}${m.confirmed_by === null ? "" : ` by ${m.confirmed_by}`}`;

/** A folder key as its name; any other text as it is. */
function askedName(key: string): string {
  const match = /^([^/]+)\/(\d{4}-\d{2}-\d{2})$/.exec(key);
  return match === null ? key : nameOf(match[1], match[2]);
}

function Selected({ project, mockup }: { project: string; mockup: Mockup }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const file = chosen !== null && mockup.html.includes(chosen) ? chosen : mockup.html[0];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const src = (path: string) => mockupFileHref(project, mockup.capability, mockup.date, path, mockup.grant ?? null);

  return (
    <section aria-label={nameOf(mockup.capability, mockup.date)} className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold [overflow-wrap:anywhere]">
            {nameOf(mockup.capability, mockup.date)}
          </h2>
          <span className="inline-flex w-fit items-center rounded-full bg-state-ready/12 px-2 py-0.5 text-xs font-medium text-state-ready">
            {confirmedLabel(mockup)}
          </span>
        </div>
        {file !== undefined && (
          <a
            href={src(file)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted hover:text-identity"
          >
            <span>Open in a new tab</span>
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          </a>
        )}
      </div>
      {mockup.requirements.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Requirements</span>
          {mockup.requirements.map((id) => (
            <Link
              key={id}
              to={sectionHref("matrix", project, { req: id })}
              className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 font-mono text-xs text-foreground hover:text-identity"
            >
              {id}
            </Link>
          ))}
        </div>
      )}
      <MarkdownView text={mockup.description} />
      {file !== undefined && (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {mockup.html.map((path) => (
              <Button
                key={path}
                variant={path === file ? "default" : "outline"}
                size="sm"
                className="h-auto max-w-full whitespace-normal [overflow-wrap:anywhere]"
                aria-pressed={path === file}
                onClick={() => setChosen(path)}
              >
                {path}
              </Button>
            ))}
          </div>
          <MockupFrame title={`${nameOf(mockup.capability, mockup.date)} ${file}`} src={src(file)} />
        </div>
      )}
      {mockup.images.length > 0 && (
        <div className="flex min-w-0 flex-col gap-3">
          {mockup.images.map((path) => (
            <figure key={path} className="overflow-hidden rounded-lg border bg-background">
              <img src={src(path)} alt={path} className="max-w-full" />
              <figcaption className="border-t px-3 py-1.5 font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">
                {path}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}

/** REQ-REQUIREMENTS-018, 019: confirmed mockups in a two-column split by capability; the selected one in `mockup=<capability>/<date>`. `legacy` is null while the layout is unknown. */
export function MockupsSection({ project, legacy, list, retry }: { project: string; legacy: boolean | null; list: Fetched<MockupList>; retry: () => void }) {
  const { search } = useLocation();
  if (list.status === "loading") return <p className="text-muted-foreground">{LOADING}</p>;
  if (list.status === "error") return <RequirementsError error={list.error} onRetry={retry} />;
  const { mockups } = list.data;
  if (mockups.length === 0) return <p>{legacy === null ? LOADING : legacy ? LEGACY_TEXT : "This project has no confirmed mockups yet."}</p>;
  const asked = new URLSearchParams(search).get("mockup");
  const selected = mockups.find((m) => keyOf(m) === asked);
  const missing = asked !== null && selected === undefined;
  const capabilities = [...new Set(mockups.map((m) => m.capability))];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {missing && (
        <p role="status" className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
          {`Mockup ${askedName(asked)} was not found`}
        </p>
      )}
      <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-col gap-4 lg:w-80 xl:w-96 lg:shrink-0">
          {capabilities.map((capability) => {
            const items = mockups.filter((m) => m.capability === capability);
            return (
              <section key={capability} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold [overflow-wrap:anywhere]">{capability}</h2>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                    {items.length}
                  </span>
                </div>
                <ul className="flex flex-col gap-2">
                  {items.map((m) => {
                    const active = m === selected;
                    return (
                      <li
                        key={keyOf(m)}
                        className={cn(
                          "flex min-w-0 flex-col gap-1.5 rounded-md border p-2.5 text-sm transition-colors",
                          active ? "border-identity bg-identity-wash/50" : "border-border bg-background hover:bg-muted/40",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={sectionHref("mockups", project, { mockup: keyOf(m) })}
                            aria-current={active ? "page" : undefined}
                            className="font-medium text-foreground hover:text-identity [overflow-wrap:anywhere]"
                          >
                            <span className="sr-only">{m.capability}</span> {formatDate(m.date)}
                          </Link>
                          {m.requirements.length > 0 && (
                            <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                              {`${m.requirements.length} ${m.requirements.length === 1 ? "req" : "reqs"}`}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">{confirmedLabel(m)}</span>
                        {m.requirements.length > 0 && (
                          <span className="flex flex-wrap gap-1.5">
                            {m.requirements.map((id) => (
                              <Link
                                key={id}
                                to={sectionHref("matrix", project, { req: id })}
                                className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground hover:text-identity"
                              >
                                {id}
                              </Link>
                            ))}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
        <div className="min-w-0 flex-1">
          {selected !== undefined ? (
            <Selected key={keyOf(selected)} project={project} mockup={selected} />
          ) : (
            <div className="rounded-lg border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
              Select a mockup from the list to preview it.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
