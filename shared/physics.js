import { MOVE, PLAYER } from './constants.js';
import { getBoxBounds, getRampHeightAt } from './mapData.js';

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function getEyeHeight(crouchAmount) {
  return PLAYER.STAND_EYE + (PLAYER.CROUCH_EYE - PLAYER.STAND_EYE) * clamp(crouchAmount, 0, 1);
}

export function getPlayerHeight(crouching) {
  return crouching ? PLAYER.CROUCH_HEIGHT : PLAYER.STAND_HEIGHT;
}

/**
 * Returns true if the player can stand up without hitting a ceiling box.
 */
export function canStandUp(x, y, z, map) {
  const r = PLAYER.RADIUS - 0.03;
  const standTop = y + PLAYER.STAND_HEIGHT;
  for (let i = 0; i < map.boxes.length; i++) {
    const b = getBoxBounds(map.boxes[i]);
    if (
      x + r > b.minX &&
      x - r < b.maxX &&
      z + r > b.minZ &&
      z - r < b.maxZ &&
      b.minY > y + PLAYER.CROUCH_HEIGHT - 0.1 &&
      b.minY < standTop
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Find highest supporting floor height directly under player footprint.
 */
export function getSupportHeight(x, y, z, map, radius = PLAYER.RADIUS) {
  let maxFloor = 0;
  const maxStep = y + PLAYER.STEP_HEIGHT;

  // Ramps
  for (let i = 0; i < map.ramps.length; i++) {
    const ry = getRampHeightAt(map.ramps[i], x, z, radius);
    if (ry !== null && ry <= maxStep + 0.18 && ry > maxFloor) {
      maxFloor = ry;
    }
  }

  // Box tops
  for (let i = 0; i < map.boxes.length; i++) {
    const b = getBoxBounds(map.boxes[i]);
    if (
      x + radius > b.minX &&
      x - radius < b.maxX &&
      z + radius > b.minZ &&
      z - radius < b.maxZ &&
      b.maxY <= maxStep &&
      b.maxY > maxFloor
    ) {
      maxFloor = b.maxY;
    }
  }
  return maxFloor;
}

/**
 * Resolves horizontal collision on a single axis against map AABBs.
 */
function resolveAxisX(state, map, height) {
  const r = PLAYER.RADIUS;
  const foot = state.y + PLAYER.STEP_HEIGHT;
  const head = state.y + height;

  for (let i = 0; i < map.boxes.length; i++) {
    const b = getBoxBounds(map.boxes[i]);
    if (head <= b.minY + 0.02 || foot >= b.maxY) continue;
    if (state.z + r <= b.minZ || state.z - r >= b.maxZ) continue;
    if (state.x + r > b.minX && state.x - r < b.maxX) {
      const pushLeft = b.minX - (state.x + r);
      const pushRight = b.maxX - (state.x - r);
      if (Math.abs(pushLeft) < Math.abs(pushRight)) {
        state.x += pushLeft;
      } else {
        state.x += pushRight;
      }
      state.vx = 0;
    }
  }
}

function resolveAxisZ(state, map, height) {
  const r = PLAYER.RADIUS;
  const foot = state.y + PLAYER.STEP_HEIGHT;
  const head = state.y + height;

  for (let i = 0; i < map.boxes.length; i++) {
    const b = getBoxBounds(map.boxes[i]);
    if (head <= b.minY + 0.02 || foot >= b.maxY) continue;
    if (state.x + r <= b.minX || state.x - r >= b.maxX) continue;
    if (state.z + r > b.minZ && state.z - r < b.maxZ) {
      const pushBack = b.minZ - (state.z + r);
      const pushFront = b.maxZ - (state.z - r);
      if (Math.abs(pushBack) < Math.abs(pushFront)) {
        state.z += pushBack;
      } else {
        state.z += pushFront;
      }
      state.vz = 0;
    }
  }
}

/**
 * Shared deterministic movement step.
 * Mutates `state`: { x, y, z, vx, vy, vz, yaw, onGround, crouching, crouchAmount, sprinting }
 * `input`: { forward, right, jump, sprint, crouch, ads, moveSpeedMult }
 */
export function stepMovement(state, input, dt, map) {
  dt = clamp(dt, 0, MOVE.MAX_DT);

  const wantsCrouch = Boolean(input.crouch);
  if (wantsCrouch) {
    state.crouching = true;
  } else if (state.crouching && canStandUp(state.x, state.y, state.z, map)) {
    state.crouching = false;
  }

  const targetCrouch = state.crouching ? 1 : 0;
  const crouchLerp = Math.min(1, dt * 13);
  state.crouchAmount = (state.crouchAmount ?? 0) + (targetCrouch - (state.crouchAmount ?? 0)) * crouchLerp;

  const height = getPlayerHeight(state.crouching);

  const fwd = (input.forward || 0);
  const right = (input.right || 0);
  const hasInput = Math.abs(fwd) > 0.01 || Math.abs(right) > 0.01;

  const forwardX = -Math.sin(state.yaw);
  const forwardZ = -Math.cos(state.yaw);
  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);

  let wishX = forwardX * fwd + rightX * right;
  let wishZ = forwardZ * fwd + rightZ * right;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1e-4) {
    wishX /= Math.max(1, wishLen);
    wishZ /= Math.max(1, wishLen);
  }

  const canSprint = Boolean(input.sprint) && !state.crouching && !input.ads && fwd > 0.1;
  state.sprinting = canSprint && hasInput;

  let maxSpeed = MOVE.WALK_SPEED;
  if (state.crouching) maxSpeed = MOVE.CROUCH_SPEED;
  else if (state.sprinting) maxSpeed = MOVE.SPRINT_SPEED;
  if (input.ads && !state.sprinting) maxSpeed *= MOVE.ADS_SPEED_MULT;
  if (input.moveSpeedMult) maxSpeed *= input.moveSpeedMult;

  const targetVx = wishX * maxSpeed;
  const targetVz = wishZ * maxSpeed;

  if (state.onGround) {
    if (hasInput) {
      const accel = MOVE.GROUND_ACCEL * dt;
      const dx = targetVx - state.vx;
      const dz = targetVz - state.vz;
      const dist = Math.hypot(dx, dz);
      if (dist <= accel) {
        state.vx = targetVx;
        state.vz = targetVz;
      } else {
        state.vx += (dx / dist) * accel;
        state.vz += (dz / dist) * accel;
      }
    } else {
      const drop = Math.max(0, 1 - MOVE.GROUND_FRICTION * dt);
      state.vx *= drop;
      state.vz *= drop;
      if (Math.hypot(state.vx, state.vz) < 0.04) {
        state.vx = 0;
        state.vz = 0;
      }
    }
  } else {
    const accel = MOVE.AIR_ACCEL * dt;
    if (hasInput) {
      const dx = targetVx - state.vx;
      const dz = targetVz - state.vz;
      const dist = Math.hypot(dx, dz);
      if (dist <= accel) {
        state.vx = targetVx;
        state.vz = targetVz;
      } else {
        state.vx += (dx / dist) * accel;
        state.vz += (dz / dist) * accel;
      }
    }
    const drag = Math.max(0, 1 - MOVE.AIR_DRAG * dt);
    state.vx *= drag;
    state.vz *= drag;
  }

  // Jump
  if (input.jump && state.onGround) {
    state.vy = MOVE.JUMP_SPEED;
    state.onGround = false;
  }

  // Gravity
  state.vy -= MOVE.GRAVITY * dt;

  // Move X + resolve
  state.x += state.vx * dt;
  resolveAxisX(state, map, height);

  // Move Z + resolve
  state.z += state.vz * dt;
  resolveAxisZ(state, map, height);

  // World hard clamp (extra safety)
  const lim = map.halfSize - PLAYER.RADIUS - 0.1;
  state.x = clamp(state.x, -lim, lim);
  state.z = clamp(state.z, -lim, lim);

  // Vertical motion + support
  const prevY = state.y;
  state.y += state.vy * dt;

  // Ceiling check
  if (state.vy > 0) {
    const r = PLAYER.RADIUS - 0.04;
    for (let i = 0; i < map.boxes.length; i++) {
      const b = getBoxBounds(map.boxes[i]);
      if (
        state.x + r > b.minX &&
        state.x - r < b.maxX &&
        state.z + r > b.minZ &&
        state.z - r < b.maxZ &&
        prevY + height <= b.minY + 0.05 &&
        state.y + height > b.minY
      ) {
        state.y = b.minY - height;
        state.vy = 0;
      }
    }
  }

  const support = getSupportHeight(state.x, prevY, state.z, map);
  if (state.y <= support) {
    state.y = support;
    state.vy = 0;
    state.onGround = true;
  } else if (state.onGround && state.vy <= 0 && prevY - support <= 0.48) {
    // Stick smoothly when descending ramps
    state.y = support;
    state.vy = 0;
    state.onGround = true;
  } else {
    state.onGround = false;
  }

  if (state.y < 0) {
    state.y = 0;
    state.vy = 0;
    state.onGround = true;
  }
}

/**
 * Ray-AABB intersection (returns distance t >= 0 or null).
 */
export function rayAABB(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ, maxDist = 300) {
  let tmin = 0;
  let tmax = maxDist;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ox) * inv;
    let t2 = (maxX - ox) * inv;
    let n = -1;
    if (t1 > t2) {
      const tmp = t1; t1 = t2; t2 = tmp;
      n = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = n; ny = 0; nz = 0;
    }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (oy < minY || oy > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - oy) * inv;
    let t2 = (maxY - oy) * inv;
    let n = -1;
    if (t1 > t2) {
      const tmp = t1; t1 = t2; t2 = tmp;
      n = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = 0; ny = n; nz = 0;
    }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - oz) * inv;
    let t2 = (maxZ - oz) * inv;
    let n = -1;
    if (t1 > t2) {
      const tmp = t1; t1 = t2; t2 = tmp;
      n = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      nx = 0; ny = 0; nz = n;
    }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }

  if (tmin < 0 || tmin > maxDist) return null;
  return { t: tmin, nx, ny, nz };
}

