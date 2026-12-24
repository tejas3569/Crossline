import './ui/styles.css';
import { loadSettings, saveSettings } from './game/settings.js';
import { GameEngine } from './game/engine.js';
import { HudManager } from './ui/hud.js';

const settings = loadSettings();
const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

let engine = null;
let hud = null;

hud = new HudManager(uiRoot, settings, {
  onPreviewMap: (mapId) => engine?.loadMap(mapId),
  onJoin: (args) => engine?.joinMatch(args),
  onCancelConnect: () => engine?.cancelConnect(),
  onResume: () => engine?.resumeMatch(),
  onLeave: () => engine?.returnToMenu(),
  onRestart: () => engine?.restartMatch(),
  onChangeMap: (mapId) => engine?.changeMap(mapId),
  onSaveSettings: (s) => saveSettings(s),
  onSettingsChange: (s) => {
    saveSettings(s);
    engine?.applySettings(s);
  },
  onTouchMove: (x, y) => engine?.input.setTouchMove(x, y),
  onTouchLook: (dx, dy) => engine?.input.setTouchLookDelta(dx, dy),
  onTouchFire: (v) => engine?.input.setTouchFire(v),
  onTouchAds: (v) => engine?.input.setTouchAds(v),
  onTouchJump: (v) => engine?.input.setTouchJump(v),
  onTouchCrouchToggle: () => engine?.input.toggleTouchCrouch(),
  onTouchReload: () => engine?.tryReload(),
  onTouchSwap: () => {
    const next = engine?.local.weapon === 'rifle' ? 'sniper' : 'rifle';
    engine?.switchWeapon(next);
  },
  onTouchPause: () => engine?.pauseMatch(),
});

engine = new GameEngine(canvas, settings, {
  onHudUpdate: (state) => hud.update(state),
  onModeChange: (mode) => hud.setMode(mode),
  onPauseChange: (paused) => hud.setPaused(paused),
  onScoreboard: (visible) => hud.setScoreboardVisible(visible),
  onHitMarker: (info) => hud.triggerHitMarker(info),
  onKillFeed: (evt) => hud.pushKillFeed(evt),
  onStatus: (text) => hud.setStatus(text),
  onWakingUp: (info) => hud.setWakingUp(info),
  onAssetsReady: (info) => hud.setAssetsInfo(info),
  onMapChange: (mapId) => {
    hud.selectedMap = mapId;
  },
});

// Load real CC0 textures, sky HDRI & rigged soldier GLB in background
engine.loadAssets().catch((err) => {
  console.warn('Asset loading encountered an error:', err);
});
