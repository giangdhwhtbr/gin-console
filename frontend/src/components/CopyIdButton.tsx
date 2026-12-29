import { Check, Copy } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { copyToClipboard } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

/** Copies a bead or milestone id to the clipboard, stopping click propagation so it works inside selectable rows/cards. */
export function CopyIdButton({ id, className, tabIndex }: { id: string; className?: string; tabIndex?: number }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const onClick = async (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (await copyToClipboard(id)) setCopied(true);
  };

  return (
    <button
      type="button"
      data-no-choose
      tabIndex={tabIndex}
      onClick={(event) => void onClick(event)}
      aria-label={copied ? `Copied ${id}` : `Copy id ${id}`}
      title={copied ? "Copied" : "Copy id"}
      className={cn(
        "touch-hit inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        copied && "text-state-done hover:text-state-done",
        className,
      )}
    >
      {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
    </button>
  );
}
