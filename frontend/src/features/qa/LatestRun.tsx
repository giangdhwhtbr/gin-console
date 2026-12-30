import { useRef, useState } from "react";
import { Lightbox, type LightboxSlide } from "@/features/beads/images/Lightbox";
import { screenshotUrl, type LatestRun as Run, type RunReason } from "./api";
import { ResultBadge } from "./badges";
import { formatDuration } from "./duration";

const REASONS: Record<RunReason, string> = {
  no_run: "No run recorded",
  not_on_host: "Run folder is not on this host",
  invalid: "Run files cannot be read",
};

function runDuration(started: string | null, finished: string | null): string | null {
  if (started === null || finished === null) return null;
  const startMs = Date.parse(started);
  const endMs = Date.parse(finished);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return null;
  return formatDuration((endMs - startMs) / 1000);
}

/** REQ-QA-011: the latest run of a case, its steps and their screenshots. */
export function LatestRun({ project, caseId, run, reason }: { project: string; caseId: string; run: Run | null; reason: RunReason | null }) {
  const [current, setCurrent] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const slides: LightboxSlide[] = (run?.steps ?? [])
    .filter((step) => step.screenshot)
    .map((step) => ({ key: step.n, src: screenshotUrl(project, caseId, step.n), caption: `${step.n}. ${step.title}` }));
  const close = () => {
    setCurrent(null);
    opener.current?.focus();
  };
  const duration = run === null ? null : runDuration(run.started, run.finished);

  return (
    <section aria-labelledby="latest-run" className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
      <h2 id="latest-run" className="text-base font-semibold">
        Latest run
      </h2>
      {run === null ? (
        <p className="text-sm text-muted-foreground">{REASONS[reason ?? "no_run"]}</p>
      ) : (
        <>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-xs font-medium text-muted-foreground">Status</dt>
              <dd>{run.status !== null ? <ResultBadge result={run.status} /> : <span className="text-muted-foreground">unknown</span>}</dd>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-xs font-medium text-muted-foreground">Started</dt>
              <dd className="break-words">{run.started ?? "unknown"}</dd>
            </div>
            {duration !== null && (
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-xs font-medium text-muted-foreground">Duration</dt>
                <dd className="tabular-nums">{duration}</dd>
              </div>
            )}
            <div className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-xs font-medium text-muted-foreground">Folder</dt>
              <dd className="min-w-0 break-words font-mono text-13">{run.folder}</dd>
            </div>
            {run.error !== null && (
              <div className="flex min-w-0 flex-col gap-0.5 sm:col-span-2 lg:col-span-4">
                <dt className="text-xs font-medium text-muted-foreground">Error</dt>
                <dd className="min-w-0 break-words text-type-bug">{run.error}</dd>
              </div>
            )}
          </dl>
          <ol aria-label="Run steps" className="flex flex-col divide-y rounded-md border">
            {run.steps.map((step) => (
              <li key={step.n} className="flex min-w-0 flex-col gap-1.5 p-3 text-sm">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="min-w-0 break-words font-medium">{`${step.n}. ${step.title}`}</span>
                  <ResultBadge result={step.status} />
                </div>
                {step.error !== null && <span className="break-words text-type-bug">{step.error}</span>}
                {step.screenshot && (
                  <button
                    type="button"
                    aria-label={`Open screenshot of step ${step.n}`}
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      setCurrent(step.n);
                    }}
                    className="w-fit cursor-pointer rounded border focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <img src={screenshotUrl(project, caseId, step.n)} alt="" className="max-h-32 max-w-full object-contain" />
                  </button>
                )}
              </li>
            ))}
          </ol>
          <Lightbox slides={slides} current={current} onChange={setCurrent} onClose={close} />
        </>
      )}
    </section>
  );
}
