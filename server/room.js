import crypto from 'node:crypto';
import { MATCH, MSG, PLAYER } from '../shared/constants.js';
import { getMap } from '../shared/mapData.js';
import { getWeapon, WEAPON_ORDER } from '../shared/weapons.js';
import { clamp, getEyeHeight, raycastMap, raycastPlayer } from '../shared/physics.js';
import { createBotName, updateBotAI } from '../shared/botAI.js';

function createInitialWeaponState() {
  const out = {};
  for (const id of WEAPON_ORDER) {
    const w = getWeapon(id);
    out[id] = { ammo: w.magSize, reserve: w.reserveAmmo };
  }
  return out;
}

export class GameRoom {
  constructor(code, mapId = 'outpost', botCount = MATCH.DEFAULT_BOT_COUNT) {
    this.code = code;
    this.mapId = getMap(mapId).id;
    this.map = getMap(this.mapId);
    this.targetBotCount = clamp(botCount, 0, 10);
    this.clients = new Map(); // playerId -> ws
    this.entities = new Map(); // id -> player or bot state
    this.nextBotSeq = 1;
    this.teamScores = { blue: 0, red: 0 };
    this.timeLeft = MATCH.MATCH_DURATION;
    this.winner = null;
    this.matchEndTimer = 0;
    this.lastEmptyAt = Date.now();
    this.tickCounter = 0;
    this.syncBots();
  }

  hasHumans() {
    return this.clients.size > 0;
  }

  assignBalancedTeam() {
    let blue = 0;
    let red = 0;
    for (const e of this.entities.values()) {
      if (e.team === 'blue') blue++;
      else if (e.team === 'red') red++;
    }
    return blue <= red ? 'blue' : 'red';
  }

  pickSpawn(excludeId = null, team = null) {
    const teamSpawns = team ? this.map.spawns.filter((s) => !s.team || s.team === team) : [];
    const spawns = teamSpawns.length > 0 ? teamSpawns : this.map.spawns;
    let best = spawns[Math.floor(Math.random() * spawns.length)];
    let bestMinDist = -1;

    for (const sp of spawns) {
      let minDist = Infinity;
      for (const e of this.entities.values()) {
        if (!e.alive || e.id === excludeId) continue;
        if (team && e.team === team) continue;
        const d = Math.hypot(e.x - sp.x, e.z - sp.z);
        if (d < minDist) minDist = d;
      }
      const jitter = Math.random() * 2.5;
      if (minDist + jitter > bestMinDist) {
        bestMinDist = minDist + jitter;
        best = sp;
      }
    }
    return best;
  }

  addHuman(ws, name, preferredWeapon = 'rifle') {
    const id = 'p_' + crypto.randomBytes(4).toString('hex');
    const cleanName = String(name || 'SOLDIER').trim().slice(0, 16).replace(/[<>]/g, '') || 'SOLDIER';
    const team = this.assignBalancedTeam();
    const weapon = WEAPON_ORDER.includes(preferredWeapon) ? preferredWeapon : 'rifle';
    const sp = this.pickSpawn(id, team);
    const weapons = createInitialWeaponState();

    const entity = {
      id,
      name: cleanName,
      isBot: false,
      team,
      x: sp.x,
      y: sp.y,
      z: sp.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: sp.yaw,
      pitch: 0,
      onGround: true,
      crouching: false,
      crouchAmount: 0,
      sprinting: false,
      hp: PLAYER.MAX_HP,
      regenDelayTimer: 0,
      alive: true,
      respawnTimer: 0,
      spawnProtect: MATCH.SPAWN_PROTECTION,
      weapon,
      weapons,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      kills: 0,
      deaths: 0,
      headshots: 0,
      score: 0,
      streak: 0,
      lastInputSeq: 0,
    };

    this.clients.set(id, ws);
    this.entities.set(id, entity);
    this.lastEmptyAt = Date.now();

    this.send(ws, {
      type: MSG.WELCOME,
      playerId: id,
      roomCode: this.code,
      mapId: this.mapId,
      botCount: this.targetBotCount,
      scoreLimit: MATCH.SCORE_LIMIT,
      teamScores: this.teamScores,
      timeLeft: Math.ceil(this.timeLeft),
      entity: this.serializePlayerSelf(entity),
    });

    this.broadcastRoomInfo();
    return id;
  }

