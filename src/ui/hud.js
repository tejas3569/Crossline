import { MAP_LIST } from '../../shared/mapData.js';
import { PLAYER } from '../../shared/constants.js';
import { WEAPON_ORDER, getWeapon } from '../../shared/weapons.js';
import { isTouchDevice } from '../game/settings.js';
import {
  addFriend,
  removeFriend,
  saveProfile,
  xpForLevel,
  loadTouchLayout,
  saveTouchLayout,
  clearTouchLayout,
} from '../game/profile.js';

const SVG_ICONS = {
  pause: `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1"/><rect x="13.8" y="5" width="4.2" height="14" rx="1"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.66.08 1.24.46 1.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>`,
  bullet: `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" style="transform:rotate(32deg)"><path d="M12 2c-1.9 2.2-2.8 4.8-2.8 7.5V19h5.6V9.5C14.8 6.8 13.9 4.2 12 2zM9.2 20.5h5.6V22H9.2z"/></svg>`,
  scope: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7.2"/><line x1="12" y1="2.5" x2="12" y2="7.5"/><line x1="12" y1="16.5" x2="12" y2="21.5"/><line x1="2.5" y1="12" x2="7.5" y2="12"/><line x1="16.5" y1="12" x2="21.5" y2="12"/></svg>`,
  jump: `<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M12 3.5l7.5 7.5h-4.3v3.2H8.8V11H4.5L12 3.5z"/><rect x="8.8" y="15.6" width="6.4" height="2" rx="0.6"/><rect x="8.8" y="18.8" width="6.4" height="1.8" rx="0.6"/></svg>`,
  crouch: `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><circle cx="13.5" cy="5.5" r="2.2"/><path d="M11.6 9.1c.9-.7 2.2-.6 3 .2l2.1 2.2 2.4-.9c.6-.2 1.2.1 1.4.7.2.6-.1 1.2-.7 1.4l-3.2 1.2c-.4.2-.9.1-1.3-.3l-1-1.1-1.6 2.1 2.6 2.1c.5.4.6 1.1.2 1.6l-1.9 2.4c-.4.5-1.1.6-1.6.2-.5-.4-.6-1.1-.2-1.6l1.2-1.5-2.9-2.2-2.7 2.4c-.5.4-1.2.4-1.6-.1s-.4-1.2.1-1.6l3.9-3.4c.1-.1.2-.2.3-.3l1.7-2.6-1.9.4c-.6.1-1.2-.3-1.3-.9-.1-.6.3-1.2.9-1.3l3.1-.6z"/></svg>`,
  reload: `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4.5 11.5A7.6 7.6 0 0117.7 6.8M17.7 6.8V3.5M17.7 6.8h-3.3"/><path d="M19.5 12.5A7.6 7.6 0 016.3 17.2M6.3 17.2v3.3M6.3 17.2h3.3"/><line x1="9.5" y1="14.5" x2="11.5" y2="9.5" stroke-width="1.8"/><line x1="12.5" y1="14.5" x2="14.5" y2="9.5" stroke-width="1.8"/></svg>`,
  boost: `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" width="20" height="20" fill="#46d958"><path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/></svg>`,
  bullets3: `<svg viewBox="0 0 36 22" width="30" height="18" fill="#e8b83a"><path d="M8 2L3 20h4L12 2zM19 2L14 20h4L23 2zM30 2L25 20h4L34 2z"/></svg>`,
  gunSmg: `<svg viewBox="0 0 38 16" width="24" height="10" fill="currentColor"><path d="M2 7h9V5h13v2h10v2H24v1h-5l-1 4h-2.5l1-4H9l-3 3H2z"/></svg>`,
  gunRifle: `<svg viewBox="0 0 42 16" width="26" height="10" fill="currentColor"><path d="M2 8h9V6h12v1h7l1-1h2v2h7v1h-7v1h-8l-1 4h-3l1-4h-6l-2 4h-3l1-4H8l-4 3H2z"/></svg>`,
  gunSniper: `<svg viewBox="0 0 48 16" width="30" height="10" fill="currentColor"><path d="M1 10h8V8h10V6h9v2h19v1H29v1h-5l-1 4h-2l.6-4h-5l-1.5 3h-2.5l1-3H9l-5 3H1z"/></svg>`,
  gunShotgun: `<svg viewBox="0 0 42 16" width="26" height="10" fill="currentColor"><path d="M1 11l8-3h29v2H17l-2 3h-2l1-2-9 2z"/></svg>`,
  gunDmr: `<svg viewBox="0 0 44 16" width="28" height="10" fill="currentColor"><path d="M1 9h9V7h11V5h7v2h15v2H28v1h-4l-1 4h-2.5l1-4H15l-1.5 3H11l1-3H9l-5 2H1z"/></svg>`,
  hsIcon: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="22"/><line x1="2" y1="12" x2="8" y2="12"/><line x1="16" y1="12" x2="22" y2="12"/></svg>`,
  check: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`,
};

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function formatTimer(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export class HudManager {
  constructor(root, settings, profile, callbacks = {}) {
    this.root = root;
    this.settings = settings;
    this.profile = profile;
    this.cb = callbacks;

    this.selectedMap = 'outpost';
    this.activeTab = 'play'; // 'play' | 'friends' | 'account'
    this.taskTab = 'daily';  // 'daily' | 'weekly'
    this.pendingJoinMode = null; // { roomCode, offline }
    this.queueTimer = null;
    this.queueSeconds = 0;
    this.layoutEditMode = false;
    this.touchLayout = loadTouchLayout();
    this.weaponPreviews = {};
    this.deferredInstallPrompt = null;
    this.hitTimer = null;
    this.toastTimer = null;
    this.scoreboardHeld = false;
    this.paused = false;
    this.statusText = 'Ready';
    this.isTouch = isTouchDevice();
    this.prevHud = {};

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
    });

    const params = new URLSearchParams(window.location.search);
    const urlRoom = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    this.roomCode = urlRoom || randomRoomCode();
    this.settings.playerName = this.profile.name;

    this.render();
    this.cacheEls();
    this.bindEvents();
    this.applySavedTouchLayout();
    this.refreshTasks();
    this.refreshFriends();
    this.refreshAccount();
  }

  render() {
    this.root.innerHTML = `
      <!-- ===== LOBBY SHELL (landscape-first, zero scrolling at 844x390) ===== -->
      <div id="menu-overlay" class="lobby-overlay">
        <!-- Top Navigation Bar -->
        <header class="lobby-topbar">
          <div class="lobby-tabs">
            <button id="tab-play" class="nav-tab active" type="button">PLAY</button>
            <button id="tab-friends" class="nav-tab" type="button">FRIENDS</button>
            <button id="tab-account" class="nav-tab" type="button">ACCOUNT</button>
          </div>
          <div class="lobby-topbar-right">
            <span id="lobby-level-pill" class="lvl-pill">LVL ${this.profile.level}</span>
            <button id="btn-top-settings" class="icon-btn" type="button" title="Settings" aria-label="Settings">${SVG_ICONS.gear}</button>
          </div>
        </header>

        <!-- TAB 1: PLAY -->
        <section id="panel-play" class="lobby-play-grid">
          <div class="lobby-left">
            <div class="lobby-logo">CROSSLINE</div>
            <div class="lobby-map-pills">
              ${MAP_LIST.map((m) => `
                <button class="map-chip ${m.id === this.selectedMap ? 'active' : ''}" data-map="${m.id}" type="button">${m.name}</button>
              `).join('')}
            </div>
            <div id="asset-badge" class="lobby-asset-note">Loading assets...</div>
          </div>

          <div class="lobby-center">
            <div class="hero-nameplate">
              <span id="lobby-player-name" class="hero-name">${this.profile.name}</span>
              <button id="btn-invite" class="invite-btn" type="button">INVITE</button>
            </div>
            <div id="menu-wake" class="wake-banner hidden">
              <div class="wake-banner-row">
                <span class="wake-dot"></span>
                <span id="menu-wake-text">Waking up server, please wait about a minute</span>
              </div>
              <div class="wake-meta">
                <span id="menu-wake-time">0s / 105s</span>
                <button id="btn-wake-cancel" class="wake-cancel-btn" type="button">CANCEL</button>
              </div>
            </div>
          </div>

          <div class="lobby-right">
            <div class="tasks-card">
              <div class="task-tabs">
                <button id="btn-task-daily" class="task-tab active" type="button">DAILY</button>
                <button id="btn-task-weekly" class="task-tab" type="button">WEEKLY</button>
              </div>
              <div id="tasks-list" class="tasks-list"></div>
            </div>

            <div class="lobby-actions">
              <div class="row-2">
                <button id="btn-private" class="btn btn-dark" type="button">PRIVATE</button>
                <button id="btn-queue" class="btn btn-dark" type="button">QUEUE</button>
              </div>
              <div id="queue-bar" class="queue-bar hidden">
                <span id="queue-status">Searching... 0:00</span>
                <button id="btn-queue-cancel" class="wake-cancel-btn" type="button">CANCEL</button>
              </div>
              <button id="btn-play" class="btn btn-play-main" type="button">PLAY</button>
            </div>
          </div>
        </section>

        <!-- TAB 2: FRIENDS -->
        <section id="panel-friends" class="lobby-subpanel hidden">
          <div class="subpanel-card">
            <div class="sub-head">
              <h2>FRIENDS</h2>
              <div class="friend-code-row">
                <span>My Code: <strong id="my-friend-code">${this.profile.friendCode}</strong></span>
                <button id="btn-copy-fcode" class="btn btn-sm" type="button">COPY</button>
              </div>
            </div>
            <div class="add-friend-row">
              <input id="input-friend-code" class="text-input" maxlength="12" placeholder="Friend code (e.g. XL-9K2M1A)" />
              <input id="input-friend-name" class="text-input" maxlength="16" placeholder="Name (optional)" />
              <button id="btn-add-friend" class="btn btn-amber btn-sm" type="button">ADD</button>
            </div>
            <div id="friends-msg" class="inline-note">Saved locally in your browser (free hosting — no online friend database).</div>
            <div id="friends-list" class="friends-list"></div>
          </div>
        </section>

        <!-- TAB 3: ACCOUNT -->
        <section id="panel-account" class="lobby-subpanel hidden">
          <div class="subpanel-card account-grid">
            <div class="acc-left">
              <div class="acc-badge">GUEST PROFILE</div>
              <div class="acc-lvl-row">
                <span id="acc-level" class="acc-level">LVL 1</span>
                <span id="acc-xp-text" class="acc-xp-text">0 / 200 XP</span>
              </div>
              <div class="xp-bar"><div id="acc-xp-fill" class="xp-fill" style="width:0%"></div></div>
              <label class="field-label" style="margin-top:10px;">Display Name</label>
              <div class="add-friend-row">
                <input id="input-acc-name" class="text-input" maxlength="16" value="${this.profile.name}" />
                <button id="btn-save-name" class="btn btn-amber btn-sm" type="button">SAVE</button>
              </div>
              <button id="btn-logout" class="btn btn-danger btn-sm" style="margin-top:12px;" type="button">LOG OUT</button>
            </div>
            <div class="acc-right">
              <h3>LIFETIME STATS</h3>
              <div class="stats-grid">
                <div class="stat-box"><span id="st-kills">0</span><label>KILLS</label></div>
                <div class="stat-box"><span id="st-deaths">0</span><label>DEATHS</label></div>
                <div class="stat-box"><span id="st-kd">0.00</span><label>K/D</label></div>
                <div class="stat-box"><span id="st-hs">0</span><label>HEADSHOTS</label></div>
                <div class="stat-box"><span id="st-matches">0</span><label>MATCHES</label></div>
                <div class="stat-box"><span id="st-wins">0</span><label>WINS</label></div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- ===== 3-SECOND MATCH INTRO OVERLAY ===== -->
      <div id="intro-overlay" class="intro-overlay hidden">
        <div class="intro-content">
          <div class="intro-mode">TEAM DEATHMATCH</div>
          <h1 id="intro-map-name" class="intro-map">OUTPOST</h1>
          <div class="intro-bar"><div id="intro-bar-fill" class="intro-bar-fill"></div></div>
          <button id="btn-intro-skip" class="btn btn-dark btn-sm" type="button" style="margin-top:12px;">SKIP</button>
        </div>
      </div>

      <!-- ===== SELECT CLASS (5 cards over blurred map, rendered from same 3D models!) ===== -->
      <div id="class-overlay" class="modal-overlay hidden">
        <div class="class-screen">
          <div class="class-header">
            <h2 class="class-title">SELECT CLASS</h2>
            <button id="btn-close-class" class="icon-btn" type="button" aria-label="Close">✕</button>
          </div>
          <div class="class-grid-5">
            ${WEAPON_ORDER.map((id) => {
              const w = getWeapon(id);
              return `
                <button class="class-card" data-weapon="${id}" type="button">
                  <div class="class-art" id="preview-${id}">
                    <span class="class-fallback-tag">${w.name}</span>
                  </div>
                  <div class="class-name">${w.label}</div>
                  <div class="class-stat">Range: ${w.rangeLabel}</div>
                  <div class="class-stat">Ammo: ${w.magSize}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <!-- ===== PRIVATE ROOM MODAL ===== -->
      <div id="private-overlay" class="modal-overlay hidden">
        <div class="modal-card">
          <div class="modal-title">PRIVATE ROOM</div>
          <div class="field">
            <div class="field-label">Create or Share Your Room</div>
            <div class="add-friend-row">
              <input id="private-create-code" class="text-input" readonly value="${this.roomCode}" />
              <button id="btn-private-new" class="btn btn-sm" type="button">NEW</button>
              <button id="btn-private-copy" class="btn btn-sm" type="button">COPY</button>
            </div>
            <button id="btn-private-host" class="btn btn-amber" style="width:100%;margin-top:8px;" type="button">CREATE & PLAY</button>
          </div>
          <div class="field" style="margin-top:12px;border-top:1px solid var(--border);padding-top:12px;">
            <div class="field-label">Join by Room Code</div>
            <div class="add-friend-row">
              <input id="private-join-code" class="text-input" maxlength="10" placeholder="Enter code" />
              <button id="btn-private-join" class="btn btn-dark btn-sm" type="button">JOIN</button>
            </div>
          </div>
          <button id="btn-private-close" class="btn btn-sm" style="width:100%;margin-top:8px;" type="button">CANCEL</button>
        </div>
      </div>

      <!-- ===== LOG OUT CONFIRM MODAL ===== -->
      <div id="logout-overlay" class="modal-overlay hidden">
        <div class="modal-card" style="max-width:340px;text-align:center;">
          <div class="modal-title">LOG OUT?</div>
          <p class="inline-note" style="margin-bottom:14px;">This resets your local guest name, level, stats, tasks and friends list saved in this browser.</p>
          <div class="row-2">
            <button id="btn-logout-cancel" class="btn btn-dark btn-sm" type="button">CANCEL</button>
            <button id="btn-logout-confirm" class="btn btn-danger btn-sm" type="button">LOG OUT</button>
          </div>
        </div>
      </div>

      <!-- ===== PORTRAIT / IOS INSTALL HINT ===== -->
      <div id="rotate-overlay" class="rotate-banner hidden">
        <span>Rotate sideways for best landscape play</span>
        <button id="btn-a2hs" class="btn btn-amber btn-sm" type="button">ADD TO HOME</button>
        <button id="btn-rotate-ok" class="btn btn-dark btn-sm" type="button">OK</button>
      </div>

      <!-- ===== MATCH HUD ===== -->
      <div id="hud-layer" class="hud-layer hidden">
        <div id="damage-vignette" class="damage-vignette"></div>
        <div id="boost-vignette" class="boost-vignette"></div>

        <div id="scope-overlay" class="scope-overlay hidden">
          <div class="scope-h"></div>
          <div class="scope-v"></div>
          <div class="scope-dot"></div>
        </div>

        <div class="top-left-bar">
          <button id="btn-hud-pause" class="hud-pause-btn interactive" type="button" title="Pause">${SVG_ICONS.pause}</button>
          <span id="hud-fps" class="hud-mini-stat">60 FPS</span>
          <span id="hud-net" class="hud-mini-stat">OFFLINE</span>
        </div>

        <div class="top-center-score">
          <div class="team-score blue" id="hud-blue">0</div>
          <div class="center-match-box">
            <div class="match-mode">TDM</div>
            <div id="hud-timer" class="match-timer">4:00</div>
          </div>
          <div class="team-score red" id="hud-red">0</div>
        </div>

        <div id="kill-feed" class="kill-feed"></div>
        <div id="hud-wake" class="hud-wake-pill hidden">
          <span class="wake-dot"></span>
          <span id="hud-wake-text">Waking up server, please wait about a minute</span>
        </div>

        <div id="crosshair" class="crosshair">
          <div class="ch-dot"></div>
          <div id="ch-top" class="ch-line"></div>
          <div id="ch-bot" class="ch-line"></div>
          <div id="ch-left" class="ch-line"></div>
          <div id="ch-right" class="ch-line"></div>
        </div>
        <div id="hitmarker" class="hitmarker"></div>
        <div id="damage-dir" class="damage-dir"></div>

        <div id="hp-panel" class="bottom-left-hp">
          <div class="hp-row-clean">
            <span class="hp-plus">${SVG_ICONS.plus}</span>
            <span id="hud-hp" class="hp-val">${PLAYER.MAX_HP}</span>
            <span class="hp-label">HP</span>
          </div>
          <div class="hp-bar"><div id="hp-fill" class="hp-fill" style="width:100%;"></div></div>
        </div>

        <div class="bottom-right-ammo">
          <div class="ammo-caption">Ammo</div>
          <div class="ammo-row-clean">
            <span id="hud-ammo" class="ammo-val">30</span>
            <span class="ammo-reserve">/ <span id="hud-reserve">150</span></span>
            <span class="ammo-bullets">${SVG_ICONS.bullets3}</span>
          </div>
        </div>

        <!-- Death Screen: Eliminated By + killer HP + current gun card + working buttons -->
        <div id="respawn-banner" class="death-overlay hidden">
          <div class="death-card">
            <div class="death-eyebrow">ELIMINATED BY</div>
            <div class="death-killer-row">
              <span id="death-killer-name" class="death-killer-name">ENEMY</span>
              <span id="death-killer-team" class="death-team-badge red">RED</span>
            </div>
            <div class="death-hp-track"><div id="death-killer-hp-fill" class="death-hp-fill" style="width:100%"></div></div>
            <div id="death-killer-hp-text" class="death-hp-text">HP 100</div>

            <div class="death-gun-card">
              <img id="death-gun-img" alt="Current Gun" class="death-gun-img" />
              <div>
                <div id="death-gun-name" class="death-gun-name">Assault Rifle</div>
                <div id="death-gun-meta" class="death-gun-meta">Ammo: 30</div>
              </div>
            </div>

            <div class="death-actions">
              <button id="btn-death-respawn" class="btn btn-amber" type="button">RESPAWN (3.0s)</button>
              <div class="row-2">
                <button id="btn-death-class" class="btn btn-dark btn-sm" type="button">CHANGE CLASS</button>
                <button id="btn-death-board" class="btn btn-dark btn-sm" type="button">SCOREBOARD</button>
              </div>
              <div class="row-2">
                <button id="btn-death-settings" class="btn btn-dark btn-sm" type="button">SETTINGS</button>
                <button id="btn-death-pause" class="btn btn-dark btn-sm" type="button">PAUSE</button>
              </div>
            </div>
          </div>
        </div>

        <div id="winner-banner" class="center-banner hidden">
          <div class="banner-title win" id="winner-title">MATCH OVER</div>
          <div id="winner-sub" class="banner-sub"></div>
        </div>

        <div id="scoreboard" class="scoreboard hidden">
          <div class="sb-header">
            <div class="sb-title">SCOREBOARD</div>
            <div id="sb-meta" class="score-meta"></div>
          </div>
          <table class="sb-table">
            <thead>
              <tr><th>PLAYER</th><th>TEAM</th><th>K</th><th>D</th><th>HS</th><th>SCORE</th></tr>
            </thead>
            <tbody id="sb-body"></tbody>
          </table>
        </div>

        <!-- Touch controls (active on touch devices or during Layout Edit preview) -->
        <div id="touch-controls" class="touch-controls ${this.isTouch ? '' : 'hidden'}">
          <div id="touch-move-zone" class="touch-move-zone"></div>
          <div id="touch-look" class="touch-look-zone"></div>

          <div id="touch-joy" class="touch-joystick" data-layout-id="joy">
            <div id="touch-knob" class="touch-stick-knob"></div>
          </div>

          <button id="t-btn-fire-left" class="touch-btn fire-left" data-layout-id="fireLeft" type="button" aria-label="Fire">${SVG_ICONS.bullet}</button>
          <button id="t-btn-fire" class="touch-btn fire" data-layout-id="fireRight" type="button" aria-label="Fire">${SVG_ICONS.bullet}</button>
          <button id="t-btn-ads" class="touch-btn ads" data-layout-id="ads" type="button" aria-label="Aim">${SVG_ICONS.scope}</button>
          <button id="t-btn-jump" class="touch-btn jump" data-layout-id="jump" type="button" aria-label="Jump">${SVG_ICONS.jump}</button>
          <button id="t-btn-crouch" class="touch-btn crouch" data-layout-id="crouch" type="button" aria-label="Crouch">${SVG_ICONS.crouch}</button>
          <button id="t-btn-reload" class="touch-btn reload" data-layout-id="reload" type="button" aria-label="Reload">${SVG_ICONS.reload}</button>
          <button id="t-btn-boost" class="touch-btn boost" data-layout-id="boost" type="button" aria-label="Boost"><span id="boost-icon">${SVG_ICONS.boost}</span><span id="boost-cd" class="boost-cd hidden">5</span></button>

          <div id="layout-editor-bar" class="layout-editor-bar hidden">
            <span>Drag buttons to reposition</span>
            <button id="btn-layout-reset" class="btn btn-dark btn-sm" type="button">RESET</button>
            <button id="btn-layout-save" class="btn btn-amber btn-sm" type="button">SAVE</button>
          </div>
        </div>
      </div>

      <!-- ===== PAUSE MENU (Resume, Settings, Leave + Class shortcut) ===== -->
      <div id="pause-overlay" class="modal-overlay hidden">
        <div class="modal-card" style="max-width:340px;">
          <div class="modal-title">PAUSED</div>
          <div id="pause-status" class="score-meta" style="margin-bottom:12px;"></div>
          <button id="btn-resume" class="btn btn-amber" style="width:100%;margin-bottom:8px;" type="button">RESUME</button>
          <button id="btn-pause-settings" class="btn btn-dark" style="width:100%;margin-bottom:8px;" type="button">SETTINGS</button>
          <button id="btn-pause-class" class="btn btn-dark" style="width:100%;margin-bottom:8px;" type="button">CHANGE CLASS</button>
          <button id="btn-leave" class="btn btn-danger" style="width:100%;" type="button">LEAVE</button>
        </div>
      </div>

      <!-- ===== SETTINGS MODAL (Sensitivity, Sound, Graphics, Button Layout) ===== -->
      <div id="settings-overlay" class="modal-overlay hidden">
        <div class="modal-card">
          <div class="modal-title">SETTINGS</div>
          <div class="setting-row">
            <span>Sensitivity (<span id="val-sens">${this.settings.sensitivity.toFixed(2)}</span>)</span>
            <input id="set-sens" type="range" min="0.2" max="2.5" step="0.05" value="${this.settings.sensitivity}" />
          </div>
          <div class="setting-row">
            <span>Sound Volume (<span id="val-vol">${Math.round(this.settings.volume * 100)}%</span>)</span>
            <input id="set-vol" type="range" min="0" max="1" step="0.05" value="${this.settings.volume}" />
          </div>
          <div class="setting-row">
            <span>Graphics Quality</span>
            <div class="gfx-toggle">
              <button id="btn-gfx-low" class="btn btn-sm ${this.settings.lowGraphics ? 'btn-amber' : 'btn-dark'}" type="button">LOW</button>
              <button id="btn-gfx-high" class="btn btn-sm ${!this.settings.lowGraphics ? 'btn-amber' : 'btn-dark'}" type="button">HIGH</button>
            </div>
          </div>
          <div class="setting-row">
            <span>Show FPS Counter</span>
            <input id="set-fps" type="checkbox" ${this.settings.showFps ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Auto Shoot (enemy in crosshair)</span>
            <input id="set-auto-shoot" type="checkbox" ${this.settings.autoShoot ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Auto Scope (scoped guns)</span>
            <input id="set-auto-scope" type="checkbox" ${this.settings.autoScope ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Button Layout</span>
            <button id="btn-open-layout" class="btn btn-dark btn-sm" type="button">CUSTOMIZE</button>
          </div>
          <button id="btn-close-settings" class="btn btn-amber" style="width:100%;margin-top:14px;" type="button">DONE</button>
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
      introOverlay: q('intro-overlay'),
      introMapName: q('intro-map-name'),
      introBarFill: q('intro-bar-fill'),
      rotateOverlay: q('rotate-overlay'),
      classOverlay: q('class-overlay'),
      privateOverlay: q('private-overlay'),
      logoutOverlay: q('logout-overlay'),
      toast: q('toast'),
      assetBadge: q('asset-badge'),
      panelPlay: q('panel-play'),
      panelFriends: q('panel-friends'),
      panelAccount: q('panel-account'),
      tabPlay: q('tab-play'),
      tabFriends: q('tab-friends'),
      tabAccount: q('tab-account'),
      lobbyLevelPill: q('lobby-level-pill'),
      lobbyPlayerName: q('lobby-player-name'),
      tasksList: q('tasks-list'),
      btnTaskDaily: q('btn-task-daily'),
      btnTaskWeekly: q('btn-task-weekly'),
      queueBar: q('queue-bar'),
      queueStatus: q('queue-status'),
      menuWake: q('menu-wake'),
      menuWakeText: q('menu-wake-text'),
      menuWakeTime: q('menu-wake-time'),
      hudWake: q('hud-wake'),
      hudWakeText: q('hud-wake-text'),
      privateCreateCode: q('private-create-code'),
      privateJoinCode: q('private-join-code'),
      friendsList: q('friends-list'),
      friendsMsg: q('friends-msg'),
      myFriendCode: q('my-friend-code'),
      inputFriendCode: q('input-friend-code'),
      inputFriendName: q('input-friend-name'),
      inputAccName: q('input-acc-name'),
      accLevel: q('acc-level'),
      accXpText: q('acc-xp-text'),
      accXpFill: q('acc-xp-fill'),
      fps: q('hud-fps'),
      net: q('hud-net'),
      blue: q('hud-blue'),
      red: q('hud-red'),
      timer: q('hud-timer'),
      killFeed: q('kill-feed'),
      crosshair: q('crosshair'),
      chTop: q('ch-top'),
      chBot: q('ch-bot'),
      chLeft: q('ch-left'),
      chRight: q('ch-right'),
      hitmarker: q('hitmarker'),
      damageDir: q('damage-dir'),
      boostVignette: q('boost-vignette'),
      boostBtn: q('t-btn-boost'),
      boostIcon: q('boost-icon'),
      boostCd: q('boost-cd'),
      scope: q('scope-overlay'),
      vignette: q('damage-vignette'),
      hpPanel: q('hp-panel'),
      hp: q('hud-hp'),
      hpFill: q('hp-fill'),
      ammo: q('hud-ammo'),
      reserve: q('hud-reserve'),
      respawnBanner: q('respawn-banner'),
      deathKillerName: q('death-killer-name'),
      deathKillerTeam: q('death-killer-team'),
      deathKillerHpFill: q('death-killer-hp-fill'),
      deathKillerHpText: q('death-killer-hp-text'),
      deathGunImg: q('death-gun-img'),
      deathGunName: q('death-gun-name'),
      deathGunMeta: q('death-gun-meta'),
      btnDeathRespawn: q('btn-death-respawn'),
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
      layoutBar: q('layout-editor-bar'),
    };
  }

  setWeaponPreviews(previews) {
    this.weaponPreviews = previews || {};
    for (const id of WEAPON_ORDER) {
      const slot = document.getElementById(`preview-${id}`);
      if (slot && this.weaponPreviews[id]) {
        slot.innerHTML = `<img src="${this.weaponPreviews[id]}" alt="${getWeapon(id).label}" class="class-gun-img" />`;
      }
    }
  }

  bindEvents() {
    // Top tabs
    this.el.tabPlay.addEventListener('click', () => this.switchTab('play'));
    this.el.tabFriends.addEventListener('click', () => this.switchTab('friends'));
    this.el.tabAccount.addEventListener('click', () => this.switchTab('account'));
    document.getElementById('btn-top-settings').addEventListener('click', () => this.toggleSettings(true));

    // Map chips
    this.root.querySelectorAll('.map-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedMap = btn.dataset.map;
        this.root.querySelectorAll('.map-chip').forEach((b) => b.classList.toggle('active', b === btn));
        this.cb.onPreviewMap?.(this.selectedMap);
      });
    });

    // Invite button
    document.getElementById('btn-invite').addEventListener('click', () => this.copyInviteLink());

    // Daily / Weekly tasks
    this.el.btnTaskDaily.addEventListener('click', () => {
      this.taskTab = 'daily';
      this.el.btnTaskDaily.classList.add('active');
      this.el.btnTaskWeekly.classList.remove('active');
      this.refreshTasks();
    });
    this.el.btnTaskWeekly.addEventListener('click', () => {
      this.taskTab = 'weekly';
      this.el.btnTaskWeekly.classList.add('active');
      this.el.btnTaskDaily.classList.remove('active');
      this.refreshTasks();
    });

    // PLAY -> Fullscreen + Landscape Lock + 3s Match Intro -> Class Select -> Public match
    document.getElementById('btn-play').addEventListener('click', () => {
      this.stopQueue();
      this.tryFullscreenLandscape();
      this.pendingJoinMode = { roomCode: 'PUBLIC', offline: false };
      this.cb.onStartIntro?.(this.selectedMap);
    });

    // Intro SKIP button
    document.getElementById('btn-intro-skip').addEventListener('click', () => {
      this.cb.onSkipIntro?.();
    });

    // Portrait rotate / Add to Home Screen buttons
    let rotateDismissed = false;
    const checkPortrait = () => {
      if (!this.isTouch || rotateDismissed) {
        this.el.rotateOverlay?.classList.add('hidden');
        return;
      }
      const isPortrait = window.innerHeight > window.innerWidth;
      this.el.rotateOverlay?.classList.toggle('hidden', !isPortrait);
    };
    window.addEventListener('resize', checkPortrait);
    checkPortrait();
    document.getElementById('btn-rotate-ok').addEventListener('click', () => {
      rotateDismissed = true;
      this.el.rotateOverlay.classList.add('hidden');
    });
    document.getElementById('btn-a2hs').addEventListener('click', async () => {
      if (this.deferredInstallPrompt) {
        this.deferredInstallPrompt.prompt();
        await this.deferredInstallPrompt.userChoice.catch(() => {});
        this.deferredInstallPrompt = null;
      } else {
        this.showToast('iPhone: tap Share -> Add to Home Screen');
      }
    });

    // QUEUE -> search timer + Cancel -> Class Select & join
    document.getElementById('btn-queue').addEventListener('click', () => this.startQueue());
    document.getElementById('btn-queue-cancel').addEventListener('click', () => this.stopQueue());

    // PRIVATE modal
    document.getElementById('btn-private').addEventListener('click', () => {
      this.el.privateCreateCode.value = this.roomCode;
      this.el.privateOverlay.classList.remove('hidden');
    });
    document.getElementById('btn-private-close').addEventListener('click', () => {
      this.el.privateOverlay.classList.add('hidden');
    });
    document.getElementById('btn-private-new').addEventListener('click', () => {
      this.roomCode = randomRoomCode();
      this.el.privateCreateCode.value = this.roomCode;
      this.updateUrlRoom(this.roomCode);
      this.showToast(`New room code: ${this.roomCode}`);
    });
    document.getElementById('btn-private-copy').addEventListener('click', () => this.copyInviteLink());
    document.getElementById('btn-private-host').addEventListener('click', () => {
      this.el.privateOverlay.classList.add('hidden');
      this.updateUrlRoom(this.roomCode);
      this.pendingJoinMode = { roomCode: this.roomCode, offline: false };
      this.el.classOverlay.classList.remove('hidden');
    });
    document.getElementById('btn-private-join').addEventListener('click', () => {
      const code = String(this.el.privateJoinCode.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
      if (!code) {
        this.showToast('Enter a room code first');
        return;
      }
      this.roomCode = code;
      this.updateUrlRoom(code);
      this.el.privateOverlay.classList.add('hidden');
      this.pendingJoinMode = { roomCode: code, offline: false };
      this.el.classOverlay.classList.remove('hidden');
    });

    // Wake cancel
    document.getElementById('btn-wake-cancel').addEventListener('click', () => {
      this.cb.onCancelConnect?.();
    });

    // Class Select cards (tapping equips weapon AND immediately starts/switches!)
    document.getElementById('btn-close-class').addEventListener('click', () => {
      this.el.classOverlay.classList.add('hidden');
      this.pendingJoinMode = null;
    });
    this.root.querySelectorAll('.class-card').forEach((card) => {
      card.addEventListener('click', () => {
        const weapon = card.dataset.weapon;
        this.root.querySelectorAll('.class-card').forEach((c) => c.classList.toggle('active', c === card));
        this.el.classOverlay.classList.add('hidden');
        if (this.pendingJoinMode) {
          const target = this.pendingJoinMode;
          this.pendingJoinMode = null;
          this.cb.onJoin?.({
            roomCode: target.roomCode,
            name: this.profile.name,
            mapId: this.selectedMap,
            botCount: 5, // Bots fill empty places
            weapon,
            offline: target.offline,
          });
        } else {
          this.cb.onSwitchWeapon?.(weapon);
          this.cb.onResume?.();
        }
      });
    });

    // Friends actions
    document.getElementById('btn-copy-fcode').addEventListener('click', () => {
      this.copyText(this.profile.friendCode, `Copied code: ${this.profile.friendCode}`);
    });
    document.getElementById('btn-add-friend').addEventListener('click', () => {
      const res = addFriend(this.profile, this.el.inputFriendCode.value, this.el.inputFriendName.value);
      if (!res.ok) {
        this.showToast(res.error);
        return;
      }
      this.el.inputFriendCode.value = '';
      this.el.inputFriendName.value = '';
      this.refreshFriends();
      this.showToast('Friend saved');
    });

    // Account actions
    document.getElementById('btn-save-name').addEventListener('click', () => {
      const next = String(this.el.inputAccName.value || '').trim().slice(0, 16).replace(/[<>]/g, '');
      if (next.length < 2) {
        this.showToast('Name must be at least 2 characters');
        return;
      }
      this.profile.name = next;
      this.settings.playerName = next;
      saveProfile(this.profile);
      this.cb.onSaveSettings?.(this.settings);
      this.refreshAccount();
      this.showToast(`Name saved: ${next}`);
    });
    document.getElementById('btn-logout').addEventListener('click', () => {
      this.el.logoutOverlay.classList.remove('hidden');
    });
    document.getElementById('btn-logout-cancel').addEventListener('click', () => {
      this.el.logoutOverlay.classList.add('hidden');
    });
    document.getElementById('btn-logout-confirm').addEventListener('click', () => {
      this.el.logoutOverlay.classList.add('hidden');
      this.cb.onLogout?.();
    });

    // Death screen working buttons (Respawn, Change Class, Scoreboard, Settings, Pause)
    document.getElementById('btn-death-respawn').addEventListener('click', () => {
      this.cb.onRespawnNow?.();
    });
    document.getElementById('btn-death-class').addEventListener('click', () => {
      this.pendingJoinMode = null;
      this.el.classOverlay.classList.remove('hidden');
    });
    document.getElementById('btn-death-board').addEventListener('click', () => {
      this.scoreboardHeld = !this.scoreboardHeld;
    });
    document.getElementById('btn-death-settings').addEventListener('click', () => this.toggleSettings(true));
    document.getElementById('btn-death-pause').addEventListener('click', () => this.cb.onPause?.());

    // Pause menu (Resume, Settings, Leave + Change Class)
    document.getElementById('btn-hud-pause').addEventListener('click', () => this.cb.onPause?.());
    document.getElementById('btn-hud-pause').addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.cb.onPause?.();
    }, { passive: false });
    document.getElementById('btn-resume').addEventListener('click', () => this.cb.onResume?.());
    document.getElementById('btn-pause-settings').addEventListener('click', () => this.toggleSettings(true));
    document.getElementById('btn-pause-class').addEventListener('click', () => {
      this.pendingJoinMode = null;
      this.el.pause.classList.add('hidden');
      this.el.classOverlay.classList.remove('hidden');
    });
    document.getElementById('btn-leave').addEventListener('click', () => this.cb.onLeave?.());

    // Settings
    document.getElementById('set-sens').addEventListener('input', (e) => {
      this.settings.sensitivity = Number(e.target.value);
      document.getElementById('val-sens').textContent = this.settings.sensitivity.toFixed(2);
      this.cb.onSettingsChange?.(this.settings);
    });
    document.getElementById('set-vol').addEventListener('input', (e) => {
      this.settings.volume = Number(e.target.value);
      document.getElementById('val-vol').textContent = `${Math.round(this.settings.volume * 100)}%`;
      this.cb.onSettingsChange?.(this.settings);
    });
    document.getElementById('btn-gfx-low').addEventListener('click', () => this.setGraphics(true));
    document.getElementById('btn-gfx-high').addEventListener('click', () => this.setGraphics(false));
    document.getElementById('set-fps').addEventListener('change', (e) => {
      this.settings.showFps = e.target.checked;
      this.cb.onSettingsChange?.(this.settings);
    });
    document.getElementById('set-auto-shoot').addEventListener('change', (e) => {
      this.settings.autoShoot = e.target.checked;
      this.cb.onSettingsChange?.(this.settings);
    });
    document.getElementById('set-auto-scope').addEventListener('change', (e) => {
      this.settings.autoScope = e.target.checked;
      this.cb.onSettingsChange?.(this.settings);
    });
    document.getElementById('btn-open-layout').addEventListener('click', () => this.enterLayoutEditor());
    document.getElementById('btn-layout-save').addEventListener('click', () => this.exitLayoutEditor(true));
    document.getElementById('btn-layout-reset').addEventListener('click', () => {
      clearTouchLayout();
      this.touchLayout = {};
      this.applySavedTouchLayout();
      this.showToast('Button positions reset');
    });
    document.getElementById('btn-close-settings').addEventListener('click', () => this.toggleSettings(false));

    this.bindTouchControls();
    this.bindLayoutDragging();
  }

  setGraphics(low) {
    this.settings.lowGraphics = low;
    document.getElementById('btn-gfx-low').className = `btn btn-sm ${low ? 'btn-amber' : 'btn-dark'}`;
    document.getElementById('btn-gfx-high').className = `btn btn-sm ${!low ? 'btn-amber' : 'btn-dark'}`;
    this.cb.onSettingsChange?.(this.settings);
  }

  switchTab(tab) {
    this.activeTab = tab;
    this.el.tabPlay.classList.toggle('active', tab === 'play');
    this.el.tabFriends.classList.toggle('active', tab === 'friends');
    this.el.tabAccount.classList.toggle('active', tab === 'account');
    this.el.panelPlay.classList.toggle('hidden', tab !== 'play');
    this.el.panelFriends.classList.toggle('hidden', tab !== 'friends');
    this.el.panelAccount.classList.toggle('hidden', tab !== 'account');
    if (tab === 'friends') this.refreshFriends();
    if (tab === 'account') this.refreshAccount();
  }

  startQueue() {
    this.stopQueue();
    this.queueSeconds = 0;
    this.el.queueBar.classList.remove('hidden');
    this.el.queueStatus.textContent = 'Searching... 0:00';
    this.queueTimer = setInterval(() => {
      this.queueSeconds += 1;
      this.el.queueStatus.textContent = `Searching... ${formatTimer(this.queueSeconds)}`;
      if (this.queueSeconds >= 3) {
        this.stopQueue();
        this.pendingJoinMode = { roomCode: 'PUBLIC', offline: false };
        this.el.classOverlay.classList.remove('hidden');
      }
    }, 1000);
  }

  stopQueue() {
    if (this.queueTimer) {
      clearInterval(this.queueTimer);
      this.queueTimer = null;
    }
    this.el?.queueBar?.classList.add('hidden');
  }

  refreshTasks() {
    const list = this.taskTab === 'daily' ? this.profile.dailyTasks : this.profile.weeklyTasks;
    this.el.tasksList.innerHTML = list.map((t) => {
      const pct = Math.min(100, Math.round((t.progress / t.target) * 100));
      return `
        <div class="task-row ${t.completed ? 'done' : ''}">
          <div class="task-check">${t.completed ? SVG_ICONS.check : ''}</div>
          <div class="task-info">
            <div class="task-label">${t.label}</div>
            <div class="task-bar"><div class="task-bar-fill" style="width:${pct}%"></div></div>
          </div>
          <div class="task-meta">${t.progress}/${t.target} · +${t.xp}XP</div>
        </div>
      `;
    }).join('');
  }

  refreshFriends() {
    this.el.myFriendCode.textContent = this.profile.friendCode;
    if (!this.profile.friends.length) {
      this.el.friendsList.innerHTML = `<div class="empty-note">No friends saved yet. Add a friend code above.</div>`;
      return;
    }
    this.el.friendsList.innerHTML = this.profile.friends.map((f) => `
      <div class="friend-row">
        <div>
          <div class="friend-name">${f.name}</div>
          <div class="friend-code">${f.code}</div>
        </div>
        <button class="btn btn-danger btn-sm btn-remove-friend" data-code="${f.code}" type="button">REMOVE</button>
      </div>
    `).join('');
    this.el.friendsList.querySelectorAll('.btn-remove-friend').forEach((btn) => {
      btn.addEventListener('click', () => {
        removeFriend(this.profile, btn.dataset.code);
        this.refreshFriends();
        this.showToast('Friend removed');
      });
    });
  }

  refreshAccount() {
    this.el.lobbyPlayerName.textContent = this.profile.name;
    this.el.lobbyLevelPill.textContent = `LVL ${this.profile.level}`;
    this.el.inputAccName.value = this.profile.name;
    const req = xpForLevel(this.profile.level);
    this.el.accLevel.textContent = `LVL ${this.profile.level}`;
    this.el.accXpText.textContent = `${this.profile.xp} / ${req} XP`;
    this.el.accXpFill.style.width = `${Math.min(100, Math.round((this.profile.xp / req) * 100))}%`;

    const s = this.profile.stats;
    const kd = s.deaths > 0 ? (s.kills / s.deaths).toFixed(2) : s.kills.toFixed(2);
    document.getElementById('st-kills').textContent = String(s.kills);
    document.getElementById('st-deaths').textContent = String(s.deaths);
    document.getElementById('st-kd').textContent = kd;
    document.getElementById('st-hs').textContent = String(s.headshots);
    document.getElementById('st-matches').textContent = String(s.matches);
    document.getElementById('st-wins').textContent = String(s.wins);
  }

  setProfile(newProfile) {
    this.profile = newProfile;
    this.refreshTasks();
    this.refreshFriends();
    this.refreshAccount();
  }

  // ---- Multi-touch controls (simultaneous pointers!) ----
  bindTouchControls() {
    if (!this.isTouch) return;

    let joyId = null;
    let joyCenter = { x: 0, y: 0 };
    const maxRadius = 46;
    const deadzone = 0.14;

    const resetJoy = () => {
      joyId = null;
      this.el.touchJoy.classList.remove('active');
      this.el.touchKnob.style.transform = 'translate(0px, 0px)';
      this.cb.onTouchMove?.(0, 0);
    };

    this.el.touchMoveZone.addEventListener('touchstart', (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      if (joyId !== null) return;
      const t = e.changedTouches[0];
      joyId = t.identifier;
      joyCenter = { x: t.clientX, y: t.clientY };
      this.el.touchJoy.classList.add('active');
      this.el.touchJoy.style.left = `${t.clientX - 52}px`;
      this.el.touchJoy.style.top = `${t.clientY - 52}px`;
      this.el.touchJoy.style.bottom = 'auto';
    }, { passive: false });

    this.el.touchMoveZone.addEventListener('touchmove', (e) => {
      if (this.layoutEditMode) return;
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
        if (Math.hypot(nx, ny) < deadzone) { nx = 0; ny = 0; }
        this.cb.onTouchMove?.(nx, ny);
      }
    }, { passive: false });

    const endJoy = (e) => {
      for (const t of e.changedTouches) if (t.identifier === joyId) resetJoy();
    };
    this.el.touchMoveZone.addEventListener('touchend', endJoy);
    this.el.touchMoveZone.addEventListener('touchcancel', resetJoy);

    // Look swipe zone
    let lookId = null;
    let lastLook = { x: 0, y: 0 };
    this.el.touchLook.addEventListener('touchstart', (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      if (lookId !== null) return;
      const t = e.changedTouches[0];
      lookId = t.identifier;
      lastLook = { x: t.clientX, y: t.clientY };
    }, { passive: false });
    this.el.touchLook.addEventListener('touchmove', (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== lookId) continue;
        this.cb.onTouchLook?.(t.clientX - lastLook.x, t.clientY - lastLook.y);
        lastLook = { x: t.clientX, y: t.clientY };
      }
    }, { passive: false });
    const endLook = (e) => {
      for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null;
    };
    this.el.touchLook.addEventListener('touchend', endLook);
    this.el.touchLook.addEventListener('touchcancel', endLook);

    // Fire buttons (both left & right, right also drags to aim while firing!)
    const activeFires = new Set();
    const bindFire = (id, allowDragLook) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      let tid = null;
      let last = { x: 0, y: 0 };
      btn.addEventListener('touchstart', (e) => {
        if (this.layoutEditMode) return;
        e.preventDefault();
        const t = e.changedTouches[0];
        tid = t.identifier;
        last = { x: t.clientX, y: t.clientY };
        activeFires.add(id);
        btn.classList.add('active');
        this.cb.onTouchFire?.(true);
      }, { passive: false });
      if (allowDragLook) {
        btn.addEventListener('touchmove', (e) => {
          if (this.layoutEditMode) return;
          e.preventDefault();
          for (const t of e.changedTouches) {
            if (t.identifier !== tid) continue;
            this.cb.onTouchLook?.(t.clientX - last.x, t.clientY - last.y);
            last = { x: t.clientX, y: t.clientY };
          }
        }, { passive: false });
      }
      const release = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier !== tid) continue;
          tid = null;
          activeFires.delete(id);
          btn.classList.remove('active');
          this.cb.onTouchFire?.(activeFires.size > 0);
        }
      };
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', () => {
        tid = null;
        activeFires.delete(id);
        btn.classList.remove('active');
        this.cb.onTouchFire?.(activeFires.size > 0);
      });
    };
    bindFire('t-btn-fire', true);
    bindFire('t-btn-fire-left', false);

    // Jump (hold)
    const jumpBtn = document.getElementById('t-btn-jump');
    jumpBtn?.addEventListener('touchstart', (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      jumpBtn.classList.add('active');
      this.cb.onTouchJump?.(true);
    }, { passive: false });
    const endJump = (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      jumpBtn.classList.remove('active');
      this.cb.onTouchJump?.(false);
    };
    jumpBtn?.addEventListener('touchend', endJump, { passive: false });
    jumpBtn?.addEventListener('touchcancel', endJump, { passive: false });

    // Aim / Scope toggle
    let adsActive = false;
    document.getElementById('t-btn-ads')?.addEventListener('touchstart', (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      adsActive = !adsActive;
      e.currentTarget.classList.toggle('active', adsActive);
      this.cb.onTouchAds?.(adsActive);
    }, { passive: false });

    // Crouch toggle
    document.getElementById('t-btn-crouch')?.addEventListener('touchstart', (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      const active = this.cb.onTouchCrouchToggle?.();
      e.currentTarget.classList.toggle('active', Boolean(active));
    }, { passive: false });

    // Reload
    document.getElementById('t-btn-reload')?.addEventListener('touchstart', (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      this.cb.onTouchReload?.();
    }, { passive: false });

    // Fast-Move Boost (tap once -> 2s forward boost + cooldown!)
    document.getElementById('t-btn-boost')?.addEventListener('touchstart', (e) => {
      if (this.layoutEditMode) return;
      e.preventDefault();
      this.cb.onTouchBoost?.();
    }, { passive: false });
    document.getElementById('t-btn-boost')?.addEventListener('click', () => {
      if (this.layoutEditMode) return;
      this.cb.onTouchBoost?.();
    });
  }

  // ---- Custom touch button layout editor ----
  enterLayoutEditor() {
    this.layoutEditMode = true;
    this.layoutCameFromMenu = !this.el.menu.classList.contains('hidden');
    this.el.settings.classList.add('hidden');
    this.el.pause.classList.add('hidden');
    this.el.menu.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
    this.el.touchControls.classList.remove('hidden');
    this.el.touchControls.classList.add('editing');
    this.el.layoutBar.classList.remove('hidden');
  }

  exitLayoutEditor(save) {
    this.layoutEditMode = false;
    this.el.touchControls.classList.remove('editing');
    this.el.layoutBar.classList.add('hidden');
    if (this.layoutCameFromMenu) {
      this.el.hud.classList.add('hidden');
      this.el.menu.classList.remove('hidden');
    }
    if (!this.isTouch) this.el.touchControls.classList.add('hidden');
    if (save) {
      saveTouchLayout(this.touchLayout);
      this.showToast('Button layout saved');
    }
    this.el.settings.classList.remove('hidden');
  }

  bindLayoutDragging() {
    this.root.querySelectorAll('[data-layout-id]').forEach((el) => {
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let origLeft = 0;
      let origTop = 0;

      const onDown = (clientX, clientY) => {
        if (!this.layoutEditMode) return;
        dragging = true;
        const rect = el.getBoundingClientRect();
        startX = clientX;
        startY = clientY;
        origLeft = rect.left;
        origTop = rect.top;
      };
      const onMove = (clientX, clientY) => {
        if (!dragging || !this.layoutEditMode) return;
        const nx = Math.max(0, Math.min(window.innerWidth - el.offsetWidth, origLeft + (clientX - startX)));
        const ny = Math.max(44, Math.min(window.innerHeight - el.offsetHeight, origTop + (clientY - startY)));
        el.style.left = `${nx}px`;
        el.style.top = `${ny}px`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.transform = 'none';
        this.touchLayout[el.dataset.layoutId] = {
          leftPct: (nx / window.innerWidth) * 100,
          topPct: (ny / window.innerHeight) * 100,
        };
      };
      const onUp = () => { dragging = false; };

      el.addEventListener('pointerdown', (e) => {
        if (!this.layoutEditMode) return;
        e.preventDefault();
        el.setPointerCapture?.(e.pointerId);
        onDown(e.clientX, e.clientY);
      });
      el.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
    });
  }

  applySavedTouchLayout() {
    this.root.querySelectorAll('[data-layout-id]').forEach((el) => {
      const saved = this.touchLayout[el.dataset.layoutId];
      if (!saved) {
        el.style.left = '';
        el.style.top = '';
        el.style.right = '';
        el.style.bottom = '';
        el.style.transform = '';
      } else {
        el.style.left = `${saved.leftPct}vw`;
        el.style.top = `${saved.topPct}vh`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.transform = 'none';
      }
    });
  }

  updateUrlRoom(code) {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  }

  copyText(text, successMsg) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => this.showToast(successMsg))
        .catch(() => this.showToast(text));
    } else {
      this.showToast(text);
    }
  }

  copyInviteLink() {
    const url = new URL(window.location.href);
    url.searchParams.set('room', this.roomCode);
    this.copyText(url.toString(), `Invite link copied (${this.roomCode})`);
  }

  showToast(text) {
    this.el.toast.textContent = text;
    this.el.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.add('hidden'), 2400);
  }

  toggleSettings(open) {
    this.el.settings.classList.toggle('hidden', !open);
    if (!open) this.cb.onSaveSettings?.(this.settings);
  }

  tryFullscreenLandscape() {
    try {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        const res = req.call(el);
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
      if (screen.orientation?.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } catch {
      // iPhone Safari & some browsers disallow programmatic lock — portrait fallback handles it cleanly
    }
  }

  openClassSelectAfterIntro() {
    this.el.introOverlay.classList.add('hidden');
    this.el.menu.classList.add('hidden');
    this.el.classOverlay.classList.remove('hidden');
  }

  setMode(mode) {
    this.el.menu.classList.toggle('hidden', mode !== 'menu');
    this.el.introOverlay.classList.toggle('hidden', mode !== 'intro');
    this.el.hud.classList.toggle('hidden', mode === 'menu' || mode === 'intro');
    if (mode === 'menu') {
      this.el.pause.classList.add('hidden');
      this.el.classOverlay.classList.add('hidden');
      this.el.killFeed.innerHTML = '';
      this.refreshTasks();
      this.refreshAccount();
    }
  }

  setPaused(paused) {
    this.paused = paused;
    this.el.pause.classList.toggle('hidden', !paused);
    if (paused) this.el.pauseStatus.textContent = this.statusText;
    else this.toggleSettings(false);
  }

  setStatus(text) {
    this.statusText = text;
    if (this.el.pauseStatus) this.el.pauseStatus.textContent = text;
  }

  setWakingUp(info) {
    const active = Boolean(info);
    this.el.menuWake.classList.toggle('hidden', !active);
    this.el.hudWake.classList.toggle('hidden', !active);
    const playBtn = document.getElementById('btn-play');
    if (playBtn) {
      playBtn.disabled = active;
      playBtn.textContent = active ? 'CONNECTING...' : 'PLAY';
    }
    if (active) {
      this.el.menuWakeText.textContent = info.message;
      this.el.menuWakeTime.textContent = `${info.elapsedSec}s / ${info.maxSec}s`;
      this.el.hudWakeText.textContent = `${info.message} (${info.elapsedSec}s / ${info.maxSec}s)`;
    }
  }

  setAssetsInfo(info) {
    const parts = [];
    if (info.hasHDRI) parts.push('HDRI');
    if (info.textureCount) parts.push(`${info.textureCount} PBR`);
    if (info.hasSoldierGLB) parts.push('GLB');
    this.el.assetBadge.textContent = parts.length ? parts.join(' · ') : 'Procedural';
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

  triggerDamageDir(angleDeg) {
    if (!this.el.damageDir) return;
    this.el.damageDir.style.transform = `translate(-50%, -50%) rotate(${angleDeg}deg)`;
    this.el.damageDir.classList.remove('show');
    void this.el.damageDir.offsetWidth;
    this.el.damageDir.classList.add('show');
    clearTimeout(this.dmgDirTimer);
    this.dmgDirTimer = setTimeout(() => this.el.damageDir.classList.remove('show'), 480);
  }

  pushKillFeed(evt) {
    const item = document.createElement('div');
    item.className = 'kf-item';
    const iconMap = {
      smg: SVG_ICONS.gunSmg,
      rifle: SVG_ICONS.gunRifle,
      sniper: SVG_ICONS.gunSniper,
      shotgun: SVG_ICONS.gunShotgun,
      dmr: SVG_ICONS.gunDmr,
    };
    const wIcon = iconMap[evt.weapon] || SVG_ICONS.gunRifle;
    item.innerHTML = `
      <span class="kf-killer ${evt.killerTeam === 'red' ? 'red' : ''}">${evt.killerName}</span>
      <span class="kf-weapon-icon">${wIcon}</span>
      ${evt.headshot ? `<span class="kf-hs">${SVG_ICONS.hsIcon}</span>` : ''}
      <span class="kf-victim ${evt.victimTeam === 'blue' ? 'blue' : ''}">${evt.victimName}</span>
    `;
    this.el.killFeed.prepend(item);
    while (this.el.killFeed.children.length > 5) this.el.killFeed.lastElementChild.remove();
    setTimeout(() => item.remove(), 5500);
  }

  update(state) {
    if (state.mode === 'intro') {
      this.el.introMapName.textContent = state.mapName || state.mapId.toUpperCase();
      const pct = Math.max(0, Math.min(100, ((3.0 - (state.introTimer || 0)) / 3.0) * 100));
      this.el.introBarFill.style.width = `${pct}%`;
      return;
    }
    if (state.mode === 'menu' && !this.layoutEditMode) return;
    if (state.mode === 'class_select') return;
    const p = this.prevHud;

    // Fast-Move Boost visual state & cooldown
    const bCd = Math.ceil(state.boostCooldown || 0);
    const bKey = `${state.boostActive}|${bCd}`;
    if (p.bKey !== bKey) {
      this.el.boostVignette?.classList.toggle('active', Boolean(state.boostActive));
      this.el.boostBtn?.classList.toggle('active', Boolean(state.boostActive));
      this.el.boostBtn?.classList.toggle('cooling', !state.boostActive && bCd > 0);
      if (this.el.boostCd && this.el.boostIcon) {
        this.el.boostCd.classList.toggle('hidden', state.boostActive || bCd <= 0);
        this.el.boostIcon.classList.toggle('hidden', !state.boostActive && bCd > 0);
        if (bCd > 0) this.el.boostCd.textContent = String(bCd);
      }
      p.bKey = bKey;
    }

    const showFps = Boolean(this.settings.showFps);
    if (p.showFps !== showFps) { this.el.fps.classList.toggle('hidden', !showFps); p.showFps = showFps; }
    if (p.fps !== state.fps) { this.el.fps.textContent = `${state.fps} FPS`; p.fps = state.fps; }

    const netText = state.online ? `ONLINE · ${state.pingMs}ms` : 'PRACTICE BOTS';
    if (p.netText !== netText) {
      this.el.net.textContent = netText;
      this.el.net.classList.toggle('online', state.online);
      p.netText = netText;
    }

    const blue = state.teamScores?.blue ?? state.kills ?? 0;
    const red = state.teamScores?.red ?? state.rivalKills ?? 0;
    if (p.blue !== blue) { this.el.blue.textContent = String(blue); p.blue = blue; }
    if (p.red !== red) { this.el.red.textContent = String(red); p.red = red; }

    const timerStr = formatTimer(state.timeLeft ?? 240);
    if (p.timerStr !== timerStr) { this.el.timer.textContent = timerStr; p.timerStr = timerStr; }

    const hpInt = Math.max(0, Math.round(state.hp));
    const isRegen = Boolean(state.regenerating && hpInt < PLAYER.MAX_HP);
    if (p.hpInt !== hpInt || p.isRegen !== isRegen) {
      this.el.hp.textContent = String(hpInt);
      const hpPct = Math.min(100, (hpInt / PLAYER.MAX_HP) * 100);
      this.el.hpFill.style.width = `${hpPct}%`;
      this.el.hpPanel.classList.toggle('low', hpPct <= 35);
      this.el.hpPanel.classList.toggle('regen', isRegen);
      p.hpInt = hpInt;
      p.isRegen = isRegen;
    }

    const ammoStr = state.reloading ? '--' : String(state.ammo);
    if (p.ammoStr !== ammoStr) { this.el.ammo.textContent = ammoStr; p.ammoStr = ammoStr; }
    if (p.reserve !== state.reserve) { this.el.reserve.textContent = String(state.reserve); p.reserve = state.reserve; }

    const vig = Math.round((state.damageFlash || 0) * 20) / 20;
    if (p.vig !== vig) { this.el.vignette.style.opacity = String(vig); p.vig = vig; }

    const showScope = state.scopeActive && state.alive;
    if (p.showScope !== showScope) { this.el.scope.classList.toggle('hidden', !showScope); p.showScope = showScope; }
    const showCh = !state.scopeActive && state.alive;
    if (p.showCh !== showCh) { this.el.crosshair.classList.toggle('hidden', !showCh); p.showCh = showCh; }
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

    const showRespawn = !state.alive && !state.winner;
    if (p.showRespawn !== showRespawn) {
      this.el.respawnBanner.classList.toggle('hidden', !showRespawn);
      p.showRespawn = showRespawn;
      if (showRespawn) {
        const w = getWeapon(state.weaponId);
        if (this.weaponPreviews[state.weaponId]) this.el.deathGunImg.src = this.weaponPreviews[state.weaponId];
        this.el.deathGunName.textContent = w.label;
        this.el.deathGunMeta.textContent = `Range: ${w.rangeLabel} · Ammo: ${w.magSize}`;
      }
    }
    if (showRespawn) {
      const k = state.lastKiller || { name: 'ENEMY', team: 'red', hp: PLAYER.MAX_HP };
      const kKey = `${k.name}|${k.team}|${k.hp}`;
      if (p.kKey !== kKey) {
        this.el.deathKillerName.textContent = k.name;
        this.el.deathKillerTeam.textContent = (k.team || 'red').toUpperCase();
        this.el.deathKillerTeam.className = `death-team-badge ${k.team === 'blue' ? 'blue' : 'red'}`;
        this.el.deathKillerHpFill.style.width = `${Math.max(0, Math.min(100, (k.hp / PLAYER.MAX_HP) * 100))}%`;
        this.el.deathKillerHpText.textContent = `HP ${Math.max(0, Math.round(k.hp))} / ${PLAYER.MAX_HP}`;
        p.kKey = kKey;
      }
      const rs = state.respawnTimer.toFixed(1);
      if (p.rs !== rs) {
        this.el.btnDeathRespawn.textContent = state.respawnTimer > 0.05 ? `RESPAWN (${rs}s)` : 'RESPAWN';
        p.rs = rs;
      }
    }

    const hasWin = Boolean(state.winner);
    if (p.hasWin !== hasWin) { this.el.winnerBanner.classList.toggle('hidden', !hasWin); p.hasWin = hasWin; }
    if (hasWin) {
      const winText = `${state.winner.name} WINS`;
      if (p.winText !== winText) {
        this.el.winnerTitle.textContent = winText;
        this.el.winnerSub.textContent = `Starting next match...`;
        p.winText = winText;
      }
    }

    const showBoard = this.scoreboardHeld || hasWin;
    if (p.showBoard !== showBoard) { this.el.scoreboard.classList.toggle('hidden', !showBoard); p.showBoard = showBoard; }
    if (showBoard) {
      const sbHtml = (state.scoreboard || []).map((row) => `
        <tr class="${row.isSelf ? 'self-row' : ''}">
          <td>${row.name}${row.isBot ? ' <span style="color:#ffae42;font-size:9px;">BOT</span>' : ''}</td>
          <td style="color:${row.team === 'red' ? '#ff6b72' : '#6ab0ff'};">${(row.team || 'blue').toUpperCase()}</td>
          <td>${row.kills}</td>
          <td>${row.deaths}</td>
          <td>${row.headshots}</td>
          <td>${row.score}</td>
        </tr>
      `).join('');
      if (p.sbHtml !== sbHtml) {
        this.el.sbMeta.textContent = `${state.mapId.toUpperCase()} · ${state.roomCode}`;
        this.el.sbBody.innerHTML = sbHtml;
        p.sbHtml = sbHtml;
      }
    }
  }
}
