import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ isSsrBuild }) => ({
  base: '/',
  publicDir: 'public',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@data': fileURLToPath(new URL('./data', import.meta.url)),
    },
  },
  json: {
    namedExports: false,
    stringify: true,
  },
  ssr: {
    noExternal: [],
  },
  ...(isSsrBuild
    ? {}
    : {
        server: {
          proxy: {
            '/api': 'http://127.0.0.1:4174',
          },
        },
        preview: {
          proxy: {
            '/api': 'http://127.0.0.1:4174',
          },
        },
        build: {
          rollupOptions: {
            output: {
              manualChunks: {
                react: ['react', 'react-dom'],
              },
            },
          },
        },
      }),
}));