  removeHuman(id) {
    this.clients.delete(id);
    this.entities.delete(id);
    if (this.clients.size === 0) this.lastEmptyAt = Date.now();
    this.broadcastRoomInfo();
  }

  syncBots() {
    const bots = [...this.entities.values()].filter((e) => e.isBot);
    while (bots.length < this.targetBotCount) {
      const idx = this.nextBotSeq++;
      const id = `bot_${idx}`;
      const team = this.assignBalancedTeam();
      const sp = this.pickSpawn(id, team);
      const weapon = WEAPON_ORDER[idx % WEAPON_ORDER.length];
      const wDef = getWeapon(weapon);
      const bot = {
        id,
        name: createBotName(idx - 1),
        isBot: true,
        team,
        x: sp.x,
        y: sp.y,
        z: sp.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: sp.yaw,
        pitch: 0,
        onGround: true,
        crouching: false,
        crouchAmount: 0,
        sprinting: false,
        hp: PLAYER.MAX_HP,
        alive: true,
        respawnTimer: 0,
        spawnProtect: MATCH.SPAWN_PROTECTION,
        weapon,
        ammo: wDef.magSize,
        reloading: false,
        reloadTimer: 0,
        fireCooldown: 0.4 + Math.random() * 0.4,
        kills: 0,
        deaths: 0,
        headshots: 0,
        score: 0,
        streak: 0,
      };
      this.entities.set(id, bot);
      bots.push(bot);
    }
    while (bots.length > this.targetBotCount) {
      const removed = bots.pop();
      this.entities.delete(removed.id);
    }
  }

  setBotCount(count) {
    this.targetBotCount = clamp(Math.floor(Number(count) || 0), 0, 10);
    this.syncBots();
    this.broadcastRoomInfo();
  }

  changeMap(mapId) {
    const nextMap = getMap(mapId);
    this.mapId = nextMap.id;
    this.map = nextMap;
    this.restartMatch();
  }

  restartMatch() {
    this.winner = null;
    this.matchEndTimer = 0;
    this.teamScores = { blue: 0, red: 0 };
    this.timeLeft = MATCH.MATCH_DURATION;
    for (const e of this.entities.values()) {
      const sp = this.pickSpawn(e.id, e.team);
      e.x = sp.x; e.y = sp.y; e.z = sp.z;
      e.vx = 0; e.vy = 0; e.vz = 0;
      e.yaw = sp.yaw; e.pitch = 0;
      e.hp = PLAYER.MAX_HP;
      e.alive = true;
      e.respawnTimer = 0;
      e.spawnProtect = MATCH.SPAWN_PROTECTION;
      e.kills = 0; e.deaths = 0; e.headshots = 0; e.score = 0; e.streak = 0;
      e.reloading = false; e.reloadTimer = 0; e.fireCooldown = 0;
      if (e.isBot) {
        e.ammo = getWeapon(e.weapon).magSize;
        e.waypoint = null;
      } else {
        e.weapons = createInitialWeaponState();
      }
    }
    this.broadcastRoomInfo();
  }

