import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { createHmac, randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

// Only use isolated runtime state, fake test credentials and the local loopback.
const runtime = await mkdtemp(join(tmpdir(), 'cyberlife-security-smoke-'));
const reservation = createServer();
reservation.listen(0, '127.0.0.1');
await once(reservation, 'listening');
const { port } = reservation.address();
await new Promise(resolve => reservation.close(resolve));
const token = randomBytes(32).toString('hex');
const webhookSecret = randomBytes(32).toString('hex');
const origin = `http://127.0.0.1:${port}`;
const env = {
  PATH: process.env.PATH,
  HOME: runtime,
  NODE_ENV: 'production',
  HOST: '127.0.0.1',
  PORT: String(port),
  SHADOW_RUNTIME_STATE_DIR: runtime,
  SHADOW_ADMIN_TOKEN: token,
  GITHUB_WEBHOOK_SECRET: webhookSecret,
  ENABLE_BACKGROUND_GITHUB_AUTOSYNC: 'false',
};
const server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  env,
  stdio: ['ignore', 'ignore', 'ignore'],
});
const closed = once(server, 'close');
function handshake(options) {
  return new Promise((resolve, reject) => {
    const client = new WebSocket(`ws://127.0.0.1:${port}/ws/live-transmission`, {
      origin, handshakeTimeout: 2500, ...options,
    });
    client.once('open', () => { resolve(101); client.close(); });
    client.once('unexpected-response', (req, res) => {
      resolve(res.statusCode);
      res.resume();
      req.destroy();
    });
    client.on('error', reject);
  });
}
try {
  let ready = false;
  for (let i = 0; i < 80 && !ready; i += 1) {
    if (server.exitCode !== null) throw new Error('Production test server exited');
    try { ready = (await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(1000) })).ok; } catch {}
    if (!ready) await new Promise(resolve => setTimeout(resolve, 125));
  }
  assert.ok(ready, 'Production test server became healthy');
  assert.match(await (await fetch(origin)).text(), /id="root"/);
  assert.equal((await fetch(`${origin}/api/chat/mode`)).status, 403);
  const admin = { 'x-admin-token': token };
  const authorized = await fetch(`${origin}/api/chat/mode`, { headers: admin });
  assert.equal(authorized.status, 200);
  assert.match(authorized.headers.get('cache-control') ?? '', /no-store/);
  assert.equal((await fetch(`${origin}/api/chat/mode`, { headers: { ...admin, origin: 'https://other.example' } })).status, 403);
  assert.equal(await handshake({}), 401);
  assert.equal(await handshake({ headers: admin }), 101);
  const body = JSON.stringify({ repository: { full_name: 'example/other' }, ref: 'refs/heads/main' });
  const sign = 'sha256=' + createHmac('sha256', webhookSecret).update(body).digest('hex');
  const unrelatedPush = await fetch(`${origin}/api/github/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-github-event': 'push', 'x-hub-signature-256': sign },
    body,
  });
  assert.equal(unrelatedPush.status, 202);
  assert.equal((await unrelatedPush.json()).ignored, true);


  const requests = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'host_status' } },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'project_status' } },
  ];
  const rpc = spawnSync(process.execPath, ['scripts/mcp-stdio.mjs'], {
    env,
    input: requests.map(req => JSON.stringify(req)).join('\n') + '\n',
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.equal(rpc.status, 0, rpc.stderr);
  const decoded = rpc.stdout.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(decoded[0].result.protocolVersion, '2025-11-25');
  assert.ok(decoded[1].result.tools.every(tool => tool.annotations.readOnlyHint));
  const liveHost = JSON.parse(decoded[2].result.content[0].text);
  assert.equal(liveHost.source, 'local_os');
  assert.ok(liveHost.cpuCount > 0);
  assert.ok(Math.abs(Date.now() - Date.parse(liveHost.observedAt)) < 30_000);
  const snapshot = JSON.parse(decoded[3].result.content[0].text);
  assert.equal(snapshot.source, 'local_snapshot');
  assert.equal(snapshot.remoteVerified, false);
  console.log('Production smoke: GUI entry point, API authorization/origin, WebSocket upgrade, local MCP passed.');
} finally {
  server.kill();
  await closed;
  await rm(runtime, { recursive: true, force: true });
}
