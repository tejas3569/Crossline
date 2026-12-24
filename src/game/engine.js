import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { MATCH, MOVE, MSG, PLAYER } from '../../shared/constants.js';
import { getMap } from '../../shared/mapData.js';
import { clamp, getEyeHeight, raycastMap, raycastPlayer, stepMovement } from '../../shared/physics.js';
import { getWeapon, WEAPON_ORDER } from '../../shared/weapons.js';
import { createBotName, updateBotAI } from '../../shared/botAI.js';
import { MaterialLibrary } from './materials.js';
import { buildMapGroup } from './mapBuilder.js';
import { AssetLoader } from './assetLoader.js';
import { AudioEngine } from './audio.js';
import { EffectsManager } from './fx.js';
import { ViewmodelController } from './viewmodel.js';
import { PlayerVisual } from './playerModel.js';
import { InputController } from './input.js';
import { NetworkClient } from './network.js';

export class GameEngine {
  constructor(canvas, settings, callbacks = {}) {
    this.canvas = canvas;
    this.settings = settings;
    this.cb = callbacks;

    this.mode = 'menu'; // 'menu' | 'intro' | 'playing' | 'paused'
    this.online = false;
    this.mapId = 'outpost';
    this.map = getMap(this.mapId);
    this.roomCode = 'PUBLIC';
    this.scoreLimit = MATCH.SCORE_LIMIT;
    this.teamScores = { blue: 0, red: 0 };
    this.timeLeft = MATCH.MATCH_DURATION;
    this.winner = null;
    this.selectedWeapon = 'rifle';
    this.lobbyHero = null;
    this.lobbyHeroYaw = 0.25;
    this.introTimer = 0;
    this.introAngle = 0;
    this.boostTimer = 0;
    this.boostCooldown = 0;
    this.autoScopeActive = false;
    this.lastKiller = null; // { id, name, team, hp }

    // Renderer
    const isLow = Boolean(settings.lowGraphics);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !isLow,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !isLow;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.hudEmitAccum = 0;
    this.updatePixelRatio();

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(settings.fov || 78, window.innerWidth / window.innerHeight, 0.08, 420);
    this.scene.add(this.camera);

    // High-graphics post-processing (subtle bloom + ACES output; bypassed in Low mode for 60 FPS)
    this.composer = null;
    this.bloomPass = null;
    this.setupPostProcessing();

    // Lighting (warm sun key + cool sky / warm sand bounce fill so shadows stay crisp & readable)
    this.hemiLight = new THREE.HemisphereLight(0xaad2f5, 0xbfa382, 1.25);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.55);
    this.sunLight.castShadow = !settings.lowGraphics;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 160;
    const sExt = 42;
    this.sunLight.shadow.camera.left = -sExt;
    this.sunLight.shadow.camera.right = sExt;
    this.sunLight.shadow.camera.top = sExt;
    this.sunLight.shadow.camera.bottom = -sExt;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.radius = 2.6;
    this.scene.add(this.sunLight);

    // Core subsystems
    this.materials = new MaterialLibrary();
    this.assetLoader = new AssetLoader();
    this.audio = new AudioEngine();
    this.audio.setVolume(settings.volume);
    this.fx = new EffectsManager(this.scene);
    this.fx.setLowGraphics(settings.lowGraphics);
    this.viewmodel = new ViewmodelController(this.camera);
    this.viewmodel.setVisible(false);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = null;
    this.skyHDRI = null;
    this.soldierTemplate = null;
    this.mapGroup = null;

    // Local player state
    const makeAllWeapons = () => {
      const obj = {};
      for (const id of WEAPON_ORDER) {
        const w = getWeapon(id);
        obj[id] = { ammo: w.magSize, reserve: w.reserveAmmo };
      }
      return obj;
    };
    this.makeAllWeapons = makeAllWeapons;
    this.local = {
      id: 'local',
      name: settings.playerName || 'SOLDIER',
      team: 'blue',
      x: 0, y: 0, z: 14.5,
      vx: 0, vy: 0, vz: 0,
      yaw: 0, pitch: 0,
      onGround: true,
      crouching: false,
      crouchAmount: 0,
      sprinting: false,
      hp: PLAYER.MAX_HP,
      alive: true,
      respawnTimer: 0,
      weapon: 'rifle',
      weapons: makeAllWeapons(),
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      kills: 0,
      deaths: 0,
      headshots: 0,
      score: 0,
      streak: 0,
    };

    // Recoil & weapon feel
    this.recoilPitchOffset = 0;
    this.recoilYawOffset = 0;
    this.weaponSpread = 0;
    this.adsHeld = false;
    this.currentFov = settings.fov || 78;
    this.damageFlash = 0;
    this.footstepTimer = 0;
    this.wasOnGround = true;
    this.menuOrbitAngle = 0.5;
    this.netSendAccum = 0;
    this.inputSeq = 0;

    // Entities (remote players & bots)
    this.visuals = new Map(); // id -> PlayerVisual
    this.offlineBots = [];
    this.scoreboardData = [];

    // Input
    this.input = new InputController(this.canvas, {
      onLook: (dyaw, dpitch) => this.handleLook(dyaw, dpitch),
      onShootPress: () => this.tryShoot(),
      onReload: () => this.tryReload(),
      onBoost: () => this.triggerBoost(),
      onSwitchWeapon: (w) => this.switchWeapon(w),
      onToggleWeapon: () => {
        const idx = WEAPON_ORDER.indexOf(this.local.weapon);
        const next = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
        this.switchWeapon(next);
      },
      onAdsChange: (ads) => {
        this.adsHeld = ads;
      },
      onScoreboard: (show) => this.cb.onScoreboard?.(show),
      onLockChange: (locked) => {
        if (!locked && this.mode === 'playing') {
          this.mode = 'paused';
          this.input.setEnabled(false);
          this.cb.onPauseChange?.(true);
        } else if (locked && this.mode !== 'playing') {
          this.mode = 'playing';
          this.input.setEnabled(true);
          this.cb.onPauseChange?.(false);
        }
      },
    });
    this.input.sensitivity = settings.sensitivity;
    this.input.invertY = settings.invertY;

    // Network
    this.net = new NetworkClient({
      onWelcome: (msg) => this.onWelcome(msg),
      onSnapshot: (snap) => this.onSnapshot(snap),
      onHitConfirm: (msg) => this.onHitConfirm(msg),
      onShotFx: (msg) => this.onShotFx(msg),
      onKillEvent: (msg) => this.onKillEvent(msg),
      onRoomInfo: (msg) => {
        this.roomCode = msg.roomCode;
        this.scoreLimit = msg.scoreLimit || MATCH.SCORE_LIMIT;
        if (msg.mapId && msg.mapId !== this.mapId) {
          this.loadMap(msg.mapId);
        }
        this.cb.onRoomInfo?.(msg);
      },
      onPing: (ms) => this.cb.onPing?.(ms),
      onWakingUp: (info) => {
        const text = `${info.message} (${info.elapsedSec}s / ${info.maxSec}s)`;
        this.cb.onStatus?.(text);
        this.cb.onWakingUp?.(info);
      },
      onReconnectFailed: () => {
        this.online = false;
        this.cb.onWakingUp?.(null);
        this.cb.onStatus?.('Server did not wake up in time — playing vs offline bots');
        this.setupOfflineBots(this.settings.botCount);
      },
      onDisconnect: () => {
        if (this.online && this.mode !== 'menu') {
          this.online = false;
          this.cb.onWakingUp?.(null);
          this.cb.onStatus?.('Disconnected from server — switched to offline bots');
          this.setupOfflineBots(this.settings.botCount);
        }
      },
    });

