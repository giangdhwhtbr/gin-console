const listeners = new Set<() => void>();

/** Request the global search spotlight to open (from the top bar or mobile header). */
export function openJumpPalette(): void {
  for (const listener of listeners) listener();
}

/** Subscribe to programmatic open requests; returns an unsubscribe cleanup function. */
export function subscribeJumpOpen(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
