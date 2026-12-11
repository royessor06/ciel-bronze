import * as THREE from 'three';
import { MaterialLibrary } from './materials';

export interface GliderModel {
  group: THREE.Group;
  propellerHub: THREE.Group;
  leftRudder: THREE.Mesh;
  rightRudder: THREE.Mesh;
  thrusterRing: THREE.Mesh;
  leftWingTipLocal: THREE.Vector3;
  rightWingTipLocal: THREE.Vector3;
  cockpitAnchorLocal: THREE.Vector3;
  dispose: () => void;
}

/**
 * Builds the hero player aircraft ("L'Albatros") as a 10-part composite THREE.Group:
 * 1. Sculpted LatheGeometry mahogany fuselage
 * 2. Brass nose cowl & spinner cone
 * 3. 3-blade spinning brass propeller assembly
 * 4. Beveled ExtrudeGeometry left & right gull wings
 * 5. Twin brass wingtip stabilizer pontoons + warm navigation lanterns
 * 6. V-tail beveled stabilizers (animated on steer)
 * 7. Cockpit coaming & smoked sapphire canopy glass
 * 8. Rear brass turbine nozzle & glowing cyan exhaust ring
 */
export function createSkyGlider(mats: MaterialLibrary): GliderModel {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];

  // 1. Sculpted mahogany fuselage using LatheGeometry (aligned along Z, nose at -Z)
  const hullPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -2.1),
    new THREE.Vector2(0.32, -1.75),
    new THREE.Vector2(0.48, -1.0),
    new THREE.Vector2(0.52, -0.2),
    new THREE.Vector2(0.45, 0.7),
    new THREE.Vector2(0.28, 1.6),
    new THREE.Vector2(0.14, 2.35),
    new THREE.Vector2(0.01, 2.55),
  ];
  const hullGeo = new THREE.LatheGeometry(hullPoints, 24);
  hullGeo.rotateX(Math.PI / 2); // Lathe Y -> Z axis
  hullGeo.scale(1.0, 0.85, 1.0);
  hullGeo.computeVertexNormals();
  geometries.push(hullGeo);

  const hullMesh = new THREE.Mesh(hullGeo, mats.mahogany);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  group.add(hullMesh);

  // 2. Brass nose cowl collar + fuselage spine trim
  const cowlGeo = new THREE.CylinderGeometry(0.34, 0.44, 0.48, 24);
  cowlGeo.rotateX(Math.PI / 2);
  geometries.push(cowlGeo);
  const cowlMesh = new THREE.Mesh(cowlGeo, mats.brushedBrass);
  cowlMesh.position.set(0, 0, -1.68);
  cowlMesh.castShadow = true;
  group.add(cowlMesh);

  const brassBandGeo = new THREE.TorusGeometry(0.5, 0.035, 12, 28);
  brassBandGeo.scale(1, 0.86, 1);
  geometries.push(brassBandGeo);
  const brassBand = new THREE.Mesh(brassBandGeo, mats.brushedBrass);
  brassBand.position.set(0, 0, 0.25);
  group.add(brassBand);

  // 3. Front 3-blade brass propeller hub
  const propellerHub = new THREE.Group();
  propellerHub.position.set(0, 0, -2.12);

  const spinnerGeo = new THREE.ConeGeometry(0.18, 0.42, 16);
  spinnerGeo.rotateX(-Math.PI / 2);
  geometries.push(spinnerGeo);
  const spinner = new THREE.Mesh(spinnerGeo, mats.brushedBrass);
  propellerHub.add(spinner);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(0.12, 0.35, 0.08, 0.72);
  bladeShape.quadraticCurveTo(0.0, 0.82, -0.06, 0.7);
  bladeShape.quadraticCurveTo(-0.08, 0.35, 0, 0);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geometries.push(bladeGeo);

  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, mats.agedBronze);
    blade.rotation.z = (i * Math.PI * 2) / 3;
    blade.rotation.y = 0.28;
    propellerHub.add(blade);
  }
  group.add(propellerHub);

  // 4. Swept gull-wings via ExtrudeGeometry with bevels
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -0.65);
  wingShape.lineTo(3.35, 0.35);
  wingShape.lineTo(3.25, 0.92);
  wingShape.lineTo(0.15, 0.55);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  wingGeo.rotateX(Math.PI / 2);
  geometries.push(wingGeo);

  const rightWing = new THREE.Mesh(wingGeo, mats.wingCanvas);
  rightWing.position.set(0.32, 0.05, -0.2);
  rightWing.rotation.z = 0.06; // subtle dihedral lift
  rightWing.castShadow = true;
  rightWing.receiveShadow = true;
  group.add(rightWing);

  const leftWing = new THREE.Mesh(wingGeo, mats.wingCanvas);
  leftWing.scale.x = -1;
  leftWing.position.set(-0.32, 0.05, -0.2);
  leftWing.rotation.z = -0.06;
  leftWing.castShadow = true;
  leftWing.receiveShadow = true;
  group.add(leftWing);

  // Brass leading-edge spars
  const sparGeo = new THREE.CylinderGeometry(0.032, 0.024, 3.32, 10);
  sparGeo.rotateZ(Math.PI / 2);
  geometries.push(sparGeo);

  const rightSpar = new THREE.Mesh(sparGeo, mats.brushedBrass);
  rightSpar.position.set(1.92, 0.11, -0.35);
  rightSpar.rotation.y = -0.29;
  rightSpar.rotation.z = 0.06;
  group.add(rightSpar);

  const leftSpar = new THREE.Mesh(sparGeo, mats.brushedBrass);
  leftSpar.position.set(-1.92, 0.11, -0.35);
  leftSpar.rotation.y = 0.29;
  leftSpar.rotation.z = -0.06;
  group.add(leftSpar);

  // 5. Wingtip brass pontoons & lanterns
  const tipGeo = new THREE.CapsuleGeometry(0.085, 0.55, 6, 12);
  tipGeo.rotateX(Math.PI / 2);
  geometries.push(tipGeo);

  const lanternGeo = new THREE.SphereGeometry(0.075, 12, 12);
  geometries.push(lanternGeo);

  [-1, 1].forEach((side) => {
    const pod = new THREE.Mesh(tipGeo, mats.agedBronze);
    pod.position.set(side * 3.55, 0.22, 0.42);
    pod.castShadow = true;
    group.add(pod);

    const lantern = new THREE.Mesh(lanternGeo, mats.lanternGlow);
    lantern.position.set(side * 3.55, 0.24, 0.06);
    group.add(lantern);
  });

  // 6. V-Tail stabilizers
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(0.95, 0.55);
  tailShape.lineTo(0.85, 0.92);
  tailShape.lineTo(0.0, 0.45);
  tailShape.closePath();

  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  tailGeo.rotateX(Math.PI / 2);
  geometries.push(tailGeo);

  const rightRudder = new THREE.Mesh(tailGeo, mats.mahogany);
  rightRudder.position.set(0.12, 0.14, 1.72);
  rightRudder.rotation.z = 0.52;
  rightRudder.castShadow = true;
  group.add(rightRudder);

  const leftRudder = new THREE.Mesh(tailGeo, mats.mahogany);
  leftRudder.scale.x = -1;
  leftRudder.position.set(-0.12, 0.14, 1.72);
  leftRudder.rotation.z = -0.52;
  leftRudder.castShadow = true;
  group.add(leftRudder);

  // 7. Cockpit interior & sapphire glass canopy
  const cockpitSeatGeo = new THREE.BoxGeometry(0.44, 0.24, 0.72);
  geometries.push(cockpitSeatGeo);
  const cockpitInterior = new THREE.Mesh(cockpitSeatGeo, mats.cockpitInterior);
  cockpitInterior.position.set(0, 0.24, -0.35);
  group.add(cockpitInterior);

  const canopyGeo = new THREE.CapsuleGeometry(0.32, 0.78, 10, 18);
  canopyGeo.rotateX(Math.PI / 2);
  canopyGeo.scale(0.95, 0.72, 1.1);
  geometries.push(canopyGeo);
  const canopy = new THREE.Mesh(canopyGeo, mats.canopyGlass);
  canopy.position.set(0, 0.36, -0.35);
  canopy.renderOrder = 2;
  group.add(canopy);

  // Brass canopy frame arch
  const archGeo = new THREE.TorusGeometry(0.33, 0.028, 10, 20, Math.PI);
  geometries.push(archGeo);
  const canopyArch = new THREE.Mesh(archGeo, mats.brushedBrass);
  canopyArch.position.set(0, 0.34, -0.35);
  group.add(canopyArch);

  // 8. Rear exhaust nozzle & glowing cyan core ring
  const nozzleGeo = new THREE.CylinderGeometry(0.18, 0.26, 0.36, 18, 1, true);
  nozzleGeo.rotateX(Math.PI / 2);
  geometries.push(nozzleGeo);
  const nozzle = new THREE.Mesh(nozzleGeo, mats.agedBronze);
  nozzle.position.set(0, 0, 2.38);
  group.add(nozzle);

  const thrusterRingGeo = new THREE.TorusGeometry(0.16, 0.045, 12, 24);
  geometries.push(thrusterRingGeo);
  const thrusterRing = new THREE.Mesh(thrusterRingGeo, mats.thrusterGlow);
  thrusterRing.position.set(0, 0, 2.52);
  group.add(thrusterRing);

  return {
    group,
    propellerHub,
    leftRudder,
    rightRudder,
    thrusterRing,
    leftWingTipLocal: new THREE.Vector3(-3.55, 0.22, 0.48),
    rightWingTipLocal: new THREE.Vector3(3.55, 0.22, 0.48),
    cockpitAnchorLocal: new THREE.Vector3(0, 0.56, -0.35),
    dispose: () => {
      geometries.forEach((g) => g.dispose());
    },
  };
}

