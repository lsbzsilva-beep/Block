import type { PlacedMapItem } from './types';

export const MAP_HALF_SIZE = 828;
export const WORLD_BOUND = 770;
export const CITY_HALF_SIZE = 346;
export const CHUNK_SIZE = 72;
export const CHUNK_GRID_HALF = 11; // -11..11 => 23x23 chunks covering [-828, +828]
export const CREEK_WATER_Y = -0.35;
export const WATERFALL_POND_RADIUS = 22;

export interface FlatPad {
  x: number;
  z: number;
  r: number;
}

export interface CreekTerrainInfo {
  groundY: number;
  waterY: number;
  depth: number;
  inWater: boolean;
  creekDist: number;
}

export function hashSeedString(seed: string): number {
  const clean = seed.trim() || 'DEAD-CITY';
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

interface ProceduralTerrainParams {
  pondX: number;
  pondZ: number;
  northBaseZ: number;
  northPhaseA: number;
  northPhaseB: number;
  northAmpA: number;
  eastBaseX: number;
  eastPhaseA: number;
  eastPhaseB: number;
  eastAmpA: number;
  westBaseX: number;
  westPhaseA: number;
  hillPhaseX: number;
  hillPhaseZ: number;
  hillRotPhase: number;
  hillAmp1: number;
  hillAmp2: number;
}

let terrainParams: ProceduralTerrainParams = {
  pondX: 504,
  pondZ: -492,
  northBaseZ: -495,
  northPhaseA: 0,
  northPhaseB: 0,
  northAmpA: 38,
  eastBaseX: 516,
  eastPhaseA: 0,
  eastPhaseB: 0,
  eastAmpA: 34,
  westBaseX: -522,
  westPhaseA: 1.1,
  hillPhaseX: 0.35,
  hillPhaseZ: -0.25,
  hillRotPhase: 0,
  hillAmp1: 6.4,
  hillAmp2: 2.5,
};

export function configureProceduralTerrain(seed: number): void {
  const rng = createSeededRng(seed ^ 0x9e3779b9);

  const northPhaseA = rng() * Math.PI * 2;
  const northPhaseB = rng() * Math.PI * 2;
  const northAmpA = 30 + rng() * 16;
  const northBaseZ = -485 - rng() * 34;

  const pondX = Math.round(476 + rng() * 56);
  const rawPondZ =
    northBaseZ +
    Math.sin(pondX * 0.015 + northPhaseA) * northAmpA +
    Math.cos(pondX * 0.038 + northPhaseB) * 12;
  const pondZ = Math.max(-550, Math.min(-436, rawPondZ));

  const eastPhaseA = rng() * Math.PI * 2;
  const eastPhaseB = rng() * Math.PI * 2;
  const eastAmpA = 24 + rng() * 14;
  const eastOffsetAtPond =
    Math.sin(pondZ * 0.016 + eastPhaseA) * eastAmpA +
    Math.cos(pondZ * 0.041 + eastPhaseB) * 10;
  const eastBaseX = Math.max(478, Math.min(560, pondX - eastOffsetAtPond));

  const westBaseX = -496 - rng() * 48;
  const westPhaseA = rng() * Math.PI * 2;

  terrainParams = {
    pondX,
    pondZ,
    northBaseZ,
    northPhaseA,
    northPhaseB,
    northAmpA,
    eastBaseX,
    eastPhaseA,
    eastPhaseB,
    eastAmpA,
    westBaseX,
    westPhaseA,
    hillPhaseX: rng() * Math.PI * 2,
    hillPhaseZ: rng() * Math.PI * 2,
    hillRotPhase: rng() * Math.PI * 2,
    hillAmp1: 5.4 + rng() * 2.6,
    hillAmp2: 2.0 + rng() * 1.2,
  };
}

export function getWaterfallPondPos(): { x: number; z: number } {
  return { x: terrainParams.pondX, z: terrainParams.pondZ };
}

export function getWestCreekBaseX(): number {
  return terrainParams.westBaseX;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getNorthCreekZ(x: number): number {
  const p = terrainParams;
  const z =
    p.northBaseZ +
    Math.sin(x * 0.015 + p.northPhaseA) * p.northAmpA +
    Math.cos(x * 0.038 + p.northPhaseB) * 12;
  return Math.min(-418, z);
}

export function getEastCreekX(z: number): number {
  const p = terrainParams;
  const x =
    p.eastBaseX +
    Math.sin(z * 0.016 + p.eastPhaseA) * p.eastAmpA +
    Math.cos(z * 0.041 + p.eastPhaseB) * 10;
  return Math.max(428, x);
}

export function getWestCreekX(z: number): number {
  const p = terrainParams;
  const x =
    p.westBaseX +
    Math.sin(z * 0.017 + p.westPhaseA) * 30 +
    Math.cos(z * 0.04 + p.westPhaseA * 0.5) * 9;
  return Math.min(-430, x);
}

export function getCreekDistance(x: number, z: number): number {
  const p = terrainParams;
  let minD = 9999;

  // North Redwood Creek (flows West -> East into the NE Waterfall Lagoon)
  if (x <= p.pondX + 6) {
    const cz = getNorthCreekZ(x);
    const dz = Math.abs(z - cz);
    if (dz < minD) minD = dz;
  }

  // East Redwood Creek (flows from NE Waterfall Lagoon Southward)
  if (z >= p.pondZ - 6 && z <= 560) {
    const cx = getEastCreekX(z);
    const dx = Math.abs(x - cx);
    if (dx < minD) minD = dx;
  }

  // West Forest Tributary (connects from North Creek Southward through West hills)
  const northJoinZ = getNorthCreekZ(p.westBaseX);
  if (z >= northJoinZ - 6 && z <= 490) {
    const cx = getWestCreekX(z);
    const dx = Math.abs(x - cx);
    if (dx < minD) minD = dx;
  }

  // NE Waterfall Lagoon
  const pondDist = Math.hypot(x - p.pondX, z - p.pondZ) - (WATERFALL_POND_RADIUS - 5.0);
  if (pondDist < minD) minD = pondDist;

  return minD;
}

export function isNearForestCreek(x: number, z: number, pad = 10.5): boolean {
  return getCreekDistance(x, z) < pad;
}

export function extractFlatPads(items: PlacedMapItem[]): FlatPad[] {
  const pads: FlatPad[] = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.type === 'ranger_post') {
      pads.push({ x: it.x, z: it.z, r: 9.5 });
    } else if (it.type === 'cabin_forest') {
      pads.push({ x: it.x, z: it.z, r: 11.0 });
    } else if (it.type === 'campsite_forest') {
      pads.push({ x: it.x, z: it.z, r: 6.8 });
    } else if (it.type === 'quarantine_zone') {
      pads.push({ x: it.x, z: it.z, r: 15.5 });
    } else if (it.type === 'military_checkpoint') {
      pads.push({ x: it.x, z: it.z, r: 11.5 });
    }
  }
  return pads;
}

