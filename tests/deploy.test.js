import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import { MSG } from '../shared/constants.js';
import { resolveWebSocketUrl, resolveHealthUrl, WAKE_TIMEOUT_MS } from '../src/game/network.js';

// 1. Verify URL resolution enforces wss:// for remote/production URLs and wake-up retries >= 90s
assert.equal(resolveWebSocketUrl('https://crossline-ws.onrender.com'), 'wss://crossline-ws.onrender.com/ws');
assert.equal(resolveWebSocketUrl('https://crossline-ws.fly.dev/'), 'wss://crossline-ws.fly.dev/ws');
assert.equal(resolveWebSocketUrl('wss://crossline-ws.up.railway.app/ws'), 'wss://crossline-ws.up.railway.app/ws');
assert.equal(resolveHealthUrl('https://crossline-ws.onrender.com'), 'https://crossline-ws.onrender.com/api/health');
assert.ok(WAKE_TIMEOUT_MS >= 90_000, `Expected WAKE_TIMEOUT_MS >= 90000, got ${WAKE_TIMEOUT_MS}`);

// 2. Verify production server origin allowlist rejects unauthorized origins & accepts Vercel origin
const PORT = 3097;
const ALLOWED = 'https://crossline-fps.vercel.app';
const server = spawn(process.execPath, ['server/index.js'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'production',
    SERVE_STATIC: 'false',
    ALLOWED_ORIGINS: ALLOWED,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitHealth() {
  for (let i = 0; i < 25; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/api/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('Server did not start');
}

try {
  await waitHealth();

  // Bad origin -> must be rejected with 403
  const blocked = await new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, {
      headers: { Origin: 'https://evil-attacker.example.com' },
    });
    ws.on('unexpected-response', (_req, res) => {
      resolve(res.statusCode);
    });
    ws.on('open', () => {
      ws.close();
      resolve(200);
    });
    ws.on('error', () => resolve('error'));
  });
  assert.equal(blocked, 403, `Expected 403 for disallowed origin, got ${blocked}`);

  // Missing origin -> must also be rejected in production
  const noOrigin = await new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
    ws.on('unexpected-response', (_req, res) => resolve(res.statusCode));
    ws.on('open', () => {
      ws.close();
      resolve(200);
    });
    ws.on('error', () => resolve('error'));
  });
  assert.equal(noOrigin, 403, `Expected 403 for missing origin in prod, got ${noOrigin}`);

  // Exact allowed Vercel origin -> must connect and receive WELCOME
  const allowedOk = await new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, {
      headers: { Origin: ALLOWED },
    });
    ws.on('open', () => {
      ws.send(JSON.stringify({ type: MSG.JOIN, roomCode: 'DEPLOY', name: 'HOSTTEST', mapId: 'outpost', botCount: 1 }));
    });
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === MSG.WELCOME) {
        ws.close();
        resolve(true);
      }
    });
    ws.on('error', reject);
    setTimeout(() => reject(new Error('Allowed origin timed out')), 3000);
  });
  assert.equal(allowedOk, true);

  console.log('ALL DEPLOY SECURITY & URL TESTS PASSED');
} finally {
  server.kill('SIGTERM');
}
