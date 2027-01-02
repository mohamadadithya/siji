import {
  sameTeam,
  type Color,
  type GameEvent,
  type Payment,
  type PaymentReason,
  type Seat,
} from '@siji/engine';

// What the player should see, hear and feel for one state update.
export type Cue =
  | 'play'
  | 'draw'
  | 'color'
  | 'hit'
  | 'call'
  | 'turn'
  | 'stamp'
  | 'win'
  | 'lose'
  | 'dare'
  | 'dared'
  | 'success'
  | 'fail'
  | 'match'
  | 'bonus'
  | 'roll'
  | 'stuck'
  | 'step'
  | 'kick'
  | 'home'
  | 'surprise'
  | 'jail'
  | 'earn'
  | 'pay'
  | 'buy'
  | 'build';

// Siji Juragan. A swap sounds like its answer, the table itself sounds the gate once the pawn is
// there, and the others depend on who gets the coins.
const paymentCues: Partial<Record<PaymentReason, Cue | null>> = {
  purchase: 'buy',
  building: 'build',
  swap: null,
  gate: null,
  interest: null,
  repayment: null,
};
function paymentCue({ to, reason }: Payment, seat: Seat): Cue | null {
  const own = paymentCues[reason];
  if (own !== undefined) return own;
  if (reason === 'rent') return to === seat ? 'earn' : 'pay';
  return to === null ? 'pay' : 'earn';
}

// `responding`: the update leaves this player to answer a +2 or +4.
export function cuesFor(
  events: GameEvent[],
  seat: Seat,
  previousColor: Color,
  responding = false,
  teams: number[] | null = null,
): Cue[] {
  const cues = new Set<Cue>();
  const drewNow = events.some((event) => event.type === 'drew' && event.seat === seat);
  for (const event of events) {
    switch (event.type) {
      case 'played': {
        cues.add('play');
        if (event.color !== previousColor) cues.add('color');
        const kind = event.card.face.kind;
        const aimedHere = responding || drewNow;
        if (event.seat !== seat && aimedHere && (kind === 'draw2' || kind === 'wild4')) {
          cues.add('hit');
        }
        break;
      }
      case 'drew':
        cues.add('draw');
        break;
      // Siji Ngitung. Two cards in one color make the next player draw one.
      case 'matched':
        cues.add('match');
        if (event.sameColor) cues.add('bonus');
        if (event.sameColor && event.cards.length === 2 && event.seat !== seat && drewNow) {
          cues.add('hit');
        }
        break;
      case 'placed':
        cues.add('play');
        break;
      case 'shelfFilled':
        cues.add('draw');
        break;
      case 'dared':
        cues.add(event.seat === seat ? 'dared' : 'dare');
        break;
      case 'judged':
        cues.add(event.success ? 'success' : 'fail');
        break;
      // The glass that also rings for a turn.
      case 'timeUp':
        cues.add('turn');
        break;
      // Siji-do. The board itself sounds the steps of a pawn, as it walks.
      case 'rolled':
        cues.add('roll');
        if (event.stuck) cues.add('stuck');
        break;
      case 'madeOne':
        cues.add('roll');
        if (event.seat !== seat) cues.add('call');
        break;
      // Siji Juragan. The table itself sounds the walk and the surprise, as it shows them.
      case 'rolledDice':
        cues.add('roll');
        break;
      case 'paid': {
        const cue = paymentCue(event, seat);
        if (cue) cues.add(cue);
        break;
      }
      case 'regained':
        cues.add('bonus');
        break;
      case 'answered':
        cues.add(event.accept ? 'bonus' : 'stuck');
        break;
      case 'haggled':
      case 'called':
        if (event.seat !== seat) cues.add('call');
        break;
      case 'roundOver':
      case 'matchOver':
        if (event.type === 'matchOver') cues.add('stamp');
        cues.add(sameTeam({ teams }, event.winner, seat) ? 'win' : 'lose');
        break;
    }
  }
  return [...cues];
}
