import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      {
        name: 'ibge-indicadores',
        resolveId(id) {
          if (id === 'virtual:municipios') return '\0' + id;
        },
        load(id) {
          if (id !== '\0virtual:municipios') return;
          // Only send the statistical columns to the dashboard, without map geometry.
          const dir = path.resolve(import.meta.dirname, 'public/municipios');
          const rows = fs.readdirSync(dir).filter(f => /^[A-Z]{2}\.json$/.test(f)).flatMap(file => {
            const source = path.join(dir, file);
            this.addWatchFile(source);
            const {features} = JSON.parse(fs.readFileSync(source, 'utf8'));
            return features.map(({properties: p}: {properties: Record<string, unknown>}) => ({
              uf: file.slice(0, 2), code: p.code, name: p.name, area: p.area ?? null,
              pop: p.pop ?? null, farms: p.farms ?? null, car: p.AREA_IMOVEL ?? null,
              pam: Array.from({length: 9}, (_, i) => p['pam' + (2015 + i)]),
            }));
          });
          return 'export default ' + JSON.stringify(rows);
        },
      },
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['offline.html', 'icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: '/',
          name: 'Terra CAR — Inteligência Territorial Aberta',
          short_name: 'Terra CAR',
          description: 'Plataforma Aberta de Inteligência Territorial e Democratização dos Dados do Cadastro Ambiental Rural.',
          theme_color: '#142D28',
          background_color: '#E8EAE2',
          display: 'standalone',
          orientation: 'any',
          lang: 'pt-BR',
          start_url: '/',
          scope: '/',
          categories: ['government', 'education', 'utilities', 'navigation'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          importScripts: ['/migrate-catalog-v2.js'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              // Only cache public Terra CAR read-only catalog/reference APIs; never restricted endpoints
              urlPattern: /\/api\/v1\/(sources|datasets|territories|indicators|narratives|knowledge|metadata)/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'terracar-public-api-v2',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 6,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-stylesheets',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-webfonts',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'three', 'gsap', 'maplibre-gl'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/three')) return 'three';
            if (id.includes('node_modules/maplibre-gl')) return 'maplibre';
            if (id.includes('node_modules/echarts')) return 'echarts';
            if (id.includes('node_modules/d3')) return 'd3';
            return undefined;
          },
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
