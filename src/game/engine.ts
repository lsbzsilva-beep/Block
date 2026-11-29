import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SoundSystem } from './audio';
import { buildFirstPersonWeapon, createAnimalRig, createLootMesh, createZombieRig, type WeaponRefs } from './entities';
import { createMaterialBank, type MaterialBank, type ZombieAppearance } from './textures';
import {
  KEY_LABELS,
  LOOT_DEFINITIONS,
  WEAPON_STATS,
  type AABB,
  type AlarmZone,
  type AnimalEntity,
  type BannerMessage,
  type BuiltWorldChunk,
  type ChunkSavedState,
  type DifficultyMode,
  type ExplosiveBarrel,
  type HudSnapshot,
  type KeyId,
  type LightSourceAnchor,
  type LootType,
  type MatchStartConfig,
  type MinimapBuilding,
  type MinimapMarker,
  type MinimapRoad,
  type StartTimePreset,
  type ThrownGrenade,
  type ToxicProjectile,
  type UndergroundZone,
  type WeaponId,
  type WorldInteractable,
  type ZombieClass,
  type ZombieEntity,
} from './types';
import {
  CHUNK_SIZE,
  CITY_HALF_SIZE,
  configureProceduralTerrain,
  CREEK_WATER_Y,
  getChunkBiome,
  getCreekDistance,
  getCreekInfo,
  getForestBlend,
  getTerrainHeight,
  hashSeedString,
  MAP_HALF_SIZE,
  WORLD_BOUND,
} from './terrain';
import {
  buildWorldChunk,
  type SmokeAnchor,
} from './world';

export interface GameCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onBanner: (msg: BannerMessage) => void;
  onScreenFlash: (kind: 'damage' | 'pickup' | 'toxic') => void;
  onHitMarker: (crit: boolean) => void;
  onGameOver: (reason: string, day: number, kills: number) => void;
  onWorkbenchToggle: (open: boolean) => void;
  onBackpackToggle?: (open: boolean) => void;
  onFpsUpdate?: (fps: number) => void;
}

interface WorldLootItem {
  id?: string;
  chunkKey?: string;
  mesh: THREE.Group;
  baseY: number;
  type: LootType;
  phase: number;
}

interface ParticleItem {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

// Reusable scratch objects (zero GC in render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

// Palette stops matching rich shader golden-hour sunset, crisp blue daylight & moody night
const _dayHorizon = new THREE.Color(0x8bc6f5);
const _dayZenith = new THREE.Color(0x1d4e89);
const _sunsetHorizon = new THREE.Color(0xfc8c2b);
const _sunsetMid = new THREE.Color(0xe05832);
const _sunsetZenith = new THREE.Color(0x1a1a3d);
const _nightHorizon = new THREE.Color(0x131c30);
const _nightZenith = new THREE.Color(0x060b18);

const _sunDuskColor = new THREE.Color(0xff943d);
const _sunDayColor = new THREE.Color(0xffe8ba);
const _hemiDaySky = new THREE.Color(0xaed4f7);
const _hemiSunsetSky = new THREE.Color(0xd97336);
const _hemiNightSky = new THREE.Color(0x2d3a50);
const _hemiDayGround = new THREE.Color(0x3f4738);
const _hemiNightGround = new THREE.Color(0x141a26);
const _forestDayFog = new THREE.Color(0x637d62);
const _forestNightFog = new THREE.Color(0x0c1713);

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private callbacks: GameCallbacks;
  public sound = new SoundSystem();

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private skyDomeMat: THREE.ShaderMaterial;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private pooledLightA: THREE.PointLight;
  private sunGroup = new THREE.Group();
  private sunCoronaMesh: THREE.Mesh | null = null;
  private sunCoronaMat: THREE.MeshBasicMaterial | null = null;
  private sunCoronaTex: THREE.CanvasTexture | null = null;
  private moonGroup = new THREE.Group();
  private starPoints: THREE.Points | null = null;
  private forestFactor = 0;
  private waterProximity = 0;
  private clouds: THREE.Group[] = [];
  private cloudMat: THREE.MeshLambertMaterial | null = null;

  private materials!: MaterialBank;
  private zombieAppearances!: Record<ZombieClass, ZombieAppearance[]>;
  private worldRootGroup = new THREE.Group();
  private activeChunks = new Map<string, BuiltWorldChunk>();
  private chunkSavedStates = new Map<string, ChunkSavedState>();
  private chunkAnimals = new Map<string, AnimalEntity[]>();
  private nextAnimalId = 1;
  private colliders: AABB[] = [];
  private interactables: WorldInteractable[] = [];
  private spatialCells = new Map<number, AABB[]>();
  private interactableCells = new Map<number, WorldInteractable[]>();
  private checkedColliders = new Set<AABB>();
  private readonly CELL_SIZE = 16;
  private lightAnchors: LightSourceAnchor[] = [];
  private beaconLight: THREE.Mesh | null = null;
  private minimapBuildings: MinimapBuilding[] = [];
  private minimapRoads: MinimapRoad[] = [];
  private minimapMarkers: MinimapMarker[] = [];
  private explosiveBarrels: ExplosiveBarrel[] = [];
  private undergroundZones: UndergroundZone[] = [];
  private alarmZones: AlarmZone[] = [];
  private minimapStaticCanvas: HTMLCanvasElement | null = null;
  private minimapStaticHalfPx = 180;
  private skyDome!: THREE.Mesh;
  private minimapStaticScale = 0.45;
  private minimapCacheCenterX = 999999;
  private minimapCacheCenterZ = 999999;
  private lastStreamCamX = 99999;
  private lastStreamCamZ = 99999;
  private lastStreamMode = '';
  private animalGroup = new THREE.Group();
  private animals: AnimalEntity[] = [];
  private workbenchPos = new THREE.Vector3(-4, 0, -4);
  private weapon!: WeaponRefs;
  private zombieTargets: THREE.Object3D[] = [];
  private rayOriginScratch = new THREE.Vector3();
  private rayDirScratch = new THREE.Vector3();
  private aimNdc = new THREE.Vector2(0, 0);

  private currentSeedStr = 'ZONA-4829';
  private currentSeedNum = hashSeedString('ZONA-4829');
  private difficultyMode: DifficultyMode = 'normal';
  private playerZoomOffset = 0;

