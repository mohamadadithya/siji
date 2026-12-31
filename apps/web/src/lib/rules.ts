import {
  canTeamUp,
  defaultRules,
  hasDares,
  isCounting,
  isRefusing,
  type Rules,
} from '@siji/engine';
import { strings } from '../strings';

// +4 on a +2 is a stacking rule, so it only counts while stacking is on. Teams need the right
// number of players, a dare needs a jury without a side, and only a match of one round has a
// match time. Siji Ngitung has no action or wild cards, and with two players its rounds bring few
// points, so only the lowest target fits. Siji Nolak has no hands to fill, and its rounds bring too
// few points for a target; teams and a match time are left out of it as well.
export function finalRules(rules: Rules, players: number): Rules {
  const refusing = isRefusing(rules);
  const teams = rules.teams && canTeamUp(players) && !refusing;
  const siji = rules.game === 'siji';
  const match = refusing && rules.match === 'points' ? 'one' : rules.match;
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
    handSize: refusing ? defaultRules.handSize : rules.handSize,
    callPenalty: refusing ? defaultRules.callPenalty : rules.callPenalty,
    duration: match === 'one' && !refusing ? rules.duration : 0,
  };
}

// Dares and punishments need people to do and judge them, and bots do not play in teams.
export const botRules = (rules: Rules, players: number): Rules =>
  finalRules({ ...rules, teams: false, dare: 'off', punishment: false, adult: false }, players);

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
    rules.adult ? summary.adult : null,
    rules.match === 'points' ? summary.points(rules.pointsTarget) : summary.match[rules.match],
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
