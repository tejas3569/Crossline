import * as THREE from 'three';

/**
 * Scales box UVs in world units so tiling textures keep consistent texel density
 * while allowing all boxes of a given material to share one MeshStandardMaterial.
 */
function scaleBoxUVs(geo, w, h, d, tileSize = 4) {
  const uv = geo.attributes.uv;
  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z (4 verts per face)
  const dims = [
    [d, h], // +X
    [d, h], // -X
    [w, d], // +Y
    [w, d], // -Y
    [w, h], // +Z
    [w, h], // -Z
  ];
  for (let f = 0; f < 6; f++) {
    const su = dims[f][0] / tileSize;
    const sv = dims[f][1] / tileSize;
    const base = f * 4;
    for (let i = 0; i < 4; i++) {
      uv.setXY(base + i, uv.getX(base + i) * su, uv.getY(base + i) * sv);
    }
  }
  uv.needsUpdate = true;
}

function createRampMesh(r, material) {
  const hw = r.w * 0.5;
  const hd = r.d * 0.5;
  const y0 = r.yLow;
  const y1 = r.yHigh;

  // Height of each corner in local coords
  let hNW = y0, hNE = y0, hSW = y0, hSE = y0;
  if (r.dir === '+x') { hNE = y1; hSE = y1; }
  else if (r.dir === '-x') { hNW = y1; hSW = y1; }
  else if (r.dir === '+z') { hSW = y1; hSE = y1; }
  else if (r.dir === '-z') { hNW = y1; hNE = y1; }

  // 8 vertices (bottom 4 at y=0, top 4 at corner heights)
  const positions = new Float32Array([
    // Top sloped face
    -hw, hNW, -hd,  -hw, hSW, hd,   hw, hSE, hd,
    -hw, hNW, -hd,   hw, hSE, hd,   hw, hNE, -hd,
    // North face (-z)
    -hw, 0, -hd,    -hw, hNW, -hd,  hw, hNE, -hd,
    -hw, 0, -hd,     hw, hNE, -hd,  hw, 0, -hd,
    // South face (+z)
     hw, 0, hd,      hw, hSE, hd,  -hw, hSW, hd,
     hw, 0, hd,     -hw, hSW, hd,  -hw, 0, hd,
    // West face (-x)
    -hw, 0, hd,     -hw, hSW, hd,  -hw, hNW, -hd,
    -hw, 0, hd,     -hw, hNW, -hd, -hw, 0, -hd,
    // East face (+x)
     hw, 0, -hd,     hw, hNE, -hd,  hw, hSE, hd,
     hw, 0, -hd,     hw, hSE, hd,   hw, 0, hd,
  ]);

  const uvs = new Float32Array((positions.length / 3) * 2);
  for (let i = 0; i < positions.length / 3; i++) {
    const px = positions[i * 3];
    const py = positions[i * 3 + 1];
    const pz = positions[i * 3 + 2];
    uvs[i * 2] = (px + pz) / 3.5;
    uvs[i * 2 + 1] = (py + pz * 0.5) / 3.5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(r.x, 0, r.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createContactAOTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  // Soft rounded-rectangle ambient occlusion falloff for grounded contact shadows
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.14, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(18, 14, 10, 0.52)');
  grad.addColorStop(0.58, 'rgba(18, 14, 10, 0.28)');
  grad.addColorStop(1, 'rgba(18, 14, 10, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function buildMapGroup(map, materialLib, lowGraphics = false) {
  const group = new THREE.Group();
  const geometries = [];
  const aoTex = !lowGraphics ? createContactAOTexture() : null;
  const aoMat = aoTex
    ? new THREE.MeshBasicMaterial({
        map: aoTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    : null;
  const aoPlaneGeo = aoMat ? new THREE.PlaneGeometry(1, 1) : null;
  if (aoPlaneGeo) {
    aoPlaneGeo.rotateX(-Math.PI / 2);
    geometries.push(aoPlaneGeo);
  }

  // Ground plane
  const floorGeo = new THREE.PlaneGeometry(map.size + 4, map.size + 4);
  floorGeo.rotateX(-Math.PI / 2);
  const uv = floorGeo.attributes.uv;
  const floorTile = map.size / 6;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * floorTile, uv.getY(i) * floorTile);
  }
  const floorMesh = new THREE.Mesh(floorGeo, materialLib.getMaterial(map.floorMat || 'sand'));
  floorMesh.receiveShadow = true;
  group.add(floorMesh);
  geometries.push(floorGeo);

  // Subtle distant surround ground plane so horizon looks grounded
  const outerGeo = new THREE.PlaneGeometry(360, 360);
  outerGeo.rotateX(-Math.PI / 2);
  const outerMat = materialLib.getMaterial(map.floorMat || 'sand');
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  outerMesh.position.y = -0.06;
  outerMesh.receiveShadow = false;
  group.add(outerMesh);
  geometries.push(outerGeo);

  // Subtle tactical center ring marking
  const ringGeo = new THREE.RingGeometry(6.8, 7.1, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = map.id === 'outpost' ? 2.42 : 0.02;
  group.add(ringMesh);
  geometries.push(ringGeo);

  // Arena boxes
  for (const b of map.boxes) {
    const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const tileSize = b.mat === 'crate' ? Math.max(b.w, b.h, b.d) : 4.0;
    scaleBoxUVs(geo, b.w, b.h, b.d, tileSize);
    const mat = materialLib.getMaterial(b.mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(b.x, b.y + b.h * 0.5, b.z);
    mesh.castShadow = !lowGraphics;
    mesh.receiveShadow = true;
    group.add(mesh);
    geometries.push(geo);

    // Lightweight contact ambient occlusion shadow skirt beneath grounded structures
    if (aoMat && aoPlaneGeo && b.h >= 0.8 && (b.y === 0 || b.y === 2.4 || b.y === 3.0)) {
      const pad = Math.min(2.2, Math.max(0.9, b.h * 0.45));
      const ao = new THREE.Mesh(aoPlaneGeo, aoMat);
      ao.scale.set(b.w + pad, 1, b.d + pad);
      ao.position.set(b.x, b.y + 0.015, b.z);
      ao.renderOrder = 1;
      group.add(ao);
    }
  }

  // Ramps
  for (const r of map.ramps) {
    const mesh = createRampMesh(r, materialLib.getMaterial(r.mat || 'metal'));
    mesh.castShadow = !lowGraphics;
    group.add(mesh);
    geometries.push(mesh.geometry);
  }

  // Subtle architectural trim accents on sniper balconies (visual landmarks, non-colliding)
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xe69a38,
    roughness: 0.5,
    metalness: 0.2,
  });
  const trimGeo = new THREE.BoxGeometry(14, 0.14, 0.18);
  const trimPositions = map.id === 'outpost'
    ? [[0, 3.05, -18.2], [0, 3.05, 18.2]]
    : [[-19.3, 2.85, 0], [19.3, 2.85, 0]];
  for (const [tx, ty, tz] of trimPositions) {
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(tx, ty, tz);
    if (map.id === 'foundry') trim.rotation.y = Math.PI / 2;
    group.add(trim);
  }
  geometries.push(trimGeo);

  // Subtle distant silhouette towers outside perimeter for rich horizon depth
  const towerMat = new THREE.MeshStandardMaterial({
    color: map.isNight ? 0x161d2e : map.id === 'outpost' ? 0x9b8a76 : 0x5c6873,
    roughness: 0.95,
    metalness: 0.05,
  });
  const towerSpecs = [
    [-58, 0, -52, 14, 24, 14],
    [54, 0, -60, 18, 30, 14],
    [-64, 0, 48, 16, 18, 16],
    [62, 0, 56, 14, 26, 12],
    [0, 0, -72, 26, 16, 12],
    [0, 0, 74, 22, 14, 12],
  ];
  for (const [tx, ty, tz, tw, th, td] of towerSpecs) {
    const tGeo = new THREE.BoxGeometry(tw, th, td);
    const tMesh = new THREE.Mesh(tGeo, towerMat);
    tMesh.position.set(tx, ty + th * 0.5 - 0.5, tz);
    tMesh.castShadow = false;
    tMesh.receiveShadow = false;
    group.add(tMesh);
    geometries.push(tGeo);
  }

  // Night-time Neon Alley decorations (lanterns, original neon signs, shop shutters, glowing storefronts)
  const extraDisposables = [];
  if (map.isNight) {
    const lanternGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.56, 10);
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffaa3b });
    const lanternCapGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 8);
    const lanternCapMat = new THREE.MeshBasicMaterial({ color: 0x2a1408 });
    geometries.push(lanternGeo, lanternCapGeo);
    extraDisposables.push(lanternMat, lanternCapMat);

    const lanternPositions = [
      [-6.2, 4.4, -12], [6.2, 4.4, -12],
      [-6.2, 4.4, -6], [6.2, 4.4, -6],
      [-6.2, 4.4, 6], [6.2, 4.4, 6],
      [-6.2, 4.4, 12], [6.2, 4.4, 12],
      [-19.5, 4.1, 0], [19.5, 4.1, 0],
    ];
    for (const [lx, ly, lz] of lanternPositions) {
      const lMesh = new THREE.Mesh(lanternGeo, lanternMat);
      lMesh.position.set(lx, ly, lz);
      const top = new THREE.Mesh(lanternCapGeo, lanternCapMat);
      top.position.set(lx, ly + 0.3, lz);
      group.add(lMesh, top);
    }

    // Two lightweight warm point lights along the main alley (High graphics only)
    if (!lowGraphics) {
      const warmL1 = new THREE.PointLight(0xffa43d, 16, 22, 1.8);
      warmL1.position.set(0, 4.8, -8);
      const warmL2 = new THREE.PointLight(0x3ad6ff, 14, 22, 1.8);
      warmL2.position.set(0, 4.8, 8);
      group.add(warmL1, warmL2);
    }

    // Original canvas neon signs (zero external assets!)
    const makeNeonSign = (label, colorHex, bgHex, w, h, x, y, z, ry = 0) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, 240, 112);
      ctx.font = '800 34px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = colorHex;
      ctx.fillText(label, 128, 66);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const geo = new THREE.PlaneGeometry(w, h);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      group.add(mesh);
      geometries.push(geo);
      extraDisposables.push(tex, mat);
    };

    makeNeonSign('NOODLE LAB', '#35e8ff', '#071c28', 3.4, 1.5, -8.85, 5.2, -10.5, Math.PI / 2);
    makeNeonSign('NIGHT ARCADE', '#ff4fa3', '#23081a', 3.6, 1.5, 8.85, 5.0, -10.5, -Math.PI / 2);
    makeNeonSign('CYBER MART', '#ffb833', '#241806', 3.4, 1.5, -8.85, 5.2, 10.5, Math.PI / 2);
    makeNeonSign('RAMEN 24H', '#4dffb8', '#062019', 3.4, 1.5, 8.85, 5.0, 10.5, -Math.PI / 2);
    makeNeonSign('CROSSLINE', '#ffae42', '#17120c', 5.2, 2.0, 0, 7.6, -27.8, 0);
    makeNeonSign('EXIT 04', '#35e8ff', '#081b28', 4.6, 1.8, 0, 7.6, 27.8, Math.PI);

    // Corrugated shop shutters along ground level
    const shutterGeo = new THREE.PlaneGeometry(4.4, 2.6);
    const shutterMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.55, metalness: 0.72 });
    geometries.push(shutterGeo);
    extraDisposables.push(shutterMat);
    const shutters = [
      [-8.95, 1.35, -10.5, Math.PI / 2],
      [8.95, 1.35, -10.5, -Math.PI / 2],
      [-8.95, 1.35, 10.5, Math.PI / 2],
      [8.95, 1.35, 10.5, -Math.PI / 2],
    ];
    for (const [sx, sy, sz, ry] of shutters) {
      const sh = new THREE.Mesh(shutterGeo, shutterMat);
      sh.position.set(sx, sy, sz);
      sh.rotation.y = ry;
      group.add(sh);
    }

    // Subtle glowing storefront strips
    const stripGeo = new THREE.BoxGeometry(0.18, 0.22, 9.0);
    const cyanStrip = new THREE.MeshBasicMaterial({ color: 0x2de0ff });
    const pinkStrip = new THREE.MeshBasicMaterial({ color: 0xff4fa3 });
    geometries.push(stripGeo);
    extraDisposables.push(cyanStrip, pinkStrip);
    const s1 = new THREE.Mesh(stripGeo, cyanStrip); s1.position.set(-8.92, 3.05, -10.5);
    const s2 = new THREE.Mesh(stripGeo, pinkStrip); s2.position.set(8.92, 3.05, -10.5);
    const s3 = new THREE.Mesh(stripGeo, pinkStrip); s3.position.set(-8.92, 3.05, 10.5);
    const s4 = new THREE.Mesh(stripGeo, cyanStrip); s4.position.set(8.92, 3.05, 10.5);
    group.add(s1, s2, s3, s4);

    // Glowing vending machines along shopfronts & side alleys
    const makeVendingMachine = (x, z, ry, bodyColor, glowColor) => {
      const vm = new THREE.Group();
      const bodyGeo = new THREE.BoxGeometry(1.15, 2.05, 0.85);
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.42, metalness: 0.55 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 1.025;
      body.castShadow = !lowGraphics;
      body.receiveShadow = true;
      vm.add(body);

      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 192;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0e1622';
      ctx.fillRect(0, 0, 128, 192);
      const rowColors = ['#35e8ff', '#ff5ea8', '#ffb833', '#4dffb8'];
      for (let r = 0; r < 4; r++) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(10, 14 + r * 36, 108, 28);
        for (let col = 0; col < 4; col++) {
          ctx.fillStyle = rowColors[(r + col) % rowColors.length];
          ctx.fillRect(16 + col * 25, 19 + r * 36, 18, 20);
        }
      }
      ctx.fillStyle = '#060a10';
      ctx.fillRect(14, 158, 100, 22);
      const screenTex = new THREE.CanvasTexture(c);
      screenTex.colorSpace = THREE.SRGBColorSpace;
      const screenGeo = new THREE.PlaneGeometry(0.92, 1.48);
      const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
      const screen = new THREE.Mesh(screenGeo, screenMat);
      screen.position.set(0, 1.12, 0.432);
      vm.add(screen);

      const trimGeo = new THREE.BoxGeometry(1.18, 0.08, 0.88);
      const trimMat = new THREE.MeshBasicMaterial({ color: glowColor });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = 2.02;
      vm.add(trim);

      vm.position.set(x, 0, z);
      vm.rotation.y = ry;
      group.add(vm);
      geometries.push(bodyGeo, screenGeo, trimGeo);
      extraDisposables.push(bodyMat, screenTex, screenMat, trimMat);
    };

    makeVendingMachine(-8.45, -14.2, Math.PI / 2, 0x1c2838, 0x35e8ff);
    makeVendingMachine(8.45, -14.2, -Math.PI / 2, 0x381c2c, 0xff4fa3);
    makeVendingMachine(-8.45, 14.2, Math.PI / 2, 0x2f2518, 0xffae42);
    makeVendingMachine(20.6, -12.0, -Math.PI / 2, 0x1b2e2a, 0x4dffb8);

    // Parked bicycles leaning neatly near shopfronts
    const bikeMat = new THREE.MeshStandardMaterial({ color: 0x3a4858, roughness: 0.42, metalness: 0.78 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.92 });
    const wheelGeo = new THREE.TorusGeometry(0.32, 0.04, 6, 14);
    const tubeGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6);
    const barGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6);
    const seatGeo = new THREE.BoxGeometry(0.14, 0.05, 0.24);
    geometries.push(wheelGeo, tubeGeo, barGeo, seatGeo);
    extraDisposables.push(bikeMat, tireMat);

    const addBicycle = (x, z, ry, lean = 0.12) => {
      const bk = new THREE.Group();
      const w1 = new THREE.Mesh(wheelGeo, tireMat); w1.position.set(-0.48, 0.34, 0);
      const w2 = new THREE.Mesh(wheelGeo, tireMat); w2.position.set(0.48, 0.34, 0);
      const f1 = new THREE.Mesh(tubeGeo, bikeMat); f1.position.set(0, 0.62, 0); f1.rotation.z = Math.PI / 2;
      const f2 = new THREE.Mesh(tubeGeo, bikeMat); f2.position.set(-0.26, 0.56, 0); f2.rotation.z = 0.52;
      const f3 = new THREE.Mesh(tubeGeo, bikeMat); f3.position.set(0.28, 0.56, 0); f3.rotation.z = -0.35;
      const bar = new THREE.Mesh(barGeo, bikeMat); bar.position.set(0.36, 0.92, 0); bar.rotation.x = Math.PI / 2;
      const seat = new THREE.Mesh(seatGeo, tireMat); seat.position.set(-0.24, 0.86, 0);
      bk.add(w1, w2, f1, f2, f3, bar, seat);
      bk.position.set(x, 0, z);
      bk.rotation.y = ry;
      bk.rotation.z = lean;
      group.add(bk);
    };

    addBicycle(-8.35, -7.2, Math.PI / 2 + 0.08, -0.14);
    addBicycle(8.35, 7.6, -Math.PI / 2 - 0.1, 0.14);
    addBicycle(-20.6, 12.2, Math.PI / 2, -0.12);

    // Wall-mounted AC units & alley overhead lantern cables
    const acGeo = new THREE.BoxGeometry(0.95, 0.62, 0.52);
    const acMat = new THREE.MeshStandardMaterial({ color: 0x5c6470, roughness: 0.72, metalness: 0.35 });
    const cableGeo = new THREE.CylinderGeometry(0.018, 0.018, 12.4, 5);
    cableGeo.rotateZ(Math.PI / 2);
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x161922 });
    geometries.push(acGeo, cableGeo);
    extraDisposables.push(acMat, cableMat);

    for (const cz of [-12, -6, 6, 12]) {
      const cable = new THREE.Mesh(cableGeo, cableMat);
      cable.position.set(0, 4.7, cz);
      group.add(cable);
    }
    for (const [ax, ay, az] of [[-8.9, 3.8, -13.5], [8.9, 4.1, -7.2], [-8.9, 3.9, 7.4], [8.9, 3.8, 13.5]]) {
      const ac = new THREE.Mesh(acGeo, acMat);
      ac.position.set(ax, ay, az);
      group.add(ac);
    }

    // Traffic cones for street storytelling near barriers
    const coneGeo = new THREE.ConeGeometry(0.18, 0.52, 8);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a21, roughness: 0.65 });
    geometries.push(coneGeo);
    extraDisposables.push(coneMat);
    for (const [cx, cz] of [[-4.4, -14.5], [4.4, 14.5], [-1.8, -1.6], [1.8, 1.6]]) {
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(cx, 0.26, cz);
      group.add(cone);
    }
  }

  return {
    group,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const d of extraDisposables) d?.dispose?.();
      aoTex?.dispose();
      aoMat?.dispose();
      ringMat.dispose();
      trimMat.dispose();
      towerMat.dispose();
    },
  };
}
