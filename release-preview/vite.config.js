import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [{
    name: 'serve-static-docc-directories',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const [path, query] = (request.url ?? '').split(/(?=\?)/, 2);
        if (/^\/reference\/?$/.test(path) || /^\/reference\/(?:documentation|tutorials)(?:\/[^/.]+)*\/?$/.test(path)) {
          request.url = path.replace(/\/$/, '') + '/index.html' + (query ?? '');
        }
        next();
      });
    },
  }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/remotion/') || id.includes('/node_modules/@remotion/')) return 'remotion';
        },
      },
    },
  },
});
