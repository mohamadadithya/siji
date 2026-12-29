import { expect, test } from 'vitest';
import { qrPath } from './qr';

test('a room link becomes a square QR path', () => {
  const { size, path } = qrPath('https://siji.test/?room=K7QFM');
  expect(size).toBeGreaterThanOrEqual(21);
  expect((size - 17) % 4).toBe(0); // QR versions grow by 4 modules
  expect(path).toMatch(/^M0 0h1v1h-1z/); // the top-left finder pattern is dark
});
