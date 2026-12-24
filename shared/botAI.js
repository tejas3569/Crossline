import { PLAYER } from './constants.js';
import { stepMovement, hasLineOfSight, normalizeAngle, getEyeHeight } from './physics.js';
import { getWeapon } from './weapons.js';

const BOT_NAMES = [
  'WARDEN', 'KESTREL', 'ECHO', 'ROOK', 'VEX', 'BLADE', 'TALON', 'JACKAL',
  'STRYKER', 'ONYX', 'HAWK', 'SABLE',
];

export function createBotName(index) {
  return `${BOT_NAMES[index % BOT_NAMES.length]}`;
}

/**
 * Shared bot AI step used by both the authoritative Node.js server and offline solo fallback.
 * Returns { wantsShoot, aimDir } when the bot fires this tick.
 */
export function updateBotAI(bot, allEntities, map, dt, rand = Math.random) {
  if (!bot.alive) return null;

  const eyeY = bot.y + getEyeHeight(bot.crouchAmount || 0);
  const w = getWeapon(bot.weapon);

  // Cooldowns
  bot.fireCooldown = Math.max(0, (bot.fireCooldown || 0) - dt);
  bot.strafeTimer = (bot.strafeTimer || 0) - dt;
  bot.waypointTimer = (bot.waypointTimer || 0) - dt;
  bot.reactionTimer = Math.max(0, (bot.reactionTimer || 0) - dt);

  if (bot.reloading) {
    bot.reloadTimer -= dt;
    if (bot.reloadTimer <= 0) {
      bot.reloading = false;
      bot.ammo = w.magSize;
    }
  }

  // Acquire nearest visible living target
  let target = null;
  let targetDist = Infinity;
  let targetEyeY = 0;

  for (const other of allEntities) {
    if (other.id === bot.id || !other.alive) continue;
    const dx = other.x - bot.x;
    const dz = other.z - bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 56 || dist >= targetDist) continue;
    const oEye = other.y + getEyeHeight(other.crouchAmount || 0);
    if (hasLineOfSight(bot.x, eyeY, bot.z, other.x, oEye, other.z, map)) {
      target = other;
      targetDist = dist;
      targetEyeY = oEye;
    }
  }

  const input = {
    forward: 0,
    right: 0,
    jump: false,
    sprint: false,
    crouch: false,
    ads: false,
    moveSpeedMult: 0.78, // Slightly slower than peak sprinting player so fights feel fun
  };

  let fireAction = null;

  if (target) {
    const dx = target.x - bot.x;
    const dy = (targetEyeY - 0.22) - eyeY;
    const dz = target.z - bot.z;
    const horiz = Math.hypot(dx, dz) || 1;
    const desiredYaw = Math.atan2(-dx, -dz);
    const desiredPitch = Math.atan2(dy, horiz);

    // Track target smoothly
    const yawDiff = normalizeAngle(desiredYaw - bot.yaw);
    const turnRate = 5.4 * dt;
    bot.yaw += Math.max(-turnRate, Math.min(turnRate, yawDiff));
    bot.pitch = bot.pitch + (desiredPitch - bot.pitch) * Math.min(1, dt * 6);

    if (bot.targetId !== target.id) {
      bot.targetId = target.id;
      bot.reactionTimer = 0.48 + rand() * 0.42;
    }

    // Tactical strafe & distance control
    if (bot.strafeTimer <= 0) {
      bot.strafeDir = rand() < 0.5 ? -1 : 1;
      bot.strafeTimer = 0.9 + rand() * 1.1;
    }
    input.right = bot.strafeDir || 1;
    if (targetDist > 16) input.forward = 0.65;
    else if (targetDist < 7.5) input.forward = -0.55;

    // Reload if empty
    if (bot.ammo <= 0 && !bot.reloading) {
      bot.reloading = true;
      bot.reloadTimer = w.reloadTime;
    }

    // Shoot when aimed close enough
    if (
      !bot.reloading &&
      bot.ammo > 0 &&
      bot.fireCooldown <= 0 &&
      bot.reactionTimer <= 0 &&
      Math.abs(yawDiff) < 0.25
    ) {
      const spread = (bot.weapon === 'sniper' ? 0.085 : 0.125) + (targetDist * 0.0014);
      const sx = -Math.sin(bot.yaw) * Math.cos(bot.pitch) + (rand() - 0.5) * spread;
      const sy = Math.sin(bot.pitch) + (rand() - 0.5) * spread * 0.8;
      const sz = -Math.cos(bot.yaw) * Math.cos(bot.pitch) + (rand() - 0.5) * spread;
      const len = Math.hypot(sx, sy, sz) || 1;

      bot.ammo -= 1;
      bot.fireCooldown = bot.weapon === 'sniper' ? 1.85 + rand() * 0.65 : 0.36 + rand() * 0.24;
      fireAction = {
        ox: bot.x,
        oy: eyeY,
        oz: bot.z,
        dx: sx / len,
        dy: sy / len,
        dz: sz / len,
        weapon: bot.weapon,
      };
    }
  } else {
    bot.targetId = null;
    // Roam arena waypoints
    const wps = map.botWaypoints;
    if (wps && wps.length > 0) {
      if (!bot.waypoint || bot.waypointTimer <= 0) {
        bot.waypoint = wps[Math.floor(rand() * wps.length)];
        bot.waypointTimer = 5 + rand() * 4;
      }
      const dx = bot.waypoint.x - bot.x;
      const dz = bot.waypoint.z - bot.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2) {
        bot.waypoint = wps[Math.floor(rand() * wps.length)];
        bot.waypointTimer = 4 + rand() * 4;
      } else {
        const desiredYaw = Math.atan2(-dx, -dz);
        const yawDiff = normalizeAngle(desiredYaw - bot.yaw);
        const turnRate = 4.2 * dt;
        bot.yaw += Math.max(-turnRate, Math.min(turnRate, yawDiff));
        bot.pitch *= Math.max(0, 1 - dt * 5);
        input.forward = 0.85;
        input.sprint = dist > 14;
      }
    }
    if (bot.ammo < w.magSize && !bot.reloading && bot.ammo <= Math.floor(w.magSize * 0.35)) {
      bot.reloading = true;
      bot.reloadTimer = w.reloadTime;
    }
  }

  const prevX = bot.x;
  const prevZ = bot.z;
  stepMovement(bot, input, dt, map);

  // If stuck against a wall/corner, pick a new waypoint or jump
  const moved = Math.hypot(bot.x - prevX, bot.z - prevZ);
  if (input.forward > 0.3 && moved < dt * 0.9) {
    bot.stuckTimer = (bot.stuckTimer || 0) + dt;
    if (bot.stuckTimer > 0.45) {
      if (bot.onGround) bot.vy = 7.4;
      if (map.botWaypoints?.length) {
        bot.waypoint = map.botWaypoints[Math.floor(rand() * map.botWaypoints.length)];
      }
      bot.strafeDir = -(bot.strafeDir || 1);
      bot.stuckTimer = 0;
    }
  } else {
    bot.stuckTimer = 0;
  }

  return fireAction;
}
