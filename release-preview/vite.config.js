import { defineConfig } from 'vite';

export default defineConfig({
  resolve: { dedupe: ['highlight.js'] },
  optimizeDeps: { include: ['three/addons/loaders/GLTFLoader.js', 'three/addons/environments/RoomEnvironment.js'] },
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
      input: ['index.html', 'adascript.html'],
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/remotion/') || id.includes('/node_modules/@remotion/player/')) return 'remotion';
        },
      },
    },
  },
});
