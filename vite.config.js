import { defineConfig } from 'vite';

// base './' : relative URLs, so the same build works on GitHub Pages (/oasis/)
// and at the root of the dRAMe Docker image.
// Lists every built file in precache.json, used by the service worker for "Préparer la sortie".
function precacheList() {
  return {
    name: 'oasis-precache-list',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = ['index.html', ...Object.keys(bundle).filter((f) => f !== 'index.html' && !f.endsWith('.map'))];
      this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify({ v: Date.now(), files }) });
    },
  };
}

export default defineConfig({
  plugins: [precacheList()],
  base: './',
  build: {
    target: 'es2022',
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    cssCodeSplit: true,
  },
});
