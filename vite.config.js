import { defineConfig } from 'vite';

// Relative paths so the build works from any folder (GitHub Pages, a local
// server, or an embedded preview). Fonts are inlined into the stylesheet; pictures and the
// hero parts stay files of their own, so a world is only downloaded when it is needed.
export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/assets/worlds/**', '**/lab/**', '**/shots/**', '**/tools/**'] } },
  build: {
    target: 'es2020',
    assetsInlineLimit: (file, data) => !/\.(webp|bin)$/.test(file) && data.length < 200000,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: { entryFileNames: 'app.js', chunkFileNames: 'chunk-[name].js', assetFileNames: '[name][extname]' },
    },
  },
});
