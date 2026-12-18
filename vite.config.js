import { defineConfig } from 'vite';

// base './' so the built site works from any path (GitHub Pages, a file share, etc.)
export default defineConfig({ base: './', server: { host: true } });
