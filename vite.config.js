import { defineConfig } from 'vite';

// base './' — собранную игру (dist/) можно открыть из любой папки/хостинга
export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  build: { chunkSizeWarningLimit: 2000 },
});
