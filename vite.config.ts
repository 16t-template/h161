import { defineConfig, loadEnv, Plugin } from 'vite';
import { cpSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';

function sheetsApiPlugin(): Plugin {
  return {
    name: 'vite-plugin-google-sheets-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api')) {
          return next();
        }

        // Add compatibility helpers for Vercel serverless function signature
        if (!res.status) {
          (res as any).status = function (statusCode: number) {
            this.statusCode = statusCode;
            return this;
          };
        }
        if (!res.json) {
          (res as any).json = function (data: any) {
            this.setHeader('Content-Type', 'application/json');
            this.end(JSON.stringify(data));
            return this;
          };
        }

        const processRequest = async (rawBody: string) => {
          try {
            (req as any).body = rawBody ? JSON.parse(rawBody) : {};
          } catch {
            (req as any).body = rawBody;
          }

          try {
            const sheetsHandler = (await import('./api/sheets.js')).default;
            await sheetsHandler(req as any, res as any);
          } catch (err: any) {
            console.error('API middleware error:', err);
            if (!res.writableEnded) {
              res.statusCode = 500;
              res.end(JSON.stringify({ success: false, error: err.message }));
            }
          }
        };

        if (req.method === 'GET' || req.method === 'HEAD' || (req as any).readableEnded) {
          await processRequest('');
        } else {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            processRequest(body);
          });
        }
      });
    },
  };
}

const DEFAULT_API_BASE = 'https://h161.lamq616.workers.dev';

/**
 * `vite build --mode extension` → dist-extension/: the full ERP app (index.html)
 * plus the PassVault popup/background/content scripts from chrome-extension/,
 * with a manifest that lets the app call the deployed API.
 */
function browserExtensionPlugin(outDir: string, apiBase: string): Plugin {
  return {
    name: 'erp-browser-extension',
    apply: 'build',
    closeBundle() {
      const src = resolve(__dirname, 'chrome-extension');
      cpSync(src, outDir, {
        recursive: true,
        filter: (file) => !file.endsWith('README.md') && !file.endsWith('manifest.json'),
      });
      // Web-only PWA files are not used inside the extension.
      for (const f of ['sw.js', 'site.webmanifest']) {
        const p = resolve(outDir, f);
        if (existsSync(p)) rmSync(p);
      }

      const manifest = JSON.parse(readFileSync(resolve(src, 'manifest.json'), 'utf-8'));
      const apiOrigin = new URL(apiBase).origin;
      manifest.name = 'ERP H161 - Quản lý doanh nghiệp & PassVault';
      manifest.description =
        'Hệ thống ERP H161 chạy ngay trong trình duyệt, kèm PassVault quản lý mật khẩu & tự động điền.';
      manifest.permissions = Array.from(
        new Set([...(manifest.permissions || []), 'notifications', 'contextMenus']),
      );
      // Same as the website: clicking the toolbar icon opens the full ERP app in a tab
      // (handled in background.js); PassVault popup moves to the icon's right-click menu.
      if (manifest.action) {
        delete manifest.action.default_popup;
        manifest.action.default_title = 'Mở ERP H161';
      }
      manifest.host_permissions = Array.from(new Set([...(manifest.host_permissions || []), `${apiOrigin}/*`]));
      manifest.content_security_policy = {
        extension_pages: "script-src 'self'; object-src 'self'",
      };
      writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  if (mode === 'extension') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    const apiBase = env.VITE_API_BASE || DEFAULT_API_BASE;
    const outDir = resolve(__dirname, 'dist-extension');
    return {
      base: './',
      define: { 'import.meta.env.VITE_API_BASE': JSON.stringify(apiBase) },
      build: { outDir, emptyOutDir: true, modulePreload: { polyfill: false } },
      plugins: [react(), browserExtensionPlugin(outDir, apiBase)],
    };
  }

  return {
    plugins: [react(), sheetsApiPlugin()],
  };
});
