import { defineConfig, loadEnv, Plugin } from 'vite';
import { cpSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';

function sheetsApiPlugin(): Plugin {
  return {
    name: 'vite-plugin-google-sheets-api',
    configureServer(server) {
      // Secrets for the local API (e.g. TELEGRAM_BOT_TOKEN) live in .env.local, never in git.
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), 'TELEGRAM_'));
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
const LOCAL_API_BASE = 'http://localhost:5173';

/**
 * `vite build --mode extension` → dist-extension/: the full ERP app (index.html),
 * the launcher background script from extension/, and a generated manifest that
 * lets the app call the deployed API.
 */
function browserExtensionPlugin(outDir: string, apiBase: string): Plugin {
  return {
    name: 'erp-browser-extension',
    apply: 'build',
    closeBundle() {
      cpSync(resolve(__dirname, 'extension/background.js'), resolve(outDir, 'background.js'));
      // Google service-account key for the extension: kept out of git, loaded by background.js.
      const extensionSecrets = resolve(__dirname, 'extension/secrets.local.js');
      if (existsSync(extensionSecrets)) {
        cpSync(extensionSecrets, resolve(outDir, 'secrets.local.js'));
      } else {
        console.warn('[extension] Thieu extension/secrets.local.js: tinh nang ghi Google Sheet cua extension se khong chay.');
      }
      // Web-only PWA files are not used inside the extension.
      for (const f of ['sw.js', 'site.webmanifest']) {
        const p = resolve(outDir, f);
        if (existsSync(p)) rmSync(p);
      }

      // Copy all ToolBox utilities & assets from 161/ into dist-extension/ (without overwriting index.html/manifest/background)
      const toolboxDirs = [
        '1. colorpicker',
        '2. screencapture',
        '3. multimediadownloader',
        '4. tools-features',
        'common',
        'data',
        'lib',
        'Outfit',
        'svg',
      ];
      for (const dir of toolboxDirs) {
        const srcDir = resolve(__dirname, '161', dir);
        if (existsSync(srcDir)) {
          cpSync(srcDir, resolve(outDir, dir), { recursive: true });
        }
      }

      const toolboxFiles = [
        'theme.css',
        'common_grid.css',
        'common_scraper.js',
        'changelog.css',
        'changelog.csv',
        'changelog.js',
        'content.js',
        'content_tools.js',
        'popup.html',
        'popup.css',
        'popup.js',
        'toolbox.html',
        'toolbox.css',
        'toolbox.js',
        'favicon.png',
      ];
      for (const file of toolboxFiles) {
        const srcFile = resolve(__dirname, '161', file);
        if (existsSync(srcFile)) {
          cpSync(srcFile, resolve(outDir, file));
        }
      }

      const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));
      const icons = {
        '16': 'favicon-16x16.png',
        '32': 'favicon-32x32.png',
        '48': 'android-chrome-192x192.png',
        '128': 'android-chrome-192x192.png',
      };
      const manifest = {
        manifest_version: 3,
        name: 'ERP H161 & ToolBox Suite',
        short_name: 'ERP H161',
        version: pkg.version || '1.0.0',
        description: 'Hệ thống ERP H161 & Bộ công cụ Tiện ích (Color Picker, Screen Capture, Downloader, OCR, Tools).',
        icons,
        action: {
          default_title: 'ERP H161 & ToolBox Suite',
          default_popup: 'popup.html',
          default_icon: icons,
        },
        background: { service_worker: 'background.js' },
        side_panel: { default_path: 'popup.html' },
        permissions: [
          'activeTab',
          'tabs',
          'scripting',
          'storage',
          'unlimitedStorage',
          'notifications',
          'debugger',
          'downloads',
          'sidePanel',
          'desktopCapture',
          'contextMenus',
          'clipboardWrite',
          'tts',
        ],
        host_permissions: [
          `${new URL(apiBase).origin}/*`,
          'https://sheets.googleapis.com/*',
          'https://oauth2.googleapis.com/*',
          'https://tessdata.projectnaptha.com/*.gz',
          'https://github.com/naptha/tessdata/blob/gh-pages/*.gz?raw=true',
          '<all_urls>',
        ],
        content_scripts: [
          {
            matches: ['<all_urls>'],
            js: [
              'common/common_utils.js',
              '4. tools-features/video-sound-controller.js',
              '4. tools-features/video-controller.js',
              '4. tools-features/sound-controller.js',
              'content_tools.js',
              'content.js',
            ],
            css: [
              '4. tools-features/video-sound-controller.css',
            ],
            run_at: 'document_idle',
            all_frames: false,
          },
        ],
        web_accessible_resources: [
          {
            resources: [
              'data/*',
              'data/engine/*',
              'data/engine/index.html',
              'lib/*',
              'Outfit/*',
              'svg/*',
              'theme.css',
              'common/*',
              '1. colorpicker/*',
              '2. screencapture/*',
              '3. multimediadownloader/*',
              '4. tools-features/*',
              'toolbox.html',
              'toolbox.css',
              'toolbox.js',
              'popup.html',
              'popup.css',
              'popup.js',
            ],
            matches: ['<all_urls>'],
          },
        ],
        commands: {
          capture_ocr: {
            suggested_key: { default: 'Alt+Shift+O' },
            description: 'Quét chữ ảnh OCR & Lưu vào Bảng tạm',
          },
          capture_area: {
            suggested_key: { default: 'Alt+Shift+Z' },
            description: 'Chụp vùng tùy chọn',
          },
          capture_visible: {
            suggested_key: { default: 'Alt+Shift+X' },
            description: 'Chụp phần hiển thị',
          },
          capture_full: {
            suggested_key: { default: 'Alt+Shift+C' },
            description: 'Chụp toàn bộ trang',
          },
        },
        content_security_policy: {
          extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
        },
      };
      writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  if (mode === 'extension' || mode === 'extension-local') {
    const env = loadEnv(mode, process.cwd(), 'VITE_');
    // extension-local: talk to the local dev server (npm run dev) instead of the deployed API.
    const apiBase = mode === 'extension-local' ? LOCAL_API_BASE : env.VITE_API_BASE || DEFAULT_API_BASE;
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
