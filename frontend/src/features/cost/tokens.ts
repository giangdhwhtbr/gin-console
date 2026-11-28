/** REQ-COST-008: `950`, `12.3K`, `1.2M`; one decimal, a trailing `.0` dropped. */
export function formatTokens(n: number): string {
  if (n < 1000) return String(n);
  const thousands = Math.round(n / 100) / 10;
  if (thousands < 1000) return `${thousands}K`;
  return `${Math.round(n / 100_000) / 10}M`;
}
