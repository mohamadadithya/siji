import type { GameState, PlayerView, Seat, SpectatorView, TableView } from './types';

const finished = (state: GameState) => state.phase === 'roundOver' || state.phase === 'matchOver';

function tableView(state: GameState): TableView {
  return {
    rev: state.rev,
    rules: state.rules,
    phase: state.phase,
    pausedFrom: state.pausedFrom,
    turn: state.turn,
    direction: state.direction,
    activeColor: state.activeColor,
    handCounts: state.hands.map((hand) => hand.length),
    out: state.out,
    teams: state.teams,
    drawCount: state.drawPile.length,
    topCard: state.discard.at(-1) ?? null,
    pending: state.pending && {
      kind: state.pending.kind,
      total: state.pending.total,
      from: state.pending.from,
      canChallenge: state.pending.canChallenge,
    },
    // Absent from a room saved before the rule existed.
    dare: state.dare
      ? {
          challenge: state.dare.challenge,
          from: state.dare.from,
          voted: state.dare.votes.map((vote) => vote !== null),
        }
      : null,
    judge: state.judge ?? null,
    shelf: state.shelf ?? [],
    owed: state.owed ?? 0,
    drew: state.drew ?? false,
    plates: state.plates ?? [],
    taken: state.taken ?? state.hands.map(() => []),
    tea: state.tea ?? state.hands.map(() => 0),
    shouted: state.shouted ?? state.hands.map(() => false),
    forced: state.forced ?? false,
    race: state.race ?? null,
    market: state.market ?? null,
    catchable: state.catchable,
    called: state.called,
    timeouts: state.timeouts,
    timeUp: state.timeUp,
    scores: state.scores,
    round: state.round,
    winner: state.winner,
    punishments: state.punishments,
  };
}

export function viewFor(state: GameState, seat: Seat): PlayerView {
  return {
    ...tableView(state),
    seat,
    hand: state.hands[seat] ?? [],
    drawnCardId: state.turn === seat ? state.drawnCardId : null,
    // The remaining cards no longer affect play, so they are safe to reveal on the result screen.
    revealed: finished(state)
      ? state.hands.map((hand, other) => (other === seat ? [] : hand))
      : null,
  };
}

export function spectatorView(state: GameState): SpectatorView {
  return { ...tableView(state), revealed: finished(state) ? state.hands : null };
}