/**
 * Shared Geometry Pool for spawned world entities to guarantee zero per-spawn geometry allocation
 * and rapid disposal on teardown.
 */
export interface EntityGeometryPool {
  ringOuter: THREE.TorusGeometry;
  ringInner: THREE.TorusGeometry;
  ringFin: THREE.BoxGeometry;
  ringPortal: THREE.RingGeometry;
  shardOcta: THREE.OctahedronGeometry;
  shardGimbal: THREE.TorusGeometry;
  spireBase: THREE.CylinderGeometry;
  spirePillar: THREE.CylinderGeometry;
  spireHub: THREE.SphereGeometry;
  spireBlade: THREE.BoxGeometry;
  mineBody: THREE.IcosahedronGeometry;
  mineSpike: THREE.ConeGeometry;
  mineHalo: THREE.TorusGeometry;
  thermalRing: THREE.TorusGeometry;
  islandCrag: THREE.ConeGeometry;
  islandTop: THREE.CylinderGeometry;
  islandArch: THREE.TorusGeometry;
  dispose: () => void;
}

export function createEntityGeometryPool(): EntityGeometryPool {
  const ringOuter = new THREE.TorusGeometry(4.4, 0.32, 16, 48);
  const ringInner = new THREE.TorusGeometry(3.85, 0.1, 10, 42);
  const ringFin = new THREE.BoxGeometry(0.45, 1.15, 0.45);
  const ringPortal = new THREE.RingGeometry(0.4, 3.75, 36);

  const shardOcta = new THREE.OctahedronGeometry(1.45, 0);
  const shardGimbal = new THREE.TorusGeometry(2.15, 0.11, 10, 32);

  const spireBase = new THREE.CylinderGeometry(1.7, 2.6, 5.5, 8);
  const spirePillar = new THREE.CylinderGeometry(0.55, 1.15, 16, 10);
  const spireHub = new THREE.SphereGeometry(1.45, 16, 16);
  const spireBlade = new THREE.BoxGeometry(1.1, 11.5, 0.28);

  const mineBody = new THREE.IcosahedronGeometry(1.85, 1);
  const mineSpike = new THREE.ConeGeometry(0.32, 1.35, 8);
  const mineHalo = new THREE.TorusGeometry(2.9, 0.09, 8, 32);

  const thermalRing = new THREE.TorusGeometry(3.6, 0.14, 8, 32);
  thermalRing.rotateX(Math.PI / 2);

  const islandCrag = new THREE.ConeGeometry(12, 22, 7);
  islandCrag.rotateX(Math.PI); // inverted rocky crag pointing downward
  const islandTop = new THREE.CylinderGeometry(12.2, 11.4, 2.2, 7);
  const islandArch = new THREE.TorusGeometry(4.8, 0.55, 8, 24, Math.PI);

  const all = [
    ringOuter,
    ringInner,
    ringFin,
    ringPortal,
    shardOcta,
    shardGimbal,
    spireBase,
    spirePillar,
    spireHub,
    spireBlade,
    mineBody,
    mineSpike,
    mineHalo,
    thermalRing,
    islandCrag,
    islandTop,
    islandArch,
  ];

  return {
    ringOuter,
    ringInner,
    ringFin,
    ringPortal,
    shardOcta,
    shardGimbal,
    spireBase,
    spirePillar,
    spireHub,
    spireBlade,
    mineBody,
    mineSpike,
    mineHalo,
    thermalRing,
    islandCrag,
    islandTop,
    islandArch,
    dispose: () => {
      all.forEach((g) => g.dispose());
    },
  };
}