  private zombies: ZombieEntity[] = [];
  private worldLoot: WorldLootItem[] = [];
  private particles: ParticleItem[] = [];
  private shellCasings: ParticleItem[] = [];
  private tracers: Array<{ mesh: THREE.Mesh; life: number }> = [];
  private toxicProjectiles: ToxicProjectile[] = [];
  private thrownGrenades: ThrownGrenade[] = [];
  private smokeAnchors: SmokeAnchor[] = [];
  private smokePuffs: Array<{ mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; life: number; maxLife: number; driftX: number; driftZ: number; riseSpeed: number; maxAlpha: number }> = [];
  private smokePool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial }> = [];
  private smokeGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
  private particleGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  private particleMats = new Map<number, THREE.MeshBasicMaterial>();
  private casingGeo = new THREE.BoxGeometry(0.025, 0.025, 0.06);
  private casingMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  private tracerGeo = new THREE.BoxGeometry(0.03, 0.03, 1);
  private spitGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  private smokeTimer = 0;

  private raycaster = new THREE.Raycaster();
  private frameId = 0;
  private destroyed = false;
  private lastTime = performance.now();
  private fpsFrames = 0;
  private fpsLastSample = performance.now();
  private bannerId = 0;
  private hudThrottle = 0;
  private stepTimer = 0;
  private lightningTimer = 22;
  private lightningFlash = 0;
  private cameraShake = 0;
  private mouseDragLooking = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  private timeSystem = {
    hour: 17.4, // Starts at vibrant Golden Hour sunset matching shaders aesthetic!
    day: 1,
    hoursPerSecond: 24 / 420,
    isNight: false,
    nightFactor: 0,
  };

  private gameState = {
    running: false,
    gameOver: false,
    modalOpen: false,
    spawnTimer: 0,
    hordeTimer: 36,
    patrolTimer: 22,
  };

  private fullBagCooldown = 0;

  private player = {
    pos: new THREE.Vector3(0, 1.7, 12),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0.03,
    pitch: 0.02,
    radius: 0.38,
    height: 1.8,
    onGround: true,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    hunger: 100,
    thirst: 100,
    bleeding: false,
    scrap: 3,
    kills: 0,
    grenades: 2,
    backpackMax: 24,
    backpack: {
      food: 1,
      water: 1,
      medkit: 1,
      ammo: 0,
      scrap: 3,
      grenade: 2,
    } as Record<LootType, number>,
    weaponLevel: 1,
    activeWeapon: 'm4' as WeaponId,
    unlockedWeapons: ['m4'] as WeaponId[],
    keys: [] as KeyId[],
    weaponAmmo: {
      m4: { clip: 30, maxClip: 30 },
      shotgun: { clip: 8, maxClip: 8 },
      rifle: { clip: 6, maxClip: 6 },
      crowbar: { clip: 0, maxClip: 0 },
    } as Record<WeaponId, { clip: number; maxClip: number }>,
    sprinting: false,
    ads: false,
    flashlightOn: false,
    ammoClip: 30,
    maxClip: 30,
    ammoReserve: 120,
    reloading: false,
    reloadTimer: 0,
    shootCooldown: 0,
    bashCooldown: 0,
    recoilOffset: 0,
    boltOffset: 0,
    bobTimer: 0,
    invulnTimer: 0,
    flyMode: false,
  };

  public input = {
    moveX: 0,
    moveY: 0,
    isShooting: false,
    flyUp: false,
    flyDown: false,
    keys: {} as Record<string, boolean>,
  };

  constructor(container: HTMLElement, callbacks: GameCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.renderer = new THREE.WebGLRenderer({ antialias: !this.isSoftwareGl });
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const initW = Math.max(1, container.clientWidth || window.innerWidth || 1);
    const initH = Math.max(1, container.clientHeight || window.innerHeight || 1);
    const targetDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.setSize(initW, initH);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xff7b1a);
    this.scene.fog = new THREE.FogExp2(0xff7b1a, 0.0046);

    this.camera = new THREE.PerspectiveCamera(
      72,
      initW / initH,
      0.1,
      680
    );
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Gradient Sky Dome for authentic sunset/day/night vertical gradient
    this.skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uHorizon: { value: new THREE.Color(0xff8c2b) },
        uMid: { value: new THREE.Color(0xd9466a) },
        uZenith: { value: new THREE.Color(0x3b1d5e) },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uHorizon;
        uniform vec3 uMid;
        uniform vec3 uZenith;
        varying vec3 vLocalPos;
        void main() {
          float h = clamp(normalize(vLocalPos).y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenith, smoothstep(0.25, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(620, 12, 8), this.skyDomeMat);
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight(0xbfe0ff, 0x75855c, 1.12);
    this.hemiLight.position.set(0, 80, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff9e8, 1.85);
    this.sunLight.position.set(35, 75, -55);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowMapSize = this.isSoftwareGl ? 512 : 1024;
    this.sunLight.shadow.mapSize.width = shadowMapSize;
    this.sunLight.shadow.mapSize.height = shadowMapSize;
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.03;
    const shadowExtent = 32;
    this.sunLight.shadow.camera.left = -shadowExtent;
    this.sunLight.shadow.camera.right = shadowExtent;
    this.sunLight.shadow.camera.top = shadowExtent;
    this.sunLight.shadow.camera.bottom = -shadowExtent;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Pooled PointLight (snapped dynamically to nearest fire barrel / lamp!)
    this.pooledLightA = new THREE.PointLight(0xff6d1f, 0, 18, 1.6);
    this.scene.add(this.pooledLightA);

    this.setupSkyBodies();
    const bank = createMaterialBank(this.renderer);
    this.materials = bank.materials;
    this.zombieAppearances = bank.zombieAppearances;

    this.scene.add(this.worldRootGroup);
    this.scene.add(this.animalGroup);
    this.resetWorldForSeed(this.currentSeedNum);

    this.weapon = buildFirstPersonWeapon(this.camera, this.materials);

    this.bindEvents();
    this.updateDayNightCycle(0);
    this.emitHud();
    this.startLoop();
  }

  private cellKey(cx: number, cz: number): number {
    return ((cx & 0xffff) << 16) | (cz & 0xffff);
  }

  private getOrCreateChunkSavedState(chunkKey: string): ChunkSavedState {
    let state = this.chunkSavedStates.get(chunkKey);
    if (!state) {
      state = {
        lootedIds: new Set<string>(),
        openedDoorIds: new Set<string>(),
        unlockedDoorIds: new Set<string>(),
        explodedBarrelIds: new Set<string>(),
        collectedLootIds: new Set<string>(),
        triggeredAlarmIds: new Set<string>(),
      };
      this.chunkSavedStates.set(chunkKey, state);
    }
    return state;
  }

  private unloadChunk(key: string): void {
    const chunk = this.activeChunks.get(key);
    if (!chunk) return;
    this.worldRootGroup.remove(chunk.group);
    chunk.dispose();
    this.activeChunks.delete(key);

    const chunkAns = this.chunkAnimals.get(key);
    if (chunkAns) {
      for (let i = 0; i < chunkAns.length; i++) {
        this.animalGroup.remove(chunkAns[i].root);
      }
      this.chunkAnimals.delete(key);
    }

    for (let i = this.worldLoot.length - 1; i >= 0; i--) {
      if (this.worldLoot[i].chunkKey === key) {
        this.scene.remove(this.worldLoot[i].mesh);
        this.worldLoot.splice(i, 1);
      }
    }
  }

  private loadChunk(cx: number, cz: number): void {
    const key = `${cx},${cz}`;
    if (this.activeChunks.has(key)) return;
    const saved = this.chunkSavedStates.get(key);
    const chunk = buildWorldChunk(cx, cz, this.currentSeedNum, this.materials, this.isSoftwareGl, saved);
    this.activeChunks.set(key, chunk);
    this.worldRootGroup.add(chunk.group);

    if (chunk.animalSpawns.length > 0) {
      const spawned: AnimalEntity[] = [];
      chunk.animalSpawns.forEach((sp) => {
        const idx = this.nextAnimalId++;
        const rig = createAnimalRig(sp.species, this.isSoftwareGl);
        rig.root.position.set(sp.x, sp.y, sp.z);
        rig.root.rotation.y = sp.angle;
        this.animalGroup.add(rig.root);
        const speed =
          sp.species === 'bird'
            ? 6.5
            : sp.species === 'deer'
              ? 2.4
              : sp.species === 'fox'
                ? 3.1
                : 1.9;
        spawned.push({
          id: idx,
          species: sp.species,
          pos: new THREE.Vector3(sp.x, sp.y, sp.z),
          homePos: new THREE.Vector3(sp.x, sp.y, sp.z),
          angle: sp.angle,
          baseY: sp.y,
          speed,
          phase: idx * 1.37,
          wanderTimer: 1.5 + (idx % 4),
          idleTimer: sp.species === 'bird' ? 0 : idx % 3 === 0 ? 1.5 : 0,
          fleeTimer: 0,
          root: rig.root,
          headPivot: rig.headPivot,
          tailPivot: rig.tailPivot,
          leftWingPivot: rig.leftWingPivot,
          rightWingPivot: rig.rightWingPivot,
          legPivots: rig.legPivots,
        });
      });
      this.chunkAnimals.set(key, spawned);
    }

    for (let i = 0; i < chunk.lootSpawns.length; i++) {
      const sp = chunk.lootSpawns[i];
      if (saved?.collectedLootIds.has(sp.id)) continue;
      this.spawnLootItem(sp.x, sp.y, sp.z, sp.type, sp.id, key);
    }
  }

  private rebuildActiveAggregates(): void {
    this.colliders = [];
    this.interactables = [];
    this.lightAnchors = [];
    this.explosiveBarrels = [];
    this.undergroundZones = [];
    this.alarmZones = [];
    this.minimapBuildings = [];
    this.minimapRoads = [];
    this.minimapMarkers = [];
    this.smokeAnchors = [];
    this.animals = [];
    this.beaconLight = null;
    this.workbenchPos = new THREE.Vector3(-4, 0, -4);

    this.activeChunks.forEach((chunk) => {
      for (let i = 0; i < chunk.colliders.length; i++) this.colliders.push(chunk.colliders[i]);
      for (let i = 0; i < chunk.interactables.length; i++) this.interactables.push(chunk.interactables[i]);
      for (let i = 0; i < chunk.lightAnchors.length; i++) this.lightAnchors.push(chunk.lightAnchors[i]);
      for (let i = 0; i < chunk.explosiveBarrels.length; i++) this.explosiveBarrels.push(chunk.explosiveBarrels[i]);
      for (let i = 0; i < chunk.undergroundZones.length; i++) this.undergroundZones.push(chunk.undergroundZones[i]);
      for (let i = 0; i < chunk.alarmZones.length; i++) this.alarmZones.push(chunk.alarmZones[i]);
      for (let i = 0; i < chunk.minimapBuildings.length; i++) this.minimapBuildings.push(chunk.minimapBuildings[i]);
      for (let i = 0; i < chunk.minimapRoads.length; i++) this.minimapRoads.push(chunk.minimapRoads[i]);
      for (let i = 0; i < chunk.minimapMarkers.length; i++) this.minimapMarkers.push(chunk.minimapMarkers[i]);
      for (let i = 0; i < chunk.smokeAnchors.length; i++) this.smokeAnchors.push(chunk.smokeAnchors[i]);
      if (chunk.beaconLight) this.beaconLight = chunk.beaconLight;
      if (chunk.workbenchPos) this.workbenchPos = chunk.workbenchPos;

      const chunkAns = this.chunkAnimals.get(chunk.key);
      if (chunkAns) {
        for (let i = 0; i < chunkAns.length; i++) this.animals.push(chunkAns[i]);
      }
    });

    this.spatialCells.clear();
    const cs = this.CELL_SIZE;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const x0 = Math.floor(c.minX / cs);
      const x1 = Math.floor(c.maxX / cs);
      const z0 = Math.floor(c.minZ / cs);
      const z1 = Math.floor(c.maxZ / cs);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const key = this.cellKey(cx, cz);
          let list = this.spatialCells.get(key);
          if (!list) {
            list = [];
            this.spatialCells.set(key, list);
          }
          list.push(c);
        }
      }
    }

    this.interactableCells.clear();
    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      const cx = Math.floor(it.x / cs);
      const cz = Math.floor(it.z / cs);
      const key = this.cellKey(cx, cz);
      let list = this.interactableCells.get(key);
      if (!list) {
        list = [];
        this.interactableCells.set(key, list);
      }
      list.push(it);
    }
  }

  private resetWorldForSeed(seed: number, centerX = 0, centerZ = 0): void {
    Array.from(this.activeChunks.keys()).forEach((k) => this.unloadChunk(k));
    this.chunkSavedStates.clear();
    this.worldLoot.forEach((l) => this.scene.remove(l.mesh));
    this.worldLoot.length = 0;
    this.clearSmokePuffs();
    this.nextAnimalId = 1;

    configureProceduralTerrain(seed);
    this.lastStreamCamX = 999999;
    this.lastStreamCamZ = 999999;

    const ccx = Math.round(centerX / CHUNK_SIZE);
    const ccz = Math.round(centerZ / CHUNK_SIZE);
    for (let dcx = -2; dcx <= 2; dcx++) {
      for (let dcz = -2; dcz <= 2; dcz++) {
        this.loadChunk(ccx + dcx, ccz + dcz);
      }
    }
    this.rebuildActiveAggregates();
    this.minimapCacheCenterX = 999999;
    this.minimapCacheCenterZ = 999999;
    this.buildMinimapStaticCache(centerX, centerZ);
  }

  public setMinimapCanvas(el: HTMLCanvasElement | null): void {
    this.minimapCanvas = el;
  }

  private setupSkyBodies(): void {
    const sunCoreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(2.3, 1.9, 1.25),
      fog: false,
    });
    const sunCore = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 16), sunCoreMat);
    const sunHalo = new THREE.Mesh(
      new THREE.BoxGeometry(23, 23, 23),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.30, fog: false })
    );

    const coronaCanvas = document.createElement('canvas');
    coronaCanvas.width = 128;
    coronaCanvas.height = 128;
    const cctx = coronaCanvas.getContext('2d')!;
    const grad = cctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 248, 200, 1.0)');
    grad.addColorStop(0.28, 'rgba(255, 184, 88, 0.62)');
    grad.addColorStop(0.62, 'rgba(255, 118, 42, 0.22)');
    grad.addColorStop(1, 'rgba(255, 90, 30, 0.0)');
    cctx.fillStyle = grad;
    cctx.fillRect(0, 0, 128, 128);
    this.sunCoronaTex = new THREE.CanvasTexture(coronaCanvas);
    this.sunCoronaTex.colorSpace = THREE.SRGBColorSpace;
    this.sunCoronaMat = new THREE.MeshBasicMaterial({
      map: this.sunCoronaTex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.sunCoronaMesh = new THREE.Mesh(new THREE.PlaneGeometry(82, 82), this.sunCoronaMat);

    this.sunGroup.add(sunCore, sunHalo, this.sunCoronaMesh);
    this.scene.add(this.sunGroup);

    const moonCore = new THREE.Mesh(
      new THREE.BoxGeometry(11, 11, 11),
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1, fog: false })
    );
    this.moonGroup.add(moonCore);
    this.scene.add(this.moonGroup);

    const starGeo = new THREE.BufferGeometry();
    const starCount = 260;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 590;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 15;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe2e8f0, size: 1.6, transparent: true, opacity: 0, fog: false })
    );
    this.scene.add(this.starPoints);

    // Crisp shader-lit voxel clouds high in the sky
    this.cloudMat = new THREE.MeshLambertMaterial({
      color: 0xe87948,
      emissive: 0x9a3412,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.86,
      fog: false,
    });
    for (let i = 0; i < 28; i++) {
      const group = new THREE.Group();
      const blocks = 2 + Math.floor(Math.random() * 3);
      const partGeos: THREE.BufferGeometry[] = [];
      for (let b = 0; b < blocks; b++) {
        const w = 11 + Math.random() * 14;
        const d = 8 + Math.random() * 10;
        const g = new THREE.BoxGeometry(w, 1.3, d);
        g.translate((b - 1.0) * 6, (b % 2) * 0.45, (Math.random() - 0.5) * 4);
        partGeos.push(g);
      }
      const mergedCloudGeo = mergeGeometries(partGeos, false);
      partGeos.forEach((g) => g.dispose());
      if (mergedCloudGeo) {
        group.add(new THREE.Mesh(mergedCloudGeo, this.cloudMat));
      }
      group.position.set(
        (Math.random() - 0.5) * (MAP_HALF_SIZE * 2),
        74 + Math.random() * 22,
        (Math.random() - 0.5) * (MAP_HALF_SIZE * 2)
      );
      this.scene.add(group);
      this.clouds.push(group);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.handleCanvasMouseDown);
    window.addEventListener('mouseup', this.handleWindowMouseUp);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private clearInputs(): void {
    this.input.keys = {};
    this.input.moveX = 0;
    this.input.moveY = 0;
    this.input.isShooting = false;
    this.input.flyUp = false;
    this.input.flyDown = false;
    this.player.sprinting = false;
    this.mouseDragLooking = false;
  }

  private handleWindowBlur = (): void => {
    this.clearInputs();
  };

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const targetDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.setSize(w, h);
  };

  private handleContextMenu = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.input.keys[e.code] = true;

    if (!this.gameState.running || this.gameState.gameOver) return;
    if (e.code === 'Space' && !this.player.flyMode) this.jump();
    if (e.code === 'KeyH') this.toggleFlyMode();
    if (e.code === 'Digit1') this.switchWeapon('m4');
    if (e.code === 'Digit2') this.switchWeapon('shotgun');
    if (e.code === 'Digit3') this.switchWeapon('rifle');
    if (e.code === 'Digit4') this.switchWeapon('crowbar');
    if (e.code === 'KeyR') this.triggerReload();
    if (e.code === 'KeyF') this.toggleFlashlight();
    if (e.code === 'KeyQ') this.toggleAds();
    if (e.code === 'KeyV') this.meleeBash();
    if (e.code === 'KeyG') this.throwGrenade();
    if (e.code === 'KeyE') {
      if (this.gameState.modalOpen) this.setModalOpen(false);
      else this.interact();
    }
    if (e.code === 'KeyB' || e.code === 'KeyI') {
      this.callbacks.onBackpackToggle?.(!this.gameState.modalOpen);
    }
    if (e.code === 'ShiftLeft') {
      this.player.sprinting = true;
      this.player.ads = false;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.input.keys[e.code] = false;
    if (e.code === 'ShiftLeft') this.player.sprinting = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.gameState.running || this.gameState.gameOver || this.gameState.modalOpen) return;

    const sens = this.player.ads ? 0.0014 : 0.0024;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.player.yaw -= e.movementX * sens;
      this.player.pitch -= e.movementY * sens;
      this.player.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.player.pitch));
    } else if (this.mouseDragLooking) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.player.yaw -= dx * sens * 1.4;
      this.player.pitch -= dy * sens * 1.4;
      this.player.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.player.pitch));
    }
  };

  private handleCanvasMouseDown = (e: MouseEvent): void => {
    if (!this.gameState.running || this.gameState.gameOver || this.gameState.modalOpen) return;
    if (document.pointerLockElement !== this.renderer.domElement && this.renderer.domElement.requestPointerLock) {
      if (!('ontouchstart' in window)) {
        try {
          const maybePromise = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {});
          }
        } catch {
          // Pointer lock may be blocked inside preview iframes
        }
      }
    }
    this.mouseDragLooking = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    if (e.button === 0) {
      this.input.isShooting = true;
      this.shootWeapon();
    } else if (e.button === 2) {
      this.toggleAds();
    }
  };

  private handleWindowMouseUp = (): void => {
    this.input.isShooting = false;
    this.mouseDragLooking = false;
  };

  public applyLookDelta(dx: number, dy: number): void {
    if (!this.gameState.running || this.gameState.gameOver || this.gameState.modalOpen) return;
    const sens = this.player.ads ? 0.0032 : 0.0066;
    this.player.yaw -= dx * sens;
    this.player.pitch -= dy * sens;
    this.player.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.player.pitch));
  }

  public setModalOpen(open: boolean): void {
    this.gameState.modalOpen = open;
    this.clearInputs();
    if (open && document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.callbacks.onWorkbenchToggle(open);
  }

  public setPauseOverlay(open: boolean): void {
    this.gameState.modalOpen = open;
    this.clearInputs();
    if (open && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  private getBackpackUsed(): number {
    const b = this.player.backpack;
    return b.food + b.water + b.medkit + b.ammo + b.scrap + b.grenade;
  }

  private syncBackpackDerived(): void {
    this.player.scrap = this.player.backpack.scrap;
    this.player.grenades = this.player.backpack.grenade;
  }

  public useBackpackItem(type: LootType): boolean {
    if (this.player.backpack[type] <= 0) {
      this.sound.playEmpty();
      return false;
    }
    if (type === 'food') {
      if (this.player.hunger >= 99 && this.player.hp >= this.player.maxHp) {
        this.showBanner('SEM FOME', 'Sua fome e vida já estão cheias.');
        return false;
      }
      this.player.backpack.food--;
      this.player.hunger = Math.min(100, this.player.hunger + 35);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 10);
      this.sound.playPickup();
      this.callbacks.onScreenFlash('pickup');
    } else if (type === 'water') {
      if (this.player.thirst >= 99 && this.player.stamina >= 99) {
        this.showBanner('HIDRATADO', 'Sua sede e energia já estão cheias.');
        return false;
      }
      this.player.backpack.water--;
      this.player.thirst = Math.min(100, this.player.thirst + 40);
      this.player.stamina = Math.min(100, this.player.stamina + 30);
      this.sound.playPickup();
      this.callbacks.onScreenFlash('pickup');
    } else if (type === 'medkit') {
      if (this.player.hp >= this.player.maxHp && !this.player.bleeding) {
        this.showBanner('VIDA CHEIA', 'Você não precisa de atendimento médico agora.');
        return false;
      }
      this.player.backpack.medkit--;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 45);
      this.player.bleeding = false;
      this.sound.playPickup();
      this.callbacks.onScreenFlash('pickup');
    } else if (type === 'ammo') {
      this.player.backpack.ammo--;
      this.player.ammoReserve += 45;
      this.sound.playReload();
    } else if (type === 'grenade') {
      this.setPauseOverlay(false);
      this.callbacks.onBackpackToggle?.(false);
      this.throwGrenade();
      return true;
    } else if (type === 'scrap') {
      if (this.player.pos.distanceTo(this.workbenchPos) < 3.6) {
        this.callbacks.onBackpackToggle?.(false);
        this.setModalOpen(true);
      } else {
        this.showBanner('SUCATA TÁTICA', 'Use sua sucata na Bancada de Sobrevivência (E) na Praça Central.');
      }
      return false;
    }
    this.syncBackpackDerived();
    this.emitHud();
    return true;
  }

  public dropBackpackItem(type: LootType): boolean {
    if (this.player.backpack[type] <= 0) return false;
    this.player.backpack[type]--;
    this.syncBackpackDerived();
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize();
    const dx = THREE.MathUtils.clamp(this.player.pos.x + forward.x * 2.2, -WORLD_BOUND, WORLD_BOUND);
    const dz = THREE.MathUtils.clamp(this.player.pos.z + forward.z * 2.2, -WORLD_BOUND, WORLD_BOUND);
    const col = this.resolveWorldCollision(dx, this.player.pos.y - 1.5, dz, 0.25, 0.5);
    this.spawnLootItem(dx, col.floorY, dz, type);
    this.sound.playClick();
    this.emitHud();
    return true;
  }

  public previewProceduralSeed(seed: string): void {
    if (this.gameState.running) return;
    const cleanSeed = seed.trim() || 'ZONA-4829';
    const nextNum = hashSeedString(cleanSeed);
    if (nextNum === this.currentSeedNum) return;
    this.currentSeedStr = cleanSeed;
    this.currentSeedNum = nextNum;
    this.resetWorldForSeed(nextNum);
    this.sound.playClick();
  }

  public previewStartTime(startTime: StartTimePreset): void {
    if (this.gameState.running) return;
    this.timeSystem.hour = startTime === 'day' ? 7.0 : startTime === 'night' ? 22.0 : 17.4;
    this.updateDayNightCycle(0);
  }

  public startProceduralMatch(config: MatchStartConfig): void {
    this.sound.init();
    const cleanSeed = config.seed.trim() || 'ZONA-4829';
    const nextNum = hashSeedString(cleanSeed);
    this.currentSeedStr = cleanSeed;
    this.currentSeedNum = nextNum;
    this.difficultyMode = config.difficulty;
    this.startNewGame(config.startTime);
  }

  public returnToMenu(): void {
    if (document.pointerLockElement) document.exitPointerLock();
    this.gameState.running = false;
    this.gameState.gameOver = false;
    this.gameState.modalOpen = false;
    this.player.flyMode = false;
    this.clearInputs();
    this.weapon.weaponPivot.visible = true;
  }

  public startNewGame(startTime: StartTimePreset = 'sunset'): void {
    this.sound.init();
    this.weapon.weaponPivot.visible = true;

    this.zombies.forEach((z) => this.scene.remove(z.rig.root));
    this.zombies.length = 0;
    this.particles.forEach((p) => this.scene.remove(p.mesh));
    this.particles.length = 0;
    this.shellCasings.forEach((s) => this.scene.remove(s.mesh));
    this.shellCasings.length = 0;
    this.tracers.forEach((t) => {
      this.scene.remove(t.mesh);
      (t.mesh.material as THREE.Material).dispose();
    });
    this.tracers.length = 0;
    this.toxicProjectiles.forEach((tp) => this.scene.remove(tp.mesh));
    this.toxicProjectiles.length = 0;
    this.thrownGrenades.forEach((g) => this.scene.remove(g.mesh));
    this.thrownGrenades.length = 0;

    // Reset dynamic chunk world & persistent container/door/barrel states cleanly around spawn
    this.resetWorldForSeed(this.currentSeedNum, 0, 12);

    // Pick a safe open ground spawn near (0, 12) looking down the North avenue
    let spawnX = 0;
    let spawnZ = 12;
    if (this.resolveWorldCollision(spawnX, 0, spawnZ, this.player.radius, this.player.height).blocked) {
      outer: for (let r = 2; r <= 40; r += 2) {
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          const tx = Math.cos(ang) * r;
          const tz = 12 + Math.sin(ang) * r;
          const c = this.resolveWorldCollision(tx, 0, tz, this.player.radius + 0.15, this.player.height);
          if (!c.blocked && c.floorY < 0.5) {
            spawnX = tx;
            spawnZ = tz;
            break outer;
          }
        }
      }
    }

    const startReserve = this.difficultyMode === 'nightmare' ? 75 : this.difficultyMode === 'hard' ? 95 : 120;
    const startMedkits = this.difficultyMode === 'nightmare' ? 0 : 1;

    const spawnY = getTerrainHeight(spawnX, spawnZ) + 1.7;
    this.player.pos.set(spawnX, spawnY, spawnZ);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = 0.03;
    this.player.pitch = 0.02;
    this.player.hp = 100;
    this.player.stamina = 100;
    this.player.hunger = 100;
    this.player.thirst = 100;
    this.player.bleeding = false;
    this.player.scrap = 3;
    this.player.kills = 0;
    this.player.grenades = 2;
    this.player.backpack = { food: 1, water: 1, medkit: startMedkits, ammo: 0, scrap: 3, grenade: 2 };
    this.fullBagCooldown = 0;
    this.player.weaponLevel = 1;
    this.player.activeWeapon = 'm4';
    this.player.unlockedWeapons = ['m4'];
    this.player.keys = [];
    this.player.weaponAmmo = {
      m4: { clip: 30, maxClip: 30 },
      shotgun: { clip: 8, maxClip: 8 },
      rifle: { clip: 6, maxClip: 6 },
      crowbar: { clip: 0, maxClip: 0 },
    };
    this.weapon.setActiveWeapon('m4');
    this.player.maxClip = 30;
    this.player.ammoClip = 30;
    this.player.ammoReserve = startReserve;
    this.player.sprinting = false;
    this.player.ads = false;
    this.player.flyMode = false;
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    this.player.bashCooldown = 0;
    this.player.invulnTimer = 0;

    const startHour = startTime === 'day' ? 7.0 : startTime === 'night' ? 22.0 : 17.4;
    this.toggleFlashlight(startTime === 'night');
    this.timeSystem.hour = startHour;
    this.timeSystem.day = 1;
    this.gameState.gameOver = false;
    this.gameState.modalOpen = false;
    this.gameState.running = true;
    this.gameState.hordeTimer = this.difficultyMode === 'nightmare' ? 24 : 34;
    this.gameState.patrolTimer = this.difficultyMode === 'nightmare' ? 14 : 18;

    this.camera.position.copy(this.player.pos);
    this.updateChunkStreaming(true);

    const initialZombies = this.difficultyMode === 'nightmare' ? 26 : this.difficultyMode === 'hard' ? 23 : 20;
    for (let i = 0; i < initialZombies; i++) this.spawnCityZombie(true);
    this.spawnPatrolPack(true);

    this.updateDayNightCycle(0);
    this.showBanner(`DIA 1 · SEED ${this.currentSeedStr}`, 'Mundo gerado sob demanda · [1-4] Armas · [E] Interagir!');
    this.emitHud();
  }

  public toggleDayNight(): void {
    const isCurrentlyNight = this.timeSystem.isNight || this.timeSystem.hour >= 18.2 || this.timeSystem.hour < 6.0;
    if (isCurrentlyNight) {
      this.timeSystem.hour = 7.0;
      if (this.player.flashlightOn) this.toggleFlashlight(false);
      this.showBanner('MODO DIA · 07:00', 'Amanhecer de dia claro ativado para explorar e vasculhar a cidade.');
    } else {
      this.timeSystem.hour = 22.0;
      if (!this.player.flashlightOn) this.toggleFlashlight(true);
      this.showBanner('MODO NOITE · 22:00', 'Escuridão total — postes sem energia. Use sua lanterna tática!');
    }
    this.sound.playClick();
    this.updateDayNightCycle(0);
    this.emitHud();
  }

  public cycleTimePreset(): void {
    const h = this.timeSystem.hour;
    if (h >= 15.5 && h < 19.0) {
      this.timeSystem.hour = 7.0;
      if (this.player.flashlightOn) this.toggleFlashlight(false);
      this.showBanner('MODO DIA · 07:00', 'Manhã clara às 07:00 para explorar todos os quarteirões.');
    } else if (h >= 5.6 && h < 15.5) {
      this.timeSystem.hour = 22.0;
      if (!this.player.flashlightOn) this.toggleFlashlight(true);
      this.showBanner('MODO NOITE · 22:00', 'Escuridão e lanterna tática ativadas.');
    } else {
      this.timeSystem.hour = 17.4;
      if (this.player.flashlightOn) this.toggleFlashlight(false);
      this.showBanner('PÔR DO SOL · 17:24', 'Iluminação dourada de fim de tarde ativada.');
    }
    this.sound.playClick();
    this.updateDayNightCycle(0);
    this.emitHud();
  }

  public craftAmmo(): boolean {
    if (this.player.backpack.scrap < 2) {
      this.sound.playEmpty();
      return false;
    }
    this.player.backpack.scrap -= 2;
    this.syncBackpackDerived();
    this.player.ammoReserve += 60;
    this.sound.playPickup();
    this.emitHud();
    return true;
  }

  public craftMedkit(): boolean {
    if (this.player.backpack.scrap < 3) {
      this.sound.playEmpty();
      return false;
    }
    this.player.backpack.scrap -= 3;
    this.syncBackpackDerived();
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 55);
    this.player.hunger = Math.min(100, this.player.hunger + 50);
    this.player.thirst = Math.min(100, this.player.thirst + 50);
    this.player.bleeding = false;
    this.sound.playPickup();
    this.emitHud();
    return true;
  }

  public craftGrenade(): boolean {
    if (this.player.backpack.scrap < 2) {
      this.sound.playEmpty();
      return false;
    }
    this.player.backpack.scrap -= 2;
    this.player.backpack.grenade += 1;
    this.syncBackpackDerived();
    this.sound.playPickup();
    this.emitHud();
    return true;
  }

  private computeWeaponClipSize(id: WeaponId): number {
    const stats = WEAPON_STATS[id];
    if (stats.melee) return 0;
    const bonusLevels = this.player.weaponLevel - 1;
    if (id === 'm4') return stats.clipSize + bonusLevels * 5;
    return stats.clipSize + bonusLevels * (stats.clipSize >= 8 ? 2 : 1);
  }

  public switchWeapon(id: WeaponId): void {
    if (!this.player.unlockedWeapons.includes(id) || this.player.activeWeapon === id) return;
    this.player.weaponAmmo[this.player.activeWeapon] = {
      clip: this.player.ammoClip,
      maxClip: this.player.maxClip,
    };
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    this.player.activeWeapon = id;
    const nextMax = this.computeWeaponClipSize(id);
    this.player.maxClip = nextMax;
    this.player.ammoClip = Math.min(nextMax, this.player.weaponAmmo[id].clip);
    this.player.weaponAmmo[id].maxClip = nextMax;
    this.weapon.setActiveWeapon(id);
    this.sound.playClick();
    this.emitHud();
  }

  public craftUpgrade(): boolean {
    const cost = 3 + this.player.weaponLevel * 2;
    if (this.player.backpack.scrap < cost) {
      this.sound.playEmpty();
      return false;
    }
    this.player.backpack.scrap -= cost;
    this.syncBackpackDerived();
    this.player.weaponLevel++;
    for (const wid of ['m4', 'shotgun', 'rifle'] as WeaponId[]) {
      const nextMax = this.computeWeaponClipSize(wid);
      this.player.weaponAmmo[wid].maxClip = nextMax;
      this.player.weaponAmmo[wid].clip = nextMax;
    }
    if (!WEAPON_STATS[this.player.activeWeapon].melee) {
      this.player.maxClip = this.computeWeaponClipSize(this.player.activeWeapon);
      this.player.ammoClip = this.player.maxClip;
    }
    this.sound.playReload();
    this.emitHud();
    return true;
  }

  public restUntilDawn(): void {
    if (this.timeSystem.hour >= 18.0 || this.timeSystem.hour < 6.0) {
      if (this.timeSystem.hour >= 18.0) this.timeSystem.day++;
      this.timeSystem.hour = 6.5;
      this.player.stamina = 100;
      this.setModalOpen(false);
      const existingIds = new Set(this.worldLoot.map((l) => l.id).filter(Boolean));
      this.activeChunks.forEach((chunk) => {
        this.chunkSavedStates.get(chunk.key)?.collectedLootIds.clear();
        chunk.lootSpawns.forEach((sp) => {
          if (!existingIds.has(sp.id)) {
            this.spawnLootItem(sp.x, sp.y, sp.z, sp.type, sp.id, chunk.key);
          }
        });
      });
      this.showBanner(`DIA ${this.timeSystem.day} · 06:30`, 'Você descansou até o amanhecer. Suprimentos reabastecidos!');
      this.emitHud();
    } else {
      this.showBanner('AINDA É DIA', 'Você só pode descansar ao entardecer ou à noite (após 18:00).');
    }
  }

  public toggleFlashlight(forceState: boolean | null = null): void {
    this.player.flashlightOn = forceState !== null ? forceState : !this.player.flashlightOn;
    this.weapon.tacticalFlashlight.intensity = this.player.flashlightOn ? 3.2 : 0;
    this.weapon.flashlightLensMat.emissiveIntensity = this.player.flashlightOn ? 1.8 : 0;
    this.sound.playClick();
    this.emitHud();
  }

  public toggleAds(): void {
    if (this.player.reloading) return;
    this.player.ads = !this.player.ads;
    if (this.player.ads) this.player.sprinting = false;
    this.emitHud();
  }

  public toggleSprint(): void {
    this.player.sprinting = !this.player.sprinting;
    if (this.player.sprinting) this.player.ads = false;
    this.emitHud();
  }

  public toggleFlyMode(forceState?: boolean): void {
    if (!this.gameState.running || this.gameState.gameOver) return;
    const next = forceState !== undefined ? forceState : !this.player.flyMode;
    this.player.flyMode = next;
    this.player.vel.set(0, 0, 0);
    this.input.flyUp = false;
    this.input.flyDown = false;
    this.sound.playClick();
    if (next) {
      this.player.onGround = false;
      this.player.ads = false;
      this.weapon.weaponPivot.visible = false;
      this.showBanner('MODO VOO ATIVADO', '[WASD] Mover · [Espaço] Subir · [C/Ctrl] Descer · [Shift] Turbo · [H] Pousar');
    } else {
      this.weapon.weaponPivot.visible = true;
      const col = this.resolveWorldCollision(
        this.player.pos.x,
        0,
        this.player.pos.z,
        this.player.radius,
        this.player.height
      );
      let safeFloor = col.floorY;
      if (col.blocked) {
        // Nudge cleanly out if hovering directly inside a tree trunk or wall
        for (let r = 1.0; r <= 6.0; r += 1.0) {
          let found = false;
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            const tx = THREE.MathUtils.clamp(this.player.pos.x + Math.cos(ang) * r, -WORLD_BOUND, WORLD_BOUND);
            const tz = THREE.MathUtils.clamp(this.player.pos.z + Math.sin(ang) * r, -WORLD_BOUND, WORLD_BOUND);
            const tc = this.resolveWorldCollision(tx, 0, tz, this.player.radius, this.player.height);
            if (!tc.blocked) {
              this.player.pos.x = tx;
              this.player.pos.z = tz;
              safeFloor = tc.floorY;
              found = true;
              break;
            }
          }
          if (found) break;
        }
      }
      this.player.pos.y = safeFloor + 1.7;
      this.player.onGround = true;
      this.showBanner('MODO VOO DESATIVADO', 'Você pousou com segurança no chão.');
    }
    this.emitHud();
  }

  public jump(): void {
    if (this.player.onGround && !this.player.flyMode && this.gameState.running && !this.gameState.gameOver && !this.gameState.modalOpen) {
      this.player.vel.y = 7.6;
      this.player.onGround = false;
    }
  }

  public triggerReload(): void {
    if (
      WEAPON_STATS[this.player.activeWeapon].melee ||
      this.player.reloading ||
      this.player.ammoClip === this.player.maxClip ||
      this.player.ammoReserve <= 0
    ) {
      return;
    }
    this.player.reloading = true;
    this.player.reloadTimer = 1.25;
    this.player.ads = false;
    this.sound.playReload();
    this.emitHud();
  }

  public meleeBash(): void {
    if (!this.gameState.running || this.gameState.gameOver || this.gameState.modalOpen || this.player.bashCooldown > 0) return;
    this.player.bashCooldown = 1.5;
    this.player.recoilOffset = 0.16;
    this.sound.playMeleeBash();
    this.alertZombiesInRadius(this.player.pos, 16, 8);

    const forward = _vecB.set(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize();
    let hitCount = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dead) continue;
      const toZ = _vecA.subVectors(z.pos, this.player.pos);
      const dist = Math.hypot(toZ.x, toZ.z);
      if (dist < 2.8) {
        toZ.y = 0;
        toZ.normalize();
        if (forward.dot(toZ) > 0.25 || dist < 1.5) {
          hitCount++;
          z.hp -= 26;
          z.hurtTimer = 0.25;
          z.attackCooldown = 1.2;
          const pushDist = z.zClass === 'brute' ? 1.8 : 3.6;
          const nx = THREE.MathUtils.clamp(z.pos.x + toZ.x * pushDist, -WORLD_BOUND, WORLD_BOUND);
          const nz = THREE.MathUtils.clamp(z.pos.z + toZ.z * pushDist, -WORLD_BOUND, WORLD_BOUND);
          const col = this.resolveWorldCollision(nx, z.pos.y, nz, 0.35, 1.8);
          if (!col.blocked) {
            z.pos.x = nx;
            z.pos.z = nz;
          }
          if (z.hp <= 0) this.killZombie(z);
        }
      }
    }
    if (hitCount > 0) {
      this.cameraShake = 0.08;
      this.sound.playZombieHit(false);
      this.callbacks.onHitMarker(false);
    }
    this.emitHud();
  }

  public throwGrenade(): void {
    if (!this.gameState.running || this.gameState.gameOver || this.gameState.modalOpen || this.player.backpack.grenade <= 0) return;
    this.player.backpack.grenade--;
    this.syncBackpackDerived();
    this.sound.playClick();

    const gGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.18),
      new THREE.MeshLambertMaterial({ color: 0x4d7c0f })
    );
    const ring = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.06, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    ring.position.y = 0.14;
    gGroup.add(body, ring);

    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    gGroup.position.copy(this.player.pos).addScaledVector(dir, 0.8);
    this.scene.add(gGroup);

    this.thrownGrenades.push({
      mesh: gGroup,
      vel: dir.multiplyScalar(15.5).add(new THREE.Vector3(0, 4.8, 0)),
      fuse: 1.45,
    });
    this.emitHud();
  }

  private checkAlarmTrigger(point: THREE.Vector3, extraRadius = 0): void {
    for (let i = 0; i < this.alarmZones.length; i++) {
      const a = this.alarmZones[i];
      if (a.triggered) continue;
      const d = Math.hypot(point.x - a.x, point.z - a.z);
      if (d <= a.radius + extraRadius && Math.abs(point.y - a.y) < 6.5) {
        a.triggered = true;
        if (a.id) {
          this.getOrCreateChunkSavedState(a.id.split('_')[0]).triggeredAlarmIds.add(a.id);
        }
        this.sound.playCarAlarm();
        this.showBanner(a.label.toUpperCase(), 'ALARME DISPARADO! Zumbis próximos foram alertados!');
        this.alertZombiesInRadius(new THREE.Vector3(a.x, a.y, a.z), 40, 16);
      }
    }
  }

  private damageBarrel(barrel: ExplosiveBarrel, dmg: number): void {
    if (barrel.exploded) return;
    barrel.hp -= dmg;
    if (barrel.hp <= 0) {
      this.detonateBarrel(barrel);
    }
  }

  private detonateBarrel(barrel: ExplosiveBarrel): void {
    if (barrel.exploded) return;
    barrel.exploded = true;
    this.getOrCreateChunkSavedState(barrel.id.split('_')[0]).explodedBarrelIds.add(barrel.id);
    barrel.mesh.userData.forceHidden = true;
    barrel.mesh.visible = false;
    barrel.collider.disabled = true;

    const center = new THREE.Vector3(barrel.x, barrel.y + 0.65, barrel.z);
    this.sound.playExplosion();
    this.cameraShake = Math.max(this.cameraShake, 0.28);
    this.spawnVoxelParticles(center, 0xf97316, 18);
    this.spawnVoxelParticles(center, 0x27272a, 12);
    this.alertZombiesInRadius(center, 80, 16);
    this.checkAlarmTrigger(center, 6);

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dead) continue;
      const dist = z.pos.distanceTo(center);
      if (dist < 10.0) {
        const dmg = Math.round(310 * (1 - dist / 10.5));
        z.hp -= dmg;
        z.hurtTimer = 0.28;
        if (z.hp <= 0) this.killZombie(z);
      }
    }

    const pDist = this.player.pos.distanceTo(center);
    if (pDist < 6.5 && this.player.invulnTimer <= 0) {
      const pDmg = Math.round(45 * (1 - pDist / 6.8));
      if (pDmg > 0) {
        this.player.hp = Math.max(0, this.player.hp - pDmg);
        this.player.invulnTimer = 0.45;
        this.sound.playPlayerHurt();
        this.callbacks.onScreenFlash('damage');
        if (this.player.hp <= 0) {
          this.triggerGameOver('Você foi atingido pela explosão de um barril combustível!');
          return;
        }
      }
    }

    for (let i = 0; i < this.explosiveBarrels.length; i++) {
      const other = this.explosiveBarrels[i];
      if (!other.exploded && Math.hypot(other.x - barrel.x, other.z - barrel.z) < 7.5 && Math.abs(other.y - barrel.y) < 3.0) {
        this.detonateBarrel(other);
      }
    }
  }

  private raycastExplosiveBarrels(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): { barrel: ExplosiveBarrel; dist: number; point: THREE.Vector3 } | null {
    let bestBarrel: ExplosiveBarrel | null = null;
    let bestT = maxDist;
    const invDx = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e6;
    const invDy = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e6;
    const invDz = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e6;

    for (let i = 0; i < this.explosiveBarrels.length; i++) {
      const b = this.explosiveBarrels[i];
      if (b.exploded) continue;
      const c = b.collider;
      const tx1 = (c.minX - origin.x) * invDx;
      const tx2 = (c.maxX - origin.x) * invDx;
      const ty1 = (c.minY - origin.y) * invDy;
      const ty2 = (c.maxY - origin.y) * invDy;
      const tz1 = (c.minZ - origin.z) * invDz;
      const tz2 = (c.maxZ - origin.z) * invDz;
      const tmin = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2), Math.min(tz1, tz2));
      const tmax = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2), Math.max(tz1, tz2));
      if (tmax >= Math.max(0.05, tmin) && tmin < bestT && tmin >= 0) {
        bestT = tmin;
        bestBarrel = b;
      }
    }
    if (!bestBarrel) return null;
    return {
      barrel: bestBarrel,
      dist: bestT,
      point: origin.clone().addScaledVector(dir, bestT),
    };
  }

  public shootWeapon(): void {
    if (
      !this.gameState.running ||
      this.gameState.gameOver ||
      this.gameState.modalOpen ||
      this.player.reloading ||
      this.player.shootCooldown > 0
    ) {
      return;
    }

    const wStats = WEAPON_STATS[this.player.activeWeapon];
    const dmgMult = 1 + (this.player.weaponLevel - 1) * 0.22;

    if (wStats.melee) {
      this.player.shootCooldown = wStats.cooldown;
      this.player.recoilOffset = 0.24;
      this.sound.playCrowbarSwing();

      this.raycaster.setFromCamera(this.aimNdc, this.camera);
      this.rayOriginScratch.copy(this.raycaster.ray.origin);
      this.rayDirScratch.copy(this.raycaster.ray.direction);

      const barrelHit = this.raycastExplosiveBarrels(this.rayOriginScratch, this.rayDirScratch, wStats.range);
      if (barrelHit) {
        this.spawnVoxelParticles(barrelHit.point, 0xdc2626, 5);
        this.damageBarrel(barrelHit.barrel, 28);
        this.emitHud();
        return;
      }

      const fwd = _vecB.set(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize();
      let closestZ: ZombieEntity | null = null;
      let closestD = wStats.range;
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (z.dead) continue;
        const dx = z.pos.x - this.player.pos.x;
        const dz = z.pos.z - this.player.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < closestD && Math.abs(z.pos.y - (this.player.pos.y - 1.7)) < 1.8) {
          const dot = d > 0.01 ? (dx / d) * fwd.x + (dz / d) * fwd.z : 1;
          if (dot > 0.42 || d < 1.35) {
            closestD = d;
            closestZ = z;
          }
        }
      }
      if (closestZ) {
        const isHead = this.player.pitch > 0.05;
        const dmg = Math.round((isHead ? wStats.damageHead : wStats.damageBody) * dmgMult);
        closestZ.hp -= dmg;
        closestZ.hurtTimer = 0.22;
        closestZ.alertTimer = 14;
        closestZ.attackCooldown = Math.max(closestZ.attackCooldown, 0.75);
        const pushDir = _vecA.subVectors(closestZ.pos, this.player.pos).setY(0).normalize();
        const nx = THREE.MathUtils.clamp(closestZ.pos.x + pushDir.x * 1.4, -WORLD_BOUND, WORLD_BOUND);
        const nz = THREE.MathUtils.clamp(closestZ.pos.z + pushDir.z * 1.4, -WORLD_BOUND, WORLD_BOUND);
        if (!this.resolveWorldCollision(nx, closestZ.pos.y, nz, 0.35, 1.8).blocked) {
          closestZ.pos.x = nx;
          closestZ.pos.z = nz;
        }
        this.cameraShake = 0.06;
        this.sound.playZombieHit(isHead);
        this.callbacks.onHitMarker(isHead);
        this.spawnVoxelParticles(closestZ.pos.clone().setY(closestZ.pos.y + 1.3), isHead ? 0xdc2626 : 0x4d7c0f, 7);
        if (closestZ.hp <= 0) this.killZombie(closestZ);
      }
      this.emitHud();
      return;
    }

    if (this.player.ammoClip <= 0) {
      this.sound.playEmpty();
      if (this.player.ammoReserve > 0) this.triggerReload();
      return;
    }

    this.player.ammoClip--;
    this.player.weaponAmmo[this.player.activeWeapon].clip = this.player.ammoClip;
    this.player.shootCooldown = wStats.cooldown;
    const recoilScale = this.player.activeWeapon === 'shotgun' ? 1.85 : this.player.activeWeapon === 'rifle' ? 2.1 : 1.0;
    this.player.recoilOffset = (this.player.ads ? 0.065 : 0.11) * Math.min(1.8, recoilScale);
    this.player.boltOffset = 0.07;
    this.player.pitch = Math.min(Math.PI / 2.2, this.player.pitch + (this.player.ads ? 0.007 : 0.013) * recoilScale);

    if (this.player.activeWeapon === 'shotgun') {
      this.sound.playShotgun();
      this.alertZombiesInRadius(this.player.pos, 68);
    } else if (this.player.activeWeapon === 'rifle') {
      this.sound.playRifle();
      this.alertZombiesInRadius(this.player.pos, 75);
    } else {
      this.sound.playShoot();
      this.alertZombiesInRadius(this.player.pos, 56);
    }
    this.ejectShellCasing();
    this.checkAlarmTrigger(this.player.pos, 4);

    this.weapon.muzzleFlashMesh.visible = true;
    this.weapon.muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
    setTimeout(() => {
      if (!this.destroyed) {
        this.weapon.muzzleFlashMesh.visible = false;
      }
    }, 45);

    const zombieTargets = this.zombieTargets;
    zombieTargets.length = 0;
    for (let idx = 0; idx < this.zombies.length; idx++) {
      const z = this.zombies[idx];
      if (z.dead) continue;
      z.rig.headHit.userData = { zombieIndex: idx, isHead: true };
      z.rig.bodyHit.userData = { zombieIndex: idx, isHead: false };
      z.rig.head.userData = { zombieIndex: idx, isHead: true };
      z.rig.torso.userData = { zombieIndex: idx, isHead: false };
      z.rig.leftArmPivot.children[0].userData = { zombieIndex: idx, isHead: false };
      z.rig.rightArmPivot.children[0].userData = { zombieIndex: idx, isHead: false };
      z.rig.leftLegPivot.children[0].userData = { zombieIndex: idx, isHead: false };
      z.rig.rightLegPivot.children[0].userData = { zombieIndex: idx, isHead: false };
      zombieTargets.push(
        z.rig.headHit,
        z.rig.bodyHit,
        z.rig.head,
        z.rig.torso,
        z.rig.leftArmPivot.children[0],
        z.rig.rightArmPivot.children[0],
        z.rig.leftLegPivot.children[0],
        z.rig.rightLegPivot.children[0]
      );
    }

    const maxShotDist = wStats.range;
    const spreadScale = this.player.ads ? 0.35 : 1.0;
    let anyHeadshot = false;
    let anyHit = false;

    for (let p = 0; p < wStats.pellets; p++) {
      this.raycaster.setFromCamera(this.aimNdc, this.camera);
      this.rayOriginScratch.copy(this.raycaster.ray.origin);
      this.rayDirScratch.copy(this.raycaster.ray.direction);
      if (wStats.pellets > 1 || (!this.player.ads && wStats.spread > 0.002)) {
        const sp = wStats.spread * spreadScale;
        this.rayDirScratch.x += (Math.random() - 0.5) * sp;
        this.rayDirScratch.y += (Math.random() - 0.5) * sp;
        this.rayDirScratch.z += (Math.random() - 0.5) * sp;
        this.rayDirScratch.normalize();
        this.raycaster.ray.direction.copy(this.rayDirScratch);
      }

      const worldHitDist = this.raycastWorldAABB(this.rayOriginScratch, this.rayDirScratch, maxShotDist);
      const barrelHit = this.raycastExplosiveBarrels(this.rayOriginScratch, this.rayDirScratch, maxShotDist);
      const zombieHits = zombieTargets.length > 0 ? this.raycaster.intersectObjects(zombieTargets, false) : [];
      const firstZombieHit = zombieHits.length > 0 && zombieHits[0].distance <= worldHitDist ? zombieHits[0] : null;

      if (barrelHit && (!firstZombieHit || barrelHit.dist <= firstZombieHit.distance)) {
        this.spawnBulletTracer(barrelHit.point);
        this.spawnVoxelParticles(barrelHit.point, 0xdc2626, 6);
        this.damageBarrel(barrelHit.barrel, Math.round(wStats.damageBody * dmgMult));
        continue;
      }

      if (firstZombieHit) {
        this.spawnBulletTracer(firstZombieHit.point);
        const data = firstZombieHit.object.userData as { zombieIndex?: number; isHead?: boolean };
        if (typeof data.zombieIndex === 'number') {
          const zombie = this.zombies[data.zombieIndex];
          if (zombie && !zombie.dead) {
            const isHead = Boolean(data.isHead);
            const damage = Math.round((isHead ? wStats.damageHead : wStats.damageBody) * dmgMult);
            zombie.hp -= damage;
            zombie.hurtTimer = 0.16;
            zombie.alertTimer = 14;
            anyHit = true;
            if (isHead) anyHeadshot = true;

            const pushForce = (zombie.zClass === 'brute' ? 0.18 : 0.45) * (this.player.activeWeapon === 'shotgun' ? 1.4 : 1.0);
            const pushDir = _vecA.subVectors(zombie.pos, this.player.pos).setY(0).normalize();
            const nextX = THREE.MathUtils.clamp(zombie.pos.x + pushDir.x * pushForce, -WORLD_BOUND, WORLD_BOUND);
            const nextZ = THREE.MathUtils.clamp(zombie.pos.z + pushDir.z * pushForce, -WORLD_BOUND, WORLD_BOUND);
            const col = this.resolveWorldCollision(nextX, zombie.pos.y, nextZ, 0.35, 1.8);
            if (!col.blocked) {
              zombie.pos.x = nextX;
              zombie.pos.z = nextZ;
            }

            this.spawnVoxelParticles(firstZombieHit.point, isHead ? 0xdc2626 : 0x4d7c0f, isHead ? 8 : 4);
            if (zombie.hp <= 0) {
              this.killZombie(zombie);
            }
          }
        }
      } else if (worldHitDist < maxShotDist) {
        const hitPoint = _vecC.copy(this.rayOriginScratch).addScaledVector(this.rayDirScratch, worldHitDist);
        this.spawnBulletTracer(hitPoint);
        this.spawnVoxelParticles(hitPoint, 0xa8a29e, 3);
        this.checkAlarmTrigger(hitPoint, 1.5);
      } else {
        const farPoint = _vecA.set(0, 0, -60).applyMatrix4(this.camera.matrixWorld);
        this.spawnBulletTracer(farPoint);
      }
    }

    if (anyHit) {
      this.sound.playZombieHit(anyHeadshot);
      this.callbacks.onHitMarker(anyHeadshot);
    }

    if (this.player.ammoClip === 0 && this.player.ammoReserve > 0) {
      this.triggerReload();
    }
    this.emitHud();
  }

  private isInUnderground(x: number, footY: number, z: number): boolean {
    if (footY >= 0.25) return false;
    for (let i = 0; i < this.undergroundZones.length; i++) {
      const u = this.undergroundZones[i];
      if (x >= u.minX && x <= u.maxX && z >= u.minZ && z <= u.maxZ) return true;
    }
    return false;
  }

  private raycastWorldAABB(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number {
    let bestT = maxDist;
    const ox = origin.x;
    const oy = origin.y;
    const oz = origin.z;
    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;
    const invDx = Math.abs(dx) > 1e-6 ? 1 / dx : 1e6;
    const invDy = Math.abs(dy) > 1e-6 ? 1 / dy : 1e6;
    const invDz = Math.abs(dz) > 1e-6 ? 1 / dz : 1e6;

    // Ground / terrain intersection — skip inside underground zones so tunnel floor shots don't hit surface
    if (!this.isInUnderground(ox, oy - 1.5, oz)) {
      const endXCheck = ox + dx * maxDist;
      const endZCheck = oz + dz * maxDist;
      if (
        getForestBlend(ox, oz, this.currentSeedNum) <= 0.01 &&
        getForestBlend(endXCheck, endZCheck, this.currentSeedNum) <= 0.01 &&
        Math.abs(getTerrainHeight(ox, oz)) < 0.02 &&
        Math.abs(getTerrainHeight(endXCheck, endZCheck)) < 0.02
      ) {
        if (dy < -1e-5 && oy > 0) {
          const tGround = -oy / dy;
          if (tGround > 0.05 && tGround < bestT) bestT = tGround;
        }
      } else {
        const terrainStep = 2.0;
        const maxSteps = Math.min(90, Math.ceil(maxDist / terrainStep));
        for (let s = 1; s <= maxSteps; s++) {
          const t = Math.min(maxDist, s * terrainStep);
          const px = ox + dx * t;
          const py = oy + dy * t;
          const pz = oz + dz * t;
          if (py <= getTerrainHeight(px, pz)) {
            bestT = Math.min(bestT, Math.max(0.05, t - terrainStep * 0.5));
            break;
          }
        }
      }
    }

    const endX = ox + dx * maxDist;
    const endZ = oz + dz * maxDist;
    const cs = this.CELL_SIZE;
    const x0 = Math.floor(Math.min(ox, endX) / cs);
    const x1 = Math.floor(Math.max(ox, endX) / cs);
    const z0 = Math.floor(Math.min(oz, endZ) / cs);
    const z1 = Math.floor(Math.max(oz, endZ) / cs);

    const testBox = (c: AABB) => {
      if (c.disabled) return;
      const tx1 = (c.minX - ox) * invDx;
      const tx2 = (c.maxX - ox) * invDx;
      const ty1 = (c.minY - oy) * invDy;
      const ty2 = (c.maxY - oy) * invDy;
      const tz1 = (c.minZ - oz) * invDz;
      const tz2 = (c.maxZ - oz) * invDz;
      const tmin = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2), Math.min(tz1, tz2));
      const tmax = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2), Math.max(tz1, tz2));
      if (tmax >= Math.max(0.05, tmin) && tmin < bestT && tmin >= 0) {
        bestT = tmin;
      }
    };

    this.checkedColliders.clear();
    // Step coarsely along the 2D ray footprint through spatial hash grid
    const steps = Math.max(1, Math.ceil(Math.hypot(endX - ox, endZ - oz) / (cs * 0.5)));
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const sx = ox + (endX - ox) * f;
      const sz = oz + (endZ - oz) * f;
      const gx = Math.floor(sx / cs);
      const gz = Math.floor(sz / cs);
      for (let cx = Math.max(x0, gx - 1); cx <= Math.min(x1, gx + 1); cx++) {
        for (let cz = Math.max(z0, gz - 1); cz <= Math.min(z1, gz + 1); cz++) {
          const list = this.spatialCells.get(this.cellKey(cx, cz));
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const c = list[i];
            if (this.checkedColliders.has(c)) continue;
            this.checkedColliders.add(c);
            testBox(c);
          }
        }
      }
    }

    return bestT;
  }

  private alertZombiesInRadius(origin: THREE.Vector3, radius: number, duration = 11): void {
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (!z.dead && z.pos.distanceTo(origin) <= radius) {
        z.alertTimer = Math.max(z.alertTimer, duration);
      }
    }
  }

  private checkRayBox(
    c: AABB,
    ax: number,
    ay: number,
    az: number,
    invDx: number,
    invDy: number,
    invDz: number,
    by: number
  ): boolean {
    if (c.disabled) return false;
    if (c.maxY <= 1.2 && ay > 1.2 && by > 1.2) return false;
    const t1 = (c.minX - ax) * invDx;
    const t2 = (c.maxX - ax) * invDx;
    const t3 = (c.minY - ay) * invDy;
    const t4 = (c.maxY - ay) * invDy;
    const t5 = (c.minZ - az) * invDz;
    const t6 = (c.maxZ - az) * invDz;
    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
    return tmax >= Math.max(0.02, tmin) && tmin <= 0.98;
  }

  private hasLineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const invDx = Math.abs(dx) > 1e-6 ? 1 / dx : 1e6;
    const invDy = Math.abs(dy) > 1e-6 ? 1 / dy : 1e6;
    const invDz = Math.abs(dz) > 1e-6 ? 1 / dz : 1e6;

    const cs = this.CELL_SIZE;
    const x0 = Math.floor(Math.min(ax, bx) / cs);
    const x1 = Math.floor(Math.max(ax, bx) / cs);
    const z0 = Math.floor(Math.min(az, bz) / cs);
    const z1 = Math.floor(Math.max(az, bz) / cs);

    this.checkedColliders.clear();
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.spatialCells.get(this.cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (this.checkedColliders.has(c)) continue;
          this.checkedColliders.add(c);
          if (this.checkRayBox(c, ax, ay, az, invDx, invDy, invDz, by)) return false;
        }
      }
    }

    return true;
  }

  private killZombie(zombie: ZombieEntity): void {
    if (zombie.dead) return;
    zombie.dead = true;
    zombie.deathTimer = 0;
    this.player.kills++;

    const dropRoll = Math.random();
    const nightBonus = this.timeSystem.isNight ? 0.12 : 0;
    if (zombie.zClass === 'brute') {
      this.spawnLootItem(zombie.pos.x, zombie.pos.y, zombie.pos.z, Math.random() > 0.45 ? 'grenade' : 'scrap');
    } else if (dropRoll < 0.25 + nightBonus) {
      this.spawnLootItem(zombie.pos.x, zombie.pos.y, zombie.pos.z, 'ammo');
    } else if (dropRoll < 0.45 + nightBonus) {
      this.spawnLootItem(zombie.pos.x, zombie.pos.y, zombie.pos.z, 'scrap');
    } else if (dropRoll < 0.58) {
      this.spawnLootItem(zombie.pos.x, zombie.pos.y, zombie.pos.z, 'food');
    }
  }

  private resolveWorldCollision(
    x: number,
    footY: number,
    z: number,
    radius: number,
    height: number
  ): { blocked: boolean; floorY: number; ceilingY: number } {
    const pMinX = x - radius;
    const pMaxX = x + radius;
    const pMinZ = z - radius;
    const pMaxZ = z + radius;
    let highestFloor = this.isInUnderground(x, footY, z) ? -5.0 : getTerrainHeight(x, z);
    let ceilingY = Infinity;
    let blocked = false;

    const cs = this.CELL_SIZE;
    const x0 = Math.floor(pMinX / cs);
    const x1 = Math.floor(pMaxX / cs);
    const z0 = Math.floor(pMinZ / cs);
    const z1 = Math.floor(pMaxZ / cs);

    this.checkedColliders.clear();
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const list = this.spatialCells.get(this.cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (c.disabled || this.checkedColliders.has(c)) continue;
          this.checkedColliders.add(c);
          if (pMaxX > c.minX && pMinX < c.maxX && pMaxZ > c.minZ && pMinZ < c.maxZ) {
            if (c.maxY <= footY + 0.62) {
              if (c.maxY > highestFloor) highestFloor = c.maxY;
            } else {
              if (c.minY >= footY + 0.9 && c.minY < ceilingY) {
                ceilingY = c.minY;
              }
              if (footY < c.maxY - 0.05 && footY + height > c.minY + 0.05) {
                blocked = true;
              }
            }
          }
        }
      }
    }

    return { blocked, floorY: highestFloor, ceilingY };
  }

  private spawnCityZombie(nearPlayer = true, forcedClass?: ZombieClass): void {
    let sx = 0;
    let sz = 0;
    let spawnY = 0;
    for (let attempt = 0; attempt < 20; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = nearPlayer ? 24 + Math.random() * 48 : 30 + Math.random() * 62;
      sx = THREE.MathUtils.clamp(this.player.pos.x + Math.cos(angle) * dist, -WORLD_BOUND + 4, WORLD_BOUND - 4);
      sz = THREE.MathUtils.clamp(this.player.pos.z + Math.sin(angle) * dist, -WORLD_BOUND + 4, WORLD_BOUND - 4);
      if (Math.hypot(sx - this.player.pos.x, sz - this.player.pos.z) < 16) continue;
      if (getCreekInfo(sx, sz).inWater) continue;
      const gy = getTerrainHeight(sx, sz);
      const col = this.resolveWorldCollision(sx, gy, sz, 0.45, 1.8);
      if (!col.blocked && col.floorY <= gy + 0.45) {
        spawnY = col.floorY;
        break;
      }
    }

    let zClass: ZombieClass = forcedClass ?? 'walker';
    if (!forcedClass) {
      const r = Math.random();
      const dayRarityShift = Math.min(0.11, (this.timeSystem.day - 1) * 0.03) + (this.timeSystem.isNight ? 0.04 : 0);
      const walkerThresh = 0.90 - dayRarityShift;
      const runnerThresh = walkerThresh + 0.055 + dayRarityShift * 0.5;
      const spitterThresh = runnerThresh + 0.025 + dayRarityShift * 0.25;
      if (r < walkerThresh) zClass = 'walker';
      else if (r < runnerThresh) zClass = 'runner';
      else if (r < spitterThresh) zClass = 'spitter';
      else zClass = 'brute';
    }

    const variants = this.zombieAppearances[zClass];
    const appearance = variants[Math.floor(Math.random() * variants.length)];
    const rig = createZombieRig(zClass, appearance, this.isSoftwareGl);
    const scale = zClass === 'brute' ? 1.28 : zClass === 'runner' ? 0.94 : 1.0;
    rig.root.scale.setScalar(scale);
    rig.root.position.set(sx, spawnY, sz);
    this.scene.add(rig.root);

    const dayScale = 1 + (this.timeSystem.day - 1) * 0.16;
    const diffHpMult = this.difficultyMode === 'nightmare' ? 1.35 : this.difficultyMode === 'hard' ? 1.18 : 1.0;
    const diffSpdMult = this.difficultyMode === 'nightmare' ? 1.2 : this.difficultyMode === 'hard' ? 1.1 : 1.0;
    const diffDmgMult = this.difficultyMode === 'nightmare' ? 1.5 : this.difficultyMode === 'hard' ? 1.25 : 1.0;
    const stats: Record<ZombieClass, { name: string; hp: number; speed: number; dmg: number }> = {
      walker: { name: 'Infectado', hp: 95, speed: 2.55, dmg: 18 },
      runner: { name: 'Corredor Raivoso', hp: 75, speed: 4.65, dmg: 16 },
      brute: { name: 'Brutamonte Blindado', hp: 250, speed: 2.15, dmg: 32 },
      spitter: { name: 'Cuspidor Tóxico', hp: 85, speed: 2.45, dmg: 14 },
    };
    const st = stats[zClass];
    const maxHp = Math.round(st.hp * dayScale * diffHpMult);

    this.zombies.push({
      rig,
      zClass,
      name: st.name,
      pos: rig.root.position,
      hp: maxHp,
      maxHp,
      baseSpeed: (st.speed + (Math.random() - 0.5) * 0.3) * diffSpdMult,
      damage: Math.round(st.dmg * diffDmgMult),
      scale,
      walkPhase: Math.random() * Math.PI * 2,
      wanderAngle: Math.random() * Math.PI * 2,
      wanderTimer: 2 + Math.random() * 4,
      hurtTimer: 0,
      alertTimer: 0,
      losTimer: Math.random() * 0.22,
      hasLos: false,
      lungeTimer: 0,
      lungeCooldown: 1 + Math.random() * 2,
      spitCooldown: 2 + Math.random() * 2,
      dead: false,
      deathTimer: 0,
      attackCooldown: 0,
      groanTimer: 2.5 + Math.random() * 6,
    });
  }

  private spawnHordePack(): void {
    const baseAngle = Math.random() * Math.PI * 2;
    const specialRoll = Math.random();
    const rareSpecial: ZombieClass =
      specialRoll < 0.55 ? 'walker' : specialRoll < 0.8 ? 'runner' : specialRoll < 0.92 ? 'spitter' : this.timeSystem.day >= 2 ? 'brute' : 'runner';
    const classes: ZombieClass[] = ['walker', 'walker', 'walker', rareSpecial];
    for (let i = 0; i < 4; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * 0.45;
      const dist = 34 + Math.random() * 14;
      const sx = THREE.MathUtils.clamp(this.player.pos.x + Math.cos(angle) * dist, -WORLD_BOUND + 4, WORLD_BOUND - 4);
      const sz = THREE.MathUtils.clamp(this.player.pos.z + Math.sin(angle) * dist, -WORLD_BOUND + 4, WORLD_BOUND - 4);
      if (getCreekInfo(sx, sz).inWater) continue;
      const gy = getTerrainHeight(sx, sz);
      const col = this.resolveWorldCollision(sx, gy, sz, 0.45, 1.8);
      if (!col.blocked && col.floorY <= gy + 0.45) {
        const zClass = classes[i % classes.length];
        this.spawnCityZombie(true, zClass);
        const last = this.zombies[this.zombies.length - 1];
        if (last) {
          last.pos.set(sx, col.floorY, sz);
          // Pack wanders into the nearby street block without cheating wall-hack aggro
          last.wanderAngle = Math.atan2(this.player.pos.z - sz, this.player.pos.x - sx);
          last.wanderTimer = 5;
        }
      }
    }
    this.sound.playRadioStaticBurst(0.14);
    this.showBanner('HORDA NAS REDONDEZAS!', 'Evite barulho e mantenha distância ou use cobertura!');
  }

  private spawnPatrolPack(silent = false): void {
    const dirAngle = Math.random() * Math.PI * 2;
    const dist = 42 + Math.random() * 24;
    const rx = this.player.pos.x + Math.cos(dirAngle) * dist;
    const rz = this.player.pos.z + Math.sin(dirAngle) * dist;
    const patrolYaw = Math.atan2(this.player.pos.z - rz, this.player.pos.x - rx);
    for (let i = 0; i < 4; i++) {
      const px = THREE.MathUtils.clamp(rx + (Math.random() - 0.5) * 5, -WORLD_BOUND + 6, WORLD_BOUND - 6);
      const pz = THREE.MathUtils.clamp(rz + (Math.random() - 0.5) * 5, -WORLD_BOUND + 6, WORLD_BOUND - 6);
      if (Math.hypot(px - this.player.pos.x, pz - this.player.pos.z) < 18) continue;
      if (getCreekInfo(px, pz).inWater) continue;
      const gy = getTerrainHeight(px, pz);
      const col = this.resolveWorldCollision(px, gy, pz, 0.45, 1.8);
      if (!col.blocked && col.floorY <= gy + 0.45) {
        const cls: ZombieClass = i === 0 && Math.random() < 0.35 ? 'runner' : 'walker';
        this.spawnCityZombie(true, cls);
        const last = this.zombies[this.zombies.length - 1];
        if (last) {
          last.pos.set(px, col.floorY, pz);
          last.wanderAngle = patrolYaw;
          last.wanderTimer = 8;
        }
      }
    }
    if (!silent) {
      this.showBanner('PATRULHA INFECTADA', 'Um grupo errante atravessou as redondezas.');
    }
  }

  private spawnLootItem(x: number, y: number, z: number, type: LootType, id?: string, chunkKey?: string): void {
    const mesh = createLootMesh(type);
    mesh.position.set(x, y + 0.45, z);
    this.scene.add(mesh);
    this.worldLoot.push({
      id,
      chunkKey,
      mesh,
      baseY: y + 0.45,
      type,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private spawnVoxelParticles(pos: THREE.Vector3, colorHex: number, count = 6): void {
    let mat = this.particleMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.particleMats.set(colorHex, mat);
    }
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4.8, 1.6 + Math.random() * 3.8, (Math.random() - 0.5) * 4.8),
        life: 0.42 + Math.random() * 0.22,
      });
    }
  }

  private ejectShellCasing(): void {
    const casing = new THREE.Mesh(this.casingGeo, this.casingMat);
    this.weapon.boltMesh.getWorldPosition(_vecA);
    casing.position.copy(_vecA);
    this.scene.add(casing);

    const rightDir = _vecB.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.shellCasings.push({
      mesh: casing,
      vel: new THREE.Vector3(rightDir.x * (1.8 + Math.random()), 1.6 + Math.random() * 0.8, rightDir.z * (1.8 + Math.random())),
      life: 0.6,
    });
  }

  private spawnBulletTracer(endPoint: THREE.Vector3): void {
    this.weapon.muzzleFlashMesh.getWorldPosition(_vecB);
    const dist = _vecB.distanceTo(endPoint);
    if (dist < 1) return;

    const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.78 });
    const tracer = new THREE.Mesh(this.tracerGeo, mat);
    tracer.scale.z = dist;
    tracer.position.lerpVectors(_vecB, endPoint, 0.5);
    tracer.lookAt(endPoint);
    this.scene.add(tracer);
    this.tracers.push({ mesh: tracer, life: 0.065 });
  }

  private updateDayNightCycle(dt: number): void {
    const prevHour = this.timeSystem.hour;
    this.timeSystem.hour += this.timeSystem.hoursPerSecond * dt;
    if (this.timeSystem.hour >= 24) {
      this.timeSystem.hour -= 24;
      this.timeSystem.day++;
      this.showBanner(`DIA ${this.timeSystem.day} · AMANHECER`, 'Você sobreviveu a mais uma noite na cidade!');
    }

    if (prevHour < 18.8 && this.timeSystem.hour >= 18.8) {
      this.showBanner('ANOITECENDO · 18:48', 'A escuridão caiu. Use a lanterna — os zumbis estão mais agressivos!');
      if (!this.player.flashlightOn) this.toggleFlashlight(true);
    }

    const h = this.timeSystem.hour;
    // Sun sits visibly down the North-West avenue gap just above the overpass at sunset!
    const sunAngle = ((h - 6) / 24) * Math.PI * 2;
    const orbitRadius = 460;
    const sunY = Math.sin(sunAngle) * 340;
    const sunX = Math.cos(sunAngle) * orbitRadius * 0.11;
    const sunZ = Math.cos(sunAngle) * orbitRadius * 0.95;

    const camBaseX = this.camera.position.x;
    const camBaseZ = this.camera.position.z;
    this.skyDome.position.set(camBaseX, 0, camBaseZ);
    if (this.starPoints) {
      this.starPoints.position.set(camBaseX, 0, camBaseZ);
    }
    this.sunGroup.position.set(camBaseX + sunX, sunY, camBaseZ + sunZ);
    this.sunGroup.visible = sunY > -18;
    this.sunCoronaMesh?.lookAt(this.camera.position);
    this.moonGroup.position.set(camBaseX - sunX, -sunY, camBaseZ - sunZ);

    const dayFactor = THREE.MathUtils.clamp((Math.sin(sunAngle) + 0.18) / 1.08, 0, 1);
    const nightFactor = 1 - dayFactor;
    this.timeSystem.nightFactor = nightFactor;
    this.timeSystem.isNight = h >= 19.0 || h < 5.6;

    // Sunset peak around dusk & dawn, decaying cleanly to 0 before nightfall so fog stays crisp
    const sunsetWeight =
      Math.exp(-Math.pow((dayFactor - 0.24) * 5.0, 2)) *
      THREE.MathUtils.clamp((sunY + 14) / 22, 0, 1);
    if (this.sunCoronaMat) {
      this.sunCoronaMat.opacity = sunY > -10 ? THREE.MathUtils.clamp(0.45 + sunsetWeight * 0.5, 0, 0.92) : 0;
    }

    if (nightFactor > 0.4 && this.gameState.running) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 18 + Math.random() * 24;
        this.lightningFlash = 1.0;
        this.sound.playThunder();
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    }

    // Update 3-stop Sky Dome gradient + Crisp Horizon Fog
    const uHor = this.skyDomeMat.uniforms.uHorizon.value as THREE.Color;
    const uMid = this.skyDomeMat.uniforms.uMid.value as THREE.Color;
    const uZen = this.skyDomeMat.uniforms.uZenith.value as THREE.Color;

    uHor.lerpColors(_nightHorizon, _dayHorizon, dayFactor).lerp(_sunsetHorizon, sunsetWeight * 0.96);
    uMid.lerpColors(_nightHorizon, _dayHorizon, dayFactor).lerp(_sunsetMid, sunsetWeight * 0.9);
    uZen.lerpColors(_nightZenith, _dayZenith, dayFactor).lerp(_sunsetZenith, sunsetWeight * 0.92);

    if (this.lightningFlash > 0.1) {
      _colorB.setHex(0x94a3b8);
      uHor.lerp(_colorB, this.lightningFlash * 0.5);
    }

    const targetForest = getForestBlend(camBaseX, camBaseZ, this.currentSeedNum);
    this.forestFactor = dt > 0 ? THREE.MathUtils.damp(this.forestFactor, targetForest, 2.2, dt) : targetForest;

    const creekDist = getCreekDistance(camBaseX, camBaseZ, this.currentSeedNum);
    const targetWaterProx = Math.max(0, 1 - creekDist / 48);
    this.waterProximity = dt > 0 ? THREE.MathUtils.damp(this.waterProximity, targetWaterProx, 3.0, dt) : targetWaterProx;

    (this.scene.background as THREE.Color).copy(uHor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(uHor);
      if (this.forestFactor > 0.01) {
        _colorA.lerpColors(_forestNightFog, _forestDayFog, dayFactor);
        const forestTint = this.forestFactor * 0.28 * (1 - sunsetWeight * 0.55);
        this.scene.fog.color.lerp(_colorA, forestTint);
        (this.scene.background as THREE.Color).lerp(_colorA, forestTint * 0.72);
      }
      this.scene.fog.density =
        THREE.MathUtils.lerp(0.0030, 0.0086, nightFactor) +
        sunsetWeight * 0.0003 +
        this.forestFactor * (0.0008 + nightFactor * 0.0010);
    }

    // Keep directional shadow frustum texel-snapped around the player to avoid shadow edge shimmer
    const shadowTexelSize = (32 * 2) / (this.isSoftwareGl ? 512 : 1024);
    const snapX = Math.round(this.player.pos.x / shadowTexelSize) * shadowTexelSize;
    const snapZ = Math.round(this.player.pos.z / shadowTexelSize) * shadowTexelSize;
    const snapGroundY = getTerrainHeight(snapX, snapZ);
    this.sunLight.target.position.set(snapX, snapGroundY, snapZ);
    if (sunY > -15) {
      this.sunLight.position.set(
        snapX + sunX * 0.32,
        snapGroundY + Math.max(22, sunY * 0.52),
        snapZ + sunZ * 0.32
      );
      this.sunLight.intensity = THREE.MathUtils.lerp(0.28, 2.1, dayFactor) + sunsetWeight * 0.6 + this.lightningFlash * 1.6;
      this.sunLight.color.lerpColors(_sunDuskColor, _sunDayColor, Math.max(0, Math.min(1, dayFactor * 1.25 - sunsetWeight * 0.45)));
    } else {
      this.sunLight.position.set(
        snapX - sunX * 0.32,
        snapGroundY + Math.max(28, -sunY * 0.44),
        snapZ - sunZ * 0.32
      );
      this.sunLight.intensity = 0.24 + this.lightningFlash * 1.8;
      this.sunLight.color.setHex(this.lightningFlash > 0.2 ? 0xe2e8f0 : 0x6488b5);
    }

    this.hemiLight.intensity = THREE.MathUtils.lerp(0.32, 0.78, dayFactor) + sunsetWeight * 0.1;
    this.hemiLight.color.lerpColors(_hemiNightSky, _hemiDaySky, dayFactor).lerp(_hemiSunsetSky, sunsetWeight * 0.72);
    this.hemiLight.groundColor.lerpColors(_hemiNightGround, _hemiDayGround, dayFactor);

    if (this.starPoints) {
      (this.starPoints.material as THREE.PointsMaterial).opacity = Math.max(0, (nightFactor - 0.45) * 1.6);
    }
    if (this.cloudMat) {
      this.cloudMat.color.lerpColors(_colorA.setHex(0x283244), _colorB.setHex(0xdbe3ed), dayFactor).lerp(_sunDuskColor, sunsetWeight * 0.88);
      this.cloudMat.emissive.lerpColors(_colorA.setHex(0x141a26), _colorB.setHex(0x8a99ad), dayFactor).lerp(_sunsetMid, sunsetWeight * 0.72);
    }

    // Pooled dynamic PointLight (fire barrels, wrecks, candles only — power grid is dead)
    const t = performance.now() * 0.001;

    let bestA: LightSourceAnchor | null = null;
    let distA = 32;

    for (let i = 0; i < this.lightAnchors.length; i++) {
      const a = this.lightAnchors[i];
      if (a.flameMesh) {
        const pulse = 0.85 + 0.25 * Math.sin(t * 11 + a.phase);
        a.flameMesh.scale.set(0.85 + pulse * 0.2, 0.8 + pulse * 0.4, 0.85 + pulse * 0.2);
      }
      if (a.nightOnly) continue;
      const d = Math.hypot(a.pos.x - this.player.pos.x, a.pos.z - this.player.pos.z);
      if (d < distA) {
        distA = d;
        bestA = a;
      }
    }

    if (bestA) {
      const f = bestA.flicker ? 0.8 + 0.25 * Math.sin(t * 13 + bestA.phase) : 1.0;
      this.pooledLightA.position.copy(bestA.pos);
      this.pooledLightA.color.setHex(bestA.color);
      this.pooledLightA.intensity = bestA.baseIntensity * f;
    } else {
      this.pooledLightA.intensity = 0;
    }
  }

  private updatePlayer(dt: number): void {
    if (this.player.shootCooldown > 0) this.player.shootCooldown -= dt;
    if (this.player.bashCooldown > 0) this.player.bashCooldown -= dt;
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 0.5);
    if (this.input.isShooting && !this.player.flyMode) this.shootWeapon();

    if (!this.player.flyMode) {
      this.player.hunger = Math.max(0, this.player.hunger - 0.34 * dt);
      this.player.thirst = Math.max(0, this.player.thirst - 0.46 * dt);

      if (this.player.bleeding) {
        this.player.hp = Math.max(0, this.player.hp - 1.3 * dt);
        if (this.player.hp <= 0) {
          this.triggerGameOver('Você morreu por hemorragia após os ataques!');
          return;
        }
      }

      if (this.player.hunger === 0 || this.player.thirst === 0) {
        this.player.hp = Math.max(0, this.player.hp - 1.8 * dt);
        if (this.player.hp <= 0) {
          this.triggerGameOver(this.player.thirst === 0 ? 'Você sucumbiu à desidratação!' : 'Você sucumbiu à fome!');
          return;
        }
      }
    }

    if (this.player.reloading) {
      this.player.reloadTimer -= dt;
      if (this.player.reloadTimer <= 0) {
        const needed = this.player.maxClip - this.player.ammoClip;
        const transfer = Math.min(needed, this.player.ammoReserve);
        this.player.ammoClip += transfer;
        this.player.ammoReserve -= transfer;
        this.player.reloading = false;
      }
    }

    let forwardInput = -this.input.moveY;
    let rightInput = this.input.moveX;
    if (this.input.keys['KeyW'] || this.input.keys['ArrowUp']) forwardInput += 1;
    if (this.input.keys['KeyS'] || this.input.keys['ArrowDown']) forwardInput -= 1;
    if (this.input.keys['KeyD'] || this.input.keys['ArrowRight']) rightInput += 1;
    if (this.input.keys['KeyA'] || this.input.keys['ArrowLeft']) rightInput -= 1;

    const mag = Math.hypot(forwardInput, rightInput);
    if (mag > 1) {
      forwardInput /= mag;
      rightInput /= mag;
    }

    const isMoving = mag > 0.08;
    const sinY = Math.sin(this.player.yaw);
    const cosY = Math.cos(this.player.yaw);

    if (this.player.flyMode) {
      const flySpeed = this.player.sprinting ? 34 : 15;
      const moveDirX = (-sinY * forwardInput + cosY * rightInput) * flySpeed;
      const moveDirZ = (-cosY * forwardInput - sinY * rightInput) * flySpeed;
      const vertUp = this.input.flyUp || Boolean(this.input.keys['Space']);
      const vertDown = this.input.flyDown || Boolean(this.input.keys['KeyC'] || this.input.keys['ControlLeft']);
      const vertDir = (vertUp ? 1 : 0) - (vertDown ? 1 : 0);

      this.player.pos.x = THREE.MathUtils.clamp(this.player.pos.x + moveDirX * dt, -WORLD_BOUND, WORLD_BOUND);
      this.player.pos.z = THREE.MathUtils.clamp(this.player.pos.z + moveDirZ * dt, -WORLD_BOUND, WORLD_BOUND);
      this.player.pos.y = THREE.MathUtils.clamp(this.player.pos.y + vertDir * flySpeed * 0.85 * dt, 1.4, 150);
      this.player.vel.set(0, 0, 0);
      this.player.onGround = false;

      this.camera.position.copy(this.player.pos);
      this.camera.rotation.y = this.player.yaw;
      this.camera.rotation.x = this.player.pitch;

      const flyFov = THREE.MathUtils.clamp((this.player.sprinting ? 82 : 76) + this.playerZoomOffset, 26, 98);
      if (Math.abs(this.camera.fov - flyFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, flyFov, dt * 10);
        this.camera.updateProjectionMatrix();
      }
      this.weapon.weaponPivot.visible = false;
      return;
    }

    this.weapon.weaponPivot.visible = true;

    if (this.player.sprinting && isMoving && this.player.stamina > 0) {
      this.player.stamina = Math.max(0, this.player.stamina - 24 * dt);
      if (this.player.stamina === 0) this.player.sprinting = false;
    } else {
      const regenRate = this.player.thirst > 25 ? 18 : 9;
      this.player.stamina = Math.min(100, this.player.stamina + regenRate * dt);
    }

    const eyeHeight = 1.7;
    const groundCheck = this.resolveWorldCollision(this.player.pos.x, this.player.pos.y - eyeHeight, this.player.pos.z, this.player.radius, this.player.height);
    const creekInfo = getCreekInfo(this.player.pos.x, this.player.pos.z);
    const inCreekWater = creekInfo.inWater && groundCheck.floorY < CREEK_WATER_Y + 0.12;

    let moveSpeed = this.player.sprinting && this.player.stamina > 0 ? 8.3 : 5.2;
    if (inCreekWater) {
      moveSpeed *= creekInfo.depth > 1.0 ? 0.64 : 0.82;
    }
    if (this.player.ads) moveSpeed *= 0.65;

    const moveDirX = (-sinY * forwardInput + cosY * rightInput) * moveSpeed;
    const moveDirZ = (-cosY * forwardInput - sinY * rightInput) * moveSpeed;

    // Anti-stuck recovery if player somehow overlaps an obstacle collider
    if (groundCheck.blocked) {
      const footYNow = this.player.pos.y - eyeHeight;
      for (const stepDist of [0.08, 0.22, 0.45]) {
        let freed = false;
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          const tx = THREE.MathUtils.clamp(this.player.pos.x + Math.cos(ang) * stepDist, -WORLD_BOUND, WORLD_BOUND);
          const tz = THREE.MathUtils.clamp(this.player.pos.z + Math.sin(ang) * stepDist, -WORLD_BOUND, WORLD_BOUND);
          if (!this.resolveWorldCollision(tx, footYNow, tz, this.player.radius, this.player.height).blocked) {
            this.player.pos.x = tx;
            this.player.pos.z = tz;
            freed = true;
            break;
          }
        }
        if (freed) break;
      }
    }

    this.player.vel.y -= 20.0 * dt;
    let nextY = this.player.pos.y + this.player.vel.y * dt;
    const minEyeY = groundCheck.floorY + eyeHeight;

    if (this.player.vel.y > 0 && nextY - eyeHeight + this.player.height > groundCheck.ceilingY) {
      nextY = Math.max(minEyeY, groundCheck.ceilingY - this.player.height + eyeHeight);
      this.player.vel.y = 0;
    }

    if (nextY <= minEyeY) {
      nextY = minEyeY;
      this.player.vel.y = 0;
      this.player.onGround = true;
    }

    const nextX = THREE.MathUtils.clamp(this.player.pos.x + moveDirX * dt, -WORLD_BOUND, WORLD_BOUND);
    const colX = this.resolveWorldCollision(nextX, nextY - eyeHeight, this.player.pos.z, this.player.radius, this.player.height);
    if (!colX.blocked && colX.floorY + this.player.height <= colX.ceilingY) {
      this.player.pos.x = nextX;
      if (colX.floorY > nextY - eyeHeight) {
        nextY = colX.floorY + eyeHeight;
        this.player.vel.y = Math.max(0, this.player.vel.y);
        this.player.onGround = true;
      }
    }

    const nextZ = THREE.MathUtils.clamp(this.player.pos.z + moveDirZ * dt, -WORLD_BOUND, WORLD_BOUND);
    const colZ = this.resolveWorldCollision(this.player.pos.x, nextY - eyeHeight, nextZ, this.player.radius, this.player.height);
    if (!colZ.blocked && colZ.floorY + this.player.height <= colZ.ceilingY) {
      this.player.pos.z = nextZ;
      if (colZ.floorY > nextY - eyeHeight) {
        nextY = colZ.floorY + eyeHeight;
        this.player.vel.y = Math.max(0, this.player.vel.y);
        this.player.onGround = true;
      }
    }

    this.player.pos.y = nextY;

    if (isMoving && this.player.onGround) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.sound.playFootstep(this.player.sprinting);
        this.alertZombiesInRadius(this.player.pos, this.player.sprinting ? 14.5 : 3.8, this.player.sprinting ? 6.5 : 5.0);
        this.stepTimer = this.player.sprinting ? 0.30 : 0.46;
      }
    }

    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
    this.camera.position.set(this.player.pos.x + shakeX, this.player.pos.y + shakeY, this.player.pos.z);
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.player.pitch;

    const baseFov = this.player.ads
      ? WEAPON_STATS[this.player.activeWeapon].adsFov
      : this.player.sprinting && isMoving
        ? 78
        : 72;
    const targetFov = THREE.MathUtils.clamp(baseFov + this.playerZoomOffset, 26, 94);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 12);
      this.camera.updateProjectionMatrix();
    }

    if (isMoving && this.player.onGround) {
      this.player.bobTimer += dt * (this.player.sprinting ? 14 : 9.5);
    } else {
      this.player.bobTimer += dt * 1.5;
    }

    this.player.recoilOffset = THREE.MathUtils.lerp(this.player.recoilOffset, 0, dt * 16);
    this.player.boltOffset = THREE.MathUtils.lerp(this.player.boltOffset, 0, dt * 24);
    this.weapon.boltMesh.position.z = -0.01 + this.player.boltOffset;

    const bobScale = this.player.ads ? 0.25 : 1.0;
    const bobX = Math.cos(this.player.bobTimer * 0.5) * (isMoving ? 0.016 : 0.003) * bobScale;
    const bobY = Math.abs(Math.sin(this.player.bobTimer)) * (isMoving ? 0.018 : 0.003) * bobScale;

    const targetWeaponX = this.player.ads ? 0.0 : 0.24;
    const targetWeaponY = this.player.ads ? -0.124 : -0.21;
    const targetWeaponZ = this.player.ads ? -0.34 : -0.42;

    this.weapon.weaponPivot.position.x = THREE.MathUtils.lerp(this.weapon.weaponPivot.position.x, targetWeaponX + bobX, dt * 15);
    this.weapon.weaponPivot.position.y = THREE.MathUtils.lerp(this.weapon.weaponPivot.position.y, targetWeaponY - bobY, dt * 15);
    this.weapon.weaponPivot.position.z = THREE.MathUtils.lerp(this.weapon.weaponPivot.position.z, targetWeaponZ + this.player.recoilOffset, dt * 18);

    const targetReloadRotX = this.player.reloading ? -0.65 : this.player.recoilOffset * 1.3;
    const targetReloadRotZ = this.player.reloading ? 0.45 : this.player.sprinting && isMoving && !this.player.ads ? 0.22 : 0;
    this.weapon.weaponMeshGroup.rotation.x = THREE.MathUtils.lerp(this.weapon.weaponMeshGroup.rotation.x, targetReloadRotX, dt * 12);
    this.weapon.weaponMeshGroup.rotation.z = THREE.MathUtils.lerp(this.weapon.weaponMeshGroup.rotation.z, targetReloadRotZ, dt * 12);
  }

  private updateZombies(dt: number): void {
    const diffBonus = this.difficultyMode === 'nightmare' ? 6 : this.difficultyMode === 'hard' ? 3 : 0;
    const maxActiveZombies = (this.timeSystem.isNight ? 20 : 16) + diffBonus;
    this.gameState.spawnTimer -= dt;
    if (this.zombies.length < maxActiveZombies && this.gameState.spawnTimer <= 0) {
      this.spawnCityZombie(true);
      this.gameState.spawnTimer = this.timeSystem.isNight ? 1.8 : 3.0;
    }

    this.gameState.hordeTimer -= dt * (this.timeSystem.isNight ? 1.6 : 1.0);
    if (this.gameState.hordeTimer <= 0) {
      this.gameState.hordeTimer = 44;
      if (this.zombies.length < maxActiveZombies + 4) {
        this.spawnHordePack();
      }
    }

    this.gameState.patrolTimer -= dt;
    if (this.gameState.patrolTimer <= 0) {
      this.gameState.patrolTimer = 54;
      if (this.zombies.length < maxActiveZombies + 2) {
        this.spawnPatrolPack(false);
      }
    }

    let dangerNearby = false;

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];

      if (z.dead) {
        z.deathTimer += dt;
        z.rig.root.rotation.x = Math.min(Math.PI / 2, z.deathTimer * 4.5);
        if (z.deathTimer > 1.2) {
          this.scene.remove(z.rig.root);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      const torsoMat = z.rig.torso.material as THREE.MeshLambertMaterial;
      if (z.hurtTimer > 0) {
        z.hurtTimer -= dt;
        torsoMat.emissive.setHex(0x991b1b);
      } else {
        torsoMat.emissive.setHex(0x000000);
      }

      if (z.alertTimer > 0) z.alertTimer -= dt;
      if (z.lungeCooldown > 0) z.lungeCooldown -= dt;
      if (z.lungeTimer > 0) z.lungeTimer -= dt;
      if (z.spitCooldown > 0) z.spitCooldown -= dt;

      const dx = this.player.pos.x - z.pos.x;
      const dz = this.player.pos.z - z.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 105) {
        this.scene.remove(z.rig.root);
        this.zombies.splice(i, 1);
        continue;
      }
      z.rig.root.visible = dist < 85;

      z.groanTimer -= dt;
      if (z.groanTimer <= 0) {
        if (dist < 26) this.sound.playZombieGroan(z.zClass === 'runner');
        z.groanTimer = 3.2 + Math.random() * 6.5;
      }

      // Sight detection: vision range + forward FOV cone + unobstructed line-of-sight through walls/buildings
      const visionRange = (this.timeSystem.isNight ? 18 : 32) + (this.player.flashlightOn ? 9 : 0);
      if (this.player.flyMode) {
        z.hasLos = false;
        z.alertTimer = 0;
      } else {
        z.losTimer -= dt;
        if (z.losTimer <= 0) {
          z.losTimer = 0.22;
          if (dist <= visionRange && dist > 0.01) {
            const zYaw = z.rig.root.rotation.y;
            const fwdX = Math.sin(zYaw);
            const fwdZ = Math.cos(zYaw);
            const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
            if (dot > 0.08 || dist < 2.6 || z.alertTimer > 0) {
              z.hasLos = this.hasLineOfSight(
                z.pos.x,
                z.pos.y + 1.55,
                z.pos.z,
                this.player.pos.x,
                this.player.pos.y - 0.1,
                this.player.pos.z
              );
            } else {
              z.hasLos = false;
            }
          } else {
            z.hasLos = false;
          }
        }
      }

      if (z.hasLos && !this.player.flyMode) {
        z.alertTimer = Math.max(z.alertTimer, 8.5);
      }

      // Zombies ONLY chase if they SEE the player (hasLos -> alertTimer) or HEARD them (alertTimer from noise)
      const isAggro = !this.player.flyMode && z.alertTimer > 0;
      if (!this.player.flyMode && dist < 14 && (isAggro || dist < 7)) dangerNearby = true;

      if (z.zClass === 'runner' && isAggro && z.hasLos && dist < 10 && dist > 2.5 && z.lungeCooldown <= 0) {
        z.lungeTimer = 1.1;
        z.lungeCooldown = 4.2;
        this.sound.playZombieGroan(true);
      }

      if (z.zClass === 'spitter' && isAggro && z.hasLos && dist > 6 && dist < 21 && z.spitCooldown <= 0) {
        z.spitCooldown = this.timeSystem.isNight ? 3.2 : 4.2;
        this.sound.playSpit();
        const projMesh = new THREE.Mesh(this.spitGeo, this.materials.toxicGlow);
        projMesh.position.set(z.pos.x, z.pos.y + 1.55, z.pos.z);
        this.scene.add(projMesh);
        const dir = new THREE.Vector3(
          this.player.pos.x - z.pos.x,
          this.player.pos.y - 0.2 - (z.pos.y + 1.55),
          this.player.pos.z - z.pos.z
        ).normalize();
        this.toxicProjectiles.push({
          mesh: projMesh,
          vel: dir.multiplyScalar(17.5).add(new THREE.Vector3(0, 1.8, 0)),
          life: 2.2,
        });
      }

      const nightSpeedMult = this.timeSystem.isNight ? 1.24 : 1.0;
      const lungeMult = z.lungeTimer > 0 ? 1.45 : 1.0;
      const currentSpeed = z.baseSpeed * nightSpeedMult * lungeMult;

      let dirX = 0;
      let dirZ = 0;
      if (isAggro && dist > 0.01) {
        dirX = dx / dist;
        dirZ = dz / dist;
      } else {
        z.wanderTimer -= dt;
        if (z.wanderTimer <= 0) {
          z.wanderAngle += (Math.random() - 0.5) * 2.5;
          z.wanderTimer = 2.5 + Math.random() * 4;
        }
        dirX = Math.cos(z.wanderAngle) * 0.45;
        dirZ = Math.sin(z.wanderAngle) * 0.45;
      }

      if (Math.hypot(dirX, dirZ) > 0.01) {
        z.rig.root.rotation.y = Math.atan2(dirX, dirZ);

        let sepX = 0;
        let sepZ = 0;
        for (let j = 0; j < this.zombies.length; j++) {
          if (i === j || this.zombies[j].dead) continue;
          const ox = z.pos.x - this.zombies[j].pos.x;
          const oz = z.pos.z - this.zombies[j].pos.z;
          const odSq = ox * ox + oz * oz;
          if (odSq > 0 && odSq < 0.9025) {
            const od = Math.sqrt(odSq);
            sepX += (ox / od) * 1.4;
            sepZ += (oz / od) * 1.4;
          }
        }

        if (dist > 1.25) {
          const vx = (dirX * currentSpeed + sepX) * dt;
          const vz = (dirZ * currentSpeed + sepZ) * dt;

          let moved = false;
          const tryX = THREE.MathUtils.clamp(z.pos.x + vx, -WORLD_BOUND, WORLD_BOUND);
          const colX = this.resolveWorldCollision(tryX, z.pos.y, z.pos.z, 0.35, 1.8);
          if (!colX.blocked) {
            z.pos.x = tryX;
            z.pos.y = colX.floorY >= z.pos.y ? colX.floorY : THREE.MathUtils.lerp(z.pos.y, colX.floorY, 0.55);
            moved = true;
          }
          const tryZ = THREE.MathUtils.clamp(z.pos.z + vz, -WORLD_BOUND, WORLD_BOUND);
          const colZ = this.resolveWorldCollision(z.pos.x, z.pos.y, tryZ, 0.35, 1.8);
          if (!colZ.blocked) {
            z.pos.z = tryZ;
            z.pos.y = colZ.floorY >= z.pos.y ? colZ.floorY : THREE.MathUtils.lerp(z.pos.y, colZ.floorY, 0.55);
            moved = true;
          }
          if (!moved) {
            const sideSign = i % 2 === 0 ? 1 : -1;
            const sideX = THREE.MathUtils.clamp(z.pos.x - dirZ * sideSign * currentSpeed * dt, -WORLD_BOUND, WORLD_BOUND);
            const sideZ = THREE.MathUtils.clamp(z.pos.z + dirX * sideSign * currentSpeed * dt, -WORLD_BOUND, WORLD_BOUND);
            const colSide = this.resolveWorldCollision(sideX, z.pos.y, sideZ, 0.35, 1.8);
            if (!colSide.blocked) {
              z.pos.x = sideX;
              z.pos.z = sideZ;
            } else {
              z.wanderAngle += 1.4;
            }
          }
        }
      }

      z.walkPhase += dt * currentSpeed * 3.0;
      const swing = Math.sin(z.walkPhase) * 0.68;
      z.rig.leftLegPivot.rotation.x = swing;
      z.rig.rightLegPivot.rotation.x = -swing;
      z.rig.leftArmPivot.rotation.x = Math.sin(z.walkPhase * 0.8) * 0.16;
      z.rig.rightArmPivot.rotation.x = -Math.sin(z.walkPhase * 0.8) * 0.16;

      // Solid physical body separation so zombies cannot clip inside the player
      const minBodySep = 0.88 * z.scale;
      if (dist > 0.001 && dist < minBodySep && Math.abs(z.pos.y - (this.player.pos.y - 1.7)) < 1.35) {
        const overlap = minBodySep - dist;
        const pushX = THREE.MathUtils.clamp(z.pos.x - (dx / dist) * overlap, -WORLD_BOUND, WORLD_BOUND);
        const pushZ = THREE.MathUtils.clamp(z.pos.z - (dz / dist) * overlap, -WORLD_BOUND, WORLD_BOUND);
        if (!this.resolveWorldCollision(pushX, z.pos.y, pushZ, 0.35, 1.8).blocked) {
          z.pos.x = pushX;
          z.pos.z = pushZ;
        }
      }

      if (z.attackCooldown > 0) z.attackCooldown -= dt;
      if (!this.player.flyMode && dist <= 1.55 * z.scale && Math.abs(z.pos.y - (this.player.pos.y - 1.7)) < 1.35 && z.attackCooldown <= 0) {
        z.attackCooldown = z.zClass === 'runner' ? 0.82 : 1.05;
        z.rig.leftArmPivot.rotation.x = -0.55;
        z.rig.rightArmPivot.rotation.x = -0.55;

        if (this.player.invulnTimer <= 0) {
          const hitDmg = Math.round(z.damage * (this.timeSystem.isNight ? 1.25 : 1.0));
          this.player.hp = Math.max(0, this.player.hp - hitDmg);
          this.player.invulnTimer = 0.48;
          this.cameraShake = 0.14;
          if (Math.random() < (z.zClass === 'brute' ? 0.55 : 0.25)) {
            this.player.bleeding = true;
          }
          this.sound.playPlayerHurt();
          this.callbacks.onScreenFlash('damage');
          this.emitHud();

          if (this.player.hp <= 0) {
            this.triggerGameOver(`Você foi dilacerado por um ${z.name}!`);
            return;
          }
        }
      }
    }

    this.sound.updateAmbient(
      dt,
      this.timeSystem.nightFactor,
      this.player.pos.y,
      dangerNearby,
      this.forestFactor,
      this.waterProximity
    );
  }

  private updateAnimals(dt: number): void {
    const t = performance.now() * 0.001;
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const maxVisDistSq = (this.player.flyMode ? 260 : 92) ** 2;
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      const dCamSq = (a.pos.x - camX) ** 2 + (a.pos.z - camZ) ** 2;
      if (dCamSq > maxVisDistSq) {
        a.root.visible = false;
        continue;
      }
      a.root.visible = true;
      if (a.species === 'bird') {
        a.angle += dt * 0.34;
        const radius = 22 + (a.id % 3) * 6;
        a.pos.x = a.homePos.x + Math.cos(a.angle) * radius;
        a.pos.z = a.homePos.z + Math.sin(a.angle) * radius;
        a.pos.y = a.baseY + Math.sin(t * 1.4 + a.phase) * 2.0;
        a.root.position.copy(a.pos);
        a.root.rotation.y = -a.angle;
        a.root.rotation.z = 0.16;
        const flap = Math.sin(t * 9.5 + a.phase) * 0.55;
        if (a.leftWingPivot) a.leftWingPivot.rotation.z = flap;
        if (a.rightWingPivot) a.rightWingPivot.rotation.z = -flap;
        continue;
      }

      const dxP = a.pos.x - this.player.pos.x;
      const dzP = a.pos.z - this.player.pos.z;
      const distPlayer = Math.hypot(dxP, dzP);
      if (!this.player.flyMode && distPlayer < 11.5 && distPlayer > 0.05) {
        a.fleeTimer = 2.4;
        a.idleTimer = 0;
        a.angle = Math.atan2(dxP, dzP);
      } else if (a.fleeTimer > 0) {
        a.fleeTimer = Math.max(0, a.fleeTimer - dt);
      }

      if (a.idleTimer > 0 && a.fleeTimer <= 0) {
        a.idleTimer -= dt;
        if (a.headPivot) {
          a.headPivot.rotation.x = THREE.MathUtils.lerp(a.headPivot.rotation.x, 0.42, dt * 4);
        }
        if (a.tailPivot) {
          a.tailPivot.rotation.y = Math.sin(t * 4 + a.phase) * 0.18;
        }
        a.legPivots.forEach((lp) => {
          lp.rotation.x = THREE.MathUtils.lerp(lp.rotation.x, 0, dt * 8);
        });
        a.root.position.y = THREE.MathUtils.lerp(a.root.position.y, a.baseY, dt * 8);
        continue;
      }

      a.wanderTimer -= dt;
      if (a.wanderTimer <= 0 && a.fleeTimer <= 0) {
        if (Math.random() < 0.35) {
          a.idleTimer = 1.6 + Math.random() * 2.8;
        } else {
          const toHomeX = a.homePos.x - a.pos.x;
          const toHomeZ = a.homePos.z - a.pos.z;
          if (Math.hypot(toHomeX, toHomeZ) > 20) {
            a.angle = Math.atan2(toHomeX, toHomeZ) + (Math.random() - 0.5) * 0.7;
          } else {
            a.angle += (Math.random() - 0.5) * 2.1;
          }
        }
        a.wanderTimer = 2.2 + Math.random() * 3.4;
      }

      const moveSpeed = a.speed * (a.fleeTimer > 0 ? 1.95 : 1.0);
      const stepX = Math.sin(a.angle) * moveSpeed * dt;
      const stepZ = Math.cos(a.angle) * moveSpeed * dt;
      const tryX = THREE.MathUtils.clamp(a.pos.x + stepX, -WORLD_BOUND, WORLD_BOUND);
      const tryZ = THREE.MathUtils.clamp(a.pos.z + stepZ, -WORLD_BOUND, WORLD_BOUND);
      const col = this.resolveWorldCollision(tryX, a.pos.y, tryZ, 0.35, 1.0);
      if (!col.blocked) {
        a.pos.x = tryX;
        a.pos.z = tryZ;
        a.pos.y = col.floorY;
      } else {
        a.angle += 1.55;
      }

      a.phase += dt * moveSpeed * 3.6;
      a.root.position.x = a.pos.x;
      a.root.position.z = a.pos.z;
      a.root.rotation.y = a.angle;

      if (a.species === 'rabbit') {
        const hop = Math.abs(Math.sin(a.phase));
        a.root.position.y = a.pos.y + hop * 0.24;
        a.legPivots.forEach((lp, idx) => {
          lp.rotation.x = (idx < 2 ? 1 : -1) * Math.sin(a.phase) * 0.55;
        });
      } else {
        a.root.position.y = a.pos.y;
        const swing = Math.sin(a.phase) * 0.55;
        if (a.legPivots.length >= 4) {
          a.legPivots[0].rotation.x = swing;
          a.legPivots[1].rotation.x = -swing;
          a.legPivots[2].rotation.x = -swing;
          a.legPivots[3].rotation.x = swing;
        }
      }
      if (a.headPivot) {
        a.headPivot.rotation.x = THREE.MathUtils.lerp(a.headPivot.rotation.x, Math.sin(a.phase * 0.5) * 0.08, dt * 6);
      }
      if (a.tailPivot) {
        a.tailPivot.rotation.y = Math.sin(a.phase * 0.9) * 0.25;
      }
    }
  }

  private updateProjectilesAndLoot(dt: number): void {
    for (let i = this.toxicProjectiles.length - 1; i >= 0; i--) {
      const tp = this.toxicProjectiles[i];
      tp.life -= dt;
      tp.vel.y -= 7.5 * dt;
      tp.mesh.position.addScaledVector(tp.vel, dt);
      tp.mesh.rotation.x += dt * 8;
      tp.mesh.rotation.y += dt * 8;

      if (tp.mesh.position.distanceTo(this.player.pos) < 1.15) {
        this.player.hp = Math.max(0, this.player.hp - 16);
        this.cameraShake = 0.1;
        this.sound.playPlayerHurt();
        this.callbacks.onScreenFlash('toxic');
        this.spawnVoxelParticles(tp.mesh.position, 0x84cc16, 8);
        this.scene.remove(tp.mesh);
        this.toxicProjectiles.splice(i, 1);
        if (this.player.hp <= 0) {
          this.triggerGameOver('Você foi dissolvido por ácido tóxico!');
          return;
        }
        continue;
      }

      const toxicFloor = getTerrainHeight(tp.mesh.position.x, tp.mesh.position.z) + 0.05;
      if (tp.life <= 0 || tp.mesh.position.y < toxicFloor) {
        this.spawnVoxelParticles(tp.mesh.position, 0x84cc16, 5);
        this.scene.remove(tp.mesh);
        this.toxicProjectiles.splice(i, 1);
      }
    }

    for (let i = this.thrownGrenades.length - 1; i >= 0; i--) {
      const g = this.thrownGrenades[i];
      g.fuse -= dt;
      g.vel.y -= 18 * dt;
      const nextPos = _vecC.copy(g.mesh.position).addScaledVector(g.vel, dt);
      const col = this.resolveWorldCollision(nextPos.x, nextPos.y - 0.15, nextPos.z, 0.15, 0.3);
      if (col.blocked) {
        g.vel.x *= -0.4;
        g.vel.z *= -0.4;
      } else {
        g.mesh.position.copy(nextPos);
      }
      if (g.mesh.position.y <= col.floorY + 0.14) {
        g.mesh.position.y = col.floorY + 0.14;
        g.vel.y = Math.abs(g.vel.y) * 0.35;
        g.vel.x *= 0.65;
        g.vel.z *= 0.65;
      }
      g.mesh.rotation.x += dt * 10;

      if (g.fuse <= 0) {
        this.detonateGrenade(g.mesh.position);
        this.scene.remove(g.mesh);
        this.thrownGrenades.splice(i, 1);
      }
    }

    if (this.fullBagCooldown > 0) this.fullBagCooldown -= dt;

    const lootCamX = this.camera.position.x;
    const lootCamZ = this.camera.position.z;
    for (let i = this.worldLoot.length - 1; i >= 0; i--) {
      const item = this.worldLoot[i];
      const dSq = (item.mesh.position.x - lootCamX) ** 2 + (item.mesh.position.z - lootCamZ) ** 2;
      if (dSq > 48 * 48) {
        item.mesh.visible = false;
        continue;
      }
      item.mesh.visible = true;
      item.phase += dt * 3;
      item.mesh.rotation.y += dt * 2.2;
      item.mesh.position.y = item.baseY + Math.sin(item.phase) * 0.08;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const minPFloor = this.isInUnderground(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z)
        ? -4.2
        : getTerrainHeight(p.mesh.position.x, p.mesh.position.z);
      if (p.life <= 0 || p.mesh.position.y < minPFloor) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.shellCasings.length - 1; i >= 0; i--) {
      const s = this.shellCasings[i];
      s.life -= dt;
      s.vel.y -= 12 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += dt * 18;
      s.mesh.rotation.z += dt * 14;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.shellCasings.splice(i, 1);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      (tr.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, tr.life * 10);
      if (tr.life <= 0) {
        this.scene.remove(tr.mesh);
        (tr.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    this.clouds.forEach((c) => {
      c.position.x += dt * 1.1;
      if (c.position.x - camX > MAP_HALF_SIZE) c.position.x -= MAP_HALF_SIZE * 2;
      if (c.position.x - camX < -MAP_HALF_SIZE) c.position.x += MAP_HALF_SIZE * 2;
      if (c.position.z - camZ > MAP_HALF_SIZE) c.position.z -= MAP_HALF_SIZE * 2;
      if (c.position.z - camZ < -MAP_HALF_SIZE) c.position.z += MAP_HALF_SIZE * 2;
    });
  }

  private updateInteractables(dt: number): void {
    const nowSec = performance.now() * 0.001;
    const px = this.player.pos.x;
    const pz = this.player.pos.z;
    const pr = this.player.radius;
    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      if (it.isBroken) continue;
      const target = it.isOpen ? 1 : 0;
      const needsDoorReenable = it.kind === 'door' && Boolean(it.doorCollider?.disabled) && !it.isOpen;
      if (!it.pivot.visible && Math.abs(it.animProgress - target) <= 0.002 && !needsDoorReenable) {
        continue;
      }
      if ((it.kind === 'weapon_pickup' || it.kind === 'key_pickup') && !it.looted) {
        it.pivot.rotation.y += dt * 1.9;
        it.pivot.position.y = it.y + Math.sin(nowSec * 2.8 + it.x) * 0.07;
        continue;
      }
      if (Math.abs(it.animProgress - target) > 0.002) {
        it.animProgress = THREE.MathUtils.lerp(it.animProgress, target, Math.min(1, dt * 7.5));
        if (Math.abs(it.animProgress - target) <= 0.003) it.animProgress = target;
        if (it.kind === 'door' || it.kind === 'fridge' || it.kind === 'safe') {
          it.pivot.rotation.y = THREE.MathUtils.lerp(it.closedAngle, it.openAngle, it.animProgress);
        } else if (it.kind === 'trunk') {
          it.pivot.rotation.x = THREE.MathUtils.lerp(it.closedAngle, it.openAngle, it.animProgress);
        } else if (it.kind === 'drawer') {
          it.pivot.position.set(
            it.x + it.openDir.x * 0.48 * it.animProgress,
            it.y,
            it.z + it.openDir.z * 0.48 * it.animProgress
          );
        }
      }
      if (it.kind === 'door' && it.doorCollider) {
        if (it.isOpen || it.animProgress > 0.35) {
          it.doorCollider.disabled = true;
        } else if (it.doorCollider.disabled) {
          const dc = it.doorCollider;
          if (Math.abs(it.x - px) > 4 || Math.abs(it.z - pz) > 4) {
            dc.disabled = false;
          } else {
            const overlapsPlayer =
              px + pr > dc.minX && px - pr < dc.maxX && pz + pr > dc.minZ && pz - pr < dc.maxZ;
            dc.disabled = overlapsPlayer;
          }
        }
      }
    }
  }

  private getNearestInteractTarget(): {
    kind:
      | 'loot'
      | 'door'
      | 'drawer'
      | 'trunk'
      | 'fridge'
      | 'safe'
      | 'campfire'
      | 'weapon_pickup'
      | 'key_pickup'
      | 'workbench';
    label: string;
    sub?: string;
    lootIdx?: number;
    interactable?: WorldInteractable;
  } | null {
    if (!this.gameState.running || this.gameState.gameOver) return null;

    let bestLootIdx = -1;
    let bestLootDist = 2.3;
    for (let i = 0; i < this.worldLoot.length; i++) {
      const item = this.worldLoot[i];
      const distH = Math.hypot(item.mesh.position.x - this.player.pos.x, item.mesh.position.z - this.player.pos.z);
      const distV = Math.abs(item.mesh.position.y - (this.player.pos.y - 1.0));
      if (distH < bestLootDist && distV < 1.95) {
        bestLootDist = distH;
        bestLootIdx = i;
      }
    }
    if (bestLootIdx >= 0) {
      const item = this.worldLoot[bestLootIdx];
      return {
        kind: 'loot',
        label: `Pegar ${LOOT_DEFINITIONS[item.type].shortName}`,
        sub: 'Mochila',
        lootIdx: bestLootIdx,
      };
    }

    let bestInt: WorldInteractable | null = null;
    let bestIntDist = 99;
    const cs = this.CELL_SIZE;
    const pcx = Math.floor(this.player.pos.x / cs);
    const pcz = Math.floor(this.player.pos.z / cs);
    for (let cx = pcx - 1; cx <= pcx + 1; cx++) {
      for (let cz = pcz - 1; cz <= pcz + 1; cz++) {
        const list = this.interactableCells.get(this.cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          if (it.isBroken) continue;
          if ((it.kind === 'weapon_pickup' || it.kind === 'key_pickup') && it.looted) continue;
          const maxH = it.kind === 'trunk' || it.kind === 'campfire' ? 2.8 : it.kind === 'door' ? 2.5 : 2.3;
          const distH = Math.hypot(it.x - this.player.pos.x, it.z - this.player.pos.z);
          const distV = Math.abs(it.y - (this.player.pos.y - 0.95));
          if (distH < maxH && distV < 2.2 && distH < bestIntDist) {
            bestIntDist = distH;
            bestInt = it;
          }
        }
      }
    }
    if (bestInt) {
      if (bestInt.kind === 'weapon_pickup' || bestInt.kind === 'key_pickup') {
        return {
          kind: bestInt.kind,
          label: `Pegar ${bestInt.label}`,
          interactable: bestInt,
        };
      }
      if (bestInt.kind === 'campfire') {
        return {
          kind: 'campfire',
          label: 'Aquecer / Descansar na Fogueira',
          interactable: bestInt,
        };
      }
      if (bestInt.kind === 'door' && bestInt.locked) {
        const hasKey = bestInt.requiredKey && this.player.keys.includes(bestInt.requiredKey);
        const hasCrowbar = this.player.activeWeapon === 'crowbar';
        return {
          kind: 'door',
          label: hasKey || hasCrowbar ? `Destrancar ${bestInt.label}` : `${bestInt.label} (Trancada)`,
          sub: bestInt.requiredKey ? KEY_LABELS[bestInt.requiredKey] : 'Trancada',
          interactable: bestInt,
        };
      }
      const verb = bestInt.isOpen
        ? 'Fechar '
        : bestInt.kind === 'door'
          ? 'Abrir '
          : bestInt.looted
            ? 'Abrir '
            : 'Vasculhar ';
      return {
        kind: bestInt.kind,
        label: `${verb}${bestInt.label}`,
        interactable: bestInt,
      };
    }

    const distToBench = Math.hypot(this.player.pos.x - this.workbenchPos.x, this.player.pos.z - this.workbenchPos.z);
    if (distToBench < 3.5) {
      return { kind: 'workbench', label: 'Bancada de Sobrevivência' };
    }

    return null;
  }

  public interact(): void {
    if (!this.gameState.running || this.gameState.gameOver || this.gameState.modalOpen) return;
    const target = this.getNearestInteractTarget();
    if (!target) return;

    if (target.kind === 'workbench') {
      this.setModalOpen(true);
      return;
    }

    if (target.kind === 'loot' && typeof target.lootIdx === 'number') {
      const item = this.worldLoot[target.lootIdx];
      if (!item) return;
      if (this.getBackpackUsed() >= this.player.backpackMax) {
        if (this.fullBagCooldown <= 0) {
          this.fullBagCooldown = 2.0;
          this.sound.playEmpty();
          this.showBanner(
            `MOCHILA CHEIA (${this.player.backpackMax}/${this.player.backpackMax})`,
            'Abra a Mochila (B) para usar ou soltar itens.'
          );
        }
        return;
      }
      this.player.backpack[item.type]++;
      this.syncBackpackDerived();
      if (item.id && item.chunkKey) {
        this.getOrCreateChunkSavedState(item.chunkKey).collectedLootIds.add(item.id);
      }
      this.sound.playPickup();
      this.callbacks.onScreenFlash('pickup');
      this.showBanner('GUARDADO NA MOCHILA', LOOT_DEFINITIONS[item.type].shortName);
      this.scene.remove(item.mesh);
      this.worldLoot.splice(target.lootIdx, 1);
      this.emitHud();
      return;
    }

    const it = target.interactable;
    if (!it) return;
    const itChunkKey = it.id.split('_')[0];

    if (it.kind === 'campfire') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
      this.player.stamina = Math.min(100, this.player.stamina + 40);
      this.player.bleeding = false;
      this.sound.playCampfireRest();
      this.callbacks.onScreenFlash('pickup');
      if (this.timeSystem.hour >= 18.0 || this.timeSystem.hour < 6.0) {
        if (this.timeSystem.hour >= 18.0) this.timeSystem.day++;
        this.timeSystem.hour = 6.5;
        this.player.stamina = 100;
        this.updateDayNightCycle(0);
        this.showBanner(`DIA ${this.timeSystem.day} · 06:30`, 'Você descansou na fogueira até o amanhecer (+25 Vida).');
      } else {
        this.showBanner('FOGUEIRA DE ABRIGO', '+25 Vida · +40 Energia · Sangramento estancado!');
      }
      this.emitHud();
      return;
    }

    if (it.kind === 'weapon_pickup' && it.weaponId) {
      it.looted = true;
      it.pivot.visible = false;
      this.getOrCreateChunkSavedState(itChunkKey).lootedIds.add(it.id);
      if (!this.player.unlockedWeapons.includes(it.weaponId)) {
        this.player.unlockedWeapons.push(it.weaponId);
      }
      if (!WEAPON_STATS[it.weaponId].melee) {
        this.player.ammoReserve += 24;
      }
      this.sound.playPickup();
      this.callbacks.onScreenFlash('pickup');
      this.switchWeapon(it.weaponId);
      this.showBanner('NOVA ARMA COLETADA', `${WEAPON_STATS[it.weaponId].label} equipada!`);
      this.emitHud();
      return;
    }

    if (it.kind === 'key_pickup' && it.keyId) {
      it.looted = true;
      it.pivot.visible = false;
      this.getOrCreateChunkSavedState(itChunkKey).lootedIds.add(it.id);
      if (!this.player.keys.includes(it.keyId)) {
        this.player.keys.push(it.keyId);
      }
      this.sound.playPickup();
      this.callbacks.onScreenFlash('pickup');
      this.showBanner('CHAVE ENCONTRADA', `${KEY_LABELS[it.keyId]} guardada no chaveiro!`);
      this.emitHud();
      return;
    }

    if (it.kind === 'door') {
      if (it.locked) {
        const hasKey = it.requiredKey && this.player.keys.includes(it.requiredKey);
        if (hasKey) {
          it.locked = false;
          it.isOpen = true;
          const st = this.getOrCreateChunkSavedState(itChunkKey);
          st.unlockedDoorIds.add(it.id);
          st.openedDoorIds.add(it.id);
          if (it.doorCollider) it.doorCollider.disabled = true;
          this.sound.playUnlock();
          this.showBanner('PORTA DESTRANCADA', `${KEY_LABELS[it.requiredKey!]} utilizada!`);
          this.emitHud();
          return;
        }
        if (this.player.activeWeapon === 'crowbar') {
          it.locked = false;
          it.isOpen = true;
          const st = this.getOrCreateChunkSavedState(itChunkKey);
          st.unlockedDoorIds.add(it.id);
          st.openedDoorIds.add(it.id);
          if (it.doorCollider) it.doorCollider.disabled = true;
          this.sound.playUnlock();
          this.showBanner('FORÇADA COM PÉ DE CABRA', 'Você arrombou a porta trancada!');
          this.emitHud();
          return;
        }
        this.sound.playLockedDoor();
        this.showBanner(
          'PORTA TRANCADA',
          `Necessário: ${it.requiredKey ? KEY_LABELS[it.requiredKey] : 'Chave'} ou Pé de Cabra (4)`
        );
        return;
      }
      it.isOpen = !it.isOpen;
      const st = this.getOrCreateChunkSavedState(itChunkKey);
      if (it.isOpen) st.openedDoorIds.add(it.id);
      else st.openedDoorIds.delete(it.id);
      this.sound.playClick();
      if (it.doorCollider && it.isOpen) {
        it.doorCollider.disabled = true;
      }
      this.emitHud();
      return;
    }

    // Drawer, Trunk, Fridge or Safe
    it.isOpen = !it.isOpen;
    const st = this.getOrCreateChunkSavedState(itChunkKey);
    if (it.isOpen) st.openedDoorIds.add(it.id);
    else st.openedDoorIds.delete(it.id);
    this.sound.playClick();
    if (!it.looted) {
      it.looted = true;
      st.lootedIds.add(it.id);
      if (typeof it.buildingIdx === 'number') {
        const activeChunk = this.activeChunks.get(itChunkKey);
        const b = activeChunk?.minimapBuildings[it.buildingIdx] ?? this.minimapBuildings[it.buildingIdx];
        if (b) {
          b.containerLooted = (b.containerLooted ?? 0) + 1;
          if (b.containerTotal && b.containerLooted >= b.containerTotal) {
            b.looted = true;
          }
        }
      }
      if (it.lootPool.length > 0 && Math.random() < it.lootChance) {
        const chosen = it.lootPool[Math.floor(Math.random() * it.lootPool.length)];
        const sx = THREE.MathUtils.clamp(it.x + it.openDir.x * 0.65, -WORLD_BOUND, WORLD_BOUND);
        const sz = THREE.MathUtils.clamp(it.z + it.openDir.z * 0.65, -WORLD_BOUND, WORLD_BOUND);
        const sy = Math.max(it.kind === 'safe' ? it.y - it.spawnOffsetY : 0.05, it.y - it.spawnOffsetY);
        this.spawnLootItem(sx, sy, sz, chosen);
        if (it.kind === 'safe' && Math.random() < 0.65) {
          const bonus = it.lootPool[Math.floor(Math.random() * it.lootPool.length)];
          this.spawnLootItem(sx + 0.35, sy, sz + 0.2, bonus);
        }
        this.sound.playPickup();
        this.showBanner('ITEM ENCONTRADO', `${LOOT_DEFINITIONS[chosen].shortName} · Aperte [E] para pegar`);
      } else {
        this.showBanner('VAZIO', `${it.label} sem suprimentos úteis.`);
      }
    }
    this.emitHud();
  }

  private detonateGrenade(center: THREE.Vector3): void {
    this.sound.playExplosion();
    this.cameraShake = Math.max(this.cameraShake, 0.22);
    this.spawnVoxelParticles(center, 0xf97316, 16);
    this.spawnVoxelParticles(center, 0x3f3f46, 10);
    this.alertZombiesInRadius(center, 70);
    this.checkAlarmTrigger(center, 5);

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dead) continue;
      const dist = z.pos.distanceTo(center);
      if (dist < 8.5) {
        const dmg = Math.round(240 * (1 - dist / 9.2));
        z.hp -= dmg;
        z.hurtTimer = 0.25;
        if (z.hp <= 0) this.killZombie(z);
      }
    }

    for (let i = 0; i < this.explosiveBarrels.length; i++) {
      const b = this.explosiveBarrels[i];
      if (!b.exploded && Math.hypot(b.x - center.x, b.z - center.z) < 8.0 && Math.abs(b.y - center.y) < 3.5) {
        this.detonateBarrel(b);
      }
    }
  }

  private buildMinimapStaticCache(centerX: number, centerZ: number): void {
    const scale = this.minimapStaticScale;
    const halfPx = this.minimapStaticHalfPx;
    const size = halfPx * 2;
    if (!this.minimapStaticCanvas) {
      this.minimapStaticCanvas = document.createElement('canvas');
    }
    this.minimapStaticCanvas.width = size;
    this.minimapStaticCanvas.height = size;
    const sctx = this.minimapStaticCanvas.getContext('2d');
    if (!sctx) return;

    this.minimapCacheCenterX = centerX;
    this.minimapCacheCenterZ = centerZ;

    const step = 5;
    for (let py = 0; py < size; py += step) {
      const wz = centerZ + (py - halfPx) / scale;
      for (let px = 0; px < size; px += step) {
        const wx = centerX + (px - halfPx) / scale;
        const wy = getTerrainHeight(wx, wz);
        const dCreek = getCreekDistance(wx, wz, this.currentSeedNum);
        if (dCreek < 6.8 && wy < CREEK_WATER_Y + 0.14) {
          sctx.fillStyle = '#1e7898';
        } else if (wy < CREEK_WATER_Y + 0.45 && getForestBlend(wx, wz, this.currentSeedNum) > 0.1) {
          sctx.fillStyle = '#45583a';
        } else if (wy > 14.0) {
          sctx.fillStyle = '#536e46';
        } else if (wy > 6.0) {
          sctx.fillStyle = '#3f5f34';
        } else if (wy < -0.5) {
          sctx.fillStyle = '#253c1d';
        } else {
          sctx.fillStyle = Math.abs(wy) < 0.02 ? '#334d28' : '#2e4925';
        }
        sctx.fillRect(px, py, step, step);
      }
    }
  }

  private drawMinimap(): void {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (
      !this.minimapStaticCanvas ||
      Math.hypot(this.player.pos.x - this.minimapCacheCenterX, this.player.pos.z - this.minimapCacheCenterZ) > 32
    ) {
      this.buildMinimapStaticCache(this.player.pos.x, this.player.pos.z);
    }

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = this.minimapStaticScale;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#334d28';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.player.yaw);
    ctx.translate(-this.player.pos.x * scale, -this.player.pos.z * scale);

    if (this.minimapStaticCanvas) {
      ctx.drawImage(
        this.minimapStaticCanvas,
        this.minimapCacheCenterX * scale - this.minimapStaticHalfPx,
        this.minimapCacheCenterZ * scale - this.minimapStaticHalfPx
      );
    }

    ctx.fillStyle = '#6c563a';
    for (let i = 0; i < this.minimapRoads.length; i++) {
      const r = this.minimapRoads[i];
      if (r.kind === 'trail') ctx.fillRect(r.x * scale, r.z * scale, r.w * scale, r.d * scale);
    }
    ctx.fillStyle = '#1e7898';
    for (let i = 0; i < this.minimapRoads.length; i++) {
      const r = this.minimapRoads[i];
      if (r.kind === 'creek') ctx.fillRect(r.x * scale, r.z * scale, r.w * scale, r.d * scale);
    }
    ctx.fillStyle = '#4e545e';
    for (let i = 0; i < this.minimapRoads.length; i++) {
      const r = this.minimapRoads[i];
      if (r.kind === 'sidewalk') ctx.fillRect(r.x * scale, r.z * scale, r.w * scale, r.d * scale);
    }
    ctx.fillStyle = '#2d323a';
    for (let i = 0; i < this.minimapRoads.length; i++) {
      const r = this.minimapRoads[i];
      if (r.kind === 'road') ctx.fillRect(r.x * scale, r.z * scale, r.w * scale, r.d * scale);
    }

    for (let i = 0; i < this.minimapBuildings.length; i++) {
      const b = this.minimapBuildings[i];
      ctx.fillStyle =
        b.kind === 'hospital'
          ? '#ef4444'
          : b.kind === 'police'
            ? '#3b82f6'
            : b.kind === 'military'
              ? '#84cc16'
              : b.kind === 'special'
                ? '#10b981'
                : b.kind === 'house'
                  ? '#9c8c7e'
                  : '#b0b8c4';
      ctx.fillRect(b.x * scale, b.z * scale, b.w * scale, b.d * scale);
    }

    if (this.activeChunks.has('0,0')) {
      ctx.fillStyle = '#10b981';
      ctx.fillRect((this.workbenchPos.x - 2) * scale, (this.workbenchPos.z - 2) * scale, 4 * scale, 4 * scale);
    }

    // Looted building dim overlay & checkmark
    for (let i = 0; i < this.minimapBuildings.length; i++) {
      const b = this.minimapBuildings[i];
      if (!b.looted) continue;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
      ctx.fillRect(b.x * scale, b.z * scale, b.w * scale, b.d * scale);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', (b.x + b.w * 0.5) * scale, (b.z + b.d * 0.5) * scale);
    }

    // Open-world landmark markers
    for (let i = 0; i < this.minimapMarkers.length; i++) {
      const m = this.minimapMarkers[i];
      if (m.kind === 'barrel') continue;
      const mx = m.x * scale;
      const mz = m.z * scale;
      if (m.kind === 'metro') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(mx - 3, mz - 3, 6, 6);
      } else if (m.kind === 'campfire') {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(mx - 2.2, mz - 2.2, 4.4, 4.4);
      } else if (m.kind === 'vault') {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(mx - 2, mz - 2, 4, 4);
      } else if (m.kind === 'weapon') {
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(mx - 2.5, mz - 2.5, 5, 5);
      } else if (m.kind === 'watchtower') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(mx - 2.8, mz - 2.8, 5.6, 5.6);
      } else if (m.kind === 'bridge') {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(mx - 2.2, mz - 2.2, 4.4, 4.4);
      }
    }

    for (let i = 0; i < this.worldLoot.length; i++) {
      const l = this.worldLoot[i];
      ctx.fillStyle = l.type === 'medkit' ? '#f87171' : l.type === 'water' ? '#38bdf8' : '#facc15';
      ctx.beginPath();
      ctx.arc(l.mesh.position.x * scale, l.mesh.position.z * scale, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dead) continue;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(z.pos.x * scale, z.pos.z * scale, z.zClass === 'brute' ? 3.2 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx - 4.5, cy + 5);
    ctx.lineTo(cx, cy + 2.5);
    ctx.lineTo(cx + 4.5, cy + 5);
    ctx.closePath();
    ctx.fill();
  }

  private clearSmokePuffs(): void {
    for (let i = 0; i < this.smokePuffs.length; i++) {
      const p = this.smokePuffs[i];
      this.scene.remove(p.mesh);
      this.smokePool.push({ mesh: p.mesh, mat: p.mat });
    }
    this.smokePuffs.length = 0;
  }

  private updateSmoke(dt: number): void {
    if (this.smokeAnchors.length > 0) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0 && this.smokePuffs.length < 12) {
        this.smokeTimer = 0.40;
        const anchor = this.smokeAnchors[Math.floor(Math.random() * this.smokeAnchors.length)];
        if (Math.hypot(anchor.x - this.camera.position.x, anchor.z - this.camera.position.z) < 75) {
          const isMist = anchor.kind === 'mist';
          const color = isMist ? (Math.random() > 0.35 ? 0xe0f2fe : 0xf8fafc) : Math.random() > 0.4 ? 0x374151 : 0x52525b;
          const maxAlpha = isMist ? 0.38 : 0.52;
          const recycled = this.smokePool.pop();
          const mat = recycled
            ? recycled.mat
            : new THREE.MeshLambertMaterial({ color, transparent: true, opacity: maxAlpha });
          mat.color.setHex(color);
          mat.opacity = maxAlpha;
          const mesh = recycled ? recycled.mesh : new THREE.Mesh(this.smokeGeo, mat);
          mesh.scale.setScalar(0.85);
          mesh.position.set(
            anchor.x + (Math.random() - 0.5) * (isMist ? 6.5 : 0.6),
            anchor.y + (isMist ? 0.2 : 0.3),
            anchor.z + (Math.random() - 0.5) * (isMist ? 2.2 : 0.6)
          );
          mesh.rotation.y = Math.random() * Math.PI;
          this.scene.add(mesh);
          this.smokePuffs.push({
            mesh,
            mat,
            life: 0,
            maxLife: isMist ? 1.8 + Math.random() * 0.8 : 3.0 + Math.random() * 1.1,
            driftX: isMist ? (Math.random() - 0.5) * 1.6 : 0.75 + Math.random() * 0.5,
            driftZ: isMist ? 0.9 + Math.random() * 1.2 : (Math.random() - 0.5) * 0.55,
            riseSpeed: isMist ? 1.55 : 3.1,
            maxAlpha,
          });
        }
      }
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        this.scene.remove(p.mesh);
        this.smokePool.push({ mesh: p.mesh, mat: p.mat });
        this.smokePuffs.splice(i, 1);
        continue;
      }
      p.mesh.position.y += dt * p.riseSpeed;
      p.mesh.position.x += dt * p.driftX;
      p.mesh.position.z += dt * p.driftZ;
      p.mesh.rotation.y += dt * 0.5;
      p.mesh.scale.setScalar(0.85 + t * 2.15);
      p.mat.opacity = p.maxAlpha * (1 - t);
    }
  }

  private getCurrentZoneName(x: number, z: number): string {
    if (this.isInUnderground(x, this.player.pos.y - 1.7, z)) return 'Túnel do Metrô Subterrâneo';
    if (Math.hypot(x, z) < 15) return 'Praça Central · Abrigo';
    if (getCreekInfo(x, z).creekDist < 14) {
      return 'Riacho da Floresta';
    }
    for (let i = 0; i < this.minimapBuildings.length; i++) {
      const b = this.minimapBuildings[i];
      const cx = b.x + b.w / 2;
      const cz = b.z + b.d / 2;
      if (Math.hypot(x - cx, z - cz) < Math.max(b.w, b.d) * 0.9 + 5) {
        if (b.label) return b.label;
        if (b.kind === 'hospital') return 'Setor Hospitalar';
        if (b.kind === 'police') return 'Setor da Delegacia';
        if (b.kind === 'military') return 'Base Militar';
        if (b.kind === 'house') return 'Área Residencial';
        if (b.kind === 'special') return 'Zona Comercial / Marco';
        return 'Distrito Urbano';
      }
    }
    const biome = getChunkBiome(Math.round(x / CHUNK_SIZE), Math.round(z / CHUNK_SIZE), this.currentSeedNum);
    if (biome === 'plaza') return 'Praça Central · Abrigo';
    if (biome === 'urban') {
      return Math.max(Math.abs(x), Math.abs(z)) > CITY_HALF_SIZE ? 'Cidade Satélite' : 'Distrito Urbano';
    }
    if (biome === 'highway') return 'Rodovia Perimetral';
    return 'Floresta de Secoias';
  }

  private emitHud(): void {
    const distToBench = Math.hypot(this.player.pos.x - this.workbenchPos.x, this.player.pos.z - this.workbenchPos.z);
    const interactTarget = this.getNearestInteractTarget();
    let nearestThreat: string | null = null;
    let minDist = 14;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (!z.dead) {
        const d = z.pos.distanceTo(this.player.pos);
        if (d < minDist) {
          minDist = d;
          nearestThreat = `${z.name} (${Math.ceil(d)}m)`;
        }
      }
    }

    this.callbacks.onHudUpdate({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      stamina: this.player.stamina,
      hunger: this.player.hunger,
      thirst: this.player.thirst,
      bleeding: this.player.bleeding,
      scrap: this.player.backpack.scrap,
      kills: this.player.kills,
      grenades: this.player.backpack.grenade,
      weaponLevel: this.player.weaponLevel,
      activeWeapon: this.player.activeWeapon,
      unlockedWeapons: [...this.player.unlockedWeapons],
      keys: [...this.player.keys],
      ammoClip: this.player.ammoClip,
      maxClip: this.player.maxClip,
      ammoReserve: this.player.ammoReserve,
      reloading: this.player.reloading,
      sprinting: this.player.sprinting,
      ads: this.player.ads,
      flashlightOn: this.player.flashlightOn,
      flyMode: this.player.flyMode,
      hour: this.timeSystem.hour,
      day: this.timeSystem.day,
      isNight: this.timeSystem.isNight,
      zoneName: this.getCurrentZoneName(this.player.pos.x, this.player.pos.z),
      nearWorkbench: this.activeChunks.has('0,0') && distToBench < 3.5,
      interactPrompt: interactTarget
        ? { kind: interactTarget.kind, label: interactTarget.label, sub: interactTarget.sub }
        : null,
      threatAlert: nearestThreat,
      bashReady: this.player.bashCooldown <= 0,
      backpack: { ...this.player.backpack },
      backpackUsed: this.getBackpackUsed(),
      backpackMax: this.player.backpackMax,
    });
  }

  private showBanner(title: string, sub: string): void {
    this.bannerId++;
    this.callbacks.onBanner({ title, sub, id: this.bannerId });
  }

  private triggerGameOver(reason: string): void {
    this.gameState.gameOver = true;
    this.gameState.running = false;
    this.player.flyMode = false;
    this.clearInputs();
    this.setModalOpen(false);
    if (document.pointerLockElement) document.exitPointerLock();
    this.callbacks.onGameOver(reason, this.timeSystem.day, this.player.kills);
  }

  private updateChunkStreaming(force = false): void {
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const mode = this.player.flyMode ? 'fly' : 'play';
    const wideView = mode !== 'play';
    const radius = wideView ? 3 : 2;
    const camCx = Math.round(camX / CHUNK_SIZE);
    const camCz = Math.round(camZ / CHUNK_SIZE);

    let changed = false;

    // 1. Unload distant chunks past radius + 1
    this.activeChunks.forEach((chunk, key) => {
      if (Math.abs(chunk.cx - camCx) > radius + 1 || Math.abs(chunk.cz - camCz) > radius + 1) {
        this.unloadChunk(key);
        changed = true;
      }
    });

    // 2. Collect missing chunks inside active radius and generate closest first (1/frame max unless forced to prevent frame hitches)
    const missing: Array<{ cx: number; cz: number; d2: number }> = [];
    for (let cx = camCx - radius; cx <= camCx + radius; cx++) {
      for (let cz = camCz - radius; cz <= camCz + radius; cz++) {
        const key = `${cx},${cz}`;
        if (!this.activeChunks.has(key)) {
          missing.push({ cx, cz, d2: (cx - camCx) * (cx - camCx) + (cz - camCz) * (cz - camCz) });
        }
      }
    }

    if (missing.length > 0) {
      missing.sort((a, b) => a.d2 - b.d2);
      const batch = force ? missing.length : 1;
      for (let i = 0; i < batch; i++) {
        this.loadChunk(missing[i].cx, missing[i].cz);
        changed = true;
      }
    }

    if (changed) {
      this.rebuildActiveAggregates();
    }

    if (
      !force &&
      !changed &&
      mode === this.lastStreamMode &&
      Math.hypot(camX - this.lastStreamCamX, camZ - this.lastStreamCamZ) < 6
    ) {
      return;
    }
    this.lastStreamCamX = camX;
    this.lastStreamCamZ = camZ;
    this.lastStreamMode = mode;

    const foliageDistSq = (wideView ? 95 : 44) ** 2;
    const interactDistSq = (wideView ? 180 : 48) ** 2;
    const shadowDistLimitSq = 54 * 54;

    this.activeChunks.forEach((chunk) => {
      const centerX = chunk.cx * CHUNK_SIZE;
      const centerZ = chunk.cz * CHUNK_SIZE;
      const distSq = (centerX - camX) ** 2 + (centerZ - camZ) ** 2;
      const children = chunk.group.children;
      for (let i = 0; i < children.length; i++) {
        const obj = children[i];
        if (obj.userData.isFoliageChunk) {
          obj.visible = distSq <= foliageDistSq;
        }
        if (obj.userData.originallyCastsShadow && !obj.userData.forceHidden) {
          obj.castShadow = !this.isSoftwareGl && !wideView && distSq <= shadowDistLimitSq;
        }
      }
    });

    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      if (!it.pivot || it.isBroken) continue;
      if ((it.kind === 'weapon_pickup' || it.kind === 'key_pickup') && it.looted) {
        it.pivot.visible = false;
        continue;
      }
      const dx = it.x - camX;
      const dz = it.z - camZ;
      it.pivot.visible = dx * dx + dz * dz <= interactDistSq;
    }
  }

  private startLoop(): void {
    const tick = (now?: number) => {
      if (this.destroyed) return;
      const timestamp = typeof now === 'number' ? now : performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTime) / 1000));
      this.lastTime = timestamp;

      this.fpsFrames++;
      const fpsElapsed = timestamp - this.fpsLastSample;
      if (fpsElapsed >= 450) {
        const measuredFps = Math.max(1, Math.round((this.fpsFrames * 1000) / fpsElapsed));
        this.fpsFrames = 0;
        this.fpsLastSample = timestamp;
        this.callbacks.onFpsUpdate?.(measuredFps);
      }

      if (this.gameState.running && !this.gameState.gameOver) {
        this.updateDayNightCycle(dt);
        if (!this.gameState.modalOpen) {
          this.updatePlayer(dt);
          this.updateZombies(dt);
          this.updateAnimals(dt);
          this.updateProjectilesAndLoot(dt);
          this.updateInteractables(dt);
          this.updateSmoke(dt);
        }
        this.hudThrottle += dt;
        if (this.hudThrottle >= 0.14) {
          this.hudThrottle = 0;
          this.emitHud();
          this.drawMinimap();
        }
      } else if (!this.gameState.gameOver) {
        const t = timestamp * 0.00014;
        this.camera.position.set(Math.sin(t) * 38, 12.0, Math.cos(t) * 38);
        this.camera.lookAt(0, 4.5, -24);
        this.updateDayNightCycle(dt * 0.6);
        this.updateAnimals(dt);
        this.updateSmoke(dt);
        const camX = this.camera.position.x;
        const camZ = this.camera.position.z;
        this.clouds.forEach((c) => {
          c.position.x += dt * 1.1;
          if (c.position.x - camX > MAP_HALF_SIZE) c.position.x -= MAP_HALF_SIZE * 2;
        });
      }

      this.updateChunkStreaming(false);

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(() => tick());
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(() => tick());
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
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

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.handleCanvasMouseDown);
    window.removeEventListener('mouseup', this.handleWindowMouseUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearSmokePuffs();
    for (let i = 0; i < this.smokePool.length; i++) {
      this.smokePool[i].mat.dispose();
    }
    this.smokePool.length = 0;
    this.smokeGeo.dispose();
    this.particleGeo.dispose();
    this.particleMats.forEach((m) => m.dispose());
    this.casingGeo.dispose();
    this.casingMat.dispose();
    this.tracerGeo.dispose();
    this.spitGeo.dispose();

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => {
            if (m && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          });
        } else if (mesh.material && !disposedMats.has(mesh.material)) {
          disposedMats.add(mesh.material);
          mesh.material.dispose();
        }
      }
    });
    this.sunCoronaTex?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  public adjustGameplayZoom(deltaFov: number): void {
    if (!this.gameState.running || this.gameState.gameOver) return;
    this.playerZoomOffset = THREE.MathUtils.clamp(this.playerZoomOffset + deltaFov, -34, 16);
  }

  public resetGameplayZoom(): void {
    this.playerZoomOffset = 0;
  }
}
