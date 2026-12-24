import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

function makeLimb(w, h, d, mat) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Clean articulated procedural soldier fallback with idle, run, shoot, and death poses.
 */
function createProceduralSoldier(accentColor) {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.78, metalness: 0.1 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x242a32, roughness: 0.65, metalness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45, metalness: 0.2 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd3a786, roughness: 0.85 });
  const visorMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.2, metalness: 0.6, emissive: accentColor, emissiveIntensity: 0.35 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.38, metalness: 0.78 });

  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  // Legs
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0, 0);
  const leftLeg = makeLimb(0.18, 0.82, 0.19, bodyMat);
  leftLeg.position.y = -0.41;
  leftLegPivot.add(leftLeg);
  const leftBoot = makeLimb(0.19, 0.16, 0.26, vestMat);
  leftBoot.position.set(0, -0.78, -0.04);
  leftLegPivot.add(leftBoot);
  hips.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0, 0);
  const rightLeg = makeLimb(0.18, 0.82, 0.19, bodyMat);
  rightLeg.position.y = -0.41;
  rightLegPivot.add(rightLeg);
  const rightBoot = makeLimb(0.19, 0.16, 0.26, vestMat);
  rightBoot.position.set(0, -0.78, -0.04);
  rightLegPivot.add(rightBoot);
  hips.add(rightLegPivot);

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.32;
  const chest = makeLimb(0.46, 0.54, 0.27, bodyMat);
  torso.add(chest);
  const plate = makeLimb(0.42, 0.42, 0.31, vestMat);
  plate.position.y = 0.03;
  torso.add(plate);
  const shoulderStripe = makeLimb(0.50, 0.08, 0.29, accentMat);
  shoulderStripe.position.y = 0.22;
  torso.add(shoulderStripe);
  hips.add(torso);

  // Head + tactical helmet + glowing visor for instant enemy readability
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.42;
  const head = makeLimb(0.27, 0.28, 0.27, skinMat);
  headGroup.add(head);
  const helmet = makeLimb(0.32, 0.17, 0.33, vestMat);
  helmet.position.y = 0.09;
  headGroup.add(helmet);
  const visor = makeLimb(0.25, 0.065, 0.06, visorMat);
  visor.position.set(0, 0.02, -0.14);
  headGroup.add(visor);
  torso.add(headGroup);

  // Arms + weapon
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.31, 0.18, 0);
  const leftArm = makeLimb(0.14, 0.48, 0.15, bodyMat);
  leftArm.position.set(0, -0.16, -0.12);
  leftArm.rotation.x = Math.PI * 0.36;
  leftArmPivot.add(leftArm);
  torso.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.31, 0.18, 0);
  const rightArm = makeLimb(0.14, 0.48, 0.15, bodyMat);
  rightArm.position.set(0, -0.14, -0.16);
  rightArm.rotation.x = Math.PI * 0.44;
  rightArmPivot.add(rightArm);

  const gun = makeLimb(0.065, 0.09, 0.68, gunMat);
  gun.position.set(-0.08, -0.12, -0.46);
  rightArmPivot.add(gun);
  torso.add(rightArmPivot);

  return {
    root,
    parts: { hips, torso, headGroup, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot, gun, bodyMat, vestMat },
    materials: [bodyMat, vestMat, accentMat, skinMat, visorMat, gunMat],
  };
}

function makeNameTagSprite(text, isBot = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(12, 16, 22, 0.72)';
  ctx.beginPath();
  ctx.roundRect(14, 12, 228, 40, 8);
  ctx.fill();

  ctx.strokeStyle = isBot ? '#ff9f43' : '#ff5252';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = '700 26px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f5f7';
  ctx.fillText(text.slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.34, 1);
  sprite.position.set(0, 2.22, 0);
  sprite.renderOrder = 10;
  return { sprite, tex, mat };
}

export class PlayerVisual {
  constructor(entity, glbTemplate = null) {
    this.id = entity.id;
    this.name = entity.name;
    this.isBot = Boolean(entity.isBot);
    this.team = entity.team || (entity.isBot ? 'red' : 'blue');
    this.root = new THREE.Group();
    this.modelContainer = new THREE.Group();
    this.root.add(this.modelContainer);

    this.accentColor = this.team === 'blue' ? 0x3591ff : 0xff4d5a;
    this.mixer = null;
    this.actions = {};
    this.currentAction = null;
    this.usesGLB = false;
    this.procedural = null;

    this.animTime = Math.random() * 10;
    this.hitFlash = 0;
    this.shootTimer = 0;
    this.deathTimer = 0;
    this.alive = true;

    this.targetPos = new THREE.Vector3(entity.x, entity.y, entity.z);
    this.targetYaw = entity.yaw || 0;
    this.targetCrouch = entity.crouching ? 1 : 0;
    this.currentCrouch = this.targetCrouch;
    this.root.position.copy(this.targetPos);
    this.root.rotation.y = this.targetYaw;

    // Name tag above head
    this.nameTag = makeNameTagSprite(entity.name || 'PLAYER', this.isBot);
    this.root.add(this.nameTag.sprite);

    if (glbTemplate) {
      this.setupGLB(glbTemplate);
    } else {
      this.setupProcedural();
    }
  }

