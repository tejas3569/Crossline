// Shared arena geometry used by BOTH Three.js client rendering and Node.js server physics/raycasts.
// Box format: { x, y, z, w, h, d, mat } where (x, z) is horizontal center, y is BOTTOM height.
// Ramp format: { x, z, w, d, yLow, yHigh, dir, mat } where dir is the direction climbing UP ('+x' | '-x' | '+z' | '-z').

function box(x, y, z, w, h, d, mat = 'concrete', extra = {}) {
  return { x, y, z, w, h, d, mat, ...extra };
}

function ramp(x, z, w, d, yLow, yHigh, dir, mat = 'metal') {
  return { x, z, w, d, yLow, yHigh, dir, mat };
}

export const MAPS = {
  outpost: {
    id: 'outpost',
    name: 'OUTPOST',
    subtitle: 'Sunlit desert relay yard with twin catwalks',
    size: 64,
    halfSize: 32,
    ambientFogColor: 0xd9cbb8,
    fogNear: 28,
    fogFar: 98,
    sunDirection: { x: 42, y: 58, z: 32 },
    sunColor: 0xfff2dc,
    sunIntensity: 2.6,
    hemiSky: 0x9cc7f0,
    hemiGround: 0x9c8266,
    hemiIntensity: 0.95,
    floorMat: 'sand',
    boxes: [
      // Outer perimeter walls (64x64)
      box(0, 0, -32.5, 66, 6.2, 1.0, 'wall'),
      box(0, 0, 32.5, 66, 6.2, 1.0, 'wall'),
      box(-32.5, 0, 0, 1.0, 6.2, 66, 'wall'),
      box(32.5, 0, 0, 1.0, 6.2, 66, 'wall'),

      // Perimeter corner bastions (visual weight + cover)
      box(-28, 0, -28, 8, 5.2, 8, 'concreteDark'),
      box(28, 0, -28, 8, 5.2, 8, 'concreteDark'),
      box(-28, 0, 28, 8, 5.2, 8, 'concreteDark'),
      box(28, 0, 28, 8, 5.2, 8, 'concreteDark'),

      // Central elevated platform ("Relay Deck")
      box(0, 0, 0, 14, 2.4, 10, 'concrete'),
      // Low parapet walls on central deck
      box(-5.2, 2.4, -4.6, 3.6, 1.15, 0.7, 'concreteDark'),
      box(5.2, 2.4, -4.6, 3.6, 1.15, 0.7, 'concreteDark'),
      box(-5.2, 2.4, 4.6, 3.6, 1.15, 0.7, 'concreteDark'),
      box(5.2, 2.4, 4.6, 3.6, 1.15, 0.7, 'concreteDark'),
      // Central cover block on deck
      box(0, 2.4, 0, 2.6, 1.5, 2.6, 'crate'),

      // North & South sniper balconies
      box(0, 0, -21, 22, 3.0, 5.5, 'concrete'),
      box(0, 3.0, -18.55, 14, 1.15, 0.6, 'concreteDark'),
      box(-9.5, 3.0, -18.55, 2.8, 1.15, 0.6, 'concreteDark'),
      box(9.5, 3.0, -18.55, 2.8, 1.15, 0.6, 'concreteDark'),
      // Small pillar cover behind north balcony
      box(-6.5, 3.0, -22.2, 1.6, 2.8, 1.6, 'metal'),
      box(6.5, 3.0, -22.2, 1.6, 2.8, 1.6, 'metal'),

      box(0, 0, 21, 22, 3.0, 5.5, 'concrete'),
      box(0, 3.0, 18.55, 14, 1.15, 0.6, 'concreteDark'),
      box(-9.5, 3.0, 18.55, 2.8, 1.15, 0.6, 'concreteDark'),
      box(9.5, 3.0, 18.55, 2.8, 1.15, 0.6, 'concreteDark'),
      box(-6.5, 3.0, 22.2, 1.6, 2.8, 1.6, 'metal'),
      box(6.5, 3.0, 22.2, 1.6, 2.8, 1.6, 'metal'),

      // West flank shipping containers
      box(-19, 0, -8, 3.6, 3.0, 8.2, 'containerOrange'),
      box(-19, 0, 8.5, 3.6, 3.0, 8.2, 'containerBlue'),
      box(-23.5, 0, 0, 3.2, 1.6, 3.2, 'crate'),
      box(-23.5, 1.6, 0, 2.2, 1.4, 2.2, 'crate'),

      // East flank shipping containers
      box(19, 0, 8, 3.6, 3.0, 8.2, 'containerOrange'),
      box(19, 0, -8.5, 3.6, 3.0, 8.2, 'containerBlue'),
      box(23.5, 0, 0, 3.2, 1.6, 3.2, 'crate'),
      box(23.5, 1.6, 0, 2.2, 1.4, 2.2, 'crate'),

      // Mid-lane tactical jersey barriers / low cover
      box(-10.5, 0, -11.5, 4.4, 1.25, 1.0, 'concreteDark'),
      box(10.5, 0, -11.5, 4.4, 1.25, 1.0, 'concreteDark'),
      box(-10.5, 0, 11.5, 4.4, 1.25, 1.0, 'concreteDark'),
      box(10.5, 0, 11.5, 4.4, 1.25, 1.0, 'concreteDark'),

      // Crate clusters flanking mid-ramps (keeping ramp approaches & arch pillars clear)
      box(-9.2, 0, -7.2, 2.2, 1.5, 2.2, 'crate'),
      box(9.2, 0, 7.2, 2.2, 1.5, 2.2, 'crate'),
      box(-6.0, 0, -12.5, 1.8, 1.4, 1.8, 'crate'),
      box(6.0, 0, 12.5, 1.8, 1.4, 1.8, 'crate'),

      // Spawn cover walls (North & South alleys)
      box(-16, 0, -25.5, 5.2, 2.4, 1.0, 'wall'),
      box(16, 0, -25.5, 5.2, 2.4, 1.0, 'wall'),
      box(-16, 0, 25.5, 5.2, 2.4, 1.0, 'wall'),
      box(16, 0, 25.5, 5.2, 2.4, 1.0, 'wall'),

      // Overhead steel frame arches (sightline framing, high enough to not block play)
      box(-14, 0, -5, 0.8, 6.4, 0.8, 'metalDark'),
      box(-14, 0, 5, 0.8, 6.4, 0.8, 'metalDark'),
      box(-14, 5.8, 0, 0.9, 0.65, 11.0, 'metalDark'),
      box(14, 0, -5, 0.8, 6.4, 0.8, 'metalDark'),
      box(14, 0, 5, 0.8, 6.4, 0.8, 'metalDark'),
      box(14, 5.8, 0, 0.9, 0.65, 11.0, 'metalDark'),
    ],
    ramps: [
      // Ramps onto central Relay Deck
      ramp(-9.5, 0, 5.0, 3.6, 0, 2.4, '+x', 'metal'),
      ramp(9.5, 0, 5.0, 3.6, 0, 2.4, '-x', 'metal'),
      // Ramps onto North sniper balcony
      ramp(-14.2, -21, 6.4, 3.6, 0, 3.0, '+x', 'metal'),
      ramp(14.2, -21, 6.4, 3.6, 0, 3.0, '-x', 'metal'),
      // Ramps onto South sniper balcony
      ramp(-14.2, 21, 6.4, 3.6, 0, 3.0, '+x', 'metal'),
      ramp(14.2, 21, 6.4, 3.6, 0, 3.0, '-x', 'metal'),
    ],
    spawns: [
      // North side (Blue/Red spawn lanes facing OPENLY toward center deck!)
      { x: -12, y: 0, z: -14.5, yaw: Math.PI, team: 'blue' },
      { x: 12, y: 0, z: -14.5, yaw: Math.PI, team: 'blue' },
      { x: -24, y: 0, z: -16, yaw: -2.3, team: 'blue' },
      { x: 24, y: 0, z: -16, yaw: 2.3, team: 'blue' },
      { x: 0, y: 3.0, z: -20.5, yaw: Math.PI, team: 'blue' },
      // South side (facing OPENLY north toward center deck!)
      { x: -12, y: 0, z: 14.5, yaw: 0, team: 'red' },
      { x: 12, y: 0, z: 14.5, yaw: 0, team: 'red' },
      { x: -24, y: 0, z: 16, yaw: -0.8, team: 'red' },
      { x: 24, y: 0, z: 16, yaw: 0.8, team: 'red' },
      { x: 0, y: 3.0, z: 20.5, yaw: 0, team: 'red' },
      // Side flank spawns facing inward
      { x: -27.5, y: 0, z: 0, yaw: -Math.PI / 2, team: 'blue' },
      { x: 27.5, y: 0, z: 0, yaw: Math.PI / 2, team: 'red' },
    ],
    botWaypoints: [
      { x: 0, y: 2.4, z: 0 },
      { x: -5, y: 2.4, z: 0 },
      { x: 5, y: 2.4, z: 0 },
      { x: -13, y: 0, z: 0 },
      { x: 13, y: 0, z: 0 },
      { x: -14, y: 0, z: -13 },
      { x: 14, y: 0, z: -13 },
      { x: -14, y: 0, z: 13 },
      { x: 14, y: 0, z: 13 },
      { x: 0, y: 0, z: -13 },
      { x: 0, y: 0, z: 13 },
      { x: -26, y: 0, z: -10 },
      { x: -26, y: 0, z: 10 },
      { x: 26, y: 0, z: -10 },
      { x: 26, y: 0, z: 10 },
      { x: 0, y: 3.0, z: -21 },
      { x: 0, y: 3.0, z: 21 },
      { x: -20, y: 0, z: -21 },
      { x: 20, y: 0, z: -21 },
      { x: -20, y: 0, z: 21 },
      { x: 20, y: 0, z: 21 },
    ],
  },

  foundry: {
    id: 'foundry',
    name: 'FOUNDRY',
    subtitle: 'Compact industrial container yard & twin overlooks',
    size: 56,
    halfSize: 28,
    ambientFogColor: 0xbfd0dc,
    fogNear: 24,
    fogFar: 86,
    sunDirection: { x: -38, y: 52, z: 26 },
    sunColor: 0xfff5e6,
    sunIntensity: 2.5,
    hemiSky: 0xaad0f0,
    hemiGround: 0x676f78,
    hemiIntensity: 1.0,
    floorMat: 'concreteFloor',
    boxes: [
      // Perimeter walls (56x56)
      box(0, 0, -28.5, 58, 6.8, 1.0, 'wallDark'),
      box(0, 0, 28.5, 58, 6.8, 1.0, 'wallDark'),
      box(-28.5, 0, 0, 1.0, 6.8, 58, 'wallDark'),
      box(28.5, 0, 0, 1.0, 6.8, 58, 'wallDark'),

      // Central shipping container chicane
      box(0, 0, 0, 3.6, 3.1, 10.0, 'containerOrange'),
      box(-6.8, 0, -6.5, 3.6, 3.1, 7.6, 'containerBlue'),
      box(6.8, 0, 6.5, 3.6, 3.1, 7.6, 'containerBlue'),

      // Twin side catwalks (West & East)
      box(-22, 0, 0, 5.2, 2.8, 22, 'concrete'),
      box(-19.55, 2.8, 0, 0.55, 1.1, 15, 'metalDark'),
      box(22, 0, 0, 5.2, 2.8, 22, 'concrete'),
      box(19.55, 2.8, 0, 0.55, 1.1, 15, 'metalDark'),

      // North & South bunker walls with side lanes
      box(-7.5, 0, -18.5, 7.2, 2.8, 2.0, 'concreteDark'),
      box(7.5, 0, -18.5, 7.2, 2.8, 2.0, 'concreteDark'),
      box(-7.5, 0, 18.5, 7.2, 2.8, 2.0, 'concreteDark'),
      box(7.5, 0, 18.5, 7.2, 2.8, 2.0, 'concreteDark'),

      // Mid cover crates
      box(0, 0, -13.0, 3.2, 1.55, 2.0, 'crate'),
      box(0, 0, 13.0, 3.2, 1.55, 2.0, 'crate'),
      box(-13.5, 0, 5.5, 2.4, 1.5, 2.4, 'crate'),
      box(13.5, 0, -5.5, 2.4, 1.5, 2.4, 'crate'),
      box(-13.5, 0, -12.5, 2.0, 1.4, 2.0, 'crate'),
      box(13.5, 0, 12.5, 2.0, 1.4, 2.0, 'crate'),

      // Structural yard pillars
      box(-12, 0, 0, 1.6, 6.2, 1.6, 'metalDark'),
      box(12, 0, 0, 1.6, 6.2, 1.6, 'metalDark'),
    ],
    ramps: [
      ramp(-22, -14.2, 3.6, 6.4, 0, 2.8, '+z', 'metal'),
      ramp(-22, 14.2, 3.6, 6.4, 0, 2.8, '-z', 'metal'),
      ramp(22, -14.2, 3.6, 6.4, 0, 2.8, '+z', 'metal'),
      ramp(22, 14.2, 3.6, 6.4, 0, 2.8, '-z', 'metal'),
    ],
    spawns: [
      { x: 0, y: 0, z: -23, yaw: Math.PI, team: 'blue' },
      { x: -14, y: 0, z: -23, yaw: -2.6, team: 'blue' },
      { x: 14, y: 0, z: -23, yaw: 2.6, team: 'blue' },
      { x: -22, y: 2.8, z: -5, yaw: -Math.PI / 2, team: 'blue' },
      { x: -14, y: 0, z: -6, yaw: -2.1, team: 'blue' },
      { x: 0, y: 0, z: 23, yaw: 0, team: 'red' },
      { x: -14, y: 0, z: 23, yaw: -0.5, team: 'red' },
      { x: 14, y: 0, z: 23, yaw: 0.5, team: 'red' },
      { x: 22, y: 2.8, z: 5, yaw: Math.PI / 2, team: 'red' },
      { x: 14, y: 0, z: 6, yaw: 1.0, team: 'red' },
    ],
    botWaypoints: [
      { x: 0, y: 0, z: -15.5 },
      { x: 0, y: 0, z: 15.5 },
      { x: -12, y: 0, z: -14 },
      { x: 12, y: 0, z: -14 },
      { x: -12, y: 0, z: 14 },
      { x: 12, y: 0, z: 14 },
      { x: -15, y: 0, z: 0 },
      { x: 15, y: 0, z: 0 },
      { x: -4.2, y: 0, z: 7 },
      { x: 4.2, y: 0, z: -7 },
      { x: -22, y: 2.8, z: 0 },
      { x: 22, y: 2.8, z: 0 },
      { x: 0, y: 0, z: -23 },
      { x: 0, y: 0, z: 23 },
    ],
  },

  alley: {
    id: 'alley',
    name: 'NEON ALLEY',
    subtitle: 'Night-time lantern alley with balconies & side routes',
    size: 56,
    halfSize: 28,
    isNight: true,
    ambientFogColor: 0x0e1424,
    fogNear: 16,
    fogFar: 66,
    sunDirection: { x: -24, y: 42, z: 18 },
    sunColor: 0x9bc0ff,
    sunIntensity: 1.35,
    hemiSky: 0x4d77b8,
    hemiGround: 0x4a3122,
    hemiIntensity: 1.35,
    floorMat: 'concreteFloor',
    boxes: [
      // Perimeter walls (tall city facades enclosing the night alley)
      box(0, 0, -28.5, 58, 12.0, 1.0, 'wallDark'),
      box(0, 0, 28.5, 58, 12.0, 1.0, 'wallDark'),
      box(-28.5, 0, 0, 1.0, 12.0, 58, 'wallDark'),
      box(28.5, 0, 0, 1.0, 12.0, 58, 'wallDark'),

      // Central main alley buildings creating narrow neon canyon + side flank lanes!
      // West shopfront block (split by side archway)
      box(-14.5, 0, -10.5, 11, 9.5, 11, 'wallDark'),
      box(-14.5, 0, 10.5, 11, 9.5, 11, 'wallDark'),
      // East shopfront block (split by side archway)
      box(14.5, 0, -10.5, 11, 9.5, 11, 'wallDark'),
      box(14.5, 0, 10.5, 11, 9.5, 11, 'wallDark'),

      // Elevated side balconies overlooking the main alley
      box(-7.5, 0, 0, 3.0, 2.8, 9.6, 'concreteDark'),
      box(-6.15, 2.8, 0, 0.4, 1.05, 6.2, 'metalDark'),
      box(7.5, 0, 0, 3.0, 2.8, 9.6, 'concreteDark'),
      box(6.15, 2.8, 0, 0.4, 1.05, 6.2, 'metalDark'),

      // Overhead covered skybridge walkway connecting upper balconies visually
      box(0, 5.6, -9.0, 18, 0.9, 2.4, 'metalDark'),
      box(0, 5.6, 9.0, 18, 0.9, 2.4, 'metalDark'),

      // Low street cover barriers & stacked market crates in the main lane
      box(-2.8, 0, -14.5, 2.6, 1.25, 0.9, 'concreteDark'),
      box(2.8, 0, 14.5, 2.6, 1.25, 0.9, 'concreteDark'),
      box(0, 0, 0, 2.4, 1.35, 2.4, 'crate'),
      box(-4.2, 0, -5.8, 1.9, 1.25, 1.9, 'crate'),
      box(4.2, 0, 5.8, 1.9, 1.25, 1.9, 'crate'),

      // Cover inside outer flank routes (West x=-24, East x=+24)
      box(-23.8, 0, -6.5, 2.4, 1.35, 2.4, 'crate'),
      box(-23.8, 0, 6.5, 2.4, 1.35, 2.4, 'crate'),
      box(23.8, 0, -6.5, 2.4, 1.35, 2.4, 'crate'),
      box(23.8, 0, 6.5, 2.4, 1.35, 2.4, 'crate'),

      // North & South spawn shutters / sightline blockers
      box(-6.0, 0, -21.5, 4.6, 2.4, 0.9, 'containerBlue'),
      box(6.0, 0, 21.5, 4.6, 2.4, 0.9, 'containerOrange'),
    ],
    ramps: [
      // Ramps onto West balcony from North & South central lanes
      ramp(-7.5, -7.8, 2.8, 6.0, 0, 2.8, '+z', 'metal'),
      ramp(-7.5, 7.8, 2.8, 6.0, 0, 2.8, '-z', 'metal'),
      // Ramps onto East balcony
      ramp(7.5, -7.8, 2.8, 6.0, 0, 2.8, '+z', 'metal'),
      ramp(7.5, 7.8, 2.8, 6.0, 0, 2.8, '-z', 'metal'),
    ],
    spawns: [
      // Open main neon alley lanes (facing directly toward lanterns & neon signs!)
      { x: 0, y: 0, z: -22, yaw: Math.PI, team: 'blue' },
      { x: -3.5, y: 0, z: -20, yaw: Math.PI, team: 'blue' },
      { x: 3.5, y: 0, z: -20, yaw: Math.PI, team: 'blue' },
      { x: -24, y: 0, z: -15, yaw: Math.PI, team: 'blue' },
      { x: 24, y: 0, z: -15, yaw: Math.PI, team: 'blue' },
      { x: 0, y: 0, z: 22, yaw: 0, team: 'red' },
      { x: -3.5, y: 0, z: 20, yaw: 0, team: 'red' },
      { x: 3.5, y: 0, z: 20, yaw: 0, team: 'red' },
      { x: -24, y: 0, z: 15, yaw: 0, team: 'red' },
      { x: 24, y: 0, z: 15, yaw: 0, team: 'red' },
    ],
    botWaypoints: [
      { x: 0, y: 0, z: -18 },
      { x: 0, y: 0, z: -8 },
      { x: 0, y: 0, z: 8 },
      { x: 0, y: 0, z: 18 },
      { x: -2.8, y: 0, z: 0 },
      { x: 2.8, y: 0, z: 0 },
      { x: -7.5, y: 2.8, z: 0 },
      { x: 7.5, y: 2.8, z: 0 },
      { x: -23.5, y: 0, z: 0 },
      { x: 23.5, y: 0, z: 0 },
      { x: -23.5, y: 0, z: -14 },
      { x: -23.5, y: 0, z: 14 },
      { x: 23.5, y: 0, z: -14 },
      { x: 23.5, y: 0, z: 14 },
    ],
  },
};

