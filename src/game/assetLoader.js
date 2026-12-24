import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export class AssetLoader {
  constructor() {
    this.textureLoader = new THREE.TextureLoader();
    this.rgbeLoader = new RGBELoader();
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }

  loadTexture(url, isColor = false) {
    return new Promise((resolve) => {
      this.textureLoader.load(
        url,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.generateMipmaps = true;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  loadHDRI(url) {
    return new Promise((resolve) => {
      this.rgbeLoader.load(
        url,
        (hdrTex) => {
          hdrTex.mapping = THREE.EquirectangularReflectionMapping;
          resolve(hdrTex);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  loadGLB(url) {
    return new Promise((resolve) => {
      this.gltfLoader.load(
        url,
        (gltf) => resolve(gltf),
        undefined,
        () => resolve(null)
      );
    });
  }

  async loadAll(onProgress) {
    const report = (pct, label) => onProgress?.(pct, label);
    report(10, 'Loading environment HDRI...');

    const [
      skyHDRI,
      concreteDiff,
      concreteNor,
      concreteRough,
      floorDiff,
      floorNor,
      floorRough,
      sandDiff,
      sandNor,
      sandRough,
      ironDiff,
      ironNor,
      ironRough,
      woodDiff,
      woodNor,
      woodRough,
      soldierGLTF,
    ] = await Promise.all([
      this.loadHDRI('/assets/hdri/sky_1k.hdr'),
      this.loadTexture('/assets/textures/concrete_diff_1k.jpg', true),
      this.loadTexture('/assets/textures/concrete_nor_1k.jpg', false),
      this.loadTexture('/assets/textures/concrete_rough_1k.jpg', false),
      this.loadTexture('/assets/textures/floor_diff_1k.jpg', true),
      this.loadTexture('/assets/textures/floor_nor_1k.jpg', false),
      this.loadTexture('/assets/textures/floor_rough_1k.jpg', false),
      this.loadTexture('/assets/textures/sand_diff_1k.jpg', true),
      this.loadTexture('/assets/textures/sand_nor_1k.jpg', false),
      this.loadTexture('/assets/textures/sand_rough_1k.jpg', false),
      this.loadTexture('/assets/textures/iron_diff_1k.jpg', true),
      this.loadTexture('/assets/textures/iron_nor_1k.jpg', false),
      this.loadTexture('/assets/textures/iron_rough_1k.jpg', false),
      this.loadTexture('/assets/textures/wood_diff_1k.jpg', true),
      this.loadTexture('/assets/textures/wood_nor_1k.jpg', false),
      this.loadTexture('/assets/textures/wood_rough_1k.jpg', false),
      this.loadGLB('/assets/models/soldier.glb'),
    ]);

    report(85, 'Preparing materials...');

    const textures = {};
    if (concreteDiff) textures.concrete = { map: concreteDiff, normalMap: concreteNor, roughnessMap: concreteRough };
    if (floorDiff) textures.concreteFloor = { map: floorDiff, normalMap: floorNor, roughnessMap: floorRough };
    if (sandDiff) textures.sand = { map: sandDiff, normalMap: sandNor, roughnessMap: sandRough };
    if (ironDiff) textures.iron = { map: ironDiff, normalMap: ironNor, roughnessMap: ironRough };
    if (woodDiff) textures.wood = { map: woodDiff, normalMap: woodNor, roughnessMap: woodRough };

    const soldierTemplate = soldierGLTF
      ? {
          scene: soldierGLTF.scene,
          animations: soldierGLTF.animations || [],
          // Three.js Soldier.glb natively faces -Z already (unlike some Mixamo exports)
          flipForward: false,
        }
      : null;

    report(100, 'Ready');
    return {
      skyHDRI,
      textures,
      soldierTemplate,
    };
  }
}