  handleMessage(playerId, msg) {
    const e = this.entities.get(playerId);
    if (!e || e.isBot) return;

    switch (msg.type) {
      case MSG.INPUT: {
        if (!e.alive) return;
        // Allow normal sprint + 2s fast-move boost speed comfortably (~17.5 m/s) without false rejection
        const maxJumpDelta = 14;
        if (
          typeof msg.x === 'number' &&
          typeof msg.y === 'number' &&
          typeof msg.z === 'number' &&
          Number.isFinite(msg.x) &&
          Number.isFinite(msg.y) &&
          Number.isFinite(msg.z)
        ) {
          const dist = Math.hypot(msg.x - e.x, msg.z - e.z);
          if (dist < maxJumpDelta) {
            const lim = this.map.halfSize - PLAYER.RADIUS - 0.05;
            e.x = clamp(msg.x, -lim, lim);
            e.z = clamp(msg.z, -lim, lim);
            e.y = clamp(msg.y, 0, 12);
          }
        }
        if (typeof msg.yaw === 'number' && Number.isFinite(msg.yaw)) e.yaw = msg.yaw;
        if (typeof msg.pitch === 'number' && Number.isFinite(msg.pitch)) e.pitch = clamp(msg.pitch, -1.52, 1.52);
        e.crouching = Boolean(msg.crouching);
        e.crouchAmount = e.crouching ? 1 : 0;
        e.sprinting = Boolean(msg.sprinting);
        if (typeof msg.seq === 'number') e.lastInputSeq = msg.seq;
        break;
      }

      case MSG.SHOOT: {
        this.handlePlayerShoot(e, msg);
        break;
      }

      case MSG.RELOAD: {
        if (!e.alive || e.reloading) return;
        const wDef = getWeapon(e.weapon);
        const ws = e.weapons[e.weapon];
        if (ws.ammo < wDef.magSize && ws.reserve > 0) {
          e.reloading = true;
          e.reloadTimer = wDef.reloadTime;
        }
        break;
      }

      case MSG.SWITCH_WEAPON: {
        if (!e.alive) return;
        const nextW = WEAPON_ORDER.includes(msg.weapon) ? msg.weapon : null;
        if (nextW && nextW !== e.weapon) {
          e.weapon = nextW;
          e.reloading = false;
          e.reloadTimer = 0;
          e.fireCooldown = Math.max(e.fireCooldown, 0.16);
        }
        break;
      }

      case MSG.CHANGE_MAP: {
        if (msg.mapId) this.changeMap(msg.mapId);
        break;
      }

      case MSG.SET_BOT_COUNT: {
        this.setBotCount(msg.count);
        break;
      }

      case MSG.RESTART_MATCH: {
        this.restartMatch();
        break;
      }

      case MSG.PING: {
        const ws = this.clients.get(playerId);
        if (ws) this.send(ws, { type: MSG.PONG, t: msg.t });
        break;
      }

      default:
        break;
    }
  }

  handlePlayerShoot(shooter, msg) {
    if (!shooter.alive || shooter.reloading || shooter.fireCooldown > 0 || this.winner) return;

    const wDef = getWeapon(shooter.weapon);
    const ws = shooter.weapons[shooter.weapon];
    if (!ws || ws.ammo <= 0) return;

    ws.ammo -= 1;
    shooter.fireCooldown = wDef.fireInterval * 0.88;
    shooter.spawnProtect = 0;

    const ox = shooter.x;
    const oy = shooter.y + getEyeHeight(shooter.crouchAmount || 0);
    const oz = shooter.z;

    let dx = Number(msg.dx);
    let dy = Number(msg.dy);
    let dz = Number(msg.dz);
    const len = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(len) || len < 0.01) {
      dx = -Math.sin(shooter.yaw) * Math.cos(shooter.pitch);
      dy = Math.sin(shooter.pitch);
      dz = -Math.cos(shooter.yaw) * Math.cos(shooter.pitch);
    } else {
      dx /= len; dy /= len; dz /= len;
    }

    this.resolveShot(shooter, ox, oy, oz, dx, dy, dz, wDef);

