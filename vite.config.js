import { defineConfig } from 'vite';

// base './' so the built site works from any path (GitHub Pages, a file share, etc.)
export default defineConfig({ base: './',
  build: { target: 'es2022' }, server: { host: true } });
