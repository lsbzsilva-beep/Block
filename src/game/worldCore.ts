import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createCampfireMesh,
  createExplosiveBarrelMesh,
  createKeyMesh,
  createWorldWeaponMesh,
} from './entities';
import {
  CHUNK_SIZE,
  CREEK_WATER_Y,
  getForestBlend,
  getTerrainHeight,
  isNearForestCreek,
  type ChunkBiome,
} from './terrain';
import type { MaterialBank } from './textures';
import type {
  AABB,
  AlarmZone,
  AnimalSpecies,
  BuiltWorldChunk,
  ChunkSavedState,
  ExplosiveBarrel,
  KeyId,
  LightSourceAnchor,
  LootType,
  MinimapBuilding,
  MinimapMarker,
  MinimapRoad,
  UndergroundZone,
  WeaponId,
  WorldInteractable,
} from './types';

export interface LootSpawnPoint {
  id: string;
  x: number;
  y: number;
  z: number;
  type: LootType;
}

export interface SmokeAnchor {
  x: number;
  y: number;
  z: number;
  kind?: 'smoke' | 'mist';
}

export interface RectCutout {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function hashPos(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function applyVertexAO(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  if (!pos) return;
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i);
    const wy = pos.getY(i);
    const wz = pos.getZ(i);
    const nx = norm ? norm.getX(i) : 0;
    const ny = norm ? norm.getY(i) : 1;
    let ao = 1.0;
    if (ny < -0.5) {
      ao = 0.62;
    } else if (Math.abs(ny) < 0.5) {
      ao = Math.abs(nx) > 0.5 ? 0.87 : 0.96;
      if (wy < 0.65 && wy >= -0.1) {
        const t = THREE.MathUtils.clamp(wy / 0.65, 0, 1);
        ao *= 0.7 + t * 0.3;
      }
    } else {
      const hash = Math.sin(wx * 0.41 + wz * 0.57) * 0.5 + 0.5;
      ao = 0.92 + hash * 0.08;
    }
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao;
    colors[i * 3 + 2] = ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export function applyBoxWorldUvs(
  geo: THREE.BoxGeometry,
  w: number,
  h: number,
  d: number,
  tileMeters: number,
  horizontalOnly = false
): void {
  const uv = geo.attributes.uv;
  if (!uv || uv.count !== 24) return;
  const faceDims: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const uScale = Math.max(horizontalOnly ? 1 : 0.25, Math.round((faceDims[f][0] / tileMeters) * 4) / 4);
    const vScale = horizontalOnly ? 1 : Math.max(0.25, faceDims[f][1] / tileMeters);
    const base = f * 4;
    for (let v = 0; v < 4; v++) {
      uv.setXY(base + v, uv.getX(base + v) * uScale, uv.getY(base + v) * vScale);
    }
  }
  uv.needsUpdate = true;
}

export function addRectWithCutouts(
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number,
  holes: RectCutout[],
  emitRect: (rx0: number, rx1: number, rz0: number, rz1: number) => void
): void {
  const overlapping = holes.filter(
    (h) => h.maxX > xMin + 0.05 && h.minX < xMax - 0.05 && h.maxZ > zMin + 0.05 && h.minZ < zMax - 0.05
  );
  if (overlapping.length === 0) {
    emitRect(xMin, xMax, zMin, zMax);
    return;
  }
  const xs = new Set<number>([xMin, xMax]);
  const zs = new Set<number>([zMin, zMax]);
  overlapping.forEach((h) => {
    xs.add(THREE.MathUtils.clamp(h.minX, xMin, xMax));
    xs.add(THREE.MathUtils.clamp(h.maxX, xMin, xMax));
    zs.add(THREE.MathUtils.clamp(h.minZ, zMin, zMax));
    zs.add(THREE.MathUtils.clamp(h.maxZ, zMin, zMax));
  });
  const xArr = Array.from(xs).sort((a, b) => a - b);
  const zArr = Array.from(zs).sort((a, b) => a - b);
  for (let xi = 0; xi < xArr.length - 1; xi++) {
    for (let zi = 0; zi < zArr.length - 1; zi++) {
      const rx0 = xArr[xi];
      const rx1 = xArr[xi + 1];
      const rz0 = zArr[zi];
      const rz1 = zArr[zi + 1];
      if (rx1 - rx0 < 0.04 || rz1 - rz0 < 0.04) continue;
      const mcx = (rx0 + rx1) * 0.5;
      const mcz = (rz0 + rz1) * 0.5;
      const insideHole = overlapping.some((h) => mcx > h.minX && mcx < h.maxX && mcz > h.minZ && mcz < h.maxZ);
      if (!insideHole) {
        emitRect(rx0, rx1, rz0, rz1);
      }
    }
  }
}

export function createChunkBuildContext(
  cx: number,
  cz: number,
  Materials: MaterialBank,
  isSoftwareGl: boolean,
  savedState?: ChunkSavedState,
  metroCutouts: RectCutout[] = []
) {
  const chunkKey = `${cx},${cz}`;
  const chunkGroup = new THREE.Group();
  chunkGroup.name = `chunk_${chunkKey}`;

  const colliders: AABB[] = [];
  const interactables: WorldInteractable[] = [];
  const explosiveBarrels: ExplosiveBarrel[] = [];
  const lightAnchors: LightSourceAnchor[] = [];
  const smokeAnchors: SmokeAnchor[] = [];
  const lootSpawns: LootSpawnPoint[] = [];
  const alarmZones: Array<AlarmZone & { id: string }> = [];
  const undergroundZones: UndergroundZone[] = [];
  const minimapBuildings: MinimapBuilding[] = [];
  const minimapRoads: MinimapRoad[] = [];
  const minimapMarkers: MinimapMarker[] = [];
  const animalSpawns: Array<{ species: AnimalSpecies; x: number; y: number; z: number; angle: number }> = [];

  let beaconLight: THREE.Mesh | null = null;
  let workbenchPos: THREE.Vector3 | null = null;
  let interactSeq = 1;
  let barrelSeq = 1;
  let lootSeq = 1;
  let alarmSeq = 1;
  let currentBuildingIdx: number | undefined = undefined;

  const terrainY = (x: number, z: number): number => getTerrainHeight(x, z);

  const shadowBatches = new Map<number, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const noShadowBatches = new Map<number, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const waterGeos: THREE.BufferGeometry[] = [];
  const localMaterials = new Set<THREE.Material>();

  const tileScaleMap = new Map<THREE.Material, number>([
    [Materials.asphalt, 2.4],
    [Materials.sidewalk, 2.0],
    [Materials.nycSidewalk, 2.0],
    [Materials.plazaMarble, 2.2],
    [Materials.curb, 1.2],
    [Materials.cobble, 2.0],
    [Materials.mossyStoneBrick, 2.0],
    [Materials.stone, 2.5],
    [Materials.brick, 1.6],
    [Materials.darkBrick, 1.6],
    [Materials.terracottaBrick, 1.6],
    [Materials.brickCream, 1.6],
    [Materials.brownstoneBrick, 1.6],
    [Materials.limestoneBlock, 2.0],
    [Materials.stuccoBeige, 2.2],
    [Materials.stuccoSage, 2.2],
    [Materials.stuccoBlue, 2.2],
    [Materials.woodSiding, 1.6],
    [Materials.blueWall, 2.2],
    [Materials.officePanel, 2.0],
    [Materials.corrugatedMetal, 1.4],
    [Materials.ruin, 2.0],
    [Materials.boardedWood, 1.4],
    [Materials.rust, 2.2],
    [Materials.schoolBusRust, 2.2],
    [Materials.rustedRedCar, 2.2],
    [Materials.silverCar, 2.2],
    [Materials.parquetFloor, 1.5],
    [Materials.kitchenTile, 1.6],
    [Materials.tileFloor, 2.0],
    [Materials.wood, 1.6],
    [Materials.darkWood, 1.6],
    [Materials.log, 1.8],
    [Materials.sequoiaBark, 2.2],
    [Materials.whiteConcrete, 2.5],
    [Materials.beigeConcrete, 2.5],
    [Materials.grimeConcrete, 2.5],
    [Materials.moss, 2.0],
    [Materials.riverBed, 2.2],
    [Materials.forestDirt, 2.4],
    [Materials.meadowGrass, 2.8],
    [Materials.alpineRockGround, 2.8],
    [Materials.autumnForestGround, 2.8],
    [Materials.ashForestGround, 2.8],
    [Materials.flowerGrass, 1.6],
    [Materials.roof, 1.6],
    [Materials.slateRoof, 1.8],
    [Materials.dirt, 2.0],
    [Materials.leaves, 2.0],
    [Materials.pineLeaves, 2.0],
    [Materials.sequoiaLeaves, 2.4],
    [Materials.oliveCanvas, 1.8],
    [Materials.quarantineFabric, 1.8],
    [Materials.steelSafe, 1.0],
  ]);

  const horizontalTileMap = new Map<THREE.Material, number>([
    [Materials.window, 1.6],
    [Materials.brokenWindow, 1.6],
    [Materials.modernGlass, 1.5],
    [Materials.nycGlassFacade, 1.8],
    [Materials.groceryShelf, 1.6],
    [Materials.bookshelf, 1.6],
    [Materials.awningRed, 1.4],
    [Materials.policeCar, 2.2],
    [Materials.whiteVan, 2.2],
  ]);

  function pushGeo(geo: THREE.BufferGeometry, material: THREE.Material, castShadow: boolean): void {
    applyVertexAO(geo);
    const map = castShadow ? shadowBatches : noShadowBatches;
    let entry = map.get(material.id);
    if (!entry) {
      entry = { mat: material, geos: [] };
      map.set(material.id, entry);
    }
    entry.geos.push(geo);
  }

  function pushWaterGeo(geo: THREE.BufferGeometry): void {
    const pos = geo.attributes.position;
    if (pos && !geo.attributes.color) {
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        cols[i * 3] = 0.72;
        cols[i * 3 + 1] = 0.9;
        cols[i * 3 + 2] = 0.98;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }
    waterGeos.push(geo);
  }

  function prepareStandaloneBoxGeo(w: number, h: number, d: number, material: THREE.Material): THREE.BoxGeometry {
    const geo = new THREE.BoxGeometry(w, h, d);
    const tileMeters = tileScaleMap.get(material);
    const horizMeters = horizontalTileMap.get(material);
    if (tileMeters) {
      applyBoxWorldUvs(geo, w, h, d, tileMeters, false);
    } else if (horizMeters) {
      applyBoxWorldUvs(geo, w, h, d, horizMeters, true);
    }
    const pos = geo.attributes.position;
    if (pos) {
      const colors = new Float32Array(pos.count * 3);
      colors.fill(0.96);
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    return geo;
  }

  function addWorldAlignedRoad(x: number, z: number, w: number, d: number, rotY = 0, yCenter = 0.02, h = 0.04): void {
    if (w <= 0.01 || d <= 0.01) return;
    const geo = new THREE.BoxGeometry(w, h, d);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x, yCenter, z);
    const uv = geo.attributes.uv;
    const pos = geo.attributes.position;
    const tileMeters = 2.4;
    if (uv && pos) {
      for (let i = 0; i < pos.count; i++) {
        if (i >= 8 && i < 16) {
          uv.setXY(i, pos.getX(i) / tileMeters, pos.getZ(i) / tileMeters);
        } else {
          uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.2);
        }
      }
      uv.needsUpdate = true;
    }
    pushGeo(geo, Materials.asphalt, false);
  }

