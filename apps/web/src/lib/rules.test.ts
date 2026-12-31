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
