import path from 'path';
import { readFile, stat } from 'node:fs/promises';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

const isBuild = process.argv.includes("build");
const rawPort = process.env.PORT ?? (isBuild ? "5173" : undefined);

if (!rawPort) {
  throw new Error(
    'PORT environment variable is required but was not provided.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? (isBuild ? "/" : undefined);

if (!basePath) {
  throw new Error(
    'BASE_PATH environment variable is required but was not provided.',
  );
}

export default defineConfig({
  base: basePath,
  plugins: [
    {
      name: "real-page-not-found",
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.headers.accept?.includes("text/html")) return next();
          const pathname = new URL(req.url || "/", "http://localhost").pathname;
          if (["/", "/admin", "/admin/", "/study", "/study/"].includes(pathname) || /^\/(?:login|app(?:\/(?:settings|(?:paths|courses|workspaces)(?:\/[^/]+)?))?)\/?$/.test(pathname) || pathname.startsWith("/@")) return next();
          const publicFile = path.resolve(import.meta.dirname, "public", `.${pathname}`);
          if (publicFile.startsWith(path.resolve(import.meta.dirname, "public") + path.sep) &&
              (await stat(publicFile).catch(() => null))?.isFile()) return next();
          try {
            const html = await readFile(path.resolve(import.meta.dirname, "index.html"), "utf8");
            const transformed = await server.transformIndexHtml(pathname, html);
            res.writeHead(404, { "Content-Type": "text/html", "X-Robots-Tag": "noindex" });
            res.end(transformed);
          } catch (error) { next(error as Error); }
        });
      },
    },
    react(),
    tailwindcss(),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  // The on-device assistant's model worker (WebLLM) is bundled as an ES module worker.
  worker: {
    format: 'es',
  },
  // Only the worker imports WebLLM, which the dev scanner cannot see; pre-bundle it so the
  // first Start in development does not trigger a full page reload.
  optimizeDeps: {
    include: ['@mlc-ai/web-llm'],
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
