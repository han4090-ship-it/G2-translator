import { defineConfig } from 'vite'

export default defineConfig({
  // Relative asset paths so the built app works from any folder / host path
  // (GitHub Pages subpath, Cloudflare Pages, inside the Even app bundle).
  base: './',
  server: { host: true, port: 5173 },
  build: { target: 'esnext' },
  test: { environment: 'node' },
} as never)
