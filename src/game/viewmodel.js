import * as THREE from 'three';
import { WEAPON_ORDER } from '../../shared/weapons.js';

function makeBox(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

function addHands(g, gripZ, foreZ) {
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.85, metalness: 0.08 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x363e48, roughness: 0.65, metalness: 0.22 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x354d66, roughness: 0.84, metalness: 0.05 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x1b2128, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd0a282, roughness: 0.88 });

  // Right gloved hand gripping pistol grip + knuckle guard + wrist cuff + forearm
  g.add(makeBox(0.068, 0.072, 0.115, gloveMat, 0.0, -0.088, gripZ, 0.22));
  g.add(makeBox(0.072, 0.022, 0.058, padMat, 0.0, -0.058, gripZ - 0.015, 0.22));
  g.add(makeBox(0.024, 0.055, 0.032, gloveMat, -0.036, -0.068, gripZ - 0.015, 0.35)); // thumb
  g.add(makeBox(0.074, 0.074, 0.04, cuffMat, 0.012, -0.112, gripZ + 0.075, -0.22, -0.15));
  g.add(makeBox(0.088, 0.088, 0.28, sleeveMat, 0.038, -0.158, gripZ + 0.21, -0.26, -0.18));

  // Left gloved support hand cradling handguard/forend + thumb over rail + wrist cuff + forearm
  const leftHand = new THREE.Group();
  leftHand.position.set(-0.02, -0.048, foreZ);
  leftHand.add(makeBox(0.068, 0.064, 0.115, gloveMat, 0, 0, 0, -0.12));
  leftHand.add(makeBox(0.064, 0.02, 0.056, padMat, -0.008, 0.028, -0.01, -0.12));
  leftHand.add(makeBox(0.026, 0.024, 0.068, skinMat, 0.03, 0.045, -0.02, 0.0, 0.22)); // thumb tip
  leftHand.add(makeBox(0.074, 0.072, 0.04, cuffMat, -0.035, -0.03, 0.072, -0.18, 0.38));
  leftHand.add(makeBox(0.084, 0.084, 0.28, sleeveMat, -0.105, -0.078, 0.18, -0.22, 0.44));
  g.add(leftHand);
  g.userData.leftHand = leftHand;
  g.userData.leftHandRest = leftHand.position.clone();
}

export function buildWeaponMesh(weaponId, includeHands = true) {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x242a32, roughness: 0.36, metalness: 0.78 });
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x454f5b, roughness: 0.42, metalness: 0.68 });
  const tanPolymer = new THREE.MeshStandardMaterial({ color: 0xc2b299, roughness: 0.72, metalness: 0.06 });
  const oliveStock = new THREE.MeshStandardMaterial({ color: 0x526345, roughness: 0.74, metalness: 0.08 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5630, roughness: 0.68, metalness: 0.05 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc49c45, roughness: 0.35, metalness: 0.68 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xffae42, roughness: 0.38, metalness: 0.3 });
  const sightGlow = new THREE.MeshBasicMaterial({ color: 0x4dffb8 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x2ad4ff, roughness: 0.1, metalness: 0.9, emissive: 0x0b3a4a });

  if (weaponId === 'smg') {
    // Compact futuristic SMG (light polymer frame, 40-round mag)
    g.add(makeBox(0.072, 0.105, 0.34, tanPolymer, 0, 0.005, -0.04));
    g.add(makeBox(0.058, 0.04, 0.28, darkMetal, 0, 0.055, -0.06));
    g.add(makeBox(0.036, 0.06, 0.16, darkMetal, 0, -0.095, -0.14, -0.08));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.22, 10), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.32);
    g.add(barrel);
    g.add(makeBox(0.048, 0.042, 0.065, darkMetal, 0, 0.085, -0.04));
    g.add(makeBox(0.008, 0.008, 0.008, sightGlow, 0, 0.09, -0.055));
    g.add(makeBox(0.045, 0.09, 0.18, darkMetal, 0, -0.01, 0.22));
    g.add(makeBox(0.042, 0.11, 0.05, darkMetal, 0, -0.08, 0.10, 0.22));
    if (includeHands) addHands(g, 0.09, -0.19);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.015, -0.46);
  } else if (weaponId === 'sniper') {
    // Heavy Bolt-Action Sniper (olive chassis, long barrel, big scope)
    g.add(makeBox(0.062, 0.078, 0.56, oliveStock, 0, -0.01, -0.06));
    g.add(makeBox(0.056, 0.064, 0.36, darkMetal, 0, 0.015, -0.14));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.68, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.62);
    g.add(barrel);
    g.add(makeBox(0.048, 0.042, 0.11, darkMetal, 0, 0.022, -0.96));
    g.add(makeBox(0.028, 0.04, 0.03, darkMetal, 0, 0.062, -0.10));
    g.add(makeBox(0.028, 0.04, 0.03, darkMetal, 0, 0.062, -0.26));
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.34, 12), darkMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.095, -0.17);
    g.add(scope);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.07, 12), darkMetal);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(0, 0.095, -0.35);
    g.add(bell);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.031, 12), lensMat);
    lens.position.set(0, 0.095, -0.386);
    lens.rotation.y = Math.PI;
    g.add(lens);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), gunmetal);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0.055, 0.02, 0.02);
    g.add(bolt);
    g.add(makeBox(0.042, 0.09, 0.075, darkMetal, 0, -0.065, -0.06));
    g.add(makeBox(0.042, 0.13, 0.055, darkMetal, 0, -0.085, 0.16, 0.25));
    g.add(makeBox(0.052, 0.095, 0.26, oliveStock, 0, -0.015, 0.32));
    if (includeHands) addHands(g, 0.15, -0.28);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.022, -1.04);
  } else if (weaponId === 'shotgun') {
    // Double-barrel tactical shotgun (wood stock & forend, twin steel barrels)
    g.add(makeBox(0.066, 0.082, 0.24, gunmetal, 0, 0.0, 0.02));
    for (const bx of [-0.018, 0.018]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.018, 0.62, 10), gunmetal);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, 0.024, -0.36);
      g.add(b);
    }
    g.add(makeBox(0.062, 0.05, 0.22, woodMat, 0, -0.012, -0.24));
    g.add(makeBox(0.058, 0.09, 0.28, woodMat, 0, -0.045, 0.24, 0.22));
    g.add(makeBox(0.01, 0.016, 0.016, accent, 0, 0.046, -0.65));
    if (includeHands) addHands(g, 0.12, -0.24);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.024, -0.70);
  } else if (weaponId === 'dmr') {
    // Semi-Auto Sniper / Marksman Rifle (dark brass/gold receiver + mid scope)
    g.add(makeBox(0.064, 0.088, 0.42, brassMat, 0, 0, -0.02));
    g.add(makeBox(0.054, 0.068, 0.32, darkMetal, 0, 0.005, -0.34));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.44, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.018, -0.62);
    g.add(barrel);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.021, 0.24, 12), darkMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.082, -0.10);
    g.add(scope);
    g.add(makeBox(0.04, 0.12, 0.068, darkMetal, 0, -0.09, -0.08, -0.1));
    g.add(makeBox(0.042, 0.13, 0.055, darkMetal, 0, -0.09, 0.12, 0.25));
    g.add(makeBox(0.052, 0.09, 0.24, brassMat, 0, -0.01, 0.28));
    if (includeHands) addHands(g, 0.11, -0.30);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.018, -0.88);
  } else {
    // Assault Rifle (VEX-47)
    g.add(makeBox(0.068, 0.095, 0.42, darkMetal, 0, 0, -0.02));
    g.add(makeBox(0.058, 0.072, 0.28, gunmetal, 0, 0.005, -0.34));
    g.add(makeBox(0.036, 0.016, 0.56, gunmetal, 0, 0.055, -0.14));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.34, 10), gunmetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, -0.58);
    g.add(barrel);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.019, 0.06, 10), darkMetal);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.015, -0.76);
    g.add(muzzle);
    g.add(makeBox(0.044, 0.16, 0.075, darkMetal, 0, -0.10, -0.10, -0.18));
    g.add(makeBox(0.042, 0.13, 0.055, gunmetal, 0, -0.09, 0.12, 0.25));
    g.add(makeBox(0.05, 0.095, 0.22, darkMetal, 0, -0.01, 0.26));
    g.add(makeBox(0.054, 0.115, 0.04, gunmetal, 0, -0.01, 0.37));
    g.add(makeBox(0.05, 0.042, 0.07, darkMetal, 0, 0.082, -0.02));
    g.add(makeBox(0.008, 0.008, 0.008, sightGlow, 0, 0.086, -0.035));
    g.add(makeBox(0.071, 0.014, 0.14, accent, 0, 0.015, -0.05));
    if (includeHands) addHands(g, 0.11, -0.31);
    g.userData.muzzleLocal = new THREE.Vector3(0, 0.015, -0.82);
  }

  return g;
}

