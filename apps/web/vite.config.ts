import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

// In development the room Worker runs on its own port; the proxy keeps everything same-origin.
const room = 'http://localhost:8787';

export default defineConfig({
  plugins: [svelte()],
  server: {
    proxy: {
      '/api': room,
      '/parties': { target: room, ws: true },
    },
  },
});
