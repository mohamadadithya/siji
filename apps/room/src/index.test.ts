import { expect, test } from 'vitest';
import worker from './index';

test('unknown path responds with 404', async () => {
  const response = await worker.fetch();
  expect(response.status).toBe(404);
});
