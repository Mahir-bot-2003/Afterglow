import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.scdn.co https://mosaic.scdn.co https://*.spotifycdn.com https://*.scdn.co https://*.mzstatic.com https://*.dzcdn.net",
  "font-src 'self' data:",
  "connect-src 'self' https://api.spotify.com https://accounts.spotify.com https://lrclib.net https://itunes.apple.com",
  "media-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ');

export default defineConfig(({ mode }) => {
  // Load non-secret environment values for the renderer build.
  loadEnv(mode, process.cwd(), 'AFTERGLOW_');
  const isWebDeploy = Boolean(process.env.VERCEL || process.env.AFTERGLOW_WEB);

  return {
    base: isWebDeploy ? '/' : './',
    plugins: [
      react(),
      {
        name: 'afterglow-csp',
        transformIndexHtml(html, ctx) {
          if (ctx.server) return html;
          return html.replace(
            '</head>',
            `    <meta http-equiv="Content-Security-Policy" content="${CSP}" />\n  </head>`
          );
        }
      }
    ],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'chrome130',
      sourcemap: false,
      cssCodeSplit: false
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
      exclude: ['tests/e2e/**'],
      css: false
    }
  };
});
