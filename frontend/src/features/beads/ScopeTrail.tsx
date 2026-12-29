export type ScopeTrailItem = { id: string; label: string };

/** The trail of containers above a Graph or Lanes view; the last item is the current one and "" returns to the top item. */
export function ScopeTrail({
  label,
  top,
  rest,
  onScope,
}: {
  label: string;
  top: string;
  rest: readonly ScopeTrailItem[];
  onScope: (scope: string) => void;
}) {
  const items: readonly { id: string; label: string; hint?: string }[] = [{ id: "", label: top }, ...rest.map((item) => ({ ...item, hint: item.label === item.id ? item.id : `${item.label}, ${item.id}` }))];
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2 text-sm">
      {items.map((item, i) => (
        <span key={item.id} className="flex min-w-0 items-center gap-2">
          {i > 0 && <span aria-hidden>›</span>}
          <button
            type="button"
            aria-current={i === rest.length ? "location" : undefined}
            title={item.hint}
            onClick={() => onScope(item.id)}
            className="max-w-[16rem] truncate hover:text-identity"
          >
            {item.label}
          </button>
        </span>
      ))}
    </nav>
  );
}
