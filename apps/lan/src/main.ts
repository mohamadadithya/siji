// `pnpm lan`: start the offline server and print where the phones should go.
import { strings } from '@siji/web/strings';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-generator';
import { startLanServer } from './server';

const text = strings.lan;
const port = Number(process.env.PORT ?? 3000);
const webRoot = fileURLToPath(new URL('../../web/dist', import.meta.url));

// The laptop's address on the Wi-Fi or hotspot: the first private IPv4 address.
function networkAddress() {
  const addresses = Object.values(networkInterfaces()).flat();
  const lan = addresses.find((entry) => entry && entry.family === 'IPv4' && !entry.internal);
  return lan?.address ?? null;
}

// Two rows of modules per line with half blocks. Light modules are drawn, so the code reads as
// dark on light on the usual dark terminal; phone cameras read either way round.
function terminalQr(link: string) {
  const qr = qrcode(0, 'L');
  qr.addData(link);
  qr.make();
  const size = qr.getModuleCount();
  const light = (row: number, col: number) =>
    row < 0 || col < 0 || row >= size || col >= size || !qr.isDark(row, col);
  const lines: string[] = [];
  for (let row = -2; row < size + 2; row += 2) {
    let line = '';
    for (let col = -2; col < size + 2; col++) {
      const top = light(row, col);
      const bottom = light(row + 1, col);
      if (top && bottom) line += '█';
      else if (top) line += '▀';
      else if (bottom) line += '▄';
      else line += ' ';
    }
    lines.push(line);
  }
  return lines.join('\n');
}

if (!existsSync(`${webRoot}/index.html`)) {
  console.error(text.noBuild);
  process.exit(1);
}

const address = networkAddress();
const publicHost = address ? `${address}:${port}` : undefined;
await startLanServer({ port, webRoot, publicHost });

const link = `http://${publicHost ?? `localhost:${port}`}`;
console.log(`\n${text.running}\n`);
console.log(address ? text.open : text.noNetwork);
console.log(`\n  ${link}\n`);
if (address) console.log(`${text.scan}\n\n${terminalQr(link)}\n`);
console.log(text.stop);
