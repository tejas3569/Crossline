import assert from 'node:assert/strict';
import { getMap } from '../shared/mapData.js';
import { stepMovement, raycastMap, raycastPlayer, hasLineOfSight } from '../shared/physics.js';
import { PLAYER } from '../shared/constants.js';

const map = getMap('outpost');

// 1. Movement forward test
{
  const s = { x: 0, y: 0, z: 28, vx: 0, vy: 0, vz: 0, yaw: 0, onGround: true, crouching: false, crouchAmount: 0 };
  for (let i = 0; i < 30; i++) {
    stepMovement(s, { forward: 1, right: 0, sprint: true }, 1 / 60, map);
  }
  assert.ok(s.z < 26, `Expected forward movement (z decreased from 28, got ${s.z})`);
  assert.equal(s.sprinting, true);
}

// 2. Jump & gravity test
{
  const s = { x: 0, y: 0, z: 28, vx: 0, vy: 0, vz: 0, yaw: 0, onGround: true, crouching: false, crouchAmount: 0 };
  stepMovement(s, { jump: true }, 1 / 60, map);
  assert.ok(s.y > 0, 'Expected player to rise on jump');
  assert.equal(s.onGround, false);
  for (let i = 0; i < 80; i++) {
    stepMovement(s, {}, 1 / 60, map);
  }
  assert.equal(s.y, 0, 'Expected player to land back on y=0');
  assert.equal(s.onGround, true);
}

// 3. Crouch test
{
  const s = { x: 0, y: 0, z: 28, vx: 0, vy: 0, vz: 0, yaw: 0, onGround: true, crouching: false, crouchAmount: 0 };
  for (let i = 0; i < 30; i++) {
    stepMovement(s, { crouch: true }, 1 / 60, map);
  }
  assert.equal(s.crouching, true);
  assert.ok(s.crouchAmount > 0.9, 'Expected crouchAmount to smoothly reach ~1');
}

// 4. Perimeter wall collision test
{
  const s = { x: 0, y: 0, z: -30.5, vx: 0, vy: 0, vz: 0, yaw: 0, onGround: true, crouching: false, crouchAmount: 0 };
  for (let i = 0; i < 60; i++) {
    stepMovement(s, { forward: 1, sprint: true }, 1 / 60, map);
  }
  assert.ok(s.z >= -32 + PLAYER.RADIUS - 0.05, `Player clipped through north wall: z=${s.z}`);
}

// 5. Ramp climbing test onto Relay Deck (x: -9.5, w: 5.0 -> from x=-12 to x=-7, climbs to y=2.4)
{
  const s = { x: -12.5, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: -Math.PI / 2, onGround: true, crouching: false, crouchAmount: 0 };
  for (let i = 0; i < 90; i++) {
    stepMovement(s, { forward: 1 }, 1 / 60, map);
  }
  assert.ok(s.y > 2.0, `Expected player to climb ramp onto deck, y=${s.y}, x=${s.x}`);
}

// 6. Raycast map occlusion test (central deck blocks horizontal shot at y=1.5)
{
  const hit = raycastMap(-20, 1.5, 0, 1, 0, 0, map, 100);
  assert.ok(hit !== null, 'Expected raycast to hit central deck or cover');
  assert.ok(hit.t < 20, `Expected hit before x=0, got t=${hit.t}`);
  assert.equal(hasLineOfSight(-20, 1.5, 0, 20, 1.5, 0, map), false, 'Central deck must block LOS');
}

// 7. Headshot vs bodyshot raycast test
{
  const target = { x: 0, y: 0, z: -10, crouching: false, crouchAmount: 0 };
  const headHit = raycastPlayer(0, 1.56, 0, 0, 0, -1, target, 100);
  assert.ok(headHit && headHit.headshot === true, 'Expected headshot at eye/head level');

  const bodyHit = raycastPlayer(0, 1.0, 0, 0, 0, -1, target, 100);
  assert.ok(bodyHit && bodyHit.headshot === false, 'Expected body shot at torso level');

  const miss = raycastPlayer(2.5, 1.2, 0, 0, 0, -1, target, 100);
  assert.equal(miss, null, 'Expected miss when aiming wide');
}

// 8. Neon Alley map spawn & flank route verification
{
  const alley = getMap('alley');
  assert.ok(alley.isNight === true && alley.spawns.length >= 8 && alley.ramps.length === 4, 'Expected Neon Alley map with night flag, spawns, and balcony ramps');
  const s = { x: -24, y: 0, z: -15, vx: 0, vy: 0, vz: 0, yaw: Math.PI, onGround: true, crouching: false, crouchAmount: 0 };
  for (let i = 0; i < 60; i++) {
    stepMovement(s, { forward: 1 }, 1 / 60, alley);
  }
  assert.ok(s.z > -10, `Expected clear movement down Neon Alley west flank lane, got z=${s.z}`);
}

console.log('ALL SIM TESTS PASSED');