  setupProcedural() {
    this.usesGLB = false;
    this.procedural = createProceduralSoldier(this.accentColor);
    this.modelContainer.add(this.procedural.root);
  }

  setupGLB(glbTemplate) {
    try {
      const cloned = cloneSkeleton(glbTemplate.scene);
      // Auto-scale to ~1.8m human height
      const box = new THREE.Box3().setFromObject(cloned);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = size.y > 0.1 ? 1.8 / size.y : 1.0;
      cloned.scale.setScalar(scale);

      // Recompute bottom offset so feet rest cleanly on y=0
      const scaledBox = new THREE.Box3().setFromObject(cloned);
      cloned.position.y -= scaledBox.min.y;
      // Quaternius/standard GLB soldiers usually face +Z; rotate so forward matches -Z
      if (glbTemplate.flipForward) {
        cloned.rotation.y = Math.PI;
      }

      cloned.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material) {
            obj.material = obj.material.clone();
            if (!this.glbMaterials) this.glbMaterials = [];
            this.glbMaterials.push(obj.material);
          }
        }
      });

      // Attach a tactical weapon prop aligned along the soldier's aim direction (-Z)
      const propMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.35, metalness: 0.82 });
      const propAccent = new THREE.MeshStandardMaterial({ color: this.accentColor, roughness: 0.4, metalness: 0.3 });
      const rifleProp = new THREE.Group();
      rifleProp.position.set(0.24, 1.24, -0.32);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.72), propMat);
      rifleProp.add(body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.32, 8), propMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.015, -0.45);
      rifleProp.add(barrel);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.025, 0.14), propAccent);
      band.position.set(0, 0.02, -0.08);
      rifleProp.add(band);
      this.glbRifleProp = rifleProp;
      this.modelContainer.add(rifleProp);

      this.modelContainer.add(cloned);
      this.glbRoot = cloned;
      this.usesGLB = true;

      if (glbTemplate.animations && glbTemplate.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(cloned);
        const mapClip = (keywords) =>
          glbTemplate.animations.find((c) => {
            const n = c.name.toLowerCase();
            return keywords.some((k) => n.includes(k));
          });

        const idleClip = mapClip(['idle']) || glbTemplate.animations[0];
        const runClip = mapClip(['run', 'sprint', 'walk']) || idleClip;
        const shootClip = mapClip(['shoot', 'fire', 'attack', 'punch']) || null;
        const deathClip = mapClip(['death', 'die', 'dead', 'knock']) || null;

        this.actions.idle = this.mixer.clipAction(idleClip);
        this.actions.run = this.mixer.clipAction(runClip);
        if (shootClip) {
          this.actions.shoot = this.mixer.clipAction(shootClip);
          this.actions.shoot.setLoop(THREE.LoopOnce, 1);
          this.actions.shoot.clampWhenFinished = false;
        }
        if (deathClip) {
          this.actions.death = this.mixer.clipAction(deathClip);
          this.actions.death.setLoop(THREE.LoopOnce, 1);
          this.actions.death.clampWhenFinished = true;
        }
        // Start initial idle at full weight immediately so cloned models never flash in TPose
        this.actions.idle.reset().setEffectiveWeight(1).play();
        this.currentAction = this.actions.idle;
        this.mixer.update(0.016);
      }

      // Add subtle shoulder beacon ring so enemies pop clearly against textured maps
      const beacon = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.03, 6, 16),
        new THREE.MeshBasicMaterial({ color: this.accentColor, transparent: true, opacity: 0.72 })
      );
      beacon.rotation.x = Math.PI / 2;
      beacon.position.y = 0.05;
      this.root.add(beacon);
    } catch (err) {
      console.warn('GLB setup failed, falling back to procedural soldier:', err);
      this.setupProcedural();
    }
  }

  playAction(name) {
    const next = this.actions[name];
    if (!next || this.currentAction === next) return;
    if (this.currentAction) this.currentAction.fadeOut(0.14);
    next.reset().setEffectiveWeight(1).fadeIn(0.14).play();
    this.currentAction = next;
  }

  triggerShoot() {
    this.shootTimer = 0.22;
    if (this.usesGLB && this.actions.shoot && this.alive) {
      this.actions.shoot.reset().setEffectiveWeight(1).play();
    }
  }

  triggerHitFlash() {
    this.hitFlash = 0.12;
  }

  setState(s) {
    const wasAlive = this.alive;
    this.alive = s.hp > 0 && !s.dead;
    this.targetPos.set(s.x, s.y, s.z);
    this.targetYaw = s.yaw || 0;
    this.targetCrouch = s.crouching ? 1 : 0;

    if (wasAlive && !this.alive) {
      this.deathTimer = 0;
      this.nameTag.sprite.visible = false;
      if (this.usesGLB && this.actions.death) {
        this.playAction('death');
      }
    } else if (!wasAlive && this.alive) {
      this.deathTimer = 0;
      this.modelContainer.rotation.set(0, 0, 0);
      this.modelContainer.position.y = 0;
      this.nameTag.sprite.visible = true;
      this.root.position.copy(this.targetPos);
      if (this.usesGLB) this.playAction('idle');
    }
  }

  update(dt) {
    // Smooth interpolation toward server/sim target
    const prevX = this.root.position.x;
    const prevZ = this.root.position.z;
    const lerpF = Math.min(1, dt * 14);
    this.root.position.lerp(this.targetPos, lerpF);

    // Shortest-angle yaw interpolation
    let dyaw = this.targetYaw - this.root.rotation.y;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    this.root.rotation.y += dyaw * Math.min(1, dt * 16);

    const speed = Math.hypot(this.root.position.x - prevX, this.root.position.z - prevZ) / Math.max(dt, 1e-4);
    this.currentCrouch += (this.targetCrouch - this.currentCrouch) * Math.min(1, dt * 12);

    if (this.shootTimer > 0) this.shootTimer = Math.max(0, this.shootTimer - dt);

    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      const em = this.hitFlash > 0 ? 0xff6b6b : 0x000000;
      if (this.procedural) {
        this.procedural.parts.bodyMat.emissive.setHex(em);
        this.procedural.parts.vestMat.emissive.setHex(em);
      }
      if (this.glbMaterials) {
        for (const m of this.glbMaterials) {
          if (m.emissive) m.emissive.setHex(em);
        }
      }
    }

    if (!this.alive) {
      this.deathTimer += dt;
      if (this.usesGLB && this.actions.death) {
        this.mixer?.update(dt);
      } else {
        // Smooth procedural collapse when no dedicated death animation clip exists
        const t = Math.min(1, this.deathTimer * 3.8);
        const ease = 1 - Math.pow(1 - t, 3);
        this.modelContainer.rotation.x = ease * (Math.PI * 0.48);
        this.modelContainer.position.y = ease * 0.18;
      }
      this.root.visible = this.deathTimer < 2.6;
      return;
    }

    this.root.visible = true;
    this.modelContainer.rotation.x = this.shootTimer > 0 && !this.actions.shoot ? -this.shootTimer * 0.45 : 0;

    if (this.usesGLB && this.mixer) {
      this.mixer.update(dt);
      const scaleY = 1 - this.currentCrouch * 0.28;
      this.modelContainer.scale.set(1, scaleY, 1);
      if (this.glbRifleProp) {
        this.glbRifleProp.position.z = this.shootTimer > 0 ? -0.24 : -0.32;
        this.glbRifleProp.rotation.x = this.shootTimer > 0 ? 0.18 : 0;
      }
      if (this.shootTimer <= 0 || !this.actions.shoot) {
        this.playAction(speed > 1.2 ? 'run' : 'idle');
      }
    } else if (this.procedural) {
      this.animTime += dt * (2.5 + Math.min(10, speed * 1.1));
      const p = this.procedural.parts;
      p.hips.position.y = 0.88 - this.currentCrouch * 0.34;
      const swing = speed > 0.6 ? Math.sin(this.animTime) * Math.min(0.65, speed * 0.085) : 0;
      p.leftLegPivot.rotation.x = swing;
      p.rightLegPivot.rotation.x = -swing;
      p.torso.rotation.x = this.currentCrouch * 0.2 + (speed > 2 ? 0.08 : 0);
      p.rightArmPivot.rotation.x = this.shootTimer > 0 ? 0.22 : Math.sin(this.animTime * 0.5) * 0.03;
      p.gun.position.z = this.shootTimer > 0 ? -0.38 : -0.46;
    }
  }

  getMuzzleWorldPos(out = new THREE.Vector3()) {
    out.set(0.25, 1.32 - this.currentCrouch * 0.42, -0.78);
    out.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.root.rotation.y);
    out.add(this.root.position);
    return out;
  }

  dispose() {
    this.nameTag.tex.dispose();
    this.nameTag.mat.dispose();
    this.root.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
  }
}
