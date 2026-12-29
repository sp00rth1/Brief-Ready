import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backend = 'http://127.0.0.1:8000';
const proxy = { '/analyze': backend, '/health': backend, '/fx': backend };

// Writes the built file list into dist/sw.js so the app shell opens offline
function offlineShell() {
  let files = [];
  return {
    name: 'offline-shell',
    apply: 'build',
    writeBundle(_options, bundle) {
      files = Object.keys(bundle).map((f) => `/${f}`);
    },
    closeBundle() {
      const sw = resolve('dist/sw.js');
      const shell = [...new Set(['/', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', ...files])]
        .filter((f) => f !== '/index.html');
      const version = createHash('sha1').update(shell.join()).digest('hex').slice(0, 8);
      writeFileSync(
        sw,
        readFileSync(sw, 'utf8')
          .replace('__VERSION__', version)
          .replace('self.__SHELL__', JSON.stringify(shell))
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineShell()],
  server: { port: 5173, proxy },
  preview: { proxy },
});
