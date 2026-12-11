import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const strictLocal = process.env.VITE_STRICT_LOCAL === '1';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: strictLocal
    ? {
        host: '127.0.0.1',
        port: 3000,
      }
    : {
        // Port 3000 on 0.0.0.0 is required by the hosted preview environment;
        // set VITE_STRICT_LOCAL=1 for strict localhost-only binding.
        host: '0.0.0.0',
        port: 3000,
        allowedHosts: ['.run.app', 'localhost', '127.0.0.1'],
      },
  preview: {
    host: '127.0.0.1',
    port: 3000,
  },
});
