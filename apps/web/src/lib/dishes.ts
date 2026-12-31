import { colors, fullness, type Card, type Seat, type TableView } from '@siji/engine';

const valueOf = ({ face }: Card) => (face.kind === 'number' ? face.value : 0);

// The cards by color, split into runs of consecutive numbers: only the first of a run counts.
export function runsOf(cards: Card[]): Card[][] {
  const runs: Card[][] = [];
  for (const color of colors) {
    const sorted = cards
      .filter((card) => card.color === color)
      .sort((one, other) => valueOf(one) - valueOf(other));
    for (const [index, card] of sorted.entries()) {
      const before = sorted[index - 1];
      if (before && valueOf(before) === valueOf(card) - 1) runs.at(-1)?.push(card);
      else runs.push([card]);
    }
  }
  return runs;
}

// "+4", "-2" or "0".
export const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

export const fullnessOf = ({ taken, tea }: Pick<TableView, 'taken' | 'tea'>, seat: Seat) =>
  fullness(taken[seat] ?? [], tea[seat] ?? 0);
