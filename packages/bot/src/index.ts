import {
  isCounting,
  isRacing,
  isRefusing,
  isTrading,
  type Action,
  type PlayerView,
} from '@siji/engine';
import { easyCountingMove, hardCountingMove } from './counting';
import { easyRacingMove, hardRacingMove } from './racing';
import { easyRefusingMove, hardRefusingMove } from './refusing';
import { easySijiMove, hardSijiMove } from './siji';
import { easyTradingMove, hardTradingMove } from './trading';
import type { Random } from './random';

export type { Random } from './random';

export const levels = ['easy', 'normal', 'hard'] as const;
export type Level = (typeof levels)[number];

// How often a bot moves like an easy one. A normal bot is a hard one that slips now and then.
const slips: Record<Level, number> = { easy: 1, normal: 0.4, hard: 0 };

// How often a bot says "Siji!" in time, and how often it notices that someone else forgot.
export const callChance: Record<Level, number> = { easy: 0.6, normal: 0.9, hard: 1 };
export const catchChance: Record<Level, number> = { easy: 0.2, normal: 0.6, hard: 1 };

// The move of the player on turn. A bot gets a view, never the state, so it knows no more than
// a person in its seat. It has no moves for the dares, which bots do not play with.
export function chooseMove(view: PlayerView, level: Level, random: Random): Action {
  const easy = random() < slips[level];
  if (isCounting(view.rules)) return easy ? easyCountingMove(view, random) : hardCountingMove(view);
  if (isRefusing(view.rules)) return easy ? easyRefusingMove(view, random) : hardRefusingMove(view);
  if (isRacing(view.rules)) return easy ? easyRacingMove(view, random) : hardRacingMove(view);
  if (isTrading(view.rules)) {
    return easy ? easyTradingMove(view, random) : hardTradingMove(view, random);
  }
  return easy ? easySijiMove(view, random) : hardSijiMove(view, random);
}