export function buildChronoRing(
  pool: EntityGeometryPool,
  mats: MaterialLibrary
): { group: THREE.Group; innerRing: THREE.Mesh; portal: THREE.Mesh } {
  const group = new THREE.Group();

  const outer = new THREE.Mesh(pool.ringOuter, mats.ringBrass);
  outer.castShadow = true;
  group.add(outer);

  const innerRing = new THREE.Mesh(pool.ringInner, mats.agedBronze);
  group.add(innerRing);

  const portal = new THREE.Mesh(pool.ringPortal, mats.ringCoreGlow);
  portal.renderOrder = 1;
  group.add(portal);

  // 4 cardinal brass stabilizer fins
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(pool.ringFin, mats.agedBronze);
    const angle = (i * Math.PI) / 2;
    fin.position.set(Math.cos(angle) * 4.7, Math.sin(angle) * 4.7, 0);
    fin.rotation.z = angle + Math.PI / 2;
    group.add(fin);
  }

  return { group, innerRing, portal };
}

export function buildEtherShard(
  pool: EntityGeometryPool,
  mats: MaterialLibrary
): { group: THREE.Group; crystal: THREE.Mesh; gimbalA: THREE.Mesh; gimbalB: THREE.Mesh } {
  const group = new THREE.Group();

  const crystal = new THREE.Mesh(pool.shardOcta, mats.etherCrystal);
  crystal.castShadow = true;
  group.add(crystal);

  const gimbalA = new THREE.Mesh(pool.shardGimbal, mats.brushedBrass);
  group.add(gimbalA);

  const gimbalB = new THREE.Mesh(pool.shardGimbal, mats.agedBronze);
  gimbalB.rotation.x = Math.PI / 2;
  group.add(gimbalB);

  return { group, crystal, gimbalA, gimbalB };
}

