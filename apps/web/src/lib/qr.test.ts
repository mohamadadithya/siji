import { expect, test } from 'vitest';
import { qrPath, wifiQrText } from './qr';

test('a room link becomes a square QR path', () => {
  const { size, path } = qrPath('https://siji.test/?room=K7QFM');
  expect(size).toBeGreaterThanOrEqual(21);
  expect((size - 17) % 4).toBe(0); // QR versions grow by 4 modules
  expect(path).toMatch(/^M0 0h1v1h-1z/); // the top-left finder pattern is dark
});

test('the Wi-Fi QR text escapes special characters', () => {
  expect(wifiQrText('AndroidShare_1234', 'abc;d:e')).toBe(
    'WIFI:T:WPA;S:AndroidShare_1234;P:abc\\;d\\:e;;',
  );
  expect(wifiQrText('a"b,c\\', 'x', 'SAE')).toBe('WIFI:T:SAE;S:a\\"b\\,c\\\\;P:x;;');
  expect(wifiQrText('Open', null)).toBe('WIFI:T:nopass;S:Open;;');
});
