import * as THREE from 'three';

function createSeededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTexture(size, drawFn, repeatX = 1, repeatY = 1, isColor = true) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNoisePatch(ctx, size, baseRGB, variance, seed, grain = 2) {
  const rand = createSeededRand(seed);
  ctx.fillStyle = `rgb(${baseRGB[0]}, ${baseRGB[1]}, ${baseRGB[2]})`;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += grain) {
    for (let x = 0; x < size; x += grain) {
      const n = (rand() - 0.5) * 2 * variance;
      const r = Math.max(0, Math.min(255, Math.round(baseRGB[0] + n)));
      const g = Math.max(0, Math.min(255, Math.round(baseRGB[1] + n)));
      const b = Math.max(0, Math.min(255, Math.round(baseRGB[2] + n)));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, grain, grain);
    }
  }
}

export class MaterialLibrary {
  constructor() {
    this.textures = new Map();
    this.materials = new Map();
    this.externalMaps = new Map();
    this.maxAnisotropy = 4;
    this.buildProceduralDefaults();
  }

  setAnisotropy(val) {
    this.maxAnisotropy = val;
    for (const tex of this.textures.values()) {
      tex.anisotropy = val;
      tex.needsUpdate = true;
    }
  }

  registerLoadedTextures(mapObj) {
    // mapObj: { sand?: { map, normalMap, roughnessMap }, concrete?: ..., crate?: ..., metal?: ... }
    for (const [key, set] of Object.entries(mapObj)) {
      if (!set) continue;
      this.externalMaps.set(key, set);
      const targetMat = this.materials.get(key);
      if (targetMat && set.map) {
        set.map.colorSpace = THREE.SRGBColorSpace;
        set.map.wrapS = THREE.RepeatWrapping;
        set.map.wrapT = THREE.RepeatWrapping;
        set.map.anisotropy = this.maxAnisotropy;
        targetMat.map = set.map;
        if (key === 'sand') targetMat.color.setHex(0xc8a97e);
        else if (key === 'concrete') targetMat.color.setHex(0xcfc8bc);
        else if (key === 'concreteFloor') targetMat.color.setHex(0x9ca4ad);
        else targetMat.color.setHex(0xffffff);
        if (set.normalMap) {
          set.normalMap.wrapS = THREE.RepeatWrapping;
          set.normalMap.wrapT = THREE.RepeatWrapping;
          targetMat.normalMap = set.normalMap;
          targetMat.normalScale.set(0.75, 0.75);
        }
        if (set.roughnessMap) {
          set.roughnessMap.wrapS = THREE.RepeatWrapping;
          set.roughnessMap.wrapT = THREE.RepeatWrapping;
          targetMat.roughnessMap = set.roughnessMap;
          targetMat.roughness = key === 'sand' ? 0.96 : 1.0;
        }
        targetMat.needsUpdate = true;
      }
      // Apply corrugated iron PBR maps to shipping containers & metal ramps
      if (key === 'iron' && set.map) {
        const ironVariants = [
          { name: 'containerOrange', color: 0xcf6a38, rough: 0.56, metal: 0.42 },
          { name: 'containerBlue', color: 0x3b6d8f, rough: 0.56, metal: 0.42 },
          { name: 'metal', color: 0x9aa4ae, rough: 0.48, metal: 0.65 },
          { name: 'metalDark', color: 0x4b545e, rough: 0.5, metal: 0.7 },
        ];
        for (const v of ironVariants) {
          const mat = this.materials.get(v.name);
          if (!mat) continue;
          mat.map = set.map;
          mat.color.setHex(v.color);
          mat.metalness = v.metal;
          if (set.normalMap) {
            mat.normalMap = set.normalMap;
            mat.normalScale.set(0.85, 0.85);
          }
          if (set.roughnessMap) {
            mat.roughnessMap = set.roughnessMap;
            mat.roughness = v.rough;
          }
          mat.needsUpdate = true;
        }
      }
      // Apply wood planks PBR maps (albedo + normal + roughness) to tactical crates
      if (key === 'wood' && set.map) {
        const mat = this.materials.get('crate');
        if (mat) {
          mat.map = set.map;
          mat.color.setHex(0xd4b28a);
          if (set.normalMap) {
            mat.normalMap = set.normalMap;
            mat.normalScale.set(0.85, 0.85);
          }
          if (set.roughnessMap) {
            mat.roughnessMap = set.roughnessMap;
            mat.roughness = 1.0;
          }
          mat.needsUpdate = true;
        }
      }
      // Also apply concrete maps to wall / concreteDark / concreteFloor with tint
      if (key === 'concrete' && set.map) {
        const variants = [
          { name: 'concreteDark', color: 0x767d85, rough: 0.9 },
          { name: 'wall', color: 0xc8bcaa, rough: 0.92 },
          { name: 'wallDark', color: 0x5c646d, rough: 0.88 },
        ];
        for (const v of variants) {
          const mat = this.materials.get(v.name);
          if (!mat) continue;
          mat.map = set.map;
          mat.color.setHex(v.color);
          if (set.normalMap) {
            mat.normalMap = set.normalMap;
            mat.normalScale.set(0.55, 0.55);
          }
          if (set.roughnessMap) {
            mat.roughnessMap = set.roughnessMap;
            mat.roughness = v.rough;
          }
          mat.needsUpdate = true;
        }
      }
    }
  }

