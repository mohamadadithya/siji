import { defaultRules, type Rules } from '@siji/engine';
import { expect, test } from 'vitest';
import { finalRules, rulesSummary } from './rules';

const rules: Rules = { ...defaultRules, dare: 'remote' };

test('WANI! cards need three players or more, and no teams', () => {
  expect(finalRules(rules, 3).dare).toBe('remote');
  expect(finalRules(rules, 2).dare).toBe('off');
  expect(finalRules({ ...rules, teams: true }, 4).dare).toBe('off');
  // Teams do not count for five players, so the dares stay.
  expect(finalRules({ ...rules, teams: true }, 5)).toMatchObject({ teams: false, dare: 'remote' });
});

test('the summary names the kind of WANI! cards, and nothing without them', () => {
  expect(rulesSummary(rules)).toContain('kartu WANI! jarak jauh');
  expect(rulesSummary(defaultRules)).not.toContain('WANI!');
});
