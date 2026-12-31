import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { currentBuild, dashboardServer, running } from './studio-web.mjs';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-web-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'src'));
  fs.mkdirSync(path.join(root, 'dist/assets'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'dist/index.html'),
    '<title>Remotion Tech Training Studio</title><script src="/assets/dashboard-abc.js"></script>',
  );
  return root;
}
async function serve(t, server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return server.address().port;
}
test('fallback when the build is missing assets or older than a source edit', (t) => {
  const root = fixture(t);
  assert.equal(currentBuild(root), false);
  fs.writeFileSync(path.join(root, 'dist/assets/dashboard-abc.js'), 'test');
  assert.equal(currentBuild(root), true);
  const file = path.join(root, 'src/main.tsx');
  fs.writeFileSync(file, 'edited');
  const future = new Date(Date.now() + 5000);
  fs.utimesSync(file, future, future);
  assert.equal(currentBuild(root), false);
});
test('serves the dashboard before the API, caches assets and forwards streaming requests', async (t) => {
  const root = fixture(t);
  fs.writeFileSync(path.join(root, 'dist/assets/dashboard-abc.js'), 'test');
  const api = await serve(
    t,
    http.createServer((req, res) => {
      res.setHeader('x-range', req.headers.range || '');
      res.write(req.method + ' ' + req.url + ' ');
      req.pipe(res);
    }),
  );
  let release;
  const ready = new Promise((resolve) => {
    release = resolve;
  });
  const port = await serve(t, await dashboardServer(ready, api, root));
  const url = 'http://127.0.0.1:' + port;
  assert.ok(await running(url, 'Remotion Tech Training Studio'));
  assert.match((await fetch(url + '/assets/dashboard-abc.js')).headers.get('cache-control'), /immutable/);
  release(true);
  const post = await fetch(url + '/api/example?stage=1', { method: 'POST', body: 'sample' });
  assert.equal(await post.text(), 'POST /api/example?stage=1 sample');
  const reply = await fetch(url + '/output/movie.mp4', { headers: { range: 'bytes=1-5' } });
  assert.equal(reply.headers.get('x-range'), 'bytes=1-5');
  await reply.text();
});