  function addSlopedRoadGrid(
    rx0: number,
    rx1: number,
    rz0: number,
    rz1: number,
    segX: number,
    segZ: number,
    getLocalY: (wx: number, wz: number) => number
  ): void {
    const vCols = segX + 1;
    const vRows = segZ + 1;
    const vCount = vCols * vRows;
    const positions = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const colors = new Float32Array(vCount * 3);
    const indices: number[] = [];

    let p = 0;
    let u = 0;
    for (let iz = 0; iz <= segZ; iz++) {
      const wz = rz0 + ((rz1 - rz0) * iz) / segZ;
      for (let ix = 0; ix <= segX; ix++) {
        const wx = rx0 + ((rx1 - rx0) * ix) / segX;
        const wy = getLocalY(wx, wz) + 0.035;
        positions[p] = wx;
        positions[p + 1] = wy;
        positions[p + 2] = wz;
        colors[p] = 0.94;
        colors[p + 1] = 0.94;
        colors[p + 2] = 0.94;
        uvs[u] = wx / 2.4;
        uvs[u + 1] = wz / 2.4;
        p += 3;
        u += 2;
      }
    }
    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = iz * vCols + ix;
        const b = a + 1;
        const c = a + vCols;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    let entry = noShadowBatches.get(Materials.asphalt.id);
    if (!entry) {
      entry = { mat: Materials.asphalt, geos: [] };
      noShadowBatches.set(Materials.asphalt.id, entry);
    }
    entry.geos.push(geo);
  }

  type InstanceList = { matrices: THREE.Matrix4[]; colors: THREE.Color[] };
  const weedBucket: InstanceList = { matrices: [], colors: [] };
  const tallGrassBucket: InstanceList = { matrices: [], colors: [] };
  const fernBucket: InstanceList = { matrices: [], colors: [] };
  const mushroomBucket: InstanceList = { matrices: [], colors: [] };
  const cattailBucket: InstanceList = { matrices: [], colors: [] };
  const rubbleBucket: InstanceList = { matrices: [], colors: [] };
  const dummy = new THREE.Object3D();

