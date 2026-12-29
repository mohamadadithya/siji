// Whole seconds left until the deadline, refreshed four times a second while there is one.
export function secondsLeft(deadline: () => number | undefined) {
  let now = $state(Date.now());
  $effect(() => {
    if (deadline() === undefined) return;
    now = Date.now();
    const id = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(id);
  });
  return {
    get value() {
      const end = deadline();
      return end === undefined ? null : Math.max(0, Math.ceil((end - now) / 1000));
    },
  };
}
