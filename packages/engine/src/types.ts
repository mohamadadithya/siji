export type Color = 'koral' | 'kunyit' | 'laut' | 'plum';
// 'two' and 'any' are in the deck of Siji Ngitung only: a 2 of every color, and a card with a
// color that stands for any number from 1 to 10.
export type ActionKind = 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4' | 'dare' | 'two' | 'any';
export type Face = { kind: 'number'; value: number } | { kind: ActionKind };
export type Card = { id: string; color: Color | null; face: Face };
export type Seat = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

// Siji-do: how far it is to get home. 'far' is the size of an ordinary ludo board.
export type Board = 'near' | 'middle' | 'far';

export type Rules = {
  game: 'siji' | 'ngitung' | 'nolak' | 'sijido' | 'juragan'; // only Siji has the rules about action and wild cards
  match: 'one' | 'bestOf3' | 'points';
  pointsTarget: 200 | 500 | 1000; // used when match is 'points'
  handSize: 5 | 7 | 10;
  stack: boolean;
  wild4OnDraw2: boolean; // with stack: a +4 may answer a +2
  challenge: boolean;
  drawUntil: boolean;
  teams: boolean; // two teams; needs an even number of players, four or more
  punishment: boolean; // the last place takes a card, honest or brave, after the match
  // Four more wild cards that dare the next player: 'together' for players in one place, 'remote'
  // for only the challenges that work in the chat. Needs three people, of whom one may only judge,
  // and no teams.
  dare: 'off' | 'together' | 'remote';
  juryTime: 30 | 60 | 120 | 180; // seconds the jury of a dare gets, with or without a turn timer
  // The cards of the dares and punishments for adults. Everyone confirms their age on the way in,
  // so a room keeps this rule for as long as it lives.
  adult: boolean;
  callPenalty: 2 | 4; // cards drawn when caught without "Siji!"
  sevenZero: boolean; // 7 swaps hands with another player, 0 passes every hand along
  timer: 0 | 20 | 30; // seconds, 0 = off
  board: Board; // Siji-do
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

// During a dare, `turn` is the player who was dared: 'dared' until they answer, 'judging' while
// the jury votes, and 'reward' while they pick a card to drop.
export type Phase =
  | 'lobby'
  | 'turn'
  | 'drawn'
  | 'respond'
  | 'dared'
  | 'judging'
  | 'reward'
  | 'place' // Siji Ngitung: the turn ends with cards to put on the shelf
  // Siji Juragan, after the roll. In 'offer', `turn` is the owner of the property that is asked for.
  | 'buy'
  | 'rent'
  | 'debt'
  | 'closing'
  | 'offer'
  | 'paused'
  | 'roundOver'
  | 'matchOver';

export type Pending = {
  kind: 'draw2' | 'wild4';
  total: number;
  from: Seat; // who played the last card of the stack
  canChallenge: boolean;
  bluff: boolean; // secret, not part of PlayerView
};

// Someone who does not play, and judges the dares of the last two players. They may sit past the
// seats of the game. `away`: not connected, so the next WANI! card is an ordinary wild card.
export type Judge = { seat: Seat; away: boolean };

export type Dare = {
  challenge: number; // the app holds the text
  from: Seat; // who played the card
  votes: (boolean | null)[]; // per seat: true for a success; secret until it is settled
};

// An open card in the middle of a game of Siji Ngitung, and the cards played on it this turn.
export type ShelfCard = { card: Card; matched: Card[] };

// An open card in a game of Siji Nolak, and the tea that refusals put on it.
export type Plate = { card: Card; tea: number };

// Siji-do. `steps`: -1 in the cart, then from 0 around the ring and up the lane.
export type Pawn = { steps: number };
export type Race = {
  arm: number; // the length of the arms of the board, in cells
  seats: Seat[]; // the players of this round in turn order, which also sets where their carts are
  pawns: Pawn[][]; // per seat; empty for a seat that is out
  die: number | null; // null before the roll
  sixes: number; // rolled in a row in this turn
  shouts: boolean[]; // per seat: still has a "Siji!"
};

// Siji Juragan. The app holds the text of these cards.
export type Chance =
  | 'sales'
  | 'viral'
  | 'harvest'
  | 'fine'
  | 'patrol'
  | 'flood'
  | 'repairs'
  | 'gate'
  | 'group'
  | 'capital'
  | 'ferry'
  | 'arrest';
export type Fund =
  | 'bonus'
  | 'refund'
  | 'contest'
  | 'savings'
  | 'bazaar'
  | 'wedding'
  | 'hospital'
  | 'school'
  | 'donation'
  | 'pool'
  | 'helpers'
  | 'shout';
export type Surprise = Chance | Fund;
export type PaymentReason =
  | 'gate'
  | 'card'
  | 'tax'
  | 'bail'
  | 'rent'
  | 'purchase'
  | 'building'
  | 'swap'
  | 'loan'
  | 'repayment'
  | 'interest'
  | 'pawn'
  | 'redemption';
// From and to a player or the bank (null).
export type Payment = { from: Seat | null; to: Seat | null; amount: number; reason: PaymentReason };
export type Debt = { amount: number; to: Seat | null; reason: PaymentReason }; // null: the bank
// Properties are numbers from 0 to 21, see `properties`. `due`: what `from` pays on top,
// below zero what they get.
export type Offer = { from: Seat; give: number; take: number; due: number };
// pawned: the bank lent half of its value, and it earns no rent until that is paid back.
export type Holding = { owner: Seat | null; level: number; pawned: boolean };
// Bankrupt, or `left` the match.
export type Fallen = { seat: Seat; left: boolean };
export type Market = {
  seats: Seat[]; // the players of this round in turn order
  lap: number; // from 1
  cells: number[]; // per seat, 0 to 31
  coins: number[]; // per seat
  loans: number[]; // per seat: what they still owe the bank
  properties: Holding[];
  shouts: boolean[]; // per seat: still has a "Siji!"
  jailed: number[]; // per seat: tries left to get out of jail, 0 when free
  offersLeft: number[]; // per seat
  fallen: Fallen[]; // who is out of the match, the first one first
  // Every payment of this round, for anyone who wants to check the sums. It is part of the state,
  // so a player who comes back sees what they missed.
  ledger: (Payment & { lap: number })[];
  // All of these are about the turn in progress.
  dice: [number, number] | null; // null before the first roll
  doubles: number; // rolled in a row
  card: Surprise | null; // the last one
  borrowed: boolean; // took a loan, which cannot be paid off in the same turn
  debt: Debt | null;
  offer: Offer | null;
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
  dare: Dare | null;
  judge: Judge | null;
  daresSeen: number[]; // challenges this room has had, the latest last
  // Siji Ngitung; empty, 0 and false in a game of Siji.
  shelf: ShelfCard[];
  owed: number; // cards this player still puts on the shelf when the turn ends
  drew: boolean; // this player drew a card this turn
  // Siji Nolak; empty, 0 and false in the other games. Everything but `aside` is open to all.
  plates: Plate[];
  taken: Card[][]; // per seat; not in `hands`, which stay secret
  tea: number[]; // per seat
  shouted: boolean[]; // per seat: used their "Siji!" of this round
  forced: boolean; // "Siji!": the player on turn has to take a plate
  aside: Card[]; // out of this round, secret
  race: Race | null; // Siji-do only, and open to all
  market: Market | null; // Siji Juragan only, and open to all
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
  | { type: 'answerDare'; brave: boolean; rev?: number }
  // Names the challenge instead of a rev, because other votes may arrive just before it.
  | { type: 'vote'; success: boolean; challenge: number }
  | { type: 'dropCard'; cardId: string; rev?: number } // the reward
  | { type: 'match'; targetId: string; cardIds: string[]; rev?: number } // one card, or two
  | { type: 'place'; cardId: string; rev?: number }
  | { type: 'endTurn'; rev?: number }
  | { type: 'take' | 'refuse'; cardId: string; rev?: number } // the card on the plate
  | { type: 'force'; rev?: number } // "Siji!" in Siji Nolak
  | { type: 'roll'; rev?: number }
  | { type: 'makeOne'; rev?: number } // "Siji!" in Siji-do: the die becomes a 1
  | { type: 'move'; pawn: number; rev?: number }
  // Siji Juragan, with `roll` and `endTurn`. No action names an amount of coins.
  | { type: 'buy' | 'pass'; rev?: number }
  | { type: 'payRent'; siji: boolean; rev?: number } // siji: "Siji!", one coin is enough
  | { type: 'build'; property: number; rev?: number }
  | { type: 'pawn' | 'redeem'; property: number; rev?: number }
  | { type: 'borrow' | 'repay'; rev?: number } // a fixed amount, and the whole loan
  | { type: 'offerSwap'; give: number; take: number; rev?: number }
  | { type: 'answerSwap'; accept: boolean; rev?: number }
  | { type: 'punish'; index: number; kind: PunishmentKind } // index: in `punishments`
  | { type: 'swapCard'; index: number }
  | { type: 'timeout' | 'timeUp' | 'pause' | 'resume' | 'forfeit' } // server only
  | { type: 'start'; seats: Seat[]; judge?: Judge } // server only: a new match with only these seats
  | { type: 'judge'; judge: Judge | null } // server only: someone came to judge, or left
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
  | { type: 'dared'; seat: Seat; from: Seat; challenge: number }
  | { type: 'dareAnswered'; seat: Seat; brave: boolean }
  | { type: 'voted'; seat: Seat }
  | { type: 'judged'; seat: Seat; success: boolean; yes: number; no: number }
  | { type: 'droppedCard'; seat: Seat; card: Card }
  | { type: 'matched'; seat: Seat; target: Card; cards: Card[]; sameColor: boolean }
  | { type: 'placed'; seat: Seat; card: Card }
  | { type: 'shelfFilled'; cards: Card[] }
  | { type: 'took'; seat: Seat; card: Card; tea: number }
  | { type: 'refused'; seat: Seat; card: Card }
  | { type: 'forced'; seat: Seat; from: Seat }
  | { type: 'served'; card: Card } // a new card on an empty plate
  // stuck: no pawn can move, or it is the third 6 in a row (`third`), so the turn is over
  | { type: 'rolled'; seat: Seat; die: number; stuck: boolean; third?: true }
  | { type: 'madeOne'; seat: Seat; die: number } // die: what it was
  | { type: 'moved'; seat: Seat; pawn: number; from: number; to: number; home: boolean } // in steps
  | { type: 'kicked'; seat: Seat; pawn: number; from: Seat }
  | { type: 'rolledDice'; seat: Seat; dice: [number, number]; third?: true } // the third double
  | { type: 'walked'; seat: Seat; from: number; to: number } // in cells
  | { type: 'jailed'; seat: Seat } // straight to jail
  | { type: 'surprised'; seat: Seat; card: Surprise }
  | { type: 'bought' | 'pawned' | 'redeemed'; seat: Seat; property: number }
  | { type: 'built'; seat: Seat; property: number; level: number }
  | { type: 'haggled'; seat: Seat; rent: number } // "Siji!" instead of this rent
  | { type: 'regained'; seat: Seat } // the "Siji!"
  | ({ type: 'offered' } & Offer)
  | { type: 'answered'; seat: Seat; accept: boolean }
  | ({ type: 'paid' } & Payment) // every coin that moves
  // `amount` could not be paid. `to` takes over every property; null: all are for sale again.
  | { type: 'bankrupt'; seat: Seat; to: Seat | null; amount: number }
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
  dare: (Omit<Dare, 'votes'> & { voted: boolean[] }) | null;
  judge: Judge | null;
  shelf: ShelfCard[];
  owed: number;
  drew: boolean;
  plates: Plate[];
  taken: Card[][];
  tea: number[];
  shouted: boolean[];
  forced: boolean;
  race: Race | null;
  market: Market | null;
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
