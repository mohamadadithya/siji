import { maxPlayers } from '@siji/engine';
import { strings } from '../strings';

// What stands for a player on their avatar and their properties. Players without a name of their
// own are told apart by their number, because their names all start with the same letter.
export function initialOf(name: string): string {
  const numbers = Array.from({ length: maxPlayers }, (_, index) => index + 1);
  const number = numbers.find((one) => strings.setup.player(one) === name);
  return number === undefined ? name.charAt(0).toUpperCase() : String(number);
}
