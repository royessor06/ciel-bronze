import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MaterialLibrary } from './materials';

export interface ZonePalette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  sunColor: THREE.Color;
  cloudTint: THREE.Color;
}

export const ZONE_PALETTES: ZonePalette[] = [
  {
    // 0: Aube Dorée
    zenith: new THREE.Color(0x1f487e),
    horizon: new THREE.Color(0xf6c28b),
    fog: new THREE.Color(0xe6ba8b),
    sunColor: new THREE.Color(0xffe6b3),
    cloudTint: new THREE.Color(0xfff1dc),
  },
  {
    // 1: Archipel d'Azur
    zenith: new THREE.Color(0x125e8a),
    horizon: new THREE.Color(0x9bd7ea),
    fog: new THREE.Color(0x9fd3e3),
    sunColor: new THREE.Color(0xfff4d6),
    cloudTint: new THREE.Color(0xf5fbff),
  },
  {
    // 2: Crépuscule Cuivre
    zenith: new THREE.Color(0x2a2145),
    horizon: new THREE.Color(0xe37652),
    fog: new THREE.Color(0xc96c55),
    sunColor: new THREE.Color(0xffb470),
    cloudTint: new THREE.Color(0xf7c5ae),
  },
  {
    // 3: Cimes Nocturnes
    zenith: new THREE.Color(0x091024),
    horizon: new THREE.Color(0x264b6e),
    fog: new THREE.Color(0x1f3d59),
    sunColor: new THREE.Color(0xcbe8ff),
    cloudTint: new THREE.Color(0x9bbbd4),
  },
];

export interface SkyEnvironment {
  skyMesh: THREE.Mesh;
  skyUniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  cloudInstanced: THREE.InstancedMesh;
  update: (playerZ: number, dt: number, zoneProgress: number) => void;
  dispose: () => void;
}

