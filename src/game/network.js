import { MSG } from '../../shared/constants.js';

export const WAKE_TIMEOUT_MS = 105_000; // Keep retrying for 105s (comfortably > 90s for Render Free cold starts)
const SOCKET_ATTEMPT_TIMEOUT_MS = 8_000;
const RETRY_INTERVALS_MS = [1500, 2500, 4000, 5000];

/**
 * Resolves the WebSocket endpoint from VITE_SERVER_URL (or same-origin /ws in local dev).
 * Always enforces wss:// when the app is served over HTTPS or built in production with a remote host.
 */
export function resolveWebSocketUrl(rawEnvUrl = import.meta.env?.VITE_SERVER_URL) {
  const isPageHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const isProd = Boolean(import.meta.env?.PROD);

  const trimmed = String(rawEnvUrl || '').trim().replace(/\/+$/, '');
  if (trimmed) {
    let urlStr = trimmed;
    if (/^https:\/\//i.test(urlStr)) {
      urlStr = urlStr.replace(/^https:\/\//i, 'wss://');
    } else if (/^http:\/\//i.test(urlStr)) {
      urlStr = urlStr.replace(/^http:\/\//i, isProd || isPageHttps ? 'wss://' : 'ws://');
    } else if (!/^wss?:\/\//i.test(urlStr)) {
      urlStr = `${isProd || isPageHttps ? 'wss://' : 'ws://'}${urlStr}`;
    }

    if ((isPageHttps || isProd) && /^ws:\/\//i.test(urlStr)) {
      const isLocal = /^ws:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(urlStr);
      if (!isLocal) {
        urlStr = urlStr.replace(/^ws:\/\//i, 'wss://');
      }
    }

    try {
      const parsed = new URL(urlStr);
      if (!parsed.pathname || parsed.pathname === '/') {
        parsed.pathname = '/ws';
      }
      return parsed.toString();
    } catch {
      return `${urlStr}/ws`;
    }
  }

  const proto = isPageHttps ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

/**
 * Derives an HTTPS/HTTP health check URL from the WebSocket URL to help wake sleeping servers.
 */
export function resolveHealthUrl(rawEnvUrl = import.meta.env?.VITE_SERVER_URL) {
  const wsUrl = resolveWebSocketUrl(rawEnvUrl);
  try {
    const parsed = new URL(wsUrl);
    parsed.protocol = parsed.protocol === 'wss:' ? 'https:' : 'http:';
    parsed.pathname = '/api/health';
    parsed.search = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

export class NetworkClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.connected = false;
    this.playerId = null;
    this.roomCode = null;
    this.pingMs = 0;
    this.pingTimer = null;

    this.lastJoinParams = null;
    this.intentionalClose = false;
    this.reconnectAttempt = 0;
    this.retryStartAt = 0;
    this.reconnectTimer = null;
    this.statusTickTimer = null;
    this.serverUrl = resolveWebSocketUrl();
    this.wakeTimeoutMs = WAKE_TIMEOUT_MS;
  }

  getWsUrl() {
    this.serverUrl = resolveWebSocketUrl();
    return this.serverUrl;
  }

  fireWakePing() {
    const healthUrl = resolveHealthUrl();
    if (!healthUrl || typeof fetch !== 'function') return;
    fetch(healthUrl, { mode: 'cors', cache: 'no-store' }).catch(() => {});
  }

  /**
   * Connects to the server and automatically keeps retrying for at least 90s (105s)
   * if the server is cold-starting (e.g. Render Free plan).
   */
  connect({ roomCode, name, mapId, botCount, weapon = 'rifle' }) {
    this.cancelTimers();
    this.closeSocketOnly();
    this.intentionalClose = false;
    this.reconnectAttempt = 0;
    this.retryStartAt = Date.now();
    this.roomCode = roomCode;
    this.lastJoinParams = { roomCode, name, mapId, botCount, weapon };

    this.fireWakePing();

    return new Promise((resolve) => {
      const attemptLoop = async (isReconnect) => {
        if (this.intentionalClose) {
          resolve(false);
          return;
        }

        const ok = await this.openSocketOnce({ isReconnect });
        if (ok) {
          this.stopStatusTick();
          resolve(true);
          return;
        }

        if (this.intentionalClose) {
          resolve(false);
          return;
        }

        const elapsed = Date.now() - this.retryStartAt;
        if (elapsed >= this.wakeTimeoutMs) {
          this.stopStatusTick();
          this.handlers.onReconnectFailed?.();
          this.handlers.onDisconnect?.();
          resolve(false);
          return;
        }

        this.reconnectAttempt += 1;
        this.startStatusTick(elapsed);
        this.fireWakePing();

        const idx = Math.min(RETRY_INTERVALS_MS.length - 1, this.reconnectAttempt - 1);
        const remaining = Math.max(500, this.wakeTimeoutMs - elapsed);
        const delayMs = Math.min(remaining, RETRY_INTERVALS_MS[idx] + Math.floor(Math.random() * 400));

        this.reconnectTimer = setTimeout(() => {
          attemptLoop(true);
        }, delayMs);
      };

      attemptLoop(false);
    });
  }

  startStatusTick() {
    const emit = () => {
      const elapsedSec = Math.floor((Date.now() - this.retryStartAt) / 1000);
      const maxSec = Math.ceil(this.wakeTimeoutMs / 1000);
      this.handlers.onWakingUp?.({
        message: 'Waking up server, please wait about a minute',
        elapsedSec,
        maxSec,
        attempt: this.reconnectAttempt,
      });
    };
    emit();
    if (!this.statusTickTimer) {
      this.statusTickTimer = setInterval(emit, 1000);
    }
  }

  stopStatusTick() {
    if (this.statusTickTimer) {
      clearInterval(this.statusTickTimer);
      this.statusTickTimer = null;
    }
  }

  openSocketOnce({ isReconnect }) {
    const { roomCode, name, mapId, botCount, weapon } = this.lastJoinParams || {};
    const wsUrl = this.getWsUrl();

    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      };

      const timeout = setTimeout(() => {
        if (!settled) {
          this.closeSocketOnly();
          done(false);
        }
      }, SOCKET_ATTEMPT_TIMEOUT_MS);

      let socket;
      try {
        socket = new WebSocket(wsUrl);
      } catch {
        clearTimeout(timeout);
        done(false);
        return;
      }

      this.ws = socket;

      socket.onopen = () => {
        if (this.ws !== socket) return;
        this.connected = true;
        this.send({
          type: MSG.JOIN,
          roomCode,
          name,
          mapId,
          botCount,
          weapon,
        });
        this.startPing();
      };

      socket.onmessage = (ev) => {
        if (this.ws !== socket) return;
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.type === MSG.WELCOME) {
          clearTimeout(timeout);
          this.reconnectAttempt = 0;
          this.playerId = msg.playerId;
          this.roomCode = msg.roomCode;
          this.handlers.onWelcome?.(msg, { isReconnect });
          done(true);
        } else if (msg.type === MSG.PONG) {
          this.pingMs = Math.max(0, Math.round(performance.now() - msg.t));
          this.handlers.onPing?.(this.pingMs);
        } else if (msg.type === MSG.SNAPSHOT) {
          this.handlers.onSnapshot?.(msg);
        } else if (msg.type === MSG.HIT_CONFIRM) {
          this.handlers.onHitConfirm?.(msg);
        } else if (msg.type === MSG.SHOT_FX) {
          this.handlers.onShotFx?.(msg);
        } else if (msg.type === MSG.KILL_EVENT) {
          this.handlers.onKillEvent?.(msg);
        } else if (msg.type === MSG.ROOM_INFO) {
          this.handlers.onRoomInfo?.(msg);
        } else if (msg.type === MSG.ERROR) {
          this.handlers.onError?.(msg.message);
        }
      };

      socket.onclose = () => {
        if (this.ws !== socket) return;
        clearTimeout(timeout);
        const wasWelcomed = this.connected && this.playerId;
        this.connected = false;
        this.stopPing();
        done(false);

        if (this.intentionalClose || !this.lastJoinParams) return;

        // If a live established session drops mid-game, enter the same 105s wake-up/retry loop
        if (wasWelcomed && !isReconnect) {
          this.reconnectAttempt = 0;
          this.retryStartAt = Date.now();
          this.scheduleMidGameReconnect();
        }
      };

      socket.onerror = () => {
        if (this.ws !== socket) return;
        clearTimeout(timeout);
        done(false);
      };
    });
  }

  scheduleMidGameReconnect() {
    if (this.intentionalClose || !this.lastJoinParams) return;
    const elapsed = Date.now() - this.retryStartAt;
    if (elapsed >= this.wakeTimeoutMs) {
      this.stopStatusTick();
      this.handlers.onReconnectFailed?.();
      this.handlers.onDisconnect?.();
      return;
    }

    this.reconnectAttempt += 1;
    this.startStatusTick();
    this.fireWakePing();

    const idx = Math.min(RETRY_INTERVALS_MS.length - 1, this.reconnectAttempt - 1);
    const delayMs = Math.min(this.wakeTimeoutMs - elapsed, RETRY_INTERVALS_MS[idx] + Math.floor(Math.random() * 400));

    this.cancelReconnectTimer();
    this.reconnectTimer = setTimeout(async () => {
      if (this.intentionalClose) return;
      const ok = await this.openSocketOnce({ isReconnect: true });
      if (ok) {
        this.stopStatusTick();
      } else {
        this.scheduleMidGameReconnect();
      }
    }, delayMs);
  }

  cancelReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  cancelTimers() {
    this.cancelReconnectTimer();
    this.stopStatusTick();
  }

  startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.connected) this.send({ type: MSG.PING, t: performance.now() });
    }, 2000);
  }

  stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  closeSocketOnly() {
    this.stopPing();
    if (this.ws) {
      const s = this.ws;
      this.ws = null;
      s.onopen = null;
      s.onmessage = null;
      s.onclose = null;
      s.onerror = null;
      try { s.close(); } catch {}
    }
    this.connected = false;
  }

  disconnect() {
    this.intentionalClose = true;
    this.lastJoinParams = null;
    this.reconnectAttempt = 0;
    this.cancelTimers();
    this.closeSocketOnly();
    this.playerId = null;
  }
}
