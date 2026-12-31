import { sumRange, type Card } from '@siji/engine';
import { strings } from '../strings';

const text = strings.counting;
const highest = 10; // the highest number on a card

function valueText(card: Card): string {
  if (card.face.kind === 'number') return String(card.face.value);
  return card.face.kind === 'two' ? '2' : strings.cards.faces.any;
}

// What the chosen cards come to: "Angka 7", "4 + 3 = 7", or "Bebas + 3 = 4 sampai 10".
export function sumText(cards: Card[]): string {
  const [only, second] = cards;
  if (only && !second) {
    return only.face.kind === 'any' ? strings.cards.faces.any : text.number(valueText(only));
  }
  const [low, high] = sumRange(cards);
  const total = low === high ? String(low) : text.range(low, Math.min(high, highest));
  return text.sum(cards.map(valueText), total);
}

// Around the cards of the shelf, in pixels: its frame, and the border and gap of each card.
const frame = 18;
const edge = 10;
const ratio = 1.45;
const largest = 88;

// The columns and card width that show the shelf largest in this space. Up to three cards take
// one row; more take two rows, or one row of six where the space is low.
export function shelfLayout(count: number, width: number, height: number) {
  const fit = (columns: number) => {
    const rows = Math.ceil(count / columns);
    const byWidth = (width - frame) / columns - edge;
    const byHeight = ((height - frame) / rows - edge) / ratio;
    return { columns, card: Math.max(0, Math.floor(Math.min(byWidth, byHeight, largest))) };
  };
  const [two, one] = [fit(3), fit(6)];
  return count > 3 && one.card > two.card ? one : two;
}
