import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Single inlined index.html + public/data/bank.js (classic script) so the app
// opens straight from the file system as well as from any static host.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true })],
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000 },
});
