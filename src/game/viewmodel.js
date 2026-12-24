import * as THREE from 'three';

function makeBox(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

function buildProceduralRifle() {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x252a30, roughness: 0.36, metalness: 0.82 });
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.42, metalness: 0.7 });
  const tanPolymer = new THREE.MeshStandardMaterial({ color: 0x7b6a52, roughness: 0.78, metalness: 0.08 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xffa733, roughness: 0.4, metalness: 0.3 });
  const sightGlow = new THREE.MeshBasicMaterial({ color: 0x4dffb8 });

  // Upper/lower receiver
  g.add(makeBox(0.068, 0.095, 0.42, darkMetal, 0, 0, -0.02));
  // Handguard rail
  g.add(makeBox(0.058, 0.072, 0.28, tanPolymer, 0, 0.005, -0.34));
  // Top picatinny rail
  g.add(makeBox(0.036, 0.016, 0.56, gunmetal, 0, 0.055, -0.14));
  // Barrel + flash hider
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.34, 10), gunmetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.015, -0.58);
  g.add(barrel);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.019, 0.06, 10), darkMetal);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.015, -0.76);
  g.add(muzzle);

  // Magazine
  g.add(makeBox(0.044, 0.16, 0.075, darkMetal, 0, -0.10, -0.10, -0.18));
  // Pistol grip
  g.add(makeBox(0.042, 0.13, 0.055, tanPolymer, 0, -0.09, 0.12, 0.25));
  // Stock
  g.add(makeBox(0.05, 0.095, 0.22, darkMetal, 0, -0.01, 0.26));
  g.add(makeBox(0.054, 0.115, 0.04, tanPolymer, 0, -0.01, 0.37));
  // Holographic sight housing + dot
  g.add(makeBox(0.05, 0.042, 0.07, darkMetal, 0, 0.082, -0.02));
  g.add(makeBox(0.008, 0.008, 0.008, sightGlow, 0, 0.086, -0.035));
  // Tactical accent stripe
  g.add(makeBox(0.071, 0.014, 0.14, accent, 0, 0.015, -0.05));

  // Right hand / sleeve
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.9 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5e, roughness: 0.88 });
  g.add(makeBox(0.065, 0.07, 0.12, gloveMat, 0.0, -0.09, 0.11, 0.2));
  g.add(makeBox(0.085, 0.085, 0.26, sleeveMat, 0.03, -0.15, 0.28, -0.25, -0.18));
  // Left hand on handguard
  g.add(makeBox(0.065, 0.065, 0.11, gloveMat, -0.015, -0.045, -0.31, -0.1));
  g.add(makeBox(0.082, 0.082, 0.24, sleeveMat, -0.10, -0.12, -0.18, -0.2, 0.42));

  g.userData.muzzleLocal = new THREE.Vector3(0, 0.015, -0.82);
  return g;
}

function buildProceduralSniper() {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.34, metalness: 0.85 });
  const oliveStock = new THREE.MeshStandardMaterial({ color: 0x4b5642, roughness: 0.78, metalness: 0.08 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x2ad4ff, roughness: 0.1, metalness: 0.9, emissive: 0x0b3a4a });
  const accent = new THREE.MeshStandardMaterial({ color: 0xffa733, roughness: 0.4, metalness: 0.3 });

  // Long chassis
  g.add(makeBox(0.062, 0.078, 0.56, oliveStock, 0, -0.01, -0.06));
  g.add(makeBox(0.056, 0.064, 0.36, darkMetal, 0, 0.015, -0.14));
  // Long fluted barrel + suppressor brake
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.68, 12), darkMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.022, -0.62);
  g.add(barrel);
  g.add(makeBox(0.048, 0.042, 0.11, darkMetal, 0, 0.022, -0.96));
  // Heavy scope mounted on rings
  g.add(makeBox(0.028, 0.04, 0.03, darkMetal, 0, 0.062, -0.10));
  g.add(makeBox(0.028, 0.04, 0.03, darkMetal, 0, 0.062, -0.26));
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.34, 14), darkMetal);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.095, -0.17);
  g.add(scope);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.07, 14), darkMetal);
  bell.rotation.x = Math.PI / 2;
  bell.position.set(0, 0.095, -0.35);
  g.add(bell);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.031, 14), lensMat);
  lens.position.set(0, 0.095, -0.386);
  lens.rotation.y = Math.PI;
  g.add(lens);
  // Bolt handle
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), darkMetal);
  bolt.rotation.z = Math.PI / 2;
  bolt.position.set(0.055, 0.02, 0.02);
  g.add(bolt);
  // Mag & stock & grip
  g.add(makeBox(0.042, 0.11, 0.085, darkMetal, 0, -0.075, -0.06));
  g.add(makeBox(0.042, 0.13, 0.055, darkMetal, 0, -0.085, 0.16, 0.25));
  g.add(makeBox(0.052, 0.095, 0.26, oliveStock, 0, -0.015, 0.32));
  g.add(makeBox(0.066, 0.014, 0.16, accent, 0, 0.01, -0.22));

  // Hands / sleeves
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.9 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x3b4d5e, roughness: 0.88 });
  g.add(makeBox(0.065, 0.07, 0.12, gloveMat, 0.0, -0.085, 0.15, 0.2));
  g.add(makeBox(0.085, 0.085, 0.26, sleeveMat, 0.03, -0.145, 0.31, -0.25, -0.18));
  g.add(makeBox(0.065, 0.065, 0.11, gloveMat, -0.015, -0.048, -0.28, -0.1));
  g.add(makeBox(0.082, 0.082, 0.24, sleeveMat, -0.10, -0.12, -0.14, -0.2, 0.42));

  g.userData.muzzleLocal = new THREE.Vector3(0, 0.022, -1.04);
  return g;
}

