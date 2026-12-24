import './ui/styles.css';
import { loadSettings, saveSettings } from './game/settings.js';
import { loadProfile, createFreshProfile, saveProfile, recordProfileEvent } from './game/profile.js';
import { renderWeaponPreviewImages } from './game/viewmodel.js';
import { GameEngine } from './game/engine.js';
import { HudManager } from './ui/hud.js';

const settings = loadSettings();
let profile = loadProfile();
settings.playerName = profile.name;

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

let engine = null;
let hud = null;

hud = new HudManager(uiRoot, settings, profile, {
  onPreviewMap: (mapId) => engine?.loadMap(mapId),
  onStartIntro: (mapId) => engine?.startIntro(mapId),
  onSkipIntro: () => engine?.finishIntro(),
  onJoin: (args) => engine?.joinMatch(args),
  onCancelConnect: () => engine?.cancelConnect(),
  onResume: () => engine?.resumeMatch(),
  onPause: () => engine?.pauseMatch(),
  onLeave: () => engine?.returnToMenu(),
  onSwitchWeapon: (w) => engine?.switchWeapon(w),
  onRespawnNow: () => {
    if (engine && !engine.online && !engine.local.alive) {
      engine.respawnLocal(false);
      engine.lastKiller = null;
      engine.viewmodel.setVisible(true);
    }
  },
  onTouchBoost: () => engine?.triggerBoost(),
  onSaveSettings: (s) => saveSettings(s),
  onSettingsChange: (s) => {
    saveSettings(s);
    engine?.applySettings(s);
  },
  onLogout: () => {
    profile = createFreshProfile();
    saveProfile(profile);
    settings.playerName = profile.name;
    saveSettings(settings);
    hud.setProfile(profile);
    hud.showToast('Signed out — fresh guest profile created');
  },
  onTouchMove: (x, y) => engine?.input.setTouchMove(x, y),
  onTouchLook: (dx, dy) => engine?.input.setTouchLookDelta(dx, dy),
  onTouchFire: (v) => engine?.input.setTouchFire(v),
  onTouchAds: (v) => engine?.input.setTouchAds(v),
  onTouchJump: (v) => engine?.input.setTouchJump(v),
  onTouchCrouchToggle: () => engine?.input.toggleTouchCrouch(),
  onTouchReload: () => engine?.tryReload(),
});

// Generate crisp real 3D gun preview images for all 5 Class Select cards (one-shot, zero FPS cost!)
const previews = renderWeaponPreviewImages();
hud.setWeaponPreviews(previews);

engine = new GameEngine(canvas, settings, {
  onHudUpdate: (state) => hud.update(state),
  onModeChange: (mode) => hud.setMode(mode),
  onIntroDone: () => hud.openClassSelectAfterIntro(),
  onPauseChange: (paused) => hud.setPaused(paused),
  onScoreboard: (visible) => hud.setScoreboardVisible(visible),
  onHitMarker: (info) => hud.triggerHitMarker(info),
  onDamageDir: (deg) => hud.triggerDamageDir(deg),
  onKillFeed: (evt) => hud.pushKillFeed(evt),
  onStatus: (text) => hud.setStatus(text),
  onWakingUp: (info) => hud.setWakingUp(info),
  onAssetsReady: (info) => hud.setAssetsInfo(info),
  onMapChange: (mapId) => {
    hud.selectedMap = mapId;
  },
  onMatchStat: (stat, delta) => {
    const completed = recordProfileEvent(profile, stat, delta);
    if (completed.length > 0) {
      for (const task of completed) {
        hud.showToast(`Task complete: ${task.label} (+${task.xp} XP)`);
      }
      hud.refreshTasks();
      hud.refreshAccount();
    }
  },
});

engine.loadAssets().catch((err) => {
  console.warn('Asset loading encountered an error:', err);
});