  function addBlock(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: THREE.Material | THREE.Material[],
    solid = true,
    castShadow = true,
    _receiveShadow = true,
    rotX = 0,
    rotY = 0,
    rotZ = 0
  ): void {
    if (solid) {
      const c = Math.abs(Math.cos(rotY));
      const s = Math.abs(Math.sin(rotY));
      const bw = rotY !== 0 ? w * c + d * s : w;
      const bd = rotY !== 0 ? w * s + d * c : d;
      colliders.push({
        minX: x - bw / 2,
        maxX: x + bw / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - bd / 2,
        maxZ: z + bd / 2,
      });
    }

    if (Array.isArray(material)) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rotX, rotY, rotZ);
      mesh.castShadow = castShadow && !isSoftwareGl;
      mesh.receiveShadow = true;
      mesh.userData.originallyCastsShadow = castShadow;
      chunkGroup.add(mesh);
      return;
    }

    const geo = new THREE.BoxGeometry(w, h, d);
    const tileMeters = tileScaleMap.get(material);
    const horizMeters = horizontalTileMap.get(material);
    if (tileMeters) {
      applyBoxWorldUvs(geo, w, h, d, tileMeters, false);
    } else if (horizMeters) {
      applyBoxWorldUvs(geo, w, h, d, horizMeters, true);
    }
    if (rotX !== 0) geo.rotateX(rotX);
    if (rotY !== 0) geo.rotateY(rotY);
    if (rotZ !== 0) geo.rotateZ(rotZ);
    geo.translate(x, y, z);
    pushGeo(geo, material, castShadow);
  }

  function addDecalPlane(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    material: THREE.Material,
    rotY = 0
  ): void {
    const geo = new THREE.PlaneGeometry(w, h);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(x, y, z);
    pushGeo(geo, material, false);
  }

  function createLocal(bx: number, bz: number, rotY: number, yBase = 0) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const toWorld = (lx: number, lz: number): [number, number] => [
      bx + lx * cos + lz * sin,
      bz - lx * sin + lz * cos,
    ];
    const p = (
      lx: number,
      ly: number,
      lz: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material | THREE.Material[],
      solid = true,
      castShadow = true,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const [wx, wz] = toWorld(lx, lz);
      addBlock(wx, yBase + ly, wz, w, h, d, mat, solid, castShadow, true, rx, rotY + ry, rz);
    };
    const decal = (lx: number, ly: number, lz: number, w: number, h: number, mat: THREE.Material, localRotY = 0) => {
      const [wx, wz] = toWorld(lx, lz);
      addDecalPlane(wx, yBase + ly, wz, w, h, mat, rotY + localRotY);
    };
    const pushMinimap = (w: number, d: number, kind: MinimapBuilding['kind'], label?: string) => {
      const ac = Math.abs(cos);
      const as = Math.abs(sin);
      const mw = w * ac + d * as;
      const md = w * as + d * ac;
      const idx = minimapBuildings.length;
      minimapBuildings.push({
        x: bx - mw / 2,
        z: bz - md / 2,
        w: mw,
        d: md,
        kind,
        label,
        containerTotal: 0,
        containerLooted: 0,
        looted: false,
      });
      currentBuildingIdx = idx;
      return idx;
    };
    return { toWorld, p, decal, pushMinimap };
  }

  function pushLootSpawn(x: number, y: number, z: number, type: LootType): void {
    const id = `${chunkKey}_loot_${lootSeq++}`;
    if (savedState?.collectedLootIds.has(id)) return;
    lootSpawns.push({ id, x, y, z, type });
  }

  function pushAlarmZone(x: number, y: number, z: number, radius: number, label: string): void {
    const id = `${chunkKey}_alarm_${alarmSeq++}`;
    alarmZones.push({
      id,
      x,
      y,
      z,
      radius,
      label,
      triggered: Boolean(savedState?.triggeredAlarmIds.has(id)),
    });
  }

  function registerBuildingContainer(wasLooted = false): number | undefined {
    if (currentBuildingIdx !== undefined && minimapBuildings[currentBuildingIdx]) {
      const b = minimapBuildings[currentBuildingIdx];
      b.containerTotal = (b.containerTotal ?? 0) + 1;
      if (wasLooted) {
        b.containerLooted = (b.containerLooted ?? 0) + 1;
        if (b.containerLooted >= b.containerTotal) b.looted = true;
      }
    }
    return currentBuildingIdx;
  }

  function addInteractiveDoor(
    bx: number,
    bz: number,
    rotY: number,
    lx: number,
    yBase: number,
    lz: number,
    width: number,
    height: number,
    thickness: number,
    mat: THREE.Material,
    label = 'Porta',
    requiredKey?: KeyId
  ): void {
    const loc = createLocal(bx, bz, rotY);
    const [wx, wz] = loc.toWorld(lx, lz);
    const seed = hashPos(wx + lx * 0.3, wz + lz * 0.7);
    const isBroken = !requiredKey && seed < 0.35;

    const hingeLoc = loc.toWorld(lx - width / 2, lz);
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    pivot.position.set(hingeLoc[0], yBase, hingeLoc[1]);

    const leafGeo = prepareStandaloneBoxGeo(width, height, thickness, mat);
    const leafMesh = new THREE.Mesh(leafGeo, mat);
    leafMesh.position.set(width / 2, height / 2, 0);
    leafMesh.castShadow = !isSoftwareGl;
    leafMesh.receiveShadow = true;
    pivot.add(leafMesh);

    const knobGeo = prepareStandaloneBoxGeo(0.14, 0.14, thickness + 0.08, requiredKey ? Materials.redMetal : Materials.silverCar);
    const knobMesh = new THREE.Mesh(knobGeo, requiredKey ? Materials.redMetal : Materials.silverCar);
    knobMesh.position.set(width - 0.24, height * 0.45, 0);
    pivot.add(knobMesh);

    if (isBroken) {
      const brokenAngle = rotY + (seed < 0.18 ? 0.92 : -0.82);
      pivot.rotation.y = brokenAngle;
      pivot.rotation.z = 0.14;
      pivot.updateMatrix();
      leafGeo.translate(width / 2, height / 2, 0);
      leafGeo.applyMatrix4(pivot.matrix);
      pushGeo(leafGeo, mat, true);
      knobGeo.translate(width - 0.24, height * 0.45, 0);
      knobGeo.applyMatrix4(pivot.matrix);
      pushGeo(knobGeo, requiredKey ? Materials.redMetal : Materials.silverCar, false);
      return;
    }

    const id = `${chunkKey}_int_${interactSeq++}`;
    const wasUnlocked = Boolean(savedState?.unlockedDoorIds.has(id));
    const isOpen = Boolean(savedState?.openedDoorIds.has(id));
    const openAngle = rotY + Math.PI * 0.48;
    pivot.rotation.y = isOpen ? openAngle : rotY;
    chunkGroup.add(pivot);

    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    const bw = width * cos + thickness * sin;
    const bd = width * sin + thickness * cos;
    const doorCollider: AABB = {
      minX: wx - bw / 2,
      maxX: wx + bw / 2,
      minY: yBase,
      maxY: yBase + height,
      minZ: wz - bd / 2,
      maxZ: wz + bd / 2,
      disabled: isOpen,
    };
    colliders.push(doorCollider);

    interactables.push({
      id,
      kind: 'door',
      x: wx,
      y: yBase + height * 0.5,
      z: wz,
      pivot,
      isOpen,
      isBroken: false,
      looted: true,
      animProgress: isOpen ? 1 : 0,
      openDir: { x: Math.sin(rotY), z: Math.cos(rotY) },
      openAngle,
      closedAngle: rotY,
      spawnOffsetY: 0.4,
      lootPool: [],
      lootChance: 0,
      doorCollider,
      label,
      locked: Boolean(requiredKey) && !wasUnlocked,
      requiredKey,
    });
  }

  function addInteractiveDrawer(
    bx: number,
    bz: number,
    rotY: number,
    lx: number,
    yPos: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    handleMat: THREE.Material,
    lootPool: LootType[],
    label = 'Gaveta',
    lootChance = 0.62
  ): void {
    const id = `${chunkKey}_int_${interactSeq++}`;
    const wasLooted = Boolean(savedState?.lootedIds.has(id));
    const isOpen = wasLooted || Boolean(savedState?.openedDoorIds.has(id));
    const openDirX = Math.sin(rotY);
    const openDirZ = Math.cos(rotY);

    const loc = createLocal(bx, bz, rotY);
    const [wx, wz] = loc.toWorld(lx, lz);
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    const prog = isOpen ? 1 : 0;
    pivot.position.set(wx + openDirX * 0.48 * prog, yPos, wz + openDirZ * 0.48 * prog);
    pivot.rotation.y = rotY;

    const drawerGeo = prepareStandaloneBoxGeo(w, h, d, mat);
    const drawerMesh = new THREE.Mesh(drawerGeo, mat);
    drawerMesh.castShadow = !isSoftwareGl;
    drawerMesh.receiveShadow = true;
    pivot.add(drawerMesh);

    const handleGeo = prepareStandaloneBoxGeo(Math.min(0.28, w * 0.35), 0.06, 0.06, handleMat);
    const handleMesh = new THREE.Mesh(handleGeo, handleMat);
    handleMesh.position.set(0, 0, d / 2 + 0.03);
    pivot.add(handleMesh);

    chunkGroup.add(pivot);
    const buildingIdx = registerBuildingContainer(wasLooted);

    interactables.push({
      id,
      kind: 'drawer',
      x: wx,
      y: yPos,
      z: wz,
      pivot,
      isOpen,
      isBroken: false,
      looted: wasLooted,
      animProgress: prog,
      openDir: { x: openDirX, z: openDirZ },
      openAngle: 0,
      closedAngle: 0,
      spawnOffsetY: 0.25,
      lootPool,
      lootChance,
      buildingIdx,
      label,
    });
  }

  function addInteractiveFridge(bx: number, bz: number, rotY: number, lx: number, yBase: number, lz: number): void {
    const id = `${chunkKey}_int_${interactSeq++}`;
    const wasLooted = Boolean(savedState?.lootedIds.has(id));
    const isOpen = wasLooted || Boolean(savedState?.openedDoorIds.has(id));
    const openAngle = rotY - Math.PI * 0.58;

    const loc = createLocal(bx, bz, rotY);
    loc.p(lx, yBase + 0.95, lz - 0.14, 0.82, 1.9, 0.54, Materials.whiteConcrete, true, true);
    loc.p(lx, yBase + 0.1, lz + 0.12, 0.82, 0.2, 0.42, Materials.whiteConcrete, false, false);
    loc.p(lx, yBase + 1.82, lz + 0.12, 0.82, 0.16, 0.42, Materials.whiteConcrete, false, false);

    const hingePos = loc.toWorld(lx - 0.39, lz + 0.36);
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    pivot.position.set(hingePos[0], yBase + 0.95, hingePos[1]);
    pivot.rotation.y = isOpen ? openAngle : rotY;
    const doorGeo = prepareStandaloneBoxGeo(0.78, 1.82, 0.1, Materials.whiteConcrete);
    const doorMesh = new THREE.Mesh(doorGeo, Materials.whiteConcrete);
    doorMesh.position.set(0.39, 0, 0);
    doorMesh.castShadow = !isSoftwareGl;
    doorMesh.receiveShadow = true;
    const handleGeo = prepareStandaloneBoxGeo(0.06, 0.48, 0.06, Materials.silverCar);
    const handleMesh = new THREE.Mesh(handleGeo, Materials.silverCar);
    handleMesh.position.set(0.7, 0.15, 0.07);
    pivot.add(doorMesh, handleMesh);
    chunkGroup.add(pivot);

    const [wx, wz] = loc.toWorld(lx, lz + 0.38);
    const buildingIdx = registerBuildingContainer(wasLooted);
    interactables.push({
      id,
      kind: 'fridge',
      x: wx,
      y: yBase + 1.0,
      z: wz,
      pivot,
      isOpen,
      isBroken: false,
      looted: wasLooted,
      animProgress: isOpen ? 1 : 0,
      openDir: { x: Math.sin(rotY), z: Math.cos(rotY) },
      openAngle,
      closedAngle: rotY,
      spawnOffsetY: 0.15,
      lootPool: ['food', 'water', 'food'],
      lootChance: 0.82,
      buildingIdx,
      label: 'Geladeira',
    });
  }

  function addInteractiveSafe(
    bx: number,
    bz: number,
    rotY: number,
    lx: number,
    yBase: number,
    lz: number,
    lootPool: LootType[] = ['ammo', 'grenade', 'medkit', 'scrap']
  ): void {
    const id = `${chunkKey}_int_${interactSeq++}`;
    const wasLooted = Boolean(savedState?.lootedIds.has(id));
    const isOpen = wasLooted || Boolean(savedState?.openedDoorIds.has(id));
    const openAngle = rotY - Math.PI * 0.62;

    const loc = createLocal(bx, bz, rotY);
    loc.p(lx, yBase + 0.55, lz - 0.06, 0.96, 1.1, 0.66, Materials.metal, true, true);

    const hingePos = loc.toWorld(lx - 0.45, lz + 0.3);
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    pivot.position.set(hingePos[0], yBase + 0.55, hingePos[1]);
    pivot.rotation.y = isOpen ? openAngle : rotY;
    const doorGeo = prepareStandaloneBoxGeo(0.9, 0.98, 0.1, Materials.steelSafe);
    const doorMesh = new THREE.Mesh(doorGeo, Materials.steelSafe);
    doorMesh.position.set(0.45, 0, 0);
    doorMesh.castShadow = !isSoftwareGl;
    doorMesh.receiveShadow = true;
    pivot.add(doorMesh);
    chunkGroup.add(pivot);

    const [wx, wz] = loc.toWorld(lx, lz + 0.35);
    const buildingIdx = registerBuildingContainer(wasLooted);
    minimapMarkers.push({ x: wx, z: wz, kind: 'vault', label: 'Cofre' });
    interactables.push({
      id,
      kind: 'safe',
      x: wx,
      y: yBase + 0.65,
      z: wz,
      pivot,
      isOpen,
      isBroken: false,
      looted: wasLooted,
      animProgress: isOpen ? 1 : 0,
      openDir: { x: Math.sin(rotY), z: Math.cos(rotY) },
      openAngle,
      closedAngle: rotY,
      spawnOffsetY: 0.35,
      lootPool,
      lootChance: 0.94,
      buildingIdx,
      label: 'Cofre Blindado',
    });
  }

  function addExplosiveBarrel(x: number, z: number, yBase = 0): void {
    const id = `${chunkKey}_barrel_${barrelSeq++}`;
    const wasExploded = Boolean(savedState?.explodedBarrelIds.has(id));
    const mesh = createExplosiveBarrelMesh(Materials.explosiveBarrel);
    mesh.position.set(x, yBase, z);
    mesh.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = !isSoftwareGl;
        o.receiveShadow = true;
      }
    });
    mesh.userData.originallyCastsShadow = true;
    if (wasExploded) {
      mesh.userData.forceHidden = true;
      mesh.visible = false;
    }
    chunkGroup.add(mesh);
    const collider: AABB = {
      minX: x - 0.48,
      maxX: x + 0.48,
      minY: yBase,
      maxY: yBase + 1.25,
      minZ: z - 0.48,
      maxZ: z + 0.48,
      disabled: wasExploded,
    };
    colliders.push(collider);
    explosiveBarrels.push({
      id,
      x,
      y: yBase,
      z,
      hp: wasExploded ? 0 : 50,
      exploded: wasExploded,
      mesh,
      collider,
    });
    minimapMarkers.push({ x, z, kind: 'barrel' });
  }

  function addCampfire(x: number, z: number, yBase = 0): void {
    const id = `${chunkKey}_int_${interactSeq++}`;
    const { group, flameMesh } = createCampfireMesh(Materials);
    group.position.set(x, yBase, z);
    chunkGroup.add(group);
    lightAnchors.push({
      pos: new THREE.Vector3(x, yBase + 0.95, z),
      color: 0xff8a30,
      baseIntensity: 3.6,
      phase: Math.abs(x + z) * 0.4,
      flicker: true,
      nightOnly: false,
      flameMesh,
    });
    minimapMarkers.push({ x, z, kind: 'campfire', label: 'Fogueira' });
    interactables.push({
      id,
      kind: 'campfire',
      x,
      y: yBase + 0.5,
      z,
      pivot: group,
      isOpen: false,
      isBroken: false,
      looted: false,
      animProgress: 0,
      openDir: { x: 0, z: 1 },
      openAngle: 0,
      closedAngle: 0,
      spawnOffsetY: 0,
      lootPool: [],
      lootChance: 0,
      label: 'Fogueira de Abrigo',
    });
  }

  function addWeaponPickup(x: number, y: number, z: number, weaponId: WeaponId, label: string): void {
    const id = `${chunkKey}_int_${interactSeq++}`;
    const wasLooted = Boolean(savedState?.lootedIds.has(id));
    const pivot = createWorldWeaponMesh(weaponId);
    pivot.position.set(x, y + 0.25, z);
    pivot.rotation.y = (x + z) * 0.3;
    pivot.visible = !wasLooted;
    chunkGroup.add(pivot);
    minimapMarkers.push({ x, z, kind: 'weapon', label });
    interactables.push({
      id,
      kind: 'weapon_pickup',
      x,
      y: y + 0.25,
      z,
      pivot,
      isOpen: false,
      isBroken: false,
      looted: wasLooted,
      animProgress: 0,
      openDir: { x: 0, z: 1 },
      openAngle: 0,
      closedAngle: 0,
      spawnOffsetY: 0,
      lootPool: [],
      lootChance: 0,
      weaponId,
      label,
    });
  }

  function addKeyPickup(x: number, y: number, z: number, keyId: KeyId, label: string): void {
    const id = `${chunkKey}_int_${interactSeq++}`;
    const wasLooted = Boolean(savedState?.lootedIds.has(id));
    const pivot = createKeyMesh(keyId);
    pivot.position.set(x, y + 0.28, z);
    pivot.visible = !wasLooted;
    chunkGroup.add(pivot);
    interactables.push({
      id,
      kind: 'key_pickup',
      x,
      y: y + 0.28,
      z,
      pivot,
      isOpen: false,
      isBroken: false,
      looted: wasLooted,
      animProgress: 0,
      openDir: { x: 0, z: 1 },
      openAngle: 0,
      closedAngle: 0,
      spawnOffsetY: 0,
      lootPool: [],
      lootChance: 0,
      keyId,
      label,
    });
  }

  function pushInstance(bucket: InstanceList, mat: THREE.Matrix4, col: THREE.Color): void {
    bucket.matrices.push(mat);
    bucket.colors.push(col);
  }

  function addWeedCluster(x: number, z: number, count = 6, radius = 2.0, baseY?: number): void {
    const palette = [0x86ad4c, 0x739c3d, 0x99bd57, 0x8ea644, 0xa8c456];
    for (let i = 0; i < count; i++) {
      const ang = (i * 1.9 + x * 0.3 + z * 0.17) % (Math.PI * 2);
      const dist = ((i * 0.37) % 1) * radius;
      const px = x + Math.cos(ang) * dist;
      const pz = z + Math.sin(ang) * dist;
      const gy = baseY !== undefined ? baseY : terrainY(px, pz);
      if (gy < CREEK_WATER_Y + 0.05 && getForestBlend(px, pz) > 0.05) continue;
      const scaleY = 0.72 + ((i * 0.29) % 0.65);
      const scaleXZ = 0.8 + ((i * 0.23) % 0.5);
      dummy.position.set(px, gy + (0.76 * scaleY) / 2 - 0.04, pz);
      dummy.rotation.set(0.05 * Math.sin(i), i * 0.85, 0.05 * Math.cos(i));
      dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      dummy.updateMatrix();
      pushInstance(weedBucket, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]));
    }
  }

  function addRubblePatch(x: number, z: number, count = 6, scale = 1, baseY = 0): void {
    const palette = [0x827d74, 0x6b675f, 0x948d83, 0x786c61];
    for (let i = 0; i < count; i++) {
      const ang = i * 2.4;
      const dist = (0.35 + ((i * 0.41) % 1.2)) * scale;
      const sx = (0.3 + ((i * 0.17) % 0.35)) * scale;
      const sy = (0.14 + ((i * 0.11) % 0.24)) * scale;
      const sz = (0.3 + ((i * 0.23) % 0.35)) * scale;
      const px = x + Math.cos(ang) * dist;
      const pz = z + Math.sin(ang) * dist;
      dummy.position.set(px, baseY + sy / 2, pz);
      dummy.rotation.set(0.1 * Math.sin(i), i * 1.1, 0.1 * Math.cos(i));
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      pushInstance(rubbleBucket, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]));
    }
  }

  function addTallGrassPatch(x: number, z: number, count = 11, radius = 3.6, baseY?: number): void {
    const palette = [0x6e9c38, 0x56822b, 0x7ba842, 0x4c7524, 0x8db34b];
    for (let i = 0; i < count; i++) {
      const h = hashPos(x * 0.7 + i * 3.1, z * 0.9 - i * 2.3);
      const h2 = hashPos(z * 1.1 + i * 5.7, x * 0.5 + i);
      const ang = h * Math.PI * 2;
      const dist = Math.sqrt(h2) * radius;
      const px = x + Math.cos(ang) * dist;
      const pz = z + Math.sin(ang) * dist;
      const gy = baseY !== undefined ? baseY : terrainY(px, pz);
      if (gy < CREEK_WATER_Y + 0.08 && getForestBlend(px, pz) > 0.05) continue;
      const scaleY = 0.86 + h * 0.55;
      const scaleXZ = 0.95 + h2 * 0.45;
      dummy.position.set(px, gy + (1.35 * scaleY) / 2 - 0.05, pz);
      dummy.rotation.set(0.04 * Math.sin(i), h * Math.PI, 0.04 * Math.cos(i));
      dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      dummy.updateMatrix();
      pushInstance(tallGrassBucket, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]));
    }
  }

  function addForestFernCluster(x: number, z: number, count = 5, radius = 3.2, baseY?: number): void {
    const palette = [0x3d7a2b, 0x2f6823, 0x4b8f34, 0x356e28];
    for (let i = 0; i < count; i++) {
      const h = hashPos(x * 0.83 + i * 4.1, z * 0.77 - i * 3.7);
      const h2 = hashPos(z * 1.13 + i * 2.9, x * 0.61 + i * 1.7);
      const ang = h * Math.PI * 2;
      const dist = Math.sqrt(h2) * radius;
      const px = x + Math.cos(ang) * dist;
      const pz = z + Math.sin(ang) * dist;
      const gy = baseY !== undefined ? baseY : terrainY(px, pz);
      if (gy < CREEK_WATER_Y + 0.08 && getForestBlend(px, pz) > 0.05) continue;
      const sXZ = 0.8 + h * 0.6;
      const sY = 0.65 + h2 * 0.55;
      dummy.position.set(px, gy + 0.34 * sY, pz);
      dummy.rotation.set(0.24 * Math.sin(i * 1.3), h * Math.PI * 2, 0.24 * Math.cos(i * 1.3));
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();
      pushInstance(fernBucket, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]));
    }
  }

  function addMushroomCluster(x: number, z: number, count = 4, radius = 1.6): void {
    const palette = [0xdc4a38, 0xe89c46, 0xf3d8a0, 0xc95f3c];
    for (let i = 0; i < count; i++) {
      const h = hashPos(x + i * 7.3, z - i * 4.9);
      const ang = h * Math.PI * 2;
      const dist = 0.3 + hashPos(z + i, x) * radius;
      const px = x + Math.cos(ang) * dist;
      const pz = z + Math.sin(ang) * dist;
      const gy = terrainY(px, pz);
      if (gy < CREEK_WATER_Y + 0.1) continue;
      const sc = 0.75 + h * 0.65;
      dummy.position.set(px, gy + 0.11 * sc, pz);
      dummy.rotation.set(0, h * Math.PI, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      pushInstance(mushroomBucket, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]));
    }
  }

  function addCattailCluster(x: number, z: number, count = 5, radius = 1.4): void {
    const palette = [0x4c7c2c, 0x5c8c34, 0x3f6b24];
    for (let i = 0; i < count; i++) {
      const h = hashPos(x * 1.1 + i * 2.7, z * 0.9 + i * 5.3);
      const ang = h * Math.PI * 2;
      const dist = hashPos(z + i * 1.9, x) * radius;
      const px = x + Math.cos(ang) * dist;
      const pz = z + Math.sin(ang) * dist;
      const gy = terrainY(px, pz);
      if (gy < CREEK_WATER_Y - 0.5 || gy > CREEK_WATER_Y + 0.65) continue;
      const sy = 0.85 + h * 0.55;
      dummy.position.set(px, Math.max(gy, CREEK_WATER_Y - 0.25) + 0.82 * sy, pz);
      dummy.rotation.set(0.05 * Math.sin(i), h * Math.PI, 0.05 * Math.cos(i));
      dummy.scale.set(0.9 + h * 0.35, sy, 0.9 + h * 0.35);
      dummy.updateMatrix();
      pushInstance(cattailBucket, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]));
    }
  }

  function addOvergrowth(x: number, z: number, scale = 1, baseY = 0.04): void {
    addBlock(x, baseY + 0.04, z, 2.8 * scale, 0.08, 2.8 * scale, Materials.moss, false, false);
    addWeedCluster(x, z, Math.round(9 * scale), 1.7 * scale, baseY + 0.08);
  }

  function addBush(x: number, z: number, flowering = false, baseY?: number): void {
    const gy = baseY !== undefined ? baseY : getForestBlend(x, z) > 0.05 ? terrainY(x, z) - 0.1 : 0.06;
    const mat = flowering ? Materials.flowerGrass : Materials.leaves;
    addBlock(x, gy + 0.55, z, 1.35, 1.1, 1.35, mat, false, true);
    addBlock(x + 0.35, gy + 0.9, z - 0.2, 0.75, 0.55, 0.75, mat, false, true);
  }

  function addPlanterBox(x: number, z: number, flowering = true): void {
    addBlock(x, 0.26, z, 1.8, 0.44, 1.8, Materials.mossyStoneBrick, true, true);
    addBlock(x, 0.76, z, 1.35, 0.75, 1.35, flowering ? Materials.flowerGrass : Materials.leaves, false, true);
  }

  function addTrashBin(x: number, z: number, baseY = 0.04): void {
    addBlock(x, baseY + 0.48, z, 0.68, 0.96, 0.68, Materials.trashBin, true, true);
    addBlock(x, baseY + 1.0, z, 0.74, 0.12, 0.74, Materials.metal, false, true);
  }

  function addDumpster(x: number, z: number, rotY = 0, baseY = 0.04): void {
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const w = 2.6 * c + 1.6 * s;
    const d = 2.6 * s + 1.6 * c;
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: baseY, maxY: baseY + 1.45, minZ: z - d / 2, maxZ: z + d / 2 });
    addBlock(x, baseY + 0.65, z, 2.5, 1.3, 1.5, Materials.dumpsterGreen, false, true, true, 0, rotY, 0);
    addBlock(x, baseY + 1.36, z, 2.6, 0.16, 1.6, Materials.metal, false, true, true, 0, rotY, 0);
  }

  function addHydrant(x: number, z: number, baseY = 0.04): void {
    addBlock(x, baseY + 0.38, z, 0.34, 0.76, 0.34, Materials.redMetal, true, true);
    addBlock(x, baseY + 0.56, z, 0.52, 0.18, 0.22, Materials.redMetal, false, false);
  }

  function addBench(x: number, z: number, rotY = 0, baseY = 0.04): void {
    addBlock(x, baseY + 0.38, z, 2.2, 0.16, 0.65, Materials.wood, true, true, true, 0, rotY, 0);
    const bx = x - Math.sin(rotY) * 0.26;
    const bz = z - Math.cos(rotY) * 0.26;
    addBlock(bx, baseY + 0.18, bz, 1.8, 0.36, 0.16, Materials.metal, false, true, true, 0, rotY, 0);
    addBlock(bx, baseY + 0.72, bz, 2.2, 0.5, 0.14, Materials.wood, false, true, true, 0, rotY, 0);
  }

  function addStreetSign(x: number, z: number, kind: 'stop' | 'warning', rotY = 0, baseY = 0.04): void {
    addBlock(x, baseY + 1.45, z, 0.14, 2.9, 0.14, Materials.metal, true, true);
    const mat = kind === 'stop' ? Materials.stopSign : Materials.warningSign;
    addBlock(x, baseY + 2.6, z, 0.85, 0.85, 0.1, mat, false, true, true, 0, rotY, 0);
  }

  function addTrafficLight(x: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, 2.6, 0, 0.22, 5.2, 0.22, Materials.metal, true, true);
    loc.p(0.85, 4.95, 0, 1.9, 0.2, 0.2, Materials.metal, false, true);
    loc.p(1.45, 4.35, 0, 0.42, 1.15, 0.38, Materials.metal, false, true);
    loc.p(1.45, 4.35, 0.2, 0.34, 1.0, 0.04, Materials.trafficLight, false, false);
    loc.p(1.45, 4.35, -0.2, 0.34, 1.0, 0.04, Materials.trafficLight, false, false);
  }

  function addChainFenceSegment(fx: number, fz: number, len = 6.0, rotY = 0, height = 2.2, yBase = 0): void {
    const loc = createLocal(fx, fz, rotY, yBase);
    loc.decal(0, height / 2 + 0.12, 0, len, height, Materials.chainFence, 0);
    const posts = Math.max(2, Math.round(len / 3));
    for (let i = 0; i <= posts; i++) {
      const lx = -len / 2 + (i / posts) * len;
      loc.p(lx, height / 2 + 0.1, 0, 0.18, height + 0.2, 0.18, Materials.metal, false, true);
    }
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const bw = len * c + 0.36 * s;
    const bd = len * s + 0.36 * c;
    colliders.push({ minX: fx - bw / 2, maxX: fx + bw / 2, minY: yBase, maxY: yBase + height, minZ: fz - bd / 2, maxZ: fz + bd / 2 });
  }

  function addFireBarrel(x: number, z: number, yBase = 0): void {
    addBlock(x, yBase + 0.55, z, 0.75, 1.1, 0.75, Materials.rust, true, true);
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), Materials.emberGlow);
    flame.position.set(x, yBase + 1.28, z);
    chunkGroup.add(flame);
    lightAnchors.push({
      pos: new THREE.Vector3(x, yBase + 1.65, z),
      color: 0xff7b29,
      baseIntensity: 3.4,
      phase: (Math.abs(x) + Math.abs(z)) * 0.3,
      flicker: true,
      nightOnly: false,
      flameMesh: flame,
    });
  }

  function buildStreetLamp(x: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, 0.3, 0, 0.75, 0.6, 0.75, Materials.cobble, true, true);
    loc.p(0, 2.9, 0, 0.28, 5.0, 0.28, Materials.rust, true, true);
    loc.p(0, 5.3, 0.65, 0.3, 0.25, 1.5, Materials.metal, false, true);
    loc.p(0, 5.08, 1.15, 0.56, 0.24, 0.56, Materials.brokenWindow, false, false);
  }

  function addTrafficCone(x: number, z: number, baseY = 0.04): void {
    addBlock(x, baseY + 0.05, z, 0.42, 0.1, 0.42, Materials.metal, false, false);
    addBlock(x, baseY + 0.28, z, 0.26, 0.42, 0.26, Materials.trafficCone, false, false);
  }

  function addSandbagWall(x: number, z: number, rotY = 0, baseY = 0.04): void {
    const loc = createLocal(x, z, rotY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const bw = 3.5 * c + 0.9 * s;
    const bd = 3.5 * s + 0.9 * c;
    colliders.push({ minX: x - bw / 2, maxX: x + bw / 2, minY: baseY, maxY: baseY + 1.05, minZ: z - bd / 2, maxZ: z + bd / 2 });
    [-1.15, 0, 1.15].forEach((bx) => {
      loc.p(bx, baseY + 0.18, -0.14, 1.08, 0.34, 0.52, Materials.sandbag, false, true);
      loc.p(bx, baseY + 0.18, 0.22, 1.08, 0.34, 0.52, Materials.sandbag, false, true);
    });
    [-0.58, 0.58].forEach((bx) => {
      loc.p(bx, baseY + 0.52, 0.04, 1.12, 0.34, 0.56, Materials.sandbag, false, true);
      loc.p(bx * 0.65, baseY + 0.84, 0.04, 1.05, 0.3, 0.48, Materials.sandbag, false, true);
    });
  }

  function addBusStop(x: number, z: number, rotY = 0, baseY = 0.12): void {
    const loc = createLocal(x, z, rotY);
    loc.p(-1.5, baseY + 1.25, -0.65, 0.18, 2.5, 0.18, Materials.metal, true, true);
    loc.p(1.5, baseY + 1.25, -0.65, 0.18, 2.5, 0.18, Materials.metal, true, true);
    loc.p(0, baseY + 1.25, -0.68, 2.9, 1.9, 0.08, Materials.modernGlass, true, false);
    loc.p(0, baseY + 2.58, -0.1, 3.8, 0.18, 1.5, Materials.blueMetal, false, true);
    loc.p(-0.2, baseY + 0.42, -0.25, 2.1, 0.16, 0.52, Materials.wood, true, true);
    loc.p(2.05, baseY + 1.45, 0.2, 0.14, 2.9, 0.14, Materials.metal, true, false);
    loc.p(2.05, baseY + 2.65, 0.2, 0.68, 0.48, 0.12, Materials.busSign, false, false);
    addTrafficCone(x + Math.cos(rotY) * 2.2, z - Math.sin(rotY) * 2.2, baseY);
  }

  function addNewsstand(x: number, z: number, rotY = 0, baseY = 0.12): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, baseY + 0.48, 0, 3.2, 0.96, 2.2, Materials.wood, true, true);
    loc.p(-1.35, baseY + 1.55, 0, 0.35, 1.3, 2.2, Materials.darkWood, true, true);
    loc.p(1.35, baseY + 1.55, 0, 0.35, 1.3, 2.2, Materials.darkWood, true, true);
    loc.p(0, baseY + 1.55, -0.92, 3.0, 1.3, 0.35, Materials.bookshelf, true, true);
    loc.p(0, baseY + 1.35, 1.02, 2.5, 0.8, 0.22, Materials.bookshelf, false, false);
    loc.p(0, baseY + 2.35, 0.2, 3.6, 0.3, 2.7, Materials.awningRed, false, true, 0.15, 0, 0);
    loc.p(0, baseY + 2.58, 0.95, 2.2, 0.56, 0.14, Materials.newsstandSign, false, false);
    const [lx, lz] = loc.toWorld(0, 1.8);
    pushLootSpawn(lx, baseY + 0.05, lz, 'water');
  }

  function addBoulder(x: number, z: number, rotY = 0, scale = 1): void {
    const h = hashPos(x, z);
    const s = scale * (0.85 + h * 0.45);
    const baseY = terrainY(x, z) - 0.28;
    const loc = createLocal(x, z, rotY, baseY);
    loc.p(0, 0.65 * s, 0, 2.2 * s, 1.3 * s, 1.9 * s, Materials.stone, true, true);
    loc.p(-0.4 * s, 1.15 * s, 0.15 * s, 1.2 * s, 0.75 * s, 1.1 * s, Materials.mossyStoneBrick, false, true);
    loc.p(0.6 * s, 0.4 * s, -0.5 * s, 1.0 * s, 0.8 * s, 0.9 * s, Materials.moss, false, false);
    addTallGrassPatch(x, z, 10, 2.8 * s);
    addForestFernCluster(x, z, 4, 2.5 * s);
  }

  function addFallenLog(x: number, z: number, rotY = 0): void {
    const baseY = terrainY(x, z) - 0.15;
    const loc = createLocal(x, z, rotY, baseY);
    loc.p(0, 0.46, 0, 5.4, 0.92, 0.92, Materials.sequoiaBark, true, true);
    loc.p(-1.2, 0.94, 0.08, 1.6, 0.14, 0.72, Materials.moss, false, false);
    loc.p(1.4, 0.92, -0.06, 1.2, 0.12, 0.68, Materials.moss, false, false);
    loc.p(2.1, 0.82, 0.48, 0.9, 0.34, 0.34, Materials.sequoiaBark, false, true, 0, 0.4, 0.2);
    addTallGrassPatch(x, z, 12, 3.2);
    addForestFernCluster(x, z, 6, 2.8);
    addMushroomCluster(x, z, 4, 1.6);
  }

  function buildTreeStump(x: number, z: number, rotY = 0): void {
    const h = hashPos(x, z);
    const w = 1.45 + h * 0.75;
    const stH = 1.05 + h * 0.65;
    const baseY = terrainY(x, z) - 0.2;
    const loc = createLocal(x, z, rotY, baseY);
    loc.p(0, stH * 0.5, 0, w, stH, w, Materials.sequoiaBark, true, true);
    loc.p(0, stH + 0.05, 0, w * 0.86, 0.12, w * 0.86, Materials.wood, false, false);
    loc.p(0.35, 0.32, 0.4, w + 0.55, 0.45, w * 0.55, Materials.moss, false, false);
    addForestFernCluster(x, z, 5, 2.2);
    addMushroomCluster(x, z, 3, 1.3);
  }

  function buildTrailSignpost(x: number, z: number, rotY = 0): void {
    const baseY = terrainY(x, z);
    const loc = createLocal(x, z, rotY, baseY);
    loc.p(0, 1.35, 0, 0.22, 2.7, 0.22, Materials.darkWood, true, true);
    loc.p(0.45, 2.28, 0, 1.15, 0.28, 0.1, Materials.wood, false, true, 0, 0.15, 0);
    loc.p(-0.42, 1.88, 0, 1.05, 0.26, 0.1, Materials.wood, false, true, 0, -0.22, 0);
    loc.p(0, 0.16, 0, 0.65, 0.32, 0.65, Materials.stone, false, false);
    addTallGrassPatch(x, z, 7, 2.0);
  }

  function buildSequoiaTree(x: number, z: number): void {
    const h = hashPos(x, z);
    const trunkH = 22 + h * 11.5;
    const trunkW = 2.0 + h * 0.85;
    const baseY = terrainY(x, z) - 0.42;
    addBlock(x, baseY + trunkH * 0.5, z, trunkW, trunkH, trunkW, Materials.sequoiaBark, true, true);
    addBlock(x, baseY + 1.3, z, trunkW + 1.1, 2.6, trunkW + 0.55, Materials.sequoiaBark, false, true);
    addBlock(x, baseY + 1.1, z, trunkW + 0.55, 2.2, trunkW + 1.1, Materials.sequoiaBark, false, true);
    addBlock(x, baseY + 0.26, z, trunkW + 2.1, 0.36, trunkW + 2.1, Materials.moss, false, false);

    const stubSide = h > 0.5 ? 1 : -1;
    addBlock(x + stubSide * (trunkW * 0.72), baseY + trunkH * 0.42, z, 1.4, 0.42, 0.42, Materials.sequoiaBark, false, true);

    const crownStart = baseY + trunkH * 0.52;
    [
      { y: crownStart, w: 9.4, h: 2.8 },
      { y: crownStart + 3.0, w: 7.8, h: 2.6 },
      { y: crownStart + 5.8, w: 6.2, h: 2.4 },
      { y: crownStart + 8.3, w: 4.5, h: 2.2 },
      { y: crownStart + 10.5, w: 2.6, h: 2.0 },
    ].forEach((t) => {
      addBlock(x, t.y, z, t.w, t.h, t.w, Materials.sequoiaLeaves, false, true);
    });
    addTallGrassPatch(x, z, 12, 4.2);
    addForestFernCluster(x, z, 7, 4.0);
    if (h > 0.42) addMushroomCluster(x + trunkW * 0.8, z - trunkW * 0.6, 3, 1.4);
  }

  function buildVoxelTree(x: number, z: number, type: 'oak' | 'pine' | 'dead' = 'oak'): void {
    const inForest = getForestBlend(x, z) > 0.08;
    const gy = inForest ? terrainY(x, z) : 0;
    const baseY = inForest ? gy - 0.25 : 0;
    const h = hashPos(x, z);
    const scale = inForest ? 0.82 + h * 0.45 : 1.0;
    if (type === 'dead') {
      addBlock(x, baseY + 2.2 * scale, z, 0.75, 4.4 * scale, 0.75, Materials.log, true, true);
      addBlock(x + 1.1, baseY + 3.6 * scale, z, 1.8, 0.35, 0.35, Materials.log, false, true);
    } else if (type === 'pine') {
      addBlock(x, baseY + 2.5 * scale, z, 0.9, 5 * scale, 0.9, Materials.log, true, true);
      addBlock(x, baseY + 4.5 * scale, z, 5 * scale, 1.5 * scale, 5 * scale, Materials.pineLeaves, false, true);
      addBlock(x, baseY + 6.0 * scale, z, 3.6 * scale, 1.5 * scale, 3.6 * scale, Materials.pineLeaves, false, true);
      addBlock(x, baseY + 7.5 * scale, z, 2.2 * scale, 1.5 * scale, 2.2 * scale, Materials.pineLeaves, false, true);
    } else {
      addBlock(x, baseY + 2.0 * scale, z, 1, 4 * scale, 1, Materials.log, true, true);
      addBlock(x, baseY + 4.6 * scale, z, 5 * scale, 2.2 * scale, 5 * scale, Materials.leaves, false, true);
      addBlock(x, baseY + 6.2 * scale, z, 3 * scale, 1.2 * scale, 3 * scale, Materials.leaves, false, true);
    }
    if (inForest) {
      addForestFernCluster(x, z, 4, 2.6);
    }
  }

  function buildWoodenBridge(bx: number, bz: number, spanLen: number, width: number, rotY: number): void {
    const loc = createLocal(bx, bz, rotY);
    const deckY = 0.72;
    minimapMarkers.push({ x: bx, z: bz, kind: 'bridge', label: 'Ponte' });
    minimapRoads.push({
      x: bx - (Math.abs(Math.cos(rotY)) * width + Math.abs(Math.sin(rotY)) * spanLen) * 0.5,
      z: bz - (Math.abs(Math.sin(rotY)) * width + Math.abs(Math.cos(rotY)) * spanLen) * 0.5,
      w: Math.abs(Math.cos(rotY)) * width + Math.abs(Math.sin(rotY)) * spanLen,
      d: Math.abs(Math.sin(rotY)) * width + Math.abs(Math.cos(rotY)) * spanLen,
      kind: 'trail',
    });

    loc.p(0, deckY, 0, width, 0.26, spanLen, Materials.wood, true, true);
    loc.p(0, deckY * 0.55, -spanLen * 0.5 - 1.35, width, 0.24, 2.9, Materials.wood, true, false, -0.22, 0, 0);
    loc.p(0, deckY * 0.55, spanLen * 0.5 + 1.35, width, 0.24, 2.9, Materials.wood, true, false, 0.22, 0, 0);
    const pilingH = deckY + 2.6;
    const pilingCenterY = (deckY - 2.6) * 0.5;
    [-spanLen * 0.34, 0, spanLen * 0.34].forEach((pz) => {
      loc.p(-width * 0.44, pilingCenterY, pz, 0.42, pilingH, 0.42, Materials.darkWood, true, false);
      loc.p(width * 0.44, pilingCenterY, pz, 0.42, pilingH, 0.42, Materials.darkWood, true, false);
      loc.p(-width * 0.47, deckY + 0.55, pz, 0.2, 1.0, 0.2, Materials.darkWood, false, true);
      loc.p(width * 0.47, deckY + 0.55, pz, 0.2, 1.0, 0.2, Materials.darkWood, false, true);
    });
    loc.p(-width * 0.47, deckY + 0.95, 0, 0.18, 0.14, spanLen, Materials.darkWood, true, false);
    loc.p(width * 0.47, deckY + 0.95, 0, 0.18, 0.14, spanLen, Materials.darkWood, true, false);
  }

  function addDirtTrailSegment(x0: number, z0: number, x1: number, z1: number, width = 4.6): void {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const totalLen = Math.hypot(dx, dz);
    if (totalLen < 0.5) return;
    const steps = Math.max(1, Math.ceil(totalLen / 6.0));
    const rotY = Math.atan2(dx, dz);
    const stepLen = totalLen / steps;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const sx = x0 + dx * (t0 + t1) * 0.5;
      const sz = z0 + dz * (t0 + t1) * 0.5;
      if (isNearForestCreek(sx, sz, 6.2)) continue;
      const sy = terrainY(sx, sz);
      const y0 = terrainY(x0 + dx * t0, z0 + dz * t0);
      const y1 = terrainY(x0 + dx * t1, z0 + dz * t1);
      const pitch = -Math.atan2(y1 - y0, Math.max(0.5, stepLen));
      const geo = new THREE.BoxGeometry(width, 0.08, stepLen + 0.9);
      if (pitch !== 0) geo.rotateX(pitch);
      if (rotY !== 0) geo.rotateY(rotY);
      geo.translate(sx, sy + 0.03, sz);
      const uv = geo.attributes.uv;
      const pos = geo.attributes.position;
      if (uv && pos) {
        for (let i = 0; i < pos.count; i++) {
          uv.setXY(i, pos.getX(i) / 2.4, pos.getZ(i) / 2.4);
        }
        uv.needsUpdate = true;
      }
      pushGeo(geo, Materials.forestDirt, false);
    }
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const mw = Math.abs(Math.cos(rotY)) * width + Math.abs(Math.sin(rotY)) * totalLen;
    const md = Math.abs(Math.sin(rotY)) * width + Math.abs(Math.cos(rotY)) * totalLen;
    minimapRoads.push({ x: midX - mw * 0.5, z: midZ - md * 0.5, w: Math.max(width, mw), d: Math.max(width, md), kind: 'trail' });
  }

  function emitInstancedBucket(
    bucket: InstanceList,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    ignoreBullet: boolean
  ): void {
    if (bucket.matrices.length === 0) {
      geo.dispose();
      mat.dispose();
      return;
    }
    localMaterials.add(mat);
    const inst = new THREE.InstancedMesh(geo, mat, bucket.matrices.length);
    for (let i = 0; i < bucket.matrices.length; i++) {
      inst.setMatrixAt(i, bucket.matrices[i]);
      inst.setColorAt(i, bucket.colors[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.receiveShadow = false;
    inst.userData.ignoreBullet = ignoreBullet;
    inst.userData.isFoliageChunk = true;
    chunkGroup.add(inst);
  }

  function finalizeChunk(biome: ChunkBiome, urbanBaseY = 0): BuiltWorldChunk {
    shadowBatches.forEach(({ mat, geos }) => {
      const merged = mergeGeometries(geos, false);
      if (merged) {
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = true;
        mesh.userData.originallyCastsShadow = true;
        chunkGroup.add(mesh);
      }
      geos.forEach((g) => g.dispose());
    });

    noShadowBatches.forEach(({ mat, geos }) => {
      const merged = mergeGeometries(geos, false);
      if (merged) {
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        chunkGroup.add(mesh);
      }
      geos.forEach((g) => g.dispose());
    });

    if (waterGeos.length > 0) {
      const mergedWater = mergeGeometries(waterGeos, false);
      if (mergedWater) {
        mergedWater.computeBoundingSphere();
        const wMesh = new THREE.Mesh(mergedWater, Materials.creekWater);
        wMesh.userData.ignoreBullet = true;
        chunkGroup.add(wMesh);
      }
      waterGeos.forEach((g) => g.dispose());
    }

    if (weedBucket.matrices.length > 0) {
      const pa = new THREE.PlaneGeometry(0.95, 0.76);
      pa.rotateY(Math.PI / 4);
      const pb = new THREE.PlaneGeometry(0.95, 0.76);
      pb.rotateY(-Math.PI / 4);
      const geo = mergeGeometries([pa, pb], false) ?? pa;
      pa.dispose();
      pb.dispose();
      const mat = new THREE.MeshLambertMaterial({ map: Materials.weedTuft.map, alphaTest: 0.35, side: THREE.DoubleSide });
      emitInstancedBucket(weedBucket, geo, mat, true);
    }

    if (tallGrassBucket.matrices.length > 0) {
      const pa = new THREE.PlaneGeometry(1.45, 1.35);
      pa.rotateY(Math.PI / 4);
      const pb = new THREE.PlaneGeometry(1.45, 1.35);
      pb.rotateY(-Math.PI / 4);
      const geo = mergeGeometries([pa, pb], false) ?? pa;
      pa.dispose();
      pb.dispose();
      const mat = new THREE.MeshLambertMaterial({ map: Materials.tallGrassTuft.map, alphaTest: 0.34, side: THREE.DoubleSide });
      emitInstancedBucket(tallGrassBucket, geo, mat, true);
    }

    if (fernBucket.matrices.length > 0) {
      const a = new THREE.BoxGeometry(1.15, 0.12, 0.42);
      a.rotateZ(0.28);
      const b = new THREE.BoxGeometry(1.15, 0.12, 0.42);
      b.rotateY(Math.PI / 2);
      b.rotateX(0.28);
      const c = new THREE.BoxGeometry(0.95, 0.12, 0.36);
      c.rotateY(Math.PI / 4);
      c.translate(0, 0.14, 0);
      const geo = mergeGeometries([a, b, c], false) ?? a;
      a.dispose();
      b.dispose();
      c.dispose();
      emitInstancedBucket(fernBucket, geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), true);
    }

    if (mushroomBucket.matrices.length > 0) {
      const stem = new THREE.BoxGeometry(0.11, 0.16, 0.11);
      const cap = new THREE.BoxGeometry(0.28, 0.12, 0.28);
      cap.translate(0, 0.12, 0);
      const geo = mergeGeometries([stem, cap], false) ?? cap;
      stem.dispose();
      cap.dispose();
      emitInstancedBucket(mushroomBucket, geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), true);
    }

    if (cattailBucket.matrices.length > 0) {
      const stalk = new THREE.BoxGeometry(0.08, 1.55, 0.08);
      const head = new THREE.BoxGeometry(0.16, 0.34, 0.16);
      head.translate(0, 0.56, 0);
      const geo = mergeGeometries([stalk, head], false) ?? stalk;
      stalk.dispose();
      head.dispose();
      emitInstancedBucket(cattailBucket, geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), true);
    }

    if (rubbleBucket.matrices.length > 0) {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      emitInstancedBucket(rubbleBucket, geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), false);
    }

    if (urbanBaseY !== 0) {
      for (let i = 0; i < chunkGroup.children.length; i++) {
        chunkGroup.children[i].position.y += urbanBaseY;
      }
      for (let i = 0; i < colliders.length; i++) {
        colliders[i].minY += urbanBaseY;
        colliders[i].maxY += urbanBaseY;
      }
      for (let i = 0; i < interactables.length; i++) {
        interactables[i].y += urbanBaseY;
      }
      for (let i = 0; i < explosiveBarrels.length; i++) {
        explosiveBarrels[i].y += urbanBaseY;
      }
      for (let i = 0; i < lightAnchors.length; i++) {
        lightAnchors[i].pos.y += urbanBaseY;
      }
      for (let i = 0; i < smokeAnchors.length; i++) {
        smokeAnchors[i].y += urbanBaseY;
      }
      for (let i = 0; i < lootSpawns.length; i++) {
        lootSpawns[i].y += urbanBaseY;
      }
      for (let i = 0; i < alarmZones.length; i++) {
        alarmZones[i].y += urbanBaseY;
      }
      for (let i = 0; i < undergroundZones.length; i++) {
        undergroundZones[i].minY += urbanBaseY;
        undergroundZones[i].maxY += urbanBaseY;
      }
      for (let i = 0; i < animalSpawns.length; i++) {
        animalSpawns[i].y += urbanBaseY;
      }
      if (workbenchPos) {
        workbenchPos.y += urbanBaseY;
      }
    }

    const chunkCenter = new THREE.Vector3(cx * CHUNK_SIZE, urbanBaseY, cz * CHUNK_SIZE);
    chunkGroup.userData.chunkPos = { x: chunkCenter.x, z: chunkCenter.z };

    const dispose = () => {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      chunkGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
      });
      localMaterials.forEach((m) => m.dispose());
      localMaterials.clear();
    };

    return {
      cx,
      cz,
      key: chunkKey,
      biome,
      group: chunkGroup,
      colliders,
      interactables,
      explosiveBarrels,
      lightAnchors,
      smokeAnchors,
      lootSpawns,
      alarmZones,
      undergroundZones,
      minimapBuildings,
      minimapRoads,
      minimapMarkers,
      animalSpawns,
      beaconLight,
      workbenchPos,
      dispose,
    };
  }

  return {
    cx,
    cz,
    chunkKey,
    Materials,
    isSoftwareGl,
    savedState,
    metroCutouts,
    chunkGroup,
    colliders,
    interactables,
    explosiveBarrels,
    lightAnchors,
    smokeAnchors,
    lootSpawns,
    alarmZones,
    undergroundZones,
    minimapBuildings,
    minimapRoads,
    minimapMarkers,
    animalSpawns,
    setBeaconLight: (mesh: THREE.Mesh | null) => {
      beaconLight = mesh;
    },
    setWorkbenchPos: (pos: THREE.Vector3 | null) => {
      workbenchPos = pos;
    },
    resetBuildingIdx: () => {
      currentBuildingIdx = undefined;
    },
    terrainY,
    pushGeo,
    pushWaterGeo,
    prepareStandaloneBoxGeo,
    addWorldAlignedRoad,
    addSlopedRoadGrid,
    addBlock,
    addDecalPlane,
    createLocal,
    pushLootSpawn,
    pushAlarmZone,
    registerBuildingContainer,
    nextInteractId: () => `${chunkKey}_int_${interactSeq++}`,
    addInteractiveDoor,
    addInteractiveDrawer,
    addInteractiveFridge,
    addInteractiveSafe,
    addExplosiveBarrel,
    addCampfire,
    addWeaponPickup,
    addKeyPickup,
    addWeedCluster,
    addRubblePatch,
    addTallGrassPatch,
    addForestFernCluster,
    addMushroomCluster,
    addCattailCluster,
    addOvergrowth,
    addBush,
    addPlanterBox,
    addTrashBin,
    addDumpster,
    addHydrant,
    addBench,
    addStreetSign,
    addTrafficLight,
    addChainFenceSegment,
    addFireBarrel,
    buildStreetLamp,
    addTrafficCone,
    addSandbagWall,
    addBusStop,
    addNewsstand,
    addBoulder,
    addFallenLog,
    buildTreeStump,
    buildTrailSignpost,
    buildSequoiaTree,
    buildVoxelTree,
    buildWoodenBridge,
    addDirtTrailSegment,
    finalizeChunk,
  };
}

export type ChunkBuildContext = ReturnType<typeof createChunkBuildContext>;