/**
 * Generates crisp offscreen 3D gun preview data-URLs for the Class Select cards
 * using a tiny one-shot WebGLRenderer (disposed immediately so zero runtime FPS cost).
 */
export function renderWeaponPreviewImages() {
  const images = {};
  try {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(280, 140);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 280 / 140, 0.1, 10);
    camera.position.set(1.25, 0.42, 1.15);
    camera.lookAt(0, -0.01, -0.1);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x3b4858, 1.6);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1dc, 2.4);
    key.position.set(3, 4, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7ac7ff, 1.2);
    rim.position.set(-3, 2, -2);
    scene.add(rim);

    for (const id of WEAPON_ORDER) {
      const gun = buildWeaponMesh(id, false);
      const box = new THREE.Box3().setFromObject(gun);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = 1.38 / (Math.max(size.x, size.y, size.z) || 1);
      gun.scale.setScalar(scale);
      gun.position.sub(center.multiplyScalar(scale));
      gun.rotation.y = Math.PI * 0.48;
      gun.rotation.z = 0.08;
      scene.add(gun);

      renderer.render(scene, camera);
      images[id] = renderer.domElement.toDataURL('image/png');
      scene.remove(gun);
    }

    renderer.dispose();
  } catch {
    // Fallback handled gracefully by CSS/text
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

    // Starburst muzzle flash planes + core glow attached inside root
    this.flashMesh = new THREE.Group();
    const flashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff0b8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffa03a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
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
    // Raised & slightly forward for crisp silhouette showing gloved hands and weapon details
    this.hipPos = {
      smg: new THREE.Vector3(0.21, -0.165, -0.28),
      rifle: new THREE.Vector3(0.22, -0.17, -0.34),
      sniper: new THREE.Vector3(0.23, -0.175, -0.38),
      shotgun: new THREE.Vector3(0.22, -0.17, -0.33),
      dmr: new THREE.Vector3(0.22, -0.17, -0.35),
    };
    this.adsPos = {
      smg: new THREE.Vector3(0, -0.09, -0.18),
      rifle: new THREE.Vector3(0, -0.086, -0.22),
      sniper: new THREE.Vector3(0, -0.095, -0.2),
      shotgun: new THREE.Vector3(0, -0.06, -0.22),
      dmr: new THREE.Vector3(0, -0.082, -0.22),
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

    // Multi-phase left-hand reload motion (drops off handguard to swap mag, returns cleanly)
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
