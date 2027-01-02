import { defaultRules, type Rules } from '@siji/engine';
import { expect, test } from 'vitest';
import { finalRules, rulesSummary } from './rules';

const rules: Rules = { ...defaultRules, dare: 'remote' };

test('WANI! cards work with any number of players, but not with teams', () => {
  expect(finalRules(rules, 3).dare).toBe('remote');
  expect(finalRules(rules, 2).dare).toBe('remote');
  expect(finalRules({ ...rules, teams: true }, 4).dare).toBe('off');
  // Teams do not count for five players, so the dares stay.
  expect(finalRules({ ...rules, teams: true }, 5)).toMatchObject({ teams: false, dare: 'remote' });
});

test('Siji Ngitung goes without the rules about action and wild cards', () => {
  const all = {
    stack: true,
    wild4OnDraw2: true,
    challenge: true,
    drawUntil: true,
    sevenZero: true,
  };
  const chosen: Rules = { ...rules, ...all, game: 'ngitung', punishment: true, pointsTarget: 500 };
  const final = finalRules(chosen, 4);
  expect(final).toMatchObject({ dare: 'off', punishment: true, pointsTarget: 500 });
  for (const rule of Object.keys(all)) expect(final).toHaveProperty(rule, false);
  expect(finalRules(chosen, 2).pointsTarget).toBe(200);
  expect(finalRules({ ...chosen, game: 'siji' }, 2)).toMatchObject({ ...all, pointsTarget: 500 });
  expect(rulesSummary(final)).toMatch(/^Siji Ngitung, /);
});

test.each([
  ['nolak', 'Siji Nolak'],
  ['sijido', 'Siji-do'],
  ['juragan', 'Siji Juragan'],
] as const)('%s keeps only the punishment, the turn timer and rounds', (game, name) => {
  const chosen: Rules = {
    ...rules,
    game,
    match: 'points',
    teams: true,
    stack: true,
    handSize: 10,
    callPenalty: 4,
    duration: 5,
    punishment: true,
    timer: 20,
  };
  const final = finalRules(chosen, 4);
  expect(final).toEqual({ ...defaultRules, game, punishment: true, timer: 20 });
  // Siji Juragan goes on until one player is left.
  const rounds = game === 'juragan' ? 'one' : 'bestOf3';
  expect(finalRules({ ...chosen, match: 'bestOf3' }, 4).match).toBe(rounds);
  expect(rulesSummary(final).startsWith(`${name}, `)).toBe(true);
});

test('the summary of Siji Juragan names its ending, in place of the rounds', () => {
  const summary = rulesSummary(finalRules({ ...defaultRules, game: 'juragan' }, 3));
  expect(summary).toMatch(/^Siji Juragan, sampai tinggal satu juragan, /);
  expect(summary).not.toMatch(/ronde|menang 2/);
});

test('only the summary of Siji-do names the size of the board', () => {
  const near = { ...defaultRules, board: 'near' } as const;
  expect(rulesSummary({ ...near, game: 'sijido' })).toMatch(/^Siji-do, jarak dekat, /);
  expect(rulesSummary(near)).not.toContain('jarak');
});

test('the summary names the kind of WANI! cards, and nothing without them', () => {
  expect(rulesSummary(rules)).toContain('kartu WANI! jarak jauh');
  expect(rulesSummary(defaultRules)).not.toContain('WANI!');
});

test('the summary names the version for adults, and a jury time other than the usual one', () => {
  expect(rulesSummary({ ...rules, adult: true })).toContain('versi 18+');
  expect(rulesSummary({ ...rules, juryTime: 120 })).toContain('juri menilai 2 menit');
  expect(rulesSummary(rules)).not.toMatch(/18\+|juri/);
  expect(rulesSummary({ ...defaultRules, juryTime: 120 })).not.toContain('juri');
});
