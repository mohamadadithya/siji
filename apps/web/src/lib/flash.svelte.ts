// Something shown for a moment after an update; it goes after `duration` or with the next update.
export function flash<T>(rev: () => number, read: () => T | null, duration: number) {
  let shown = $state<{ value: T; rev: number } | null>(null);
  $effect(() => {
    const value = read();
    shown = value === null ? null : { value, rev: rev() };
    if (value === null) return;
    const timer = setTimeout(() => (shown = null), duration);
    return () => clearTimeout(timer);
  });
  return {
    get current() {
      return shown;
    },
  };
}
