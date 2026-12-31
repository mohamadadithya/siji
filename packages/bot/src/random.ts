// From 0 up to 1, as Math.random gives.
export type Random = () => number;

export const pickOne = <T>(items: readonly T[], random: Random): T | undefined =>
  items[Math.floor(random() * items.length)];

// The first of the items with the highest value.
export function best<T>(items: readonly T[], valueOf: (item: T) => number): T | undefined {
  let found: T | undefined;
  let highest = -Infinity;
  for (const item of items) {
    const value = valueOf(item);
    if (value <= highest) continue;
    found = item;
    highest = value;
  }
  return found;
}
