import { Menu } from "@base-ui/react/menu";
import { ChevronDown } from "lucide-react";

const FORMATS = [
  { format: "xlsx", label: "Excel (.xlsx)" },
  { format: "csv", label: "CSV (.csv)" },
] as const;

/** Download the bugs report for a project and scope as Excel or CSV. */
export function ExportBugsMenu({
  project,
  milestone,
  days,
}: {
  project: string;
  milestone: string | null;
  days: number | null;
}) {
  const hrefOf = (format: string) => {
    const params = new URLSearchParams({ project, format });
    if (milestone !== null) params.set("milestone", milestone);
    else if (days !== null) params.set("days", String(days));
    return `/api/reports/bugs/export?${params.toString()}`;
  };
  return (
    <Menu.Root>
      <Menu.Trigger className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-2 text-13 font-medium hover:bg-muted/50 focus:outline-none focus-visible:ring-1 focus-visible:ring-ring">
        <span>Export bugs</span>
        <ChevronDown aria-hidden className="size-3.5 opacity-60" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="end" className="z-50">
          <Menu.Popup className="flex min-w-40 flex-col rounded-md border bg-popover p-1 text-13 text-popover-foreground shadow-md outline-none">
            {FORMATS.map(({ format, label }) => (
              <Menu.LinkItem key={format} href={hrefOf(format)} download className="cursor-default rounded px-2 py-1.5 outline-none data-[highlighted]:bg-muted">
                {label}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
