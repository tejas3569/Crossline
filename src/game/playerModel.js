import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildWeaponMesh } from './viewmodel.js';

function makeLimb(w, h, d, mat) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Clean articulated procedural soldier fallback if GLB fails to load.
 */
function createProceduralSoldier(accentColor) {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.78, metalness: 0.1 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x242a32, roughness: 0.65, metalness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45, metalness: 0.2 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd3a786, roughness: 0.85 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: accentColor, roughness: 0.2, metalness: 0.6, emissive: accentColor, emissiveIntensity: 0.35,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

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

  const torso = new THREE.Group();
  torso.position.y = 0.32;
  torso.add(makeLimb(0.46, 0.54, 0.27, bodyMat));
  const plate = makeLimb(0.42, 0.42, 0.31, vestMat);
  plate.position.y = 0.03;
  torso.add(plate);
  const shoulderStripe = makeLimb(0.50, 0.08, 0.29, accentMat);
  shoulderStripe.position.y = 0.22;
  torso.add(shoulderStripe);
  hips.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.42;
  headGroup.add(makeLimb(0.27, 0.28, 0.27, skinMat));
  const helmet = makeLimb(0.32, 0.17, 0.33, vestMat);
  helmet.position.y = 0.09;
  headGroup.add(helmet);
  const visor = makeLimb(0.25, 0.065, 0.06, visorMat);
  visor.position.set(0, 0.02, -0.14);
  headGroup.add(visor);
  torso.add(headGroup);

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

  const gun = buildWeaponMesh('rifle', false);
  gun.scale.setScalar(0.82);
  gun.position.set(-0.08, -0.12, -0.34);
  rightArmPivot.add(gun);
  torso.add(rightArmPivot);

  return {
    root,
    parts: { hips, torso, headGroup, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot, gun, bodyMat, vestMat },
  };
}

function makeNameTagSprite(text, team = 'red') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
  ctx.beginPath();
  ctx.roundRect(14, 12, 228, 40, 8);
  ctx.fill();

  ctx.strokeStyle = team === 'blue' ? '#3591ff' : '#ff4d5a';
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
  sprite.scale.set(1.32, 0.33, 1);
  sprite.position.set(0, 2.18, 0);
  sprite.renderOrder = 10;
  return { sprite, tex, mat };
}

/**
 * Rigged humanoid visual supporting:
 * - Native GLB animations: Idle, Walk, Run (speed-synced timeScale to prevent foot sliding!)
 * - Proper RightHand bone weapon attachment matching equipped weapon class
 * - Procedural bone layers: upper-body aim pitch (separated from legs), strafe lean,
 *   jump/airborne tuck, crouch knee/hip drop, shoot recoil, reload dip, hit flinch, and death collapse.
 */