/**
 * Ray-Sphere intersection for headshot precision check.
 */
export function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, radius, maxDist = 300) {
  const lx = cx - ox;
  const ly = cy - oy;
  const lz = cz - oz;
  const tca = lx * dx + ly * dy + lz * dz;
  if (tca < 0) return null;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  const r2 = radius * radius;
  if (d2 > r2) return null;
  const thc = Math.sqrt(r2 - d2);
  let t = tca - thc;
  if (t < 0) t = tca + thc;
  if (t < 0 || t > maxDist) return null;
  const hx = ox + dx * t;
  const hy = oy + dy * t;
  const hz = oz + dz * t;
  const invR = 1 / radius;
  return { t, nx: (hx - cx) * invR, ny: (hy - cy) * invR, nz: (hz - cz) * invR };
}

/**
 * Raycast against map floor, boxes, and ramps (simple collision shapes).
 */
export function raycastMap(ox, oy, oz, dx, dy, dz, map, maxDist = 250) {
  let closest = null;

  // Floor plane y = 0
  if (dy < -1e-6 && oy >= 0) {
    const t = -oy / dy;
    if (t >= 0 && t <= maxDist) {
      const hx = ox + dx * t;
      const hz = oz + dz * t;
      if (Math.abs(hx) <= map.halfSize + 1 && Math.abs(hz) <= map.halfSize + 1) {
        closest = { t, nx: 0, ny: 1, nz: 0, hitType: 'floor' };
      }
    }
  }

  const limitDist = () => (closest ? closest.t : maxDist);

  // Boxes
  for (let i = 0; i < map.boxes.length; i++) {
    const box = map.boxes[i];
    const b = getBoxBounds(box);
    const hit = rayAABB(ox, oy, oz, dx, dy, dz, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ, limitDist());
    if (hit && (!closest || hit.t < closest.t)) {
      closest = { ...hit, hitType: 'box', mat: box.mat };
    }
  }

  // Approximate ramps as bounding sloped slab via sampling / AABB beneath max height
  for (let i = 0; i < map.ramps.length; i++) {
    const r = map.ramps[i];
    const b = rayAABB(
      ox, oy, oz, dx, dy, dz,
      r.x - r.w * 0.5, 0, r.z - r.d * 0.5,
      r.x + r.w * 0.5, r.yHigh, r.z + r.d * 0.5,
      limitDist()
    );
    if (b) {
      // Sample along segment inside ramp AABB to find exact slope intersection
      const steps = 10;
      const segStart = Math.max(0, b.t);
      const segEnd = Math.min(limitDist(), segStart + Math.max(r.w, r.d) + 2);
      for (let s = 0; s <= steps; s++) {
        const t = segStart + ((segEnd - segStart) * s) / steps;
        const px = ox + dx * t;
        const py = oy + dy * t;
        const pz = oz + dz * t;
        const rh = getRampHeightAt(r, px, pz, 0);
        if (rh !== null && py <= rh) {
          if (!closest || t < closest.t) {
            closest = { t, nx: 0, ny: 1, nz: 0, hitType: 'ramp', mat: r.mat };
          }
          break;
        }
      }
    }
  }

  return closest;
}

