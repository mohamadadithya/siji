export type Color = 'koral' | 'kunyit' | 'laut' | 'plum';
export type ActionKind = 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';
export type Face = { kind: 'number'; value: number } | { kind: ActionKind };
export type Card = { id: string; color: Color | null; face: Face };
export type Seat = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type Rules = {
  match: 'one' | 'bestOf3' | 'points';
  pointsTarget: 200 | 500 | 1000; // used when match is 'points'
  handSize: 5 | 7 | 10;
  stack: boolean;
  wild4OnDraw2: boolean; // with stack: a +4 may answer a +2
  challenge: boolean;
  drawUntil: boolean;
  teams: boolean; // two teams; needs an even number of players, four or more
  punishment: boolean; // the last place takes a card, honest or brave, after the match
  callPenalty: 2 | 4; // cards drawn when caught without "Siji!"
  sevenZero: boolean; // 7 swaps hands with another player, 0 passes every hand along
  timer: 0 | 20 | 30; // seconds, 0 = off
  duration: 0 | 5 | 10 | 15; // minutes for a match of one round, 0 = until a hand is empty
};

// `seats`: one player, or a whole team. They pick the kind, get a card and may swap it once.
export type PunishmentKind = 'honest' | 'brave';
export type Punishment = {
  seats: Seat[];
  kind: PunishmentKind | null;
  card: number | null;
  swapped: boolean;
};

export type Phase = 'lobby' | 'turn' | 'drawn' | 'respond' | 'paused' | 'roundOver' | 'matchOver';

export type Pending = {
  kind: 'draw2' | 'wild4';
  total: number;
  from: Seat; // who played the last card of the stack
  canChallenge: boolean;
  bluff: boolean; // secret, not part of PlayerView
};

export type GameState = {
  rev: number;
  rules: Rules;
  phase: Phase;
  pausedFrom: Phase | null; // resumed after a pause
  turn: Seat; // who has to decide now
  direction: 1 | -1; // turn order: 1 counts seats up, -1 down
  activeColor: Color;
  hands: Card[][]; // one per seat, two to ten seats
  out: boolean[]; // left the match, or the seat was empty when it started
  teams: number[] | null; // the team of every seat, 0 or 1, in a match with teams
  drawPile: Card[];
  discard: Card[];
  drawnCardId: string | null;
  pending: Pending | null;
  catchable: Seat | null; // one card left, button not pressed yet
  called: boolean[]; // pressed "Siji!" with one card left
  timeouts: number[];
  timeUp: boolean; // the match time ran out: the match ends with this turn, or after a tie
  scores: number[]; // per seat; teammates have the same score
  round: number;
  winner: Seat | null; // last round winner, or match winner in matchOver
  punishments: Punishment[] | null; // in matchOver, with the punishment rule
  rngState: number[]; // set by the server when the room is created
};

// rev is only sent for actions that a double tap could send twice.
export type Action =
  | { type: 'play'; cardId: string; color?: Color; target?: Seat; rev?: number } // target: a 7 swaps with them
  | { type: 'draw' | 'keep' | 'accept' | 'challenge'; rev?: number }
  | { type: 'call' | 'catch' | 'nextRound' }
  | { type: 'punish'; index: number; kind: PunishmentKind } // index: in `punishments`
  | { type: 'swapCard'; index: number }
  | { type: 'timeout' | 'timeUp' | 'pause' | 'resume' | 'forfeit' } // server only
  | { type: 'start'; seats: Seat[] } // server only: a new match with only these seats
  | { type: 'setRules'; rules: Rules }; // server only: the rules of the next match

export type ErrorCode = 'not_your_turn' | 'illegal_card' | 'illegal_action' | 'stale_rev';

// Public information only, because it is sent to both players.
export type GameEvent =
  | { type: 'played'; seat: Seat; card: Card; color: Color }
  | { type: 'drew'; seat: Seat; count: number }
  | { type: 'kept'; seat: Seat }
  | { type: 'reshuffled' }
  | { type: 'called'; seat: Seat }
  | { type: 'caught'; seat: Seat }
  | { type: 'swapped'; seats: Seat[] }
  | { type: 'removed'; seat: Seat }
  | { type: 'challenged'; seat: Seat; bluff: boolean }
  | { type: 'roundStarted'; round: number; turn: Seat }
  | { type: 'roundOver'; winner: Seat; points: number }
  | { type: 'matchOver'; winner: Seat }
  | { type: 'timeUp' }
  | { type: 'tied' } // the time is up and the lead is shared, so play goes on
  | { type: 'paused' }
  | { type: 'resumed' }
  | { type: 'rulesChanged' };

export type Result =
  { ok: true; state: GameState; events: GameEvent[] } | { ok: false; code: ErrorCode };

// What everyone at the table may see: no card in anyone's hand.
export type TableView = {
  rev: number;
  rules: Rules;
  phase: Phase;
  pausedFrom: Phase | null;
  turn: Seat;
  direction: 1 | -1;
  activeColor: Color;
  handCounts: number[]; // every seat
  out: boolean[];
  teams: number[] | null;
  drawCount: number;
  topCard: Card | null;
  pending: Omit<Pending, 'bluff'> | null;
  catchable: Seat | null;
  called: boolean[];
  timeouts: number[];
  timeUp: boolean;
  scores: number[];
  round: number;
  winner: Seat | null;
  punishments: Punishment[] | null;
};

export type PlayerView = TableView & {
  seat: Seat;
  hand: Card[];
  drawnCardId: string | null;
  revealed: Card[][] | null; // others' remaining cards per seat (own seat empty), once the round or match is over
};

// Someone watching an online room without a seat.
export type SpectatorView = TableView & {
  revealed: Card[][] | null; // every seat's remaining cards, once the round or match is over
};
