import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * Dev-сервер проксирует API на локальный NestJS, поэтому фронт всегда
 * обращается к относительному `/api/v1/...` — как и в production за nginx.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