export const MAP_LIST = Object.values(MAPS).map((m) => ({
  id: m.id,
  name: m.name,
  subtitle: m.subtitle,
}));

export function getMap(id) {
  return MAPS[id] || MAPS.outpost;
}

export function getBoxBounds(b) {
  const hw = b.w * 0.5;
  const hd = b.d * 0.5;
  return {
    minX: b.x - hw,
    maxX: b.x + hw,
    minY: b.y,
    maxY: b.y + b.h,
    minZ: b.z - hd,
    maxZ: b.z + hd,
  };
}

export function getRampHeightAt(r, x, z, radius = 0) {
  const hw = r.w * 0.5 + radius * 0.5;
  const hd = r.d * 0.5 + radius * 0.5;
  if (x < r.x - hw || x > r.x + hw || z < r.z - hd || z > r.z + hd) {
    return null;
  }
  let t = 0;
  if (r.dir === '+x') t = (x - (r.x - r.w * 0.5)) / r.w;
  else if (r.dir === '-x') t = ((r.x + r.w * 0.5) - x) / r.w;
  else if (r.dir === '+z') t = (z - (r.z - r.d * 0.5)) / r.d;
  else if (r.dir === '-z') t = ((r.z + r.d * 0.5) - z) / r.d;
  t = Math.max(0, Math.min(1, t));
  return r.yLow + (r.yHigh - r.yLow) * t;
}