interface CloudSlot {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rotY: number;
  driftSpeed: number;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

export function createSkyAndEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  mats: MaterialLibrary,
  isSoftwareGl: boolean
): SkyEnvironment {
  // Mandatory procedural studio environment map for PBR brass & sapphire glass
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  // Horizon-matched exponential fog
  const initialPalette = ZONE_PALETTES[0];
  scene.fog = new THREE.FogExp2(initialPalette.fog.getHex(), 0.0044);
  scene.background = initialPalette.fog.clone();

  // Gradient Sky Dome with Sun Disc
  const skyUniforms = {
    uZenith: { value: initialPalette.zenith.clone() },
    uHorizon: { value: initialPalette.horizon.clone() },
    uSunColor: { value: initialPalette.sunColor.clone() },
    uSunDir: { value: new THREE.Vector3(0.35, 0.28, -0.89).normalize() },
  };

  const skyGeo = new THREE.SphereGeometry(420, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vLocalDir;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;

      void main() {
        float h = clamp(vLocalDir.y * 0.85 + 0.12, 0.0, 1.0);
        float curve = pow(h, 0.65);
        vec3 col = mix(uHorizon, uZenith, curve);

        // Warm sun halo & crisp solar disc
        float sunDot = max(dot(normalize(vLocalDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunDot, 10.0) * 0.42;
        col += uSunColor * smoothstep(0.9965, 0.9992, sunDot) * 1.15;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // 3-Point Lighting Rig (same intensities on software GL & GPU)
  const hemiLight = new THREE.HemisphereLight(0x9bd2f5, 0x4b3828, 0.82);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe1b0, 1.85);
  keyLight.position.set(28, 36, -24);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 140;
  const d = 32;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(0x7cc7f0, 0.72);
  rimLight.position.set(-22, 14, 26);
  scene.add(rimLight);

  // Sea of Drifting Clouds (InstancedMesh > 20 items)
  const cloudCount = 175;
  const cloudGeo = new THREE.DodecahedronGeometry(6.5, 1);
  const cloudInstanced = new THREE.InstancedMesh(cloudGeo, mats.cloudMat, cloudCount);
  cloudInstanced.frustumCulled = false;
  cloudInstanced.receiveShadow = true;

  const cloudSlots: CloudSlot[] = [];
  for (let i = 0; i < cloudCount; i++) {
    const isUpperWisp = i >= 138;
    const x = (Math.random() - 0.5) * 260;
    const y = isUpperWisp
      ? 42 + Math.random() * 26
      : -30 - Math.random() * 14;
    const z = -Math.random() * 340 + 40;
    const scaleBase = isUpperWisp ? 0.8 + Math.random() * 0.9 : 1.3 + Math.random() * 2.1;

    cloudSlots.push({
      x,
      y,
      z,
      sx: scaleBase * (1.3 + Math.random() * 0.9),
      sy: scaleBase * (0.42 + Math.random() * 0.25),
      sz: scaleBase * (1.1 + Math.random() * 0.8),
      rotY: Math.random() * Math.PI * 2,
      driftSpeed: (Math.random() - 0.5) * 2.2,
    });

    const shade = 0.9 + Math.random() * 0.1;
    _tmpColor.setRGB(shade, shade * 0.98, shade * 0.95);
    cloudInstanced.setColorAt(i, _tmpColor);
  }
  if (cloudInstanced.instanceColor) {
    cloudInstanced.instanceColor.needsUpdate = true;
  }
  scene.add(cloudInstanced);

  const update = (playerZ: number, dt: number, zoneProgress: number) => {
    // Keep sky dome & sun shadow rig centered on player
    skyMesh.position.z = playerZ;
    keyLight.position.set(28, 36, playerZ - 24);
    keyLight.target.position.set(0, 0, playerZ - 12);

    // Interpolate atmospheric zone colors smoothly
    const totalZones = ZONE_PALETTES.length;
    const clampedZ = Math.max(0, zoneProgress);
    const idxA = Math.floor(clampedZ) % totalZones;
    const idxB = (idxA + 1) % totalZones;
    const t = clampedZ - Math.floor(clampedZ);
    const smoothT = t * t * (3 - 2 * t);

    const palA = ZONE_PALETTES[idxA];
    const palB = ZONE_PALETTES[idxB];

    skyUniforms.uZenith.value.copy(palA.zenith).lerp(palB.zenith, smoothT);
    skyUniforms.uHorizon.value.copy(palA.horizon).lerp(palB.horizon, smoothT);
    skyUniforms.uSunColor.value.copy(palA.sunColor).lerp(palB.sunColor, smoothT);

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(palA.fog).lerp(palB.fog, smoothT);
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(palA.fog).lerp(palB.fog, smoothT);
    }
    keyLight.color.copy(palA.sunColor).lerp(palB.sunColor, smoothT);
    mats.cloudMat.color.copy(palA.cloudTint).lerp(palB.cloudTint, smoothT);

    // Wrap drifting clouds seamlessly ahead of the player
    const wrapAhead = playerZ - 300;
    const wrapBehind = playerZ + 45;

    for (let i = 0; i < cloudCount; i++) {
      const c = cloudSlots[i];
      c.x += c.driftSpeed * dt;
      if (c.x > 140) c.x = -140;
      if (c.x < -140) c.x = 140;

      if (c.z > wrapBehind) {
        c.z = wrapAhead - Math.random() * 40;
        c.x = (Math.random() - 0.5) * 260;
      }

      _dummy.position.set(c.x, c.y, c.z);
      _dummy.rotation.set(0, c.rotY, 0);
      _dummy.scale.set(c.sx, c.sy, c.sz);
      _dummy.updateMatrix();
      cloudInstanced.setMatrixAt(i, _dummy.matrix);
    }
    cloudInstanced.instanceMatrix.needsUpdate = true;
  };

  return {
    skyMesh,
    skyUniforms,
    keyLight,
    hemiLight,
    rimLight,
    cloudInstanced,
    update,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      cloudGeo.dispose();
      envTex.dispose();
    },
  };
}