function evalHillRaw(x: number, z: number): number {
  const p = terrainParams;
  const ridge1 = Math.sin(x * 0.013 + p.hillPhaseX) * Math.cos(z * 0.012 + p.hillPhaseZ) * p.hillAmp1;
  const ridge2 = Math.sin(x * 0.031 - z * 0.027 + p.hillRotPhase) * p.hillAmp2;
  const knoll = Math.cos((x + z) * 0.0075 + p.hillPhaseX * 0.5) * 4.0 + 2.8;
  return ridge1 + ridge2 + knoll;
}

export function getTerrainHeight(x: number, z: number, flatPads?: FlatPad[]): number {
  const maxAbs = Math.max(Math.abs(x), Math.abs(z));
  if (maxAbs <= CITY_HALF_SIZE) return 0;

  let cityBlend = smoothstep(CITY_HALF_SIZE, CITY_HALF_SIZE + 28, maxAbs);

  // Flatten along the 4 highway approaches extending into forest outskirts
  const nearNSRoad = Math.abs(x) < 16 && Math.abs(z) < 394;
  const nearEWRoad = Math.abs(z) < 16 && Math.abs(x) < 394;
  if (nearNSRoad) {
    const roadFade = smoothstep(7, 16, Math.abs(x));
    const endFade = smoothstep(352, 394, Math.abs(z));
    cityBlend *= Math.max(roadFade, endFade);
  }
  if (nearEWRoad) {
    const roadFade = smoothstep(7, 16, Math.abs(z));
    const endFade = smoothstep(352, 394, Math.abs(x));
    cityBlend *= Math.max(roadFade, endFade);
  }

  const micro = Math.sin(x * 0.075 + z * 0.062 + terrainParams.hillRotPhase) * 0.45;
  const edgeRise = Math.max(0, (maxAbs - 530) / 195) * 8.4;

  let hillY = Math.max(0.18, evalHillRaw(x, z) + micro + edgeRise) * cityBlend;

  // Gently level local pads under forest watchtowers, cabins, and compounds
  if (flatPads && flatPads.length > 0 && hillY > 0.02) {
    for (let i = 0; i < flatPads.length; i++) {
      const p = flatPads[i];
      const dx = x - p.x;
      const dz = z - p.z;
      if (Math.abs(dx) > p.r + 12 || Math.abs(dz) > p.r + 12) continue;
      const dist = Math.hypot(dx, dz);
      if (dist < p.r + 11) {
        const padFactor = smoothstep(p.r, p.r + 11, dist);
        const pMax = Math.max(Math.abs(p.x), Math.abs(p.z));
        const pCity = smoothstep(CITY_HALF_SIZE, CITY_HALF_SIZE + 28, pMax);
        const pEdge = Math.max(0, (pMax - 530) / 195) * 8.4;
        const padY = Math.max(0.25, evalHillRaw(p.x, p.z) + pEdge) * pCity;
        hillY = padY + (hillY - padY) * padFactor;
      }
    }
  }

  // Deep Creek Valley & Submerged Channel Carving
  const dCreek = getCreekDistance(x, z);
  if (dCreek < 26) {
    const valleyFactor = smoothstep(6.2, 26.0, dCreek);
    hillY *= 0.14 + 0.86 * valleyFactor;

    if (dCreek < 6.6) {
      const t = 1 - smoothstep(0.0, 6.6, dCreek);
      const pondDist = Math.hypot(x - terrainParams.pondX, z - terrainParams.pondZ);
      const extraLagoonDepth = pondDist < WATERFALL_POND_RADIUS ? 0.65 * (1 - pondDist / WATERFALL_POND_RADIUS) : 0;
      const bedDepth = (2.45 + extraLagoonDepth) * (t * (1.2 - 0.2 * t));
      const carvedY = 0.28 - bedDepth;
      hillY = Math.min(hillY, carvedY);
    }
  }

  return hillY;
}

export function getCreekInfo(x: number, z: number, flatPads?: FlatPad[]): CreekTerrainInfo {
  const groundY = getTerrainHeight(x, z, flatPads);
  const creekDist = getCreekDistance(x, z);
  const inWater = creekDist < 5.6 && groundY < CREEK_WATER_Y - 0.03;
  const depth = inWater ? Math.max(0, CREEK_WATER_Y - groundY) : 0;
  return {
    groundY,
    waterY: CREEK_WATER_Y,
    depth,
    inWater,
    creekDist,
  };
}
