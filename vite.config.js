import { defineConfig } from 'vite';
import { gzipSync } from 'node:zlib';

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

// EROOM: the gzip size of every built file, inlined in index.html. The counter counts each file at
// this weight whether it comes from the network, the HTTP cache or the service worker (which hands
// files back uncompressed), so a page always weighs the same and the cache never makes it "free".
function sizeTable() {
  return {
    name: 'oasis-size-table',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const sizes = {};
        for (const [file, out] of Object.entries(ctx.bundle)) {
          const src = out.type === 'chunk' ? out.code : out.source;
          if (src == null || file.endsWith('.html')) continue;
          sizes[file.split('/').pop()] = gzipSync(typeof src === 'string' ? Buffer.from(src) : Buffer.from(src)).length;
        }
        return html.replace('</head>', `<script type="application/json" id="oasis-sizes">${JSON.stringify(sizes)}</script>
</head>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [precacheList(), sizeTable()],
  base: './',
  build: {
    target: 'es2022',
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    cssCodeSplit: true,
  },
});