export function buildWindSpire(
  pool: EntityGeometryPool,
  mats: MaterialLibrary
): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();

  // Grounded bottom-center pedestal
  const base = new THREE.Mesh(pool.spireBase, mats.stoneBasalt);
  base.position.y = -11;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const pillar = new THREE.Mesh(pool.spirePillar, mats.agedBronze);
  pillar.position.y = -2;
  pillar.castShadow = true;
  group.add(pillar);

  const rotor = new THREE.Group();
  rotor.position.set(0, 6.2, 0);

  const hub = new THREE.Mesh(pool.spireHub, mats.brushedBrass);
  hub.castShadow = true;
  rotor.add(hub);

  for (let i = 0; i < 3; i++) {
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = (i * Math.PI * 2) / 3;

    const blade = new THREE.Mesh(pool.spireBlade, mats.turbineSail);
    blade.position.y = 6.2;
    blade.rotation.y = 0.22;
    blade.castShadow = true;
    bladeHolder.add(blade);

    rotor.add(bladeHolder);
  }

  group.add(rotor);
  return { group, rotor };
}

export function buildStormMine(
  pool: EntityGeometryPool,
  mats: MaterialLibrary
): { group: THREE.Group; halo: THREE.Mesh; core: THREE.Mesh; coreMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  const body = new THREE.Mesh(pool.mineBody, mats.mineIron);
  body.castShadow = true;
  group.add(body);

  // Clone core mat per mine so each mine can flash independently during its telegraph windup
  const coreMat = mats.mineCore.clone();
  const core = new THREE.Mesh(pool.mineBody, coreMat);
  core.scale.setScalar(1.03);
  group.add(core);

  const spikeDirs = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0.7, 0.7, 0],
    [-0.7, -0.7, 0],
  ];
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();

  spikeDirs.forEach(([dx, dy, dz]) => {
    const spike = new THREE.Mesh(pool.mineSpike, mats.mineSpikeBrass);
    dir.set(dx, dy, dz).normalize();
    spike.position.copy(dir).multiplyScalar(2.1);
    spike.quaternion.setFromUnitVectors(up, dir);
    group.add(spike);
  });

  const halo = new THREE.Mesh(pool.mineHalo, coreMat);
  group.add(halo);

  return { group, halo, core, coreMat };
}

export function buildThermalPillar(
  pool: EntityGeometryPool,
  mats: MaterialLibrary
): { group: THREE.Group; rings: THREE.Mesh[] } {
  const group = new THREE.Group();
  const rings: THREE.Mesh[] = [];

  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(pool.thermalRing, mats.thermalStream);
    ring.position.y = -6 + i * 4.2;
    ring.scale.setScalar(0.85 + i * 0.12);
    ring.renderOrder = 1;
    group.add(ring);
    rings.push(ring);
  }

  return { group, rings };
}

export function buildFloatingIsland(
  pool: EntityGeometryPool,
  mats: MaterialLibrary,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  const crag = new THREE.Mesh(pool.islandCrag, mats.stoneBasalt);
  crag.position.y = -11;
  crag.castShadow = true;
  crag.receiveShadow = true;
  group.add(crag);

  const top = new THREE.Mesh(pool.islandTop, mats.islandMoss);
  top.position.y = 1.05;
  top.receiveShadow = true;
  group.add(top);

  // Ancient brass/stone sanctuary arch atop the floating monolith
  const arch = new THREE.Mesh(pool.islandArch, mats.agedBronze);
  arch.position.set(0, 2.1, 0);
  arch.castShadow = true;
  group.add(arch);

  const spire = new THREE.Mesh(pool.spirePillar, mats.stoneBasalt);
  spire.scale.set(0.5, 0.38, 0.5);
  spire.position.set(3.2, 4.8, -2.5);
  group.add(spire);

  group.scale.setScalar(scale);
  return group;
}
