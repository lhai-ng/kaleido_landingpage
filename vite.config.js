import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Lets index.html pull in section partials:  <!-- @include sections/hero.html -->
function htmlIncludes() {
  const re = /<!--\s*@include\s+([\w./-]+)\s*-->/g;
  const expand = (html, depth = 0) =>
    depth > 5 ? html : html.replace(re, (_, file) => expand(readFileSync(resolve(__dirname, 'src', file), 'utf8'), depth + 1));
  return {
    name: 'html-includes',
    transformIndexHtml: { order: 'pre', handler: (html) => expand(html) },
    handleHotUpdate({ file, server }) {
      if (file.endsWith('.html')) server.ws.send({ type: 'full-reload' });
    },
  };
}

export default defineConfig({
  plugins: [htmlIncludes()],
  build: {
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), viewer: resolve(__dirname, 'viewer.html') },
    },
  },
});