  buildProceduralDefaults() {
    // 1. Concrete panels
    const concreteTex = makeCanvasTexture(256, (ctx, s) => {
      createNoisePatch(ctx, s, [168, 166, 160], 14, 11, 2);
      ctx.strokeStyle = 'rgba(70,68,64,0.35)';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, s - 4, s - 4);
      ctx.beginPath();
      ctx.moveTo(0, s / 2); ctx.lineTo(s, s / 2);
      ctx.moveTo(s / 2, 0); ctx.lineTo(s / 2, s);
      ctx.stroke();
      ctx.fillStyle = 'rgba(60,58,55,0.4)';
      for (const px of [16, s - 16]) {
        for (const py of [16, s - 16]) {
          ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
        }
      }
    });
    this.textures.set('concrete', concreteTex);

    // 2. Desert sand / dust ground
    const sandTex = makeCanvasTexture(256, (ctx, s) => {
      createNoisePatch(ctx, s, [190, 165, 130], 18, 27, 2);
      ctx.strokeStyle = 'rgba(140,115,82,0.18)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const y = (i / 6) * s;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(s * 0.3, y + 10, s * 0.7, y - 10, s, y);
        ctx.stroke();
      }
    });
    this.textures.set('sand', sandTex);

    // 3. Tactical wooden/composite crate
    const crateTex = makeCanvasTexture(256, (ctx, s) => {
      createNoisePatch(ctx, s, [145, 110, 72], 14, 42, 2);
      ctx.strokeStyle = '#5c4024';
      ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, s - 22, s - 22);
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(20, 20); ctx.lineTo(s - 20, s - 20);
      ctx.moveTo(s - 20, 20); ctx.lineTo(20, s - 20);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220,190,145,0.22)';
      ctx.lineWidth = 3;
      for (let y = 32; y < s - 32; y += 26) {
        ctx.beginPath(); ctx.moveTo(22, y); ctx.lineTo(s - 22, y); ctx.stroke();
      }
    });
    this.textures.set('crate', crateTex);

    // 4. Corrugated shipping container
    const makeContainerTex = (baseRGB, stripeRGB, seed) => makeCanvasTexture(256, (ctx, s) => {
      createNoisePatch(ctx, s, baseRGB, 10, seed, 2);
      for (let x = 0; x < s; x += 24) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x, 0, 8, s);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x + 8, 0, 5, s);
      }
      ctx.fillStyle = stripeRGB;
      ctx.fillRect(0, 14, s, 12);
      ctx.fillRect(0, s - 26, s, 12);
    });
    const contOrangeTex = makeContainerTex([188, 92, 46], 'rgba(255,220,180,0.28)', 64);
    const contBlueTex = makeContainerTex([54, 92, 122], 'rgba(180,220,255,0.22)', 88);
    this.textures.set('containerOrange', contOrangeTex);
    this.textures.set('containerBlue', contBlueTex);

    // 5. Diamond plate metal
    const metalTex = makeCanvasTexture(256, (ctx, s) => {
      createNoisePatch(ctx, s, [118, 126, 134], 10, 99, 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 3;
      for (let y = 16; y < s; y += 32) {
        for (let x = 16; x < s; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = 'rgba(20,24,28,0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    });
    this.textures.set('metal', metalTex);

    this.materials.set('sand', new THREE.MeshStandardMaterial({
      map: sandTex, roughness: 0.96, metalness: 0.02,
    }));
    this.materials.set('concreteFloor', new THREE.MeshStandardMaterial({
      map: concreteTex, color: 0x8f969e, roughness: 0.9, metalness: 0.05,
    }));
    this.materials.set('concrete', new THREE.MeshStandardMaterial({
      map: concreteTex, color: 0xd0cbc2, roughness: 0.88, metalness: 0.04,
    }));
    this.materials.set('concreteDark', new THREE.MeshStandardMaterial({
      map: concreteTex, color: 0x767d85, roughness: 0.9, metalness: 0.08,
    }));
    this.materials.set('wall', new THREE.MeshStandardMaterial({
      map: concreteTex, color: 0xcabca6, roughness: 0.92, metalness: 0.02,
    }));
    this.materials.set('wallDark', new THREE.MeshStandardMaterial({
      map: concreteTex, color: 0x5c646d, roughness: 0.88, metalness: 0.08,
    }));
    this.materials.set('crate', new THREE.MeshStandardMaterial({
      map: crateTex, roughness: 0.82, metalness: 0.05,
    }));
    this.materials.set('containerOrange', new THREE.MeshStandardMaterial({
      map: contOrangeTex, roughness: 0.58, metalness: 0.35,
    }));
    this.materials.set('containerBlue', new THREE.MeshStandardMaterial({
      map: contBlueTex, roughness: 0.58, metalness: 0.35,
    }));
    this.materials.set('metal', new THREE.MeshStandardMaterial({
      map: metalTex, roughness: 0.45, metalness: 0.65,
    }));
    this.materials.set('metalDark', new THREE.MeshStandardMaterial({
      map: metalTex, color: 0x454d56, roughness: 0.48, metalness: 0.72,
    }));
  }

  getMaterial(name, scaleX = 1, scaleY = 1) {
    const base = this.materials.get(name) || this.materials.get('concrete');
    if (scaleX === 1 && scaleY === 1) return base;
    // Clone cheaply with repeated UVs via geometry UV scaling instead (shared material!)
    return base;
  }

  dispose() {
    for (const tex of this.textures.values()) tex.dispose();
    for (const set of this.externalMaps.values()) {
      set.map?.dispose();
      set.normalMap?.dispose();
      set.roughnessMap?.dispose();
    }
    for (const mat of this.materials.values()) mat.dispose();
  }
}
