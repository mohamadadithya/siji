// Writes the Android resources that have their source in the web app: res/values/strings.xml
// from the texts of apps/web/src/strings.ts, res/values/colors.xml from apps/web/src/tokens.css,
// and the character of the launcher icon from apps/web/src/cards/snacks.ts.
// Usage: tsx resources.ts <res folder>, which has the folders values and drawable
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { snackParts } from '../web/src/cards/snacks';
import { strings } from '../web/src/strings';

const folder = process.argv[2];
if (!folder) throw new Error('Usage: tsx resources.ts <res folder>');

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
  join(folder, 'values/strings.xml'),
  xml(
    // The notification's button has the same text as the one on the page.
    Object.entries({ ...strings.android, stop: strings.host.stop }).map(
      ([name, text]) => `  <string name="${name}">${escape(text)}</string>`,
    ),
  ),
);
writeFileSync(
  join(folder, 'values/colors.xml'),
  xml(
    ['warung', 'ink', 'kunyit', 'terpal', 'white'].map(
      (name) => `  <color name="${name}">${token(name)}</color>`,
    ),
  ),
);

// The tumpeng, between the awning and the counter of ic_launcher_background.xml.
const place = { x: 54, y: 60.5, size: 18 };
const paint = (color: string) => (color === 'none' ? '#00000000' : color);
const paths = snackParts('koral', 'happy', place).map(
  ({ d, f, s, sw }) =>
    `    <path android:pathData="${d}" android:fillColor="${paint(f)}" android:strokeColor="${paint(s)}" android:strokeWidth="${sw}" android:strokeLineCap="round" android:strokeLineJoin="round" />`,
);
writeFileSync(
  join(folder, 'drawable/ic_launcher_foreground.xml'),
  `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
  <group android:translateX="${place.x}" android:translateY="${place.y}" android:scaleX="${place.size}" android:scaleY="${place.size}">
${paths.join('\n')}
  </group>
</vector>
`,
);
