import * as THREE from 'three';

const MAX_DECALS = 64;
const MAX_PARTICLES = 140;
const MAX_CASINGS = 36;

function createBulletHoleTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 3, size / 2, size / 2, size * 0.45);
  grad.addColorStop(0, 'rgba(8, 8, 8, 0.96)');
  grad.addColorStop(0.35, 'rgba(26, 22, 18, 0.85)');
  grad.addColorStop(0.62, 'rgba(72, 66, 58, 0.42)');
  grad.addColorStop(1, 'rgba(72, 66, 58, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class EffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.tracers = [];
    this.particles = [];
    this.casings = [];
    this.decals = [];
    this.decalIndex = 0;
    this.lowGraphics = false;

    this.particleGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    this.casingGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.042, 6);
    this.casingGeo.rotateZ(Math.PI / 2);
    this.casingMat = new THREE.MeshStandardMaterial({
      color: 0xd9b04c,
      roughness: 0.28,
      metalness: 0.88,
    });

    this.decalTex = createBulletHoleTexture();
    this.decalGeo = new THREE.PlaneGeometry(0.18, 0.18);
    this.decalMat = new THREE.MeshBasicMaterial({
      map: this.decalTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    this.muzzleGeo = new THREE.SphereGeometry(0.16, 6, 6);
    this.muzzleMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffcc5c });
    this.dustMat = new THREE.MeshBasicMaterial({ color: 0xc2b29b, transparent: true, opacity: 0.78 });
    this.woodMat = new THREE.MeshBasicMaterial({ color: 0x9c6e42 });
    this.bloodMat = new THREE.MeshBasicMaterial({ color: 0xd93838 });

    // Pre-allocate bullet hole decal ring buffer
    for (let i = 0; i < MAX_DECALS; i++) {
      const m = new THREE.Mesh(this.decalGeo, this.decalMat);
      m.visible = false;
      this.scene.add(m);
      this.decals.push(m);
    }

    // Single pooled dynamic point light for muzzle flashes (High graphics)
    this.flashLight = new THREE.PointLight(0xffb85c, 0, 10, 2);
    this.flashTimer = 0;
    this.scene.add(this.flashLight);
  }

  setLowGraphics(low) {
    this.lowGraphics = low;
  }

  spawnTracer(start, end, color = 0xffd27a, duration = 0.085) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(start.x, start.y, start.z),
      new THREE.Vector3(end.x, end.y, end.z),
    ]);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, mat, geo, life: duration, maxLife: duration });
  }

  spawnMuzzleFlash(pos, isLocal = false) {
    const mat = this.lowGraphics ? this.muzzleMat : this.muzzleMat.clone();
    const mesh = new THREE.Mesh(this.muzzleGeo, mat);
    mesh.position.set(pos.x, pos.y, pos.z);
    const s = isLocal ? 0.92 : 1.18;
    mesh.scale.set(s, s, s);
    this.scene.add(mesh);
    this.tracers.push({
      line: mesh,
      mat: this.lowGraphics ? null : mat,
      geo: null,
      life: 0.048,
      maxLife: 0.048,
    });

    if (!this.lowGraphics) {
      this.flashLight.position.set(pos.x, pos.y, pos.z);
      this.flashLight.intensity = isLocal ? 4.2 : 2.6;
      this.flashTimer = 0.055;
    }
  }

  /**
   * Ejects a spinning brass shell casing from the weapon receiver (High graphics).
   */
  spawnShellCasing(pos, rightDir, upDir = { x: 0, y: 1, z: 0 }, weaponId = 'rifle') {
    if (this.lowGraphics) return;
    if (this.casings.length >= MAX_CASINGS) {
      const old = this.casings.shift();
      this.scene.remove(old.mesh);
    }
    const mesh = new THREE.Mesh(this.casingGeo, this.casingMat);
    mesh.position.set(pos.x, pos.y, pos.z);
    const scale = weaponId === 'shotgun' ? 1.55 : weaponId === 'sniper' ? 1.25 : 1.0;
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);

    const sideSpd = 1.6 + Math.random() * 1.1;
    const upSpd = 1.8 + Math.random() * 0.9;
    this.casings.push({
      mesh,
      vx: rightDir.x * sideSpd + (Math.random() - 0.5) * 0.5,
      vy: upDir.y * upSpd,
      vz: rightDir.z * sideSpd + (Math.random() - 0.5) * 0.5,
      rx: (Math.random() - 0.5) * 20,
      ry: (Math.random() - 0.5) * 20,
      rz: (Math.random() - 0.5) * 20,
      life: 2.2,
    });
  }

  spawnImpact(pos, normal, type = 'surface', surfaceMat = '') {
    if (type !== 'flesh' && normal) {
      const decal = this.decals[this.decalIndex % MAX_DECALS];
      this.decalIndex++;
      decal.position.set(
        pos.x + normal.x * 0.012,
        pos.y + normal.y * 0.012,
        pos.z + normal.z * 0.012
      );
      const target = decal.position.clone().add(new THREE.Vector3(normal.x, normal.y, normal.z));
      decal.lookAt(target);
      decal.rotation.z = Math.random() * Math.PI * 2;
      decal.visible = true;
    }

    const count = this.lowGraphics ? (type === 'flesh' ? 2 : 2) : (type === 'flesh' ? 7 : 6);
    const maxP = this.lowGraphics ? 40 : MAX_PARTICLES;

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= maxP) {
        const old = this.particles.shift();
        this.scene.remove(old.mesh);
      }
      let baseMat = this.dustMat;
      if (type === 'flesh') baseMat = this.bloodMat;
      else if (surfaceMat === 'crate') baseMat = Math.random() > 0.35 ? this.woodMat : this.dustMat;
      else if (surfaceMat.includes('container') || surfaceMat.includes('metal')) baseMat = Math.random() > 0.25 ? this.sparkMat : this.dustMat;
      else baseMat = Math.random() > 0.5 ? this.sparkMat : this.dustMat;

      const mesh = new THREE.Mesh(this.particleGeo, baseMat);
      mesh.position.set(pos.x, pos.y, pos.z);
      const speed = type === 'flesh' ? 2.5 + Math.random() * 3.5 : 2.2 + Math.random() * 4.4;
      const nx = normal ? normal.x : 0;
      const ny = normal ? normal.y : 1;
      const nz = normal ? normal.z : 0;
      const life = 0.2 + Math.random() * 0.25;
      const scale = type === 'flesh' ? 0.72 + Math.random() * 0.55 : 0.55 + Math.random() * 0.85;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (nx + (Math.random() - 0.5) * 1.4) * speed,
        vy: (ny + Math.random() * 0.9) * speed,
        vz: (nz + (Math.random() - 0.5) * 1.4) * speed,
        life,
        maxLife: life,
      });
    }
  }

  clearDecals() {
    for (const d of this.decals) d.visible = false;
    this.decalIndex = 0;
  }

  update(dt) {
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.flashLight.intensity = 0;
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.geo?.dispose();
        tr.mat?.dispose();
        this.tracers.splice(i, 1);
      } else if (tr.mat) {
        tr.mat.opacity = Math.max(0, tr.life / tr.maxLife);
      }
    }

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.casings.splice(i, 1);
        continue;
      }
      c.vy -= 14.5 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      c.mesh.rotation.z += c.rz * dt;
      if (c.mesh.position.y < 0.02) {
        c.mesh.position.y = 0.02;
        c.vy = Math.abs(c.vy) * 0.42;
        c.vx *= 0.65;
        c.vz *= 0.65;
        c.rx *= 0.55;
        c.ry *= 0.55;
        c.rz *= 0.55;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vy -= 14.0 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
      }
    }
  }

  dispose() {
    this.clearDecals();
    for (const d of this.decals) this.scene.remove(d);
    for (const c of this.casings) this.scene.remove(c.mesh);
    for (const tr of this.tracers) {
      this.scene.remove(tr.line);
      tr.geo?.dispose();
      tr.mat?.dispose();
    }
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particleGeo.dispose();
    this.casingGeo.dispose();
    this.casingMat.dispose();
    this.decalGeo.dispose();
    this.decalMat.dispose();
    this.decalTex.dispose();
    this.muzzleGeo.dispose();
    this.muzzleMat.dispose();
    this.sparkMat.dispose();
    this.dustMat.dispose();
    this.woodMat.dispose();
    this.bloodMat.dispose();
  }
}
