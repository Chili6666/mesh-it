import { defineConfig } from 'vite';

// Static, fully client-side build. Output to dist/ is deployable to any static host.
// `base: './'` keeps asset URLs relative so the bundle works from any sub-path.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: true,
  },
});
