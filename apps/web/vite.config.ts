import { readFileSync } from 'node:fs';
import type { ClientRequest } from 'node:http';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin, type ProxyOptions } from 'vite';
import { cardSvg } from './src/cards/svg';
import { strings } from './src/strings';

// In development the room Worker runs on its own port; the proxy keeps everything same-origin.
const room = 'http://localhost:8787';

// `vite preview` serves the browser tests, whose many players all come from one address. Each
// connection gets an address of its own, so the room's limits per address do not turn them away.
const fromItsOwnAddress: ProxyOptions = {
  target: room,
  ws: true,
  configure(proxy) {
    const setAddress = (request: ClientRequest) => {
      const part = () => Math.floor(Math.random() * 256);
      request.setHeader('CF-Connecting-IP', `10.${part()}.${part()}.${part()}`);
    };
    proxy.on('proxyReq', setAddress);
    proxy.on('proxyReqWs', setAddress);
  },
};

// The site's title, description, icon and link preview. The text comes from strings.ts and the
// icon from the card art, so neither has a second copy. Link previews need an absolute image
// address: set SITE_URL (for example https://siji.example) when building for the public site.
function site(): Plugin {
  const icon = cardSvg('koral', '1');
  const tokens = readFileSync(new URL('./src/tokens.css', import.meta.url), 'utf8');
  const wall = /--warung:\s*(#[0-9a-f]{6})/i.exec(tokens)?.[1] ?? '';
  const values: Record<string, string> = {
    '%TITLE%': strings.title,
    '%DESCRIPTION%': strings.tagline,
    '%SHARE_TITLE%': strings.share.title,
    '%SHARE_DESCRIPTION%': strings.share.description,
    '%THEME_COLOR%': wall,
    '%SITE_URL%': process.env.SITE_URL ?? '',
  };
  return {
    name: 'siji-site',
    configureServer(server) {
      server.middlewares.use('/favicon.svg', (_request, response) => {
        response.setHeader('content-type', 'image/svg+xml');
        response.end(icon);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'favicon.svg', source: icon });
    },
    transformIndexHtml: (html) =>
      Object.entries(values).reduce((page, [key, value]) => page.replaceAll(key, value), html),
  };
}

export default defineConfig({
  plugins: [svelte(), site()],
  server: {
    proxy: {
      '/api': room,
      '/parties': { target: room, ws: true },
    },
  },
  preview: { proxy: { '/api': fromItsOwnAddress, '/parties': fromItsOwnAddress } },
});
