import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 5173);
const url = 'http://' + host + ':' + port;
const api = 'http://127.0.0.1:3001';

export function currentBuild(dir = root) {
  const entry = path.join(dir, 'dist/index.html');
  if (!fs.existsSync(entry)) return false;
  const modified = fs.statSync(entry).mtimeMs;
  const html = fs.readFileSync(entry, 'utf8');
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)];
  if (!assets.length || assets.some(([, asset]) => !fs.existsSync(path.join(dir, 'dist', asset))))
    return false;
  const inputs = ['index.html', 'vite.config.ts', 'package.json', 'package-lock.json'];
  for (const folder of ['src', 'previews/scene2']) {
    const base = path.join(dir, folder);
    if (fs.existsSync(base))
      for (const file of fs.readdirSync(base, { recursive: true })) {
        if (/\.(?:tsx?|jsx?|css|json|svg)$/.test(file)) inputs.push(path.join(folder, file));
      }
  }
  return !inputs.some(
    (file) => fs.existsSync(path.join(dir, file)) && fs.statSync(path.join(dir, file)).mtimeMs > modified,
  );
}

export function running(endpoint, marker) {
  return new Promise((resolve) => {
    const req = http.get(endpoint, { signal: AbortSignal.timeout(500), agent: false }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        text += chunk;
      });
      res.on('error', () => resolve(false));
      res.on('end', () => resolve(res.statusCode === 200 && text.includes(marker)));
    });
    req.on('error', () => resolve(false));
  });
}

// Handle the same dynamic paths as the Vite development proxy. Stream uploads,
// storyboard events, and range requests without buffering videos in memory.
export async function dashboardServer(backend, apiPort = 3001, dir = root) {
  const { default: express } = await import('express');
  const app = express();
  const ready = (async () => {
    if (await backend) return;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (await running('http://127.0.0.1:' + apiPort + '/api/health', 'remotion-tech-training-api')) return;
      await sleep(200);
    }
  })();
  app.use(async (req, res, next) => {
    if (!/^\/(api|audio|music|imported|characters|pptx-media|reference-images|output)(\/|$)/.test(req.path))
      return next();
    await ready;
    if (res.destroyed) return;
    const upstream = http.request(
      {
        hostname: '127.0.0.1',
        port: apiPort,
        path: req.originalUrl,
        method: req.method,
        headers: { ...req.headers, host: '127.0.0.1:' + apiPort },
      },
      (reply) => {
        res.writeHead(reply.statusCode, reply.headers);
        reply.on('error', () => res.destroy());
        reply.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (res.headersSent) return res.destroy();
      res.status(503).json({ error: 'Studio API unavailable' });
    });
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
  });
  app.use('/assets', express.static(path.join(dir, 'dist/assets'), { maxAge: '1y', immutable: true }));
  app.get(['/', '/index.html'], (_req, res) =>
    res.set('Cache-Control', 'no-cache').sendFile(path.join(dir, 'dist/index.html')),
  );
  app.use(express.static(path.join(dir, 'public')));
  return http.createServer(app);
}

function startServices() {
  const opts = { cwd: root, stdio: 'inherit', windowsHide: true };
  spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'watch', 'server/index.ts'], {
    ...opts,
    env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
  });
  spawn(process.execPath, ['server/startBlueMagpie.mjs'], opts);
  if (process.env.SKIP_MOSS_TTS !== '1') {
    spawn('cmd.exe', ['/d', '/c', 'start-moss-tts.bat'], opts);
  }
}

async function startWeb(backend) {
  const active = running(url, 'Remotion Tech Training Studio');
  const fresh = currentBuild();
  // Never wait for Windows to time out a connection to an unused local port.
  if (await Promise.race([active, sleep(25, false)])) return url;
  if (!fresh) {
    console.log('Starting Vite for updated dashboard sources.');
    const { createServer } = await import('vite');
    const server = await createServer({ server: { open: false } });
    await server.listen();
    return server.resolvedUrls.local[0] ?? server.resolvedUrls.network[0];
  }
  const server = await dashboardServer(backend);
  try {
    server.listen(port, host);
    await once(server, 'listening');
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    if (await active) return url;
    if (process.env.STRICT_PORT === 'true') throw error;
    server.listen(0, host);
    await once(server, 'listening');
  }
  return 'http://' + host + ':' + server.address().port;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const desktop = process.argv.includes('--desktop');
  const backend = running(api + '/api/health', 'remotion-tech-training-api');
  if (desktop)
    void backend.then((ok) => {
      if (!ok) startServices();
    });
  const address = await startWeb(backend);
  console.log('Studio dashboard ' + address);
  if (desktop && process.env.OPEN !== 'false') {
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', address], { windowsHide: true, stdio: 'ignore' });
  }
}