    if (ws.ammo === 0 && ws.reserve > 0) {
      shooter.reloading = true;
      shooter.reloadTimer = wDef.reloadTime;
    }
  }

  resolveShot(shooter, ox, oy, oz, dx, dy, dz, wDef) {
    const pellets = wDef.pellets || 1;
    const pSpread = wDef.pelletSpread || 0;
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
      for (const target of this.entities.values()) {
        if (target.id === shooter.id || !target.alive) continue;
        // Friendly fire off in Team Deathmatch (allow FFA if no team set)
        if (shooter.team && target.team && shooter.team === target.team) continue;
        const limit = hitInfo ? hitInfo.t : maxDist;
        const h = raycastPlayer(ox, oy, oz, pdx, pdy, pdz, target, limit);
        if (h && (!hitInfo || h.t < hitInfo.t)) {
          hitEntity = target;
          hitInfo = h;
        }
      }

      const endDist = hitInfo ? hitInfo.t : maxDist;
      const endX = ox + pdx * endDist;
      const endY = oy + pdy * endDist;
      const endZ = oz + pdz * endDist;

      let hitNormal = null;
      let hitType = 'air';
      if (hitInfo) {
        hitNormal = { x: hitInfo.nx, y: hitInfo.ny, z: hitInfo.nz };
        hitType = 'flesh';
      } else if (mapHit) {
        hitNormal = { x: mapHit.nx, y: mapHit.ny, z: mapHit.nz };
        hitType = 'surface';
      }

      this.broadcast({
        type: MSG.SHOT_FX,
        shooterId: shooter.id,
        weapon: wDef.id,
        ox, oy, oz,
        ex: endX, ey: endY, ez: endZ,
        nx: hitNormal?.x ?? 0,
        ny: hitNormal?.y ?? 1,
        nz: hitNormal?.z ?? 0,
        hitType,
        surfaceMat: mapHit?.mat || '',
        targetId: hitEntity?.id ?? null,
      });

      if (hitEntity && hitInfo && hitEntity.spawnProtect <= 0) {
        const prev = damageByTarget.get(hitEntity.id) || { target: hitEntity, dmg: 0, headshot: false };
        prev.dmg += Math.round(wDef.damage * (hitInfo.headshot ? wDef.headshotMult : 1));
        prev.headshot = prev.headshot || hitInfo.headshot;
        damageByTarget.set(hitEntity.id, prev);
      }
    }

    for (const { target: hitEntity, dmg, headshot } of damageByTarget.values()) {
      if (!hitEntity.alive) continue;
      hitEntity.hp = Math.max(0, hitEntity.hp - dmg);
      hitEntity.regenDelayTimer = PLAYER.REGEN_DELAY;
      const killed = hitEntity.hp <= 0;

      if (!shooter.isBot) {
        const ws = this.clients.get(shooter.id);
        if (ws) {
          this.send(ws, {
            type: MSG.HIT_CONFIRM,
            targetId: hitEntity.id,
            damage: dmg,
            headshot,
            killed,
          });
        }
      }

      if (killed) {
        hitEntity.alive = false;
        hitEntity.respawnTimer = PLAYER.RESPAWN_TIME;
        hitEntity.deaths += 1;
        hitEntity.streak = 0;

        shooter.kills += 1;
        shooter.streak += 1;
        if (headshot) shooter.headshots += 1;
        shooter.score += headshot ? 125 : 100;

        if (shooter.team === 'blue' || shooter.team === 'red') {
          this.teamScores[shooter.team] += 1;
        }

        this.broadcast({
          type: MSG.KILL_EVENT,
          killerId: shooter.id,
          killerName: shooter.name,
          killerTeam: shooter.team,
          killerHp: Math.max(0, Math.round(shooter.hp)),
          victimId: hitEntity.id,
          victimName: hitEntity.name,
          victimTeam: hitEntity.team,
          weapon: wDef.id,
          headshot,
        });

        const teamWin = this.teamScores[shooter.team] >= MATCH.SCORE_LIMIT;
        if ((teamWin || shooter.kills >= MATCH.SCORE_LIMIT) && !this.winner) {
          this.winner = {
            id: shooter.id,
            name: shooter.team === 'blue' ? 'BLUE TEAM' : 'RED TEAM',
            team: shooter.team,
            kills: this.teamScores[shooter.team],
            score: shooter.score,
          };
          this.matchEndTimer = 6.0;
          this.broadcastRoomInfo();
        }
      }
    }
  }

  step(dt) {
    if (this.winner) {
      this.matchEndTimer -= dt;
      if (this.matchEndTimer <= 0) {
        this.restartMatch();
      }
      return;
    }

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
      this.matchEndTimer = 6.0;
      this.broadcastRoomInfo();
      return;
    }

    const all = [...this.entities.values()];
    for (const e of all) {
      e.fireCooldown = Math.max(0, (e.fireCooldown || 0) - dt);
      e.spawnProtect = Math.max(0, (e.spawnProtect || 0) - dt);

      if (!e.alive) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          this.respawnEntity(e);
        }
        continue;
      }

      if (!e.isBot) {
        if (e.hp < PLAYER.MAX_HP) {
          e.regenDelayTimer = Math.max(0, (e.regenDelayTimer || 0) - dt);
          if (e.regenDelayTimer <= 0) {
            e.hp = Math.min(PLAYER.MAX_HP, e.hp + PLAYER.REGEN_RATE * dt);
          }
        }
        if (e.reloading) {
          e.reloadTimer -= dt;
          if (e.reloadTimer <= 0) {
            e.reloading = false;
            const wDef = getWeapon(e.weapon);
            const ws = e.weapons[e.weapon];
            const needed = wDef.magSize - ws.ammo;
            const take = Math.min(needed, ws.reserve);
            ws.ammo += take;
            ws.reserve -= take;
          }
        }
      } else {
        const enemies = all.filter((other) => other.team !== e.team);
        const fire = updateBotAI(e, enemies, this.map, dt);
        if (fire) {
          e.spawnProtect = 0;
          this.resolveShot(e, fire.ox, fire.oy, fire.oz, fire.dx, fire.dy, fire.dz, getWeapon(fire.weapon));
        }
      }
    }

    this.tickCounter++;
  }

  respawnEntity(e) {
    const sp = this.pickSpawn(e.id, e.team);
    e.x = sp.x; e.y = sp.y; e.z = sp.z;
    e.vx = 0; e.vy = 0; e.vz = 0;
    e.yaw = sp.yaw; e.pitch = 0;
    e.hp = PLAYER.MAX_HP;
    e.regenDelayTimer = 0;
    e.alive = true;
    e.crouching = false;
    e.crouchAmount = 0;
    e.spawnProtect = MATCH.SPAWN_PROTECTION;
    e.reloading = false;
    e.reloadTimer = 0;
    e.fireCooldown = 0;
    if (e.isBot) {
      e.ammo = getWeapon(e.weapon).magSize;
      e.waypoint = null;
    } else {
      e.weapons = createInitialWeaponState();
    }
  }

  serializePlayerSelf(e) {
    return {
      id: e.id,
      team: e.team,
      hp: Math.round(e.hp),
      regenerating: Boolean(e.alive && e.hp < PLAYER.MAX_HP && (e.regenDelayTimer || 0) <= 0),
      alive: e.alive,
      respawnTimer: Number(Math.max(0, e.respawnTimer).toFixed(2)),
      weapon: e.weapon,
      weapons: e.weapons,
      reloading: e.reloading,
      kills: e.kills,
      deaths: e.deaths,
      headshots: e.headshots,
      score: e.score,
      streak: e.streak,
      x: Number(e.x.toFixed(2)),
      y: Number(e.y.toFixed(2)),
      z: Number(e.z.toFixed(2)),
      yaw: Number(e.yaw.toFixed(3)),
    };
  }

  broadcastSnapshot() {
    if (this.clients.size === 0) return;

    const entities = [];
    for (const e of this.entities.values()) {
      entities.push({
        id: e.id,
        name: e.name,
        isBot: e.isBot,
        team: e.team,
        x: Number(e.x.toFixed(2)),
        y: Number(e.y.toFixed(2)),
        z: Number(e.z.toFixed(2)),
        yaw: Number(e.yaw.toFixed(3)),
        pitch: Number(e.pitch.toFixed(3)),
        crouching: e.crouching,
        sprinting: e.sprinting,
        onGround: e.onGround !== false,
        reloading: Boolean(e.reloading),
        hp: Math.round(e.hp),
        alive: e.alive,
        weapon: e.weapon,
        kills: e.kills,
        deaths: e.deaths,
        headshots: e.headshots,
        score: e.score,
      });
    }

    const now = Date.now();
    for (const [id, ws] of this.clients.entries()) {
      const self = this.entities.get(id);
      if (!self) continue;
      this.send(ws, {
        type: MSG.SNAPSHOT,
        t: now,
        mapId: this.mapId,
        teamScores: this.teamScores,
        timeLeft: Math.ceil(this.timeLeft),
        winner: this.winner,
        self: this.serializePlayerSelf(self),
        entities,
      });
    }
  }

  broadcastRoomInfo() {
    this.broadcast({
      type: MSG.ROOM_INFO,
      roomCode: this.code,
      mapId: this.mapId,
      botCount: this.targetBotCount,
      humanCount: this.clients.size,
      scoreLimit: MATCH.SCORE_LIMIT,
      teamScores: this.teamScores,
      timeLeft: Math.ceil(this.timeLeft),
      winner: this.winner,
    });
  }

  broadcast(payload) {
    const data = JSON.stringify(payload);
    for (const ws of this.clients.values()) {
      if (ws.readyState === 1) ws.send(data);
    }
  }

  send(ws, payload) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }
}
