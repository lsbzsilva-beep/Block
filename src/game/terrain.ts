import type { PlacedMapItem } from './types';

export const CHUNK_SIZE = 54;
export const MAP_HALF_SIZE = 828; // Kept for cloud wrapping span compatibility
export const WORLD_BOUND = 100000;
export const CITY_HALF_SIZE = 135;
export const CREEK_WATER_Y = -0.35;
export const WATERFALL_POND_RADIUS = 22;

export type ChunkBiome = 'plaza' | 'urban' | 'highway' | 'forest';
export type HighwayAxis = 'ns' | 'ew' | null;
export type TerrainArchetype =
  | 'alpine_ridges'
  | 'rolling_highlands'
  | 'canyon_valleys'
  | 'lake_basin'
  | 'mesa_terraces';
export type ForestMixKind = 'sequoia_belt' | 'pine_taiga' | 'oak_highlands' | 'burned_woods';
export type CoreDistrictName =
  | 'hospital'
  | 'police'
  | 'bank'
  | 'market'
  | 'fire'
  | 'pharmacy'
  | 'diner'
  | 'school';

export interface WorldGenProfile {
  archetype: TerrainArchetype;
  forestMix: ForestMixKind;
  hillAmp1: number;
  hillAmp2: number;
  ridgeWeight: number;
  valleyDepth: number;
  creekFreq: number;
  creekThreshold: number;
  satelliteThreshold: number;
  highwayMask: [boolean, boolean, boolean, boolean]; // N (-z), S (+z), W (-x), E (+x)
  highwayReach: number;
  cityArmDirX: number;
  cityArmDirZ: number;
}

export interface FlatPad {
  x: number;
  z: number;
  r: number;
}

export interface ChunkFlatPad extends FlatPad {
  cx: number;
  cz: number;
  kind: 'cabin_forest' | 'ranger_post' | 'wooden_watchtower' | 'campsite_forest' | 'quarantine_zone' | 'military_checkpoint';
  rotY: number;
}

export interface CreekTerrainInfo {
  groundY: number;
  waterY: number;
  depth: number;
  inWater: boolean;
  creekDist: number;
}

export function hashSeedString(seed: string): number {
  const clean = seed.trim() || 'ZONA-4829';
  let h = 2166136261 >>> 0;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 104729;
}

