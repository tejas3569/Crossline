import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import { MSG } from '../shared/constants.js';

const PORT = 3099;

function waitForMsg(ws, predicate, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMsg);
      reject(new Error('Timed out waiting for WS message'));
    }, timeoutMs);

    function onMsg(raw) {
      const msg = JSON.parse(raw.toString());
      if (predicate(msg)) {
        clearTimeout(timer);
        ws.off('message', onMsg);
        resolve(msg);
      }
    }
    ws.on('message', onMsg);
  });
}

async function waitForServer(url, retries = 20) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server failed to start');
}

const server = spawn(process.execPath, ['server/index.js'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

try {
  await waitForServer(`http://127.0.0.1:${PORT}/api/health`);

  const wsA = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
  const wsB = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);

  await Promise.all([
    new Promise((res) => wsA.on('open', res)),
    new Promise((res) => wsB.on('open', res)),
  ]);

  const welcomeAP = waitForMsg(wsA, (m) => m.type === MSG.WELCOME);
  const welcomeBP = waitForMsg(wsB, (m) => m.type === MSG.WELCOME);

  wsA.send(JSON.stringify({ type: MSG.JOIN, roomCode: 'TEST42', name: 'ALPHA', mapId: 'outpost', botCount: 0 }));
  wsB.send(JSON.stringify({ type: MSG.JOIN, roomCode: 'TEST42', name: 'BRAVO', mapId: 'outpost', botCount: 0 }));

  const welcomeA = await welcomeAP;
  const welcomeB = await welcomeBP;
  assert.equal(welcomeA.roomCode, 'TEST42');
  assert.equal(welcomeB.roomCode, 'TEST42');
  assert.notEqual(welcomeA.playerId, welcomeB.playerId);

  // Move both players into an open lane (south alley x: 0 -> 2, z: 27) facing each other
  // Keep distance within single input step limit (<8m per input packet)
  const stepMove = (ws, from, to) => {
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      ws.send(JSON.stringify({
        type: MSG.INPUT,
        x: from.x + ((to.x - from.x) * i) / steps,
        y: from.y + ((to.y - from.y) * i) / steps,
        z: from.z + ((to.z - from.z) * i) / steps,
        yaw: 0,
        pitch: 0,
      }));
    }
  };

  stepMove(wsA, welcomeA.entity, { x: 0, y: 0, z: 27 });
  stepMove(wsB, welcomeB.entity, { x: 0, y: 0, z: 25 });

  // Wait for spawn protection (2.5s) to expire
  await new Promise((r) => setTimeout(r, 2650));

  // Switch A to sniper (headshot = 195 dmg instant kill)
  wsA.send(JSON.stringify({ type: MSG.SWITCH_WEAPON, weapon: 'sniper' }));
  await new Promise((r) => setTimeout(r, 250));

  // Shoot directly at B's head (z=27 -> z=25 => dz = -1)
  const hitP = waitForMsg(wsA, (m) => m.type === MSG.HIT_CONFIRM);
  const killP = waitForMsg(wsB, (m) => m.type === MSG.KILL_EVENT);

  wsA.send(JSON.stringify({ type: MSG.SHOOT, dx: 0, dy: 0, dz: -1 }));

  const hit = await hitP;
  const kill = await killP;

  assert.equal(hit.headshot, true, 'Expected server-confirmed headshot');
  assert.equal(hit.killed, true, 'Expected instant kill with sniper headshot');
  assert.equal(kill.killerName, 'ALPHA');
  assert.equal(kill.victimName, 'BRAVO');

  // Verify snapshot reflects updated score/kills
  const snap = await waitForMsg(wsA, (m) => m.type === MSG.SNAPSHOT && m.self.kills === 1);
  assert.equal(snap.self.kills, 1);
  assert.ok(snap.self.score >= 100);

  // Verify bots can be toggled on
  wsA.send(JSON.stringify({ type: MSG.SET_BOT_COUNT, count: 3 }));
  const botSnap = await waitForMsg(wsA, (m) => m.type === MSG.SNAPSHOT && m.entities.filter((e) => e.isBot).length === 3);
  assert.equal(botSnap.entities.filter((e) => e.isBot).length, 3);

  wsA.close();
  wsB.close();
  console.log('ALL MULTIPLAYER SERVER TESTS PASSED');
} finally {
  server.kill('SIGTERM');
}
