import * as THREE from 'three';

export interface MaterialLibrary {
  mahogany: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshPhysicalMaterial;
  agedBronze: THREE.MeshStandardMaterial;
  wingCanvas: THREE.MeshStandardMaterial;
  canopyGlass: THREE.MeshPhysicalMaterial;
  cockpitInterior: THREE.MeshStandardMaterial;
  thrusterGlow: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  ringBrass: THREE.MeshPhysicalMaterial;
  ringCoreGlow: THREE.MeshStandardMaterial;
  etherCrystal: THREE.MeshPhysicalMaterial;
  stoneBasalt: THREE.MeshStandardMaterial;
  islandMoss: THREE.MeshStandardMaterial;
  turbineSail: THREE.MeshStandardMaterial;
  mineIron: THREE.MeshStandardMaterial;
  mineSpikeBrass: THREE.MeshStandardMaterial;
  mineCore: THREE.MeshStandardMaterial;
  thermalStream: THREE.MeshBasicMaterial;
  cloudMat: THREE.MeshStandardMaterial;
  contrailMat: THREE.MeshBasicMaterial;
  particleTex: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  dispose: () => void;
}

function createWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c2c18';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 90; i++) {
    const y = (i / 90) * 256;
    const shade = Math.sin(i * 0.45) * 14;
    const r = Math.min(255, Math.max(0, 92 + shade));
    const g = Math.min(255, Math.max(0, 44 + shade * 0.5));
    const b = Math.min(255, Math.max(0, 24 + shade * 0.3));
    ctx.strokeStyle = `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 2.5);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCanvasWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ede3cf';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle wing rib stripes & linen weave
  ctx.fillStyle = 'rgba(182, 158, 120, 0.22)';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 3, 256);
  }
  ctx.fillStyle = 'rgba(120, 100, 72, 0.08)';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 256, 1);
  }

  // Painted bronze trim band near outer edge
  ctx.fillStyle = '#c88d32';
  ctx.fillRect(0, 210, 256, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrushedMetalRoughnessMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const v = 42 + ((y * 17) % 34);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // Data map stays linear (NoColorSpace)
  return tex;
}

function createStoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4e525c';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const w = 6 + (i % 18);
    const h = 4 + ((i * 5) % 12);
    const v = 58 + (i % 40);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 8}, 0.35)`;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 240, 200, 0.75)');
  grad.addColorStop(1, 'rgba(255, 220, 150, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 12, 18, 0.55)');
  grad.addColorStop(0.55, 'rgba(10, 12, 18, 0.22)');
  grad.addColorStop(1, 'rgba(10, 12, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): MaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const woodTex = createWoodTexture();
  woodTex.anisotropy = maxAniso;

  const canvasTex = createCanvasWeaveTexture();
  canvasTex.anisotropy = maxAniso;

  const brushedRoughTex = createBrushedMetalRoughnessMap();
  brushedRoughTex.anisotropy = maxAniso;

  const stoneTex = createStoneTexture();
  stoneTex.anisotropy = maxAniso;

  const particleTex = createSoftParticleTexture();
  const contactShadowTex = createContactShadowTexture();

  const mahogany = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.52,
    metalness: 0.08,
  });

  const brushedBrass = new THREE.MeshPhysicalMaterial({
    color: 0xe3b458,
    metalness: 0.92,
    roughness: 0.22,
    roughnessMap: brushedRoughTex,
    anisotropy: 0.8,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
  });

  const agedBronze = new THREE.MeshStandardMaterial({
    color: 0x7c5832,
    metalness: 0.85,
    roughness: 0.36,
  });

  const wingCanvas = new THREE.MeshStandardMaterial({
    map: canvasTex,
    roughness: 0.82,
    metalness: 0.02,
  });

  const canopyGlass = new THREE.MeshPhysicalMaterial({
    color: 0x8be2f7,
    metalness: 0.05,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: isSoftwareGl ? 0.45 : 1,
    ior: 1.55,
    thickness: 0.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
  });

  const cockpitInterior = new THREE.MeshStandardMaterial({
    color: 0x221b18,
    roughness: 0.85,
    metalness: 0.15,
  });

  const thrusterGlow = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffa62b,
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.1,
  });

  const ringBrass = new THREE.MeshPhysicalMaterial({
    color: 0xf4c45a,
    metalness: 0.94,
    roughness: 0.18,
    anisotropy: 0.75,
    clearcoat: 0.35,
  });

  const ringCoreGlow = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.6,
    transparent: true,
    opacity: 0.42,
    roughness: 0.15,
    metalness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const etherCrystal = new THREE.MeshPhysicalMaterial({
    color: 0x5eead4,
    emissive: 0x0d9488,
    emissiveIntensity: 1.4,
    metalness: 0.1,
    roughness: 0.12,
    clearcoat: 1.0,
  });

  const stoneBasalt = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.88,
    metalness: 0.06,
    flatShading: true,
  });

  const islandMoss = new THREE.MeshStandardMaterial({
    color: 0x5f7a52,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });

  const turbineSail = new THREE.MeshStandardMaterial({
    color: 0xf1e6d0,
    roughness: 0.76,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const mineIron = new THREE.MeshStandardMaterial({
    color: 0x2c303a,
    roughness: 0.46,
    metalness: 0.78,
  });

  const mineSpikeBrass = new THREE.MeshStandardMaterial({
    color: 0xb96c38,
    roughness: 0.3,
    metalness: 0.88,
  });

  const mineCore = new THREE.MeshStandardMaterial({
    color: 0xff5a36,
    emissive: 0xea3518,
    emissiveIntensity: 1.6,
    roughness: 0.25,
    metalness: 0.2,
  });

  const thermalStream = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ef,
    roughness: 0.95,
    metalness: 0.0,
    flatShading: false,
  });

  const contrailMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const allMaterials = [
    mahogany,
    brushedBrass,
    agedBronze,
    wingCanvas,
    canopyGlass,
    cockpitInterior,
    thrusterGlow,
    lanternGlow,
    ringBrass,
    ringCoreGlow,
    etherCrystal,
    stoneBasalt,
    islandMoss,
    turbineSail,
    mineIron,
    mineSpikeBrass,
    mineCore,
    thermalStream,
    cloudMat,
    contrailMat,
  ];

  const allTextures = [
    woodTex,
    canvasTex,
    brushedRoughTex,
    stoneTex,
    particleTex,
    contactShadowTex,
  ];

  return {
    mahogany,
    brushedBrass,
    agedBronze,
    wingCanvas,
    canopyGlass,
    cockpitInterior,
    thrusterGlow,
    lanternGlow,
    ringBrass,
    ringCoreGlow,
    etherCrystal,
    stoneBasalt,
    islandMoss,
    turbineSail,
    mineIron,
    mineSpikeBrass,
    mineCore,
    thermalStream,
    cloudMat,
    contrailMat,
    particleTex,
    contactShadowTex,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