export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashChunkInt(cx: number, cz: number, seed: number, salt = 0): number {
  let h = (seed ^ Math.imul(cx, 374761393) ^ Math.imul(cz, 668265263) ^ Math.imul(salt, 1274126177)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}

export function hashChunk01(cx: number, cz: number, seed: number, salt = 0): number {
  return hashChunkInt(cx, cz, seed, salt) / 4294967296;
}

interface ProceduralTerrainParams {
  seed: number;
  northPhaseA: number;
  northPhaseB: number;
  eastPhaseA: number;
  eastPhaseB: number;
  westPhaseA: number;
  hillPhaseX: number;
  hillPhaseZ: number;
  hillRotPhase: number;
  warpOffsetX: number;
  warpOffsetZ: number;
  profile: WorldGenProfile;
  coreDistricts: CoreDistrictName[];
}

const ARCHETYPES: TerrainArchetype[] = [
  'alpine_ridges',
  'rolling_highlands',
  'canyon_valleys',
  'lake_basin',
  'mesa_terraces',
];
const FOREST_MIXES: ForestMixKind[] = ['sequoia_belt', 'pine_taiga', 'oak_highlands', 'burned_woods'];
const BASE_CORE_DISTRICTS: CoreDistrictName[] = [
  'hospital',
  'police',
  'bank',
  'market',
  'fire',
  'pharmacy',
  'diner',
  'school',
];

function buildParamsForSeed(seed: number): ProceduralTerrainParams {
  const rng = createSeededRng(seed ^ 0x9e3779b9);
  const archetype = ARCHETYPES[Math.floor(rng() * ARCHETYPES.length)];
  const forestMix = FOREST_MIXES[Math.floor(rng() * FOREST_MIXES.length)];

  let hillAmp1 = 10.5;
  let hillAmp2 = 4.6;
  let ridgeWeight = 0.55;
  let valleyDepth = 2.6;
  let creekFreq = 0.0086;

  if (archetype === 'alpine_ridges') {
    hillAmp1 = 15.5 + rng() * 6.5;
    hillAmp2 = 6.2 + rng() * 3.0;
    ridgeWeight = 0.85;
    valleyDepth = 3.2;
    creekFreq = 0.0078 + rng() * 0.0025;
  } else if (archetype === 'rolling_highlands') {
    hillAmp1 = 9.5 + rng() * 4.5;
    hillAmp2 = 4.5 + rng() * 2.5;
    ridgeWeight = 0.42;
    valleyDepth = 2.4;
    creekFreq = 0.0092 + rng() * 0.003;
  } else if (archetype === 'canyon_valleys') {
    hillAmp1 = 13.0 + rng() * 5.0;
    hillAmp2 = 5.2 + rng() * 2.5;
    ridgeWeight = 0.72;
    valleyDepth = 4.2;
    creekFreq = 0.0105 + rng() * 0.003;
  } else if (archetype === 'lake_basin') {
    hillAmp1 = 11.0 + rng() * 5.0;
    hillAmp2 = 3.8 + rng() * 2.2;
    ridgeWeight = 0.35;
    valleyDepth = 3.8;
    creekFreq = 0.0115 + rng() * 0.003;
  } else {
    // mesa_terraces
    hillAmp1 = 12.5 + rng() * 5.5;
    hillAmp2 = 4.0 + rng() * 2.0;
    ridgeWeight = 0.65;
    valleyDepth = 2.8;
    creekFreq = 0.008 + rng() * 0.0028;
  }

  // At least 2 highways leave the starting city in seed-varied directions
  const h0 = rng() < 0.72;
  const h1 = rng() < 0.72;
  const h2 = rng() < 0.65;
  const h3 = rng() < 0.65;
  const highwayMask: [boolean, boolean, boolean, boolean] = [
    h0 || (!h1 && !h2),
    h1 || (!h0 && !h3),
    h2,
    h3,
  ];

  // Shuffle core districts per seed so every map has different city layout around Central Plaza
  const coreDistricts = [...BASE_CORE_DISTRICTS];
  for (let i = coreDistricts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = coreDistricts[i];
    coreDistricts[i] = coreDistricts[j];
    coreDistricts[j] = tmp;
  }

  const armAng = rng() * Math.PI * 2;
  return {
    seed,
    northPhaseA: rng() * Math.PI * 2,
    northPhaseB: rng() * Math.PI * 2,
    eastPhaseA: rng() * Math.PI * 2,
    eastPhaseB: rng() * Math.PI * 2,
    westPhaseA: rng() * Math.PI * 2,
    hillPhaseX: rng() * Math.PI * 2,
    hillPhaseZ: rng() * Math.PI * 2,
    hillRotPhase: rng() * Math.PI * 2,
    warpOffsetX: (rng() - 0.5) * 400,
    warpOffsetZ: (rng() - 0.5) * 400,
    profile: {
      archetype,
      forestMix,
      hillAmp1,
      hillAmp2,
      ridgeWeight,
      valleyDepth,
      creekFreq,
      creekThreshold: archetype === 'lake_basin' ? 7.8 : 6.4,
      satelliteThreshold: 0.63 + rng() * 0.11,
      highwayMask,
      highwayReach: 4 + Math.floor(rng() * 3),
      cityArmDirX: Math.cos(armAng),
      cityArmDirZ: Math.sin(armAng),
    },
    coreDistricts,
  };
}

let terrainParams: ProceduralTerrainParams = buildParamsForSeed(104729);

// Per-seed chunk metadata caches (prevents nested 3x3 recalculation inside displaced terrain generation)
const biomeCache = new Map<string, ChunkBiome>();
const urbanBaseYCache = new Map<string, number>();
const padCache = new Map<string, ChunkFlatPad | null>();
const highwayCache = new Map<string, HighwayAxis>();

export function configureProceduralTerrain(seed: number): void {
  terrainParams = buildParamsForSeed(seed);
  biomeCache.clear();
  urbanBaseYCache.clear();
  padCache.clear();
  highwayCache.clear();
}

export function getActiveTerrainSeed(): number {
  return terrainParams.seed;
}

export function getTerrainProfile(): WorldGenProfile {
  return terrainParams.profile;
}

export function getCoreDistrictOrder(): CoreDistrictName[] {
  return terrainParams.coreDistricts;
}

export function getWaterfallPondPos(): { x: number; z: number } {
  return { x: 999999, z: 999999 };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Smooth 2D value noise for infinite satellite city clusters & multi-octave terrain
function valueNoise2D(nx: number, nz: number, seed: number): number {
  const ix = Math.floor(nx);
  const iz = Math.floor(nz);
  const fx = nx - ix;
  const fz = nz - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const n00 = hashChunk01(ix, iz, seed, 71);
  const n10 = hashChunk01(ix + 1, iz, seed, 71);
  const n01 = hashChunk01(ix, iz + 1, seed, 71);
  const n11 = hashChunk01(ix + 1, iz + 1, seed, 71);
  const nx0 = n00 + (n10 - n00) * ux;
  const nx1 = n01 + (n11 - n01) * ux;
  return nx0 + (nx1 - nx0) * uz;
}

function isUrbanCandidate(cx: number, cz: number, seed: number): boolean {
  if (cx === 0 && cz === 0) return false;
  const ring = Math.max(Math.abs(cx), Math.abs(cz));
  // Guaranteed 3x3 downtown core around Central Plaza so hills & rivers appear closer!
  if (ring <= 1) return true;

  const p = terrainParams.profile;
  if (ring === 2) {
    // Seed-shaped asymmetric city arms: one side opens directly to forest hills/valleys near spawn!
    const dist = Math.hypot(cx, cz);
    const dirDot = (cx * p.cityArmDirX + cz * p.cityArmDirZ) / Math.max(1, dist);
    const keepProb = 0.56 + dirDot * 0.28;
    // Keep highway gateway approaches urban up to ring 2 if highway exists on that axis
    if (cx === 0 && cz < 0 && p.highwayMask[0]) return true;
    if (cx === 0 && cz > 0 && p.highwayMask[1]) return true;
    if (cz === 0 && cx < 0 && p.highwayMask[2]) return true;
    if (cz === 0 && cx > 0 && p.highwayMask[3]) return true;
    return hashChunk01(cx, cz, seed, 17) < keepProb;
  }

  if (ring === 3) {
    if (cx === 0 && cz < 0 && p.highwayMask[0]) return true;
    if (cx === 0 && cz > 0 && p.highwayMask[1]) return true;
    if (cz === 0 && cx < 0 && p.highwayMask[2]) return true;
    if (cz === 0 && cx > 0 && p.highwayMask[3]) return true;
    const dist = Math.hypot(cx, cz);
    const dirDot = (cx * p.cityArmDirX + cz * p.cityArmDirZ) / Math.max(1, dist);
    return dirDot > 0.1 && hashChunk01(cx, cz, seed, 19) < 0.45;
  }

  // Vast wilderness beyond ring 3 with scattered satellite towns
  if (ring < 5) return false;
  const macro =
    valueNoise2D(cx * 0.155, cz * 0.155, seed) * 0.72 +
    valueNoise2D(cx * 0.33 + 17.3, cz * 0.33 - 9.1, seed ^ 0x517cc1b7) * 0.28;
  return macro > p.satelliteThreshold;
}

export function getHighwayAxis(cx: number, cz: number, seed = terrainParams.seed): HighwayAxis {
  const key = `${cx},${cz}`;
  if (seed === terrainParams.seed) {
    const cached = highwayCache.get(key);
    if (cached !== undefined) return cached;
  }

  let res: HighwayAxis = null;
  if ((cx !== 0 || cz !== 0) && !isUrbanCandidate(cx, cz, seed)) {
    const p = terrainParams.profile;
    const maxR = p.highwayReach;
    if (cx === 0 && cz <= -3 && cz >= -maxR && p.highwayMask[0]) res = 'ns';
    else if (cx === 0 && cz >= 3 && cz <= maxR && p.highwayMask[1]) res = 'ns';
    else if (cz === 0 && cx <= -3 && cx >= -maxR && p.highwayMask[2]) res = 'ew';
    else if (cz === 0 && cx >= 3 && cx <= maxR && p.highwayMask[3]) res = 'ew';
  }

  if (seed === terrainParams.seed) highwayCache.set(key, res);
  return res;
}

export function getChunkBiome(cx: number, cz: number, seed = terrainParams.seed): ChunkBiome {
  const key = `${cx},${cz}`;
  if (seed === terrainParams.seed) {
    const cached = biomeCache.get(key);
    if (cached !== undefined) return cached;
  }

  let res: ChunkBiome = 'forest';
  if (cx === 0 && cz === 0) res = 'plaza';
  else if (isUrbanCandidate(cx, cz, seed)) res = 'urban';
  else if (getHighwayAxis(cx, cz, seed) !== null) res = 'highway';

  if (seed === terrainParams.seed) biomeCache.set(key, res);
  return res;
}

// Terraced hillside elevation for urban city blocks (so cities aren't flat pancakes!)
export function getUrbanChunkBaseY(cx: number, cz: number, seed = terrainParams.seed): number {
  // Keep Central Plaza (0,0), its connected Metro slices (0,±1), and highway gateway blocks flush at y=0
  if (cx === 0 && Math.abs(cz) <= 1) return 0;
  const p = terrainParams.profile;
  if (cx === 0 && cz === -3 && p.highwayMask[0]) return 0;
  if (cx === 0 && cz === 3 && p.highwayMask[1]) return 0;
  if (cz === 0 && cx === -3 && p.highwayMask[2]) return 0;
  if (cz === 0 && cx === 3 && p.highwayMask[3]) return 0;

  const key = `${cx},${cz}`;
  if (seed === terrainParams.seed) {
    const cached = urbanBaseYCache.get(key);
    if (cached !== undefined) return cached;
  }

  const biome = getChunkBiome(cx, cz, seed);
  let y = 0;
  if (biome === 'urban') {
    const wx = cx * CHUNK_SIZE;
    const wz = cz * CHUNK_SIZE;
    const macro =
      (valueNoise2D(wx * 0.0085 + 3.1, wz * 0.0085 - 2.4, seed ^ 0x4b1d2f91) - 0.42) * 8.4 +
      Math.sin(wx * 0.006 + terrainParams.hillPhaseX) * Math.cos(wz * 0.006 + terrainParams.hillPhaseZ) * 2.2;
    const step = 1.8;
    const ring = Math.max(Math.abs(cx), Math.abs(cz));
    // Inner ring 1 gently steps ±1.8m; outer & satellite neighborhoods terrace from -1.8m to +5.4m
    const rawTier = Math.round(macro / step) * step;
    y = ring <= 1 ? Math.max(-1.8, Math.min(1.8, rawTier)) : Math.max(-1.8, Math.min(5.4, rawTier));
  }

  if (seed === terrainParams.seed) urbanBaseYCache.set(key, y);
  return y;
}

// Continuous sloped street elevation inside any urban/plaza chunk (matches block interiors + ramped borders)
export function getUrbanStreetY(x: number, z: number, seed = terrainParams.seed): number {
  const cx = Math.round(x / CHUNK_SIZE);
  const cz = Math.round(z / CHUNK_SIZE);
  const baseY = getUrbanChunkBaseY(cx, cz, seed);
  const bx = cx * CHUNK_SIZE;
  const bz = cz * CHUNK_SIZE;
  const lx = x - bx;
  const lz = z - bz;
  const absX = Math.abs(lx);
  const absZ = Math.abs(lz);

  // Inside the 44x44 building block: completely level at baseY
  if (absX <= 22 && absZ <= 22) return baseY;

  // On the 5m perimeter street skirt [22..27], smoothly ramp to shared neighbor edge/corner height
  const tx = absX > 22 ? Math.min(1, (absX - 22) / 5.0) : 0;
  const tz = absZ > 22 ? Math.min(1, (absZ - 22) / 5.0) : 0;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);

  const dirX = lx >= 0 ? 1 : -1;
  const dirZ = lz >= 0 ? 1 : -1;

  const bX = getChunkBiome(cx + dirX, cz, seed);
  const bZ = getChunkBiome(cx, cz + dirZ, seed);
  const yX =
    bX === 'plaza' || bX === 'urban'
      ? 0.5 * (baseY + getUrbanChunkBaseY(cx + dirX, cz, seed))
      : bX === 'highway'
        ? 0
        : baseY;
  const yZ =
    bZ === 'plaza' || bZ === 'urban'
      ? 0.5 * (baseY + getUrbanChunkBaseY(cx, cz + dirZ, seed))
      : bZ === 'highway'
        ? 0
        : baseY;

  if (sx > 0 && sz > 0) {
    // Corner 5x5 square: blend smoothly to average of the 4 meeting urban/highway blocks
    let sum = baseY;
    let cnt = 1;
    const nCoords: Array<[number, number]> = [
      [cx + dirX, cz],
      [cx, cz + dirZ],
      [cx + dirX, cz + dirZ],
    ];
    for (let i = 0; i < nCoords.length; i++) {
      const nb = getChunkBiome(nCoords[i][0], nCoords[i][1], seed);
      if (nb === 'plaza' || nb === 'urban') {
        sum += getUrbanChunkBaseY(nCoords[i][0], nCoords[i][1], seed);
        cnt++;
      } else if (nb === 'highway') {
        cnt++;
      }
    }
    const yCorner = sum / cnt;
    const edgeTarget = (yX * sx + yZ * sz) / Math.max(0.001, sx + sz);
    const cornerWeight = Math.min(sx, sz);
    const maxW = Math.max(sx, sz);
    return baseY + (edgeTarget * (1 - cornerWeight) + yCorner * cornerWeight - baseY) * maxW;
  }

  if (sx > 0) return baseY + (yX - baseY) * sx;
  return baseY + (yZ - baseY) * sz;
}

// Continuous signed-field creek centerline evaluation across infinite (x, z)
function evalCreekField(x: number, z: number): number {
  const p = terrainParams;
  const f = p.profile.creekFreq;
  return (
    Math.sin(x * f + p.northPhaseA) +
    Math.sin(z * f + p.eastPhaseA) +
    0.38 * Math.sin((x - z) * (f * 1.65) + p.hillRotPhase) +
    0.22 * Math.cos((x + z) * (f * 2.45) + p.westPhaseA)
  );
}

function rawCreekDist(x: number, z: number): number {
  const f = evalCreekField(x, z);
  if (Math.abs(f) > 0.48) return 40 + Math.abs(f) * 30;
  const eps = 4.0;
  const dfdx = (evalCreekField(x + eps, z) - evalCreekField(x - eps, z)) / (eps * 2);
  const dfdz = (evalCreekField(x, z + eps) - evalCreekField(x, z - eps)) / (eps * 2);
  const grad = Math.hypot(dfdx, dfdz, 0.0068);
  return Math.abs(f) / grad;
}

// Distance & base height of nearest flat city/highway edge across 3x3 chunk neighborhood
function getNearestFlatEdge(x: number, z: number, seed: number): { dist: number; edgeY: number } {
  const cx0 = Math.round(x / CHUNK_SIZE);
  const cz0 = Math.round(z / CHUNK_SIZE);
  const half = CHUNK_SIZE * 0.5;
  let minDist = 9999;
  let edgeY = 0;

  for (let dcx = -1; dcx <= 1; dcx++) {
    for (let dcz = -1; dcz <= 1; dcz++) {
      const ncx = cx0 + dcx;
      const ncz = cz0 + dcz;
      const biome = getChunkBiome(ncx, ncz, seed);
      if (biome === 'plaza' || biome === 'urban') {
        const minX = ncx * CHUNK_SIZE - half;
        const maxX = ncx * CHUNK_SIZE + half;
        const minZ = ncz * CHUNK_SIZE - half;
        const maxZ = ncz * CHUNK_SIZE + half;
        const dx = Math.max(minX - x, 0, x - maxX);
        const dz = Math.max(minZ - z, 0, z - maxZ);
        const d = Math.hypot(dx, dz);
        if (d < minDist) {
          minDist = d;
          edgeY = getUrbanStreetY(
            Math.max(minX, Math.min(maxX, x)),
            Math.max(minZ, Math.min(maxZ, z)),
            seed
          );
        }
      } else if (biome === 'highway') {
        const axis = getHighwayAxis(ncx, ncz, seed);
        const bx = ncx * CHUNK_SIZE;
        const bz = ncz * CHUNK_SIZE;
        const minX = axis === 'ns' ? bx - 7 : bx - half;
        const maxX = axis === 'ns' ? bx + 7 : bx + half;
        const minZ = axis === 'ew' ? bz - 7 : bz - half;
        const maxZ = axis === 'ew' ? bz + 7 : bz + half;
        const dx = Math.max(minX - x, 0, x - maxX);
        const dz = Math.max(minZ - z, 0, z - maxZ);
        // Highway shoulders rise sharply beside the road so hills flank the highway!
        const d = Math.hypot(dx, dz) * 2.8;
        if (d < minDist) {
          minDist = d;
          edgeY = 0;
        }
      }
    }
  }
  return { dist: minDist, edgeY };
}

export function getForestBlend(x: number, z: number, seed = terrainParams.seed): number {
  const { dist } = getNearestFlatEdge(x, z, seed);
  return smoothstep(0, 15, dist);
}

export function getCreekDistance(x: number, z: number, seed = terrainParams.seed): number {
  const { dist } = getNearestFlatEdge(x, z, seed);
  const raw = rawCreekDist(x, z);
  if (dist < 18) {
    return raw + (18 - dist) * 1.45;
  }
  return raw;
}

export function isNearForestCreek(x: number, z: number, pad = 10.5): boolean {
  return getCreekDistance(x, z) < pad;
}

// Multi-octave domain-warped procedural terrain height with ridges, valleys & terraces
function evalHillRaw(x: number, z: number): number {
  const p = terrainParams;
  const prof = p.profile;
  const seed = p.seed;

  // Domain warp so ridges twist organically instead of grid-aligned sine stripes
  const wx = x + p.warpOffsetX + (valueNoise2D(x * 0.0085, z * 0.0085, seed ^ 0x13579bdf) - 0.5) * 44;
  const wz = z + p.warpOffsetZ + (valueNoise2D(x * 0.0085 + 9.2, z * 0.0085 - 5.4, seed ^ 0x2468ace0) - 0.5) * 44;

  const macro = valueNoise2D(wx * 0.011, wz * 0.011, seed ^ 0x3c6ef372); // 0..1 (~90m hills)
  const med = valueNoise2D(wx * 0.028 + 3.7, wz * 0.028 - 4.1, seed ^ 0x7f4a7c15); // 0..1 (~36m knolls)
  const detail = valueNoise2D(x * 0.072, z * 0.072, seed ^ 0x6a09e667); // 0..1 (~14m bumps)

  // Ridged multifractal peak signal
  const ridgeBase = 1 - Math.abs(macro * 2 - 1);
  const ridge = Math.pow(ridgeBase, 1.55);

  let h =
    (macro - 0.34) * prof.hillAmp1 +
    (med - 0.44) * prof.hillAmp2 +
    ridge * prof.ridgeWeight * (prof.hillAmp1 * 0.85) +
    (detail - 0.5) * 2.1;

  if (prof.archetype === 'mesa_terraces') {
    // Terraced rocky mesa steps blended with organic slope
    const stepH = 3.2;
    const snapped = Math.round(h / stepH) * stepH;
    h = h * 0.38 + snapped * 0.62;
  } else if (prof.archetype === 'canyon_valleys') {
    if (h < 3.5) h -= (3.5 - h) * 0.55;
  } else if (prof.archetype === 'lake_basin') {
    h = h * 0.82 - 1.2;
  }

  return Math.max(-2.2, h);
}

// Deterministic per-chunk POI pad inside forest chunks (cached per chunk)
export function getChunkFlatPad(cx: number, cz: number, seed = terrainParams.seed): ChunkFlatPad | null {
  const key = `${cx},${cz}`;
  if (seed === terrainParams.seed) {
    const cached = padCache.get(key);
    if (cached !== undefined) return cached;
  }

  let pad: ChunkFlatPad | null = null;
  const biome = getChunkBiome(cx, cz, seed);
  if (biome === 'highway') {
    const maxR = terrainParams.profile.highwayReach;
    if ((cx === 0 && Math.abs(cz) === maxR - 1) || (cz === 0 && Math.abs(cx) === maxR - 1)) {
      const rotY = cx === 0 ? (cz < 0 ? 0 : Math.PI) : cx < 0 ? Math.PI / 2 : -Math.PI / 2;
      pad = {
        cx,
        cz,
        x: cx * CHUNK_SIZE,
        z: cz * CHUNK_SIZE,
        r: 11.5,
        kind: 'military_checkpoint',
        rotY,
      };
    }
  } else if (biome === 'forest') {
    const h = hashChunk01(cx, cz, seed, 307);
    if (h < 0.14) {
      const bx = cx * CHUNK_SIZE;
      const bz = cz * CHUNK_SIZE;
      const px = Math.round(bx + (hashChunk01(cx, cz, seed, 311) - 0.5) * 16);
      const pz = Math.round(bz + (hashChunk01(cx, cz, seed, 313) - 0.5) * 16);
      if (getNearestFlatEdge(px, pz, seed).dist >= 14 && rawCreekDist(px, pz) >= 16) {
        const cardRots = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
        const cardRot = cardRots[hashChunkInt(cx, cz, seed, 317) % 4];
        if (h < 0.025) {
          pad = { cx, cz, x: px, z: pz, r: 14.5, kind: 'quarantine_zone', rotY: cardRot };
        } else if (h < 0.052) {
          pad = { cx, cz, x: px, z: pz, r: 9.5, kind: 'ranger_post', rotY: cardRot };
        } else if (h < 0.078) {
          pad = { cx, cz, x: px, z: pz, r: 9.0, kind: 'wooden_watchtower', rotY: cardRot };
        } else if (h < 0.115) {
          pad = { cx, cz, x: px, z: pz, r: 10.5, kind: 'cabin_forest', rotY: cardRot };
        } else {
          pad = {
            cx,
            cz,
            x: px,
            z: pz,
            r: 6.8,
            kind: 'campsite_forest',
            rotY: (hashChunk01(cx, cz, seed, 331) - 0.5) * Math.PI * 2,
          };
        }
      }
    }
  }

  if (seed === terrainParams.seed) padCache.set(key, pad);
  return pad;
}

export function extractFlatPads(_items: PlacedMapItem[]): FlatPad[] {
  return [];
}

export function getTerrainHeight(x: number, z: number, _flatPads?: FlatPad[]): number {
  const seed = terrainParams.seed;
  const { dist: minFlatDist, edgeY } = getNearestFlatEdge(x, z, seed);
  if (minFlatDist <= 0.001) {
    // Inside urban/plaza chunk or highway roadbed
    const cx = Math.round(x / CHUNK_SIZE);
    const cz = Math.round(z / CHUNK_SIZE);
    const b = getChunkBiome(cx, cz, seed);
    if (b === 'plaza' || b === 'urban') return getUrbanStreetY(x, z, seed);
    return 0;
  }

  const cityBlend = smoothstep(0, 16, minFlatDist);
  let hillY = edgeY * (1 - cityBlend) + evalHillRaw(x, z) * cityBlend;

  // Check 3x3 chunk neighborhood for deterministic local flat pads (seam-free across borders)
  const cx0 = Math.round(x / CHUNK_SIZE);
  const cz0 = Math.round(z / CHUNK_SIZE);
  for (let dcx = -1; dcx <= 1; dcx++) {
    for (let dcz = -1; dcz <= 1; dcz++) {
      const p = getChunkFlatPad(cx0 + dcx, cz0 + dcz, seed);
      if (!p || p.kind === 'military_checkpoint') continue;
      const dx = x - p.x;
      const dz = z - p.z;
      if (Math.abs(dx) > p.r + 12 || Math.abs(dz) > p.r + 12) continue;
      const dist = Math.hypot(dx, dz);
      if (dist < p.r + 11) {
        const padFactor = smoothstep(p.r, p.r + 11, dist);
        const pe = getNearestFlatEdge(p.x, p.z, seed);
        const pb = smoothstep(0, 16, pe.dist);
        const padY = pe.edgeY * (1 - pb) + evalHillRaw(p.x, p.z) * pb;
        hillY = padY + (hillY - padY) * padFactor;
      }
    }
  }

  // Infinite Creek Valley & Submerged Channel Carving
  const dCreek = getCreekDistance(x, z, seed);
  if (dCreek < 26) {
    const valleyFactor = smoothstep(6.2, 26.0, dCreek);
    hillY = hillY * (0.14 + 0.86 * valleyFactor) - (1 - valleyFactor) * 0.4;

    const creekHalfW = terrainParams.profile.creekThreshold;
    if (dCreek < creekHalfW + 0.6) {
      const t = 1 - smoothstep(0.0, creekHalfW + 0.6, dCreek);
      const bedDepth = terrainParams.profile.valleyDepth * (t * (1.18 - 0.18 * t));
      const carvedY = 0.24 - bedDepth;
      hillY = Math.min(hillY, carvedY);
    }
  }

  return hillY;
}

export function getCreekInfo(x: number, z: number, _flatPads?: FlatPad[]): CreekTerrainInfo {
  const groundY = getTerrainHeight(x, z);
  const creekDist = getCreekDistance(x, z);
  const inWater = creekDist < terrainParams.profile.creekThreshold && groundY < CREEK_WATER_Y - 0.03;
  const depth = inWater ? Math.max(0, CREEK_WATER_Y - groundY) : 0;
  return {
    groundY,
    waterY: CREEK_WATER_Y,
    depth,
    inWater,
    creekDist,
  };
}
