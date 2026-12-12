import { defineConfig } from 'vite';

export default defineConfig({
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
