import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import {
  CameraMode,
  GamePhase,
  HudState,
  TouchSteerInput,
  ZONE_NAMES,
} from '../types/game';
import { createMaterialLibrary, MaterialLibrary } from './materials';
import {
  buildChronoRing,
  buildEtherShard,
  buildFloatingIsland,
  buildStormMine,
  buildThermalPillar,
  buildWindSpire,
  createEntityGeometryPool,
  createSkyGlider,
  EntityGeometryPool,
  GliderModel,
} from './models';
import { createSkyAndEnvironment, SkyEnvironment } from './skyAndEnvironment';

const BEST_SCORE_STORAGE_KEY = 'ciel_de_bronze_best_score_v1';

// Pre-allocated scratch math helpers (Zero GC in 60fps loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _col1 = new THREE.Color();

interface ChronoRingEntity {
  kind: 'ring';
  group: THREE.Group;
  innerRing: THREE.Mesh;
  portal: THREE.Mesh;
  z: number;
  x: number;
  y: number;
  passed: boolean;
  missed: boolean;
  spinSpeed: number;
}

interface EtherShardEntity {
  kind: 'shard';
  group: THREE.Group;
  crystal: THREE.Mesh;
  gimbalA: THREE.Mesh;
  gimbalB: THREE.Mesh;
  z: number;
  x: number;
  y: number;
  collected: boolean;
  phaseOffset: number;
}

interface WindSpireEntity {
  kind: 'spire';
  group: THREE.Group;
  rotor: THREE.Group;
  z: number;
  x: number;
  y: number;
  bladeSpeed: number;
  hit: boolean;
}

interface StormMineEntity {
  kind: 'mine';
  group: THREE.Group;
  halo: THREE.Mesh;
  core: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  z: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  patrolAmp: number;
  patrolSpeed: number;
  phaseOffset: number;
  hit: boolean;
}

interface ThermalEntity {
  kind: 'thermal';
  group: THREE.Group;
  rings: THREE.Mesh[];
  z: number;
  x: number;
  y: number;
  triggered: boolean;
}

interface FloatingIslandEntity {
  kind: 'island';
  group: THREE.Group;
  z: number;
  x: number;
  y: number;
  bobOffset: number;
}

