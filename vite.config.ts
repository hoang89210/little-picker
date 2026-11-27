import fs from 'node:fs';
import path from 'node:path';
import {defineConfig, type Plugin} from 'vite';
import react from '@vitejs/plugin-react';

function copyRuntimeAssets(): Plugin {
  let outDir = 'dist';
  let root = '.';
  return {
    name: 'copy-runtime-assets',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const src = path.resolve(root, 'assets');
      if (fs.existsSync(src)) {
        fs.cpSync(src, path.join(outDir, 'assets'), {recursive: true});
      }
    },
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [react(), copyRuntimeAssets()],
  build: {
    outDir: 'dist',
    assetsDir: 'bundle',
    chunkSizeWarningLimit: 2000,
  },
  server: {host: true, port: 5176},
  preview: {host: true, port: 5176},
});
