import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApiApp } from './api/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getCliPort(): number | null {
  for (let i = 0; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === '--port' && process.argv[i + 1]) {
      const cliPort = Number(process.argv[i + 1]);
      if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
    } else if (arg.startsWith('--port=')) {
      const cliPort = Number(arg.slice('--port='.length));
      if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
    }
  }
  return null;
}

const DEFAULT_APP_PORT = Number(process.env.DEFAULT_APP_PORT || 3000);
const CLI_PORT = getCliPort();
const IS_VERCEL = Boolean(process.env.VERCEL);

export { createApiApp };

async function startServer() {
  const app = createApiApp();

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexHtml = path.join(distDir, 'index.html');
  const hasBuiltDist = fs.existsSync(distIndexHtml);
  const isRunningUnderTsx =
    process.execArgv.some((a) => a.includes('tsx')) ||
    process.argv.some((a) => a.includes('tsx'));
  const isDevMode =
    process.env.NODE_ENV !== 'production' &&
    (process.env.npm_lifecycle_event === 'dev' ||
      isRunningUnderTsx ||
      (!hasBuiltDist && process.env.npm_lifecycle_event !== 'start'));

  if (isDevMode) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'API endpoint not found.' });
        return;
      }
      if (fs.existsSync(distIndexHtml)) {
        res.sendFile(distIndexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const fallbackAppPort =
    Number.isFinite(DEFAULT_APP_PORT) && DEFAULT_APP_PORT > 0
      ? DEFAULT_APP_PORT
      : 3000;
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const hasNginxProxy = Number.isFinite(nginxPort) && nginxPort > 0;

  // In nginx-proxied Cloud Run setups (NGINX_PORT is set), nginx owns NGINX_PORT (e.g. 8080)
  // and proxies to DEFAULT_APP_PORT (3000). In direct Cloud Run setups (no NGINX_PORT),
  // bind process.env.PORT (e.g. 8080) directly as the primary port.
  const primaryPort =
    CLI_PORT ??
    (!hasNginxProxy && Number.isFinite(envPort) && envPort > 0
      ? envPort
      : fallbackAppPort);

  const servers: http.Server[] = [];

  const listenOnPort = (
    srv: http.Server,
    port: number,
  ): Promise<'ok' | 'in-use'> =>
    new Promise((resolve, reject) => {
      const onError = (err: Error & { code?: string }) => {
        srv.off('listening', onListening);
        if (err.code === 'EADDRUSE') {
          resolve('in-use');
          return;
        }
        reject(err);
      };
      const onListening = () => {
        srv.off('error', onError);
        resolve('ok');
      };
      srv.once('error', onError);
      srv.once('listening', onListening);
      srv.listen(port, '0.0.0.0');
    });

  const primaryServer = http.createServer(app);
  let boundPrimaryPort = primaryPort;
  const primaryResult = await listenOnPort(primaryServer, primaryPort);

  if (primaryResult === 'in-use') {
    const alternatePort =
      Number.isFinite(envPort) &&
      envPort > 0 &&
      envPort !== primaryPort &&
      (!hasNginxProxy || envPort !== nginxPort)
        ? envPort
        : fallbackAppPort !== primaryPort
          ? fallbackAppPort
          : null;

    if (
      alternatePort !== null &&
      (await listenOnPort(primaryServer, alternatePort)) === 'ok'
    ) {
      boundPrimaryPort = alternatePort;
    } else {
      throw new Error(`Port ${primaryPort} is already in use.`);
    }
  }

  servers.push(primaryServer);
  console.log(
    `Lumière Twinkle server listening on port ${boundPrimaryPort} (${isDevMode ? 'dev' : 'production'})`,
  );

  // When running directly without nginx or an explicit --port flag, also bind fallbackAppPort
  // if it differs from boundPrimaryPort (e.g. PORT=8080 primary + 3000 secondary).
  if (
    CLI_PORT === null &&
    !hasNginxProxy &&
    fallbackAppPort !== boundPrimaryPort
  ) {
    const secondaryServer = http.createServer(app);
    try {
      const secResult = await listenOnPort(secondaryServer, fallbackAppPort);
      if (secResult === 'ok') {
        servers.push(secondaryServer);
        console.log(
          `Lumière Twinkle server also listening on port ${fallbackAppPort} (${isDevMode ? 'dev' : 'production'})`,
        );
      } else {
        secondaryServer.close();
      }
    } catch (err) {
      secondaryServer.close();
      console.warn(
        'Secondary port warning:',
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  const shutdown = () => {
    let remaining = servers.length;
    if (remaining === 0) {
      process.exit(0);
    }
    const forceExitTimer = setTimeout(() => process.exit(0), 2000);
    forceExitTimer.unref();
    for (const s of servers) {
      s.close(() => {
        remaining -= 1;
        if (remaining <= 0) {
          process.exit(0);
        }
      });
      s.closeAllConnections?.();
    }
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

if (!IS_VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

const vercelDefaultApp = IS_VERCEL
  ? createApiApp({ serveStaticFallback: true })
  : undefined;

export default vercelDefaultApp;
