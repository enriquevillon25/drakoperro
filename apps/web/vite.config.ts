import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';
import { Agent } from 'node:https';

export default defineConfig(({ command }) => {
  const configPath = fileURLToPath(new URL('../api/.env.local', import.meta.url));
  const environment = existsSync(configPath) ? parseEnv(readFileSync(configPath, 'utf8')) : {};
  const keyPath = environment.DRAKO_TLS_KEY_FILE;
  const certPath = environment.DRAKO_TLS_CERT_FILE;
  const caPath = environment.DRAKO_SMTP_CA_FILE;
  const https =
    keyPath && certPath ? { key: readFileSync(keyPath), cert: readFileSync(certPath) } : undefined;
  if (command === 'serve' && !https)
    throw new Error('Prepara HTTPS local con npm run dev:setup antes de iniciar la web.');
  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      ...(https ? { https } : {}),
      proxy: {
        '/api': {
          target: `https://127.0.0.1:${environment.DRAKO_API_PORT ?? '3001'}`,
          changeOrigin: false,
          secure: true,
          ...(caPath ? { agent: new Agent({ ca: readFileSync(caPath) }) } : {}),
        },
      },
    },
    resolve: {
      alias: { 'react-native': 'react-native-web' },
      dedupe: ['react', 'react-dom', '@tamagui/core'],
      extensions: [
        '.web.tsx',
        '.web.ts',
        '.web.jsx',
        '.web.js',
        '.tsx',
        '.ts',
        '.jsx',
        '.js',
        '.json',
      ],
    },
    optimizeDeps: { rolldownOptions: { transform: { define: { 'process.env': '{}' } } } },
    define: { __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production') },
  };
});
