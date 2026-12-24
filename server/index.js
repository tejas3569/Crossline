import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { MATCH, MSG } from '../shared/constants.js';
import { GameRoom } from './room.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Strict origin allowlist: comma-separated exact origins, e.g. "https://crossline-fps.vercel.app"
const ALLOWED_ORIGINS = new Set(
  String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean)
);
const ALLOW_NO_ORIGIN = process.env.ALLOW_NO_ORIGIN === 'true';

function isOriginAllowed(originHeader) {
  const origin = String(originHeader || '').trim().replace(/\/+$/, '').toLowerCase();

  // In local development (when ALLOWED_ORIGINS is unset), allow localhost origins + direct test clients
  if (!IS_PROD && ALLOWED_ORIGINS.size === 0) {
    if (!origin) return true;
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  }

  // In production or when ALLOWED_ORIGINS is explicitly configured: fail closed
  if (!origin) return ALLOW_NO_ORIGIN;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return false;
}

if (IS_PROD && ALLOWED_ORIGINS.size === 0) {
  console.warn(
    '[CROSSLINE] WARNING: NODE_ENV=production with empty ALLOWED_ORIGINS. ' +
    'Browser WebSocket connections will be rejected until you set ALLOWED_ORIGINS=https://your-app.vercel.app'
  );
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.ico': 'image/x-icon',
};

const rooms = new Map();

function sanitizeRoomCode(code) {
  const cleaned = String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
  return cleaned || 'PUBLIC';
}

function getOrCreateRoom(code, mapId, botCount) {
  const key = sanitizeRoomCode(code);
  let room = rooms.get(key);
  if (!room) {
    room = new GameRoom(key, mapId || 'outpost', botCount ?? MATCH.DEFAULT_BOT_COUNT);
    rooms.set(key, room);
  }
  return room;
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
    applyCors(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (url.pathname === '/api/health') {
    applyCors(req, res);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      ok: true,
      rooms: rooms.size,
      players: [...rooms.values()].reduce((acc, r) => acc + r.clients.size, 0),
    }));
    return;
  }

  if (url.pathname === '/api/rooms') {
    applyCors(req, res);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify([...rooms.values()].map((r) => ({
      code: r.code,
      mapId: r.mapId,
      humans: r.clients.size,
      bots: r.targetBotCount,
    }))));
    return;
  }

  // Optional static serving when running client+server together (`npm start` locally)
  if (fs.existsSync(DIST_DIR) && process.env.SERVE_STATIC !== 'false') {
    let filePath = path.join(DIST_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
    filePath = path.normalize(filePath);
    if (!filePath.startsWith(DIST_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    if (url.pathname.startsWith('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('CROSSLINE WebSocket server running.');
});

const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 32 * 1024, // 32 KB max message size
  verifyClient: (info, done) => {
    const origin = info.origin || info.req.headers.origin;
    if (isOriginAllowed(origin)) {
      done(true);
    } else {
      console.warn(`[CROSSLINE] Rejected WS upgrade from disallowed origin: "${origin || '(none)'}"`);
      done(false, 403, 'Origin not allowed');
    }
  },
});

wss.on('connection', (ws) => {
  let activeRoom = null;
  let playerId = null;
  ws.isAlive = true;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === MSG.JOIN) {
      if (activeRoom && playerId) {
        activeRoom.removeHuman(playerId);
      }
      const room = getOrCreateRoom(msg.roomCode, msg.mapId, msg.botCount);
      if (room.clients.size >= MATCH.MAX_PLAYERS_PER_ROOM) {
        ws.send(JSON.stringify({ type: MSG.ERROR, message: 'Room is full' }));
        return;
      }
      activeRoom = room;
      playerId = room.addHuman(ws, msg.name, msg.weapon);
      return;
    }

    if (activeRoom && playerId) {
      activeRoom.handleMessage(playerId, msg);
    }
  });

  ws.on('close', () => {
    if (activeRoom && playerId) {
      activeRoom.removeHuman(playerId);
    }
  });

  ws.on('error', () => {
    if (activeRoom && playerId) {
      activeRoom.removeHuman(playerId);
    }
  });
});

// Clean up dead half-open WebSocket connections every 30s
const heartbeatInterval = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);

// Fixed-rate simulation loop (30 Hz sim / 20 Hz snapshot broadcast)
const SIM_DT = 1 / 30;
let accumSnap = 0;
let lastTime = Date.now();

const simInterval = setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.08, (now - lastTime) / 1000);
  lastTime = now;

  for (const [code, room] of rooms.entries()) {
    if (room.hasHumans()) {
      room.step(dt);
    } else if (now - room.lastEmptyAt > 120_000) {
      rooms.delete(code);
    }
  }

  accumSnap += dt;
  if (accumSnap >= 1 / MATCH.TICK_RATE) {
    accumSnap = 0;
    for (const room of rooms.values()) {
      if (room.hasHumans()) room.broadcastSnapshot();
    }
  }
}, Math.round(SIM_DT * 1000));

function shutdown(signal) {
  console.log(`[CROSSLINE] Received ${signal}, shutting down cleanly...`);
  clearInterval(heartbeatInterval);
  clearInterval(simInterval);
  for (const ws of wss.clients) {
    ws.close(1001, 'Server restarting');
  }
  wss.close(() => {
    server.close(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.listen(PORT, HOST, () => {
  console.log(
    `[CROSSLINE] Server listening on http://${HOST}:${PORT} (WS: /ws, prod=${IS_PROD}, allowedOrigins=${ALLOWED_ORIGINS.size})`
  );
});
