import {
  canTeamUp,
  defaultRules,
  hasDares,
  isCounting,
  isRacing,
  isRefusing,
  isTrading,
  type Rules,
} from '@siji/engine';
import { strings } from '../strings';

// The other games are played without cards in hand.
export const hasHands = (rules: Rules) =>
  !isRefusing(rules) && !isRacing(rules) && !isTrading(rules);

// Siji Juragan goes on until one player is left, and the other games without hands have no points.
function matchOf(rules: Rules): Rules['match'] {
  if (isTrading(rules)) return 'one';
  return !hasHands(rules) && rules.match === 'points' ? 'one' : rules.match;
}

// +4 on a +2 is a stacking rule, so it only counts while stacking is on. Teams need the right
// number of players, a dare needs a jury without a side, and only a match of one round has a
// match time. Siji Ngitung has no action or wild cards, and with two players its rounds bring few
// points, so only the lowest target fits. The games without hands have no cards to count for a
// target; teams and a match time are left out of them as well.
export function finalRules(rules: Rules, players: number): Rules {
  const hands = hasHands(rules);
  const teams = rules.teams && canTeamUp(players) && hands;
  const siji = rules.game === 'siji';
  const match = matchOf(rules);
  return {
    ...rules,
    match,
    teams,
    dare: hasDares({ ...rules, teams }) ? rules.dare : 'off',
    stack: rules.stack && siji,
    wild4OnDraw2: rules.stack && rules.wild4OnDraw2 && siji,
    challenge: rules.challenge && siji,
    drawUntil: rules.drawUntil && siji,
    sevenZero: rules.sevenZero && siji,
    pointsTarget: isCounting(rules) && players === 2 ? 200 : rules.pointsTarget,
    handSize: hands ? rules.handSize : defaultRules.handSize,
    callPenalty: hands ? rules.callPenalty : defaultRules.callPenalty,
    duration: match === 'one' && hands ? rules.duration : 0,
  };
}

// Dares and punishments need people to do and judge them, and bots do not play in teams.
export const botRules = (rules: Rules, players: number): Rules =>
  finalRules({ ...rules, teams: false, dare: 'off', punishment: false, adult: false }, players);

function lengthOf(rules: Rules): string {
  const summary = strings.rulesSummary;
  if (isTrading(rules)) return summary.lastStanding;
  if (rules.match === 'points') return summary.points(rules.pointsTarget);
  return summary.match[rules.match];
}

// One sentence for the lobby and the results. Choices left at their usual value are not listed.
export function rulesSummary(rules: Rules): string {
  const summary = strings.rulesSummary;
  const switches = [
    'teams',
    'stack',
    'wild4OnDraw2',
    'challenge',
    'drawUntil',
    'sevenZero',
    'punishment',
  ] as const;
  // Rooms made before a rule existed lack it.
  const { game = 'siji', dare = 'off', juryTime = defaultRules.juryTime } = rules;
  const juryNote =
    dare === 'off' || juryTime === defaultRules.juryTime ? null : summary.juryTime(juryTime);
  const parts = [
    game === 'siji' ? null : strings.games.names[game],
    isRacing(rules) ? summary.board[rules.board] : null,
    rules.adult ? summary.adult : null,
    lengthOf(rules),
    rules.duration ? summary.duration(rules.duration) : null,
    rules.handSize === defaultRules.handSize ? null : summary.handSize(rules.handSize),
    ...switches.filter((rule) => rules[rule]).map((rule) => summary[rule]),
    summary.dare[dare],
    juryNote,
    rules.callPenalty === defaultRules.callPenalty ? null : summary.callPenalty(rules.callPenalty),
    summary.timer(rules.timer),
  ].filter((part) => part !== null);
  return `${parts.join(', ')}.`;
}
