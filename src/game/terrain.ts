import type { PlacedMapItem } from './types';

export const MAP_HALF_SIZE = 540;
export const WORLD_BOUND = 496;
export const CITY_HALF_SIZE = 258;
export const CHUNK_SIZE = 72;
export const CHUNK_GRID_HALF = 7; // -7..7 => 15x15 chunks covering [-540, +540]
export const CREEK_WATER_Y = -0.35;

export const WATERFALL_POND_X = 342;
export const WATERFALL_POND_Z = -352;
export const WATERFALL_POND_RADIUS = 19;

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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getNorthCreekZ(x: number): number {
  return -355 + Math.sin(x * 0.017) * 34 + Math.cos(x * 0.042) * 10;
}

export function getEastCreekX(z: number): number {
  return 358 + Math.sin(z * 0.018) * 28 + Math.cos(z * 0.046) * 8;
}

export function getWestCreekX(z: number): number {
  return -368 + Math.sin(z * 0.019 + 1.1) * 26 + Math.cos(z * 0.044) * 7;
}

export function getCreekDistance(x: number, z: number): number {
  let minD = 9999;

  // North Redwood Creek (flows West -> East into the NE Waterfall Lagoon)
  if (x <= 346) {
    const cz = getNorthCreekZ(x);
    const dz = Math.abs(z - cz);
    if (dz < minD) minD = dz;
  }

  // East Redwood Creek (flows from NE Waterfall Lagoon Southward)
  if (z >= -356 && z <= 360) {
    const cx = getEastCreekX(z);
    const dx = Math.abs(x - cx);
    if (dx < minD) minD = dx;
  }

  // West Forest Tributary (connects from North Creek Southward through West hills)
  const northJoinZ = getNorthCreekZ(-368);
  if (z >= northJoinZ - 4 && z <= 295) {
    const cx = getWestCreekX(z);
    const dx = Math.abs(x - cx);
    if (dx < minD) minD = dx;
  }

  // NE Waterfall Lagoon
  const pondDist = Math.hypot(x - WATERFALL_POND_X, z - WATERFALL_POND_Z) - (WATERFALL_POND_RADIUS - 5.0);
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
      pads.push({ x: it.x, z: it.z, r: 9.0 });
    } else if (it.type === 'cabin_forest') {
      pads.push({ x: it.x, z: it.z, r: 10.5 });
    } else if (it.type === 'campsite_forest') {
      pads.push({ x: it.x, z: it.z, r: 6.0 });
    } else if (it.type === 'quarantine_zone') {
      pads.push({ x: it.x, z: it.z, r: 15.0 });
    } else if (it.type === 'military_checkpoint') {
      pads.push({ x: it.x, z: it.z, r: 11.0 });
    }
  }
  return pads;
}

export function getTerrainHeight(x: number, z: number, flatPads?: FlatPad[]): number {
  const maxAbs = Math.max(Math.abs(x), Math.abs(z));
  // City interior (10x10 blocks + checkpoints out to ±260) stays cleanly leveled at y = 0
  if (maxAbs <= CITY_HALF_SIZE) return 0;

  let cityBlend = smoothstep(CITY_HALF_SIZE, CITY_HALF_SIZE + 26, maxAbs);

  // Flatten along the 4 highway approaches extending slightly into forest outskirts
  const nearNSRoad = Math.abs(x) < 16 && Math.abs(z) < 288;
  const nearEWRoad = Math.abs(z) < 16 && Math.abs(x) < 288;
  if (nearNSRoad) {
    const roadFade = smoothstep(7, 16, Math.abs(x));
    const endFade = smoothstep(262, 288, Math.abs(z));
    cityBlend *= Math.max(roadFade, endFade);
  }
  if (nearEWRoad) {
    const roadFade = smoothstep(7, 16, Math.abs(z));
    const endFade = smoothstep(262, 288, Math.abs(x));
    cityBlend *= Math.max(roadFade, endFade);
  }

  // Rolling multi-octave redwood hills & valleys
  const ridge1 = Math.sin(x * 0.015 + 0.35) * Math.cos(z * 0.014 - 0.25) * 5.6;
  const ridge2 = Math.sin(x * 0.034 - z * 0.029) * 2.25;
  const knoll = Math.cos((x + z) * 0.0085) * 3.6 + 2.55;
  const micro = Math.sin(x * 0.08 + z * 0.065) * 0.45;
  const edgeRise = Math.max(0, (maxAbs - 340) / 160) * 6.8;

  let hillY = Math.max(0.18, ridge1 + ridge2 + knoll + micro + edgeRise) * cityBlend;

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
        // Compute reference pad height without creek distortion so building sits stably
        const pr1 = Math.sin(p.x * 0.015 + 0.35) * Math.cos(p.z * 0.014 - 0.25) * 5.6;
        const pr2 = Math.sin(p.x * 0.034 - p.z * 0.029) * 2.25;
        const pk = Math.cos((p.x + p.z) * 0.0085) * 3.6 + 2.55;
        const pMax = Math.max(Math.abs(p.x), Math.abs(p.z));
        const pCity = smoothstep(CITY_HALF_SIZE, CITY_HALF_SIZE + 26, pMax);
        const pEdge = Math.max(0, (pMax - 340) / 160) * 6.8;
        const padY = Math.max(0.25, pr1 + pr2 + pk + pEdge) * pCity;
        hillY = padY + (hillY - padY) * padFactor;
      }
    }
  }

  // Deep Creek Valley & Submerged Channel Carving
  const dCreek = getCreekDistance(x, z);
  if (dCreek < 24) {
    // Carve broad valley down near bank height (+0.4m)
    const valleyFactor = smoothstep(6.0, 24.0, dCreek);
    hillY *= 0.14 + 0.86 * valleyFactor;

    // Carve actual submerged channel below CREEK_WATER_Y (-0.35m) down to -2.45m (-3.1m in lagoon)
    if (dCreek < 6.4) {
      const t = 1 - smoothstep(0.0, 6.4, dCreek);
      const pondDist = Math.hypot(x - WATERFALL_POND_X, z - WATERFALL_POND_Z);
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
