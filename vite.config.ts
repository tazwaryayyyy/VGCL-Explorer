import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const strictLocal = process.env.VITE_STRICT_LOCAL === '1';

const ALLOWED_PREVIEW_HOSTS = [
  'localhost',
  '127.0.0.1',
  'ais-dev-u5stct6kim4v5vgekhu56k-899629569513.asia-east1.run.app',
  'ais-pre-u5stct6kim4v5vgekhu56k-899629569513.asia-east1.run.app',
];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: strictLocal
    ? {
        host: '127.0.0.1',
        port: 3000,
      }
    : {
        // Explicit preview host allowlist (no wildcard subdomain matching).
        // Use `bun run dev:local` or VITE_STRICT_LOCAL=1 for strict localhost binding.
        host: '0.0.0.0',
        port: 3000,
        allowedHosts: ALLOWED_PREVIEW_HOSTS,
      },
  preview: {
    host: '127.0.0.1',
    port: 3000,
  },
});
