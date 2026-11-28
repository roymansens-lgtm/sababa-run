import { defineConfig } from 'vite';

// base './' keeps every asset path relative, so the built folder works from any sub-folder on a host.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