type ActiveEntity =
  | ChronoRingEntity
  | EtherShardEntity
  | WindSpireEntity
  | StormMineEntity
  | ThermalEntity;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.floor(score)));
  } catch {
    // Ignore storage quota errors
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudState) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private mats!: MaterialLibrary;
  private pool!: EntityGeometryPool;
  private glider!: GliderModel;
  private skyEnv!: SkyEnvironment;
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  // Simulation state
  private phase: GamePhase = 'title';
  private cameraMode: CameraMode = 'chase';
  private score = 0;
  private bestScore = loadBestScore();
  private isNewBest = false;
  private distance = 0;
  private ringsPassed = 0;
  private combo = 1;
  private maxCombo = 1;
  private comboTimer = 0;
  private hull = 3;
  private readonly maxHull = 3;
  private turbo = 100;
  private isTurboActive = false;
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private damageFlash = 0;

  // Player flight kinematics
  private playerPos = new THREE.Vector3(0, 4, 0);
  private playerVel = new THREE.Vector2(0, 0); // x, y lateral velocity
  private forwardSpeed = 48;
  private targetForwardSpeed = 48;
  private bankAngle = 0; // roll
  private pitchAngle = 0; // pitch
  private yawAngle = 0; // subtle yaw
  private simTime = 0;
  private lastHudPush = 0;

  // Camera tracking
  private camPos = new THREE.Vector3(0, 8, 14);
  private camLook = new THREE.Vector3(0, 4, -18);

  // World spawning
  private entities: ActiveEntity[] = [];
  private islands: FloatingIslandEntity[] = [];
  private nextSpawnZ = -65;
  private nextIslandZ = -30;
  private spawnCounter = 0;

  // Pooled 3D particle system
  private readonly maxParticles = 240;
  private particles: ParticleSlot[] = [];
  private particleGeo!: THREE.BufferGeometry;
  private particlePositions!: Float32Array;
  private particleColors!: Float32Array;
  private particlePoints!: THREE.Points;

  // Wingtip contrail ribbons (two trailing Line buffers)
  private readonly trailLen = 28;
  private leftTrailPos!: Float32Array;
  private rightTrailPos!: Float32Array;
  private leftTrailLine!: THREE.Line;
  private rightTrailLine!: THREE.Line;

  // Input state (continuous held vs edge-triggered)
  private heldKeys = new Set<string>();
  private turboBuffered = 0;
  private touchSteer: TouchSteerInput = { x: 0, y: 0, active: false };

  // Bound handlers
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudState) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.handleResizeBound = this.onResize.bind(this);
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleBlurBound = this.onWindowBlur.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    };
    this.handleContextRestoredBound = () => {
      this.startLoop();
    };

    this.initScene();
    this.initParticlesAndTrails();
    this.seedInitialScenery();
    this.bindEvents();
    this.pushHud(true);
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initScene(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.2, 600);
    this.camera.position.copy(this.camPos);

    this.mats = createMaterialLibrary(this.renderer, this.isSoftwareGl);
    this.pool = createEntityGeometryPool();
    this.skyEnv = createSkyAndEnvironment(
      this.scene,
      this.renderer,
      this.mats,
      this.isSoftwareGl
    );

    this.glider = createSkyGlider(this.mats);
    this.glider.group.position.copy(this.playerPos);
    this.scene.add(this.glider.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private initParticlesAndTrails(): void {
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    this.particleColors = new Float32Array(this.maxParticles * 3);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        r: 1,
        g: 1,
        b: 1,
      });
      this.particlePositions[i * 3 + 1] = -9999;
    }

    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.particlePositions, 3)
    );
    this.particleGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(this.particleColors, 3)
    );

    const particleMat = new THREE.PointsMaterial({
      size: 1.5,
      map: this.mats.particleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.particlePoints = new THREE.Points(this.particleGeo, particleMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Twin wingtip contrails
    this.leftTrailPos = new Float32Array(this.trailLen * 3);
    this.rightTrailPos = new Float32Array(this.trailLen * 3);
    this.resetTrails();

    const leftGeo = new THREE.BufferGeometry();
    leftGeo.setAttribute('position', new THREE.BufferAttribute(this.leftTrailPos, 3));
    const rightGeo = new THREE.BufferGeometry();
    rightGeo.setAttribute('position', new THREE.BufferAttribute(this.rightTrailPos, 3));

    this.leftTrailLine = new THREE.Line(leftGeo, this.mats.contrailMat);
    this.leftTrailLine.frustumCulled = false;
    this.rightTrailLine = new THREE.Line(rightGeo, this.mats.contrailMat);
    this.rightTrailLine.frustumCulled = false;
    this.scene.add(this.leftTrailLine);
    this.scene.add(this.rightTrailLine);
  }

  private resetTrails(): void {
    for (let i = 0; i < this.trailLen; i++) {
      this.leftTrailPos[i * 3] = this.playerPos.x - 3.55;
      this.leftTrailPos[i * 3 + 1] = this.playerPos.y + 0.22;
      this.leftTrailPos[i * 3 + 2] = this.playerPos.z + i * 0.4;

      this.rightTrailPos[i * 3] = this.playerPos.x + 3.55;
      this.rightTrailPos[i * 3 + 1] = this.playerPos.y + 0.22;
      this.rightTrailPos[i * 3 + 2] = this.playerPos.z + i * 0.4;
    }
  }

  private seedInitialScenery(): void {
    // Seed flanking floating islands & introductory rings for a breathtaking live Title Screen
    for (let i = 0; i < 8; i++) {
      this.spawnIslandPair(this.nextIslandZ);
      this.nextIslandZ -= 55;
    }
    for (let i = 0; i < 5; i++) {
      this.spawnWaveAhead(true);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLostBound
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestoredBound
    );
  }

  private onResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
  }

  private onWindowBlur(): void {
    this.heldKeys.clear();
  }

  private onKeyDown(e: KeyboardEvent): void {
    // Prevent scroll on Arrow/Space keys
    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    this.heldKeys.add(e.code);

    if (e.repeat) return;

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startNewRun();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (e.code === 'Enter' || e.code === 'Space') {
        this.startNewRun();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.togglePause();
      return;
    }

    if (e.code === 'KeyC' && this.phase === 'playing') {
      this.toggleCameraMode();
      return;
    }

    if (e.code === 'Space' && this.phase === 'playing') {
      this.turboBuffered = 0.14;
      if (this.turbo >= 14) {
        soundEngine.playTurboBurst();
      }
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  public setTouchSteer(input: TouchSteerInput): void {
    this.touchSteer = input;
  }

  public triggerTouchTurbo(): void {
    if (this.phase === 'playing') {
      this.turboBuffered = 0.25;
      if (this.turbo >= 14) {
        soundEngine.playTurboBurst();
      }
    }
  }

  public startNewRun(): void {
    soundEngine.unlock();

    // Clear previous entities
    for (const ent of this.entities) {
      this.scene.remove(ent.group);
      if (ent.kind === 'mine') {
        ent.coreMat.dispose();
      }
    }
    this.entities = [];

    for (const isl of this.islands) {
      this.scene.remove(isl.group);
    }
    this.islands = [];

    // Reset player kinematics & progression
    this.score = 0;
    this.isNewBest = false;
    this.distance = 0;
    this.ringsPassed = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.hull = this.maxHull;
    this.turbo = 100;
    this.isTurboActive = false;
    this.invulnTimer = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.damageFlash = 0;

    this.playerPos.set(0, 4, 0);
    this.playerVel.set(0, 0);
    this.forwardSpeed = 50;
    this.targetForwardSpeed = 50;
    this.bankAngle = 0;
    this.pitchAngle = 0;
    this.yawAngle = 0;

    this.nextSpawnZ = -65;
    this.nextIslandZ = -35;
    this.spawnCounter = 0;

    this.glider.group.visible = true;
    this.glider.group.position.copy(this.playerPos);
    this.glider.group.rotation.set(0, 0, 0);
    this.resetTrails();

    for (let i = 0; i < 8; i++) {
      this.spawnIslandPair(this.nextIslandZ);
      this.nextIslandZ -= 55;
    }
    for (let i = 0; i < 6; i++) {
      this.spawnWaveAhead(i < 2);
    }

    this.camPos.set(0, 8, 14);
    this.camLook.set(0, 4, -22);

    this.phase = 'playing';
    this.pushHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.heldKeys.clear();
      soundEngine.updateFlightAmbience(false, 0, false);
      this.pushHud(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.clock.getDelta(); // flush pause delta
      this.pushHud(true);
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.heldKeys.clear();
    soundEngine.updateFlightAmbience(false, 0, false);
    this.glider.group.visible = true;
    this.pushHud(true);
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';
    this.glider.group.visible = this.cameraMode === 'chase' || this.phase === 'title';
    this.pushHud(true);
  }

  private spawnIslandPair(z: number): void {
    // Natural outer corridor islands framing the flight path without boxed indoor walls
    [-1, 1].forEach((side) => {
      if (Math.random() < 0.82) {
        const scale = 0.85 + Math.random() * 1.15;
        const islGroup = buildFloatingIsland(this.pool, this.mats, scale);
        const x = side * (36 + Math.random() * 44);
        const y = -16 + Math.random() * 26;
        islGroup.position.set(x, y, z + (Math.random() - 0.5) * 20);
        islGroup.rotation.y = Math.random() * Math.PI * 2;
        this.scene.add(islGroup);

        this.islands.push({
          kind: 'island',
          group: islGroup,
          z: islGroup.position.z,
          x,
          y,
          bobOffset: Math.random() * Math.PI * 2,
        });
      }
    });
  }

  private spawnWaveAhead(gentle = false): void {
    const z = this.nextSpawnZ;
    this.spawnCounter++;

    const difficulty = Math.min(1, this.distance / 4200);
    const corridorX = 16;
    const minY = -5;
    const maxY = 17;

    // 1. Primary Slalom Chrono Ring
    const ringX = (Math.random() - 0.5) * corridorX * 1.6;
    const ringY = minY + 3 + Math.random() * (maxY - minY - 6);
    const { group, innerRing, portal } = buildChronoRing(this.pool, this.mats);
    group.position.set(ringX, ringY, z);
    this.scene.add(group);
    this.entities.push({
      kind: 'ring',
      group,
      innerRing,
      portal,
      z,
      x: ringX,
      y: ringY,
      passed: false,
      missed: false,
      spinSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.65 + difficulty * 0.6),
    });

    // 2. Optional Ether Shard or Thermal Pillar offset from the ring
    if (this.spawnCounter % 3 === 0) {
      const sx = THREE.MathUtils.clamp(
        ringX + (Math.random() > 0.5 ? 9 : -9),
        -corridorX,
        corridorX
      );
      const sy = THREE.MathUtils.clamp(ringY + (Math.random() - 0.5) * 6, minY, maxY);
      const shard = buildEtherShard(this.pool, this.mats);
      shard.group.position.set(sx, sy, z - 22);
      this.scene.add(shard.group);
      this.entities.push({
        kind: 'shard',
        ...shard,
        z: z - 22,
        x: sx,
        y: sy,
        collected: false,
        phaseOffset: Math.random() * Math.PI * 2,
      });
    } else if (this.spawnCounter % 5 === 2) {
      const tx = (Math.random() - 0.5) * corridorX * 1.4;
      const ty = 2;
      const thermal = buildThermalPillar(this.pool, this.mats);
      thermal.group.position.set(tx, ty, z - 24);
      this.scene.add(thermal.group);
      this.entities.push({
        kind: 'thermal',
        ...thermal,
        z: z - 24,
        x: tx,
        y: ty,
        triggered: false,
      });
    }

    // 3. Hazards (Wind Spires & Patrolling Storm Mines) placed away from the ring center
    if (!gentle) {
      const hazardZ = z - 26;
      const roll = Math.random();

      if (roll < 0.48 + difficulty * 0.16) {
        // Giant rotating wind-spire pylon
        let spireX = (Math.random() - 0.5) * corridorX * 1.7;
        if (Math.abs(spireX - ringX) < 7) {
          spireX = ringX > 0 ? ringX - 11 : ringX + 11;
        }
        const spireY = -4 + Math.random() * 8;
        const spire = buildWindSpire(this.pool, this.mats);
        spire.group.position.set(spireX, spireY, hazardZ);
        this.scene.add(spire.group);
        this.entities.push({
          kind: 'spire',
          ...spire,
          z: hazardZ,
          x: spireX,
          y: spireY,
          bladeSpeed: (Math.random() > 0.5 ? 1 : -1) * (1.2 + difficulty * 1.3),
          hit: false,
        });
      }

      if (roll > 0.35 - difficulty * 0.2) {
        // Patrolling storm mine
        const mineX = (Math.random() - 0.5) * corridorX * 1.5;
        const mineY = minY + 2 + Math.random() * (maxY - minY - 4);
        const mine = buildStormMine(this.pool, this.mats);
        mine.group.position.set(mineX, mineY, hazardZ - 8);
        this.scene.add(mine.group);
        this.entities.push({
          kind: 'mine',
          ...mine,
          z: hazardZ - 8,
          baseX: mineX,
          baseY: mineY,
          x: mineX,
          y: mineY,
          patrolAmp: 2.5 + difficulty * 5.5,
          patrolSpeed: 1.1 + difficulty * 1.2,
          phaseOffset: Math.random() * Math.PI * 2,
          hit: false,
        });
      }
    }

    const spacing = THREE.MathUtils.lerp(56, 42, difficulty);
    this.nextSpawnZ -= spacing;
  }

  private emitParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed: number
  ): void {
    _col1.setHex(colorHex);
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x + (Math.random() - 0.5) * 1.2;
        p.y = y + (Math.random() - 0.5) * 1.2;
        p.z = z + (Math.random() - 0.5) * 1.2;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const s = speed * (0.45 + Math.random() * 0.8);
        p.vx = Math.sin(phi) * Math.cos(theta) * s;
        p.vy = Math.sin(phi) * Math.sin(theta) * s;
        p.vz = Math.cos(phi) * s;
        p.maxLife = 0.45 + Math.random() * 0.35;
        p.life = p.maxLife;
        p.r = _col1.r;
        p.g = _col1.g;
        p.b = _col1.b;
        spawned++;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -9999;
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 5.5 * dt; // subtle gravity drift

      const fade = p.life / p.maxLife;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;

      this.particleColors[i * 3] = p.r * fade;
      this.particleColors[i * 3 + 1] = p.g * fade;
      this.particleColors[i * 3 + 2] = p.b * fade;
    }

    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;
  }

  private updateContrails(): void {
    // Shift trail positions back along the buffer and write current world wingtip coords at index 0
    for (let i = this.trailLen - 1; i > 0; i--) {
      const dst = i * 3;
      const src = (i - 1) * 3;
      this.leftTrailPos[dst] = this.leftTrailPos[src];
      this.leftTrailPos[dst + 1] = this.leftTrailPos[src + 1];
      this.leftTrailPos[dst + 2] = this.leftTrailPos[src + 2];

      this.rightTrailPos[dst] = this.rightTrailPos[src];
      this.rightTrailPos[dst + 1] = this.rightTrailPos[src + 1];
      this.rightTrailPos[dst + 2] = this.rightTrailPos[src + 2];
    }

    this.glider.group.updateMatrixWorld();
    _v1.copy(this.glider.leftWingTipLocal).applyMatrix4(this.glider.group.matrixWorld);
    _v2.copy(this.glider.rightWingTipLocal).applyMatrix4(this.glider.group.matrixWorld);

    this.leftTrailPos[0] = _v1.x;
    this.leftTrailPos[1] = _v1.y;
    this.leftTrailPos[2] = _v1.z;

    this.rightTrailPos[0] = _v2.x;
    this.rightTrailPos[1] = _v2.y;
    this.rightTrailPos[2] = _v2.z;

    this.leftTrailLine.geometry.attributes.position.needsUpdate = true;
    this.rightTrailLine.geometry.attributes.position.needsUpdate = true;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    if (this.phase === 'paused') {
      return;
    }

    this.simTime += dt;

    // Hitstop freeze on heavy impact (brief 45ms impact pause while camera shake decays)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
      this.applyCameraWithShake();
      return;
    }

    if (this.phase === 'title') {
      this.stepTitleFlyby(dt);
      return;
    }

    if (this.phase === 'gameover') {
      this.stepGameOverDrift(dt);
      return;
    }

    // --- ACTIVE GAMEPLAY SIMULATION ---
    const difficulty = Math.min(1, this.distance / 4200);

    // 1. Gather continuous held inputs (supports French AZERTY ZQSD, QWERTY WASD, Arrows & Touch)
    let inputX = 0;
    let inputY = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('KeyQ') || this.heldKeys.has('ArrowLeft')) {
      inputX -= 1;
    }
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) {
      inputX += 1;
    }
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('KeyZ') || this.heldKeys.has('ArrowUp')) {
      inputY += 1;
    }
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) {
      inputY -= 1;
    }

    if (this.touchSteer.active) {
      inputX = THREE.MathUtils.clamp(inputX + this.touchSteer.x, -1, 1);
      inputY = THREE.MathUtils.clamp(inputY + this.touchSteer.y, -1, 1);
    }

    // 2. Turbo boost & Air-brake
    if (this.turboBuffered > 0) {
      this.turboBuffered -= dt;
    }
    const wantsTurbo =
      this.heldKeys.has('Space') || this.turboBuffered > 0;
    const wantsBrake =
      this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');

    if (wantsTurbo && this.turbo > 2) {
      this.isTurboActive = true;
      this.turbo = Math.max(0, this.turbo - 34 * dt);
    } else {
      this.isTurboActive = false;
      this.turbo = Math.min(100, this.turbo + 9.5 * dt);
    }

    const baseCruise = 50 + difficulty * 32;
    this.targetForwardSpeed = this.isTurboActive
      ? baseCruise * 1.48
      : wantsBrake
        ? baseCruise * 0.72
        : baseCruise;
    this.forwardSpeed = THREE.MathUtils.damp(
      this.forwardSpeed,
      this.targetForwardSpeed,
      5.5,
      dt
    );

    // 3. Lateral & vertical flight physics with responsive banking
    const steerSpeedX = 32;
    const steerSpeedY = 25;
    this.playerVel.x = THREE.MathUtils.damp(
      this.playerVel.x,
      inputX * steerSpeedX,
      7.5,
      dt
    );
    this.playerVel.y = THREE.MathUtils.damp(
      this.playerVel.y,
      inputY * steerSpeedY,
      7.5,
      dt
    );

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.y += this.playerVel.y * dt;
    this.playerPos.z -= this.forwardSpeed * dt;

    // Soft aerodynamic corridor bounds (gently push back rather than hard invisible wall)
    const maxX = 24;
    const minY = -8;
    const maxY = 22;
    if (this.playerPos.x > maxX) {
      this.playerPos.x = maxX;
      this.playerVel.x = Math.min(0, this.playerVel.x);
    } else if (this.playerPos.x < -maxX) {
      this.playerPos.x = -maxX;
      this.playerVel.x = Math.max(0, this.playerVel.x);
    }

    if (this.playerPos.y > maxY) {
      this.playerPos.y = maxY;
      this.playerVel.y = Math.min(0, this.playerVel.y);
    } else if (this.playerPos.y < minY) {
      this.playerPos.y = minY;
      this.playerVel.y = Math.max(0, this.playerVel.y);
    }

    // Distance & passive flight score
    const distDelta = this.forwardSpeed * dt;
    this.distance += distDelta;
    this.score += distDelta * 0.65 * this.combo;

    // Combo decay timer
    if (this.combo > 1) {
      this.comboTimer -= dt * 0.16;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    // Invulnerability blink & damage flash decay
    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
      if (this.cameraMode === 'chase') {
        this.glider.group.visible = Math.floor(this.invulnTimer * 16) % 2 === 0;
      }
      if (this.invulnTimer <= 0 && this.cameraMode === 'chase') {
        this.glider.group.visible = true;
      }
    }
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);

    // 4. Glider attitude (bank, pitch, yaw, propeller & rudder animation)
    const targetBank = -inputX * 0.68;
    const targetPitch = inputY * 0.42;
    const targetYaw = -inputX * 0.16;

    this.bankAngle = THREE.MathUtils.damp(this.bankAngle, targetBank, 8.5, dt);
    this.pitchAngle = THREE.MathUtils.damp(this.pitchAngle, targetPitch, 8.5, dt);
    this.yawAngle = THREE.MathUtils.damp(this.yawAngle, targetYaw, 8.5, dt);

    this.glider.group.position.copy(this.playerPos);
    this.glider.group.rotation.set(this.pitchAngle, this.yawAngle, this.bankAngle, 'YXZ');

    // Animate spinning propeller, V-tail rudders, and thruster glow
    this.glider.propellerHub.rotation.z += dt * (28 + (this.isTurboActive ? 22 : 0));
    this.glider.leftRudder.rotation.x = inputY * 0.25 - inputX * 0.18;
    this.glider.rightRudder.rotation.x = inputY * 0.25 + inputX * 0.18;
    this.mats.thrusterGlow.emissiveIntensity = this.isTurboActive ? 4.2 : 1.9;
    this.glider.thrusterRing.scale.setScalar(
      this.isTurboActive ? 1.25 + Math.sin(this.simTime * 35) * 0.08 : 1.0
    );

    if (this.isTurboActive && Math.random() < 0.7) {
      this.emitParticles(
        this.playerPos.x,
        this.playerPos.y,
        this.playerPos.z + 2.6,
        1,
        0x38bdf8,
        5
      );
    }

    // 5. Update sky, lighting, and drifting clouds
    const zoneProgress = this.distance / 1400;
    this.skyEnv.update(this.playerPos.z, dt, zoneProgress);

    // 6. Spawn ahead & update world entities + collisions
    while (this.nextSpawnZ > this.playerPos.z - 280) {
      this.spawnWaveAhead(false);
    }
    while (this.nextIslandZ > this.playerPos.z - 320) {
      this.spawnIslandPair(this.nextIslandZ);
      this.nextIslandZ -= 55;
    }

    this.updateEntitiesAndCollisions(dt);
    this.updateIslands();
    this.updateParticles(dt);
    this.updateContrails();

    // 7. Smooth Chase / Cockpit Camera + Turbo FOV widening
    const targetFov = this.isTurboActive ? 78 : wantsBrake ? 56 : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6.5, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.cameraMode === 'chase') {
      _v1.set(
        this.playerPos.x * 0.72,
        this.playerPos.y + 3.6 - this.pitchAngle * 2.2,
        this.playerPos.z + 12.2
      );
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _v1.x, 8.5, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _v1.y, 8.5, dt);
      this.camPos.z = _v1.z;

      _v2.set(
        this.playerPos.x * 0.92,
        this.playerPos.y + 0.8 + this.pitchAngle * 6.5,
        this.playerPos.z - 26
      );
      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _v2.x, 10, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _v2.y, 10, dt);
      this.camLook.z = _v2.z;
    } else {
      // Cockpit view anchored inside canopy
      this.glider.group.updateMatrixWorld();
      _v1.copy(this.glider.cockpitAnchorLocal).applyMatrix4(this.glider.group.matrixWorld);
      this.camPos.copy(_v1);

      _v2.set(0, 0.3, -32).applyQuaternion(this.glider.group.quaternion).add(this.playerPos);
      this.camLook.copy(_v2);
    }

    this.applyCameraWithShake();

    // 8. Audio & HUD updates
    const speedNorm = THREE.MathUtils.clamp((this.forwardSpeed - 35) / 80, 0, 1);
    soundEngine.updateFlightAmbience(true, speedNorm, this.isTurboActive);

    if (this.score > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      this.isNewBest = true;
    }

    this.pushHud(false);
  }

  private applyCameraWithShake(): void {
    this.camera.position.copy(this.camPos);
    if (this.shakeIntensity > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity * 1.4;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 1.4;
    }
    this.camera.lookAt(this.camLook);
    if (this.cameraMode === 'chase' && this.phase === 'playing') {
      this.camera.rotation.z += this.bankAngle * 0.14;
    } else if (this.cameraMode === 'cockpit' && this.phase === 'playing') {
      this.camera.rotation.z += this.bankAngle * 0.55;
    }
  }

  private updateEntitiesAndCollisions(dt: number): void {
    const px = this.playerPos.x;
    const py = this.playerPos.y;
    const pz = this.playerPos.z;
    const cleanupZ = pz + 32;

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const ent = this.entities[i];

      if (ent.z > cleanupZ) {
        this.scene.remove(ent.group);
        if (ent.kind === 'mine') {
          ent.coreMat.dispose();
        }
        this.entities.splice(i, 1);
        continue;
      }

      if (ent.kind === 'ring') {
        ent.innerRing.rotation.z += ent.spinSpeed * dt;
        ent.group.rotation.z += ent.spinSpeed * 0.25 * dt;

        // Check ring passage when plane crosses Z plane
        if (!ent.passed && !ent.missed && Math.abs(pz - ent.z) < 2.2) {
          const dx = px - ent.x;
          const dy = py - ent.y;
          const distSq = dx * dx + dy * dy;
          if (distSq <= 4.7 * 4.7) {
            ent.passed = true;
            ent.portal.visible = false;
            this.ringsPassed++;
            this.combo = Math.min(8, this.combo + 1);
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.comboTimer = 1.0;
            this.turbo = Math.min(100, this.turbo + 18);
            this.score += 150 * this.combo;

            this.emitParticles(ent.x, ent.y, ent.z, 26, 0xfbbf24, 15);
            soundEngine.playRingPass(this.combo);
          }
        } else if (!ent.passed && !ent.missed && pz < ent.z - 3.5) {
          ent.missed = true;
          this.combo = 1;
          this.comboTimer = 0;
        }
      } else if (ent.kind === 'shard') {
        if (!ent.collected) {
          ent.crystal.rotation.y += dt * 2.4;
          ent.gimbalA.rotation.x += dt * 1.8;
          ent.gimbalB.rotation.y += dt * 2.1;
          ent.group.position.y =
            ent.y + Math.sin(this.simTime * 2.8 + ent.phaseOffset) * 0.7;

          const dx = px - ent.x;
          const dy = py - ent.group.position.y;
          const dz = pz - ent.z;
          if (dx * dx + dy * dy + dz * dz < 3.4 * 3.4) {
            ent.collected = true;
            ent.group.visible = false;
            this.turbo = Math.min(100, this.turbo + 38);
            this.score += 120 * this.combo;
            this.emitParticles(ent.x, ent.group.position.y, ent.z, 24, 0x2dd4bf, 14);
            soundEngine.playShardPickup();
          }
        }
      } else if (ent.kind === 'thermal') {
        for (let r = 0; r < ent.rings.length; r++) {
          const ring = ent.rings[r];
          ring.position.y += dt * 6.5;
          if (ring.position.y > 9) ring.position.y = -7;
        }
        if (!ent.triggered && Math.abs(pz - ent.z) < 3.6) {
          const dx = px - ent.x;
          if (Math.abs(dx) < 4.5 && py > ent.y - 8 && py < ent.y + 11) {
            ent.triggered = true;
            this.playerVel.y += 14;
            this.turbo = Math.min(100, this.turbo + 28);
            this.score += 80 * this.combo;
            this.emitParticles(px, py, pz, 18, 0xfde68a, 12);
            soundEngine.playThermalBoost();
          }
        }
      } else if (ent.kind === 'spire') {
        ent.rotor.rotation.z += ent.bladeSpeed * dt;

        if (!ent.hit && this.invulnTimer <= 0 && Math.abs(pz - ent.z) < 2.1) {
          const dx = px - ent.x;
          // Check pylon column collision or spinning rotor hub collision
          const hitPillar = Math.abs(dx) < 2.2 && py < ent.y + 6.5;
          const hubY = ent.y + 6.2;
          const distHubSq = dx * dx + (py - hubY) * (py - hubY);
          const hitHub = distHubSq < 2.8 * 2.8;

          if (hitPillar || hitHub) {
            ent.hit = true;
            this.handleDamage();
          }
        }
      } else if (ent.kind === 'mine') {
        // Patrol side-to-side & telegraph bright pulsing flare when glider approaches
        ent.x =
          ent.baseX + Math.sin(this.simTime * ent.patrolSpeed + ent.phaseOffset) * ent.patrolAmp;
        ent.y =
          ent.baseY + Math.cos(this.simTime * ent.patrolSpeed * 0.8 + ent.phaseOffset) * 1.4;
        ent.group.position.set(ent.x, ent.y, ent.z);
        ent.group.rotation.y += dt * 1.2;
        ent.halo.rotation.x += dt * 2.8;

        const distZ = ent.z - pz; // negative when ahead of player
        const isTelegraphing = distZ < 0 && distZ > -75;
        const pulse = isTelegraphing
          ? 2.2 + Math.sin(this.simTime * 18) * 1.6
          : 1.2;
        ent.coreMat.emissiveIntensity = pulse;
        ent.halo.scale.setScalar(
          isTelegraphing ? 1.12 + Math.sin(this.simTime * 18) * 0.14 : 1.0
        );

        if (!ent.hit && this.invulnTimer <= 0) {
          const dx = px - ent.x;
          const dy = py - ent.y;
          const dz = pz - ent.z;
          if (dx * dx + dy * dy + dz * dz < 3.0 * 3.0) {
            ent.hit = true;
            ent.group.visible = false;
            this.handleDamage();
          }
        }
      }
    }
  }

  private updateIslands(): void {
    const cleanupZ = this.playerPos.z + 65;
    for (let i = this.islands.length - 1; i >= 0; i--) {
      const isl = this.islands[i];
      if (isl.z > cleanupZ) {
        this.scene.remove(isl.group);
        this.islands.splice(i, 1);
        continue;
      }
      isl.group.position.y =
        isl.y + Math.sin(this.simTime * 0.65 + isl.bobOffset) * 0.85;
    }
  }

  private handleDamage(): void {
    this.hull = Math.max(0, this.hull - 1);
    this.combo = 1;
    this.comboTimer = 0;
    this.invulnTimer = 1.65;
    this.hitstopTimer = 0.048; // 48ms tactile impact hitstop
    this.shakeIntensity = 1.0;
    this.damageFlash = 1.0;

    this.emitParticles(
      this.playerPos.x,
      this.playerPos.y,
      this.playerPos.z,
      36,
      0xff5a36,
      18
    );
    soundEngine.playImpact();

    if (this.hull <= 0) {
      this.triggerGameOver();
    } else {
      this.pushHud(true);
    }
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.heldKeys.clear();
    soundEngine.updateFlightAmbience(false, 0, false);
    if (this.score >= this.bestScore) {
      this.bestScore = Math.floor(this.score);
      saveBestScore(this.bestScore);
    }
    this.glider.group.visible = true;
    this.pushHud(true);
  }

  private stepTitleFlyby(dt: number): void {
    // Sweeping scenic cruise for the live Title Screen
    this.playerPos.z -= 26 * dt;
    this.playerPos.x = Math.sin(this.simTime * 0.45) * 4.5;
    this.playerPos.y = 5 + Math.cos(this.simTime * 0.6) * 1.4;

    this.glider.group.position.copy(this.playerPos);
    this.glider.group.rotation.set(
      Math.sin(this.simTime * 0.6) * 0.08,
      0,
      -Math.cos(this.simTime * 0.45) * 0.22,
      'YXZ'
    );
    this.glider.propellerHub.rotation.z += dt * 26;

    // Gentle orbital camera sweeping around the starboard side so the left screen stays calm for the title lockup
    const angle = 0.42 + Math.sin(this.simTime * 0.28) * 0.24;
    this.camera.position.set(
      this.playerPos.x + Math.sin(angle) * 11.5,
      this.playerPos.y + 3.2 + Math.sin(this.simTime * 0.35) * 0.8,
      this.playerPos.z + Math.cos(angle) * 11.5
    );
    this.camera.lookAt(
      this.playerPos.x - 2.6,
      this.playerPos.y + 0.4,
      this.playerPos.z - 6.0
    );

    this.skyEnv.update(this.playerPos.z, dt, 0.15);

    while (this.nextSpawnZ > this.playerPos.z - 280) {
      this.spawnWaveAhead(true);
    }
    while (this.nextIslandZ > this.playerPos.z - 320) {
      this.spawnIslandPair(this.nextIslandZ);
      this.nextIslandZ -= 55;
    }

    // Cleanup passed title rings/islands cleanly
    const cleanupZ = this.playerPos.z + 35;
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const ent = this.entities[i];
      if (ent.z > cleanupZ) {
        this.scene.remove(ent.group);
        if (ent.kind === 'mine') ent.coreMat.dispose();
        this.entities.splice(i, 1);
      } else if (ent.kind === 'ring') {
        ent.innerRing.rotation.z += ent.spinSpeed * dt;
      } else if (ent.kind === 'shard') {
        ent.crystal.rotation.y += dt * 2;
      }
    }
    this.updateIslands();
    this.updateContrails();
  }

  private stepGameOverDrift(dt: number): void {
    this.skyEnv.update(this.playerPos.z, dt, this.distance / 1400);
    this.updateParticles(dt);

    // Slow dramatic orbit around the damaged glider
    const orbit = this.simTime * 0.45;
    this.camera.position.set(
      this.playerPos.x + Math.sin(orbit) * 12,
      this.playerPos.y + 4.5,
      this.playerPos.z + Math.cos(orbit) * 12
    );
    this.camera.lookAt(this.playerPos);
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 50) return; // ~20Hz HUD state sync, zero WebGL stutter
    this.lastHudPush = now;

    const zoneIndex = Math.floor(this.distance / 1400) % ZONE_NAMES.length;
    this.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      bestScore: Math.floor(this.bestScore),
      distance: Math.floor(this.distance),
      ringsPassed: this.ringsPassed,
      combo: this.combo,
      maxCombo: this.maxCombo,
      comboTimer: this.comboTimer,
      hull: this.hull,
      maxHull: this.maxHull,
      turbo: Math.round(this.turbo),
      isTurboActive: this.isTurboActive,
      speedKmh: Math.round(this.forwardSpeed * 3.8),
      zoneIndex,
      zoneName: ZONE_NAMES[zoneIndex],
      cameraMode: this.cameraMode,
      isNewBest: this.isNewBest,
      damageFlash: this.damageFlash,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLostBound);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    soundEngine.updateFlightAmbience(false, 0, false);

    this.entities.forEach((e) => {
      if (e.kind === 'mine') e.coreMat.dispose();
    });
    this.particleGeo.dispose();
    (this.particlePoints.material as THREE.Material).dispose();
    this.leftTrailLine.geometry.dispose();
    this.rightTrailLine.geometry.dispose();

    this.glider.dispose();
    this.pool.dispose();
    this.skyEnv.dispose();
    this.mats.dispose();
    this.renderer.dispose();

    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
