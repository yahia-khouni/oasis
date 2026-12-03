import { defineConfig } from 'vite';

// base './' : relative URLs, so the same build works on GitHub Pages (/oasis/)
// and at the root of the dRAMe Docker image.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    cssCodeSplit: true,
  },
});