export class ViewmodelController {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    this.models = {
      rifle: buildProceduralRifle(),
      sniper: buildProceduralSniper(),
    };
    this.root.add(this.models.rifle);
    this.root.add(this.models.sniper);

    // Muzzle flash sprite/mesh attached inside root
    this.flashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.root.add(this.flashMesh);

    this.activeWeapon = 'rifle';
    this.hipPos = {
      rifle: new THREE.Vector3(0.24, -0.22, -0.34),
      sniper: new THREE.Vector3(0.24, -0.22, -0.36),
    };
    this.adsPos = {
      rifle: new THREE.Vector3(0, -0.086, -0.22),
      sniper: new THREE.Vector3(0, -0.095, -0.2),
    };

    this.currentPos = this.hipPos.rifle.clone();
    this.swayTime = 0;
    this.recoilKick = 0;
    this.recoilUp = 0;
    this.adsAmount = 0;
    this.flashTimer = 0;
    this.switchAnim = 0;
    this.reloadProgress = 0;
    this.isReloading = false;
    this.swayX = 0;
    this.swayY = 0;

    this.setWeapon('rifle');
  }

  applyLoadedWeaponModel(weaponId, gltfScene) {
    if (!gltfScene || !this.models[weaponId]) return;
    // Replace only weapon body mesh while keeping a neat procedural anchor
    const wrapper = new THREE.Group();
    const box = new THREE.Box3().setFromObject(gltfScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetLen = weaponId === 'sniper' ? 1.15 : 0.85;
    const scale = targetLen / maxDim;

    gltfScene.scale.setScalar(scale);
    gltfScene.position.sub(center.multiplyScalar(scale));
    // Align longest horizontal axis along -Z
    if (size.x > size.z) {
      gltfScene.rotation.y = Math.PI / 2;
    }
    wrapper.add(gltfScene);
    wrapper.userData.muzzleLocal = new THREE.Vector3(0, 0.03, -targetLen * 0.56);

    const prev = this.models[weaponId];
    this.root.remove(prev);
    this.models[weaponId] = wrapper;
    this.root.add(wrapper);
    this.setWeapon(this.activeWeapon);
  }

  setWeapon(weaponId) {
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
    this.recoilKick = weaponId === 'sniper' ? 0.14 : 0.045;
    this.recoilUp = weaponId === 'sniper' ? 0.14 : 0.035;
    this.flashTimer = 0.048;

    const model = this.models[weaponId];
    if (model && model.userData.muzzleLocal) {
      this.flashMesh.position.copy(model.userData.muzzleLocal);
      this.flashMesh.rotation.z = Math.random() * Math.PI * 2;
      const s = weaponId === 'sniper' ? 1.5 : 0.95;
      this.flashMesh.scale.set(s, s, s * 1.4);
      this.flashMesh.material.opacity = 0.95;
    }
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
      this.flashMesh.material.opacity = Math.max(0, this.flashTimer / 0.048);
    } else {
      this.flashMesh.material.opacity = 0;
    }

    const moveFactor = onGround ? Math.min(1, speed / 9.5) : 0.15;
    const bobMult = 1 - this.adsAmount * 0.78;
    this.swayTime += dt * (2.2 + moveFactor * (sprinting ? 10.5 : 7.0));

    const bobX = Math.cos(this.swayTime * 0.5) * 0.011 * moveFactor * bobMult;
    const bobY = Math.abs(Math.sin(this.swayTime)) * -0.013 * moveFactor * bobMult;

    const hip = this.hipPos[this.activeWeapon];
    const adsP = this.adsPos[this.activeWeapon];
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
