import type { GameState, PlayerView, Seat } from './types';

export function viewFor(state: GameState, seat: Seat): PlayerView {
  const finished = state.phase === 'roundOver' || state.phase === 'matchOver';
  return {
    rev: state.rev,
    rules: state.rules,
    phase: state.phase,
    pausedFrom: state.pausedFrom,
    seat,
    turn: state.turn,
    direction: state.direction,
    activeColor: state.activeColor,
    hand: state.hands[seat] ?? [],
    handCounts: state.hands.map((hand) => hand.length),
    out: state.out,
    drawCount: state.drawPile.length,
    topCard: state.discard.at(-1) ?? null,
    drawnCardId: state.turn === seat ? state.drawnCardId : null,
    pending: state.pending && {
      kind: state.pending.kind,
      total: state.pending.total,
      from: state.pending.from,
      canChallenge: state.pending.canChallenge,
    },
    catchable: state.catchable,
    called: state.called,
    timeouts: state.timeouts,
    scores: state.scores,
    round: state.round,
    winner: state.winner,
    // The remaining cards no longer affect play, so they are safe to reveal on the result screen.
    revealed: finished ? state.hands.map((hand, other) => (other === seat ? [] : hand)) : null,
  };
}
