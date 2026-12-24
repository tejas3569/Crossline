import { MAP_LIST } from '../../shared/mapData.js';
import { getRandomCallsign, isTouchDevice } from '../game/settings.js';

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export class HudManager {
  constructor(root, settings, callbacks = {}) {
    this.root = root;
    this.settings = settings;
    this.cb = callbacks;
    this.selectedMap = 'outpost';
    this.hitTimer = null;
    this.toastTimer = null;
    this.scoreboardHeld = false;
    this.paused = false;
    this.settingsOpen = false;
    this.statusText = 'Ready';
    this.assetText = 'Loading CC0 textures & HDRI...';
    this.isTouch = isTouchDevice();
    this.prevHud = {};

    const params = new URLSearchParams(window.location.search);
    this.initialRoom = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || randomRoomCode();
    if (!this.settings.playerName) this.settings.playerName = getRandomCallsign();

    this.render();
    this.cacheEls();
    this.bindEvents();
  }

  render() {
    this.root.innerHTML = `
      <!-- MAIN MENU -->
      <div id="menu-overlay" class="menu-overlay">
        <div class="menu-brand">
          <div class="brand-eyebrow">MULTIPLAYER ARENA FPS</div>
          <h1 class="brand-title">CROSSLINE</h1>
          <p class="brand-sub">Fast tactical browser combat. Crisp rifle and bolt-action sniper duels, smart bots, and shareable WebSocket rooms.</p>
          <div class="menu-controls-hint">
            <span class="key-chip">WASD Move</span>
            <span class="key-chip">SHIFT Sprint</span>
            <span class="key-chip">C / CTRL Crouch</span>
            <span class="key-chip">SPACE Jump</span>
            <span class="key-chip">LMB Fire</span>
            <span class="key-chip">RMB ADS / Scope</span>
            <span class="key-chip">1 / 2 Weapon</span>
            <span class="key-chip">R Reload</span>
            <span class="key-chip">TAB Scores</span>
          </div>
        </div>

        <div class="menu-panel">
          <div class="field">
            <div class="field-label"><span>Callsign</span></div>
            <input id="input-name" class="text-input" maxlength="16" value="${this.settings.playerName}" placeholder="Your name" />
          </div>

          <div class="field">
            <div class="field-label"><span>Map</span></div>
            <div class="map-grid">
              ${MAP_LIST.map((m) => `
                <button class="map-btn ${m.id === this.selectedMap ? 'active' : ''}" data-map="${m.id}">
                  <div class="map-btn-name">${m.name}</div>
                  <div class="map-btn-sub">${m.subtitle}</div>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="row-2 field">
            <div>
              <div class="field-label"><span>Room Code</span></div>
              <input id="input-room" class="text-input" maxlength="10" value="${this.initialRoom}" />
            </div>
            <div>
              <div class="field-label"><span>Bots</span><span id="menu-bot-val">${this.settings.botCount}</span></div>
              <input id="input-bots" type="range" min="0" max="10" value="${this.settings.botCount}" style="width:100%;margin-top:10px;accent-color:#ffae42;" />
            </div>
          </div>

          <button id="btn-play" class="btn btn-primary" style="margin-top:6px;">PLAY ONLINE</button>
          <div id="menu-wake" class="wake-banner hidden">
            <div class="wake-banner-row">
              <span class="wake-dot"></span>
              <span id="menu-wake-text">Waking up server, please wait about a minute</span>
            </div>
            <div class="wake-meta">
              <span id="menu-wake-time">Retrying... 0s / 105s</span>
              <button id="btn-wake-cancel" class="wake-cancel-btn" type="button">CANCEL</button>
            </div>
          </div>
          <div class="row-2" style="margin-top:8px;">
            <button id="btn-offline" class="btn btn-sm">SOLO BOTS</button>
            <button id="btn-copy-menu" class="btn btn-sm">COPY LINK</button>
          </div>
          <div class="row-2" style="margin-top:8px;">
            <button id="btn-menu-settings" class="btn btn-sm">SETTINGS</button>
            <button id="btn-new-room" class="btn btn-sm">NEW ROOM</button>
          </div>
          <div id="asset-badge" class="asset-badge">${this.assetText}</div>
        </div>
      </div>

      <!-- HUD LAYER -->
      <div id="hud-layer" class="hud-layer hidden">
        <div id="damage-vignette" class="damage-vignette"></div>

        <div id="scope-overlay" class="scope-overlay hidden">
          <div class="scope-h"></div>
          <div class="scope-v"></div>
          <div class="scope-dot"></div>
        </div>

        <div class="top-left-bar">
          <span id="hud-fps" class="hud-pill">60 FPS</span>
          <span id="hud-net" class="hud-pill">OFFLINE</span>
          <span id="hud-room" class="hud-pill">ROOM: PUBLIC</span>
        </div>

        <div class="top-center-score">
          <div>
            <div class="score-meta">KILLS</div>
            <div id="hud-kills" class="score-num">0</div>
          </div>
          <div style="width:1px;height:28px;background:rgba(255,255,255,0.14);"></div>
          <div>
            <div class="score-meta">GOAL</div>
            <div id="hud-goal" class="score-num" style="color:#eef3f7;">25</div>
          </div>
          <div style="width:1px;height:28px;background:rgba(255,255,255,0.14);"></div>
          <div>
            <div class="score-meta">STREAK</div>
            <div id="hud-streak" class="score-num" style="color:#4dffb8;">0</div>
          </div>
        </div>

        <div id="kill-feed" class="kill-feed"></div>
        <div id="hud-wake" class="hud-wake-pill hidden">
          <span class="wake-dot"></span>
          <span id="hud-wake-text">Waking up server, please wait about a minute</span>
        </div>

        <!-- Crosshair -->
        <div id="crosshair" class="crosshair">
          <div class="ch-dot"></div>
          <div id="ch-top" class="ch-line"></div>
          <div id="ch-bot" class="ch-line"></div>
          <div id="ch-left" class="ch-line"></div>
          <div id="ch-right" class="ch-line"></div>
        </div>
        <div id="hitmarker" class="hitmarker"></div>

        <!-- Health -->
        <div id="hp-panel" class="bottom-left-hp">
          <div class="hp-top">
            <span class="hp-label">HEALTH</span>
            <span id="hud-hp" class="hp-val">100</span>
          </div>
          <div class="hp-bar"><div id="hp-fill" class="hp-fill" style="width:100%;"></div></div>
          <div id="hud-stance" class="stance-row">READY</div>
        </div>

        <!-- Ammo -->
        <div class="bottom-right-ammo">
          <div id="hud-weapon" class="weapon-name">VEX-47</div>
          <div class="ammo-val">
            <span id="hud-ammo">30</span>
            <span class="ammo-reserve">/ <span id="hud-reserve">150</span></span>
          </div>
          <div class="slot-row">
            <span id="slot-1" class="slot-active">[1] RIFLE</span>
            <span id="slot-2">[2] SNIPER</span>
          </div>
        </div>

        <!-- Respawn / Winner -->
        <div id="respawn-banner" class="center-banner hidden">
          <div class="banner-title">ELIMINATED</div>
          <div id="respawn-sub" class="banner-sub">Respawning in 3.0s</div>
        </div>

        <div id="winner-banner" class="center-banner hidden">
          <div class="banner-title win" id="winner-title">MATCH OVER</div>
          <div id="winner-sub" class="banner-sub"></div>
        </div>

        <!-- Scoreboard -->
        <div id="scoreboard" class="scoreboard hidden">
          <div class="sb-header">
            <div class="sb-title">SCOREBOARD</div>
            <div id="sb-meta" class="score-meta"></div>
          </div>
          <table class="sb-table">
            <thead>
              <tr><th>PLAYER</th><th>K</th><th>D</th><th>HS</th><th>SCORE</th></tr>
            </thead>
            <tbody id="sb-body"></tbody>
          </table>
        </div>

        <!-- Mobile touch controls (deadshot-style minimal ergonomic layout, touch devices only) -->
        <div id="touch-controls" class="touch-controls ${this.isTouch ? '' : 'hidden'}">
          <div id="touch-move-zone" class="touch-move-zone"></div>
          <div id="touch-look" class="touch-look-zone"></div>

          <div id="touch-joy" class="touch-joystick">
            <div id="touch-knob" class="touch-stick-knob"></div>
          </div>

          <div class="touch-top-bar-right">
            <button id="t-btn-w1" class="touch-weapon-pill active" type="button">1</button>
            <button id="t-btn-w2" class="touch-weapon-pill" type="button">2</button>
            <button id="t-btn-scores" class="touch-mini-btn" type="button">TAB</button>
            <button id="t-btn-pause" class="touch-mini-btn" type="button">☰</button>
          </div>

          <!-- Right thumb action arc: big FIRE (supports drag-to-aim while firing!) -->
          <button id="t-btn-fire" class="touch-btn fire" type="button">FIRE</button>
          <button id="t-btn-ads" class="touch-btn ads" type="button">SCOPE</button>
          <button id="t-btn-jump" class="touch-btn jump" type="button">JUMP</button>
          <button id="t-btn-crouch" class="touch-btn crouch" type="button">CROUCH</button>
          <button id="t-btn-reload" class="touch-btn reload" type="button">R</button>

          <!-- Optional portrait hint (dismissible) -->
          <div id="rotate-hint" class="rotate-hint hidden">
            <span>Rotate phone sideways for best aiming</span>
            <button id="btn-rotate-dismiss" type="button">OK</button>
          </div>
        </div>
      </div>

      <!-- PAUSE MENU -->
      <div id="pause-overlay" class="modal-overlay hidden">
        <div class="modal-card">
          <div class="modal-title">PAUSED</div>
          <div id="pause-status" class="score-meta" style="margin-bottom:14px;"></div>
          <button id="btn-resume" class="btn btn-primary" style="margin-bottom:8px;">RESUME</button>
          <div class="row-2" style="margin-bottom:8px;">
            <button id="btn-copy-pause" class="btn btn-sm">COPY ROOM LINK</button>
            <button id="btn-pause-settings" class="btn btn-sm">SETTINGS</button>
          </div>
          <div class="row-2" style="margin-bottom:8px;">
            <button id="btn-switch-map" class="btn btn-sm">SWITCH MAP</button>
            <button id="btn-restart" class="btn btn-sm">RESTART</button>
          </div>
          <button id="btn-leave" class="btn btn-sm" style="width:100%;color:#ff6b7a;">MAIN MENU</button>
        </div>
      </div>

      <!-- SETTINGS MODAL -->
      <div id="settings-overlay" class="modal-overlay hidden">
        <div class="modal-card">
          <div class="modal-title">SETTINGS</div>
          <div class="setting-row">
            <span>Mouse Sensitivity (<span id="val-sens">${this.settings.sensitivity.toFixed(2)}</span>)</span>
            <input id="set-sens" type="range" min="0.2" max="2.5" step="0.05" value="${this.settings.sensitivity}" />
          </div>
          <div class="setting-row">
            <span>Field of View (<span id="val-fov">${this.settings.fov}</span>)</span>
            <input id="set-fov" type="range" min="65" max="105" step="1" value="${this.settings.fov}" />
          </div>
          <div class="setting-row">
            <span>Master Volume (<span id="val-vol">${Math.round(this.settings.volume * 100)}%</span>)</span>
            <input id="set-vol" type="range" min="0" max="1" step="0.05" value="${this.settings.volume}" />
          </div>
          <div class="setting-row">
            <span>Crosshair Size (<span id="val-ch">${this.settings.crosshairSize}px</span>)</span>
            <input id="set-ch" type="range" min="4" max="16" step="1" value="${this.settings.crosshairSize}" />
          </div>
          <div class="setting-row">
            <span>Crosshair Color</span>
            <input id="set-ch-color" type="color" value="${this.settings.crosshairColor}" />
          </div>
          <div class="setting-row">
            <span>Low Graphics (60 FPS Boost)</span>
            <input id="set-low" type="checkbox" ${this.settings.lowGraphics ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Show FPS Counter</span>
            <input id="set-fps" type="checkbox" ${this.settings.showFps ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Invert Mouse Y</span>
            <input id="set-inv" type="checkbox" ${this.settings.invertY ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Bot Count (<span id="val-bots">${this.settings.botCount}</span>)</span>
            <input id="set-bots" type="range" min="0" max="10" step="1" value="${this.settings.botCount}" />
          </div>
          <button id="btn-close-settings" class="btn btn-primary" style="margin-top:16px;">DONE</button>
        </div>
      </div>

      <div id="toast" class="toast hidden"></div>
    `;
  }

  cacheEls() {
    const q = (id) => document.getElementById(id);
    this.el = {
      menu: q('menu-overlay'),
      hud: q('hud-layer'),
      pause: q('pause-overlay'),
      settings: q('settings-overlay'),
      toast: q('toast'),
      assetBadge: q('asset-badge'),
      menuWake: q('menu-wake'),
      menuWakeText: q('menu-wake-text'),
      menuWakeTime: q('menu-wake-time'),
      hudWake: q('hud-wake'),
      hudWakeText: q('hud-wake-text'),
      inputName: q('input-name'),
      inputRoom: q('input-room'),
      inputBots: q('input-bots'),
      menuBotVal: q('menu-bot-val'),
      fps: q('hud-fps'),
      net: q('hud-net'),
      room: q('hud-room'),
      kills: q('hud-kills'),
      goal: q('hud-goal'),
      streak: q('hud-streak'),
      killFeed: q('kill-feed'),
      crosshair: q('crosshair'),
      chTop: q('ch-top'),
      chBot: q('ch-bot'),
      chLeft: q('ch-left'),
      chRight: q('ch-right'),
      hitmarker: q('hitmarker'),
      scope: q('scope-overlay'),
      vignette: q('damage-vignette'),
      hpPanel: q('hp-panel'),
      hp: q('hud-hp'),
      hpFill: q('hp-fill'),
      stance: q('hud-stance'),
      weapon: q('hud-weapon'),
      ammo: q('hud-ammo'),
      reserve: q('hud-reserve'),
      slot1: q('slot-1'),
      slot2: q('slot-2'),
      respawnBanner: q('respawn-banner'),
      respawnSub: q('respawn-sub'),
      winnerBanner: q('winner-banner'),
      winnerTitle: q('winner-title'),
      winnerSub: q('winner-sub'),
      scoreboard: q('scoreboard'),
      sbMeta: q('sb-meta'),
      sbBody: q('sb-body'),
      pauseStatus: q('pause-status'),
      touchControls: q('touch-controls'),
      touchMoveZone: q('touch-move-zone'),
      touchLook: q('touch-look'),
      touchJoy: q('touch-joy'),
      touchKnob: q('touch-knob'),
      touchW1: q('t-btn-w1'),
      touchW2: q('t-btn-w2'),
      rotateHint: q('rotate-hint'),
    };
  }

  bindTouchControls() {
    if (!this.isTouch) return;

    // Portrait orientation hint (non-blocking, dismissible)
    let rotateDismissed = false;
    const checkOrientation = () => {
      if (!this.el.rotateHint) return;
      const isPortrait = window.innerHeight > window.innerWidth;
      this.el.rotateHint.classList.toggle('hidden', !isPortrait || rotateDismissed);
    };
    window.addEventListener('resize', checkOrientation);
    checkOrientation();
    document.getElementById('btn-rotate-dismiss')?.addEventListener('click', () => {
      rotateDismissed = true;
      this.el.rotateHint?.classList.add('hidden');
    });

    // Floating left virtual joystick (touch ANYWHERE on the left 44% of screen)
    let joyId = null;
    let joyCenter = { x: 0, y: 0 };
    const maxRadius = 46;
    const deadzone = 0.14;

    const resetJoy = () => {
      joyId = null;
      this.el.touchJoy.classList.remove('active');
      this.el.touchJoy.style.left = '';
      this.el.touchJoy.style.top = '';
      this.el.touchJoy.style.bottom = '';
      this.el.touchKnob.style.transform = 'translate(0px, 0px)';
      this.cb.onTouchMove?.(0, 0);
    };

    const startJoy = (e) => {
      e.preventDefault();
      if (joyId !== null) return;
      const t = e.changedTouches[0];
      joyId = t.identifier;
      joyCenter = { x: t.clientX, y: t.clientY };
      this.el.touchJoy.classList.add('active');
      this.el.touchJoy.style.left = `${t.clientX - 58}px`;
      this.el.touchJoy.style.top = `${t.clientY - 58}px`;
      this.el.touchJoy.style.bottom = 'auto';
    };

    const moveJoy = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== joyId) continue;
        let dx = t.clientX - joyCenter.x;
        let dy = t.clientY - joyCenter.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxRadius) {
          dx = (dx / dist) * maxRadius;
          dy = (dy / dist) * maxRadius;
        }
        this.el.touchKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        let nx = dx / maxRadius;
        let ny = -dy / maxRadius;
        if (Math.hypot(nx, ny) < deadzone) {
          nx = 0;
          ny = 0;
        }
        this.cb.onTouchMove?.(nx, ny);
      }
    };

    const endJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) resetJoy();
      }
    };

    this.el.touchMoveZone?.addEventListener('touchstart', startJoy, { passive: false });
    this.el.touchMoveZone?.addEventListener('touchmove', moveJoy, { passive: false });
    this.el.touchMoveZone?.addEventListener('touchend', endJoy);
    this.el.touchMoveZone?.addEventListener('touchcancel', resetJoy);

    // Right look/aim drag zone
    let lookId = null;
    let lastLook = { x: 0, y: 0 };
    this.el.touchLook.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (lookId !== null) return;
      const t = e.changedTouches[0];
      lookId = t.identifier;
      lastLook = { x: t.clientX, y: t.clientY };
    }, { passive: false });

    this.el.touchLook.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== lookId) continue;
        const dx = t.clientX - lastLook.x;
        const dy = t.clientY - lastLook.y;
        lastLook = { x: t.clientX, y: t.clientY };
        this.cb.onTouchLook?.(dx, dy);
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookId) lookId = null;
      }
    };
    this.el.touchLook.addEventListener('touchend', endLook);
    this.el.touchLook.addEventListener('touchcancel', endLook);

    // FIRE button with simultaneous drag-to-aim (huge mobile FPS upgrade!)
    const fireBtn = document.getElementById('t-btn-fire');
    if (fireBtn) {
      let fireId = null;
      let fireLast = { x: 0, y: 0 };
      fireBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (fireId !== null) return;
        const t = e.changedTouches[0];
        fireId = t.identifier;
        fireLast = { x: t.clientX, y: t.clientY };
        fireBtn.classList.add('active');
        this.cb.onTouchFire?.(true);
      }, { passive: false });

      fireBtn.addEventListener('touchmove', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier !== fireId) continue;
          const dx = t.clientX - fireLast.x;
          const dy = t.clientY - fireLast.y;
          fireLast = { x: t.clientX, y: t.clientY };
          this.cb.onTouchLook?.(dx, dy);
        }
      }, { passive: false });

      const releaseFire = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier !== fireId) continue;
          fireId = null;
          fireBtn.classList.remove('active');
          this.cb.onTouchFire?.(false);
        }
      };
      fireBtn.addEventListener('touchend', releaseFire, { passive: false });
      fireBtn.addEventListener('touchcancel', () => {
        fireId = null;
        fireBtn.classList.remove('active');
        this.cb.onTouchFire?.(false);
      });
    }

    // Hold Jump
    const jumpBtn = document.getElementById('t-btn-jump');
    if (jumpBtn) {
      jumpBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        jumpBtn.classList.add('active');
        this.cb.onTouchJump?.(true);
      }, { passive: false });
      const releaseJump = (e) => {
        e.preventDefault();
        jumpBtn.classList.remove('active');
        this.cb.onTouchJump?.(false);
      };
      jumpBtn.addEventListener('touchend', releaseJump, { passive: false });
      jumpBtn.addEventListener('touchcancel', releaseJump, { passive: false });
    }

    // Toggle Scope / ADS
    let adsActive = false;
    document.getElementById('t-btn-ads')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      adsActive = !adsActive;
      e.currentTarget.classList.toggle('active', adsActive);
      this.cb.onTouchAds?.(adsActive);
    }, { passive: false });

    // Toggle Crouch
    document.getElementById('t-btn-crouch')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const active = this.cb.onTouchCrouchToggle?.();
      e.currentTarget.classList.toggle('active', Boolean(active));
    }, { passive: false });

    // Reload
    document.getElementById('t-btn-reload')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.cb.onTouchReload?.();
    }, { passive: false });

    // Direct 1-tap weapon switch pills
    this.el.touchW1?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.cb.onTouchWeapon?.('rifle');
    }, { passive: false });
    this.el.touchW2?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.cb.onTouchWeapon?.('sniper');
    }, { passive: false });

    document.getElementById('t-btn-pause')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.cb.onTouchPause?.();
    }, { passive: false });

    document.getElementById('t-btn-scores')?.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.scoreboardHeld = !this.scoreboardHeld;
    }, { passive: false });
  }

  bindEvents() {
    this.root.querySelectorAll('.map-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedMap = btn.dataset.map;
        this.root.querySelectorAll('.map-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.cb.onPreviewMap?.(this.selectedMap);
      });
    });

    this.el.inputBots.addEventListener('input', () => {
      const v = Number(this.el.inputBots.value);
      this.el.menuBotVal.textContent = String(v);
      this.settings.botCount = v;
      document.getElementById('set-bots').value = String(v);
      document.getElementById('val-bots').textContent = String(v);
    });

    const getJoinArgs = () => ({
      name: this.el.inputName.value.trim() || getRandomCallsign(),
      roomCode: (this.el.inputRoom.value || 'PUBLIC').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'PUBLIC',
      mapId: this.selectedMap,
      botCount: Number(this.el.inputBots.value),
    });

    document.getElementById('btn-play').addEventListener('click', () => {
      const args = getJoinArgs();
      this.settings.playerName = args.name;
      this.cb.onSaveSettings?.(this.settings);
      this.updateUrlRoom(args.roomCode);
      this.cb.onJoin?.({ ...args, offline: false });
    });

    document.getElementById('btn-offline').addEventListener('click', () => {
      const args = getJoinArgs();
      this.settings.playerName = args.name;
      this.cb.onSaveSettings?.(this.settings);
      this.cb.onJoin?.({ ...args, offline: true });
    });

    document.getElementById('btn-wake-cancel').addEventListener('click', () => {
      this.cb.onCancelConnect?.();
    });

    document.getElementById('btn-new-room').addEventListener('click', () => {
      const code = randomRoomCode();
      this.el.inputRoom.value = code;
      this.updateUrlRoom(code);
      this.showToast(`Room code set to ${code}`);
    });

    document.getElementById('btn-copy-menu').addEventListener('click', () => this.copyRoomLink());
    document.getElementById('btn-copy-pause').addEventListener('click', () => this.copyRoomLink());
    document.getElementById('btn-menu-settings').addEventListener('click', () => this.toggleSettings(true));
    document.getElementById('btn-pause-settings').addEventListener('click', () => this.toggleSettings(true));
    document.getElementById('btn-close-settings').addEventListener('click', () => this.toggleSettings(false));

    document.getElementById('btn-resume').addEventListener('click', () => this.cb.onResume?.());
    document.getElementById('btn-leave').addEventListener('click', () => this.cb.onLeave?.());
    document.getElementById('btn-restart').addEventListener('click', () => {
      this.cb.onRestart?.();
      this.cb.onResume?.();
    });
    document.getElementById('btn-switch-map').addEventListener('click', () => {
      const next = this.selectedMap === 'outpost' ? 'foundry' : 'outpost';
      this.selectedMap = next;
      this.cb.onChangeMap?.(next);
      this.showToast(`Map switched to ${next.toUpperCase()}`);
    });

    // Live settings bindings
    const bindSetting = (id, handler) => {
      document.getElementById(id).addEventListener('input', handler);
    };
    bindSetting('set-sens', (e) => {
      this.settings.sensitivity = Number(e.target.value);
      document.getElementById('val-sens').textContent = this.settings.sensitivity.toFixed(2);
      this.cb.onSettingsChange?.(this.settings);
    });
    bindSetting('set-fov', (e) => {
      this.settings.fov = Number(e.target.value);
      document.getElementById('val-fov').textContent = String(this.settings.fov);
      this.cb.onSettingsChange?.(this.settings);
    });
    bindSetting('set-vol', (e) => {
      this.settings.volume = Number(e.target.value);
      document.getElementById('val-vol').textContent = `${Math.round(this.settings.volume * 100)}%`;
      this.cb.onSettingsChange?.(this.settings);
    });
    bindSetting('set-ch', (e) => {
      this.settings.crosshairSize = Number(e.target.value);
      document.getElementById('val-ch').textContent = `${this.settings.crosshairSize}px`;
      this.cb.onSettingsChange?.(this.settings);
    });
    bindSetting('set-ch-color', (e) => {
      this.settings.crosshairColor = e.target.value;
      this.cb.onSettingsChange?.(this.settings);
    });
    document.getElementById('set-low').addEventListener('change', (e) => {
      this.settings.lowGraphics = e.target.checked;
      this.cb.onSettingsChange?.(this.settings);
    });
    document.getElementById('set-fps').addEventListener('change', (e) => {
      this.settings.showFps = e.target.checked;
      this.cb.onSettingsChange?.(this.settings);
    });
    document.getElementById('set-inv').addEventListener('change', (e) => {
      this.settings.invertY = e.target.checked;
      this.cb.onSettingsChange?.(this.settings);
    });
    bindSetting('set-bots', (e) => {
      const v = Number(e.target.value);
      this.settings.botCount = v;
      document.getElementById('val-bots').textContent = String(v);
      this.el.inputBots.value = String(v);
      this.el.menuBotVal.textContent = String(v);
      this.cb.onSettingsChange?.(this.settings);
    });

    this.bindTouchControls();
  }

  updateUrlRoom(code) {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  }

  copyRoomLink() {
    const code = (this.el.inputRoom.value || 'PUBLIC').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'PUBLIC';
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    const link = url.toString();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(link)
        .then(() => this.showToast(`Copied invite link: ?room=${code}`))
        .catch(() => this.showToast(`Share URL: ${link}`));
    } else {
      this.showToast(`Share URL: ${link}`);
    }
  }

  showToast(text) {
    this.el.toast.textContent = text;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.add('hidden'), 2400);
  }

  toggleSettings(open) {
    this.settingsOpen = open;
    this.el.settings.classList.toggle('hidden', !open);
    if (!open) this.cb.onSaveSettings?.(this.settings);
  }

  setMode(mode) {
    this.el.menu.classList.toggle('hidden', mode !== 'menu');
    this.el.hud.classList.toggle('hidden', mode === 'menu');
    if (mode === 'menu') {
      this.el.pause.classList.add('hidden');
      this.el.killFeed.innerHTML = '';
    }
  }

  setPaused(paused) {
    this.paused = paused;
    this.el.pause.classList.toggle('hidden', !paused);
    if (paused) {
      this.el.pauseStatus.textContent = this.statusText;
    } else {
      this.toggleSettings(false);
    }
  }

  setStatus(text) {
    this.statusText = text;
    this.el.pauseStatus.textContent = text;
  }

  setWakingUp(info) {
    const active = Boolean(info);
    this.el.menuWake.classList.toggle('hidden', !active);
    this.el.hudWake.classList.toggle('hidden', !active);
    const playBtn = document.getElementById('btn-play');
    if (playBtn) {
      playBtn.disabled = active;
      playBtn.textContent = active ? 'CONNECTING...' : 'PLAY ONLINE';
    }
    if (active) {
      this.el.menuWakeText.textContent = info.message;
      this.el.menuWakeTime.textContent = `Retrying... ${info.elapsedSec}s / ${info.maxSec}s`;
      this.el.hudWakeText.textContent = `${info.message} (${info.elapsedSec}s / ${info.maxSec}s)`;
    }
  }

  setAssetsInfo(info) {
    const parts = [];
    if (info.hasHDRI) parts.push('1K HDRI');
    if (info.textureCount) parts.push(`${info.textureCount} PBR sets`);
    if (info.hasSoldierGLB) parts.push('Rigged GLB soldiers');
    this.el.assetBadge.textContent = parts.length ? `Loaded: ${parts.join(' · ')}` : 'Procedural assets active';
  }

  setScoreboardVisible(visible) {
    this.scoreboardHeld = visible;
  }

  triggerHitMarker({ headshot, killed }) {
    const hm = this.el.hitmarker;
    hm.classList.remove('hs', 'kill', 'show');
    void hm.offsetWidth;
    if (headshot) hm.classList.add('hs');
    else if (killed) hm.classList.add('kill');
    hm.classList.add('show');
    clearTimeout(this.hitTimer);
    this.hitTimer = setTimeout(() => hm.classList.remove('show'), headshot || killed ? 190 : 120);
  }

  pushKillFeed(evt) {
    const item = document.createElement('div');
    item.className = 'kf-item';
    if (evt.isSelfKiller) item.classList.add('self-kill');
    else if (evt.isSelfVictim) item.classList.add('self-death');

    const wLabel = evt.weapon === 'sniper' ? 'KESTREL' : 'VEX-47';
    item.innerHTML = `
      <span>${evt.killerName}</span>
      <span class="kf-weapon">${wLabel}</span>
      ${evt.headshot ? '<span class="kf-hs">HS</span>' : ''}
      <span style="color:#b8c5d3;">${evt.victimName}</span>
    `;
    this.el.killFeed.prepend(item);
    while (this.el.killFeed.children.length > 5) {
      this.el.killFeed.lastElementChild.remove();
    }
    setTimeout(() => item.remove(), 5500);
  }

  update(state) {
    if (state.mode === 'menu') return;
    const p = this.prevHud;

    const showFps = Boolean(this.settings.showFps);
    if (p.showFps !== showFps) {
      this.el.fps.classList.toggle('hidden', !showFps);
      p.showFps = showFps;
    }
    if (p.fps !== state.fps) {
      this.el.fps.textContent = `${state.fps} FPS`;
      p.fps = state.fps;
    }

    const netText = state.online ? `ONLINE · ${state.pingMs}ms` : 'OFFLINE BOTS';
    if (p.netText !== netText) {
      this.el.net.textContent = netText;
      this.el.net.classList.toggle('online', state.online);
      p.netText = netText;
    }
    const roomText = `${state.mapId.toUpperCase()} · ${state.roomCode}`;
    if (p.roomText !== roomText) {
      this.el.room.textContent = roomText;
      p.roomText = roomText;
    }

    if (p.kills !== state.kills) {
      this.el.kills.textContent = String(state.kills);
      p.kills = state.kills;
    }
    if (p.scoreLimit !== state.scoreLimit) {
      this.el.goal.textContent = String(state.scoreLimit);
      p.scoreLimit = state.scoreLimit;
    }
    if (p.streak !== state.streak) {
      this.el.streak.textContent = String(state.streak);
      p.streak = state.streak;
    }

    const hpInt = Math.max(0, Math.round(state.hp));
    if (p.hpInt !== hpInt) {
      this.el.hp.textContent = String(hpInt);
      this.el.hpFill.style.width = `${Math.min(100, hpInt)}%`;
      this.el.hpPanel.classList.toggle('low', hpInt <= 35);
      p.hpInt = hpInt;
    }

    const stance = state.reloading
      ? 'RELOADING...'
      : state.crouching
      ? 'CROUCHING'
      : state.sprinting
      ? 'SPRINTING'
      : 'READY';
    if (p.stance !== stance) {
      this.el.stance.textContent = stance;
      p.stance = stance;
    }

    if (p.weaponName !== state.weaponName) {
      this.el.weapon.textContent = state.weaponName;
      this.el.slot1.classList.toggle('slot-active', state.weaponId === 'rifle');
      this.el.slot2.classList.toggle('slot-active', state.weaponId === 'sniper');
      this.el.touchW1?.classList.toggle('active', state.weaponId === 'rifle');
      this.el.touchW2?.classList.toggle('active', state.weaponId === 'sniper');
      p.weaponName = state.weaponName;
    }
    const ammoStr = state.reloading ? '--' : String(state.ammo);
    if (p.ammoStr !== ammoStr) {
      this.el.ammo.textContent = ammoStr;
      p.ammoStr = ammoStr;
    }
    if (p.reserve !== state.reserve) {
      this.el.reserve.textContent = String(state.reserve);
      p.reserve = state.reserve;
    }

    const vig = Math.round((state.damageFlash || 0) * 20) / 20;
    if (p.vig !== vig) {
      this.el.vignette.style.opacity = String(vig);
      p.vig = vig;
    }

    // Crosshair & Sniper scope
    const showScope = state.scopeActive && state.alive;
    if (p.showScope !== showScope) {
      this.el.scope.classList.toggle('hidden', !showScope);
      p.showScope = showScope;
    }
    const showCh = !state.scopeActive && state.alive;
    if (p.showCh !== showCh) {
      this.el.crosshair.classList.toggle('hidden', !showCh);
      p.showCh = showCh;
    }
    if (showCh) {
      const len = this.settings.crosshairSize || 8;
      const gap = state.spreadPx || 6;
      const col = this.settings.crosshairColor || '#4dffb8';
      const chKey = `${len}|${gap}|${col}`;
      if (p.chKey !== chKey) {
        this.el.crosshair.style.setProperty('--ch-color', col);
        this.el.chTop.style.cssText = `width:2px;height:${len}px;left:-1px;top:${-gap - len}px;`;
        this.el.chBot.style.cssText = `width:2px;height:${len}px;left:-1px;top:${gap}px;`;
        this.el.chLeft.style.cssText = `height:2px;width:${len}px;top:-1px;left:${-gap - len}px;`;
        this.el.chRight.style.cssText = `height:2px;width:${len}px;top:-1px;left:${gap}px;`;
        p.chKey = chKey;
      }
    }

    // Respawn / Winner banners
    const showRespawn = !state.alive && !state.winner;
    if (p.showRespawn !== showRespawn) {
      this.el.respawnBanner.classList.toggle('hidden', !showRespawn);
      p.showRespawn = showRespawn;
    }
    if (showRespawn) {
      const rs = state.respawnTimer.toFixed(1);
      if (p.rs !== rs) {
        this.el.respawnSub.textContent = `Respawning in ${rs}s`;
        p.rs = rs;
      }
    }

    const hasWin = Boolean(state.winner);
    if (p.hasWin !== hasWin) {
      this.el.winnerBanner.classList.toggle('hidden', !hasWin);
      p.hasWin = hasWin;
    }
    if (hasWin) {
      const winText = `${state.winner.name} WINS`;
      if (p.winText !== winText) {
        this.el.winnerTitle.textContent = winText;
        this.el.winnerSub.textContent = `${state.winner.kills} eliminations · Starting next match...`;
        p.winText = winText;
      }
    }

    // Scoreboard
    const showBoard = this.scoreboardHeld || hasWin;
    if (p.showBoard !== showBoard) {
      this.el.scoreboard.classList.toggle('hidden', !showBoard);
      p.showBoard = showBoard;
    }
    if (showBoard) {
      const sbHtml = (state.scoreboard || []).map((row) => `
        <tr class="${row.isSelf ? 'self-row' : ''}">
          <td>${row.name}${row.isBot ? ' <span style="color:#ff9f43;font-size:10px;">BOT</span>' : ''}</td>
          <td>${row.kills}</td>
          <td>${row.deaths}</td>
          <td>${row.headshots}</td>
          <td>${row.score}</td>
        </tr>
      `).join('');
      if (p.sbHtml !== sbHtml) {
        this.el.sbMeta.textContent = roomText;
        this.el.sbBody.innerHTML = sbHtml;
        p.sbHtml = sbHtml;
      }
    }
  }
}
