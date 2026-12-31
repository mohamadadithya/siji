import { canTeamUp, defaultRules, hasDares, isCounting, type Rules } from '@siji/engine';
import { strings } from '../strings';

// +4 on a +2 is a stacking rule, so it only counts while stacking is on. Teams need the right
// number of players, a dare needs a jury without a side, and only a match of one round has a
// match time. Siji Ngitung has no action or wild cards, and with two players its rounds bring few
// points, so only the lowest target fits.
export function finalRules(rules: Rules, players: number): Rules {
  const teams = rules.teams && canTeamUp(players);
  const counting = isCounting(rules);
  return {
    ...rules,
    teams,
    dare: hasDares({ ...rules, teams }) ? rules.dare : 'off',
    stack: rules.stack && !counting,
    wild4OnDraw2: rules.stack && rules.wild4OnDraw2 && !counting,
    challenge: rules.challenge && !counting,
    drawUntil: rules.drawUntil && !counting,
    sevenZero: rules.sevenZero && !counting,
    pointsTarget: counting && players === 2 ? 200 : rules.pointsTarget,
    duration: rules.match === 'one' ? rules.duration : 0,
  };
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
  const { dare = 'off', juryTime = defaultRules.juryTime } = rules;
  const juryNote =
    dare === 'off' || juryTime === defaultRules.juryTime ? null : summary.juryTime(juryTime);
  const parts = [
    isCounting(rules) ? summary.counting : null,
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
