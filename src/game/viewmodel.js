import * as THREE from 'three';
import { WEAPON_ORDER } from '../../shared/weapons.js';

function makeBox(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

function makeCyl(rt, rb, len, mat, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

// Cached procedural canvas PBR textures shared by all 5 weapons (tiny memory, crisp close-up realism!)
let cachedWeaponMats = null;
function getWeaponMaterials() {
  if (cachedWeaponMats) return cachedWeaponMats;

  const makeBrushedTex = (baseHex, streakAlpha, size = 128) => {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const bright = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${bright},${bright},${bright},${Math.random() * streakAlpha})`;
      ctx.fillRect(0, y, size, 1 + (Math.random() > 0.7 ? 1 : 0));
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    return t;
  };

  const makeKnurlTex = (baseHex, dotAlpha, size = 128) => {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = `rgba(0,0,0,${dotAlpha})`;
    for (let y = 0; y < size; y += 6) {
      for (let x = (y / 6) % 2 === 0 ? 0 : 3; x < size; x += 6) {
        ctx.fillRect(x, y, 2.5, 2.5);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    return t;
  };

  const makeWoodTex = (size = 128) => {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7e4823';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const wave = Math.sin(y * 0.22) * 16 + Math.sin(y * 0.65) * 6;
      const shade = Math.round(wave);
      ctx.fillStyle = `rgba(${shade > 0 ? 220 : 30},${shade > 0 ? 150 : 12},${shade > 0 ? 80 : 0},${Math.abs(wave) / 140})`;
      ctx.fillRect(0, y, size, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    return t;
  };

  cachedWeaponMats = {
    steelDark: new THREE.MeshStandardMaterial({ map: makeBrushedTex('#272d36', 0.14), roughness: 0.34, metalness: 0.84 }),
    steelMid: new THREE.MeshStandardMaterial({ map: makeBrushedTex('#4c5664', 0.18), roughness: 0.38, metalness: 0.78 }),
    steelChrome: new THREE.MeshStandardMaterial({ map: makeBrushedTex('#9aa4b2', 0.2), roughness: 0.2, metalness: 0.94 }),
    polymerDark: new THREE.MeshStandardMaterial({ map: makeKnurlTex('#1f242b', 0.28), roughness: 0.78, metalness: 0.08 }),
    polymerSand: new THREE.MeshStandardMaterial({ map: makeKnurlTex('#d2c5ae', 0.14), roughness: 0.72, metalness: 0.06 }),
    oliveChassis: new THREE.MeshStandardMaterial({ map: makeKnurlTex('#526344', 0.16), roughness: 0.7, metalness: 0.1 }),
    walnut: new THREE.MeshStandardMaterial({ map: makeWoodTex(), roughness: 0.56, metalness: 0.04 }),
    brassAlloy: new THREE.MeshStandardMaterial({ map: makeBrushedTex('#c79b44', 0.18), roughness: 0.32, metalness: 0.76 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.95, metalness: 0.02 }),
    amberAccent: new THREE.MeshStandardMaterial({ color: 0xffae42, roughness: 0.35, metalness: 0.35 }),
    cyanGlow: new THREE.MeshBasicMaterial({ color: 0x38ecff }),
    mintGlow: new THREE.MeshBasicMaterial({ color: 0x4dffb8 }),
    scopeLens: new THREE.MeshStandardMaterial({ color: 0x2ad4ff, roughness: 0.08, metalness: 0.92, emissive: 0x0b3a4a, emissiveIntensity: 0.8 }),
  };
  return cachedWeaponMats;
}

function addPicatinnyRail(g, x, y, zCenter, length, mat) {
  const count = Math.max(3, Math.floor(length / 0.036));
  const step = length / count;
  g.add(makeBox(0.034, 0.01, length, mat, x, y, zCenter));
  for (let i = 0; i < count; i++) {
    const rz = zCenter - length * 0.5 + (i + 0.5) * step;
    g.add(makeBox(0.038, 0.008, step * 0.48, mat, x, y + 0.008, rz));
  }
}

function addHands(g, gripZ, foreZ) {
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x232a33, roughness: 0.84, metalness: 0.08 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3c4552, roughness: 0.62, metalness: 0.25 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x334d68, roughness: 0.84, metalness: 0.05 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd0a282, roughness: 0.88 });

  // Right gloved hand gripping pistol grip + knuckle guard + cuff + forearm
  g.add(makeBox(0.068, 0.072, 0.115, gloveMat, 0.0, -0.088, gripZ, 0.22));
  g.add(makeBox(0.072, 0.022, 0.058, padMat, 0.0, -0.058, gripZ - 0.015, 0.22));
  g.add(makeBox(0.024, 0.055, 0.032, gloveMat, -0.036, -0.068, gripZ - 0.015, 0.35));
  g.add(makeBox(0.074, 0.074, 0.04, cuffMat, 0.012, -0.112, gripZ + 0.075, -0.22, -0.15));
  g.add(makeBox(0.088, 0.088, 0.28, sleeveMat, 0.038, -0.158, gripZ + 0.21, -0.26, -0.18));

  // Left gloved support hand cradling forend (drops down smoothly during reload)
  const leftHand = new THREE.Group();
  leftHand.position.set(-0.02, -0.048, foreZ);
  leftHand.add(makeBox(0.068, 0.064, 0.115, gloveMat, 0, 0, 0, -0.12));
  leftHand.add(makeBox(0.064, 0.02, 0.056, padMat, -0.008, 0.028, -0.01, -0.12));
  leftHand.add(makeBox(0.026, 0.024, 0.068, skinMat, 0.03, 0.045, -0.02, 0.0, 0.22));
  leftHand.add(makeBox(0.074, 0.072, 0.04, cuffMat, -0.035, -0.03, 0.072, -0.18, 0.38));
  leftHand.add(makeBox(0.084, 0.084, 0.28, sleeveMat, -0.105, -0.078, 0.18, -0.22, 0.44));
  g.add(leftHand);
  g.userData.leftHand = leftHand;
  g.userData.leftHandRest = leftHand.position.clone();
}

export function buildWeaponMesh(weaponId, includeHands = true) {
  const g = new THREE.Group();
  const M = getWeaponMaterials();

  if (weaponId === 'smg') {
    // VIPER-40: Crisp white/sand polymer bull-compact SMG with extended vertical stick mag & reflex dot
    g.add(makeBox(0.072, 0.102, 0.32, M.polymerSand, 0, 0.008, -0.04));
    g.add(makeBox(0.062, 0.042, 0.36, M.steelDark, 0, 0.048, -0.06));
    g.add(makeBox(0.046, 0.068, 0.13, M.polymerSand, 0, -0.058, -0.15)); // angled magwell
    g.add(makeBox(0.034, 0.175, 0.052, M.steelDark, 0, -0.135, -0.14, 0.08)); // 40-rd mag
    g.add(makeBox(0.02, 0.02, 0.06, M.steelChrome, 0.034, 0.025, -0.05)); // ejection port
    g.add(makeCyl(0.015, 0.017, 0.24, M.steelMid, 0, 0.015, -0.31));
    g.add(makeCyl(0.023, 0.023, 0.09, M.steelDark, 0, 0.015, -0.42)); // compact shroud
    addPicatinnyRail(g, 0, 0.072, -0.08, 0.26, M.steelDark);
    // Reflex optic hood + cyan dot
    g.add(makeBox(0.046, 0.04, 0.062, M.steelDark, 0, 0.098, -0.05));
    g.add(makeBox(0.008, 0.008, 0.008, M.cyanGlow, 0, 0.102, -0.065));
    g.add(makeBox(0.044, 0.018, 0.14, M.amberAccent, 0, 0.006, 0.04)); // side accent
    // Folding skeletal stock + rubber pad
    g.add(makeBox(0.024, 0.018, 0.20, M.steelDark, 0, 0.032, 0.20));
    g.add(makeBox(0.024, 0.018, 0.18, M.steelDark, 0, -0.024, 0.19, 0.16));
    g.add(makeBox(0.042, 0.095, 0.032, M.rubber, 0, 0.0, 0.30));
    g.add(makeBox(0.042, 0.115, 0.052, M.polymerDark, 0, -0.082, 0.09, 0.22));
    if (includeHands) addHands(g, 0.09, -0.18);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.015, -0.48);
  } else if (weaponId === 'sniper') {
    // KESTREL-3: Heavy olive bolt-action sniper with fluted barrel, brake, chrome bolt & large optic
    g.add(makeBox(0.064, 0.08, 0.56, M.oliveChassis, 0, -0.01, -0.06));
    g.add(makeBox(0.058, 0.064, 0.36, M.steelDark, 0, 0.018, -0.14));
    g.add(makeBox(0.022, 0.02, 0.09, M.steelChrome, 0.032, 0.025, 0.0)); // bolt chamber
    g.add(makeCyl(0.009, 0.009, 0.085, M.steelChrome, 0.058, 0.022, 0.02, 0, 0, Math.PI / 2)); // bolt handle
    g.add(makeCyl(0.016, 0.016, 0.02, M.rubber, 0.098, 0.022, 0.02, 0, 0, Math.PI / 2)); // bolt knob
    g.add(makeCyl(0.016, 0.022, 0.72, M.steelDark, 0, 0.024, -0.64)); // long fluted barrel
    g.add(makeBox(0.048, 0.042, 0.115, M.steelMid, 0, 0.024, -1.0)); // heavy muzzle brake
    addPicatinnyRail(g, 0, 0.054, -0.18, 0.3, M.steelDark);
    // Heavy dual-ring scope
    g.add(makeBox(0.032, 0.036, 0.03, M.steelMid, 0, 0.072, -0.10));
    g.add(makeBox(0.032, 0.036, 0.03, M.steelMid, 0, 0.072, -0.26));
    g.add(makeCyl(0.029, 0.024, 0.36, M.steelDark, 0, 0.106, -0.17));
    g.add(makeCyl(0.038, 0.029, 0.075, M.steelDark, 0, 0.106, -0.36));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.033, 14), M.scopeLens);
    lens.position.set(0, 0.106, -0.399); lens.rotation.y = Math.PI;
    g.add(lens);
    g.add(makeBox(0.042, 0.095, 0.072, M.steelDark, 0, -0.068, -0.07));
    g.add(makeBox(0.042, 0.13, 0.056, M.polymerDark, 0, -0.088, 0.15, 0.25));
    // Adjustable cheek riser + thumbhole olive stock + rubber recoil pad
    g.add(makeBox(0.054, 0.092, 0.28, M.oliveChassis, 0, -0.015, 0.32));
    g.add(makeBox(0.048, 0.026, 0.14, M.polymerDark, 0, 0.038, 0.30));
    g.add(makeBox(0.058, 0.118, 0.04, M.rubber, 0, -0.018, 0.46));
    if (includeHands) addHands(g, 0.15, -0.28);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.024, -1.07);
  } else if (weaponId === 'shotgun') {
    // BREACHER-2: Classic walnut & brushed steel double-barrel combat shotgun
    g.add(makeBox(0.068, 0.084, 0.24, M.steelMid, 0, 0.0, 0.02));
    g.add(makeBox(0.07, 0.016, 0.12, M.steelChrome, 0, 0.036, 0.01)); // top break latch
    for (const bx of [-0.019, 0.019]) {
      g.add(makeCyl(0.017, 0.019, 0.64, M.steelDark, bx, 0.024, -0.37));
      g.add(makeCyl(0.013, 0.013, 0.01, M.rubber, bx, 0.024, -0.692)); // dark bore
    }
    g.add(makeBox(0.066, 0.052, 0.26, M.walnut, 0, -0.012, -0.25)); // walnut forend
    g.add(makeBox(0.07, 0.01, 0.03, M.steelMid, 0, -0.012, -0.38)); // barrel band
    g.add(makeBox(0.058, 0.095, 0.30, M.walnut, 0, -0.05, 0.25, 0.22)); // sloped wood stock
    g.add(makeBox(0.062, 0.11, 0.035, M.rubber, 0, -0.085, 0.40, 0.22));
    g.add(makeBox(0.012, 0.018, 0.018, M.amberAccent, 0, 0.048, -0.66)); // brass bead sight
    if (includeHands) addHands(g, 0.12, -0.24);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.024, -0.71);
  } else if (weaponId === 'dmr') {
    // MARKSMAN-8: Brushed brass/gold marksman rifle with ventilated shroud, 8-rd mag & mid scope
    g.add(makeBox(0.066, 0.09, 0.42, M.brassAlloy, 0, 0, -0.02));
    g.add(makeBox(0.054, 0.068, 0.34, M.steelDark, 0, 0.006, -0.35));
    // Vent slots accent along handguard
    for (let i = 0; i < 4; i++) {
      g.add(makeBox(0.058, 0.018, 0.04, M.brassAlloy, 0, 0.006, -0.22 - i * 0.07));
    }
    g.add(makeCyl(0.015, 0.018, 0.48, M.steelMid, 0, 0.018, -0.64));
    g.add(makeCyl(0.022, 0.02, 0.09, M.steelDark, 0, 0.018, -0.89)); // suppressor tip
    addPicatinnyRail(g, 0, 0.05, -0.14, 0.44, M.steelDark);
    g.add(makeBox(0.028, 0.032, 0.028, M.steelMid, 0, 0.068, -0.04));
    g.add(makeBox(0.028, 0.032, 0.028, M.steelMid, 0, 0.068, -0.16));
    g.add(makeCyl(0.025, 0.022, 0.25, M.steelDark, 0, 0.092, -0.10));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), M.scopeLens);
    lens.position.set(0, 0.092, -0.226); lens.rotation.y = Math.PI;
    g.add(lens);
    g.add(makeBox(0.04, 0.125, 0.066, M.steelDark, 0, -0.095, -0.08, -0.1));
    g.add(makeBox(0.042, 0.13, 0.056, M.polymerDark, 0, -0.09, 0.12, 0.25));
    g.add(makeBox(0.054, 0.092, 0.26, M.brassAlloy, 0, -0.012, 0.29));
    g.add(makeBox(0.058, 0.11, 0.036, M.rubber, 0, -0.012, 0.42));
    if (includeHands) addHands(g, 0.11, -0.30);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.018, -0.95);
  } else {
    // VEX-47: Tactical Assault Rifle (brushed gunmetal, polymer rail handguard, curved 30-rd mag, holo optic)
    g.add(makeBox(0.068, 0.096, 0.42, M.steelDark, 0, 0, -0.02));
    g.add(makeBox(0.02, 0.022, 0.075, M.steelChrome, 0.036, 0.018, -0.04)); // ejection port
    g.add(makeBox(0.058, 0.072, 0.28, M.polymerDark, 0, 0.005, -0.34));
    g.add(makeBox(0.072, 0.014, 0.15, M.amberAccent, 0, 0.016, -0.05));
    addPicatinnyRail(g, 0, 0.052, -0.16, 0.52, M.steelMid);
    g.add(makeCyl(0.014, 0.017, 0.36, M.steelMid, 0, 0.015, -0.59));
    g.add(makeCyl(0.022, 0.019, 0.07, M.steelDark, 0, 0.015, -0.78)); // flash hider
    g.add(makeBox(0.012, 0.048, 0.024, M.steelDark, 0, 0.048, -0.68)); // front sight post
    g.add(makeBox(0.044, 0.165, 0.074, M.polymerDark, 0, -0.105, -0.10, -0.2)); // curved mag
    g.add(makeBox(0.042, 0.13, 0.056, M.polymerDark, 0, -0.09, 0.12, 0.25));
    g.add(makeBox(0.05, 0.095, 0.22, M.steelDark, 0, -0.01, 0.26));
    g.add(makeBox(0.056, 0.118, 0.042, M.rubber, 0, -0.01, 0.38));
    // Holographic optic housing + crisp mint dot
    g.add(makeBox(0.052, 0.042, 0.072, M.steelDark, 0, 0.086, -0.02));
    g.add(makeBox(0.008, 0.008, 0.008, M.mintGlow, 0, 0.09, -0.036));
    if (includeHands) addHands(g, 0.11, -0.31);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.015, -0.84);
  }

  return g;
}

/**
 * Generates crisp offscreen 3D gun preview data-URLs directly from buildWeaponMesh()
 * for BOTH Class Select cards AND Death Screen current-gun card (zero runtime FPS cost).
 */
export function renderWeaponPreviewImages() {
  const images = {};
  try {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(320, 160);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 320 / 160, 0.1, 10);
    camera.position.set(1.28, 0.36, 1.05);
    camera.lookAt(0, 0.0, -0.08);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x3b4858, 1.7));
    const key = new THREE.DirectionalLight(0xfff1dc, 2.7);
    key.position.set(3, 4, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7ac7ff, 1.45);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    for (const id of WEAPON_ORDER) {
      const gun = buildWeaponMesh(id, false);
      const box = new THREE.Box3().setFromObject(gun);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 1.42 / (Math.max(size.x, size.y, size.z) || 1);
      gun.scale.setScalar(scale);
      gun.position.sub(center.multiplyScalar(scale));
      gun.rotation.y = Math.PI * 0.48;
      gun.rotation.z = 0.06;
      scene.add(gun);

      renderer.render(scene, camera);
      images[id] = renderer.domElement.toDataURL('image/png');
      scene.remove(gun);
    }

    renderer.dispose();
  } catch {
    // Fallback handled gracefully by CSS
  }
  return images;
}

export class ViewmodelController {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    this.models = {};
    for (const id of WEAPON_ORDER) {
      const m = buildWeaponMesh(id, true);
      this.models[id] = m;
      this.root.add(m);
    }

    this.flashMesh = new THREE.Group();
    const flashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff0b8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const flashOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffa03a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), flashCoreMat);
    const fin1 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.09), flashOuterMat);
    const fin2 = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.26), flashOuterMat);
    fin1.rotation.y = Math.PI / 2;
    fin2.rotation.y = Math.PI / 2;
    this.flashMesh.add(core, fin1, fin2);
    this.flashMaterials = [flashCoreMat, flashOuterMat];
    this.root.add(this.flashMesh);

    this.activeWeapon = 'rifle';
    this.hipPos = {
      smg: new THREE.Vector3(0.21, -0.165, -0.28),
      rifle: new THREE.Vector3(0.22, -0.17, -0.34),
      sniper: new THREE.Vector3(0.23, -0.175, -0.38),
      shotgun: new THREE.Vector3(0.22, -0.17, -0.33),
      dmr: new THREE.Vector3(0.22, -0.17, -0.35),
    };
    this.adsPos = {
      smg: new THREE.Vector3(0, -0.098, -0.18),
      rifle: new THREE.Vector3(0, -0.092, -0.22),
      sniper: new THREE.Vector3(0, -0.106, -0.2),
      shotgun: new THREE.Vector3(0, -0.064, -0.22),
      dmr: new THREE.Vector3(0, -0.092, -0.22),
    };

    this.swayTime = 0;
    this.recoilKick = 0;
    this.recoilUp = 0;
    this.adsAmount = 0;
    this.flashTimer = 0;
    this.switchAnim = 0;
    this.swayX = 0;
    this.swayY = 0;

    this.setWeapon('rifle');
  }

  setWeapon(weaponId) {
    if (!this.models[weaponId]) weaponId = 'rifle';
    this.activeWeapon = weaponId;
    for (const [id, mesh] of Object.entries(this.models)) {
      mesh.visible = id === weaponId;
    }
    this.switchAnim = 1.0;
  }

  addMouseSway(dx, dy) {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.25, -0.04, 0.04);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.25, -0.04, 0.04);
  }

  triggerRecoil(weaponId) {
    const heavy = weaponId === 'sniper' || weaponId === 'shotgun';
    this.recoilKick = heavy ? 0.14 : weaponId === 'dmr' ? 0.08 : 0.04;
    this.recoilUp = heavy ? 0.14 : weaponId === 'dmr' ? 0.07 : 0.032;
    this.flashTimer = 0.048;

    const model = this.models[weaponId];
    if (model && model.userData.muzzleLocal) {
      this.flashMesh.position.copy(model.userData.muzzleLocal);
      this.flashMesh.rotation.z = Math.random() * Math.PI * 2;
      const s = heavy ? 1.55 : 1.05;
      this.flashMesh.scale.set(s, s, s * 1.45);
      for (const m of this.flashMaterials) m.opacity = 0.96;
    }
  }

  getEjectWorldPos(out = new THREE.Vector3()) {
    const model = this.models[this.activeWeapon];
    if (model) {
      out.set(0.06, 0.035, -0.05);
      model.localToWorld(out);
      return out;
    }
    return this.camera.getWorldPosition(out);
  }

  getMuzzleWorldPos(out = new THREE.Vector3()) {
    const model = this.models[this.activeWeapon];
    if (model && model.userData.muzzleLocal) {
      out.copy(model.userData.muzzleLocal);
      model.localToWorld(out);
      return out;
    }
    return this.camera.getWorldPosition(out);
  }

  setVisible(visible) {
    this.root.visible = visible;
  }

  update(dt, { speed = 0, onGround = true, sprinting = false, ads = false, reloading = false, reloadProgress = 0, hideForScope = false }) {
    this.root.visible = !hideForScope;

    const adsTarget = ads && !reloading && !sprinting ? 1 : 0;
    this.adsAmount += (adsTarget - this.adsAmount) * Math.min(1, dt * 13);

    this.recoilKick += (0 - this.recoilKick) * Math.min(1, dt * 15);
    this.recoilUp += (0 - this.recoilUp) * Math.min(1, dt * 12);
    this.switchAnim = Math.max(0, this.switchAnim - dt * 5.2);
    this.swayX += (0 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (0 - this.swayY) * Math.min(1, dt * 10);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      const op = Math.max(0, this.flashTimer / 0.048);
      for (const m of this.flashMaterials) m.opacity = op;
    } else {
      for (const m of this.flashMaterials) m.opacity = 0;
    }

    const activeModel = this.models[this.activeWeapon];
    if (activeModel?.userData?.leftHand && activeModel.userData.leftHandRest) {
      const rest = activeModel.userData.leftHandRest;
      if (reloading) {
        const drop = Math.sin(reloadProgress * Math.PI);
        activeModel.userData.leftHand.position.set(rest.x + 0.015 * drop, rest.y - 0.16 * drop, rest.z + 0.11 * drop);
      } else {
        activeModel.userData.leftHand.position.copy(rest);
      }
    }

    const moveFactor = onGround ? Math.min(1, speed / 9.5) : 0.15;
    const bobMult = 1 - this.adsAmount * 0.78;
    this.swayTime += dt * (2.2 + moveFactor * (sprinting ? 10.5 : 7.0));

    const bobX = Math.cos(this.swayTime * 0.5) * 0.011 * moveFactor * bobMult;
    const bobY = Math.abs(Math.sin(this.swayTime)) * -0.013 * moveFactor * bobMult;

    const hip = this.hipPos[this.activeWeapon] || this.hipPos.rifle;
    const adsP = this.adsPos[this.activeWeapon] || this.adsPos.rifle;
    const targetX = THREE.MathUtils.lerp(hip.x, adsP.x, this.adsAmount) + bobX + this.swayX * bobMult;
    const targetY = THREE.MathUtils.lerp(hip.y, adsP.y, this.adsAmount) + bobY + this.swayY * bobMult;
    const targetZ = THREE.MathUtils.lerp(hip.z, adsP.z, this.adsAmount) + this.recoilKick;

    const sprintDrop = sprinting ? -0.045 : 0;
    const reloadTilt = reloading ? Math.sin(reloadProgress * Math.PI) : 0;
    const switchDrop = this.switchAnim * this.switchAnim * -0.24;

    this.root.position.set(
      targetX - (sprinting ? 0.05 : 0),
      targetY + sprintDrop + switchDrop - reloadTilt * 0.14,
      targetZ + reloadTilt * 0.06
    );

    this.root.rotation.set(
      this.recoilUp - reloadTilt * 0.52 - this.switchAnim * 0.45,
      sprinting ? 0.34 : reloadTilt * 0.24,
      sprinting ? -0.18 : reloadTilt * -0.34
    );
  }
}
