import {defineConfig} from 'vite';
import {resolve} from 'node:path';
// Builds into ../3d, which GitHub Pages serves at /kingdom-defense/3d/
export default defineConfig({
  base: './',
  build: {
    outDir: '../3d', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 2000,
    rollupOptions: {input: {main: resolve(__dirname, 'index.html'), rigtest: resolve(__dirname, 'rig-test.html'), glbtest: resolve(__dirname, 'glb-test.html')}},
  },
});
