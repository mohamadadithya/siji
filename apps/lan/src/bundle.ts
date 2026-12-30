// `pnpm --filter @siji/lan bundle`: the room host as one script for a JavaScript sandbox
// (see sandbox.ts), written to dist/room-host.js.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

export const bundlePath = fileURLToPath(new URL('../dist/room-host.js', import.meta.url));

export async function bundleRoomHost({ write }: { write: boolean }) {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('sandbox.ts', import.meta.url))],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2022',
    platform: 'neutral',
    outfile: bundlePath,
    write,
  });
  return result.outputFiles?.[0]?.text ?? '';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await bundleRoomHost({ write: true });
  console.log(bundlePath);
}