/**
 * Raycast against a single target entity (head sphere first, then torso AABB).
 * `target`: { x, y, z, crouching, crouchAmount }
 */
export function raycastPlayer(ox, oy, oz, dx, dy, dz, target, maxDist = 250) {
  const cAmt = target.crouchAmount ?? (target.crouching ? 1 : 0);
  const headY = target.y + (PLAYER.HEAD_OFFSET_STAND + (PLAYER.HEAD_OFFSET_CROUCH - PLAYER.HEAD_OFFSET_STAND) * cAmt);
  const headHit = raySphere(ox, oy, oz, dx, dy, dz, target.x, headY, target.z, PLAYER.HEAD_RADIUS, maxDist);

  const height = PLAYER.STAND_HEIGHT + (PLAYER.CROUCH_HEIGHT - PLAYER.STAND_HEIGHT) * cAmt;
  const hw = PLAYER.RADIUS * 0.92;
  const torsoTop = Math.min(target.y + height - 0.32, headY - PLAYER.HEAD_RADIUS * 0.45);
  const bodyHit = rayAABB(
    ox, oy, oz, dx, dy, dz,
    target.x - hw, target.y, target.z - hw,
    target.x + hw, torsoTop, target.z + hw,
    maxDist
  );

  if (headHit && (!bodyHit || headHit.t <= bodyHit.t + 0.22)) {
    return { ...headHit, headshot: true };
  }
  if (bodyHit) {
    return { ...bodyHit, headshot: false };
  }
  return null;
}

/**
 * Check clear line of sight between two world points.
 */
export function hasLineOfSight(ax, ay, az, bx, by, bz, map) {
  const vx = bx - ax;
  const vy = by - ay;
  const vz = bz - az;
  const dist = Math.hypot(vx, vy, vz);
  if (dist < 1e-3) return true;
  const inv = 1 / dist;
  const hit = raycastMap(ax, ay, az, vx * inv, vy * inv, vz * inv, map, dist - 0.12);
  return hit === null;
}

/**
 * Normalize angle to [-PI, PI].
 */
export function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
