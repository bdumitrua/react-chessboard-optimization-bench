import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// One page per bug, at bugs/<slug>/; src/bugs/catalog.ts lists the same slugs.
export const BUG_PAGES = ['b4', 'b11', 'b2', 'b9', 'b10', 'b8', 'b5', 'b12', 'b3', 'b1', 'r1', 'r2'];

// Extra host names the dev server and the preview answer to, comma-separated: ALLOWED_HOSTS in .env.local, which is not in git.
const allowedHosts = loadEnv('', '.', 'ALLOWED_').ALLOWED_HOSTS?.split(',');

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { allowedHosts },
  preview: { allowedHosts },
  build: {
    rollupOptions: {
      input: {
        home: 'index.html',
        benchmark: 'bench/index.html',
        counts: 'counts/index.html',
        bugs: 'bugs/index.html',
        ...Object.fromEntries(BUG_PAGES.map((slug) => [`bug-${slug}`, `bugs/${slug}/index.html`])),
      },
    },
  },
});
