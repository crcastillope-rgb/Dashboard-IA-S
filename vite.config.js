// Vite arma la página. En `npm run build`, vite-plugin-singlefile mete todo (HTML, estilos, código, letra,
// los JSON de data/) en un solo archivo que funciona sin internet ni servidor.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const TEMAS = path.join(RAIZ, 'data', 'topics');

/** En `npm run dev`: si agregas, cambias o borras un JSON en data/topics, la página se recarga sola. */
function vigilarTemas() {
  return {
    name: 'vigilar-temas',
    apply: 'serve',
    configureServer(server) {
      server.watcher.add(TEMAS);
      const alCambiar = (archivo) => {
        if (!path.resolve(archivo).startsWith(TEMAS) || !archivo.endsWith('.json')) return;
        const env = server.environments?.client;
        const grafo = env?.moduleGraph || server.moduleGraph;
        for (const m of grafo.getModulesByFile(path.join(RAIZ, 'src', 'datos.ts')) || []) grafo.invalidateModule(m);
        (env?.hot || server.hot || server.ws).send({ type: 'full-reload' });
        server.config.logger.info(`  temas: ${path.basename(archivo)}, recargando`, { timestamp: true });
      };
      server.watcher.on('add', alCambiar);
      server.watcher.on('unlink', alCambiar);
    },
  };
}

export default defineConfig({
  root: 'src',
  base: './',
  publicDir: false,
  plugins: [vigilarTemas(), viteSingleFile({ removeViteModuleLoader: true })],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  server: {
    open: true,
    fs: { allow: ['..'] }, // permite leer ../data desde src/
  },
  build: {
    outDir: '../dist',
    emptyOutDir: false,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 5000,
    // Navegadores de 2024 en adelante: Chrome y Edge 123, Safari 17.5, Firefox 125.
    target: ['chrome123', 'edge123', 'safari17.5', 'firefox125'],
    cssMinify: 'lightningcss',
  },
});
