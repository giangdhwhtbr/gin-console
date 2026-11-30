import type { MouseEvent, ReactNode } from "react";
import { navigate } from "./route";

export function Link({
  to,
  className,
  title,
  tabIndex,
  children,
  "aria-current": ariaCurrent,
}: {
  to: string;
  className?: string;
  title?: string;
  /** -1 keeps the link out of the tab order where its row or card is the one tab stop (REQ-UI-046, REQ-UI-147). */
  tabIndex?: -1;
  children: ReactNode;
  "aria-current"?: "page";
}) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} onClick={onClick} className={className} title={title} tabIndex={tabIndex} aria-current={ariaCurrent}>
      {children}
    </a>
  );
}
