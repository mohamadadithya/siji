import qrcode from 'qrcode-generator';

// One SVG path with a 1×1 square per dark module.
export function qrPath(text: string): { size: number; path: string } {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
    }
  }
  return { size, path };
}

// The Wi-Fi QR that phone cameras offer to join. Special characters in the name and password
// are escaped with a backslash.
export function wifiQrText(name: string, password: string | null, security = 'WPA'): string {
  const escape = (text: string) => text.replace(/[\\;,:"]/g, '\\$&');
  if (password === null) return `WIFI:T:nopass;S:${escape(name)};;`;
  return `WIFI:T:${security};S:${escape(name)};P:${escape(password)};;`;
}
