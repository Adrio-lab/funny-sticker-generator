import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  // `npm run dev` + `npx wrangler dev` (port 8787): the page talks to the local Worker as it would in production
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
