import type { Card } from '@siji/engine';
import { cardArt, type CardFace, type CardSuit } from './cards';

// Converts an engine card into Card.svelte props.
export function cardProps(card: Card): { suit: CardSuit; face: CardFace } {
  const face = card.face.kind === 'number' ? (String(card.face.value) as CardFace) : card.face.kind;
  return { suit: card.color ?? 'wild', face };
}

export const cardLabel = (card: Card) => {
  const { suit, face } = cardProps(card);
  return cardArt(suit, face).label;
};
