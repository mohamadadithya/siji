import { canTeamUp, defaultRules, hasDares, type Rules } from '@siji/engine';
import { strings } from '../strings';

// +4 on a +2 is a stacking rule, so it only counts while stacking is on. Teams need the right
// number of players, a dare needs a jury without a side, and only a match of one round has a
// match time.
export function finalRules(rules: Rules, players: number): Rules {
  const teams = rules.teams && canTeamUp(players);
  return {
    ...rules,
    teams,
    dare: hasDares({ ...rules, teams }, players) ? rules.dare : 'off',
    wild4OnDraw2: rules.stack && rules.wild4OnDraw2,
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
  const parts = [
    rules.match === 'points' ? summary.points(rules.pointsTarget) : summary.match[rules.match],
    rules.duration ? summary.duration(rules.duration) : null,
    rules.handSize === defaultRules.handSize ? null : summary.handSize(rules.handSize),
    ...switches.filter((rule) => rules[rule]).map((rule) => summary[rule]),
    // Absent from a room made before the rule existed.
    summary.dare[rules.dare ?? 'off'],
    rules.callPenalty === defaultRules.callPenalty ? null : summary.callPenalty(rules.callPenalty),
    summary.timer(rules.timer),
  ].filter((part) => part !== null);
  return `${parts.join(', ')}.`;
}