    // Build initial map immediately so canvas is never black
    this.loadMap('outpost');
    this.setupOfflineBots(4);

    // FPS tracking
    this.frameCount = 0;
    this.fpsAccum = 0;
    this.fps = 60;
    this.lastFrameTime = performance.now();
    this.rafId = null;
    this.running = true;

    this.onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
      if (this.composer) {
        this.composer.setSize(w, h);
        this.bloomPass?.setSize(w, h);
      }
    };
    window.addEventListener('resize', this.onResize);
    this.onResize();

    this.loop();
  }

  async loadAssets(onProgress) {
    const assets = await this.assetLoader.loadAll(onProgress);
    if (assets.textures && Object.keys(assets.textures).length > 0) {
      this.materials.registerLoadedTextures(assets.textures);
    }
    if (assets.skyHDRI) {
      this.skyHDRI = assets.skyHDRI;
      if (!this.settings.lowGraphics) {
        this.envRT = this.pmrem.fromEquirectangular(assets.skyHDRI);
      }
      this.applyEnvironment();
    }
    if (assets.soldierTemplate) {
      this.soldierTemplate = assets.soldierTemplate;
      // Refresh existing visuals to use rigged GLB
      const ids = [...this.visuals.keys()];
      for (const id of ids) {
        const old = this.visuals.get(id);
        this.scene.remove(old.root);
        old.dispose();
        this.visuals.delete(id);
      }
      if (this.lobbyHero) {
        this.scene.remove(this.lobbyHero.root);
        this.lobbyHero.dispose();
        this.lobbyHero = null;
      }
      this.ensureLobbyHero();
      if (!this.online) {
        for (const bot of this.offlineBots) {
          this.ensureVisual(bot);
        }
      }
    }
    this.cb.onAssetsReady?.({
      hasHDRI: Boolean(this.skyHDRI),
      hasSoldierGLB: Boolean(this.soldierTemplate),
      animations: this.soldierTemplate?.animations?.map((a) => a.name) || [],
      textureCount: Object.keys(assets.textures || {}).length,
    });
  }

  setupPostProcessing() {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
    if (this.settings.lowGraphics) return;
    try {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.16, 0.35, 0.92);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  applyEnvironment() {
    if (this.map.isNight) {
      // Deep indigo night sky backdrop for Neon Alley
      this.scene.background = new THREE.Color(0x090e1a);
      this.scene.environment = !this.settings.lowGraphics && this.envRT ? this.envRT.texture : null;
      this.scene.environmentIntensity = 0.36;
      return;
    }
    if (this.settings.lowGraphics || !this.skyHDRI) {
      this.scene.background = new THREE.Color(this.map.ambientFogColor);
      this.scene.environment = null;
    } else {
      if (!this.envRT) {
        this.envRT = this.pmrem.fromEquirectangular(this.skyHDRI);
      }
      this.scene.background = this.skyHDRI;
      this.scene.environment = this.envRT ? this.envRT.texture : null;
      this.scene.environmentIntensity = 0.88;
    }
  }

  updatePixelRatio() {
    // Cap DPR to 1 on Low Graphics / mobile and 1.5 max on laptops for smooth 60 FPS
    const pr = this.settings.lowGraphics ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(pr);
  }

  applySettings(next) {
    this.settings = { ...this.settings, ...next };
    this.input.sensitivity = this.settings.sensitivity;
    this.input.invertY = this.settings.invertY;
    this.audio.setVolume(this.settings.volume);

    const low = Boolean(this.settings.lowGraphics);
    this.updatePixelRatio();
    this.renderer.shadowMap.enabled = !low;
    this.sunLight.castShadow = !low;
    this.fx.setLowGraphics(low);
    this.materials.setAnisotropy(low ? 1 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy()));
    this.setupPostProcessing();
    this.applyEnvironment();
    // Rebuild map shadow flags cleanly
    this.loadMap(this.mapId);
    if (!this.online) {
      this.setOfflineBotCount(this.settings.botCount);
    } else {
      this.net.send({ type: MSG.SET_BOT_COUNT, count: this.settings.botCount });
    }
  }

  loadMap(mapId) {
    this.mapId = getMap(mapId).id;
    this.map = getMap(this.mapId);

    if (this.mapGroup) {
      this.scene.remove(this.mapGroup.group);
      this.mapGroup.dispose();
    }
    this.fx.clearDecals();

    this.mapGroup = buildMapGroup(this.map, this.materials, this.settings.lowGraphics);
    this.scene.add(this.mapGroup.group);

    // Soft atmospheric fog tuned per map (night indigo vs sunlit desert/industrial)
    const fogColor = this.map.isNight ? 0x0b1222 : this.map.id === 'outpost' ? 0xcfd6dc : 0xb8c7d4;
    this.scene.fog = new THREE.FogExp2(fogColor, this.map.isNight ? 0.018 : this.map.id === 'outpost' ? 0.0085 : 0.01);
    this.sunLight.position.set(this.map.sunDirection.x, this.map.sunDirection.y, this.map.sunDirection.z);
    this.sunLight.color.setHex(this.map.sunColor);
    this.sunLight.intensity = this.map.sunIntensity;
    this.hemiLight.color.setHex(this.map.hemiSky);
    this.hemiLight.groundColor.setHex(this.map.hemiGround);
    this.hemiLight.intensity = this.map.isNight ? 1.35 : 1.25;
    this.applyEnvironment();

    if (!this.online) {
      this.respawnLocal();
    }
    this.cb.onMapChange?.(this.mapId);
  }

  cancelConnect() {
    this.net.disconnect();
    this.cb.onWakingUp?.(null);
    this.cb.onStatus?.('Connection cancelled');
  }

  ensureLobbyHero() {
    if (this.lobbyHero) return this.lobbyHero;
    const dummy = {
      id: '__lobby_hero__',
      name: '',
      isBot: false,
      team: 'blue',
      weapon: this.selectedWeapon || 'rifle',
      x: 0, y: 0, z: 0, yaw: 0, crouching: false, hp: 100, alive: true,
    };
    this.lobbyHero = new PlayerVisual(dummy, this.soldierTemplate);
    if (this.lobbyHero.nameTag?.sprite) this.lobbyHero.nameTag.sprite.visible = false;
    this.lobbyHero.root.visible = this.mode === 'menu';
    this.scene.add(this.lobbyHero.root);
    return this.lobbyHero;
  }

  async joinMatch({ roomCode, name, mapId, botCount, weapon = null, offline = false }) {
    this.audio.unlock();
    this.local.name = name || this.local.name || 'SOLDIER';
    this.roomCode = (roomCode || 'PUBLIC').toUpperCase();
    this.settings.botCount = botCount ?? this.settings.botCount;
    if (weapon && WEAPON_ORDER.includes(weapon)) {
      this.selectedWeapon = weapon;
      this.local.weapon = weapon;
      this.viewmodel.setWeapon(weapon);
      if (this.lobbyHero) {
        this.lobbyHero.setState({ ...this.lobbyHero, weapon, hp: 100, alive: true });
      }
    }
    this.winner = null;
    this.teamScores = { blue: 0, red: 0 };
    this.timeLeft = MATCH.MATCH_DURATION;

    if (offline) {
      this.net.disconnect();
      this.cb.onWakingUp?.(null);
      this.online = false;
      this.loadMap(mapId || this.mapId);
      this.clearVisuals();
      this.setupOfflineBots(this.settings.botCount);
      this.respawnLocal(true);
      this.cb.onStatus?.('Offline Bots');
      this.cb.onRoomInfo?.({
        roomCode: 'LOCAL',
        mapId: this.mapId,
        botCount: this.settings.botCount,
        humanCount: 1,
        scoreLimit: this.scoreLimit,
      });
    } else {
      this.cb.onStatus?.('Connecting...');
      this.cb.onWakingUp?.({
        message: 'Waking up server, please wait about a minute',
        elapsedSec: 0,
        maxSec: Math.ceil(this.net.wakeTimeoutMs / 1000),
        attempt: 0,
      });
      const ok = await this.net.connect({
        roomCode: this.roomCode,
        name: this.local.name,
        mapId: mapId || this.mapId,
        botCount: this.settings.botCount,
        weapon: this.selectedWeapon,
      });
      this.cb.onWakingUp?.(null);
      // If user clicked Cancel / Solo Bots while waking up, abort joining
      if (this.net.intentionalClose && !ok) {
        return;
      }
      if (ok) {
        this.online = true;
        this.cb.onStatus?.('Online');
      } else {
        this.online = false;
        this.loadMap(mapId || this.mapId);
        this.clearVisuals();
        this.setupOfflineBots(this.settings.botCount);
        this.respawnLocal(true);
        this.cb.onStatus?.('Server did not wake up — playing vs local bots');
      }
    }

    this.mode = 'playing';
    this.hudEmitAccum = 1;
    if (this.lobbyHero) this.lobbyHero.root.visible = false;
    this.viewmodel.setVisible(true);
    this.input.setEnabled(true);
    this.input.requestLock();
    this.cb.onModeChange?.('playing');
  }

  pauseMatch() {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.input.exitLock();
    this.input.setEnabled(false);
    this.cb.onPauseChange?.(true);
  }

  resumeMatch() {
    this.audio.unlock();
    this.mode = 'playing';
    this.input.setEnabled(true);
    this.input.requestLock();
    this.cb.onPauseChange?.(false);
  }

  startIntro(mapId) {
    if (mapId && mapId !== this.mapId) this.loadMap(mapId);
    this.mode = 'intro';
    this.introTimer = 3.0;
    this.introAngle = 0;
    this.viewmodel.setVisible(false);
    if (this.lobbyHero) this.lobbyHero.root.visible = false;
    this.input.setEnabled(false);
    this.cb.onModeChange?.('intro');
  }

  finishIntro() {
    if (this.mode !== 'intro') return;
    this.mode = 'class_select';
    this.introTimer = 0;
    this.cb.onIntroDone?.();
  }

  triggerBoost() {
    if (this.mode !== 'playing' || !this.local.alive) return false;
    if (this.boostTimer > 0 || this.boostCooldown > 0) return false;
    this.boostTimer = MOVE.BOOST_DURATION;
    this.boostCooldown = MOVE.BOOST_COOLDOWN;
    this.hudEmitAccum = 1;
    this.audio.playSwitch();
    return true;
  }

  returnToMenu() {
    this.input.exitLock();
    this.input.setEnabled(false);
    this.net.disconnect();
    this.online = false;
    this.mode = 'menu';
    this.adsHeld = false;
    this.autoScopeActive = false;
    this.boostTimer = 0;
    this.boostCooldown = 0;
    this.lastKiller = null;
    this.viewmodel.setVisible(false);
    if (this.lobbyHero) this.lobbyHero.root.visible = true;
    this.clearVisuals();
    this.setupOfflineBots(4);
    this.cb.onModeChange?.('menu');
    this.cb.onPauseChange?.(false);
  }

  changeMap(mapId) {
    if (this.online) {
      this.net.send({ type: MSG.CHANGE_MAP, mapId });
    } else {
      this.loadMap(mapId);
      this.clearVisuals();
      this.setupOfflineBots(this.settings.botCount);
      this.respawnLocal(true);
    }
  }

  restartMatch() {
    this.winner = null;
    if (this.online) {
      this.net.send({ type: MSG.RESTART_MATCH });
    } else {
      this.respawnLocal(true);
      this.clearVisuals();
      this.setupOfflineBots(this.settings.botCount);
    }
  }

  // ---- Network handlers ----
  onWelcome(msg, meta = {}) {
    this.online = true;
    this.local.id = msg.playerId;
    this.roomCode = msg.roomCode;
    this.scoreLimit = msg.scoreLimit || MATCH.SCORE_LIMIT;
    if (msg.mapId !== this.mapId) this.loadMap(msg.mapId);
    this.clearVisuals();
    this.syncLocalFromServer(msg.entity, true);
    this.cb.onWakingUp?.(null);
    this.cb.onStatus?.(meta.isReconnect ? 'Reconnected' : 'Online');
    this.cb.onRoomInfo?.({
      roomCode: msg.roomCode,
      mapId: msg.mapId,
      botCount: msg.botCount,
      humanCount: 1,
      scoreLimit: this.scoreLimit,
    });
  }

  syncLocalFromServer(s, snapPos = false) {
    const prevHp = this.local.hp;
    const wasAlive = this.local.alive;
    this.local.hp = s.hp;
    this.local.regenerating = Boolean(s.regenerating);
    this.local.alive = s.alive;
    if (s.team) this.local.team = s.team;
    this.local.respawnTimer = s.respawnTimer || 0;
    this.local.kills = s.kills;
    this.local.deaths = s.deaths;
    this.local.score = s.score;
    this.local.streak = s.streak;
    this.local.reloading = s.reloading || (Date.now() < (this.reloadGraceUntil || 0));
    this.local.weapons = s.weapons;
    if (s.weapon && s.weapon !== this.local.weapon) {
      this.local.weapon = s.weapon;
      this.viewmodel.setWeapon(s.weapon);
    }

    if (s.hp < prevHp && s.alive) {
      this.damageFlash = 0.65;
      this.audio.playDamage();
    }

    if (snapPos || (!wasAlive && s.alive)) {
      this.local.x = s.x;
      this.local.y = s.y;
      this.local.z = s.z;
      this.local.vx = 0;
      this.local.vy = 0;
      this.local.vz = 0;
      this.local.yaw = s.yaw;
      this.local.pitch = 0;
    }
  }

  onSnapshot(snap) {
    const prevWinner = this.winner;
    this.winner = snap.winner || null;
    if (snap.teamScores) this.teamScores = snap.teamScores;
    if (typeof snap.timeLeft === 'number') this.timeLeft = snap.timeLeft;
    if (!prevWinner && this.winner) {
      this.cb.onMatchStat?.('matches', 1);
      if (this.winner.team && this.winner.team === this.local.team) {
        this.cb.onMatchStat?.('wins', 1);
      }
    }
    if (snap.self) this.syncLocalFromServer(snap.self, false);

    const activeIds = new Set();
    const board = [];
    for (const e of snap.entities) {
      board.push({
        id: e.id,
        name: e.name,
        isBot: e.isBot,
        isSelf: e.id === this.local.id,
        kills: e.kills,
        deaths: e.deaths,
        headshots: e.headshots || 0,
        score: e.score,
      });
      if (e.id === this.local.id) continue;
      activeIds.add(e.id);
      const vis = this.ensureVisual(e);
      vis.setState(e);
    }

    // Remove departed players/bots
    for (const [id, vis] of this.visuals.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(vis.root);
        vis.dispose();
        this.visuals.delete(id);
      }
    }

    board.sort((a, b) => b.score - a.score || b.kills - a.kills);
    this.scoreboardData = board;
  }

  onHitConfirm(msg) {
    this.audio.playHit(msg.headshot, msg.killed);
    this.cb.onHitMarker?.({ headshot: msg.headshot, killed: msg.killed });
    const vis = this.visuals.get(msg.targetId);
    if (vis) vis.triggerHitFlash();
  }

  onShotFx(msg) {
    const isSelf = msg.shooterId === this.local.id;
    const w = getWeapon(msg.weapon);

    if (!isSelf) {
      const vis = this.visuals.get(msg.shooterId);
      const start = vis ? vis.getMuzzleWorldPos() : new THREE.Vector3(msg.ox, msg.oy, msg.oz);
      if (vis) vis.triggerShoot();
      this.fx.spawnMuzzleFlash(start, false);
      this.fx.spawnTracer(start, { x: msg.ex, y: msg.ey, z: msg.ez }, w.tracerColor);
      const dx = msg.ox - this.local.x;
      const dz = msg.oz - this.local.z;
      const dist = Math.hypot(dx, dz);
      const pan = dist > 0.5 ? (dx * Math.cos(this.local.yaw) - dz * Math.sin(this.local.yaw)) / dist : 0;
      this.audio.playShot(msg.weapon, dist, pan);
      // Trigger directional damage indicator when this shot hit us
      if (msg.targetId === this.local.id) {
        const angleRad = Math.atan2(dx, -dz) + this.local.yaw;
        this.cb.onDamageDir?.((angleRad * 180) / Math.PI);
      }
    }

    if (msg.hitType === 'surface' || msg.hitType === 'flesh') {
      this.fx.spawnImpact(
        { x: msg.ex, y: msg.ey, z: msg.ez },
        { x: msg.nx, y: msg.ny, z: msg.nz },
        msg.hitType,
        msg.surfaceMat || ''
      );
    }
  }

  onKillEvent(msg) {
    if (msg.killerId === this.local.id) {
      this.cb.onMatchStat?.('kills', 1);
      if (msg.headshot) this.cb.onMatchStat?.('headshots', 1);
    } else if (msg.victimId === this.local.id) {
      this.cb.onMatchStat?.('deaths', 1);
      this.lastKiller = {
        id: msg.killerId,
        name: msg.killerName || 'ENEMY',
        team: msg.killerTeam || 'red',
        hp: typeof msg.killerHp === 'number' ? msg.killerHp : 100,
      };
    }
    this.cb.onKillFeed?.({
      ...msg,
      isSelfKiller: msg.killerId === this.local.id,
      isSelfVictim: msg.victimId === this.local.id,
    });
  }

  // ---- Offline bots & local sim ----
  clearVisuals() {
    for (const vis of this.visuals.values()) {
      this.scene.remove(vis.root);
      vis.dispose();
    }
    this.visuals.clear();
  }

  setupOfflineBots(count) {
    this.offlineBots = [];
    this.setOfflineBotCount(count);
  }

  setOfflineBotCount(count) {
    count = clamp(Math.floor(count || 0), 0, 10);
    while (this.offlineBots.length < count) {
      const idx = this.offlineBots.length;
      const team = idx % 2 === 0 ? 'red' : 'blue';
      const teamSpawns = this.map.spawns.filter((s) => !s.team || s.team === team);
      const sp = teamSpawns[idx % teamSpawns.length] || this.map.spawns[idx % this.map.spawns.length];
      const weapon = WEAPON_ORDER[idx % WEAPON_ORDER.length];
      const bot = {
        id: `bot_${idx + 1}`,
        name: createBotName(idx),
        isBot: true,
        team,
        x: sp.x, y: sp.y, z: sp.z,
        vx: 0, vy: 0, vz: 0,
        yaw: sp.yaw, pitch: 0,
        onGround: true, crouching: false, crouchAmount: 0, sprinting: false,
        hp: PLAYER.MAX_HP, alive: true, respawnTimer: 0,
        weapon, ammo: getWeapon(weapon).magSize,
        reloading: false, reloadTimer: 0, fireCooldown: 0.5,
        kills: 0, deaths: 0, headshots: 0, score: 0, streak: 0,
      };
      this.offlineBots.push(bot);
      this.ensureVisual(bot);
    }
    while (this.offlineBots.length > count) {
      const removed = this.offlineBots.pop();
      const vis = this.visuals.get(removed.id);
      if (vis) {
        this.scene.remove(vis.root);
        vis.dispose();
        this.visuals.delete(removed.id);
      }
    }
  }

  ensureVisual(entity) {
    let vis = this.visuals.get(entity.id);
    if (!vis) {
      vis = new PlayerVisual(entity, this.soldierTemplate);
      this.visuals.set(entity.id, vis);
      this.scene.add(vis.root);
    }
    return vis;
  }

  pickSafeSpawn() {
    const spawns = this.map.spawns;
    let best = spawns[0];
    let bestMinDist = -1;
    for (const sp of spawns) {
      let minDist = Infinity;
      for (const b of this.offlineBots) {
        if (!b.alive) continue;
        const d = Math.hypot(b.x - sp.x, b.z - sp.z);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        best = sp;
      }
    }
    return best;
  }

  respawnLocal(resetStats = false) {
    const sp = this.pickSafeSpawn();
    this.local.x = sp.x; this.local.y = sp.y; this.local.z = sp.z;
    this.local.vx = 0; this.local.vy = 0; this.local.vz = 0;
    this.local.yaw = sp.yaw; this.local.pitch = 0;
    this.local.hp = PLAYER.MAX_HP;
    this.local.regenDelayTimer = 0;
    this.local.regenerating = false;
    this.local.alive = true;
    this.local.respawnTimer = 0;
    this.local.crouching = false;
    this.local.crouchAmount = 0;
    this.local.reloading = false;
    this.local.reloadTimer = 0;
    this.local.fireCooldown = 0;
    this.local.weapons = this.makeAllWeapons();
    if (resetStats) {
      this.local.kills = 0;
      this.local.deaths = 0;
      this.local.headshots = 0;
      this.local.score = 0;
      this.local.streak = 0;
      this.teamScores = { blue: 0, red: 0 };
      this.timeLeft = MATCH.MATCH_DURATION;
    }
  }

  // ---- Input & combat actions ----
  handleLook(dyaw, dpitch) {
    if (this.mode !== 'playing' || !this.local.alive) return;
    const fovScale = this.currentFov / (this.settings.fov || 78);
    const scaledYaw = dyaw * fovScale;
    const scaledPitch = dpitch * fovScale;
    this.local.yaw -= scaledYaw;
    this.local.pitch = clamp(this.local.pitch - scaledPitch, -1.48, 1.48);
    this.viewmodel.addMouseSway(scaledYaw, scaledPitch);
  }

  switchWeapon(weaponId) {
    if (!WEAPON_ORDER.includes(weaponId) || weaponId === this.local.weapon || !this.local.alive) return;
    this.local.weapon = weaponId;
    this.local.reloading = false;
    this.local.reloadTimer = 0;
    this.local.fireCooldown = Math.max(this.local.fireCooldown, 0.2);
    this.viewmodel.setWeapon(weaponId);
    this.audio.playSwitch();
    if (this.online) {
      this.net.send({ type: MSG.SWITCH_WEAPON, weapon: weaponId });
    }
  }

  tryReload() {
    if (!this.local.alive || this.local.reloading) return;
    const w = getWeapon(this.local.weapon);
    const ws = this.local.weapons[this.local.weapon];
    if (ws.ammo >= w.magSize || ws.reserve <= 0) return;

    this.local.reloading = true;
    this.local.reloadTimer = w.reloadTime;
    this.reloadGraceUntil = Date.now() + 350;
    this.audio.playReload();
    if (this.online) {
      this.net.send({ type: MSG.RELOAD });
    }
  }

  tryShoot() {
    if (this.mode !== 'playing' || !this.local.alive || this.winner) return;
    if (this.local.reloading || this.local.fireCooldown > 0) return;

    const w = getWeapon(this.local.weapon);
    const ws = this.local.weapons[this.local.weapon];
    if (ws.ammo <= 0) {
      this.audio.playEmpty();
      this.tryReload();
      return;
    }

    // Client-side immediate feedback
    ws.ammo -= 1;
    this.local.fireCooldown = w.fireInterval;
    this.audio.playShot(w.id, 0);
    this.viewmodel.triggerRecoil(w.id);

    const speed = Math.hypot(this.local.vx, this.local.vz);
    const isAds = this.adsHeld && !this.local.sprinting && !this.local.reloading;
    const spread = (isAds ? w.adsSpread : w.hipSpread) +
      (speed > 1 ? w.moveSpreadBonus * (speed / 10) : 0) +
      this.weaponSpread * 0.4;

    const pitch = this.local.pitch + this.recoilPitchOffset + (Math.random() - 0.5) * spread;
    const yaw = this.local.yaw + this.recoilYawOffset + (Math.random() - 0.5) * spread;
    const dx = -Math.sin(yaw) * Math.cos(pitch);
    const dy = Math.sin(pitch);
    const dz = -Math.cos(yaw) * Math.cos(pitch);

    const ox = this.local.x;
    const oy = this.local.y + getEyeHeight(this.local.crouchAmount);
    const oz = this.local.z;

    // Apply snappy recoil kick
    this.recoilPitchOffset = clamp(this.recoilPitchOffset + w.recoilPitch, 0, 0.22);
    this.recoilYawOffset = clamp(this.recoilYawOffset + (Math.random() - 0.5) * w.recoilYaw * 2, -0.08, 0.08);
    this.weaponSpread = Math.min(0.05, this.weaponSpread + 0.012);

    const muzzlePos = this.viewmodel.getMuzzleWorldPos();
    const ejectPos = this.viewmodel.getEjectWorldPos();
    this.fx.spawnShellCasing(
      ejectPos,
      { x: Math.cos(this.local.yaw), y: 0, z: -Math.sin(this.local.yaw) },
      { x: 0, y: 1, z: 0 },
      w.id
    );
    if (!this.settings.lowGraphics) {
      this.fx.flashLight.position.copy(muzzlePos);
      this.fx.flashLight.intensity = 3.8;
      this.fx.flashTimer = 0.05;
    }

    if (this.online) {
      // Visual tracer immediately; server decides authoritative hit/damage/score
      const mapHit = raycastMap(ox, oy, oz, dx, dy, dz, this.map, w.range);
      const tEnd = mapHit ? mapHit.t : w.range;
      this.fx.spawnTracer(
        muzzlePos,
        { x: ox + dx * tEnd, y: oy + dy * tEnd, z: oz + dz * tEnd },
        w.tracerColor
      );
      this.net.send({ type: MSG.SHOOT, dx, dy, dz });
    } else {
      // Local authoritative hit resolution against offline bots
      this.resolveOfflineShot(this.local, ox, oy, oz, dx, dy, dz, w, muzzlePos);
      if (ws.ammo === 0 && ws.reserve > 0) this.tryReload();
    }
  }

  resolveOfflineShot(shooter, ox, oy, oz, dx, dy, dz, wDef, muzzleOverride = null) {
    const pellets = wDef.pellets || 1;
    const pSpread = wDef.pelletSpread || 0;
    const candidates = [this.local, ...this.offlineBots];
    const startPos = muzzleOverride || { x: ox, y: oy - 0.12, z: oz };
    const damageByTarget = new Map();

    for (let p = 0; p < pellets; p++) {
      let pdx = dx;
      let pdy = dy;
      let pdz = dz;
      if (pellets > 1 && p > 0) {
        pdx += (Math.random() - 0.5) * pSpread;
        pdy += (Math.random() - 0.5) * pSpread * 0.8;
        pdz += (Math.random() - 0.5) * pSpread;
        const plen = Math.hypot(pdx, pdy, pdz) || 1;
        pdx /= plen; pdy /= plen; pdz /= plen;
      }

      const mapHit = raycastMap(ox, oy, oz, pdx, pdy, pdz, this.map, wDef.range);
      const maxDist = mapHit ? mapHit.t : wDef.range;

      let hitEntity = null;
      let hitInfo = null;
      for (const target of candidates) {
        if (target.id === shooter.id || !target.alive) continue;
        if (shooter.team && target.team && shooter.team === target.team) continue;
        const h = raycastPlayer(ox, oy, oz, pdx, pdy, pdz, target, hitInfo ? hitInfo.t : maxDist);
        if (h && (!hitInfo || h.t < hitInfo.t)) {
          hitEntity = target;
          hitInfo = h;
        }
      }

      const endDist = hitInfo ? hitInfo.t : maxDist;
      const endPos = { x: ox + pdx * endDist, y: oy + pdy * endDist, z: oz + pdz * endDist };
      if (p < 3 || !this.settings.lowGraphics) {
        this.fx.spawnTracer(startPos, endPos, wDef.tracerColor);
      }

      if (hitInfo && hitEntity) {
        this.fx.spawnImpact(endPos, { x: hitInfo.nx, y: hitInfo.ny, z: hitInfo.nz }, 'flesh');
        const prev = damageByTarget.get(hitEntity.id) || { target: hitEntity, dmg: 0, headshot: false };
        prev.dmg += Math.round(wDef.damage * (hitInfo.headshot ? wDef.headshotMult : 1));
        prev.headshot = prev.headshot || hitInfo.headshot;
        damageByTarget.set(hitEntity.id, prev);
      } else if (mapHit && p < 3) {
        this.fx.spawnImpact(endPos, { x: mapHit.nx, y: mapHit.ny, z: mapHit.nz }, 'surface', mapHit.mat || '');
      }
    }

    for (const { target: hitEntity, dmg, headshot } of damageByTarget.values()) {
      if (!hitEntity.alive) continue;
      hitEntity.hp = Math.max(0, hitEntity.hp - dmg);
      const killed = hitEntity.hp <= 0;

      if (shooter.id === this.local.id) {
        this.audio.playHit(headshot, killed);
        this.cb.onHitMarker?.({ headshot, killed });
        this.visuals.get(hitEntity.id)?.triggerHitFlash();
      } else if (hitEntity.id === this.local.id && !killed) {
        this.damageFlash = 0.65;
        this.local.regenDelayTimer = PLAYER.REGEN_DELAY;
        this.local.regenerating = false;
        this.audio.playDamage();
        const dx = ox - this.local.x;
        const dz = oz - this.local.z;
        const angleRad = Math.atan2(dx, -dz) + this.local.yaw;
        this.cb.onDamageDir?.((angleRad * 180) / Math.PI);
      }

      if (killed) {
        hitEntity.alive = false;
        hitEntity.respawnTimer = PLAYER.RESPAWN_TIME;
        hitEntity.deaths += 1;
        hitEntity.streak = 0;

        shooter.kills += 1;
        shooter.streak += 1;
        shooter.headshots = (shooter.headshots || 0) + (headshot ? 1 : 0);
        shooter.score += headshot ? 125 : 100;

        if (shooter.team === 'blue' || shooter.team === 'red') {
          this.teamScores[shooter.team] += 1;
        }

        if (shooter.id === this.local.id) {
          this.cb.onMatchStat?.('kills', 1);
          if (headshot) this.cb.onMatchStat?.('headshots', 1);
        } else if (hitEntity.id === this.local.id) {
          this.cb.onMatchStat?.('deaths', 1);
          this.lastKiller = {
            id: shooter.id,
            name: shooter.name || 'BOT',
            team: shooter.team || 'red',
            hp: Math.max(0, Math.round(shooter.hp)),
          };
        }

        this.cb.onKillFeed?.({
          killerName: shooter.name,
          killerTeam: shooter.team,
          victimName: hitEntity.name,
          victimTeam: hitEntity.team,
          weapon: wDef.id,
          headshot,
          isSelfKiller: shooter.id === this.local.id,
          isSelfVictim: hitEntity.id === this.local.id,
        });

        const teamScore = this.teamScores[shooter.team] || shooter.kills;
        if (teamScore >= this.scoreLimit && !this.winner) {
          this.winner = {
            id: shooter.team,
            name: shooter.team === 'blue' ? 'BLUE TEAM' : 'RED TEAM',
            team: shooter.team,
            kills: teamScore,
            score: shooter.score,
          };
          this.cb.onMatchStat?.('matches', 1);
          if (this.winner.team === this.local.team) this.cb.onMatchStat?.('wins', 1);
        }
      }
    }
  }

  // ---- Main update loop ----
  updateOfflineSim(dt) {
    const all = [this.local, ...this.offlineBots];
    const allowCombat = this.mode === 'playing' && !this.winner;

    if (allowCombat) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0 && !this.winner) {
        const winTeam = this.teamScores.blue >= this.teamScores.red ? 'blue' : 'red';
        this.winner = {
          id: winTeam,
          name: this.teamScores.blue === this.teamScores.red ? 'DRAW' : winTeam === 'blue' ? 'BLUE TEAM' : 'RED TEAM',
          team: winTeam,
          kills: this.teamScores[winTeam],
          score: this.teamScores[winTeam] * 100,
        };
        this.cb.onMatchStat?.('matches', 1);
        if (this.winner.team === this.local.team) this.cb.onMatchStat?.('wins', 1);
      }
    }

    for (const bot of this.offlineBots) {
      if (!bot.alive) {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          const teamSpawns = this.map.spawns.filter((s) => !s.team || s.team === bot.team);
          const sp = teamSpawns[Math.floor(Math.random() * teamSpawns.length)] || this.map.spawns[0];
          bot.x = sp.x; bot.y = sp.y; bot.z = sp.z;
          bot.vx = 0; bot.vy = 0; bot.vz = 0;
          bot.hp = PLAYER.MAX_HP;
          bot.alive = true;
          bot.ammo = getWeapon(bot.weapon).magSize;
        }
      } else {
        const enemies = (this.mode === 'menu' ? this.offlineBots : all).filter((e) => e.team !== bot.team);
        const fire = updateBotAI(bot, enemies, this.map, dt);
        if (fire && allowCombat) {
          const vis = this.visuals.get(bot.id);
          const mPos = vis ? vis.getMuzzleWorldPos() : null;
          if (vis) vis.triggerShoot();
          if (mPos) this.fx.spawnMuzzleFlash(mPos, false);
          const dx = bot.x - this.local.x;
          const dz = bot.z - this.local.z;
          const dist = Math.hypot(dx, dz);
          const pan = dist > 0.5 ? (dx * Math.cos(this.local.yaw) - dz * Math.sin(this.local.yaw)) / dist : 0;
          this.audio.playShot(fire.weapon, dist, pan);
          this.resolveOfflineShot(bot, fire.ox, fire.oy, fire.oz, fire.dx, fire.dy, fire.dz, getWeapon(fire.weapon), mPos);
        }
      }
      const vis = this.ensureVisual(bot);
      vis.setState(bot);
    }

    // Update scoreboard data offline
    const board = [
      {
        id: this.local.id,
        name: this.local.name,
        isBot: false,
        isSelf: true,
        kills: this.local.kills,
        deaths: this.local.deaths,
        headshots: this.local.headshots || 0,
        score: this.local.score,
      },
      ...this.offlineBots.map((b) => ({
        id: b.id,
        name: b.name,
        isBot: true,
        isSelf: false,
        kills: b.kills,
        deaths: b.deaths,
        headshots: b.headshots || 0,
        score: b.score,
      })),
    ];
    board.sort((a, b) => b.score - a.score || b.kills - a.kills);
    this.scoreboardData = board;
  }

  /**
   * Checks if a living enemy (NOT teammate, NOT occluded by walls, within weapon range)
   * is cleanly under the crosshair. Used by Auto Scope and Auto Shoot settings.
   */
  findEnemyUnderCrosshair(wDef) {
    const ox = this.local.x;
    const oy = this.local.y + getEyeHeight(this.local.crouchAmount);
    const oz = this.local.z;
    const dx = -Math.sin(this.local.yaw) * Math.cos(this.local.pitch);
    const dy = Math.sin(this.local.pitch);
    const dz = -Math.cos(this.local.yaw) * Math.cos(this.local.pitch);

    const mapHit = raycastMap(ox, oy, oz, dx, dy, dz, this.map, wDef.range);
    const maxDist = mapHit ? mapHit.t : wDef.range;

    if (this.online) {
      for (const [id, vis] of this.visuals.entries()) {
        if (id === this.local.id || !vis.alive) continue;
        if (vis.team && this.local.team && vis.team === this.local.team) continue;
        const tObj = { x: vis.root.position.x, y: vis.root.position.y, z: vis.root.position.z, crouchAmount: vis.currentCrouch };
        const h = raycastPlayer(ox, oy, oz, dx, dy, dz, tObj, maxDist);
        if (h) return true;
      }
      return false;
    }

    for (const bot of this.offlineBots) {
      if (!bot.alive) continue;
      if (bot.team && this.local.team && bot.team === this.local.team) continue;
      const h = raycastPlayer(ox, oy, oz, dx, dy, dz, bot, maxDist);
      if (h) return true;
    }
    return false;
  }

  updateLocalPlayer(dt) {
    const w = getWeapon(this.local.weapon);
    this.local.fireCooldown = Math.max(0, this.local.fireCooldown - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.boostCooldown > 0) this.boostCooldown = Math.max(0, this.boostCooldown - dt);

    if (!this.local.alive) {
      this.autoScopeActive = false;
      this.viewmodel.setVisible(false);
      // Spectate the killer smoothly until respawn!
      if (this.lastKiller) {
        const kVis = this.visuals.get(this.lastKiller.id);
        if (kVis) {
          const tx = kVis.root.position.x;
          const ty = kVis.root.position.y + 1.5;
          const tz = kVis.root.position.z;
          const yaw = kVis.root.rotation.y;
          const camX = tx + Math.sin(yaw) * 4.2;
          const camZ = tz + Math.cos(yaw) * 4.2;
          this.camera.position.lerp(new THREE.Vector3(camX, ty + 1.15, camZ), Math.min(1, dt * 6));
          this.camera.lookAt(tx, ty, tz);
        }
      }
      if (!this.online) {
        this.local.respawnTimer -= dt;
        if (this.local.respawnTimer <= 0) {
          this.respawnLocal(false);
          this.lastKiller = null;
          this.viewmodel.setVisible(true);
        }
      }
      return;
    }

    // Offline health regeneration after avoiding damage for REGEN_DELAY seconds
    if (!this.online && this.local.hp < PLAYER.MAX_HP) {
      this.local.regenDelayTimer = Math.max(0, (this.local.regenDelayTimer || 0) - dt);
      if (this.local.regenDelayTimer <= 0) {
        this.local.hp = Math.min(PLAYER.MAX_HP, this.local.hp + PLAYER.REGEN_RATE * dt);
        this.local.regenerating = true;
      } else {
        this.local.regenerating = false;
      }
    } else if (!this.online) {
      this.local.regenerating = false;
    }

    // Offline reload completion
    if (!this.online && this.local.reloading) {
      this.local.reloadTimer -= dt;
      if (this.local.reloadTimer <= 0) {
        this.local.reloading = false;
        const ws = this.local.weapons[this.local.weapon];
        const needed = w.magSize - ws.ammo;
        const take = Math.min(needed, ws.reserve);
        ws.ammo += take;
        ws.reserve -= take;
      }
    }

    // Auto Scope / Auto Shoot (never aims through walls or at teammates)
    let enemyInSights = false;
    if (this.mode === 'playing' && (this.settings.autoShoot || this.settings.autoScope)) {
      enemyInSights = this.findEnemyUnderCrosshair(w);
      if (this.settings.autoScope && w.isScope && !this.local.reloading) {
        this.autoScopeActive = enemyInSights;
      } else {
        this.autoScopeActive = false;
      }
      if (this.settings.autoShoot && enemyInSights && !this.local.reloading && this.local.fireCooldown <= 0) {
        this.tryShoot();
      }
    } else {
      this.autoScopeActive = false;
    }

    const mv = this.input.getMovementInput();
    const isBoost = this.boostTimer > 0;
    const effectiveAds = (mv.ads || this.autoScopeActive) && !this.local.sprinting && !this.local.reloading && !isBoost;
    stepMovement(this.local, {
      ...mv,
      forward: isBoost ? 1 : mv.forward,
      sprint: isBoost ? true : mv.sprint,
      ads: effectiveAds,
      moveSpeedMult: isBoost ? (MOVE.BOOST_SPEED / MOVE.SPRINT_SPEED) : w.moveSpeedMult,
    }, dt, this.map);

    // Footsteps & landing audio
    const horizSpeed = Math.hypot(this.local.vx, this.local.vz);
    if (!this.wasOnGround && this.local.onGround) {
      this.audio.playLand();
    }
    this.wasOnGround = this.local.onGround;

    if (this.local.onGround && horizSpeed > 1.8) {
      this.footstepTimer -= dt * (this.local.sprinting ? 1.45 : 1.0);
      if (this.footstepTimer <= 0) {
        this.audio.playFootstep(this.local.sprinting);
        this.footstepTimer = 0.4;
      }
    } else {
      this.footstepTimer = 0.1;
    }

    // Auto-fire for rifle
    if (mv.fire && w.type === 'auto' && this.mode === 'playing') {
      this.tryShoot();
    }

    // Recoil recovery
    this.recoilPitchOffset += (0 - this.recoilPitchOffset) * Math.min(1, dt * w.recoilRecover);
    this.recoilYawOffset += (0 - this.recoilYawOffset) * Math.min(1, dt * w.recoilRecover);
    this.weaponSpread = Math.max(0, this.weaponSpread - dt * 0.14);

    // Smooth camera FOV for ADS / sprint / Fast-Move Boost kick
    let targetFov = this.settings.fov || 78;
    if (effectiveAds) targetFov = w.adsFov;
    else if (this.boostTimer > 0) targetFov = Math.min(116, targetFov + 15);
    else if (this.local.sprinting) targetFov = Math.min(108, targetFov + 6);
    this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * w.adsSpeed);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Sync camera to eye position
    const eyeY = this.local.y + getEyeHeight(this.local.crouchAmount);
    this.camera.position.set(this.local.x, eyeY, this.local.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.local.yaw + this.recoilYawOffset;
    this.camera.rotation.x = clamp(this.local.pitch + this.recoilPitchOffset, -1.5, 1.5);
    this.camera.rotation.z = 0;

    // Update viewmodel
    const reloadProgress = this.local.reloading
      ? clamp(1 - this.local.reloadTimer / w.reloadTime, 0, 1)
      : 0;
    const hideForScope = Boolean(w.isScope && this.viewmodel.adsAmount > 0.72);
    this.viewmodel.update(dt, {
      speed: horizSpeed,
      onGround: this.local.onGround,
      sprinting: this.local.sprinting,
      ads: effectiveAds,
      reloading: this.local.reloading,
      reloadProgress,
      hideForScope,
    });

    // Send position snapshot to server at 25 Hz
    if (this.online) {
      this.netSendAccum += dt;
      if (this.netSendAccum >= 0.04) {
        this.netSendAccum = 0;
        this.net.send({
          type: MSG.INPUT,
          seq: ++this.inputSeq,
          x: Number(this.local.x.toFixed(3)),
          y: Number(this.local.y.toFixed(3)),
          z: Number(this.local.z.toFixed(3)),
          yaw: Number(this.local.yaw.toFixed(4)),
          pitch: Number(this.local.pitch.toFixed(4)),
          crouching: this.local.crouching,
          sprinting: this.local.sprinting,
        });
      }
    }
  }

  loop = () => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop);

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    // FPS counter
    this.frameCount++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.4) {
      this.fps = Math.round(this.frameCount / this.fpsAccum);
      this.frameCount = 0;
      this.fpsAccum = 0;
    }

    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.9);

    if (this.mode === 'intro') {
      // 3-second cinematic flyover of the chosen map before SELECT CLASS
      this.introTimer -= dt;
      this.introAngle += dt * 0.42;
      const dist = this.map.id === 'outpost' ? 25 : 19;
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        Math.sin(this.introAngle) * (this.map.isNight ? 4.5 : dist),
        this.map.isNight ? 5.2 : 11.5,
        this.map.isNight ? -18 + Math.cos(this.introAngle) * 6 : Math.cos(this.introAngle) * dist
      );
      this.camera.lookAt(0, this.map.isNight ? 2.4 : 1.5, 0);
      this.updateOfflineSim(dt);
      if (this.introTimer <= 0) {
        this.finishIntro();
      }
    } else if (this.mode === 'class_select') {
      // Gentle slow drift behind the blurred SELECT CLASS overlay
      this.introAngle += dt * 0.12;
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        Math.sin(this.introAngle) * 4.5,
        5.2,
        this.map.isNight ? -18 + Math.cos(this.introAngle) * 3 : 22
      );
      this.camera.lookAt(0, this.map.isNight ? 2.4 : 1.5, 0);
      this.updateOfflineSim(dt);
    } else if (this.mode === 'menu') {
      // Frame the animated 3D soldier cleanly in center stage with the live arena behind
      this.menuOrbitAngle += dt * 0.1;
      const hero = this.ensureLobbyHero();
      hero.root.visible = true;
      if (this.map.id === 'outpost') hero.root.position.set(-1.5, 0, -13.5);
      else if (this.map.id === 'alley') hero.root.position.set(0, 0, -11.5);
      else hero.root.position.set(0, 0, 17);
      this.lobbyHeroYaw += dt * 0.28;
      hero.targetPos.copy(hero.root.position);
      hero.targetYaw = (this.map.id === 'foundry' ? Math.PI : 0) + Math.sin(this.lobbyHeroYaw) * 0.35;
      hero.update(dt);

      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
      const hx = hero.root.position.x;
      const hy = hero.root.position.y;
      const hz = hero.root.position.z;
      this.camera.position.set(
        hx + 0.15 + Math.sin(this.menuOrbitAngle * 0.4) * 0.25,
        hy + 1.25,
        hz + (this.map.id === 'foundry' ? 3.85 : -3.85)
      );
      this.camera.lookAt(hx, hy + 0.96, hz);
      this.updateOfflineSim(dt);
    } else {
      if (this.lobbyHero) this.lobbyHero.root.visible = false;
      if (!this.online) this.updateOfflineSim(dt);
      this.updateLocalPlayer(dt);
    }

    // Update remote player & bot visuals + VFX
    for (const vis of this.visuals.values()) {
      vis.update(dt);
    }
    this.fx.update(dt);

    if (!this.settings.lowGraphics && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Throttle DOM HUD updates to ~16 Hz to eliminate main-thread layout thrash / lag
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum < 0.06) return;
    this.hudEmitAccum = 0;

    // Push HUD state
    const w = getWeapon(this.local.weapon);
    const ws = this.local.weapons[this.local.weapon];
    const rival = (this.scoreboardData || []).find((r) => !r.isSelf);
    this.cb.onHudUpdate?.({
      mode: this.mode,
      fps: this.fps,
      hp: this.local.hp,
      regenerating: Boolean(this.local.regenerating),
      alive: this.local.alive,
      respawnTimer: this.local.respawnTimer,
      weaponId: this.local.weapon,
      weaponName: w.name,
      ammo: ws?.ammo ?? 0,
      reserve: ws?.reserve ?? 0,
      magSize: w.magSize,
      reloading: this.local.reloading,
      sprinting: this.local.sprinting,
      crouching: this.local.crouching,
      scopeActive: Boolean(w.isScope && this.viewmodel.adsAmount > 0.72),
      spreadPx: Math.round(6 + (this.weaponSpread * 220) + (Math.hypot(this.local.vx, this.local.vz) * 0.9)),
      damageFlash: this.damageFlash,
      kills: this.local.kills,
      teamScores: this.teamScores,
      timeLeft: Math.ceil(this.timeLeft),
      rivalKills: rival ? rival.kills : 0,
      deaths: this.local.deaths,
      score: this.local.score,
      streak: this.local.streak,
      scoreLimit: this.scoreLimit,
      roomCode: this.roomCode,
      mapId: this.mapId,
      mapName: this.map.name,
      online: this.online,
      pingMs: this.net.pingMs,
      boostActive: this.boostTimer > 0,
      boostCooldown: this.boostCooldown,
      introTimer: Math.max(0, this.introTimer),
      lastKiller: this.lastKiller,
      scoreboard: this.scoreboardData,
      winner: this.winner,
    });
  };

  dispose() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.input.dispose();
    this.net.disconnect();
    this.clearVisuals();
    this.fx.dispose();
    this.mapGroup?.dispose();
    this.materials.dispose();
    this.envRT?.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
  }
}
