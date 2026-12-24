import * as THREE from 'three';

const MAX_DECALS = 48;
const MAX_PARTICLES = 140;

export class EffectsManager {
  constructor(scene) {
    this.scene = scene;
    this.tracers = [];
    this.particles = [];
    this.decals = [];
    this.decalIndex = 0;
    this.lowGraphics = false;

    this.particleGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    this.decalGeo = new THREE.CircleGeometry(0.085, 8);
    this.decalMat = new THREE.MeshBasicMaterial({
      color: 0x161616,
      transparent: true,
      opacity: 0.78,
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
    this.tracerMats = new Map();
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffcb66 });
    this.dustMat = new THREE.MeshBasicMaterial({ color: 0xc2b29b, transparent: true, opacity: 0.75 });
    this.bloodMat = new THREE.MeshBasicMaterial({ color: 0xd93838 });

    // Pre-allocate decal ring buffer
    for (let i = 0; i < MAX_DECALS; i++) {
      const m = new THREE.Mesh(this.decalGeo, this.decalMat);
      m.visible = false;
      this.scene.add(m);
      this.decals.push(m);
    }

    // Muzzle light (single pooled point light for local & nearby flashes)
    this.flashLight = new THREE.PointLight(0xffb85c, 0, 9, 2);
    this.flashTimer = 0;
    this.scene.add(this.flashLight);
  }

  setLowGraphics(low) {
    this.lowGraphics = low;
  }

  spawnTracer(start, end, color = 0xffd27a, duration = 0.07) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(start.x, start.y, start.z),
      new THREE.Vector3(end.x, end.y, end.z),
    ]);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, mat, geo, life: duration, maxLife: duration });
  }

  spawnMuzzleFlash(pos, isLocal = false) {
    // Reuse shared muzzle material on low graphics to avoid shader/material churn
    const mat = this.lowGraphics ? this.muzzleMat : this.muzzleMat.clone();
    const mesh = new THREE.Mesh(this.muzzleGeo, mat);
    mesh.position.set(pos.x, pos.y, pos.z);
    const s = isLocal ? 0.9 : 1.15;
    mesh.scale.set(s, s, s);
    this.scene.add(mesh);
    this.tracers.push({
      line: mesh,
      mat: this.lowGraphics ? null : mat,
      geo: null,
      life: 0.045,
      maxLife: 0.045,
    });

    if (!this.lowGraphics) {
      this.flashLight.position.set(pos.x, pos.y, pos.z);
      this.flashLight.intensity = isLocal ? 3.5 : 2.2;
      this.flashTimer = 0.05;
    }
  }

  spawnImpact(pos, normal, type = 'surface') {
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

    const count = this.lowGraphics ? (type === 'flesh' ? 2 : 2) : (type === 'flesh' ? 6 : 5);
    const maxP = this.lowGraphics ? 40 : MAX_PARTICLES;
    const baseMat = type === 'flesh' ? this.bloodMat : (Math.random() > 0.35 ? this.sparkMat : this.dustMat);

    for (let i = 0; i < count; i++) {
      if (this.particles.length >= maxP) {
        const old = this.particles.shift();
        this.scene.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(this.particleGeo, baseMat);
      mesh.position.set(pos.x, pos.y, pos.z);
      const speed = type === 'flesh' ? 2.5 + Math.random() * 3.5 : 2.2 + Math.random() * 4.2;
      const nx = normal ? normal.x : 0;
      const ny = normal ? normal.y : 1;
      const nz = normal ? normal.z : 0;
      const vx = (nx + (Math.random() - 0.5) * 1.4) * speed;
      const vy = (ny + Math.random() * 0.9) * speed;
      const vz = (nz + (Math.random() - 0.5) * 1.4) * speed;
      const life = 0.18 + Math.random() * 0.24;
      const scale = type === 'flesh' ? 0.75 + Math.random() * 0.6 : 0.6 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.particles.push({ mesh, vx, vy, vz, life, maxLife: life });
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
        const s = Math.max(0.05, p.life / p.maxLife);
        p.mesh.scale.setScalar(s);
      }
    }
  }

  dispose() {
    this.clearDecals();
    for (const d of this.decals) this.scene.remove(d);
    for (const tr of this.tracers) {
      this.scene.remove(tr.line);
      tr.geo?.dispose();
      tr.mat?.dispose();
    }
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particleGeo.dispose();
    this.decalGeo.dispose();
    this.decalMat.dispose();
    this.muzzleGeo.dispose();
    this.muzzleMat.dispose();
    this.sparkMat.dispose();
    this.dustMat.dispose();
    this.bloodMat.dispose();
  }
}