export class PlayerVisual {
  constructor(entity, glbTemplate = null) {
    this.id = entity.id;
    this.name = entity.name;
    this.isBot = Boolean(entity.isBot);
    this.team = entity.team || (entity.isBot ? 'red' : 'blue');
    this.weaponId = entity.weapon || 'rifle';
    this.root = new THREE.Group();
    this.modelContainer = new THREE.Group();
    this.root.add(this.modelContainer);

    this.accentColor = this.team === 'blue' ? 0x3591ff : 0xff4d5a;
    this.mixer = null;
    this.actions = {};
    this.currentAction = null;
    this.currentActionName = 'idle';
    this.usesGLB = false;
    this.procedural = null;
    this.bones = {};
    this.glbMaterials = [];
    this.glbWeaponAnchor = null;
    this.glbWeaponMesh = null;
    this.glbScale = 1.0;

    this.animTime = Math.random() * 10;
    this.hitFlash = 0;
    this.hitFlinch = 0;
    this.shootTimer = 0;
    this.reloadAnim = 0;
    this.deathTimer = 0;
    this.alive = true;

    this.targetPos = new THREE.Vector3(entity.x || 0, entity.y || 0, entity.z || 0);
    this.targetYaw = entity.yaw || 0;
    this.targetPitch = entity.pitch || 0;
    this.targetCrouch = entity.crouching ? 1 : 0;
    this.targetOnGround = entity.onGround !== false;
    this.targetReloading = Boolean(entity.reloading);

    this.currentCrouch = this.targetCrouch;
    this.currentPitch = this.targetPitch;
    this.currentStrafeLean = 0;
    this.currentAirBlend = 0;
    this.smoothSpeed = 0;

    this.root.position.copy(this.targetPos);
    this.root.rotation.y = this.targetYaw;

    this.nameTag = makeNameTagSprite(entity.name || 'PLAYER', this.team);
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

  attachWeaponToHand(weaponId) {
    if (!this.glbWeaponAnchor) return;
    if (this.glbWeaponMesh) {
      this.glbWeaponAnchor.remove(this.glbWeaponMesh);
      this.glbWeaponMesh = null;
    }
    const mesh = buildWeaponMesh(weaponId, false);
    // Compute bone world scale so weapon keeps realistic size (~0.85m rifle)
    const invScale = 1 / Math.max(0.001, this.glbScale);
    const parentWorldScale = new THREE.Vector3();
    this.bones.rightHand?.getWorldScale(parentWorldScale);
    const boneScale = parentWorldScale.x > 0.001 ? 1 / parentWorldScale.x : invScale;

    mesh.scale.setScalar(0.86 * boneScale);
    // Orient gun barrel forward cleanly out of Mixamo RightHand grip
    mesh.position.set(0.02 * boneScale, 0.09 * boneScale, 0.06 * boneScale);
    mesh.rotation.set(Math.PI * 0.48, Math.PI, Math.PI * 0.08);
    mesh.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.glbWeaponAnchor.add(mesh);
    this.glbWeaponMesh = mesh;
  }

  setupGLB(glbTemplate) {
    try {
      const cloned = cloneSkeleton(glbTemplate.scene);
      const box = new THREE.Box3().setFromObject(cloned);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = size.y > 0.1 ? 1.8 / size.y : 1.0;
      this.glbScale = scale;
      cloned.scale.setScalar(scale);

      const scaledBox = new THREE.Box3().setFromObject(cloned);
      cloned.position.y -= scaledBox.min.y;
      if (glbTemplate.flipForward) {
        cloned.rotation.y = Math.PI;
      }

      // Collect Mixamo humanoid bones for upper-body aiming, crouch, jump, and hand weapon mount
      this.bones = {};
      cloned.traverse((obj) => {
        if (obj.isBone) {
          const n = obj.name.toLowerCase();
          if (n.endsWith('hips')) this.bones.hips = obj;
          else if (n.endsWith('spine1')) this.bones.spine1 = obj;
          else if (n.endsWith('spine2')) this.bones.spine2 = obj;
          else if (n.endsWith('head')) this.bones.head = obj;
          else if (n.endsWith('righthand')) this.bones.rightHand = obj;
          else if (n.endsWith('rightarm')) this.bones.rightArm = obj;
          else if (n.endsWith('leftupleg')) this.bones.leftUpLeg = obj;
          else if (n.endsWith('rightupleg')) this.bones.rightUpLeg = obj;
          else if (n.endsWith('leftleg')) this.bones.leftLeg = obj;
          else if (n.endsWith('rightleg')) this.bones.rightLeg = obj;
        }
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material) {
            obj.material = obj.material.clone();
            this.glbMaterials.push(obj.material);
          }
        }
      });

      this.modelContainer.add(cloned);
      this.glbRoot = cloned;
      this.usesGLB = true;

      if (glbTemplate.animations && glbTemplate.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(cloned);
        const mapClip = (keywords) =>
          glbTemplate.animations.find((c) => {
            const n = c.name.toLowerCase();
            return keywords.some((k) => n === k || n.includes(k));
          });

        const idleClip = mapClip(['idle']) || glbTemplate.animations[0];
        const walkClip = mapClip(['walk']) || idleClip;
        const runClip = mapClip(['run', 'sprint']) || walkClip;
        const shootClip = mapClip(['shoot', 'fire', 'attack']) || null;
        const deathClip = mapClip(['death', 'die', 'dead']) || null;

        this.actions.idle = this.mixer.clipAction(idleClip);
        this.actions.walk = this.mixer.clipAction(walkClip);
        this.actions.run = this.mixer.clipAction(runClip);
        if (shootClip) {
          this.actions.shoot = this.mixer.clipAction(shootClip);
          this.actions.shoot.setLoop(THREE.LoopOnce, 1);
        }
        if (deathClip) {
          this.actions.death = this.mixer.clipAction(deathClip);
          this.actions.death.setLoop(THREE.LoopOnce, 1);
          this.actions.death.clampWhenFinished = true;
        }

        // Start initial idle at full weight immediately so cloned models never flash in TPose
        this.actions.idle.reset().setEffectiveWeight(1).play();
        this.currentAction = this.actions.idle;
        this.currentActionName = 'idle';
        this.mixer.update(0.016);
      }

      // Mount weapon directly onto the real RightHand bone (fallback to modelContainer only if missing)
      cloned.updateMatrixWorld(true);
      if (this.bones.rightHand) {
        this.glbWeaponAnchor = new THREE.Group();
        this.bones.rightHand.add(this.glbWeaponAnchor);
        this.attachWeaponToHand(this.weaponId);
      }

      // Subtle grounded team ring for instant Blue vs Red readability
      const beacon = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.032, 6, 20),
        new THREE.MeshBasicMaterial({ color: this.accentColor, transparent: true, opacity: 0.78 })
      );
      beacon.rotation.x = Math.PI / 2;
      beacon.position.y = 0.035;
      this.root.add(beacon);
    } catch (err) {
      console.warn('GLB setup failed, falling back to procedural soldier:', err);
      this.setupProcedural();
    }
  }

  playAction(name) {
    const next = this.actions[name];
    if (!next || this.currentActionName === name) return;
    if (this.currentAction) this.currentAction.fadeOut(0.18);
    next.reset().setEffectiveWeight(1).fadeIn(0.18).play();
    this.currentAction = next;
    this.currentActionName = name;
  }

  triggerShoot() {
    this.shootTimer = 0.2;
    if (this.usesGLB && this.actions.shoot && this.alive) {
      this.actions.shoot.reset().setEffectiveWeight(1).play();
    }
  }

  triggerHitFlash() {
    this.hitFlash = 0.14;
    this.hitFlinch = 1.0;
  }

  setState(s) {
    const wasAlive = this.alive;
    this.alive = s.hp > 0 && !s.dead && s.alive !== false;
    this.targetPos.set(s.x, s.y, s.z);
    this.targetYaw = s.yaw || 0;
    this.targetPitch = s.pitch || 0;
    this.targetCrouch = s.crouching ? 1 : 0;
    this.targetOnGround = s.onGround !== false;
    this.targetReloading = Boolean(s.reloading);

    if (s.weapon && s.weapon !== this.weaponId) {
      this.weaponId = s.weapon;
      if (this.usesGLB && this.glbWeaponAnchor) {
        this.attachWeaponToHand(this.weaponId);
      }
    }

    if (wasAlive && !this.alive) {
      this.deathTimer = 0;
      this.nameTag.sprite.visible = false;
      if (this.usesGLB && this.actions.death) {
        this.playAction('death');
      }
    } else if (!wasAlive && this.alive) {
      this.deathTimer = 0;
      this.modelContainer.rotation.set(0, 0, 0);
      this.modelContainer.position.set(0, 0, 0);
      this.nameTag.sprite.visible = true;
      this.root.position.copy(this.targetPos);
      if (this.usesGLB) this.playAction('idle');
    }
  }

  update(dt) {
    const prevX = this.root.position.x;
    const prevZ = this.root.position.z;
    const lerpF = Math.min(1, dt * 14);
    this.root.position.lerp(this.targetPos, lerpF);

    // Shortest-angle yaw interpolation
    let dyaw = this.targetYaw - this.root.rotation.y;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    this.root.rotation.y += dyaw * Math.min(1, dt * 16);

    const vx = (this.root.position.x - prevX) / Math.max(dt, 1e-4);
    const vz = (this.root.position.z - prevZ) / Math.max(dt, 1e-4);
    const rawSpeed = Math.hypot(vx, vz);
    this.smoothSpeed += (rawSpeed - this.smoothSpeed) * Math.min(1, dt * 10);

    // Velocity in local character frame for strafe lean (prevents skating look!)
    const sinY = Math.sin(this.root.rotation.y);
    const cosY = Math.cos(this.root.rotation.y);
    const localRight = vx * cosY - vz * sinY;
    const targetLean = Math.max(-0.14, Math.min(0.14, -localRight * 0.018));
    this.currentStrafeLean += (targetLean - this.currentStrafeLean) * Math.min(1, dt * 10);

    this.currentCrouch += (this.targetCrouch - this.currentCrouch) * Math.min(1, dt * 12);
    this.currentPitch += (this.targetPitch - this.currentPitch) * Math.min(1, dt * 14);
    this.currentAirBlend += ((this.targetOnGround ? 0 : 1) - this.currentAirBlend) * Math.min(1, dt * 12);

    if (this.shootTimer > 0) this.shootTimer = Math.max(0, this.shootTimer - dt);
    if (this.hitFlinch > 0) this.hitFlinch = Math.max(0, this.hitFlinch - dt * 5.2);
    const targetReload = this.targetReloading ? 1 : 0;
    this.reloadAnim += (targetReload - this.reloadAnim) * Math.min(1, dt * 10);

    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      const em = this.hitFlash > 0 ? 0xff6b6b : 0x000000;
      if (this.procedural) {
        this.procedural.parts.bodyMat.emissive.setHex(em);
        this.procedural.parts.vestMat.emissive.setHex(em);
      }
      for (const m of this.glbMaterials) {
        if (m.emissive) m.emissive.setHex(em);
      }
    }

    // ---- Death collapse animation ----
    if (!this.alive) {
      this.deathTimer += dt;
      if (this.usesGLB && this.actions.death) {
        this.mixer?.update(dt);
      } else {
        const t = Math.min(1, this.deathTimer * 3.6);
        const ease = 1 - Math.pow(1 - t, 3);
        this.modelContainer.rotation.x = ease * (Math.PI * 0.48);
        this.modelContainer.rotation.z = ease * 0.16;
        this.modelContainer.position.y = ease * 0.14;
      }
      this.root.visible = this.deathTimer < 2.6;
      return;
    }

    this.root.visible = true;
    this.modelContainer.rotation.z = this.currentStrafeLean;
    this.modelContainer.rotation.x = 0;

    if (this.usesGLB && this.mixer) {
      // Smooth locomotion selection + speed-synced timeScale so feet NEVER slide!
      if (!this.targetOnGround) {
        this.playAction('idle');
        if (this.currentAction) this.currentAction.timeScale = 0.6;
      } else if (this.smoothSpeed > 5.0) {
        this.playAction('run');
        if (this.currentAction) this.currentAction.timeScale = Math.max(0.65, Math.min(1.8, this.smoothSpeed / 5.4));
      } else if (this.smoothSpeed > 0.65) {
        this.playAction('walk');
        if (this.currentAction) this.currentAction.timeScale = Math.max(0.55, Math.min(1.75, this.smoothSpeed / 2.2));
      } else {
        this.playAction('idle');
        if (this.currentAction) this.currentAction.timeScale = 1.0;
      }

      this.mixer.update(dt);

      // Procedural crouch drop + knee bend (no ugly uniform squash!)
      if (this.bones.hips && this.currentCrouch > 0.01) {
        this.bones.hips.position.y -= this.currentCrouch * 32; // Mixamo cm-space rig offset
      }
      if (this.bones.leftUpLeg && this.currentCrouch > 0.01) {
        this.bones.leftUpLeg.rotation.x += this.currentCrouch * 0.65;
        this.bones.rightUpLeg.rotation.x += this.currentCrouch * 0.65;
        this.bones.leftLeg.rotation.x -= this.currentCrouch * 0.9;
        this.bones.rightLeg.rotation.x -= this.currentCrouch * 0.9;
      }

      // Jump airborne leg tuck
      if (this.currentAirBlend > 0.02 && this.bones.leftUpLeg) {
        this.bones.leftUpLeg.rotation.x += this.currentAirBlend * 0.42;
        this.bones.rightUpLeg.rotation.x += this.currentAirBlend * 0.18;
        this.bones.leftLeg.rotation.x -= this.currentAirBlend * 0.58;
        this.bones.rightLeg.rotation.x -= this.currentAirBlend * 0.35;
      }

      // Upper-body aiming separation (pitch, recoil kick, reload dip, hit flinch)
      const recoilKick = this.shootTimer > 0 ? (this.shootTimer / 0.2) * 0.16 : 0;
      const flinchX = this.hitFlinch * 0.22;
      const flinchZ = this.hitFlinch * 0.12;
      const reloadDip = this.reloadAnim * 0.28;

      if (this.bones.spine2) {
        this.bones.spine2.rotation.x += this.currentPitch * 0.42 - recoilKick - flinchX + reloadDip;
        this.bones.spine2.rotation.z += flinchZ;
      }
      if (this.bones.head) {
        this.bones.head.rotation.x += this.currentPitch * 0.35 - recoilKick * 0.4;
      }
      if (this.bones.rightArm && this.glbWeaponAnchor) {
        // Subtle weapon kickback in hand bone on fire / reload tilt
        this.glbWeaponAnchor.rotation.z = Math.PI * 0.08 + this.reloadAnim * 0.55;
        this.bones.rightArm.rotation.x -= recoilKick * 0.7;
      }

      // Keep nametag aligned smoothly when crouching
      this.nameTag.sprite.position.y = 2.18 - this.currentCrouch * 0.52;
    } else if (this.procedural) {
      this.animTime += dt * (2.5 + Math.min(10, this.smoothSpeed * 1.1));
      const p = this.procedural.parts;
      p.hips.position.y = 0.88 - this.currentCrouch * 0.34;
      const swing = this.smoothSpeed > 0.6 && this.targetOnGround
        ? Math.sin(this.animTime) * Math.min(0.65, this.smoothSpeed * 0.085)
        : this.currentAirBlend * 0.35;
      p.leftLegPivot.rotation.x = swing;
      p.rightLegPivot.rotation.x = -swing;
      p.torso.rotation.x = this.currentCrouch * 0.2 + this.currentPitch * 0.45 - this.hitFlinch * 0.22 + this.reloadAnim * 0.25;
      p.rightArmPivot.rotation.x = this.shootTimer > 0 ? 0.22 : Math.sin(this.animTime * 0.5) * 0.03;
      this.nameTag.sprite.position.y = 2.18 - this.currentCrouch * 0.52;
    }
  }

  getMuzzleWorldPos(out = new THREE.Vector3()) {
    if (this.glbWeaponMesh) {
      const localMuzzle = this.glbWeaponMesh.userData.muzzleLocal;
      if (localMuzzle) {
        out.copy(localMuzzle);
        this.glbWeaponMesh.localToWorld(out);
        return out;
      }
    }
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
