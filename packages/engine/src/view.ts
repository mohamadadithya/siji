import type { GameState, PlayerView, Seat } from './types';

export function viewFor(state: GameState, seat: Seat): PlayerView {
  const opponent = seat === 0 ? 1 : 0;
  const finished = state.phase === 'roundOver' || state.phase === 'matchOver';
  return {
    rev: state.rev,
    rules: state.rules,
    phase: state.phase,
    pausedFrom: state.pausedFrom,
    seat,
    turn: state.turn,
    activeColor: state.activeColor,
    hand: state.hands[seat],
    opponentCount: state.hands[opponent].length,
    drawCount: state.drawPile.length,
    topCard: state.discard.at(-1) ?? null,
    drawnCardId: state.turn === seat ? state.drawnCardId : null,
    pending: state.pending && {
      kind: state.pending.kind,
      total: state.pending.total,
      canChallenge: state.pending.canChallenge,
    },
    catchable: state.catchable,
    called: state.called,
    timeouts: state.timeouts,
    scores: state.scores,
    round: state.round,
    winner: state.winner,
    // The remaining cards no longer affect play, so they are safe to reveal on the result screen.
    revealed: finished ? state.hands[opponent] : null,
  };
}
