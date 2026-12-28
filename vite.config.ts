/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';

const OUTPUT = 'CUBO-MUERTO.html';

/**
 * Incrusta el JavaScript y el CSS dentro del HTML para que el juego sea un único
 * archivo que funciona con doble clic y sin internet.
 */
function singleFile(): Plugin {
  return {
    name: 'cubo-muerto-un-solo-archivo',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const page = Object.values(bundle).find((f) => f.fileName.endsWith('.html'));
      if (!page || page.type !== 'asset') throw new Error('No se generó el HTML');
      let html = String(page.source);
      let scripts = '';

      for (const file of Object.values(bundle)) {
        if (file === page) continue;
        if (file.type === 'chunk') {
          // Un "</script>" dentro del código cerraría la etiqueta antes de tiempo.
          scripts += `<script type="module">${file.code.replace(/<\/script/gi, '<\\/script')}</script>`;
        } else if (file.fileName.endsWith('.css')) {
          const css = String(file.source);
          html = html.replace(/<link[^>]+rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`);
        } else {
          throw new Error(`Recurso externo inesperado: ${file.fileName}`);
        }
        delete bundle[file.fileName];
      }

      html = html
        .replace(/<script[^>]*\ssrc="[^"]*"[^>]*><\/script>/g, '')
        .replace(/<link[^>]+rel="modulepreload"[^>]*>/g, '')
        .replace('</body>', () => `${scripts}</body>`);

      delete bundle[page.fileName];
      this.emitFile({ type: 'asset', fileName: OUTPUT, source: html });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [singleFile()],
  server: { port: 5317, strictPort: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    modulePreload: false,
    reportCompressedSize: false,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
