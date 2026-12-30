// Writes the Android resources that have their source in the web app: res/values/strings.xml
// from the `android` strings of apps/web/src/strings.ts, and res/values/colors.xml from
// apps/web/src/tokens.css. Usage: tsx resources.ts <values folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { strings } from '../web/src/strings';

const folder = process.argv[2];
if (!folder) throw new Error('Usage: tsx resources.ts <values folder>');

const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", "\\'")
    .replaceAll('"', '\\"');

const tokens = readFileSync(new URL('../web/src/tokens.css', import.meta.url), 'utf8');
function token(name: string) {
  const value = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens)?.[1];
  if (!value) throw new Error(`No color token --${name}`);
  return value;
}

const xml = (entries: string[]) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${entries.join('\n')}\n</resources>\n`;

writeFileSync(
  join(folder, 'strings.xml'),
  xml(
    Object.entries(strings.android).map(
      ([name, text]) => `  <string name="${name}">${escape(text)}</string>`,
    ),
  ),
);
writeFileSync(
  join(folder, 'colors.xml'),
  xml(['kunyit', 'ink'].map((name) => `  <color name="${name}">${token(name)}</color>`)),
);
