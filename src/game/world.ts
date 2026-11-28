import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createCampfireMesh,
  createExplosiveBarrelMesh,
  createKeyMesh,
  createWorldWeaponMesh,
} from './entities';
import type { MaterialBank } from './textures';
import {
  CHUNK_GRID_HALF,
  CHUNK_SIZE as TERRAIN_CHUNK_SIZE,
  CITY_HALF_SIZE,
  configureProceduralTerrain,
  createSeededRng,
  CREEK_WATER_Y,
  extractFlatPads,
  getCreekInfo,
  getEastCreekX,
  getNorthCreekZ,
  getTerrainHeight,
  getWaterfallPondPos,
  getWestCreekBaseX,
  getWestCreekX,
  isNearForestCreek,
  MAP_HALF_SIZE,
  WATERFALL_POND_RADIUS,
} from './terrain';
import {
  MAP_CATALOG,
  type AABB,
  type AlarmZone,
  type AnimalSpecies,
  type ExplosiveBarrel,
  type KeyId,
  type LightSourceAnchor,
  type LootType,
  type MapItemType,
  type MinimapBuilding,
  type MinimapMarker,
  type MinimapRoad,
  type PlacedMapItem,
  type UndergroundZone,
  type WeaponId,
  type WorldInteractable,
} from './types';

export interface LootSpawnPoint {
  x: number;
  y: number;
  z: number;
  type: LootType;
}

export interface ItemHitBox {
  id: string;
  type: MapItemType;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
}

export interface SmokeAnchor {
  x: number;
  y: number;
  z: number;
  kind?: 'smoke' | 'mist';
}

export interface WorldBuildResult {
  worldGroup: THREE.Group;
  colliders: AABB[];
  interactables: WorldInteractable[];
  lightAnchors: LightSourceAnchor[];
  beaconLight: THREE.Mesh | null;
  minimapBuildings: MinimapBuilding[];
  minimapRoads: MinimapRoad[];
  minimapMarkers: MinimapMarker[];
  lootSpawns: LootSpawnPoint[];
  workbenchPos: THREE.Vector3;
  itemHitBoxes: ItemHitBox[];
  smokeAnchors: SmokeAnchor[];
  explosiveBarrels: ExplosiveBarrel[];
  undergroundZones: UndergroundZone[];
  alarmZones: AlarmZone[];
  animalSpawns: Array<{ species: AnimalSpecies; x: number; y: number; z: number; angle: number }>;
}

function hashPos(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function getEmptyCityItems(): PlacedMapItem[] {
  return [
    { id: 'def_barrel_spawn', type: 'fire_barrel', x: -7.2, z: -2.5, rotY: 0 },
  ];
}

export function getDefaultCityItems(): PlacedMapItem[] {
  const items: PlacedMapItem[] = [];
  let seq = 1;
  const push = (
    type: MapItemType,
    x: number,
    z: number,
    rotY = 0,
    extra?: Partial<PlacedMapItem>
  ) => {
    items.push({
      id: `city_${seq++}`,
      type,
      x,
      z,
      rotY,
      ...extra,
    });
  };

  // 1. Central Plaza
  push('plaza_central', 0, 0, 0);

  // 2. Seamless 11x11 Planned Road Grid creating 100 Full Explorable City Blocks (10x10, ±253)
  const xBands: Array<[number, number]> = [
    [-237, -228],
    [-191.5, -182.5],
    [-146, -137],
    [-100.5, -91.5],
    [-53, -43],
    [-6, 6],
    [43, 53],
    [91.5, 100.5],
    [137, 146],
    [182.5, 191.5],
    [228, 237],
  ];
  const zBands: Array<[number, number]> = [
    [-237, -228],
    [-191.5, -182.5],
    [-146, -137],
    [-100.5, -91.5],
    [-53, -43],
    [-6, 6],
    [43, 53],
    [91.5, 100.5],
    [137, 146],
    [182.5, 191.5],
    [228, 237],
  ];
  xBands.forEach(([x0, x1]) => {
    zBands.forEach(([z0, z1]) => {
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: 0,
      });
    });
  });

  const intervals: Array<[number, number]> = [
    [-253, -237],
    [-228, -191.5],
    [-182.5, -146],
    [-137, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 137],
    [146, 182.5],
    [191.5, 228],
    [237, 253],
  ];
  xBands.forEach(([x0, x1], xi) => {
    intervals.forEach(([z0, z1], zi) => {
      if ((xi === 0 || xi === 10) && (zi === 0 || zi === 11)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: xi >= 1 && xi <= 9 ? 1 : 0, // N-S dashed stripes
      });
    });
  });
  zBands.forEach(([z0, z1], zi) => {
    intervals.forEach(([x0, x1], xi) => {
      if ((zi === 0 || zi === 10) && (xi === 0 || xi === 11)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: zi >= 1 && zi <= 9 ? 2 : 0, // E-W dashed stripes
      });
    });
  });

  // 3. 100 City Block Sidewalk Bases + Outer Perimeter Belt Sidewalk Strips
  const xRanges: Array<[number, number]> = [
    [-228, -191.5],
    [-182.5, -146],
    [-137, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 137],
    [146, 182.5],
    [191.5, 228],
  ];
  const zRanges: Array<[number, number]> = [
    [-228, -191.5],
    [-182.5, -146],
    [-137, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 137],
    [146, 182.5],
    [191.5, 228],
  ];
  xRanges.forEach(([xMin, xMax], xi) => {
    zRanges.forEach(([zMin, zMax], zi) => {
      const isInner = xi >= 3 && xi <= 6 && zi >= 3 && zi <= 6;
      push('sidewalk_rect', (xMin + xMax) / 2, (zMin + zMax) / 2, 0, {
        w: xMax - xMin,
        d: zMax - zMin,
        variant: isInner ? 1 : 0,
      });
    });
  });

  // Outer Perimeter Belt Sidewalks (framing the ±232.5 ring road on all 4 sides)
  xRanges.forEach(([xMin, xMax]) => {
    push('sidewalk_rect', (xMin + xMax) / 2, -245, 0, { w: xMax - xMin, d: 16, variant: 0 });
    push('sidewalk_rect', (xMin + xMax) / 2, 245, 0, { w: xMax - xMin, d: 16, variant: 0 });
  });
  zRanges.forEach(([zMin, zMax]) => {
    push('sidewalk_rect', -245, (zMin + zMax) / 2, 0, { w: 16, d: zMax - zMin, variant: 0 });
    push('sidewalk_rect', 245, (zMin + zMax) / 2, 0, { w: 16, d: zMax - zMin, variant: 0 });
  });

  // 4. Zebra Crosswalks & Manholes
  [
    [0, -14.5, 0, 10, 2.6],
    [0, 14.5, 0, 10, 2.6],
    [-14.5, 0, Math.PI / 2, 10, 2.6],
    [14.5, 0, Math.PI / 2, 10, 2.6],
    [0, -41.5, 0, 10, 2.4],
    [0, -54.5, 0, 10, 2.4],
    [0, 41.5, 0, 10, 2.4],
    [0, 54.5, 0, 10, 2.4],
    [-41.5, 0, Math.PI / 2, 10, 2.4],
    [-54.5, 0, Math.PI / 2, 10, 2.4],
    [41.5, 0, Math.PI / 2, 10, 2.4],
    [54.5, 0, Math.PI / 2, 10, 2.4],
    [-48, -41.5, 0, 8.6, 2.2],
    [48, -41.5, 0, 8.6, 2.2],
    [-48, 41.5, 0, 8.6, 2.2],
    [48, 41.5, 0, 8.6, 2.2],
    [0, -90, 0, 10, 2.4],
    [0, 90, 0, 10, 2.4],
    [-90, 0, Math.PI / 2, 10, 2.4],
    [90, 0, Math.PI / 2, 10, 2.4],
    [0, -181, 0, 10, 2.4],
    [0, 181, 0, 10, 2.4],
    [-181, 0, Math.PI / 2, 10, 2.4],
    [181, 0, Math.PI / 2, 10, 2.4],
  ].forEach(([cx, cz, r, w, d]) => {
    push('crosswalk', cx, cz, r, { w, d });
  });

  [
    [2.5, -24],
    [-2.5, 24],
    [24, 2.5],
    [-24, -2.5],
    [46, -24],
    [-46, 24],
    [24, -46],
    [-24, 46],
    [96, -24],
    [-96, 24],
    [24, 96],
    [-24, -96],
    [187, -24],
    [-187, 24],
    [24, 187],
    [-24, -187],
  ].forEach(([mx, mz]) => push('manhole', mx, mz, 0));

  // 5. Highway Overpasses & Skyline Ferris Wheels
  push('overpass', 0, -48, 0);
  push('overpass', 0, 187, 0);
  push('ferris_wheel', -72, -244, 0);
  push('ferris_wheel', 164, 244, 0);

  // 6. Inner Core Districts (All doors oriented outward toward fronting avenues)
  // NE Inner Block: Biohazard Ruined Skyscraper & Civic District
  push('corner_shop', 15, -34, Math.PI, { variant: 0 });
  push('skyscraper', 34, -34, Math.PI, { floors: 5, variant: 0 });
  push('skyscraper', 15, -17, -Math.PI / 2, { floors: 6, variant: 1 });
  push('supermarket', 34, -14, 0);

  // NW Inner Block: Mossy Ruined Skyscraper & Financial District
  push('skyscraper', -34, -34, Math.PI, { floors: 5, variant: 1 });
  push('building_office', -15, -34, Math.PI, { floors: 4 });
  push('building_office', -35, -14, 0, { floors: 4 });
  push('skyscraper', -15, -17, Math.PI / 2, { floors: 6, variant: 0 });

  // SW Inner Block: Historic Residential & Watchtower Courtyard
  push('house_2', -14, 15, Math.PI / 2, { variant: 0 });
  push('house_ruined', -34, 14, Math.PI);
  push('building_apt', -34, 34, 0, { floors: 3, variant: 1 });
  push('corner_shop', -15, 35, 0, { variant: 0 });
  push('watchtower', -24.5, 24, 0);

  // SE Inner Block: Cathedral & Central Hospital District
  push('church', 17, 17, -Math.PI / 2);
  push('house_2', 35, 14, Math.PI, { variant: 0 });
  push('building_apt', 15, 35, 0, { floors: 3, variant: 2 });
  push('hospital', 34, 34, 0);

  // 7. Mid-Ring Blocks (4 street-facing buildings per block)
  push('corner_shop', 62, -34, Math.PI, { variant: 1 });
  push('skyscraper', 82, -34, Math.PI, { floors: 5, variant: 0 });
  push('building_office', 62, -16, -Math.PI / 2, { floors: 4 });
  push('house_2', 82, -14, 0, { variant: 3 });

  push('skyscraper', 62, -84, Math.PI, { floors: 6, variant: 0 });
  push('building_apt', 82, -84, Math.PI, { floors: 4, variant: 1 });
  push('building_office', 62, -60, 0, { floors: 3 });
  push('house_1', 82, -60, 0, { variant: 2 });

  push('house_2', 62, 14, Math.PI, { variant: 2 });
  push('house_ruined', 82, 14, Math.PI);
  push('building_apt', 62, 34, 0, { floors: 4, variant: 0 });
  push('corner_shop', 82, 34, 0, { variant: 0 });

  push('building_apt', -82, -34, Math.PI, { floors: 4, variant: 2 });
  push('building_office', -62, -34, Math.PI, { floors: 4 });
  push('house_2', -82, -14, 0, { variant: 1 });
  push('skyscraper', -62, -17, Math.PI / 2, { floors: 6, variant: 0 });

  push('building_office', -82, -84, Math.PI, { floors: 4 });
  push('skyscraper', -62, -84, Math.PI, { floors: 6, variant: 1 });
  push('corner_shop', -82, -60, 0, { variant: 0 });
  push('building_apt', -62, -60, 0, { floors: 3, variant: 2 });

  push('house_2', -82, 13, Math.PI, { variant: 1 });
  push('house_1', -62, 13, Math.PI, { variant: 3 });
  push('building_apt', -82, 34, 0, { floors: 3, variant: 2 });
  push('police_station', -62, 32, Math.PI / 2);

  push('building_apt', -34, -84, Math.PI, { floors: 4, variant: 1 });
  push('skyscraper', -15, -84, Math.PI, { floors: 5, variant: 0 });
  push('house_2', -35, -60, 0, { variant: 1 });
  push('corner_shop', -22, -60, 0, { variant: 0 });
  push('metro_entrance', -12, -60, 0);

  push('skyscraper', 15, -84, Math.PI, { floors: 6, variant: 0 });
  push('construction_site', 34, -84, Math.PI);
  push('building_office', 15, -60, 0, { floors: 3 });
  push('building_apt', 34, -60, 0, { floors: 3, variant: 4 });

  push('skybridge', 0, -17, 0, { w: 17 });
  push('skybridge', 0, -84, 0, { w: 17 });

  push('house_1', -83, 60, Math.PI, { variant: 1 });
  push('corner_shop', -82, 83, 0, { variant: 1 });
  push('watchtower', -64, 72, 0);
  push('bench', -72, 62, 0);
  push('bench', -72, 82, Math.PI);
  push('bench', -57, 72, -Math.PI / 2);
  push('tree_oak', -72, 72, 0);
  push('tree_pine', -58, 60, 0);
  push('tree_pine', -58, 84, 0);
  push('bush', -68, 65, 0);
  push('bush', -68, 79, 0);

  push('gas_station', -34, 61, Math.PI);
  push('house_1', -14, 60, Math.PI, { variant: 2 });
  push('building_office', -34, 83, 0, { floors: 3 });
  push('metro_entrance', -12, 83, Math.PI);

  push('building_apt', 15, 61, Math.PI, { floors: 4, variant: 3 });
  push('house_2', 34, 61, Math.PI, { variant: 4 });
  push('building_apt', 15, 83, 0, { floors: 3, variant: 1 });
  push('house_ruined', 34, 83, 0);

  push('corner_shop', 62, 60, Math.PI, { variant: 0 });
  push('skyscraper', 82, 61, Math.PI, { floors: 5, variant: 0 });
  push('house_2', 63, 83, 0, { variant: 1 });
  push('building_office', 82, 83, 0, { floors: 4 });

  // 7B. Mid-Outer Ring Districts (centers at ±118.75)
  push('skyscraper', -128, -128, Math.PI, { floors: 5, variant: 1 });
  push('building_apt', -109, -128, Math.PI, { floors: 3, variant: 0 });
  push('house_2', -128, -109, 0, { variant: 2 });
  push('corner_shop', -109, -109, 0, { variant: 1 });

  push('skyscraper', -82, -128, Math.PI, { floors: 6, variant: 0 });
  push('building_office', -62, -128, Math.PI, { floors: 4 });
  push('house_1', -82, -109, 0, { variant: 0 });
  push('house_ruined', -62, -109, 0);

  push('house_1', -34, -109, 0, { variant: 0 });
  push('house_2', -15, -109, 0, { variant: 2 });
  push('building_apt', -34, -128, Math.PI, { floors: 4, variant: 2 });
  push('skyscraper', -15, -128, Math.PI, { floors: 5, variant: 0 });

  push('building_apt', 15, -109, 0, { floors: 3, variant: 1 });
  push('gas_station', 34, -109, 0);
  push('skyscraper', 15, -128, Math.PI, { floors: 6, variant: 1 });
  push('building_office', 34, -128, Math.PI, { floors: 4 });

  push('house_ruined', 62, -109, 0);
  push('corner_shop', 82, -109, 0, { variant: 1 });
  push('skyscraper', 62, -128, Math.PI, { floors: 5, variant: 0 });
  push('construction_site', 82, -128, Math.PI);

  push('police_station', 109, -110, 0);
  push('skyscraper', 128, -128, Math.PI, { floors: 5, variant: 0 });
  push('house_2', 109, -128, Math.PI, { variant: 1 });
  push('building_apt', 128, -109, 0, { floors: 3, variant: 3 });

  push('house_2', -128, 109, Math.PI, { variant: 0 });
  push('skyscraper', -109, 109, Math.PI, { floors: 5, variant: 0 });
  push('house_1', -128, 128, 0, { variant: 2 });
  push('corner_shop', -109, 128, 0, { variant: 0 });

  push('building_apt', -82, 109, Math.PI, { floors: 3, variant: 0 });
  push('house_1', -62, 109, Math.PI, { variant: 3 });
  push('skyscraper', -82, 128, 0, { floors: 5, variant: 1 });
  push('house_2', -62, 128, 0, { variant: 1 });

  push('house_2', -35, 109, Math.PI, { variant: 0 });
  push('crashed_heli', -20, 111, 0.45);
  push('building_apt', -34, 128, 0, { floors: 4, variant: 1 });
  push('house_ruined', -15, 128, 0);

  push('military_camp', 14, 110, Math.PI);
  push('watchtower', 27, 110, 0);
  push('hospital', 33, 128, 0);
  push('skyscraper', 15, 128, 0, { floors: 5, variant: 0 });

  push('construction_site', 64, 110, Math.PI);
  push('house_ruined', 84, 109, Math.PI);
  push('building_office', 62, 128, 0, { floors: 4 });
  push('skyscraper', 82, 128, 0, { floors: 5, variant: 1 });

  push('supermarket', 110, 110, Math.PI);
  push('house_2', 128, 109, Math.PI, { variant: 4 });
  push('building_apt', 110, 128, 0, { floors: 4, variant: 2 });
  push('skyscraper', 128, 128, 0, { floors: 6, variant: 0 });

  push('house_ruined', -109, -82, Math.PI / 2);
  push('building_apt', -109, -62, Math.PI / 2, { floors: 3, variant: 2 });
  push('skyscraper', -128, -82, -Math.PI / 2, { floors: 5, variant: 0 });
  push('building_office', -128, -62, -Math.PI / 2, { floors: 4 });

  push('house_1', -109, -34, Math.PI / 2, { variant: 1 });
  push('house_2', -109, -14, Math.PI / 2, { variant: 3 });
  push('skyscraper', -128, -34, -Math.PI / 2, { floors: 6, variant: 0 });
  push('building_apt', -128, -14, -Math.PI / 2, { floors: 3, variant: 0 });

  push('supermarket', -110, 24, Math.PI / 2);
  push('corner_shop', -128, 14, -Math.PI / 2, { variant: 1 });
  push('house_2', -128, 34, -Math.PI / 2, { variant: 2 });

  push('house_1', -109, 62, Math.PI / 2, { variant: 0 });
  push('house_2', -109, 82, Math.PI / 2, { variant: 2 });
  push('skyscraper', -128, 62, -Math.PI / 2, { floors: 5, variant: 1 });
  push('gas_station', -128, 82, -Math.PI / 2);

  push('building_office', 109, -82, -Math.PI / 2, { floors: 4 });
  push('house_2', 109, -62, -Math.PI / 2, { variant: 1 });
  push('skyscraper', 128, -82, Math.PI / 2, { floors: 6, variant: 0 });
  push('building_apt', 128, -62, Math.PI / 2, { floors: 4, variant: 1 });

  push('building_apt', 109, -34, -Math.PI / 2, { floors: 4, variant: 0 });
  push('house_1', 109, -14, -Math.PI / 2, { variant: 2 });
  push('skyscraper', 128, -34, Math.PI / 2, { floors: 6, variant: 1 });
  push('metro_entrance', 128, -14, Math.PI / 2);

  push('corner_shop', 109, 15, -Math.PI / 2, { variant: 0 });
  push('house_2', 109, 34, -Math.PI / 2, { variant: 4 });
  push('church', 128, 22, Math.PI / 2);

  push('military_camp', 110, 72, -Math.PI / 2);
  push('skyscraper', 128, 62, Math.PI / 2, { floors: 5, variant: 0 });
  push('house_ruined', 128, 84, Math.PI / 2);

  push('crashed_heli', -48, -72, -0.55);

  // 7C. 64 Expanded Outer-Ring City Blocks (xi or zi in {0, 1, 8, 9}, spanning ±146..±228)
  const outerSpecials = new Map<string, string>([
    ['0,2', 'park'],
    ['1,5', 'hospital'],
    ['5,1', 'police'],
    ['8,4', 'supermarket'],
    ['9,7', 'military'],
    ['2,9', 'church'],
    ['7,0', 'gas'],
    ['4,8', 'construction'],
    ['1,1', 'ruins'],
    ['8,8', 'park'],
    ['8,1', 'hospital'],
    ['1,8', 'police'],
    ['9,2', 'gas'],
    ['0,7', 'construction'],
    ['3,9', 'supermarket'],
    ['6,0', 'military'],
  ]);
  xRanges.forEach(([xMin, xMax], xi) => {
    zRanges.forEach(([zMin, zMax], zi) => {
      if (xi >= 2 && xi <= 7 && zi >= 2 && zi <= 7) return;
      const cx = (xMin + xMax) * 0.5;
      const cz = (zMin + zMax) * 0.5;
      const h = hashPos(xi * 17.3 + 3.1, zi * 29.7 + 7.4);
      const role = outerSpecials.get(`${xi},${zi}`);
      const isEdge = xi === 0 || xi === 9 || zi === 0 || zi === 9;

      if (role === 'park') {
        push('watchtower', cx - 6, cz, 0);
        push('bench', cx + 4, cz - 8, 0);
        push('bench', cx + 4, cz + 8, Math.PI);
        push('tree_oak', cx - 10, cz - 10, 0);
        push('tree_pine', cx + 10, cz - 10, 0);
        push('tree_oak', cx + 10, cz + 10, 0);
        push('tree_pine', cx - 10, cz + 10, 0);
        push('bush', cx + 3, cz, 0);
        push('campfire', cx + 8, cz + 2, 0);
      } else if (role === 'hospital') {
        push('hospital', cx - 7, cz - 8, Math.PI);
        push('van_white', cx + 10, cz - 11, Math.PI / 2);
        push('building_apt', cx + 9, cz + 9, 0, { floors: 3, variant: 1 });
        push('corner_shop', cx - 9, cz + 9, 0, { variant: 0 });
      } else if (role === 'police') {
        push('police_station', cx - 7, cz + 7, 0);
        push('car_police', cx + 10, cz + 7, 0);
        push('house_2', cx - 9, cz - 9, Math.PI, { variant: 2 });
        push('building_office', cx + 9, cz - 9, Math.PI, { floors: 4 });
      } else if (role === 'supermarket') {
        push('supermarket', cx + 7, cz - 8, Math.PI);
        push('corner_shop', cx - 9, cz + 9, 0, { variant: 1 });
        push('building_apt', cx + 9, cz + 9, 0, { floors: 3, variant: 2 });
        push('loot_crate', cx - 8, cz - 8, 0);
      } else if (role === 'military') {
        push('military_camp', cx - 7, cz + 7, 0);
        push('watchtower', cx + 9, cz - 8, 0);
        push('house_ruined', cx - 9, cz - 9, Math.PI);
        push('explosive_barrel', cx + 11, cz + 8, 0);
      } else if (role === 'church') {
        push('church', cx - 6, cz - 2, -Math.PI / 2);
        push('house_2', cx + 9, cz - 9, Math.PI, { variant: 1 });
        push('house_1', cx + 9, cz + 9, 0, { variant: 2 });
      } else if (role === 'gas') {
        push('gas_station', cx - 7, cz - 8, Math.PI);
        push('car_red', cx + 9, cz - 8, Math.PI / 2);
        push('building_apt', cx + 9, cz + 9, 0, { floors: 3, variant: 0 });
        push('explosive_barrel', cx + 11, cz - 2, 0);
      } else if (role === 'construction') {
        push('construction_site', cx - 6, cz - 7, Math.PI);
        push('building_apt', cx - 9, cz + 9, 0, { floors: 3, variant: 3 });
        push('dumpster', cx + 10, cz + 9, 0);
      } else if (role === 'ruins') {
        push('house_ruined', cx - 9, cz - 9, Math.PI);
        push('skyscraper', cx + 9, cz - 9, Math.PI, { floors: 5, variant: 1 });
        push('house_ruined', cx - 9, cz + 9, 0);
        push('crashed_heli', cx + 7, cz + 7, 0.5);
        push('fire_barrel', cx, cz, 0);
      } else {
        const slots = [
          { sx: cx - 9.5, sz: cz - 9.5, rot: Math.PI },
          { sx: cx + 9.5, sz: cz - 9.5, rot: Math.PI },
          { sx: cx - 9.5, sz: cz + 9.5, rot: 0 },
          { sx: cx + 9.5, sz: cz + 9.5, rot: 0 },
        ];
        slots.forEach((s, si) => {
          const sh = hashPos(s.sx * 0.7, s.sz * 1.1);
          if (isEdge) {
            const kind: MapItemType =
              sh < 0.28 ? 'house_1' : sh < 0.54 ? 'house_2' : sh < 0.74 ? 'house_ruined' : sh < 0.90 ? 'building_apt' : 'corner_shop';
            push(kind, s.sx, s.sz, s.rot, { floors: 3, variant: (xi + zi + si) % 5 });
          } else {
            const kind: MapItemType =
              sh < 0.28 ? 'skyscraper' : sh < 0.52 ? 'building_office' : sh < 0.74 ? 'building_apt' : sh < 0.88 ? 'corner_shop' : 'house_2';
            push(kind, s.sx, s.sz, s.rot, {
              floors: kind === 'skyscraper' ? 5 + (si % 2) : 3 + (si % 2),
              variant: (xi + zi + si) % 5,
            });
          }
        });
        if (h > 0.62) push(h > 0.82 ? 'tree_pine' : 'tree_oak', cx, cz, 0);
        if (h < 0.24) push('fire_barrel', cx, cz, 0);
      }
    });
  });

  // 8. Street Signs, Traffic Lights, Sandbag Checkpoints, Fences & Road Barriers
  push('sign_stop', -6.8, -13.8, 0);
  push('sign_stop', 6.8, 13.8, Math.PI);
  push('sign_stop', -42.5, -6.8, Math.PI / 2);
  push('sign_stop', 42.5, 6.8, -Math.PI / 2);
  push('sign_warning', 6.8, -42.5, 0);
  push('sign_warning', -6.8, 42.5, Math.PI);
  push('sign_stop', -42.5, -42.5, Math.PI / 4);
  push('sign_warning', 42.5, 42.5, -Math.PI / 4);
  push('sign_highway', 6.2, -42.5, 0);
  push('sign_highway', -6.2, -181, 0);
  push('sign_stop', -90.5, -6.8, Math.PI / 2);
  push('sign_stop', 90.5, 6.8, -Math.PI / 2);

  push('traffic_light', -6.6, -6.6, 0);
  push('traffic_light', 6.6, 6.6, Math.PI);
  push('traffic_light', -6.6, -42.5, 0);
  push('traffic_light', 6.6, 42.5, Math.PI);
  push('traffic_light', -6.6, 90.5, 0);
  push('traffic_light', 6.6, -90.5, Math.PI);
  push('traffic_light', -6.6, -181, 0);
  push('traffic_light', 6.6, 181, Math.PI);

  [
    [-3.5, 40, 0],
    [3.5, 40, 0],
    [40, -3.5, Math.PI / 2],
    [-40, 3.5, Math.PI / 2],
    [-3.5, 92, 0],
    [3.5, 92, 0],
    [92, -3.5, Math.PI / 2],
    [-92, 3.5, Math.PI / 2],
    [-3.5, 181, 0],
    [181, -3.5, Math.PI / 2],
  ].forEach(([sx, sz, sr]) => push('sandbag_wall', sx, sz, sr));

  [
    [8.2, -26, -Math.PI / 2],
    [-8.2, 26, Math.PI / 2],
    [26, 8.2, Math.PI],
    [-26, -8.2, 0],
    [54.5, -24, -Math.PI / 2],
    [-54.5, 24, Math.PI / 2],
    [102, -24, -Math.PI / 2],
    [-102, 24, Math.PI / 2],
    [193, -24, -Math.PI / 2],
    [-193, 24, Math.PI / 2],
  ].forEach(([bx, bz, br]) => push('bus_stop', bx, bz, br));

  [
    [11, 11, Math.PI],
    [-11, -11, 0],
    [16, -40.5, Math.PI],
    [-16, 40.5, 0],
  ].forEach(([nx, nz, nr]) => push('newsstand', nx, nz, nr));

  [
    [7.5, -11, Math.PI / 2],
    [7.5, -17, Math.PI / 2],
    [7.5, -23, Math.PI / 2],
    [7.5, -29, Math.PI / 2],
    [-7.5, -17, Math.PI / 2],
    [-7.5, -23, Math.PI / 2],
    [-7.5, -29, Math.PI / 2],
    [17, 7.5, 0],
    [23, 7.5, 0],
    [29, 7.5, 0],
    [-17, 7.5, 0],
    [-23, 7.5, 0],
    [-29, 7.5, 0],
  ].forEach(([fx, fz, fr]) => push('chain_fence', fx, fz, fr));

  [
    [-3.5, -34],
    [-0.5, -34],
    [3.2, -34],
    [-3.5, 36],
    [3.5, 36],
    [22, -4.5],
    [25, -4.5],
    [-22, 4.5],
    [-25, 4.5],
    [-48, -32],
    [48, 32],
    [96, -32],
    [-96, 32],
    [-187, -32],
    [187, 32],
  ].forEach(([bx, bz]) => push('barrier', bx, bz, 0));

  // 9. Abandoned Vehicles & Burning Wreck Pile-Ups
  push('wreck_pile', 0, 26, 0.2);
  push('wreck_pile', 48, -14, Math.PI / 2 + 0.1);
  push('wreck_pile', -24, -48, 0.15);
  push('wreck_pile', 24, 48, -0.2);
  push('wreck_pile', -96, -24, 0.25);
  push('wreck_pile', 187, -26, 0.18);
  push('wreck_pile', -187, 68, -0.22);

  push('school_bus', -3.9, -11.5, 0.12);
  push('school_bus', 24, -48, Math.PI / 2);
  push('school_bus', -72, 48, Math.PI / 2);
  push('school_bus', 72, -96, Math.PI / 2);
  push('school_bus', -164, -187, Math.PI / 2);
  push('school_bus', 187, 118, 0.08);

  push('car_red', 4.1, -13.5, Math.PI / 2 - 0.16);
  push('car_red', -3.5, 32, Math.PI);
  push('car_yellow', 28, -3.5, Math.PI / 2);
  push('car_blue', -32, 3.5, -Math.PI / 2);
  push('car_silver', 45.5, -26, 0);
  push('car_red', 12, -70.8, Math.PI / 2);
  push('car_police', -2.8, -39, 0.18);
  push('car_police', 48.5, 18, -0.15);
  push('car_silver', -48.5, -26, Math.PI - 0.1);
  push('car_yellow', -18, -48.5, Math.PI / 2 + 0.12);
  push('car_red', 18, 48.5, -Math.PI / 2);
  push('car_blue', -68, -2.8, Math.PI / 2);
  push('car_silver', 70, 3.2, -Math.PI / 2);
  push('car_yellow', 2.8, 66, 0.08);
  push('car_police', 96, 18, 0.1);
  push('car_red', -116, -2.5, Math.PI / 2);
  push('car_blue', 116, 2.5, -Math.PI / 2);
  push('car_yellow', 2.8, -116, 0.06);
  push('car_silver', -2.8, 116, Math.PI);
  push('car_red', -168, -2.5, Math.PI / 2);
  push('car_police', 187, -74, 0.1);
  push('car_yellow', 2.8, -210, 0.08);
  push('car_blue', -2.8, 210, Math.PI);
  push('car_silver', 212, 3.0, -Math.PI / 2);
  push('van_white', -3.2, -62, 0);
  push('van_white', -48.5, 16, Math.PI);
  push('van_white', 36, -24, Math.PI / 2);
  push('van_white', 96, -64, 0.12);
  push('van_white', -187, -118, 0.15);
  push('van_white', 120, 187, Math.PI / 2);

  // 10. Fire Barrels, Trees & Bushes
  push('fire_barrel', -5.4, 3.8, 0);
  push('fire_barrel', -7.2, -2.5, 0);
  push('fire_barrel', -6.8, -17.5, 0);
  push('fire_barrel', 8.5, 11.5, 0);
  push('fire_barrel', -13.5, 13.5, 0);
  push('fire_barrel', 43, -43, 0);
  push('fire_barrel', -43, 43, 0);
  push('fire_barrel', 5.8, 92, 0);
  push('fire_barrel', -92, -43, 0);
  push('fire_barrel', 92, 43, 0);
  push('fire_barrel', 182, -43, 0);
  push('fire_barrel', -182, 43, 0);
  push('fire_barrel', -43, -182, 0);
  push('fire_barrel', 43, 182, 0);

  [
    [-8, -22],
    [8, -22],
    [-8, 22],
    [8, 22],
    [-22, -8],
    [22, -8],
    [-22, 8],
    [22, 8],
    [-40, 26],
    [40, -26],
    [-56, 32],
    [56, -32],
    [-103, 18],
    [103, -18],
    [-194, -22],
    [194, 22],
  ].forEach(([bx, bz]) => push('bush', bx, bz, 0));

  [
    [-8.8, -5.5, 'tree_oak'],
    [-12, -12, 'tree_oak'],
    [12, -12, 'tree_oak'],
    [-12, 12, 'tree_dead'],
    [12, 12, 'tree_oak'],
    [-26, -8, 'tree_oak'],
    [26, 8, 'tree_oak'],
    [-8, 30, 'tree_pine'],
    [8, -30, 'tree_oak'],
    [-40, 8, 'tree_oak'],
    [40, -8, 'tree_pine'],
    [-56, -40, 'tree_oak'],
    [56, 40, 'tree_oak'],
    [-242, -242, 'tree_pine'],
    [242, -242, 'tree_oak'],
    [-242, 242, 'tree_oak'],
    [242, 242, 'tree_pine'],
    [-50, -244, 'tree_dead'],
    [50, 244, 'tree_pine'],
    [-4, -244, 'tree_oak'],
    [50, -244, 'tree_pine'],
    [-244, 0, 'tree_oak'],
    [244, 0, 'tree_pine'],
    [-244, -120, 'tree_dead'],
    [244, 120, 'tree_oak'],
  ].forEach(([tx, tz, kind]) => push(kind as MapItemType, tx as number, tz as number, 0));

  // 11. Outskirts Highway Approaches, Military Checkpoints, Quarantine Zone, Forest Cabins & Watchtowers
  push('asphalt_rect', 0, -267, 0, { w: 12, d: 28, variant: 1 });
  push('asphalt_rect', 0, 267, 0, { w: 12, d: 28, variant: 1 });
  push('asphalt_rect', -267, 0, 0, { w: 28, d: 12, variant: 2 });
  push('asphalt_rect', 267, 0, 0, { w: 28, d: 12, variant: 2 });
  push('military_checkpoint', 0, -265, 0);
  push('military_checkpoint', 0, 265, Math.PI);
  push('military_checkpoint', -265, 0, Math.PI / 2);
  push('military_checkpoint', 265, 0, -Math.PI / 2);

  // Biohazard Quarantine Compound (East Outskirts)
  push('quarantine_zone', 286, -96, -Math.PI / 2);

  // 6 Survivor Cabins in Expanded Undulating Forest Clearings
  const forestClusters = [
    { cx: -312, cz: -210, rot: 0.3 },
    { cx: -308, cz: 224, rot: 2.7 },
    { cx: 304, cz: -218, rot: -0.4 },
    { cx: 294, cz: 212, rot: -2.6 },
    { cx: -148, cz: -310, rot: 0.15 },
    { cx: 156, cz: 314, rot: 3.0 },
  ];
  forestClusters.forEach(({ cx, cz, rot }) => {
    push('cabin_forest', cx, cz, rot);
    push('campfire', cx + (cx < 0 ? 7 : -7), cz, 0);
    [
      [-10, -10, 'tree_pine'],
      [10, -10, 'tree_oak'],
      [-11, 9, 'tree_pine'],
      [9, 10, 'tree_pine'],
      [0, -13, 'tree_oak'],
      [0, 13, 'tree_dead'],
      [-6, -4, 'bush'],
      [6, 5, 'bush'],
    ].forEach(([ox, oz, kind]) => {
      push(kind as MapItemType, cx + (ox as number), cz + (oz as number), 0);
    });
  });

  // 6 Forest Watchtowers (Postos de Vigia Florestal) overlooking ridges, valleys & creeks
  const rangerPosts: Array<[number, number, number]> = [
    [-298, -424, 0.35],
    [242, -432, -0.45],
    [428, -98, -Math.PI / 2],
    [-432, 146, Math.PI / 2 + 0.25],
    [268, 344, -2.4],
    [-248, -286, 0.6],
  ];
  rangerPosts.forEach(([rx, rz, rrot]) => {
    push('ranger_post', rx, rz, rrot);
    push('campfire', rx + (rx < 0 ? 6.5 : -6.5), rz + 4.5, 0);
  });

  // Forest Campsites in scenic clearings & creek overlooks
  const forestCampsites: Array<[number, number, number]> = [
    [-112, -318, 0.4],
    [128, -326, -0.7],
    [-330, -310, 1.1],
    [326, -324, -1.3],
    [328, -110, -1.6],
    [322, 118, 2.2],
    [-326, -92, 0.8],
    [-322, 118, -0.5],
    [-148, 336, 0.2],
    [164, 342, -0.9],
  ];
  forestCampsites.forEach(([cx, cz, crot]) => {
    push('campsite_forest', cx, cz, crot);
  });

  // Trail Signposts at major forest paths & bridge approaches
  const trailSigns: Array<[number, number, number]> = [
    [5.5, -278, 0.25],
    [-204, -282, -0.2],
    [204, -282, 0.3],
    [282, -6, 1.45],
    [-282, 6, -1.5],
    [6, 282, 3.05],
    [-294, -168, 0.8],
    [304, -176, -1.1],
    [306, 174, -2.1],
    [-312, 186, 2.4],
  ];
  trailSigns.forEach(([sx, sz, srot]) => {
    push('trail_sign', sx, sz, srot);
  });

  // Abandoned vehicles bogged down along forest trails & clearings
  const forestWrecks: Array<[MapItemType, number, number, number]> = [
    ['car_red', -198, -304, 0.65],
    ['van_white', 216, -296, -0.5],
    ['car_silver', 298, -12, 1.38],
    ['car_blue', -296, 14, -1.42],
    ['car_red', 14, 312, 2.85],
    ['van_white', 318, -264, -0.8],
  ];
  forestWrecks.forEach(([wt, wx, wz, wrot]) => {
    push(wt, wx, wz, wrot);
  });

  // Vast Dense Redwood Sequoia Forest (tripled undulating forest out to ±486, tighter 13m spacing)
  for (let gx = -480; gx <= 480; gx += 13) {
    for (let gz = -480; gz <= 480; gz += 13) {
      const inCity = Math.abs(gx) < 262 && Math.abs(gz) < 262;
      const inApproachRoad =
        (Math.abs(gx) < 15 && Math.abs(gz) < 292) ||
        (Math.abs(gz) < 15 && Math.abs(gx) < 292);
      const nearPoi =
        forestClusters.some((c) => Math.hypot(gx - c.cx, gz - c.cz) < 15) ||
        rangerPosts.some(([rx, rz]) => Math.hypot(gx - rx, gz - rz) < 14) ||
        forestCampsites.some(([cx, cz]) => Math.hypot(gx - cx, gz - cz) < 10) ||
        forestWrecks.some(([, wx, wz]) => Math.hypot(gx - wx, gz - wz) < 8) ||
        Math.hypot(gx - 286, gz + 96) < 20;
      if (inCity || inApproachRoad || nearPoi) continue;

      const jx = gx + (hashPos(gx, gz) - 0.5) * 9.5;
      const jz = gz + (hashPos(gz + 17, gx) - 0.5) * 9.5;
      if (Math.abs(jx) > 486 || Math.abs(jz) > 486) continue;
      if (isNearForestCreek(jx, jz, 10.2)) continue;

      const r = hashPos(jx * 1.3, jz * 0.9);
      const deepWoods = jz < -266 || Math.abs(jx) > 282;
      if (deepWoods) {
        if (r < 0.34) push('tree_sequoia', Math.round(jx), Math.round(jz), 0);
        else if (r < 0.56) push('tree_pine', Math.round(jx), Math.round(jz), 0);
        else if (r < 0.67) push('tree_oak', Math.round(jx), Math.round(jz), 0);
        else if (r < 0.77) push('tall_grass', Math.round(jx), Math.round(jz), 0);
        else if (r < 0.85) push('bush', Math.round(jx), Math.round(jz), 0);
        else if (r < 0.91) push('tree_stump', Math.round(jx), Math.round(jz), r * Math.PI);
        else if (r < 0.96) push('boulder', Math.round(jx), Math.round(jz), r * Math.PI);
        else push('fallen_log', Math.round(jx), Math.round(jz), r * Math.PI);
      } else if (r < 0.48) {
        push(r < 0.19 ? 'tree_sequoia' : r < 0.35 ? 'tree_pine' : 'tree_oak', Math.round(jx), Math.round(jz), 0);
      } else if (r < 0.72) {
        push('tall_grass', Math.round(jx), Math.round(jz), 0);
      } else if (r < 0.83) {
        push('bush', Math.round(jx), Math.round(jz), 0);
      } else if (r < 0.90) {
        push('tree_stump', Math.round(jx), Math.round(jz), r * Math.PI);
      } else if (r < 0.95) {
        push('boulder', Math.round(jx), Math.round(jz), r * Math.PI);
      } else {
        push('fallen_log', Math.round(jx), Math.round(jz), r * Math.PI);
      }
    }
  }

  // Extra dense tall grass glades & understory ferns across clearings and hills
  [
    [-190, -296], [-86, -298], [72, -294], [186, -298], [-318, -292], [-418, -320],
    [282, -310], [412, -228], [418, -36], [308, 64], [-318, 36], [-424, -76],
    [-212, 314], [96, 338], [348, 286], [-392, 344], [-140, -370], [120, -395],
    [-410, -210], [405, 195], [-260, 385], [220, 395],
  ].forEach(([tx, tz]) => {
    if (!isNearForestCreek(tx, tz, 7.5)) {
      push('tall_grass', tx, tz, 0);
    }
  });

  // Safehouse Rest Campfires in city shelters
  push('campfire', -24.5, 19, 0);
  push('campfire', -64, 78, 0);
  push('campfire', 18, 103, 0);

  // Strategic Explosive Red Barrels near zombie choke points, checkpoints & fuel stations
  [
    [-4.5, -31],
    [14, -4.5],
    [-31, 67],
    [45, -18],
    [272, -96],
    [3.5, -256],
    [-3.5, 256],
    [-256, 3.5],
    [256, -3.5],
    [-64, 38],
  ].forEach(([bx, bz]) => push('explosive_barrel', bx, bz, 0));

  return items;
}

export function generateProceduralCityItems(seed: number): PlacedMapItem[] {
  configureProceduralTerrain(seed);
  const rng = createSeededRng(seed);
  const items: PlacedMapItem[] = [];
  let seq = 1;
  const uid = () => `proc_${seed.toString(36)}_${seq++}`;
  const push = (
    type: MapItemType,
    x: number,
    z: number,
    rotY = 0,
    extra?: Partial<PlacedMapItem>
  ) => {
    items.push({ id: uid(), type, x, z, rotY, ...extra });
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const rand = (min: number, max: number) => min + rng() * (max - min);

  // Spatial exclusion footprints so roads, buildings, plazas, trails & trees NEVER overlap
  interface Rect2D {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }
  const roadRects: Rect2D[] = [];
  const buildingRects: Rect2D[] = [];
  const trailSegments: Array<{ x0: number; z0: number; x1: number; z1: number; r: number }> = [];
  const plazaRect: Rect2D = { minX: -14.0, maxX: 14.0, minZ: -14.0, maxZ: 14.0 };

  const overlapsRect = (a: Rect2D, b: Rect2D, pad = 0): boolean =>
    a.maxX + pad > b.minX && a.minX - pad < b.maxX && a.maxZ + pad > b.minZ && a.minZ - pad < b.maxZ;

  const catalogMap = new Map(MAP_CATALOG.map((c) => [c.type, c]));

  const computeOrientedRect = (type: MapItemType, x: number, z: number, rotY: number, wOverride?: number, dOverride?: number): Rect2D => {
    const cat = catalogMap.get(type);
    const w = wOverride ?? cat?.w ?? 4;
    const d = dOverride ?? cat?.d ?? 4;
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const hw = (w * c + d * s) * 0.5;
    const hd = (w * s + d * c) * 0.5;
    return { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd };
  };

  const tryPushBuilding = (
    type: MapItemType,
    x: number,
    z: number,
    rotY: number,
    extra?: Partial<PlacedMapItem>,
    pad = 0.85
  ): boolean => {
    const rect = computeOrientedRect(type, x, z, rotY, extra?.w, extra?.d);
    if (overlapsRect(rect, plazaRect, pad)) return false;
    if (roadRects.some((r) => overlapsRect(rect, r, 0.35))) return false;
    if (buildingRects.some((b) => overlapsRect(rect, b, pad))) return false;
    buildingRects.push(rect);
    push(type, x, z, rotY, extra);
    return true;
  };

  const canPlaceTree = (x: number, z: number, radius = 3.2): boolean => {
    const rect: Rect2D = { minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius };
    if (overlapsRect(rect, plazaRect, 0.5)) return false;
    if (roadRects.some((r) => overlapsRect(rect, r, 0.8))) return false;
    if (buildingRects.some((b) => overlapsRect(rect, b, 0.8))) return false;
    if (isNearForestCreek(x, z, 11.5)) return false;
    for (let i = 0; i < trailSegments.length; i++) {
      const seg = trailSegments[i];
      const dx = seg.x1 - seg.x0;
      const dz = seg.z1 - seg.z0;
      const lenSq = dx * dx + dz * dz;
      const t = lenSq > 0.001 ? Math.max(0, Math.min(1, ((x - seg.x0) * dx + (z - seg.z0) * dz) / lenSq)) : 0;
      const px = seg.x0 + t * dx;
      const pz = seg.z0 + t * dz;
      if (Math.hypot(x - px, z - pz) < seg.r + radius * 0.65) return false;
    }
    return true;
  };

  // 1. Always keep central plaza & workbench-adjacent fire barrel open for safe spawning
  push('plaza_central', 0, 0, 0);
  push('fire_barrel', -7.2, -2.5, 0);

  // 2. Seamless Connected 13x13 Road Grid (12x12 = 144 Blocks of 44x44m, city boundary ±346)
  const xBands: Array<[number, number]> = [
    [-330, -320],
    [-276, -266],
    [-222, -212],
    [-168, -158],
    [-114, -104],
    [-60, -50],
    [-6, 6],
    [50, 60],
    [104, 114],
    [158, 168],
    [212, 222],
    [266, 276],
    [320, 330],
  ];
  const zBands: Array<[number, number]> = [
    [-330, -320],
    [-276, -266],
    [-222, -212],
    [-168, -158],
    [-114, -104],
    [-60, -50],
    [-6, 6],
    [50, 60],
    [104, 114],
    [158, 168],
    [212, 222],
    [266, 276],
    [320, 330],
  ];
  const intervals: Array<[number, number]> = [
    [-346, -330],
    [-320, -276],
    [-266, -222],
    [-212, -168],
    [-158, -114],
    [-104, -60],
    [-50, -6],
    [6, 50],
    [60, 104],
    [114, 158],
    [168, 212],
    [222, 266],
    [276, 320],
    [330, 346],
  ];

  const pushRoadRect = (rx0: number, rx1: number, rz0: number, rz1: number, variant: number) => {
    if (rx1 - rx0 < 0.5 || rz1 - rz0 < 0.5) return;
    roadRects.push({ minX: rx0, maxX: rx1, minZ: rz0, maxZ: rz1 });
    push('asphalt_rect', (rx0 + rx1) / 2, (rz0 + rz1) / 2, 0, {
      w: rx1 - rx0,
      d: rz1 - rz0,
      variant,
    });
  };

  // Intersections (skip (0,0) center plaza!)
  xBands.forEach(([x0, x1], xi) => {
    zBands.forEach(([z0, z1], zi) => {
      if (xi === 6 && zi === 6) return;
      pushRoadRect(x0, x1, z0, z1, 0);
    });
  });

  // N-S Road segments (split cleanly around central plaza ±13.1)
  xBands.forEach(([x0, x1], xi) => {
    intervals.forEach(([z0, z1], zi) => {
      if ((xi === 0 || xi === 12) && (zi === 0 || zi === 13)) return;
      const varId = xi >= 1 && xi <= 11 ? 1 : 0;
      if (xi === 6 && zi === 6) {
        pushRoadRect(x0, x1, z0, -13.1, varId);
      } else if (xi === 6 && zi === 7) {
        pushRoadRect(x0, x1, 13.1, z1, varId);
      } else {
        pushRoadRect(x0, x1, z0, z1, varId);
      }
    });
  });

  // E-W Road segments (split cleanly around central plaza ±13.1)
  zBands.forEach(([z0, z1], zi) => {
    intervals.forEach(([x0, x1], xi) => {
      if ((zi === 0 || zi === 12) && (xi === 0 || xi === 13)) return;
      const varId = zi >= 1 && zi <= 11 ? 2 : 0;
      if (zi === 6 && xi === 6) {
        pushRoadRect(x0, -13.1, z0, z1, varId);
      } else if (zi === 6 && xi === 7) {
        pushRoadRect(13.1, x1, z0, z1, varId);
      } else {
        pushRoadRect(x0, x1, z0, z1, varId);
      }
    });
  });

  // Crosswalks around Central Plaza & main avenues
  [
    [0, -14.5, 0, 12, 2.6],
    [0, 14.5, 0, 12, 2.6],
    [-14.5, 0, Math.PI / 2, 12, 2.6],
    [14.5, 0, Math.PI / 2, 12, 2.6],
    [0, -48.5, 0, 12, 2.4],
    [0, 48.5, 0, 12, 2.4],
    [-48.5, 0, Math.PI / 2, 12, 2.4],
    [48.5, 0, Math.PI / 2, 12, 2.4],
    [0, -102.5, 0, 12, 2.4],
    [0, 102.5, 0, 12, 2.4],
    [0, -210.5, 0, 12, 2.4],
    [0, 210.5, 0, 12, 2.4],
  ].forEach(([cx, cz, r, w, d]) => push('crosswalk', cx, cz, r, { w, d }));

  // Traffic lights & signs at intersections
  [
    [-6.6, -13.6, 0],
    [6.6, 13.6, Math.PI],
    [-6.6, -49.5, 0],
    [6.6, 49.5, Math.PI],
    [-6.6, -157.5, 0],
    [6.6, 157.5, Math.PI],
    [-6.6, -265.5, 0],
    [6.6, 265.5, Math.PI],
  ].forEach(([tx, tz, rot]) => push('traffic_light', tx, tz, rot));
  push('sign_stop', -6.8, -14.2, 0);
  push('sign_stop', 6.8, 14.2, Math.PI);
  push('sign_warning', 6.8, -49.5, 0);
  push('sign_warning', -6.8, 49.5, Math.PI);
  push('sign_highway', 6.2, pick([-49.5, 49.5, -210.5]), 0);

  // Overpass strictly aligned over a real 10m-wide road centerline (±109 or ±217) so it never slices through houses
  let ovAxisNS = false;
  let ovCoord = 109;
  if (rng() > 0.1) {
    ovCoord = pick([-109, 109, -217, 217]);
    ovAxisNS = rng() > 0.5;
    push('overpass', ovAxisNS ? ovCoord : 0, ovAxisNS ? 0 : ovCoord, ovAxisNS ? Math.PI / 2 : 0);
  }
  const fwSpot = pick([[-109, -338], [109, -338], [-109, 338], [109, 338]]);
  push('ferris_wheel', fwSpot[0], fwSpot[1], 0);
  buildingRects.push(computeOrientedRect('ferris_wheel', fwSpot[0], fwSpot[1], 0, 36, 12));

  // 3. Build 144 City Blocks (12x12, 44x44m each) with rich procedural districts & new buildings
  const blockRanges: Array<[number, number]> = [
    [-320, -276],
    [-266, -222],
    [-212, -168],
    [-158, -114],
    [-104, -60],
    [-50, -6],
    [6, 50],
    [60, 104],
    [114, 158],
    [168, 212],
    [222, 266],
    [276, 320],
  ];

  type BlockRole =
    | 'hospital'
    | 'police'
    | 'fire'
    | 'bank'
    | 'pharmacy'
    | 'school'
    | 'warehouse'
    | 'diner'
    | 'motel'
    | 'market'
    | 'church'
    | 'park'
    | 'downtown'
    | 'residential'
    | 'ruins'
    | 'gas'
    | 'military'
    | 'construction';

  const allBlocks: Array<{ xi: number; zi: number; xMin: number; xMax: number; zMin: number; zMax: number; role: BlockRole }> = [];

  blockRanges.forEach(([xMin, xMax], xi) => {
    blockRanges.forEach(([zMin, zMax], zi) => {
      allBlocks.push({ xi, zi, xMin, xMax, zMin, zMax, role: 'residential' });
    });
  });

  // Core 4 blocks around central plaza always feature essential services + variety
  const innerIndices = allBlocks
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => (b.xi === 5 || b.xi === 6) && (b.zi === 5 || b.zi === 6))
    .map(({ i }) => i);
  for (let i = innerIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [innerIndices[i], innerIndices[j]] = [innerIndices[j], innerIndices[i]];
  }
  allBlocks[innerIndices[0]].role = 'hospital';
  allBlocks[innerIndices[1]].role = 'police';
  allBlocks[innerIndices[2]].role = pick(['bank', 'fire']);
  allBlocks[innerIndices[3]].role = pick(['market', 'pharmacy', 'diner']);

  const outerIndices = allBlocks.map((_, i) => i).filter((i) => !innerIndices.includes(i));
  for (let i = outerIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [outerIndices[i], outerIndices[j]] = [outerIndices[j], outerIndices[i]];
  }
  const specialRoles: BlockRole[] = [
    'fire', 'bank', 'pharmacy', 'school', 'warehouse', 'diner', 'motel',
    'gas', 'military', 'construction', 'park', 'hospital', 'market', 'police', 'church',
    'fire', 'bank', 'pharmacy', 'school', 'warehouse', 'diner', 'motel',
    'gas', 'military', 'construction', 'park', 'hospital', 'market', 'police', 'church',
    'school', 'warehouse', 'motel', 'diner', 'pharmacy', 'bank', 'fire', 'park',
  ];
  specialRoles.forEach((role, idx) => {
    if (idx < outerIndices.length) allBlocks[outerIndices[idx]].role = role;
  });

  outerIndices.slice(specialRoles.length).forEach((idx) => {
    allBlocks[idx].role = pick([
      'downtown', 'downtown', 'downtown',
      'residential', 'residential', 'residential',
      'ruins', 'ruins',
      'diner', 'pharmacy', 'motel', 'warehouse', 'school', 'church',
    ]);
  });

  allBlocks.forEach((blk) => {
    const cx = (blk.xMin + blk.xMax) / 2;
    const cz = (blk.zMin + blk.zMax) / 2;
    const w = blk.xMax - blk.xMin;
    const d = blk.zMax - blk.zMin;
    const isInner = blk.xi >= 4 && blk.xi <= 7 && blk.zi >= 4 && blk.zi <= 7;

    if (blk.role !== 'park') {
      push('sidewalk_rect', cx, cz, 0, { w, d, variant: isInner ? 1 : 0 });
    }

    // 4 spacious quadrants inside 44x44m block (±11m from block center -> generous alleys & sidewalk margin)
    const slots = [
      { x: cx - 11, z: cz - 11, rot: pick([Math.PI, -Math.PI / 2]) },
      { x: cx + 11, z: cz - 11, rot: pick([Math.PI, Math.PI / 2]) },
      { x: cx - 11, z: cz + 11, rot: pick([0, -Math.PI / 2]) },
      { x: cx + 11, z: cz + 11, rot: pick([0, Math.PI / 2]) },
    ];

    if (blk.role === 'hospital') {
      tryPushBuilding('hospital', cx - 10, cz - 10, Math.PI);
      tryPushBuilding('pharmacy', cx + 11, cz - 11, Math.PI);
      tryPushBuilding('building_apt', cx + 11, cz + 11, 0, { floors: 3, variant: 1 });
      tryPushBuilding('corner_shop', cx - 11, cz + 11, 0, { variant: 0 });
      push('van_white', cx + 1, cz - 15, Math.PI / 2);
      push('fire_barrel', cx + 1, cz + 1, 0);
    } else if (blk.role === 'police') {
      tryPushBuilding('police_station', cx - 10, cz + 10, 0);
      tryPushBuilding('watchtower', cx + 12, cz + 12, 0);
      tryPushBuilding('house_2', cx - 11, cz - 11, Math.PI, { variant: 2 });
      tryPushBuilding('building_office', cx + 11, cz - 11, Math.PI, { floors: 3 });
      push('car_police', cx + 2, cz + 15, 0);
    } else if (blk.role === 'fire') {
      tryPushBuilding('fire_station', cx - 10, cz - 10, Math.PI);
      tryPushBuilding('building_apt', cx + 11, cz - 11, Math.PI, { floors: 3, variant: 0 });
      tryPushBuilding('diner', cx - 11, cz + 11, 0);
      tryPushBuilding('house_2', cx + 11, cz + 11, 0, { variant: 1 });
      push('hydrant', cx + 2, cz - 18, 0);
    } else if (blk.role === 'bank') {
      tryPushBuilding('bank', cx - 10, cz - 10, Math.PI);
      tryPushBuilding('building_office', cx + 11, cz - 11, Math.PI, { floors: 4 });
      tryPushBuilding('skyscraper', cx + 11, cz + 11, 0, { floors: 5, variant: 0 });
      tryPushBuilding('corner_shop', cx - 11, cz + 11, 0, { variant: 1 });
      push('car_police', cx + 1, cz - 18, Math.PI / 2);
    } else if (blk.role === 'pharmacy') {
      tryPushBuilding('pharmacy', cx - 11, cz - 11, Math.PI);
      tryPushBuilding('diner', cx + 11, cz - 11, Math.PI);
      tryPushBuilding('building_apt', cx - 11, cz + 11, 0, { floors: 3, variant: 2 });
      tryPushBuilding('house_2', cx + 11, cz + 11, 0, { variant: 0 });
    } else if (blk.role === 'school') {
      tryPushBuilding('school', cx - 9, cz - 9, Math.PI);
      tryPushBuilding('house_1', cx + 12, cz - 11, Math.PI, { variant: 3 });
      tryPushBuilding('house_2', cx + 11, cz + 11, 0, { variant: 1 });
      tryPushBuilding('corner_shop', cx - 11, cz + 12, 0, { variant: 0 });
      push('school_bus', cx + 12, cz + 1, 0);
    } else if (blk.role === 'warehouse') {
      tryPushBuilding('warehouse', cx - 10, cz - 10, Math.PI);
      tryPushBuilding('warehouse', cx + 10, cz + 10, 0);
      tryPushBuilding('construction_site', cx - 10, cz + 11, 0);
      push('loot_crate', cx + 12, cz - 10, 0);
      push('dumpster', cx + 12, cz - 14, Math.PI / 2);
      push('fire_barrel', cx, cz, 0);
    } else if (blk.role === 'diner') {
      tryPushBuilding('diner', cx - 11, cz - 11, Math.PI);
      tryPushBuilding('gas_station', cx + 10, cz - 10, Math.PI);
      tryPushBuilding('motel', cx, cz + 11, 0);
      push('car_yellow', cx - 13, cz + 13, Math.PI / 2);
    } else if (blk.role === 'motel') {
      tryPushBuilding('motel', cx - 9, cz - 11, Math.PI);
      tryPushBuilding('diner', cx + 11, cz + 11, 0);
      tryPushBuilding('house_1', cx - 11, cz + 11, 0, { variant: 2 });
      tryPushBuilding('pharmacy', cx + 12, cz - 11, Math.PI);
    } else if (blk.role === 'market') {
      tryPushBuilding('supermarket', cx + 10, cz - 10, Math.PI);
      tryPushBuilding('building_office', cx - 11, cz - 11, -Math.PI / 2, { floors: 4 });
      tryPushBuilding('corner_shop', cx - 11, cz + 11, 0, { variant: 1 });
      tryPushBuilding('building_apt', cx + 11, cz + 11, 0, { floors: 3, variant: 2 });
      push('loot_crate', cx, cz + 2, 0);
    } else if (blk.role === 'gas') {
      tryPushBuilding('gas_station', cx - 10, cz - 10, Math.PI);
      tryPushBuilding('warehouse', cx + 10, cz + 10, 0);
      tryPushBuilding('diner', cx + 11, cz - 11, Math.PI);
      tryPushBuilding('house_ruined', cx - 11, cz + 11, 0);
      push('car_red', cx + 1, cz - 17, Math.PI / 2);
    } else if (blk.role === 'military') {
      tryPushBuilding('military_camp', cx - 10, cz + 10, 0);
      tryPushBuilding('watchtower', cx + 12, cz - 11, 0);
      tryPushBuilding('house_ruined', cx - 11, cz - 11, Math.PI);
      tryPushBuilding('warehouse', cx + 10, cz + 10, 0);
      push('fire_barrel', cx + 2, cz, 0);
    } else if (blk.role === 'construction') {
      tryPushBuilding('construction_site', cx - 10, cz - 10, Math.PI);
      tryPushBuilding('metro_entrance', cx + 12, cz + 12, 0);
      tryPushBuilding('building_apt', cx - 11, cz + 11, 0, { floors: 3, variant: 1 });
      tryPushBuilding('warehouse', cx + 10, cz - 10, Math.PI);
    } else if (blk.role === 'church') {
      tryPushBuilding('church', cx - 10, cz, -Math.PI / 2);
      tryPushBuilding('house_2', cx + 11, cz - 11, Math.PI, { variant: 1 });
      tryPushBuilding('building_apt', cx + 11, cz + 11, 0, { floors: 3, variant: 3 });
      if (canPlaceTree(cx + 1, cz + 12, 3.2)) push('tree_oak', cx + 1, cz + 12, 0);
    } else if (blk.role === 'park') {
      push('bench', cx, cz - 10, 0);
      push('bench', cx, cz + 10, Math.PI);
      push('bench', cx - 10, cz, Math.PI / 2);
      push('planter', cx, cz, 0);
      push('tree_oak', cx - 12, cz - 12, 0);
      push('tree_pine', cx + 12, cz - 12, 0);
      push('tree_oak', cx - 12, cz + 12, 0);
      push('tree_pine', cx + 12, cz + 12, 0);
      push('bush', cx - 6, cz + 6, 0);
      push('bush', cx + 6, cz - 6, 0);
      push('street_lamp', cx + 13, cz, -Math.PI / 2);
    } else if (blk.role === 'downtown') {
      slots.forEach((s, si) => {
        const bType: MapItemType =
          si <= 1
            ? 'skyscraper'
            : pick(['skyscraper', 'building_office', 'building_apt', 'bank', 'corner_shop', 'pharmacy']);
        tryPushBuilding(bType, s.x, s.z, s.rot, {
          floors: bType === 'skyscraper' ? 5 + Math.floor(rng() * 2) : 3 + Math.floor(rng() * 2),
          variant: Math.floor(rng() * 5),
        });
      });
    } else if (blk.role === 'ruins') {
      const skipIdx = rng() > 0.45 ? Math.floor(rng() * 4) : -1;
      slots.forEach((s, si) => {
        if (si === skipIdx) return;
        const rType: MapItemType = pick(['house_ruined', 'skyscraper', 'watchtower', 'warehouse', 'house_ruined']);
        tryPushBuilding(rType, s.x, s.z, s.rot, { floors: 5, variant: 1 });
      });
      push('fire_barrel', cx, cz, 0);
      if (skipIdx >= 0 && canPlaceTree(slots[skipIdx].x, slots[skipIdx].z, 3.2)) {
        push('tree_dead', slots[skipIdx].x, slots[skipIdx].z, 0);
      }
    } else {
      const yardIdx = rng() > 0.55 ? Math.floor(rng() * 4) : -1;
      slots.forEach((s, si) => {
        if (si === yardIdx) return;
        const hType: MapItemType = pick([
          'house_1',
          'house_2',
          'house_ruined',
          'corner_shop',
          'building_apt',
          'pharmacy',
          'diner',
          'motel',
        ]);
        tryPushBuilding(hType, s.x, s.z, s.rot, { floors: 3, variant: Math.floor(rng() * 5) });
      });
      if (yardIdx >= 0 && canPlaceTree(slots[yardIdx].x, slots[yardIdx].z, 3.4)) {
        push(pick(['tree_oak', 'tree_pine']), slots[yardIdx].x, slots[yardIdx].z, 0);
        push('bench', slots[yardIdx].x + 3.8, slots[yardIdx].z, Math.PI / 2);
      }
    }
  });

  // Ensure at least two aligned N-S metro entrances exist for subterranean subway tunnel
  if (items.filter((i) => i.type === 'metro_entrance').length < 2) {
    tryPushBuilding('metro_entrance', -30, -30, 0);
    tryPushBuilding('metro_entrance', -30, 26, Math.PI);
  }

  // Outer Perimeter Belt Sidewalks at ±338
  blockRanges.forEach(([xMin, xMax]) => {
    push('sidewalk_rect', (xMin + xMax) / 2, -338, 0, { w: xMax - xMin, d: 16, variant: 0 });
    push('sidewalk_rect', (xMin + xMax) / 2, 338, 0, { w: xMax - xMin, d: 16, variant: 0 });
  });
  blockRanges.forEach(([zMin, zMax]) => {
    push('sidewalk_rect', -338, (zMin + zMax) / 2, 0, { w: 16, d: zMax - zMin, variant: 0 });
    push('sidewalk_rect', 338, (zMin + zMax) / 2, 0, { w: 16, d: zMax - zMin, variant: 0 });
  });

  // 4. Abandoned Vehicles, Wrecks, Heli Crash, Bus Stops & Sandbag Barricades (along real road centerlines)
  const heliSpot = pick([[-55, -82], [55, 82], [-109, 82], [109, -136], [217, -136]]);
  push('crashed_heli', heliSpot[0], heliSpot[1], rand(-0.7, 0.7));

  [
    [0, 32, 0.2],
    [55, -24, Math.PI / 2 - 0.15],
    [-32, -55, 0.15],
    [109, 28, 0.1],
    [-217, 36, -0.2],
    [217, -36, 0.18],
  ].forEach(([wx, wz, wr]) => push('wreck_pile', wx, wz, wr));

  [
    [8.2, -32, -Math.PI / 2],
    [-8.2, 32, Math.PI / 2],
    [32, 8.2, Math.PI],
    [-32, -8.2, 0],
  ].forEach(([bx, bz, br]) => push('bus_stop', bx, bz, br));

  [
    [11, 11, Math.PI],
    [-11, -11, 0],
  ].forEach(([nx, nz, nr]) => push('newsstand', nx, nz, nr));

  [
    [-3.5, 48, 0],
    [3.5, 48, 0],
    [48, -3.5, Math.PI / 2],
    [-48, 3.5, Math.PI / 2],
  ].forEach(([sx, sz, sr]) => push('sandbag_wall', sx, sz, sr));

  const roadCenters = [-271, -217, -163, -109, -55, 0, 55, 109, 163, 217, 271];
  const vehicleAlong = [-298, -244, -190, -136, -82, -32, 32, 82, 136, 190, 244, 298];
  const vehiclePool: MapItemType[] = ['car_red', 'car_yellow', 'car_blue', 'car_silver', 'car_police', 'van_white', 'school_bus'];
  for (let i = 0; i < 60; i++) {
    const onNS = rng() > 0.5;
    const rc = pick(roadCenters);
    const al = pick(vehicleAlong);
    const laneOffset = rand(-2.8, 2.8);
    const vx = onNS ? rc + laneOffset : al;
    const vz = onNS ? al : rc + laneOffset;
    if (Math.hypot(vx, vz) < 18) continue;
    // Skip overpass pier footprint if on overpass axis
    if (Math.abs((ovAxisNS ? vx : vz) - ovCoord) < 4.5 && Math.abs(ovAxisNS ? vz : vx) < 148) continue;
    const vType = pick(vehiclePool);
    const vRot = (onNS ? 0 : Math.PI / 2) + rand(-0.22, 0.22) + (rng() > 0.5 ? Math.PI : 0);
    push(vType, Math.round(vx * 2) / 2, Math.round(vz * 2) / 2, vRot);
  }

  for (let i = 0; i < 22; i++) {
    const onNS = rng() > 0.5;
    const rc = pick([-217, -163, -109, -55, 0, 55, 109, 163, 217]);
    const al = pick([-244, -190, -136, -82, -34, 34, 82, 136, 190, 244]);
    push('barrier', onNS ? rc + rand(-2.4, 2.4) : al, onNS ? al : rc + rand(-2.4, 2.4), onNS ? 0 : Math.PI / 2);
  }

  // 5. Expanded Redwood Forest (±346..±770), Ranger Watchtowers, Cabins, Quarantines & Manholes
  [
    [2.5, -28],
    [-2.5, 28],
    [28, 2.5],
    [-28, -2.5],
  ].forEach(([mx, mz]) => push('manhole', mx, mz, 0));

  // Outskirts highway approaches & military checkpoints (aligned with terrain.ts 352..394)
  pushRoadRect(-6, 6, -390, -346, 1);
  pushRoadRect(-6, 6, 346, 390, 1);
  pushRoadRect(-390, -346, -6, 6, 2);
  pushRoadRect(346, 390, -6, 6, 2);
  push('military_checkpoint', 0, -365, 0);
  push('military_checkpoint', 0, 365, Math.PI);
  push('military_checkpoint', -365, 0, Math.PI / 2);
  push('military_checkpoint', 365, 0, -Math.PI / 2);
  buildingRects.push(
    { minX: -12, maxX: 12, minZ: -376, maxZ: -354 },
    { minX: -12, maxX: 12, minZ: 354, maxZ: 376 },
    { minX: -376, maxX: -354, minZ: -12, maxZ: 12 },
    { minX: 354, maxX: 376, minZ: -12, maxZ: 12 }
  );

  // Register main forest trail exclusion corridors (matching buildForestCreekAndTrails)
  const northBridgeZ0 = getNorthCreekZ(-310);
  const northBridgeZ1 = getNorthCreekZ(0);
  const northBridgeZ2 = getNorthCreekZ(310);
  const eastBridgeX0 = getEastCreekX(-260);
  const eastBridgeX1 = getEastCreekX(0);
  const westBridgeX = getWestCreekX(0);
  [
    { x0: 0, z0: -380, x1: 0, z1: -660, r: 5.5 },
    { x0: -310, z0: -350, x1: -440, z1: -640, r: 5.2 },
    { x0: -310, z0: northBridgeZ0, x1: -310, z1: -350, r: 5.2 },
    { x0: 310, z0: -350, x1: 350, z1: -650, r: 5.2 },
    { x0: 310, z0: northBridgeZ2, x1: 310, z1: -350, r: 5.2 },
    { x0: 380, z0: 0, x1: 660, z1: 40, r: 5.5 },
    { x0: 410, z0: -130, x1: eastBridgeX0 + 80, z1: -280, r: 5.2 },
    { x0: -380, z0: 0, x1: -660, z1: 210, r: 5.5 },
    { x0: 0, z0: 380, x1: 0, z1: 650, r: 5.5 },
    { x0: -290, z0: 355, x1: -440, z1: 620, r: 5.2 },
    { x0: 290, z0: 355, x1: 430, z1: 615, r: 5.2 },
    { x0: 0, z0: northBridgeZ1, x1: 0, z1: -380, r: 5.5 },
    { x0: eastBridgeX1, z0: 0, x1: 380, z1: 0, r: 5.5 },
    { x0: westBridgeX, z0: 0, x1: -380, z1: 0, r: 5.5 },
  ].forEach((seg) => trailSegments.push(seg));

  const qSpot = pick([
    { x: 405, z: -135, rot: -Math.PI / 2 },
    { x: -405, z: 135, rot: Math.PI / 2 },
    { x: 405, z: 135, rot: -Math.PI / 2 },
    { x: -135, z: 405, rot: Math.PI },
  ]);
  push('quarantine_zone', qSpot.x, qSpot.z, qSpot.rot);
  buildingRects.push(computeOrientedRect('quarantine_zone', qSpot.x, qSpot.z, qSpot.rot, 22, 20));

  const cabinCandidates: Array<[number, number, number]> = [
    [-428, -320, 0],
    [-420, 340, Math.PI],
    [418, -325, 0],
    [408, 330, Math.PI],
    [-210, -420, 0],
    [220, 435, Math.PI],
    [-640, -180, Math.PI / 2],
    [650, 220, -Math.PI / 2],
  ];
  cabinCandidates.forEach(([bx, bz, rot]) => {
    const cx = Math.round(bx + rand(-14, 14));
    const cz = Math.round(bz + rand(-14, 14));
    if (isNearForestCreek(cx, cz, 16) || Math.hypot(cx - qSpot.x, cz - qSpot.z) < 30) return;
    if (!tryPushBuilding('cabin_forest', cx, cz, rot, undefined, 4.5)) return;
    const cfX = cx + (cx < 0 ? 7.5 : -7.5);
    push('campfire', cfX, cz, 0);
    buildingRects.push({ minX: cfX - 2.5, maxX: cfX + 2.5, minZ: cz - 2.5, maxZ: cz + 2.5 });
  });

  // Always use cardinal rotations for ranger_post so staircase/platform AABBs stay razor-sharp
  const rangerCandidates: Array<[number, number, number]> = [
    [-395, -620, 0],
    [340, -630, 0],
    [635, -140, -Math.PI / 2],
    [-635, 200, Math.PI / 2],
    [360, 520, Math.PI],
    [-340, 540, Math.PI],
  ];
  rangerCandidates.forEach(([bx, bz, rot]) => {
    const rx = Math.round(bx + rand(-16, 16));
    const rz = Math.round(bz + rand(-16, 16));
    if (isNearForestCreek(rx, rz, 16)) return;
    if (!tryPushBuilding('ranger_post', rx, rz, rot, undefined, 5.0)) return;
    const cfX = rx + (rx < 0 ? 7.2 : -7.2);
    const cfZ = rz + 5.2;
    push('campfire', cfX, cfZ, 0);
    buildingRects.push({ minX: cfX - 2.5, maxX: cfX + 2.5, minZ: cfZ - 2.5, maxZ: cfZ + 2.5 });
  });

  [
    [-190, -430, 0.4],
    [430, -170, -1.2],
    [-430, 180, 0.8],
    [230, 480, -0.6],
    [-580, -340, 0.3],
    [590, 380, -0.9],
  ].forEach(([bx, bz, crot]) => {
    const cx = Math.round(bx + rand(-14, 14));
    const cz = Math.round(bz + rand(-14, 14));
    if (isNearForestCreek(cx, cz, 14) || Math.hypot(cx - qSpot.x, cz - qSpot.z) < 26) return;
    tryPushBuilding('campsite_forest', cx, cz, crot, undefined, 4.0);
  });

  // Forest Redwood Trees & Natural Ground Clutter (±355..±756) — strictly clear of buildings, roads, creeks & trails
  for (let gx = -750; gx <= 750; gx += 17) {
    for (let gz = -750; gz <= 750; gz += 17) {
      if (Math.abs(gx) < CITY_HALF_SIZE + 8 && Math.abs(gz) < CITY_HALF_SIZE + 8) continue;
      if (Math.abs(gx) < 16 && Math.abs(gz) < 402) continue;
      if (Math.abs(gz) < 16 && Math.abs(gx) < 402) continue;
      const tx = Math.round(gx + rand(-5.5, 5.5));
      const tz = Math.round(gz + rand(-5.5, 5.5));
      if (Math.abs(tx) > 756 || Math.abs(tz) > 756) continue;
      if (Math.abs(tx) < CITY_HALF_SIZE + 6 && Math.abs(tz) < CITY_HALF_SIZE + 6) continue;
      if (!canPlaceTree(tx, tz, 3.8)) continue;
      const kind = pick<MapItemType>([
        'tree_sequoia',
        'tree_sequoia',
        'tree_pine',
        'tree_oak',
        'tall_grass',
        'bush',
        'tree_stump',
        'boulder',
        'fallen_log',
      ]);
      push(kind, tx, tz, rand(0, Math.PI));
    }
  }

  push('campfire', -18, 22, 0);
  for (let i = 0; i < 18; i++) {
    const ex = pick([-4.5, 14, -53, 53, -107, 107, -161, 161, -215, 215, -269, 269]);
    const ez = pick([-244, -190, -136, -82, -32, 32, 82, 136, 190, 244]);
    push('explosive_barrel', ex, ez, 0);
  }

  return items;
}

export function buildPostApocalypticWorld(
  scene: THREE.Scene,
  Materials: MaterialBank,
  isSoftwareGl: boolean,
  mapItems?: PlacedMapItem[]
): WorldBuildResult {
  const items = mapItems ?? generateProceduralCityItems(104729);
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const colliders: AABB[] = [];
  const interactables: WorldInteractable[] = [];
  const lightAnchors: LightSourceAnchor[] = [];
  const minimapBuildings: MinimapBuilding[] = [];
  const minimapRoads: MinimapRoad[] = [];
  const minimapMarkers: MinimapMarker[] = [];
  const lootSpawns: LootSpawnPoint[] = [];
  const itemHitBoxes: ItemHitBox[] = [];
  const smokeAnchors: SmokeAnchor[] = [];
  const explosiveBarrels: ExplosiveBarrel[] = [];
  const undergroundZones: UndergroundZone[] = [];
  const alarmZones: AlarmZone[] = [];
  const workbenchPos = new THREE.Vector3(-4, 0, -4);
  let beaconLight: THREE.Mesh | null = null;
  let interactSeq = 1;
  let barrelSeq = 1;
  let currentBuildingIdx: number | undefined = undefined;
  const flatPads = extractFlatPads(items);
  const terrainY = (x: number, z: number): number => getTerrainHeight(x, z, flatPads);

  // Detect connected N-S aligned metro stations (x within 1.5m) so their stairwells open cleanly into a subterranean tunnel
  const metroItems = items.filter((it) => it.type === 'metro_entrance');
  const connectedMetroIds = new Set<string>();
  const connectedMetroPairs: Array<{ x: number; north: PlacedMapItem; south: PlacedMapItem }> = [];
  for (let i = 0; i < metroItems.length; i++) {
    for (let j = i + 1; j < metroItems.length; j++) {
      const a = metroItems[i];
      const b = metroItems[j];
      if (Math.abs(a.x - b.x) < 1.5 && Math.abs(a.z - b.z) > 25 && !connectedMetroIds.has(a.id) && !connectedMetroIds.has(b.id)) {
        const north = a.z < b.z ? a : b;
        const south = a.z < b.z ? b : a;
        connectedMetroIds.add(north.id);
        connectedMetroIds.add(south.id);
        connectedMetroPairs.push({ x: (north.x + south.x) * 0.5, north, south });
      }
    }
  }
  const metroCutouts: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  connectedMetroPairs.forEach((pair) => {
    metroCutouts.push(
      { minX: pair.x - 2.35, maxX: pair.x + 2.35, minZ: pair.north.z - 4.4, maxZ: pair.north.z + 3.8 },
      { minX: pair.x - 2.35, maxX: pair.x + 2.35, minZ: pair.south.z - 3.8, maxZ: pair.south.z + 4.4 }
    );
  });

  const shadowChunkBatches = new Map<string, { chunkKey: string; mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const noShadowChunkBatches = new Map<string, { chunkKey: string; mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const _chunkCenter = new THREE.Vector3();

  const tileScaleMap = new Map<THREE.Material, number>([
    [Materials.asphalt, 2.4],
    [Materials.sidewalk, 2.0],
    [Materials.curb, 1.2],
    [Materials.cobble, 2.0],
    [Materials.mossyStoneBrick, 2.0],
    [Materials.stone, 2.5],
    [Materials.brick, 1.6],
    [Materials.darkBrick, 1.6],
    [Materials.terracottaBrick, 1.6],
    [Materials.stuccoBeige, 2.2],
    [Materials.stuccoSage, 2.2],
    [Materials.stuccoBlue, 2.2],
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

  // Materials with directional vertical graphics (windows, shelves, striped vehicles, awnings) tile along U only
  const horizontalTileMap = new Map<THREE.Material, number>([
    [Materials.window, 1.6],
    [Materials.brokenWindow, 1.6],
    [Materials.modernGlass, 1.5],
    [Materials.groceryShelf, 1.6],
    [Materials.bookshelf, 1.6],
    [Materials.awningRed, 1.4],
    [Materials.policeCar, 2.2],
    [Materials.whiteVan, 2.2],
  ]);

  function applyVertexAO(geo: THREE.BufferGeometry): void {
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
        // Underside overhang shadow
        ao = 0.62;
      } else if (Math.abs(ny) < 0.5) {
        // Side face directional shading + strong ground-contact AO shadow
        ao = Math.abs(nx) > 0.5 ? 0.87 : 0.96;
        if (wy < 0.65 && wy >= -0.1) {
          const t = THREE.MathUtils.clamp(wy / 0.65, 0, 1);
          ao *= 0.7 + t * 0.3;
        }
      } else {
        // Top faces: crisp subtle voxel variation
        const hash = Math.sin(wx * 0.41 + wz * 0.57) * 0.5 + 0.5;
        ao = 0.92 + hash * 0.08;
      }
      colors[i * 3] = ao;
      colors[i * 3 + 1] = ao;
      colors[i * 3 + 2] = ao;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  function pushGeo(geo: THREE.BufferGeometry, material: THREE.Material, castShadow: boolean): void {
    applyVertexAO(geo);
    geo.computeBoundingBox();
    let chunkKey = '0,0';
    if (geo.boundingBox) {
      geo.boundingBox.getCenter(_chunkCenter);
      if (Math.abs(_chunkCenter.x) > MAP_HALF_SIZE - 26 || Math.abs(_chunkCenter.z) > MAP_HALF_SIZE - 26) {
        chunkKey = 'sky';
      } else {
        const cx = Math.max(-CHUNK_GRID_HALF, Math.min(CHUNK_GRID_HALF, Math.round(_chunkCenter.x / TERRAIN_CHUNK_SIZE)));
        const cz = Math.max(-CHUNK_GRID_HALF, Math.min(CHUNK_GRID_HALF, Math.round(_chunkCenter.z / TERRAIN_CHUNK_SIZE)));
        chunkKey = `${cx},${cz}`;
      }
    }
    const map = castShadow ? shadowChunkBatches : noShadowChunkBatches;
    const key = `${chunkKey}|${material.id}`;
    let entry = map.get(key);
    if (!entry) {
      entry = { chunkKey, mat: material, geos: [] };
      map.set(key, entry);
    }
    entry.geos.push(geo);
  }

  function applyBoxWorldUvs(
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
      const uScale = Math.max(horizontalOnly ? 1 : 0.25, Math.round(faceDims[f][0] / tileMeters * 4) / 4);
      const vScale = horizontalOnly ? 1 : Math.max(0.25, faceDims[f][1] / tileMeters);
      const base = f * 4;
      for (let v = 0; v < 4; v++) {
        uv.setXY(base + v, uv.getX(base + v) * uScale, uv.getY(base + v) * vScale);
      }
    }
    uv.needsUpdate = true;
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

  // World-space planar UVs for rotated or axis-aligned asphalt slabs so road tiles connect seamlessly
  function addWorldAlignedRoad(cx: number, cz: number, w: number, d: number, rotY = 0, yCenter = 0.02, h = 0.04): void {
    if (w <= 0.01 || d <= 0.01) return;
    const geo = new THREE.BoxGeometry(w, h, d);
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(cx, yCenter, cz);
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

  type InstanceChunkBucket = { cx: number; cz: number; matrices: THREE.Matrix4[]; colors: THREE.Color[] };
  const FOLIAGE_CHUNK_SIZE = 48;
  const weedBuckets = new Map<string, InstanceChunkBucket>();
  const tallGrassBuckets = new Map<string, InstanceChunkBucket>();
  const fernBuckets = new Map<string, InstanceChunkBucket>();
  const mushroomBuckets = new Map<string, InstanceChunkBucket>();
  const cattailBuckets = new Map<string, InstanceChunkBucket>();
  const rubbleBuckets = new Map<string, InstanceChunkBucket>();
  const pushInstanceBucket = (
    map: Map<string, InstanceChunkBucket>,
    mat: THREE.Matrix4,
    col: THREE.Color,
    x: number,
    z: number
  ) => {
    const cx = Math.round(x / FOLIAGE_CHUNK_SIZE);
    const cz = Math.round(z / FOLIAGE_CHUNK_SIZE);
    const key = `${cx},${cz}`;
    let bucket = map.get(key);
    if (!bucket) {
      bucket = { cx, cz, matrices: [], colors: [] };
      map.set(key, bucket);
    }
    bucket.matrices.push(mat);
    bucket.colors.push(col);
  };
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
      mesh.userData.chunkPos = { x, z };
      mesh.userData.chunkRadius = Math.max(w, h, d) + 6;
      mesh.userData.originallyCastsShadow = castShadow;
      worldGroup.add(mesh);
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

  function createLocal(cx: number, cz: number, rotY: number, yBase = 0) {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const toWorld = (lx: number, lz: number): [number, number] => [
      cx + lx * cos + lz * sin,
      cz - lx * sin + lz * cos,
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
        x: cx - mw / 2,
        z: cz - md / 2,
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

  function addInteractiveDoor(
    cx: number,
    cz: number,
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
    const loc = createLocal(cx, cz, rotY);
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

    pivot.rotation.y = rotY;
    worldGroup.add(pivot);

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
      disabled: false,
    };
    colliders.push(doorCollider);

    interactables.push({
      id: `int_${interactSeq++}`,
      kind: 'door',
      x: wx,
      y: yBase + height * 0.5,
      z: wz,
      pivot,
      isOpen: false,
      isBroken: false,
      looted: true,
      animProgress: 0,
      openDir: { x: Math.sin(rotY), z: Math.cos(rotY) },
      openAngle: rotY + Math.PI * 0.48,
      closedAngle: rotY,
      spawnOffsetY: 0.4,
      lootPool: [],
      lootChance: 0,
      doorCollider,
      label,
      locked: Boolean(requiredKey),
      requiredKey,
    });
  }

  function registerBuildingContainer(): number | undefined {
    if (currentBuildingIdx !== undefined && minimapBuildings[currentBuildingIdx]) {
      minimapBuildings[currentBuildingIdx].containerTotal =
        (minimapBuildings[currentBuildingIdx].containerTotal ?? 0) + 1;
    }
    return currentBuildingIdx;
  }

  function addInteractiveDrawer(
    cx: number,
    cz: number,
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
    const loc = createLocal(cx, cz, rotY);
    const [wx, wz] = loc.toWorld(lx, lz);
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    pivot.position.set(wx, yPos, wz);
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

    worldGroup.add(pivot);
    const buildingIdx = registerBuildingContainer();

    interactables.push({
      id: `int_${interactSeq++}`,
      kind: 'drawer',
      x: wx,
      y: yPos,
      z: wz,
      pivot,
      isOpen: false,
      isBroken: false,
      looted: false,
      animProgress: 0,
      openDir: { x: Math.sin(rotY), z: Math.cos(rotY) },
      openAngle: 0,
      closedAngle: 0,
      spawnOffsetY: 0.25,
      lootPool,
      lootChance,
      buildingIdx,
      label,
    });
  }

  function addInteractiveFridge(cx: number, cz: number, rotY: number, lx: number, yBase: number, lz: number): void {
    const loc = createLocal(cx, cz, rotY);
    // Fridge carcass (hollow inside + back + sides + top + shelf)
    loc.p(lx, yBase + 0.95, lz - 0.14, 0.82, 1.9, 0.54, Materials.whiteConcrete, true, true);
    loc.p(lx, yBase + 0.1, lz + 0.12, 0.82, 0.2, 0.42, Materials.whiteConcrete, false, false);
    loc.p(lx, yBase + 1.82, lz + 0.12, 0.82, 0.16, 0.42, Materials.whiteConcrete, false, false);

    // Side-hinged swinging fridge door
    const hingePos = loc.toWorld(lx - 0.39, lz + 0.36);
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    pivot.position.set(hingePos[0], yBase + 0.95, hingePos[1]);
    pivot.rotation.y = rotY;
    const doorGeo = prepareStandaloneBoxGeo(0.78, 1.82, 0.1, Materials.whiteConcrete);
    const doorMesh = new THREE.Mesh(doorGeo, Materials.whiteConcrete);
    doorMesh.position.set(0.39, 0, 0);
    doorMesh.castShadow = !isSoftwareGl;
    doorMesh.receiveShadow = true;
    const handleGeo = prepareStandaloneBoxGeo(0.06, 0.48, 0.06, Materials.silverCar);
    const handleMesh = new THREE.Mesh(handleGeo, Materials.silverCar);
    handleMesh.position.set(0.7, 0.15, 0.07);
    pivot.add(doorMesh, handleMesh);
    worldGroup.add(pivot);

    const [wx, wz] = loc.toWorld(lx, lz + 0.38);
    const buildingIdx = registerBuildingContainer();
    interactables.push({
      id: `int_${interactSeq++}`,
      kind: 'fridge',
      x: wx,
      y: yBase + 1.0,
      z: wz,
      pivot,
      isOpen: false,
      isBroken: false,
      looted: false,
      animProgress: 0,
      openDir: { x: Math.sin(rotY), z: Math.cos(rotY) },
      openAngle: rotY - Math.PI * 0.58,
      closedAngle: rotY,
      spawnOffsetY: 0.15,
      lootPool: ['food', 'water', 'food'],
      lootChance: 0.82,
      buildingIdx,
      label: 'Geladeira',
    });
  }

  function addInteractiveSafe(
    cx: number,
    cz: number,
    rotY: number,
    lx: number,
    yBase: number,
    lz: number,
    lootPool: LootType[] = ['ammo', 'grenade', 'medkit', 'scrap']
  ): void {
    const loc = createLocal(cx, cz, rotY);
    loc.p(lx, yBase + 0.55, lz - 0.06, 0.96, 1.1, 0.66, Materials.metal, true, true);

    const hingePos = loc.toWorld(lx - 0.45, lz + 0.30);
    const pivot = new THREE.Group();
    pivot.rotation.order = 'YXZ';
    pivot.position.set(hingePos[0], yBase + 0.55, hingePos[1]);
    pivot.rotation.y = rotY;
    const doorGeo = prepareStandaloneBoxGeo(0.90, 0.98, 0.1, Materials.steelSafe);
    const doorMesh = new THREE.Mesh(doorGeo, Materials.steelSafe);
    doorMesh.position.set(0.45, 0, 0);
    doorMesh.castShadow = !isSoftwareGl;
    doorMesh.receiveShadow = true;
    pivot.add(doorMesh);
    worldGroup.add(pivot);

    const [wx, wz] = loc.toWorld(lx, lz + 0.35);
    const buildingIdx = registerBuildingContainer();
    minimapMarkers.push({ x: wx, z: wz, kind: 'vault', label: 'Cofre' });
    interactables.push({
      id: `int_${interactSeq++}`,
      kind: 'safe',
      x: wx,
      y: yBase + 0.65,
      z: wz,
      pivot,
      isOpen: false,
      isBroken: false,
      looted: false,
      animProgress: 0,
      openDir: { x: Math.sin(rotY), z: Math.cos(rotY) },
      openAngle: rotY - Math.PI * 0.62,
      closedAngle: rotY,
      spawnOffsetY: 0.35,
      lootPool,
      lootChance: 0.94,
      buildingIdx,
      label: 'Cofre Blindado',
    });
  }

  function addExplosiveBarrel(x: number, z: number, yBase = 0): void {
    const mesh = createExplosiveBarrelMesh(Materials.explosiveBarrel);
    mesh.position.set(x, yBase, z);
    mesh.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = !isSoftwareGl;
        o.receiveShadow = true;
      }
    });
    mesh.userData.chunkPos = { x, z };
    mesh.userData.chunkRadius = 4;
    mesh.userData.originallyCastsShadow = true;
    worldGroup.add(mesh);
    const collider: AABB = {
      minX: x - 0.48,
      maxX: x + 0.48,
      minY: yBase,
      maxY: yBase + 1.25,
      minZ: z - 0.48,
      maxZ: z + 0.48,
      disabled: false,
    };
    colliders.push(collider);
    explosiveBarrels.push({
      id: `barrel_${barrelSeq++}`,
      x,
      y: yBase,
      z,
      hp: 50,
      exploded: false,
      mesh,
      collider,
    });
    minimapMarkers.push({ x, z, kind: 'barrel' });
  }

  function addCampfire(x: number, z: number, yBase = 0): void {
    const { group, flameMesh } = createCampfireMesh(Materials);
    group.position.set(x, yBase, z);
    worldGroup.add(group);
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
      id: `int_${interactSeq++}`,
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
    const pivot = createWorldWeaponMesh(weaponId);
    pivot.position.set(x, y + 0.25, z);
    pivot.rotation.y = (x + z) * 0.3;
    worldGroup.add(pivot);
    minimapMarkers.push({ x, z, kind: 'weapon', label });
    interactables.push({
      id: `int_${interactSeq++}`,
      kind: 'weapon_pickup',
      x,
      y: y + 0.25,
      z,
      pivot,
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
      weaponId,
      label,
    });
  }

  function addKeyPickup(x: number, y: number, z: number, keyId: KeyId, label: string): void {
    const pivot = createKeyMesh(keyId);
    pivot.position.set(x, y + 0.28, z);
    worldGroup.add(pivot);
    interactables.push({
      id: `int_${interactSeq++}`,
      kind: 'key_pickup',
      x,
      y: y + 0.28,
      z,
      pivot,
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
      keyId,
      label,
    });
  }

  function addWeedCluster(cx: number, cz: number, count = 6, radius = 2.0, baseY?: number): void {
    const palette = [0x86ad4c, 0x739c3d, 0x99bd57, 0x8ea644, 0xa8c456];
    for (let i = 0; i < count; i++) {
      const ang = (i * 1.9 + cx * 0.3 + cz * 0.17) % (Math.PI * 2);
      const dist = ((i * 0.37) % 1) * radius;
      const px = cx + Math.cos(ang) * dist;
      const pz = cz + Math.sin(ang) * dist;
      const gy = baseY !== undefined ? baseY : terrainY(px, pz);
      if (gy < CREEK_WATER_Y + 0.05 && Math.max(Math.abs(px), Math.abs(pz)) > CITY_HALF_SIZE) continue;
      const scaleY = 0.72 + ((i * 0.29) % 0.65);
      const scaleXZ = 0.8 + ((i * 0.23) % 0.5);
      dummy.position.set(px, gy + (0.76 * scaleY) / 2 - 0.04, pz);
      dummy.rotation.set(0.05 * Math.sin(i), i * 0.85, 0.05 * Math.cos(i));
      dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      dummy.updateMatrix();
      pushInstanceBucket(weedBuckets, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]), px, pz);
    }
  }

  function addRubblePatch(cx: number, cz: number, count = 6, scale = 1, baseY = 0): void {
    const palette = [0x827d74, 0x6b675f, 0x948d83, 0x786c61];
    for (let i = 0; i < count; i++) {
      const ang = i * 2.4;
      const dist = (0.35 + ((i * 0.41) % 1.2)) * scale;
      const sx = (0.3 + ((i * 0.17) % 0.35)) * scale;
      const sy = (0.14 + ((i * 0.11) % 0.24)) * scale;
      const sz = (0.3 + ((i * 0.23) % 0.35)) * scale;
      const px = cx + Math.cos(ang) * dist;
      const pz = cz + Math.sin(ang) * dist;
      dummy.position.set(px, baseY + sy / 2, pz);
      dummy.rotation.set(0.1 * Math.sin(i), i * 1.1, 0.1 * Math.cos(i));
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      pushInstanceBucket(rubbleBuckets, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]), px, pz);
    }
  }

  function addOvergrowth(cx: number, cz: number, scale = 1, baseY = 0.04): void {
    addBlock(cx, baseY + 0.04, cz, 2.8 * scale, 0.08, 2.8 * scale, Materials.moss, false, false);
    addWeedCluster(cx, cz, Math.round(9 * scale), 1.7 * scale, baseY + 0.08);
  }

  function addBush(cx: number, cz: number, flowering = false, baseY?: number): void {
    const gy = baseY !== undefined ? baseY : (Math.max(Math.abs(cx), Math.abs(cz)) > CITY_HALF_SIZE ? terrainY(cx, cz) - 0.1 : 0.06);
    const mat = flowering ? Materials.flowerGrass : Materials.leaves;
    addBlock(cx, gy + 0.55, cz, 1.35, 1.1, 1.35, mat, false, true);
    addBlock(cx + 0.35, gy + 0.9, cz - 0.2, 0.75, 0.55, 0.75, mat, false, true);
  }

  function addPlanterBox(cx: number, cz: number, flowering = true): void {
    addBlock(cx, 0.26, cz, 1.8, 0.44, 1.8, Materials.mossyStoneBrick, true, true);
    addBlock(cx, 0.76, cz, 1.35, 0.75, 1.35, flowering ? Materials.flowerGrass : Materials.leaves, false, true);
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

  function addChainFenceSegment(cx: number, cz: number, len = 6.0, rotY = 0, height = 2.2, yBase = 0): void {
    const loc = createLocal(cx, cz, rotY, yBase);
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
    colliders.push({ minX: cx - bw / 2, maxX: cx + bw / 2, minY: yBase, maxY: yBase + height, minZ: cz - bd / 2, maxZ: cz + bd / 2 });
  }

  // ==================== DETAILED MULTI-PART FURNITURE (ROTATION-AWARE) ====================
  function addDetailedBed(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 0.22, 0, 1.45, 0.28, 2.15, Materials.darkWood, true, true);
    loc.p(0, yBase + 0.58, -1.02, 1.48, 0.82, 0.14, Materials.darkWood, false, true);
    loc.p(0, yBase + 0.42, -0.05, 1.32, 0.18, 1.92, Materials.pillowWhite, false, true);
    loc.p(0, yBase + 0.45, 0.35, 1.34, 0.16, 1.15, Materials.bedRed, false, true);
    loc.p(-0.34, yBase + 0.56, -0.68, 0.5, 0.14, 0.36, Materials.pillowWhite, false, true);
    loc.p(0.34, yBase + 0.56, -0.68, 0.5, 0.14, 0.36, Materials.pillowWhite, false, true);
  }

  function addDetailedSofa(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 0.16, 0, 2.1, 0.24, 0.92, Materials.darkWood, true, true);
    loc.p(-0.5, yBase + 0.36, 0.04, 0.92, 0.2, 0.82, Materials.sofaBlue, false, true);
    loc.p(0.5, yBase + 0.36, 0.04, 0.92, 0.2, 0.82, Materials.sofaBlue, false, true);
    loc.p(0, yBase + 0.65, -0.34, 2.1, 0.56, 0.24, Materials.sofaBlue, true, true);
    loc.p(-0.98, yBase + 0.48, 0.14, 0.22, 0.52, 0.68, Materials.sofaBlue, false, true);
    loc.p(0.98, yBase + 0.48, 0.14, 0.22, 0.52, 0.68, Materials.sofaBlue, false, true);
    loc.p(-0.62, yBase + 0.54, -0.1, 0.34, 0.28, 0.2, Materials.pillowWhite, false, true);
  }

  function addDetailedDiningSet(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    [[-0.68, -0.46], [0.68, -0.46], [-0.68, 0.46], [0.68, 0.46]].forEach(([lx, lz]) =>
      loc.p(lx, yBase + 0.36, lz, 0.12, 0.72, 0.12, Materials.darkWood, false, true)
    );
    loc.p(0, yBase + 0.76, 0, 1.65, 0.12, 1.15, Materials.wood, true, true);
    loc.p(-0.35, yBase + 0.84, 0.15, 0.3, 0.04, 0.3, Materials.pillowWhite, false, false);
    loc.p(0.32, yBase + 0.9, -0.12, 0.12, 0.18, 0.12, Materials.redMetal, false, false);
    [-0.95, 0.95].forEach((cxOff) => {
      loc.p(cxOff, yBase + 0.24, 0, 0.46, 0.44, 0.46, Materials.darkWood, false, true);
      loc.p(cxOff * 1.18, yBase + 0.68, 0, 0.1, 0.52, 0.46, Materials.darkWood, false, true);
    });
  }

  function addDetailedKitchen(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(-0.45, yBase + 0.42, 0, 1.65, 0.84, 0.82, Materials.wood, true, true);
    loc.p(-0.45, yBase + 0.88, 0, 1.72, 0.08, 0.88, Materials.whiteConcrete, false, false);
    loc.p(-0.85, yBase + 0.93, 0, 0.48, 0.04, 0.45, Materials.silverCar, false, false);
    loc.p(-0.85, yBase + 1.05, -0.18, 0.08, 0.22, 0.12, Materials.metal, false, false);
    loc.p(-0.05, yBase + 0.94, 0, 0.52, 0.06, 0.52, Materials.metal, false, false);
    addInteractiveFridge(x, z, rotY, 0.85, yBase, 0);
    addInteractiveDrawer(x, z, rotY, -0.45, yBase + 0.52, 0.22, 0.72, 0.34, 0.44, Materials.darkWood, Materials.silverCar, ['food', 'water', 'scrap'], 'Gaveta da Cozinha', 0.65);
  }

  function addDetailedOfficeDesk(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(-0.66, yBase + 0.36, 0, 0.36, 0.72, 0.76, Materials.darkWood, false, true);
    loc.p(0.66, yBase + 0.36, 0, 0.36, 0.72, 0.76, Materials.darkWood, false, true);
    loc.p(0, yBase + 0.76, 0, 1.75, 0.1, 0.84, Materials.wood, true, true);
    loc.p(0, yBase + 1.04, -0.18, 0.68, 0.42, 0.08, Materials.metal, false, true);
    loc.p(0, yBase + 1.04, -0.13, 0.58, 0.34, 0.02, Materials.modernGlass, false, false);
    loc.p(0, yBase + 0.83, 0.12, 0.44, 0.04, 0.16, Materials.grimeConcrete, false, false);
    loc.p(0, yBase + 0.25, 0.68, 0.46, 0.44, 0.46, Materials.metal, false, true);
    loc.p(0, yBase + 0.66, 0.9, 0.46, 0.48, 0.1, Materials.sofaBlue, false, true);
    addInteractiveDrawer(x, z, rotY, 0.66, yBase + 0.48, 0.22, 0.34, 0.28, 0.4, Materials.wood, Materials.silverCar, ['scrap', 'ammo', 'food'], 'Gaveta da Mesa', 0.6);
  }

  function addDetailedCabinetTv(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 0.3, 0, 1.5, 0.6, 0.56, Materials.darkWood, true, true);
    loc.p(0, yBase + 0.92, 0, 1.05, 0.62, 0.1, Materials.metal, false, true);
    loc.p(0, yBase + 0.92, 0.05, 0.92, 0.5, 0.02, Materials.modernGlass, false, false);
    addInteractiveDrawer(x, z, rotY, 0, yBase + 0.3, 0.14, 0.88, 0.32, 0.34, Materials.wood, Materials.silverCar, ['scrap', 'ammo', 'water'], 'Gaveta do Rack', 0.58);
  }

  function addCoffeeTableAndRug(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 0.025, 0, 2.6, 0.04, 1.8, Materials.awningRed, false, false);
    loc.p(0, yBase + 0.36, 0, 1.35, 0.08, 0.78, Materials.wood, true, true);
    [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]].forEach(([lx, lz]) => {
      loc.p(lx, yBase + 0.18, lz, 0.1, 0.32, 0.1, Materials.darkWood, false, false);
    });
    loc.p(-0.25, yBase + 0.44, 0.05, 0.28, 0.06, 0.22, Materials.pillowWhite, false, false);
  }

  function addWardrobe(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 1.05, 0, 1.4, 2.1, 0.65, Materials.darkWood, true, true);
    loc.p(-0.34, yBase + 1.28, 0.34, 0.62, 1.35, 0.04, Materials.wood, false, false);
    loc.p(0.34, yBase + 1.28, 0.34, 0.62, 1.35, 0.04, Materials.wood, false, false);
    loc.p(-0.08, yBase + 1.22, 0.37, 0.05, 0.22, 0.04, Materials.silverCar, false, false);
    loc.p(0.08, yBase + 1.22, 0.37, 0.05, 0.22, 0.04, Materials.silverCar, false, false);
    addInteractiveDrawer(x, z, rotY, 0, yBase + 0.34, 0.16, 1.16, 0.38, 0.4, Materials.wood, Materials.silverCar, ['food', 'water', 'medkit', 'scrap'], 'Gaveta do Armário', 0.62);
  }

  function addMedicalGurney(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    [[-0.52, -0.85], [0.52, -0.85], [-0.52, 0.85], [0.52, 0.85]].forEach(([lx, lz]) => {
      loc.p(lx, yBase + 0.35, lz, 0.1, 0.7, 0.1, Materials.silverCar, false, true);
    });
    loc.p(0, yBase + 0.72, 0, 1.18, 0.1, 2.0, Materials.metal, true, true);
    loc.p(0, yBase + 0.84, 0, 1.1, 0.16, 1.9, Materials.pillowWhite, false, true);
    loc.p(0, yBase + 0.93, 0.25, 1.12, 0.06, 1.25, Materials.stuccoBlue, false, false);
    loc.p(0, yBase + 0.97, -0.72, 0.62, 0.12, 0.36, Materials.pillowWhite, false, true);
    // IV stand next to bed
    loc.p(0.74, yBase + 0.95, -0.65, 0.06, 1.9, 0.06, Materials.silverCar, false, false);
    loc.p(0.74, yBase + 1.88, -0.65, 0.32, 0.05, 0.06, Materials.silverCar, false, false);
    loc.p(0.62, yBase + 1.68, -0.65, 0.14, 0.24, 0.08, Materials.modernGlass, false, false);
  }

  function addMedicalCabinet(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 1.0, 0, 1.5, 2.0, 0.56, Materials.whiteConcrete, true, true);
    loc.p(0, yBase + 1.42, 0.29, 1.25, 0.85, 0.04, Materials.modernGlass, false, false);
    loc.p(0, yBase + 1.42, 0.32, 0.36, 0.1, 0.025, Materials.redMetal, false, false);
    loc.p(0, yBase + 1.42, 0.32, 0.1, 0.36, 0.04, Materials.redMetal, false, false);
    addInteractiveDrawer(x, z, rotY, 0, yBase + 0.52, 0.12, 1.24, 0.64, 0.38, Materials.silverCar, Materials.redMetal, ['medkit', 'water', 'medkit'], 'Gaveta Médica', 0.75);
  }

  function addJailCellAndArmory(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    // Jail cell bars + steel bench
    loc.p(0, yBase + 0.15, 0, 4.4, 0.2, 0.24, Materials.metal, true, false);
    loc.p(0, yBase + 3.1, 0, 4.4, 0.22, 0.24, Materials.metal, true, false);
    for (let bx = -1.9; bx <= 1.9; bx += 0.48) {
      if (Math.abs(bx) < 0.55) continue; // wide walkable cell doorway
      loc.p(bx, yBase + 1.6, 0, 0.1, 2.9, 0.1, Materials.metal, true, true);
    }
    loc.p(-1.1, yBase + 0.42, -1.6, 1.6, 0.14, 0.55, Materials.silverCar, true, true);
  }

  function addCheckoutCounter(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 0.48, 0, 2.3, 0.96, 0.85, Materials.blueWall, true, true);
    loc.p(0, yBase + 0.98, 0, 2.4, 0.08, 0.92, Materials.silverCar, false, false);
    // Conveyor belt + cash register
    loc.p(-0.45, yBase + 1.04, 0, 1.15, 0.04, 0.56, Materials.metal, false, false);
    loc.p(0.62, yBase + 1.18, 0.05, 0.48, 0.32, 0.42, Materials.grimeConcrete, false, true);
    loc.p(0.62, yBase + 1.38, -0.06, 0.34, 0.22, 0.08, Materials.modernGlass, false, false);
  }

  function addSupermarketAisle(x: number, yBase: number, z: number, rotY = 0, len = 4.8): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 1.1, 0, 1.05, 2.2, len, Materials.groceryShelf, true, true);
    const boxMats = [Materials.redMetal, Materials.yellowMetal, Materials.blueMetal, Materials.crate];
    for (let lz = -len * 0.38; lz <= len * 0.38; lz += 0.95) {
      const m1 = boxMats[Math.abs(Math.round(lz * 3)) % boxMats.length];
      const m2 = boxMats[Math.abs(Math.round(lz * 5 + 1)) % boxMats.length];
      loc.p(-0.34, yBase + 0.86, lz, 0.3, 0.28, 0.42, m1, false, false);
      loc.p(0.34, yBase + 1.48, lz, 0.3, 0.28, 0.42, m2, false, false);
    }
  }

  function addChurchAltar(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 0.16, 0, 5.2, 0.32, 2.8, Materials.cobble, true, false);
    loc.p(0, yBase + 0.82, 0.15, 2.4, 1.0, 1.0, Materials.darkWood, true, true);
    loc.p(0, yBase + 1.36, 0.15, 2.5, 0.1, 1.1, Materials.pillowWhite, false, false);
    loc.p(-0.85, yBase + 1.56, 0.15, 0.12, 0.32, 0.12, Materials.emberGlow, false, false);
    loc.p(0.85, yBase + 1.56, 0.15, 0.12, 0.32, 0.12, Materials.emberGlow, false, false);
    loc.p(0, yBase + 2.8, -1.1, 0.35, 2.6, 0.2, Materials.wood, false, true);
    loc.p(0, yBase + 3.25, -1.1, 1.5, 0.32, 0.2, Materials.wood, false, true);
  }

  function addMilitaryCotAndRadio(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(-1.2, yBase + 0.35, 0, 0.95, 0.25, 2.0, Materials.oliveCanvas, true, true);
    loc.p(1.0, yBase + 0.42, -0.4, 1.3, 0.84, 0.72, Materials.crate, true, true);
    loc.p(1.0, yBase + 1.05, -0.4, 0.72, 0.42, 0.48, Materials.metal, false, true);
    loc.p(1.22, yBase + 1.65, -0.5, 0.05, 1.1, 0.05, Materials.silverCar, false, false);
  }

  function buildStaircaseRotated(
    cx: number,
    cz: number,
    rotY: number,
    startLX: number,
    startY: number,
    startLZ: number,
    steps: number,
    dirX: number,
    dirZ: number,
    width = 2.2,
    mat: THREE.Material = Materials.darkWood,
    totalHeight = 3.8
  ): void {
    const loc = createLocal(cx, cz, rotY);
    // Dense sub-steps (stepHeight <= 0.21m) reaching exact landing end with flush top tread
    const smoothSteps = Math.max(steps, Math.ceil(totalHeight / 0.21));
    const stepH = totalHeight / smoothSteps;
    const totalRunX = dirX * steps * 0.66;
    const totalRunZ = dirZ * steps * 0.66;
    const denom = Math.max(1, smoothSteps - 1);
    const stepRunX = totalRunX / denom;
    const stepRunZ = totalRunZ / denom;
    const treadDepth = Math.max(0.58, Math.hypot(stepRunX, stepRunZ) + 0.24);
    const railMat = mat === Materials.metal ? Materials.silverCar : Materials.darkWood;

    for (let i = 0; i < smoothSteps; i++) {
      const topY = startY + (i + 1) * stepH;
      const sx = startLX + stepRunX * i;
      const sz = startLZ + stepRunZ * i;
      const w = dirX !== 0 ? treadDepth : width;
      const d = dirZ !== 0 ? treadDepth : width;
      // Solid tread + riser step
      loc.p(sx, topY - stepH * 0.5, sz, w, stepH, d, mat, true, i % 2 === 0);
      // Non-solid stringer underbody support
      if (i > 0) {
        loc.p(sx, startY + (i * stepH) * 0.5, sz, w * 0.9, i * stepH, d * 0.7, mat, false, false);
      }
      // Handrail posts (non-blocking visual polish)
      if (i % 4 === 0 || i === smoothSteps - 1) {
        const offX = dirZ !== 0 ? width * 0.47 : 0;
        const offZ = dirX !== 0 ? width * 0.47 : 0;
        loc.p(sx - offX, topY + 0.46, sz - offZ, 0.08, 0.92, 0.08, railMat, false, false);
        loc.p(sx + offX, topY + 0.46, sz + offZ, 0.08, 0.92, 0.08, railMat, false, false);
      }
    }
    // Sloped handrail top bar on left & right sides
    const runLen = Math.hypot(totalRunX, totalRunZ);
    const slopeAng = Math.atan2(totalHeight, Math.max(0.5, runLen));
    const midX = startLX + totalRunX * 0.5;
    const midZ = startLZ + totalRunZ * 0.5;
    const midY = startY + totalHeight * 0.5 + 0.94;
    const railLen = Math.hypot(runLen, totalHeight);
    if (Math.abs(dirZ) >= Math.abs(dirX)) {
      const sign = dirZ >= 0 ? -1 : 1;
      loc.p(midX - width * 0.47, midY, midZ, 0.1, 0.1, railLen, railMat, false, false, sign * slopeAng, 0, 0);
      loc.p(midX + width * 0.47, midY, midZ, 0.1, 0.1, railLen, railMat, false, false, sign * slopeAng, 0, 0);
    } else {
      const sign = dirX >= 0 ? 1 : -1;
      loc.p(midX, midY, midZ - width * 0.47, railLen, 0.1, 0.1, railMat, false, false, 0, 0, sign * slopeAng);
      loc.p(midX, midY, midZ + width * 0.47, railLen, 0.1, 0.1, railMat, false, false, 0, 0, sign * slopeAng);
    }
  }

  function addFireBarrel(x: number, z: number, yBase = 0): void {
    addBlock(x, yBase + 0.55, z, 0.75, 1.1, 0.75, Materials.rust, true, true);
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), Materials.emberGlow);
    flame.position.set(x, yBase + 1.28, z);
    flame.userData.chunkPos = { x, z };
    flame.userData.chunkRadius = 4;
    worldGroup.add(flame);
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

  function buildStreetLamp(x: number, z: number, rotY = 0, _activeLight = false, _flicker = false): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, 0.3, 0, 0.75, 0.6, 0.75, Materials.cobble, true, true);
    loc.p(0, 2.9, 0, 0.28, 5.0, 0.28, Materials.rust, true, true);
    loc.p(0, 5.3, 0.65, 0.3, 0.25, 1.5, Materials.metal, false, true);
    // Unpowered dark dead street lamp housing (no active light / glow)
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
    lootSpawns.push({ x: lx, y: baseY + 0.05, z: lz, type: 'water' });
  }

  function addRectWithCutouts(
    xMin: number,
    xMax: number,
    zMin: number,
    zMax: number,
    holes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>,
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

  function buildCityBlockBase(cx: number, cz: number, w: number, d: number, withLamps = true): void {
    const curbW = 0.45;
    const xMin = cx - w / 2;
    const xMax = cx + w / 2;
    const zMin = cz - d / 2;
    const zMax = cz + d / 2;
    addRectWithCutouts(xMin + 0.02, xMax - 0.02, zMin + 0.02, zMax - 0.02, metroCutouts, (rx0, rx1, rz0, rz1) => {
      addBlock((rx0 + rx1) * 0.5, 0.08, (rz0 + rz1) * 0.5, rx1 - rx0, 0.16, rz1 - rz0, Materials.sidewalk, false, false);
    });
    addBlock(cx, 0.12, zMin + curbW / 2, w, 0.24, curbW, Materials.curb, false, false);
    addBlock(cx, 0.12, zMax - curbW / 2, w, 0.24, curbW, Materials.curb, false, false);
    addBlock(xMin + curbW / 2, 0.12, cz, curbW, 0.24, d - curbW * 2, Materials.curb, false, false);
    addBlock(xMax - curbW / 2, 0.12, cz, curbW, 0.24, d - curbW * 2, Materials.curb, false, false);
    minimapRoads.push({ x: xMin, z: zMin, w, d, kind: 'sidewalk' });

    // Micro-clutter & overgrown grass tufts along sidewalks & curbs
    addWeedCluster(xMin + 1.0, zMax - 1.0, 8, 1.4, 0.16);
    addWeedCluster(xMax - 1.0, zMin + 1.0, 8, 1.4, 0.16);
    addWeedCluster(cx - w * 0.25, zMax - 0.8, 6, 1.2, 0.16);
    addWeedCluster(cx + w * 0.25, zMin + 0.8, 6, 1.2, 0.16);
    addRubblePatch(cx + 0.5, zMin + 1.0, 5, 0.85, 0.16);
    addRubblePatch(cx - 1.8, zMax - 1.1, 4, 0.75, 0.16);
    addBlock(xMin + 1.0, 0.52, zMax - 2.6, 0.26, 0.72, 0.26, Materials.metal, false, false);
    addBlock(xMax - 1.0, 0.52, zMin + 2.6, 0.26, 0.72, 0.26, Materials.metal, false, false);

    if (withLamps) {
      buildStreetLamp(xMin + 1.2, zMin + 1.2, Math.PI, true, false);
      buildStreetLamp(xMax - 1.2, zMax - 1.2, 0, true, true);
      addTrashBin(xMin + 2.4, zMin + 1.1, 0.16);
      addTrashBin(xMax - 2.4, zMax - 1.1, 0.16);
      addHydrant(xMax - 2.3, zMin + 1.1, 0.16);
      addTrafficCone(xMin + 1.2, zMax - 1.2, 0.16);
    } else {
      addTrafficCone(xMax - 1.3, zMin + 1.3, 0.16);
    }
  }

  // ==================== STRUCTURES (ALL SUPPORT ROTY) ====================
  function buildSkeletalSkyscraper(cx: number, cz: number, rotY = 0, floors = 5, hasBiohazardBanner = false): void {
    const w = 14;
    const d = 14;
    const floorH = 3.8;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'building', 'Arranha-Céu em Ruínas');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.cobble, true, false);
    const colOffsets = [-w / 2 + 0.5, -2.1, 2.1, w / 2 - 0.5];
    const maxH = floors * floorH;
    colOffsets.forEach((ox) => {
      colOffsets.forEach((oz) => {
        if (Math.abs(ox) <= 5 && Math.abs(oz) <= 5) return;
        const colH = maxH - ((Math.abs(Math.round(ox + oz)) % 3) * 1.4);
        loc.p(ox, colH / 2 + 0.2, oz, 1.0, colH, 1.0, Materials.mossyStoneBrick, true, true);
      });
    });

    for (let f = 0; f < floors; f++) {
      const yBase = 0.25 + f * floorH;
      const nextY = yBase + floorH;
      loc.p(0, nextY - 0.32, -d / 2 + 0.5, w - 0.2, 0.56, 0.8, Materials.mossyStoneBrick, true, true);
      loc.p(0, nextY - 0.32, d / 2 - 0.5, w - 0.2, 0.56, 0.8, Materials.mossyStoneBrick, true, true);
      loc.p(-w / 2 + 0.5, nextY - 0.32, 0, 0.8, 0.56, d - 0.2, Materials.mossyStoneBrick, true, true);
      loc.p(w / 2 - 0.5, nextY - 0.32, 0, 0.8, 0.56, d - 0.2, Materials.mossyStoneBrick, true, true);

      if (f === 0) {
        loc.p(-4.2, yBase + 1.6, -d / 2 + 0.5, 4.8, 3.2, 0.8, Materials.mossyStoneBrick, true, true);
        loc.p(4.2, yBase + 1.6, d / 2 - 0.5, 4.8, 3.2, 0.8, Materials.mossyStoneBrick, true, true);
        loc.p(-4.2, yBase + 1.6, d / 2 - 0.5, 4.8, 3.2, 0.8, Materials.mossyStoneBrick, true, true);
        loc.p(0, yBase + 3.05, d / 2 - 0.5, 3.6, 0.5, 0.8, Materials.mossyStoneBrick, true, true);
        loc.p(-w / 2 + 0.5, yBase + 1.6, -3.5, 0.8, 3.2, 5.2, Materials.mossyStoneBrick, true, true);
        addInteractiveDoor(cx, cz, rotY, 0, yBase, d / 2 - 0.5, 2.5, 2.75, 0.24, Materials.darkWood, 'Porta da Torre');
      } else if (f < floors - 1) {
        loc.p(-4.0, yBase + 0.7, d / 2 - 0.5, 5.0, 1.4, 0.7, Materials.grimeConcrete, true, false);
        loc.p(3.8, yBase + 0.7, -d / 2 + 0.5, 5.2, 1.4, 0.7, Materials.grimeConcrete, true, false);
        // Jagged crumbled brick teeth & exposed rebar spikes along broken facades
        loc.p(-4.8, yBase + 1.75, d / 2 - 0.5, 1.2, 0.8, 0.7, Materials.mossyStoneBrick, false, true);
        loc.p(4.4, yBase + 1.7, -d / 2 + 0.5, 1.4, 0.7, 0.7, Materials.mossyStoneBrick, false, true);
        loc.p(-1.2, yBase + 0.5, d / 2 - 0.5, 0.14, 1.1, 0.14, Materials.rust, false, false);
        loc.p(1.5, yBase + 0.45, -d / 2 + 0.5, 0.14, 1.0, 0.14, Materials.rust, false, false);
      } else {
        // Shattered top-floor concrete teeth & bent rebar rods
        loc.p(-4.6, nextY + 0.45, d / 2 - 0.5, 2.2, 0.9, 0.8, Materials.mossyStoneBrick, false, true);
        loc.p(3.8, nextY + 0.55, -d / 2 + 0.5, 2.6, 1.1, 0.8, Materials.mossyStoneBrick, false, true);
        loc.p(0.6, nextY + 0.4, d / 2 - 0.5, 0.14, 1.1, 0.14, Materials.rust, false, false);
        loc.p(-2.2, nextY + 0.45, d / 2 - 0.5, 0.14, 1.2, 0.14, Materials.rust, false, false);
      }

      if (f === 0) {
        const [ox, oz] = loc.toWorld(-4.0, -3.5);
        addDetailedOfficeDesk(ox, yBase, oz, rotY);
        const [cx1, cz1] = loc.toWorld(-3.5, 3.2);
        addMilitaryCotAndRadio(cx1, yBase, cz1, rotY);
      } else if (f < 3) {
        loc.p(-0.2, yBase + 0.45, -3.2, 1.3, 0.9, 1.3, Materials.crate, true, true);
        loc.p(0.2, yBase + 0.45, 3.2, 1.2, 0.9, 1.4, Materials.crate, true, true);
      }

      if (f < 3) {
        if (f % 2 === 0) {
          loc.p(-1.75, nextY - 0.15, 0, 8.70, 0.3, 12.2, Materials.grimeConcrete, true, true);
          loc.p(4.35, nextY - 0.15, 4.2, 3.5, 0.3, 3.8, Materials.grimeConcrete, true, true);
          loc.p(4.35, nextY - 0.15, -4.5, 3.5, 0.3, 3.2, Materials.grimeConcrete, true, true);
          buildStaircaseRotated(cx, cz, rotY, 4.4, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.darkWood, floorH);
        } else {
          loc.p(1.75, nextY - 0.15, 0, 8.70, 0.3, 12.2, Materials.grimeConcrete, true, true);
          loc.p(-4.35, nextY - 0.15, -4.2, 3.5, 0.3, 3.8, Materials.grimeConcrete, true, true);
          loc.p(-4.35, nextY - 0.15, 4.5, 3.5, 0.3, 3.2, Materials.grimeConcrete, true, true);
          buildStaircaseRotated(cx, cz, rotY, -4.4, yBase, 2.35, 7, 0, -1.0, 1.9, Materials.darkWood, floorH);
        }
      }
    }

    // Rooftop antenna, overgrown shrubs & hanging vine curtains
    loc.p(4.2, maxH + 2.4, -4.2, 0.25, 4.6, 0.25, Materials.rust, false, false);
    loc.p(4.2, maxH + 4.8, -4.2, 0.35, 0.35, 0.35, Materials.redNeonGlow, false, false);
    loc.p(-2.5, maxH + 0.1, -2.5, 5.5, 0.5, 5.5, Materials.leaves, false, true);
    loc.p(3.2, maxH + 0.2, 2.8, 2.4, 0.65, 2.4, Materials.leaves, false, true);
    loc.decal(-3.2, maxH - 5.25, d / 2 + 0.08, 4.6, 7.5, Materials.vine, 0);
    loc.decal(3.5, maxH - 6.1, d / 2 + 0.08, 3.8, 6.2, Materials.vine, 0);
    loc.decal(-w / 2 - 0.08, maxH - 5.5, 0, 4.8, 7.0, Materials.vine, -Math.PI / 2);
    loc.decal(w / 2 + 0.08, maxH - 4.8, -1.8, 4.0, 5.8, Materials.vine, Math.PI / 2);

    if (hasBiohazardBanner) {
      loc.decal(0, Math.min(maxH - 4.5, 10.5), d / 2 + 0.18, 4.8, 7.8, Materials.biohazardBanner, 0);
    }

    const [lx1, lz1] = loc.toWorld(-5, d / 2 + 1.8);
    addOvergrowth(lx1, lz1, 1.15, 0.16);
    const [lx2, lz2] = loc.toWorld(4, d / 2 + 1.5);
    addRubblePatch(lx2, lz2, 7, 1.1, 0.16);
    const [lx3, lz3] = loc.toWorld(-5.2, -d / 2 - 1.3);
    addWeedCluster(lx3, lz3, 8, 1.5, 0.16);

    const [sp1x, sp1z] = loc.toWorld(-2.4, 0);
    const [sp2x, sp2z] = loc.toWorld(-2.0, -2.0);
    const [sp3x, sp3z] = loc.toWorld(1.8, 2.2);
    lootSpawns.push(
      { x: sp1x, y: 0.3, z: sp1z, type: 'scrap' },
      { x: sp2x, y: 4.1, z: sp2z, type: 'ammo' },
      { x: sp3x, y: 7.9, z: sp3z, type: hasBiohazardBanner ? 'medkit' : 'grenade' }
    );
  }

  function buildIntactBuilding(
    cx: number,
    cz: number,
    rotY = 0,
    floors = 3,
    wallMat: THREE.Material = Materials.terracottaBrick,
    floorMat: THREE.Material = Materials.parquetFloor
  ): void {
    const w = 14;
    const d = 12;
    const floorH = 3.8;
    const halfW = w / 2;
    const halfD = d / 2;
    const isOffice = wallMat === Materials.officePanel;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'building');

    loc.p(0, 0.18, 0, w + 0.5, 0.22, d + 0.5, floorMat, true, false);
    // Ground-floor architectural stone plinth & corner pilasters for realistic silhouette
    loc.p(0, 0.42, halfD - 0.11, w + 0.25, 0.52, 0.3, Materials.cobble, false, true);
    loc.p(0, 0.42, -halfD + 0.11, w + 0.25, 0.52, 0.3, Materials.cobble, false, true);
    [[-halfW + 0.25, -halfD + 0.25], [halfW - 0.25, -halfD + 0.25], [-halfW + 0.25, halfD - 0.25], [halfW - 0.25, halfD - 0.25]].forEach(([px, pz]) => {
      loc.p(px, 0.29 + (floors * floorH) / 2, pz, 0.6, floors * floorH, 0.6, isOffice ? Materials.grimeConcrete : Materials.cobble, false, true);
    });
    // Entrance canopy & doorstep facing fronting avenue
    loc.p(0, 3.05, halfD + 0.55, 3.4, 0.24, 1.3, isOffice ? Materials.metal : Materials.awningRed, false, true);

    for (let f = 0; f < floors; f++) {
      const yBase = 0.29 + f * floorH;
      const nextY = yBase + floorH;
      // Floor cornice belt course
      if (f > 0) {
        loc.p(0, yBase, halfD + 0.02, w + 0.24, 0.18, 0.24, Materials.grimeConcrete, false, false);
        loc.p(0, yBase, -halfD - 0.02, w + 0.24, 0.18, 0.24, Materials.grimeConcrete, false, false);
      }

      const buildWallSpan = (isFrontBack: boolean, offset: number, hasDoor: boolean) => {
        const segs = isFrontBack ? [-4.96, -2.48, 0, 2.48, 4.96] : [-4.5, -1.5, 1.5, 4.5];
        const segLen = isFrontBack ? 2.48 : 3.0;
        for (let s = 0; s < segs.length; s++) {
          const pos = segs[s];
          const isCenter = Math.abs(pos) < 1.7 && segs.length % 2 === 1 ? Math.abs(pos) < 0.5 : s === 1;
          if (f === 0 && hasDoor && isCenter) {
            loc.p(
              isFrontBack ? pos : offset,
              yBase + 3.3,
              isFrontBack ? offset : pos,
              isFrontBack ? segLen : 0.8,
              1.0,
              isFrontBack ? 0.8 : segLen,
              wallMat,
              true,
              true
            );
            continue;
          }
          const isWin = !isCenter && s !== 0 && s !== segs.length - 1;
          const bw = isFrontBack ? segLen : 0.8;
          const bd = isFrontBack ? 0.8 : segLen;
          const wx = isFrontBack ? pos : offset;
          const wz = isFrontBack ? offset : pos;
          if (isWin) {
            loc.p(wx, yBase + 0.55, wz, bw, 1.1, bd, wallMat, true, false);
            loc.p(wx, yBase + 1.85, wz, bw, 1.5, bd, isOffice || f % 2 === 1 ? Materials.modernGlass : Materials.window, true, false);
            loc.p(wx, yBase + 3.2, wz, bw, 1.2, bd, wallMat, true, true);
          } else {
            loc.p(wx, yBase + floorH / 2, wz, bw, floorH, bd, wallMat, true, true);
          }
        }
      };

      buildWallSpan(true, halfD - 0.4, true);
      buildWallSpan(true, -halfD + 0.4, true);
      buildWallSpan(false, halfW - 0.4, false);
      buildWallSpan(false, -halfW + 0.4, false);
      if (f === 0) {
        const doorMat = isOffice ? Materials.modernGlass : Materials.darkWood;
        addInteractiveDoor(cx, cz, rotY, 0, yBase, halfD - 0.4, 2.45, 2.75, 0.22, doorMat, isOffice ? 'Porta do Escritório' : 'Porta do Prédio');
        addInteractiveDoor(cx, cz, rotY, 0, yBase, -halfD + 0.4, 2.45, 2.75, 0.22, doorMat, 'Porta dos Fundos');
      }

      const partH = floorH - 0.3;
      loc.p(-3.75, yBase + partH / 2, 0, 4.9, partH, 0.45, Materials.stuccoBeige, true, false);
      loc.p(0, yBase + 3.05, 0, 2.6, 0.9, 0.45, Materials.stuccoBeige, true, false);
      loc.p(1.85, yBase + partH / 2, 0, 1.3, partH, 0.45, Materials.stuccoBeige, true, false);

      if (isOffice) {
        const [ox1, oz1] = loc.toWorld(-4.2, -3.4);
        addDetailedOfficeDesk(ox1, yBase, oz1, rotY);
        const [ox2, oz2] = loc.toWorld(-4.2, 3.4);
        addDetailedOfficeDesk(ox2, yBase, oz2, rotY + Math.PI);
        const [ox3, oz3] = loc.toWorld(1.2, -3.4);
        addDetailedOfficeDesk(ox3, yBase, oz3, rotY);
        loc.p(-1.2, yBase + 1.0, -4.8, 1.8, 2.0, 0.6, Materials.bookshelf, true, true);
        loc.p(1.4, yBase + 0.7, 4.6, 0.75, 1.4, 0.75, Materials.whiteConcrete, true, true);
        if (f === floors - 1) {
          addInteractiveSafe(cx, cz, rotY, -1.5, yBase, 4.4, ['ammo', 'scrap', 'grenade']);
        }
      } else {
        const [bx, bz] = loc.toWorld(-4.6, -3.6);
        addDetailedBed(bx, yBase, bz, rotY);
        const [wx, wz] = loc.toWorld(-1.6, -4.7);
        addWardrobe(wx, yBase, wz, rotY);
        const [sx, sz] = loc.toWorld(-4.0, 3.8);
        addDetailedSofa(sx, yBase, sz, rotY + Math.PI);
        const [ctx, ctz] = loc.toWorld(-3.6, 2.2);
        addCoffeeTableAndRug(ctx, yBase, ctz, rotY);
        const [tx, tz] = loc.toWorld(-1.0, 4.8);
        addDetailedCabinetTv(tx, yBase, tz, rotY + Math.PI);
        if (f === 0) {
          const [kx, kz] = loc.toWorld(1.4, -3.6);
          addDetailedKitchen(kx, yBase, kz, rotY);
        } else {
          const [dx, dz] = loc.toWorld(1.4, 3.2);
          addDetailedDiningSet(dx, yBase, dz, rotY);
        }
      }

      const slabY = nextY - 0.15;
      loc.p(-1.775, slabY, 0, 8.85, 0.3, d - 1.66, floorMat, true, true);
      loc.p(4.45, slabY, -4.1, 3.55, 0.3, 2.2, floorMat, true, true);
      loc.p(4.45, slabY, 3.75, 3.55, 0.3, 2.9, floorMat, true, true);
      buildStaircaseRotated(cx, cz, rotY, 4.45, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.wood, floorH);
    }

    const roofY = 0.29 + floors * floorH;
    loc.p(0, roofY + 0.52, -halfD + 0.3, w, 1.0, 0.5, Materials.grimeConcrete, true, true);
    loc.p(0, roofY + 0.52, halfD - 0.3, w, 1.0, 0.5, Materials.grimeConcrete, true, true);
    loc.p(-halfW + 0.3, roofY + 0.52, 0, 0.5, 1.0, d - 1.1, Materials.grimeConcrete, true, true);
    loc.p(halfW - 0.3, roofY + 0.52, 0, 0.5, 1.0, d - 1.1, Materials.grimeConcrete, true, true);
    // HVAC units, rooftop water tank on stilts & radio antenna
    loc.p(-3.2, roofY + 0.65, -2.5, 2.2, 1.3, 1.8, Materials.corrugatedMetal, true, true);
    loc.p(-3.2, roofY + 0.65, -1.55, 1.6, 0.7, 0.14, Materials.metal, false, false);
    loc.p(1.4, roofY + 0.55, -3.2, 1.5, 1.1, 1.4, Materials.grimeConcrete, true, true);
    [[-4.0, 2.0], [-2.4, 2.0], [-4.0, 3.6], [-2.4, 3.6]].forEach(([sx, sz]) => {
      loc.p(sx, roofY + 0.7, sz, 0.22, 1.4, 0.22, Materials.metal, false, false);
    });
    loc.p(-3.2, roofY + 2.0, 2.8, 1.9, 1.5, 1.9, Materials.wood, true, true);
    loc.p(-3.2, roofY + 2.85, 2.8, 2.1, 0.2, 2.1, Materials.rust, false, true);
    loc.p(5.6, roofY + 2.1, 4.6, 0.18, 4.2, 0.18, Materials.metal, false, false);
    loc.p(5.6, roofY + 4.3, 4.6, 0.28, 0.28, 0.28, Materials.redNeonGlow, false, false);

    loc.p(1.8, 2.9, halfD + 0.2, 0.35, 0.45, 0.35, Materials.brokenWindow, false, false);
    const [dx, dz] = loc.toWorld(-halfW - 1.3, -2.0);
    addDumpster(dx, dz, rotY + Math.PI / 2);
    const [px1, pz1] = loc.toWorld(-3.0, halfD + 1.3);
    addPlanterBox(px1, pz1, true);
    const [px2, pz2] = loc.toWorld(3.0, halfD + 1.3);
    addPlanterBox(px2, pz2, true);

    const [l1x, l1z] = loc.toWorld(-1.8, 2.0);
    const [l2x, l2z] = loc.toWorld(-3.0, -1.8);
    const [l3x, l3z] = loc.toWorld(0.6, 2.0);
    const [l4x, l4z] = loc.toWorld(0, -1.0);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: isOffice ? 'scrap' : 'food' },
      { x: l2x, y: 4.15, z: l2z, type: isOffice ? 'ammo' : 'water' },
      { x: l3x, y: 7.95, z: l3z, type: 'medkit' },
      { x: l4x, y: roofY + 0.15, z: l4z, type: isOffice ? 'grenade' : 'ammo' }
    );
  }

  function buildCornerShop(cx: number, cz: number, rotY = 0, wallMat: THREE.Material = Materials.stuccoSage): void {
    const w = 12;
    const d = 10;
    const hw = w / 2;
    const hd = d / 2;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.kitchenTile, true, false);
    loc.p(0, 2.2, -hd + 0.4, w, 4.0, 0.8, wallMat, true, true);
    loc.p(-hw + 0.4, 2.2, 0, 0.8, 4.0, d - 1.6, wallMat, true, true);
    loc.p(hw - 0.4, 2.2, 0, 0.8, 4.0, d - 1.6, wallMat, true, true);

    const doorZ = hd - 0.4;
    loc.p(-3.75, 0.65, doorZ, 4.5, 1.1, 0.8, wallMat, true, false);
    loc.p(-3.75, 2.1, doorZ, 4.5, 1.8, 0.6, Materials.modernGlass, true, false);
    loc.p(-3.75, 3.6, doorZ, 4.5, 1.2, 0.8, wallMat, true, true);

    loc.p(3.75, 0.65, doorZ, 4.5, 1.1, 0.8, wallMat, true, false);
    loc.p(3.75, 2.1, doorZ, 4.5, 1.8, 0.6, Materials.modernGlass, true, false);
    loc.p(3.75, 3.6, doorZ, 4.5, 1.2, 0.8, wallMat, true, true);
    loc.p(0, 3.6, doorZ, 3.0, 1.2, 0.8, wallMat, true, true);
    addInteractiveDoor(cx, cz, rotY, 0, 0.28, doorZ, 2.75, 2.7, 0.22, Materials.modernGlass, 'Porta da Loja');

    loc.p(0, 3.15, hd + 0.8, w - 0.8, 0.35, 1.6, Materials.awningRed, false, true, 0.25, 0, 0);
    loc.p(0, 4.44, 0, w + 0.8, 0.45, d + 0.8, Materials.slateRoof, true, true);

    const [ax1, az1] = loc.toWorld(-3.2, -0.8);
    addSupermarketAisle(ax1, 0.28, az1, rotY, 3.8);
    const [ax2, az2] = loc.toWorld(3.2, -0.8);
    addSupermarketAisle(ax2, 0.28, az2, rotY, 3.8);
    const [ckx, ckz] = loc.toWorld(0, -2.8);
    addCheckoutCounter(ckx, 0.28, ckz, rotY);
    const [tx, tz] = loc.toWorld(hw - 1.1, hd + 1.1);
    addTrashBin(tx, tz);

    alarmZones.push({ x: cx, y: 1.5, z: cz, radius: 7.2, label: 'Alarme da Loja', triggered: false });

    const [l1x, l1z] = loc.toWorld(-1.4, -0.2);
    const [l2x, l2z] = loc.toWorld(1.5, -1.6);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: 'water' },
      { x: l2x, y: 0.35, z: l2z, type: 'food' }
    );
  }

  function buildExplorableHouse(
    cx: number,
    cz: number,
    rotY = 0,
    width = 10,
    depth = 10,
    wallMat: THREE.Material = Materials.stuccoBeige,
    roofMat: THREE.Material = Materials.slateRoof,
    twoStory = false,
    overgrown = false
  ): void {
    const floors = twoStory ? 2 : 1;
    const wallH = 3.8;
    const halfW = width / 2;
    const halfD = depth / 2;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(width, depth, 'house');

    loc.p(0, 0.14, 0, width + 0.5, 0.16, depth + 0.5, Materials.cobble, false, false);
    loc.p(0, 0.22, 0, width - 0.6, 0.08, depth - 0.6, Materials.parquetFloor, true, false);

    for (let f = 0; f < floors; f++) {
      const yBase = 0.26 + f * wallH;
      for (let x = -halfW + 0.5; x <= halfW - 0.5; x += 1) {
        for (let z = -halfD + 0.5; z <= halfD - 0.5; z += 1) {
          const isN = Math.abs(z - (-halfD + 0.5)) < 0.1;
          const isS = Math.abs(z - (halfD - 0.5)) < 0.1;
          const isW = Math.abs(x - (-halfW + 0.5)) < 0.1;
          const isE = Math.abs(x - (halfW - 0.5)) < 0.1;
          if (!isN && !isS && !isW && !isE) continue;

          if (f === 0 && isS && Math.abs(x) < 0.9) {
            loc.p(x, yBase + 3.05, z, 1, 0.5, 1, Materials.darkWood, true, false);
            loc.p(x, yBase + 3.55, z, 1, 0.5, 1, wallMat, true, false);
            continue;
          }

          if ((isN || isS) && (isW || isE)) {
            loc.p(x, yBase + wallH / 2, z, 1, wallH, 1, Materials.cobble, true, true);
          } else {
            const isWin =
              ((Math.abs(Math.round(x)) === 2 || Math.abs(Math.round(x)) === 3) && (isN || isS)) ||
              ((Math.abs(Math.round(z)) === 2 || Math.abs(Math.round(z)) === 3) && (isW || isE));
            if (isWin) {
              loc.p(x, yBase + 0.5, z, 1, 1.0, 1, wallMat, true, false);
              loc.p(
                x,
                yBase + 1.9,
                z,
                1,
                1.8,
                1,
                overgrown && Math.round(x + z) % 2 === 0 ? Materials.brokenWindow : Materials.window,
                true,
                false
              );
              loc.p(x, yBase + 3.3, z, 1, 1.0, 1, wallMat, true, false);
            } else {
              loc.p(x, yBase + wallH / 2, z, 1, wallH, 1, wallMat, true, true);
            }
          }
        }
      }

      if (f === 0) {
        addInteractiveDoor(cx, cz, rotY, 0, yBase, halfD - 0.5, 1.9, 2.75, 0.22, Materials.wood, 'Porta da Casa');
        const [kx, kz] = loc.toWorld(-halfW + 2.4, -halfD + 1.5);
        addDetailedKitchen(kx, yBase, kz, rotY);
        const [dx, dz] = loc.toWorld(-halfW + 2.4, 1.4);
        addDetailedDiningSet(dx, yBase, dz, rotY);
        if (!twoStory) {
          const [bx, bz] = loc.toWorld(halfW - 2.0, -halfD + 2.1);
          addDetailedBed(bx, yBase, bz, rotY);
          const [wx, wz] = loc.toWorld(halfW - 1.8, 1.5);
          addWardrobe(wx, yBase, wz, rotY - Math.PI / 2);
        } else {
          const [sx, sz] = loc.toWorld(0.6, -3.4);
          addDetailedSofa(sx, yBase, sz, rotY);
          const [ctx, ctz] = loc.toWorld(0.4, 0.8);
          addCoffeeTableAndRug(ctx, yBase, ctz, rotY);
        }
        const [tx, tz] = loc.toWorld(-halfW + 2.0, halfD - 1.4);
        addDetailedCabinetTv(tx, yBase, tz, rotY + Math.PI);
      }

      if (twoStory && f === 0) {
        const slabY = yBase + wallH - 0.15;
        loc.p(-1.35, slabY, 0, 5.30, 0.3, depth - 2.08, Materials.parquetFloor, true, true);
        loc.p(2.65, slabY, -(halfD - 1.8), 2.68, 0.3, 1.5, Materials.parquetFloor, true, true);
        loc.p(2.65, slabY, halfD - 2.05, 2.68, 0.3, 2.1, Materials.parquetFloor, true, true);
        buildStaircaseRotated(cx, cz, rotY, 2.65, yBase, -1.75, 6, 0, 0.95, 1.6, Materials.wood, wallH);
      } else if (twoStory && f === 1) {
        const [bx, bz] = loc.toWorld(-halfW + 2.0, -halfD + 2.2);
        addDetailedBed(bx, yBase, bz, rotY);
        const [wx, wz] = loc.toWorld(0, -halfD + 1.4);
        addWardrobe(wx, yBase, wz, rotY);
        const [ox, oz] = loc.toWorld(-halfW + 2.2, halfD - 1.8);
        addDetailedOfficeDesk(ox, yBase, oz, rotY + Math.PI);
      }
    }

    const topY = 0.26 + floors * wallH;
    const roofSteps = Math.ceil(width / 2) + 1;
    for (let s = 0; s < roofSteps; s++) {
      const rw = width + 1.8 - s * 2;
      if (rw > 0) {
        loc.p(0, topY + 0.35 + s * 0.68, 0, rw, 0.68, depth + 1.6, roofMat, false, true);
      }
    }
    loc.p(halfW - 1.5, topY + 2.2, -halfD + 1.5, 1.1, 4.0, 1.1, Materials.darkBrick, false, true);

    const [lx, lz] = loc.toWorld(1.4, halfD + 0.4);
    addBlock(lx, 2.6, lz, 0.35, 0.45, 0.35, Materials.brokenWindow, false, false);

    if (overgrown) {
      loc.decal(-halfW + 2, topY - 1.4, halfD + 0.08, 3.0, 2.8, Materials.vine, 0);
      const [ox, oz] = loc.toWorld(halfW + 1.2, halfD - 1.0);
      addOvergrowth(ox, oz, 0.85, 0.16);
    } else {
      const [px, pz] = loc.toWorld(-2.2, halfD + 1.1);
      addPlanterBox(px, pz, true);
      const [bx, bz] = loc.toWorld(2.4, halfD + 1.0);
      addTrashBin(bx, bz);
    }

    const [hl1x, hl1z] = loc.toWorld(-1.6, -1.0);
    lootSpawns.push({ x: hl1x, y: 0.35, z: hl1z, type: overgrown ? 'water' : 'food' });
    if (twoStory) {
      const [hl2x, hl2z] = loc.toWorld(-1.5, 0.4);
      lootSpawns.push(
        { x: hl2x, y: 4.15, z: hl2z, type: 'ammo' },
        { x: cx, y: 4.15, z: cz, type: 'medkit' }
      );
    }
  }

  function buildSupermarket(cx: number, cz: number, rotY = 0): void {
    const w = 16;
    const d = 12;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.tileFloor, true, false);
    loc.p(0, 2.6, -d / 2 + 0.5, w, 5.0, 1, Materials.mossyStoneBrick, true, true);
    loc.p(-w / 2 + 0.5, 2.6, 0, 1, 5.0, d - 2.0, Materials.mossyStoneBrick, true, true);
    loc.p(w / 2 - 0.5, 2.6, 0, 1, 5.0, d - 2.0, Materials.mossyStoneBrick, true, true);

    loc.p(-4.8, 0.7, d / 2 - 0.5, 6.4, 1.2, 1, Materials.whiteConcrete, true, false);
    loc.p(-4.8, 2.5, d / 2 - 0.5, 6.4, 2.4, 1, Materials.brokenWindow, true, false);
    loc.p(-4.8, 4.4, d / 2 - 0.5, 6.4, 1.4, 1, Materials.whiteConcrete, true, false);

    loc.p(4.8, 0.7, d / 2 - 0.5, 6.4, 1.2, 1, Materials.whiteConcrete, true, false);
    loc.p(4.8, 2.5, d / 2 - 0.5, 6.4, 2.4, 1, Materials.boardedWood, true, false);
    loc.p(4.8, 4.4, d / 2 - 0.5, 6.4, 1.4, 1, Materials.whiteConcrete, true, false);

    loc.p(0, 4.4, d / 2 - 0.5, 3.2, 1.4, 1, Materials.whiteConcrete, true, false);
    addInteractiveDoor(cx, cz, rotY, 0, 0.28, d / 2 - 0.5, 3.1, 3.2, 0.22, Materials.modernGlass, 'Porta do Mercado');
    loc.p(0, 5.6, d / 2 + 0.25, 11.6, 1.3, 0.6, Materials.blueWall, false, true);
    loc.p(0, 5.6, d / 2 + 0.58, 10.4, 0.9, 0.12, Materials.marketSign, false, false);
    loc.p(0, 5.36, 0, w + 0.8, 0.5, d + 0.8, Materials.slateRoof, true, true);

    [-4.6, -1.6, 1.6, 4.6].forEach((gx) => {
      const [ax, az] = loc.toWorld(gx, -1.6);
      addSupermarketAisle(ax, 0.28, az, rotY, 4.8);
    });
    const [ck1x, ck1z] = loc.toWorld(-3.6, 3.2);
    addCheckoutCounter(ck1x, 0.28, ck1z, rotY);
    const [ck2x, ck2z] = loc.toWorld(3.6, 3.2);
    addCheckoutCounter(ck2x, 0.28, ck2z, rotY);
    // Refrigerated cold display along back wall
    loc.p(-3.5, 1.25, -4.8, 4.2, 2.1, 0.8, Materials.whiteConcrete, true, true);
    loc.p(-3.5, 1.45, -4.38, 3.8, 1.2, 0.06, Materials.modernGlass, false, false);
    loc.p(3.5, 1.25, -4.8, 4.2, 2.1, 0.8, Materials.whiteConcrete, true, true);
    loc.p(3.5, 1.45, -4.38, 3.8, 1.2, 0.06, Materials.modernGlass, false, false);

    const [dx, dz] = loc.toWorld(w / 2 + 1.3, -2.0);
    addDumpster(dx, dz, rotY + Math.PI / 2);
    loc.decal(-4.5, 3.7, d / 2 + 0.15, 4.0, 3.2, Materials.vine, 0);

    // Hospital keycard on supermarket counter + storefront alarm
    const [hkx, hkz] = loc.toWorld(-3.6, 2.1);
    addKeyPickup(hkx, 0.32, hkz, 'hospital', 'Chave da Farmácia');
    alarmZones.push({ x: cx, y: 1.5, z: cz, radius: 8.5, label: 'Alarme do Supermercado', triggered: false });

    const [sx1, sz1] = loc.toWorld(-3.1, 0);
    const [sx2, sz2] = loc.toWorld(3.1, 0);
    const [sx3, sz3] = loc.toWorld(0, -3.5);
    lootSpawns.push(
      { x: sx1, y: 0.35, z: sz1, type: 'food' },
      { x: sx2, y: 0.35, z: sz2, type: 'water' },
      { x: sx3, y: 0.35, z: sz3, type: 'scrap' }
    );
  }

  function buildPoliceClinic(cx: number, cz: number, rotY = 0, isHospital = false): void {
    const w = 14;
    const d = 12;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, isHospital ? 'hospital' : 'police');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.tileFloor, true, false);
    const wallMat = isHospital ? Materials.whiteConcrete : Materials.stuccoBlue;
    const accentMat = isHospital ? Materials.redMetal : Materials.blueWall;

    loc.p(0, 2.2, -d / 2 + 0.5, w, 4.2, 1, wallMat, true, true);
    loc.p(-w / 2 + 0.5, 2.2, 0, 1, 4.2, d - 2.0, wallMat, true, true);
    loc.p(w / 2 - 0.5, 2.2, 0, 1, 4.2, d - 2.0, wallMat, true, true);
    loc.p(-4.25, 2.2, d / 2 - 0.5, 5.5, 4.2, 1, wallMat, true, true);
    loc.p(4.25, 2.2, d / 2 - 0.5, 5.5, 4.2, 1, wallMat, true, true);
    loc.p(0, 3.6, d / 2 - 0.5, 3.0, 1.4, 1, accentMat, true, false);
    addInteractiveDoor(
      cx,
      cz,
      rotY,
      0,
      0.28,
      d / 2 - 0.5,
      2.8,
      2.6,
      0.24,
      isHospital ? Materials.modernGlass : Materials.darkWood,
      isHospital ? 'Porta do Hospital' : 'Porta da Delegacia'
    );

    if (isHospital) {
      const [bx1, bz1] = loc.toWorld(-4.6, -2.6);
      addMedicalGurney(bx1, 0.28, bz1, rotY);
      const [bx2, bz2] = loc.toWorld(-2.0, -2.6);
      addMedicalGurney(bx2, 0.28, bz2, rotY);
      const [bx3, bz3] = loc.toWorld(-4.6, 2.2);
      addMedicalGurney(bx3, 0.28, bz3, rotY + Math.PI / 2);
      // Locked Pharmacy Room (right back, clear of staircase corridor at x>=3.1)
      loc.p(-0.1, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.whiteConcrete, true, true);
      loc.p(2.9, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.whiteConcrete, true, true);
      loc.p(0.35, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.whiteConcrete, true, true);
      loc.p(2.45, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.whiteConcrete, true, true);
      loc.p(1.4, 3.6, -1.6, 1.8, 1.2, 0.4, Materials.redMetal, true, true);
      addInteractiveDoor(cx, cz, rotY, 1.4, 0.28, -1.6, 1.6, 2.7, 0.24, Materials.steelSafe, 'Farmácia Trancada', 'hospital');
      loc.decal(1.4, 2.3, -1.36, 1.6, 0.78, Materials.graffitiArmory, 0);
      addInteractiveSafe(cx, cz, rotY, 1.4, 0.28, -4.1, ['medkit', 'grenade', 'medkit']);

      const [ox, oz] = loc.toWorld(-0.4, 2.2);
      addDetailedOfficeDesk(ox, 0.28, oz, rotY + Math.PI);
      loc.p(0, 5.4, d / 2 + 0.1, 2.6, 0.7, 0.18, Materials.redNeonGlow, false, false);
      loc.p(0, 5.4, d / 2 + 0.1, 0.7, 2.2, 0.24, Materials.redNeonGlow, false, false);

      const [h1x, h1z] = loc.toWorld(-3.2, 0);
      const [h2x, h2z] = loc.toWorld(1.7, -2.9);
      const [h3x, h3z] = loc.toWorld(-1.5, 0);
      lootSpawns.push(
        { x: h1x, y: 0.35, z: h1z, type: 'medkit' },
        { x: h2x, y: 0.35, z: h2z, type: 'medkit' },
        { x: h3x, y: 4.65, z: h3z, type: 'medkit' }
      );
    } else {
      // Police Station ("Delegacia"): Reception desks, jail cell, locked Armory Vault with Shotgun + Quarantine Keycard!
      const [ox1, oz1] = loc.toWorld(-3.4, 2.2);
      addDetailedOfficeDesk(ox1, 0.28, oz1, rotY + Math.PI);
      const [ox2, oz2] = loc.toWorld(1.8, 2.2);
      addDetailedOfficeDesk(ox2, 0.28, oz2, rotY + Math.PI);
      const [jcx, jcz] = loc.toWorld(-3.6, -2.2);
      addJailCellAndArmory(jcx, 0.28, jcz, rotY);

      // Enclosed Armory Vault (x in [-0.4, 2.8], z in [-5.0, -1.6], clear of jail [-5.8..-1.4] and stairs [4.1..5.9])
      loc.p(-0.4, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.grimeConcrete, true, true);
      loc.p(2.8, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.grimeConcrete, true, true);
      loc.p(0.0, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.grimeConcrete, true, true);
      loc.p(2.4, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.grimeConcrete, true, true);
      loc.p(1.2, 3.6, -1.6, 1.9, 1.2, 0.4, Materials.blueWall, true, true);
      addInteractiveDoor(cx, cz, rotY, 1.2, 0.28, -1.6, 1.7, 2.7, 0.24, Materials.steelSafe, 'Arsenal Trancado', 'police');
      loc.decal(1.2, 2.3, -1.36, 1.7, 0.82, Materials.graffitiArmory, 0);
      addInteractiveSafe(cx, cz, rotY, 1.2, 0.28, -4.3, ['ammo', 'grenade', 'ammo']);
      const [sgx, sgz] = loc.toWorld(0.55, -2.9);
      addWeaponPickup(sgx, 0.35, sgz, 'shotgun', 'Escopeta Tática 12G');
      const [qkx, qkz] = loc.toWorld(1.85, -2.9);
      addKeyPickup(qkx, 0.35, qkz, 'quarantine', 'Cartão Quarentena');

      loc.p(0, 5.3, d / 2 + 0.25, 6.8, 1.5, 0.3, Materials.blueWall, false, true);
      loc.p(0, 5.3, d / 2 + 0.44, 6.2, 1.2, 0.08, Materials.policeSign, false, false);
      loc.p(-2.5, 4.9, d / 2 + 0.1, 0.6, 0.3, 0.4, Materials.blueMetal, false, false);
      loc.p(2.5, 4.9, d / 2 + 0.1, 0.6, 0.3, 0.4, Materials.redNeonGlow, false, false);

      const [p1x, p1z] = loc.toWorld(1.2, -2.4);
      const [p2x, p2z] = loc.toWorld(-3.6, -3.6);
      const [p3x, p3z] = loc.toWorld(-1.5, 0);
      lootSpawns.push(
        { x: p1x, y: 0.35, z: p1z, type: 'ammo' },
        { x: p2x, y: 0.35, z: p2z, type: 'scrap' },
        { x: p3x, y: 4.65, z: p3z, type: 'grenade' }
      );
    }

    loc.p(-2.05, 4.52, 0, 9.90, 0.4, d, Materials.slateRoof, true, true);
    loc.p(4.95, 4.52, -4.45, 4.1, 0.4, 3.1, Materials.slateRoof, true, true);
    loc.p(4.95, 4.52, 4.10, 4.1, 0.4, 3.8, Materials.slateRoof, true, true);
    buildStaircaseRotated(cx, cz, rotY, 4.65, 0.28, -2.35, 7, 0, 1.0, 1.8, Materials.metal, 4.44);
    const [dx, dz] = loc.toWorld(-w / 2 - 1.3, 0);
    addDumpster(dx, dz, rotY + Math.PI / 2);
  }

  function buildRuinedChurch(cx: number, cz: number, rotY = 0): void {
    const w = 12;
    const d = 18;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.cobble, true, false);
    loc.p(-w / 2 + 0.5, 2.8, 0, 1, 5.4, d - 2.0, Materials.mossyStoneBrick, true, true);
    loc.p(w / 2 - 0.5, 2.8, 0, 1, 5.4, d - 2.0, Materials.mossyStoneBrick, true, true);
    loc.p(0, 2.8, -d / 2 + 0.5, w, 5.4, 1, Materials.mossyStoneBrick, true, true);

    loc.p(-3.8, 2.8, d / 2 - 0.5, 4.4, 5.4, 1, Materials.mossyStoneBrick, true, true);
    loc.p(3.8, 2.8, d / 2 - 0.5, 4.4, 5.4, 1, Materials.mossyStoneBrick, true, true);
    loc.p(0, 4.4, d / 2 - 0.5, 3.2, 2.2, 1, Materials.mossyStoneBrick, true, true);
    addInteractiveDoor(cx, cz, rotY, 0, 0.28, d / 2 - 0.5, 2.9, 3.0, 0.28, Materials.darkWood, 'Portal da Igreja');

    loc.p(0, 8.62, d / 2 - 2.2, 4.4, 6.2, 4.4, Materials.mossyStoneBrick, true, true);
    loc.p(0, 13.02, d / 2 - 2.2, 3.0, 2.8, 3.0, Materials.slateRoof, false, true);
    loc.p(0, 15.62, d / 2 - 2.2, 1.4, 2.8, 1.4, Materials.slateRoof, false, true);
    loc.p(0, 17.82, d / 2 - 2.2, 0.45, 2.2, 0.45, Materials.rust, false, true);

    loc.p(0, 6.0, -3.5, w + 1.0, 0.7, 9.0, Materials.slateRoof, false, true);
    loc.p(0, 6.9, -3.5, w - 3.0, 0.7, 9.0, Materials.slateRoof, false, true);
    loc.p(0, 7.6, -3.5, w - 6.5, 0.6, 9.0, Materials.slateRoof, false, true);

    [-2.5, 0, 2.5].forEach((pz) => {
      const [bx1, bz1] = loc.toWorld(-2.8, pz);
      addBench(bx1, bz1, rotY, 0.28);
      const [bx2, bz2] = loc.toWorld(2.8, pz);
      addBench(bx2, bz2, rotY, 0.28);
    });
    const [ax, az] = loc.toWorld(0, -6.2);
    addChurchAltar(ax, 0.28, az, rotY);

    loc.decal(-2.0, 8.75, d / 2 - 0.02, 3.2, 4.5, Materials.vine, 0);
    loc.decal(-3.6, 2.5, d / 2 + 0.06, 2.4, 1.15, Materials.graffitiShelter, 0);
    loc.p(2.5, 5.8, 2.0, 4.2, 1.2, 4.2, Materials.leaves, false, true);
    const [c1x, c1z] = loc.toWorld(0, -4.4);
    const [c2x, c2z] = loc.toWorld(0, 1.5);
    lootSpawns.push(
      { x: c1x, y: 0.35, z: c1z, type: 'medkit' },
      { x: c2x, y: 0.35, z: c2z, type: 'water' }
    );
  }

  function buildWoodenWatchtower(cx: number, cz: number, rotY = 0): void {
    const h = 8.4;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(5.2, 5.2, 'special');
    [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].forEach(([ox, oz]) => {
      loc.p(ox, h / 2, oz, 0.45, h, 0.45, Materials.darkWood, true, true);
    });
    loc.p(0, 4.4, 0, 4.4, 0.35, 4.4, Materials.wood, true, true);
    loc.p(0, h, 0, 4.8, 0.35, 4.8, Materials.wood, true, true);
    loc.p(0, h + 0.73, 2.2, 4.8, 1.1, 0.3, Materials.darkWood, true, false);
    loc.p(0, h + 0.73, -2.2, 4.8, 1.1, 0.3, Materials.darkWood, true, false);
    loc.p(0, h + 3.2, 0, 5.2, 0.35, 5.2, Materials.slateRoof, false, true);
    [[-2.0, -2.0], [2.0, -2.0], [-2.0, 2.0], [2.0, 2.0]].forEach(([ox, oz]) => {
      loc.p(ox, h + 1.6, oz, 0.35, 2.8, 0.35, Materials.darkWood, false, true);
    });
    loc.p(-3.25, h, 0.0, 1.8, 0.35, 2.4, Materials.wood, true, true);
    loc.p(-2.30, h, 0.0, 0.8, 0.35, 2.4, Materials.wood, true, true);
    buildStaircaseRotated(cx, cz, rotY, -3.25, 0, 4.4, 10, 0, -0.72, 1.5, Materials.wood, h + 0.175);
    addKeyPickup(cx - 0.8, 4.55, cz, 'police', 'Chave da Delegacia');
    addWeaponPickup(cx + 0.8, h + 0.18, cz, 'rifle', 'Rifle de Caça');
    lootSpawns.push({ x: cx, y: 4.6, z: cz, type: 'ammo' }, { x: cx, y: 8.6, z: cz, type: 'grenade' });
  }

  function buildHighwayOverpass(cx: number, cz: number, rotY = 0): void {
    const deckY = 7.8;
    const loc = createLocal(cx, cz, rotY);
    loc.p(0, deckY, 0, 292, 0.9, 8.2, Materials.mossyStoneBrick, true, true);
    loc.p(0, deckY + 0.48, 0, 292, 0.08, 7.2, Materials.asphalt, false, false);
    loc.p(0, deckY + 0.9, -3.9, 292, 0.9, 0.4, Materials.grimeConcrete, true, false);
    loc.p(0, deckY + 0.9, 3.9, 292, 0.9, 0.4, Materials.grimeConcrete, true, false);
    [-124, -104, -82, -62, -34, -14, 14, 34, 62, 82, 104, 124].forEach((px) => {
      loc.p(px, deckY / 2, -2.6, 1.6, deckY, 1.6, Materials.mossyStoneBrick, true, true);
      loc.p(px, deckY / 2, 2.6, 1.6, deckY, 1.6, Materials.mossyStoneBrick, true, true);
      loc.decal(px, deckY - 2.6, 3.6, 2.2, 4.5, Materials.vine, 0);
    });
    [-86, -42, -12, 22, 68, 108].forEach((gx) => {
      loc.p(gx, deckY + 0.85, 1.5, 2.4, 0.8, 2.0, Materials.leaves, false, true);
    });
    lootSpawns.push({ x: cx, y: 8.3, z: cz, type: 'grenade' });
  }

  function buildFerrisWheel(cx: number, cz: number, rotY = 0): void {
    const r = 16;
    const hubY = 20;
    const loc = createLocal(cx, cz, rotY);
    loc.p(-6, hubY / 2, 0, 1.2, hubY + 2, 1.2, Materials.rust, false, false, 0, 0, -0.35);
    loc.p(6, hubY / 2, 0, 1.2, hubY + 2, 1.2, Materials.rust, false, false, 0, 0, 0.35);
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const gx = Math.cos(a) * r;
      const gy = hubY + Math.sin(a) * r;
      loc.p(gx, gy, 0, 1.6, 1.8, 1.8, i % 2 === 0 ? Materials.rust : Materials.redMetal, false, false);
      loc.p(Math.cos(a) * (r * 0.5), hubY + Math.sin(a) * (r * 0.5), 0, r, 0.35, 0.35, Materials.metal, false, false, 0, 0, a);
    }
  }

  function buildRustedSchoolBus(x: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const bw = 3.2 * c + 9.0 * s;
    const bd = 3.2 * s + 9.0 * c;
    colliders.push({ minX: x - bw / 2, maxX: x + bw / 2, minY: 0, maxY: 2.9, minZ: z - bd / 2, maxZ: z + bd / 2 });

    loc.p(0, 1.0, 0, 3.0, 1.4, 8.8, Materials.schoolBusRust, false, true);
    loc.p(0, 2.15, -0.35, 2.85, 1.25, 6.8, Materials.schoolBusRust, false, true);
    loc.p(0, 2.15, 3.06, 2.6, 0.85, 0.14, Materials.brokenWindow, false, true);
    // Front engine grille, chrome bumpers & headlights
    loc.p(0, 0.96, 4.44, 1.85, 0.72, 0.14, Materials.rust, false, false);
    loc.p(0, 0.48, 4.48, 3.08, 0.24, 0.22, Materials.metal, false, true);
    loc.p(0, 0.48, -4.46, 3.08, 0.24, 0.22, Materials.metal, false, true);
    loc.p(-1.08, 0.96, 4.44, 0.34, 0.28, 0.1, Materials.headlightGlow, false, false);
    loc.p(1.08, 0.96, 4.44, 0.34, 0.28, 0.1, Materials.headlightGlow, false, false);
    for (let z0 = -3.0; z0 <= 2.4; z0 += 1.35) {
      loc.p(-1.44, 2.15, z0, 0.1, 0.78, 0.92, Materials.brokenWindow, false, true);
      loc.p(1.44, 2.15, z0, 0.1, 0.78, 0.92, Materials.brokenWindow, false, true);
    }
    [[-1.25, -2.7], [1.25, -2.7], [-1.25, 2.7], [1.25, 2.7]].forEach(([wx, wz]) => {
      loc.p(wx, 0.48, wz, 0.46, 0.94, 0.94, Materials.metal, false, true);
      loc.p(wx + (wx < 0 ? -0.22 : 0.22), 0.48, wz, 0.08, 0.44, 0.44, Materials.rust, false, false);
    });
    loc.p(0.2, 2.84, -0.6, 2.4, 0.12, 3.8, Materials.moss, false, true);
    addWeedCluster(x, z, 7, 3.2, 0.04);
  }

  function buildVoxelCar(x: number, z: number, bodyMat: THREE.Material, rotY = 0, isPolice = false): void {
    const baseY = Math.max(Math.abs(x), Math.abs(z)) > CITY_HALF_SIZE ? terrainY(x, z) : 0;
    const loc = createLocal(x, z, rotY, baseY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const cw = 2.2 * c + 4.2 * s;
    const cd = 2.2 * s + 4.2 * c;
    colliders.push({ minX: x - cw / 2, maxX: x + cw / 2, minY: baseY, maxY: baseY + 1.55, minZ: z - cd / 2, maxZ: z + cd / 2 });

    loc.p(0, 0.65, 0, 2.1, 0.7, 4.2, bodyMat, false, true);
    loc.p(0, 1.25, -0.2, 1.85, 0.6, 2.2, bodyMat, false, true);
    loc.p(0, 1.25, 0.92, 1.75, 0.48, 0.12, Materials.brokenWindow, false, true);
    loc.p(0, 1.25, -1.32, 1.75, 0.48, 0.12, Materials.brokenWindow, false, true);
    // Side cabin windows, bumpers, front radiator grille & wheel hubcaps
    loc.p(-0.94, 1.25, -0.2, 0.08, 0.44, 1.65, Materials.brokenWindow, false, false);
    loc.p(0.94, 1.25, -0.2, 0.08, 0.44, 1.65, Materials.brokenWindow, false, false);
    loc.p(0, 0.36, 2.14, 2.16, 0.22, 0.16, Materials.metal, false, true);
    loc.p(0, 0.36, -2.14, 2.16, 0.22, 0.16, Materials.metal, false, true);
    loc.p(0, 0.66, 2.12, 0.92, 0.3, 0.08, Materials.rust, false, false);
    [[-1.0, 1.3], [1.0, 1.3], [-1.0, -1.3], [1.0, -1.3]].forEach(([wx, wz]) => {
      loc.p(wx, 0.35, wz, 0.32, 0.72, 0.72, Materials.metal, false, true);
      loc.p(wx + (wx < 0 ? -0.15 : 0.15), 0.35, wz, 0.06, 0.34, 0.34, Materials.grimeConcrete, false, false);
    });
    loc.p(-0.7, 0.68, 2.12, 0.35, 0.25, 0.08, Materials.headlightGlow, false, false);
    loc.p(0.7, 0.68, 2.12, 0.35, 0.25, 0.08, Materials.headlightGlow, false, false);
    loc.p(-0.72, 0.68, -2.12, 0.34, 0.22, 0.08, Materials.redNeonGlow, false, false);
    loc.p(0.72, 0.68, -2.12, 0.34, 0.22, 0.08, Materials.redNeonGlow, false, false);
    if (isPolice) {
      loc.p(-0.4, 1.62, -0.2, 0.45, 0.16, 0.32, Materials.redNeonGlow, false, false);
      loc.p(0.4, 1.62, -0.2, 0.45, 0.16, 0.32, Materials.blueMetal, false, false);
    }
    if (baseY > 0.05) {
      loc.p(0, 0.12, 0, 2.5, 0.2, 4.4, Materials.moss, false, false);
    }

    // Hinged openable rear trunk lid with loot chance
    const trunkHinge = loc.toWorld(0, -1.32);
    const trunkPivot = new THREE.Group();
    trunkPivot.rotation.order = 'YXZ';
    trunkPivot.position.set(trunkHinge[0], baseY + 1.01, trunkHinge[1]);
    trunkPivot.rotation.y = rotY;
    const lidMesh = new THREE.Mesh(prepareStandaloneBoxGeo(1.94, 0.1, 0.76, bodyMat), bodyMat);
    lidMesh.position.set(0, 0.05, -0.38);
    lidMesh.castShadow = !isSoftwareGl;
    lidMesh.receiveShadow = true;
    const latchMesh = new THREE.Mesh(prepareStandaloneBoxGeo(0.28, 0.06, 0.06, Materials.silverCar), Materials.silverCar);
    latchMesh.position.set(0, 0.09, -0.73);
    trunkPivot.add(lidMesh, latchMesh);
    worldGroup.add(trunkPivot);

    const [tx, tz] = loc.toWorld(0, -2.02);
    interactables.push({
      id: `int_${interactSeq++}`,
      kind: 'trunk',
      x: tx,
      y: baseY + 0.9,
      z: tz,
      pivot: trunkPivot,
      isOpen: false,
      isBroken: false,
      looted: false,
      animProgress: 0,
      openDir: { x: -Math.sin(rotY), z: -Math.cos(rotY) },
      openAngle: Math.PI * 0.42,
      closedAngle: 0,
      spawnOffsetY: 0.65,
      lootPool: isPolice ? ['ammo', 'medkit', 'grenade', 'scrap'] : ['food', 'water', 'scrap', 'ammo'],
      lootChance: isPolice ? 0.78 : 0.68,
      label: isPolice ? 'Porta-malas da Viatura' : 'Porta-malas',
    });

    if (baseY <= 0.05 && hashPos(x, z) > 0.65) {
      alarmZones.push({ x, y: 0.7, z, radius: 5.2, label: 'Alarme do Carro', triggered: false });
    }
    addWeedCluster(x, z, 5, 2.1, baseY + 0.04);
  }

  function buildVoxelVan(x: number, z: number, bodyMat: THREE.Material, rotY = 0): void {
    const baseY = Math.max(Math.abs(x), Math.abs(z)) > CITY_HALF_SIZE ? terrainY(x, z) : 0;
    const loc = createLocal(x, z, rotY, baseY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const vw = 2.4 * c + 5.2 * s;
    const vd = 2.4 * s + 5.2 * c;
    colliders.push({ minX: x - vw / 2, maxX: x + vw / 2, minY: baseY, maxY: baseY + 2.1, minZ: z - vd / 2, maxZ: z + vd / 2 });

    loc.p(0, 0.9, 0, 2.3, 1.2, 5.0, bodyMat, false, true);
    loc.p(0, 1.75, -0.4, 2.2, 0.7, 4.0, bodyMat, false, true);
    loc.p(0, 1.55, 1.85, 2.0, 0.65, 0.16, Materials.brokenWindow, false, true);
    loc.p(0, 0.42, 2.54, 2.36, 0.24, 0.16, Materials.metal, false, true);
    loc.p(0, 0.42, -2.54, 2.36, 0.24, 0.16, Materials.metal, false, true);
    loc.p(0, 0.74, 2.52, 0.96, 0.32, 0.08, Materials.rust, false, false);
    [[-1.1, 1.6], [1.1, 1.6], [-1.1, -1.6], [1.1, -1.6]].forEach(([wx, wz]) => {
      loc.p(wx, 0.4, wz, 0.36, 0.82, 0.82, Materials.metal, false, true);
      loc.p(wx + (wx < 0 ? -0.17 : 0.17), 0.4, wz, 0.06, 0.38, 0.38, Materials.grimeConcrete, false, false);
    });
    loc.p(-0.75, 0.72, 2.52, 0.36, 0.25, 0.08, Materials.headlightGlow, false, false);
    loc.p(0.75, 0.72, 2.52, 0.36, 0.25, 0.08, Materials.headlightGlow, false, false);

    // Hinged rear hatch for van/ambulance
    const hatchHinge = loc.toWorld(0, -2.51);
    const hatchPivot = new THREE.Group();
    hatchPivot.rotation.order = 'YXZ';
    hatchPivot.position.set(hatchHinge[0], baseY + 1.92, hatchHinge[1]);
    hatchPivot.rotation.y = rotY;
    const hatchLeaf = new THREE.Mesh(prepareStandaloneBoxGeo(2.05, 1.15, 0.12, bodyMat), bodyMat);
    hatchLeaf.position.set(0, -0.58, -0.06);
    hatchLeaf.castShadow = !isSoftwareGl;
    hatchLeaf.receiveShadow = true;
    const hatchHandle = new THREE.Mesh(prepareStandaloneBoxGeo(0.32, 0.08, 0.06, Materials.silverCar), Materials.silverCar);
    hatchHandle.position.set(0, -1.0, -0.14);
    hatchPivot.add(hatchLeaf, hatchHandle);
    worldGroup.add(hatchPivot);

    const [tx, tz] = loc.toWorld(0, -2.55);
    interactables.push({
      id: `int_${interactSeq++}`,
      kind: 'trunk',
      x: tx,
      y: baseY + 1.0,
      z: tz,
      pivot: hatchPivot,
      isOpen: false,
      isBroken: false,
      looted: false,
      animProgress: 0,
      openDir: { x: -Math.sin(rotY), z: -Math.cos(rotY) },
      openAngle: Math.PI * 0.44,
      closedAngle: 0,
      spawnOffsetY: 0.75,
      lootPool: ['medkit', 'food', 'water', 'scrap', 'ammo'],
      lootChance: 0.74,
      label: 'Porta-malas da Van',
    });

    addWeedCluster(x, z, 5, 2.4, baseY + 0.04);
  }

  function addTallGrassPatch(cx: number, cz: number, count = 11, radius = 3.6, baseY?: number): void {
    const palette = [0x6e9c38, 0x56822b, 0x7ba842, 0x4c7524, 0x8db34b];
    for (let i = 0; i < count; i++) {
      const h = hashPos(cx * 0.7 + i * 3.1, cz * 0.9 - i * 2.3);
      const h2 = hashPos(cz * 1.1 + i * 5.7, cx * 0.5 + i);
      const ang = h * Math.PI * 2;
      const dist = Math.sqrt(h2) * radius;
      const px = cx + Math.cos(ang) * dist;
      const pz = cz + Math.sin(ang) * dist;
      const gy = baseY !== undefined ? baseY : terrainY(px, pz);
      if (gy < CREEK_WATER_Y + 0.08 && Math.max(Math.abs(px), Math.abs(pz)) > CITY_HALF_SIZE) continue;
      const scaleY = 0.86 + (h * 0.55);
      const scaleXZ = 0.95 + (h2 * 0.45);
      dummy.position.set(px, gy + (1.35 * scaleY) / 2 - 0.05, pz);
      dummy.rotation.set(0.04 * Math.sin(i), h * Math.PI, 0.04 * Math.cos(i));
      dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      dummy.updateMatrix();
      pushInstanceBucket(tallGrassBuckets, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]), px, pz);
    }
  }

  function addForestFernCluster(cx: number, cz: number, count = 5, radius = 3.2, baseY?: number): void {
    const palette = [0x3d7a2b, 0x2f6823, 0x4b8f34, 0x356e28];
    for (let i = 0; i < count; i++) {
      const h = hashPos(cx * 0.83 + i * 4.1, cz * 0.77 - i * 3.7);
      const h2 = hashPos(cz * 1.13 + i * 2.9, cx * 0.61 + i * 1.7);
      const ang = h * Math.PI * 2;
      const dist = Math.sqrt(h2) * radius;
      const px = cx + Math.cos(ang) * dist;
      const pz = cz + Math.sin(ang) * dist;
      const gy = baseY !== undefined ? baseY : terrainY(px, pz);
      if (gy < CREEK_WATER_Y + 0.08 && Math.max(Math.abs(px), Math.abs(pz)) > CITY_HALF_SIZE) continue;
      const sXZ = 0.8 + h * 0.6;
      const sY = 0.65 + h2 * 0.55;
      dummy.position.set(px, gy + 0.34 * sY, pz);
      dummy.rotation.set(0.24 * Math.sin(i * 1.3), h * Math.PI * 2, 0.24 * Math.cos(i * 1.3));
      dummy.scale.set(sXZ, sY, sXZ);
      dummy.updateMatrix();
      pushInstanceBucket(fernBuckets, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]), px, pz);
    }
  }

  function addMushroomCluster(cx: number, cz: number, count = 4, radius = 1.6): void {
    const palette = [0xdc4a38, 0xe89c46, 0xf3d8a0, 0xc95f3c];
    for (let i = 0; i < count; i++) {
      const h = hashPos(cx + i * 7.3, cz - i * 4.9);
      const ang = h * Math.PI * 2;
      const dist = 0.3 + hashPos(cz + i, cx) * radius;
      const px = cx + Math.cos(ang) * dist;
      const pz = cz + Math.sin(ang) * dist;
      const gy = terrainY(px, pz);
      if (gy < CREEK_WATER_Y + 0.1) continue;
      const sc = 0.75 + h * 0.65;
      dummy.position.set(px, gy + 0.11 * sc, pz);
      dummy.rotation.set(0, h * Math.PI, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      pushInstanceBucket(mushroomBuckets, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]), px, pz);
    }
  }

  function addCattailCluster(cx: number, cz: number, count = 5, radius = 1.4): void {
    const palette = [0x4c7c2c, 0x5c8c34, 0x3f6b24];
    for (let i = 0; i < count; i++) {
      const h = hashPos(cx * 1.1 + i * 2.7, cz * 0.9 + i * 5.3);
      const ang = h * Math.PI * 2;
      const dist = hashPos(cz + i * 1.9, cx) * radius;
      const px = cx + Math.cos(ang) * dist;
      const pz = cz + Math.sin(ang) * dist;
      const gy = terrainY(px, pz);
      if (gy < CREEK_WATER_Y - 0.5 || gy > CREEK_WATER_Y + 0.65) continue;
      const sy = 0.85 + h * 0.55;
      dummy.position.set(px, Math.max(gy, CREEK_WATER_Y - 0.25) + 0.82 * sy, pz);
      dummy.rotation.set(0.05 * Math.sin(i), h * Math.PI, 0.05 * Math.cos(i));
      dummy.scale.set(0.9 + h * 0.35, sy, 0.9 + h * 0.35);
      dummy.updateMatrix();
      pushInstanceBucket(cattailBuckets, dummy.matrix.clone(), new THREE.Color(palette[i % palette.length]), px, pz);
    }
  }

  function addBoulder(cx: number, cz: number, rotY = 0, scale = 1): void {
    const h = hashPos(cx, cz);
    const s = scale * (0.85 + h * 0.45);
    const baseY = terrainY(cx, cz) - 0.28;
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.p(0, 0.65 * s, 0, 2.2 * s, 1.3 * s, 1.9 * s, Materials.stone, true, true);
    loc.p(-0.4 * s, 1.15 * s, 0.15 * s, 1.2 * s, 0.75 * s, 1.1 * s, Materials.mossyStoneBrick, false, true);
    loc.p(0.6 * s, 0.4 * s, -0.5 * s, 1.0 * s, 0.8 * s, 0.9 * s, Materials.moss, false, false);
    addTallGrassPatch(cx, cz, 12, 2.8 * s);
    addForestFernCluster(cx, cz, 5, 2.6 * s);
  }

  function addFallenLog(cx: number, cz: number, rotY = 0): void {
    const baseY = terrainY(cx, cz) - 0.15;
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.p(0, 0.46, 0, 5.4, 0.92, 0.92, Materials.sequoiaBark, true, true);
    loc.p(-1.2, 0.94, 0.08, 1.6, 0.14, 0.72, Materials.moss, false, false);
    loc.p(1.4, 0.92, -0.06, 1.2, 0.12, 0.68, Materials.moss, false, false);
    loc.p(2.1, 0.82, 0.48, 0.9, 0.34, 0.34, Materials.sequoiaBark, false, true, 0, 0.4, 0.2);
    addTallGrassPatch(cx, cz, 14, 3.4);
    addForestFernCluster(cx, cz, 7, 3.0);
    addMushroomCluster(cx, cz, 5, 1.8);
  }

  function buildTreeStump(cx: number, cz: number, rotY = 0): void {
    const h = hashPos(cx, cz);
    const w = 1.45 + h * 0.75;
    const stH = 1.05 + h * 0.65;
    const baseY = terrainY(cx, cz) - 0.2;
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.p(0, stH * 0.5, 0, w, stH, w, Materials.sequoiaBark, true, true);
    loc.p(0, stH + 0.05, 0, w * 0.86, 0.12, w * 0.86, Materials.wood, false, false);
    loc.p(0.35, 0.32, 0.4, w + 0.55, 0.45, w * 0.55, Materials.moss, false, false);
    addForestFernCluster(cx, cz, 6, 2.3);
    addMushroomCluster(cx, cz, 4, 1.4);
  }

  function buildTrailSignpost(cx: number, cz: number, rotY = 0): void {
    const baseY = terrainY(cx, cz);
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.p(0, 1.35, 0, 0.22, 2.7, 0.22, Materials.darkWood, true, true);
    loc.p(0.45, 2.28, 0, 1.15, 0.28, 0.1, Materials.wood, false, true, 0, 0.15, 0);
    loc.p(-0.42, 1.88, 0, 1.05, 0.26, 0.1, Materials.wood, false, true, 0, -0.22, 0);
    loc.p(0, 0.16, 0, 0.65, 0.32, 0.65, Materials.stone, false, false);
    addTallGrassPatch(cx, cz, 8, 2.0);
  }

  function buildForestCampsite(cx: number, cz: number, rotY = 0): void {
    const baseY = terrainY(cx, cz);
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.pushMinimap(6.5, 6.5, 'special', 'Acampamento');
    minimapMarkers.push({ x: cx, z: cz, kind: 'campfire', label: 'Acampamento' });

    // Ground tarp & olive A-frame survivor tent (composite 5-part structure)
    loc.p(-1.6, 0.06, -0.8, 3.2, 0.1, 3.6, Materials.forestDirt, false, false);
    loc.p(-2.75, 0.82, -0.8, 0.14, 1.65, 3.1, Materials.oliveCanvas, true, true, 0, 0, -0.45);
    loc.p(-0.45, 0.82, -0.8, 0.14, 1.65, 3.1, Materials.oliveCanvas, true, true, 0, 0, 0.45);
    loc.p(-1.6, 0.82, -2.3, 2.1, 1.45, 0.14, Materials.oliveCanvas, true, true);
    loc.p(-1.6, 1.56, -0.8, 0.18, 0.18, 3.2, Materials.darkWood, false, false);
    loc.p(-1.6, 0.24, -0.8, 1.05, 0.2, 2.1, Materials.bedRed, false, false);

    // Log seat & supply crate + hanging lantern pole
    loc.p(2.2, 0.3, 0.9, 0.58, 0.56, 2.3, Materials.log, true, true);
    loc.p(1.4, 0.46, -1.7, 0.92, 0.88, 0.92, Materials.crate, true, true);
    loc.p(2.3, 1.35, -1.7, 0.14, 2.7, 0.14, Materials.darkWood, true, true);
    loc.p(2.05, 2.55, -1.7, 0.55, 0.12, 0.12, Materials.metal, false, false);
    loc.p(1.82, 2.28, -1.7, 0.24, 0.34, 0.24, Materials.emberGlow, false, false);

    const [fx, fz] = loc.toWorld(0.6, 1.2);
    addCampfire(fx, fz, baseY);
    const [lx1, lz1] = loc.toWorld(-1.6, -0.2);
    const [lx2, lz2] = loc.toWorld(1.4, -0.9);
    lootSpawns.push(
      { x: lx1, y: baseY + 0.35, z: lz1, type: 'food' },
      { x: lx2, y: baseY + 0.95, z: lz2, type: 'water' }
    );
    addForestFernCluster(cx, cz, 8, 4.6);
  }

  function buildSequoiaTree(x: number, z: number): void {
    const h = hashPos(x, z);
    const trunkH = 22 + h * 11.5;
    const trunkW = 2.0 + h * 0.85;
    const baseY = terrainY(x, z) - 0.42;
    // Buttress roots & flared base sunken into terrain slope
    addBlock(x, baseY + trunkH * 0.5, z, trunkW, trunkH, trunkW, Materials.sequoiaBark, true, true);
    addBlock(x, baseY + 1.3, z, trunkW + 1.1, 2.6, trunkW + 0.55, Materials.sequoiaBark, false, true);
    addBlock(x, baseY + 1.1, z, trunkW + 0.55, 2.2, trunkW + 1.1, Materials.sequoiaBark, false, true);
    addBlock(x, baseY + 0.26, z, trunkW + 2.1, 0.36, trunkW + 2.1, Materials.moss, false, false);

    // Lower bare bark stubs
    const stubSide = h > 0.5 ? 1 : -1;
    addBlock(x + stubSide * (trunkW * 0.72), baseY + trunkH * 0.42, z, 1.4, 0.42, 0.42, Materials.sequoiaBark, false, true);

    // Towering stepped evergreen redwood crown layers
    const crownStart = baseY + trunkH * 0.52;
    const tiers = [
      { y: crownStart, w: 9.4, h: 2.8 },
      { y: crownStart + 3.0, w: 7.8, h: 2.6 },
      { y: crownStart + 5.8, w: 6.2, h: 2.4 },
      { y: crownStart + 8.3, w: 4.5, h: 2.2 },
      { y: crownStart + 10.5, w: 2.6, h: 2.0 },
    ];
    tiers.forEach((t) => {
      addBlock(x, t.y, z, t.w, t.h, t.w, Materials.sequoiaLeaves, false, true);
    });
    addTallGrassPatch(x, z, 16, 4.4);
    addForestFernCluster(x, z, 9, 4.2);
    if (h > 0.42) addMushroomCluster(x + trunkW * 0.8, z - trunkW * 0.6, 4, 1.5);
  }

  function buildRangerWatchtower(cx: number, cz: number, rotY = 0): void {
    const deckY = 10.0;
    const baseY = terrainY(cx, cz);
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.pushMinimap(7.0, 7.0, 'special', 'Posto de Vigia Florestal');
    minimapMarkers.push({ x: cx, z: cz, kind: 'watchtower', label: 'Posto Florestal' });

    // Concrete base pad + deep foundation skirt & heavy timber legs
    loc.p(0, -0.35, 0, 7.8, 0.9, 7.8, Materials.stone, false, false);
    loc.p(0, 0.14, 0, 7.4, 0.24, 7.4, Materials.stone, true, false);
    [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]].forEach(([px, pz]) => {
      loc.p(px, deckY * 0.5, pz, 0.52, deckY, 0.52, Materials.darkWood, true, true);
      loc.p(px, 0.45, pz, 0.78, 0.7, 0.78, Materials.mossyStoneBrick, true, false);
    });

    // Diagonal & horizontal structural bracing + mid landing at y=5.0
    loc.p(0, 5.0, 0, 5.6, 0.34, 5.6, Materials.wood, true, true);
    loc.p(-2.5, 2.6, 0, 0.22, 0.22, 4.8, Materials.darkWood, false, false);
    loc.p(2.5, 2.6, 0, 0.22, 0.22, 4.8, Materials.darkWood, false, false);
    loc.p(0, 7.5, -2.5, 4.8, 0.22, 0.22, Materials.darkWood, false, false);

    // 2-flight switchback stairs up to the fire-lookout deck (zero air gaps or pillar clipping)
    loc.p(-3.85, 5.0, -0.3, 2.1, 0.34, 2.2, Materials.wood, true, true);
    buildStaircaseRotated(cx, cz, rotY, -3.85, baseY + 0.24, 3.8, 8, 0, -0.72, 1.6, Materials.wood, 4.93);
    loc.p(-1.05, 5.0, 3.45, 2.1, 0.34, 2.2, Materials.wood, true, true);
    loc.p(1.10, deckY, 3.60, 2.1, 0.36, 2.2, Materials.wood, true, true);
    buildStaircaseRotated(cx, cz, rotY, -0.7, baseY + 5.17, 3.85, 8, 0.50, 0, 1.55, Materials.wood, 5.01);

    // Upper lookout deck + wrap-around guardrails
    loc.p(0, deckY, 0, 6.8, 0.36, 6.8, Materials.wood, true, true);
    loc.p(0, deckY + 0.7, -3.2, 6.8, 1.05, 0.22, Materials.darkWood, true, false);
    loc.p(-1.65, deckY + 0.7, 3.2, 3.3, 1.05, 0.22, Materials.darkWood, true, false);
    loc.p(2.75, deckY + 0.7, 3.2, 1.1, 1.05, 0.22, Materials.darkWood, true, false);
    loc.p(-3.2, deckY + 0.7, 0, 0.22, 1.05, 6.4, Materials.darkWood, true, false);
    loc.p(3.2, deckY + 0.7, 0, 0.22, 1.05, 6.4, Materials.darkWood, true, false);

    // Lookout cabin on deck (4.4 x 4.4) with open panoramic window bays & pitched roof
    loc.p(-2.0, deckY + 1.8, -2.0, 0.35, 3.2, 0.35, Materials.darkWood, true, true);
    loc.p(2.0, deckY + 1.8, -2.0, 0.35, 3.2, 0.35, Materials.darkWood, true, true);
    loc.p(-2.0, deckY + 1.8, 2.0, 0.35, 3.2, 0.35, Materials.darkWood, true, true);
    loc.p(2.0, deckY + 1.8, 2.0, 0.35, 3.2, 0.35, Materials.darkWood, true, true);
    loc.p(0, deckY + 0.65, -2.0, 4.0, 0.9, 0.26, Materials.wood, true, true);
    loc.p(-2.0, deckY + 0.65, 0, 0.26, 0.9, 4.0, Materials.wood, true, true);
    loc.p(0, deckY + 3.45, 0, 5.4, 0.34, 5.4, Materials.slateRoof, true, true);
    loc.p(0, deckY + 3.92, 0, 3.4, 0.56, 3.4, Materials.slateRoof, false, true);
    loc.p(1.4, deckY + 5.2, -1.4, 0.14, 2.4, 0.14, Materials.metal, false, false);
    loc.p(1.4, deckY + 6.45, -1.4, 0.24, 0.24, 0.24, Materials.redNeonGlow, false, false);

    // Lookout radio & gear
    const [rx, rz] = loc.toWorld(-1.1, -1.1);
    addMilitaryCotAndRadio(rx, baseY + deckY + 0.18, rz, rotY);
    addWeaponPickup(cx, baseY + deckY + 0.22, cz + 0.9, 'rifle', 'Rifle de Longo Alcance');
    lootSpawns.push(
      { x: cx + 0.9, y: baseY + deckY + 0.25, z: cz - 0.8, type: 'ammo' },
      { x: cx - 0.8, y: baseY + 5.25, z: cz + 0.8, type: 'medkit' },
      { x: cx + 0.8, y: baseY + 0.3, z: cz + 1.2, type: 'water' }
    );
  }

  function buildWoodenBridge(cx: number, cz: number, spanLen: number, width: number, rotY: number): void {
    const loc = createLocal(cx, cz, rotY);
    const deckY = 0.72;
    minimapMarkers.push({ x: cx, z: cz, kind: 'bridge', label: 'Ponte' });
    minimapRoads.push({
      x: cx - (Math.abs(Math.cos(rotY)) * width + Math.abs(Math.sin(rotY)) * spanLen) * 0.5,
      z: cz - (Math.abs(Math.sin(rotY)) * width + Math.abs(Math.cos(rotY)) * spanLen) * 0.5,
      w: Math.abs(Math.cos(rotY)) * width + Math.abs(Math.sin(rotY)) * spanLen,
      d: Math.abs(Math.sin(rotY)) * width + Math.abs(Math.cos(rotY)) * spanLen,
      kind: 'trail',
    });

    // Main timber plank deck (walkable above deep creek)
    loc.p(0, deckY, 0, width, 0.26, spanLen, Materials.wood, true, true);
    // Gentle approach ramps down to bank height
    loc.p(0, deckY * 0.55, -spanLen * 0.5 - 1.35, width, 0.24, 2.9, Materials.wood, true, false, -0.22, 0, 0);
    loc.p(0, deckY * 0.55, spanLen * 0.5 + 1.35, width, 0.24, 2.9, Materials.wood, true, false, 0.22, 0, 0);
    // Deep support pilings grounded down into the submerged riverbed (-2.6m)
    const pilingH = deckY + 2.6;
    const pilingCenterY = (deckY - 2.6) * 0.5;
    [-spanLen * 0.34, 0, spanLen * 0.34].forEach((pz) => {
      loc.p(-width * 0.44, pilingCenterY, pz, 0.42, pilingH, 0.42, Materials.darkWood, true, false);
      loc.p(width * 0.44, pilingCenterY, pz, 0.42, pilingH, 0.42, Materials.darkWood, true, false);
      loc.p(-width * 0.47, deckY + 0.55, pz, 0.2, 1.0, 0.2, Materials.darkWood, false, true);
      loc.p(width * 0.47, deckY + 0.55, pz, 0.2, 1.0, 0.2, Materials.darkWood, false, true);
    });
    // Side handrails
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
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const mw = Math.abs(Math.cos(rotY)) * width + Math.abs(Math.sin(rotY)) * totalLen;
    const md = Math.abs(Math.sin(rotY)) * width + Math.abs(Math.cos(rotY)) * totalLen;
    minimapRoads.push({ x: cx - mw * 0.5, z: cz - md * 0.5, w: Math.max(width, mw), d: Math.max(width, md), kind: 'trail' });
  }

  function buildForestCreekAndTrails(): Array<{ species: AnimalSpecies; x: number; y: number; z: number; angle: number }> {
    const bridgeCrossings: Array<{ x: number; z: number; rotY: number }> = [];
    const waterChunkGeos = new Map<string, { cx: number; cz: number; geos: THREE.BufferGeometry[] }>();
    const pushWaterGeo = (geo: THREE.BufferGeometry, wx: number, wz: number) => {
      const cx = Math.round(wx / TERRAIN_CHUNK_SIZE);
      const cz = Math.round(wz / TERRAIN_CHUNK_SIZE);
      const key = `${cx},${cz}`;
      let bucket = waterChunkGeos.get(key);
      if (!bucket) {
        bucket = { cx, cz, geos: [] };
        waterChunkGeos.set(key, bucket);
      }
      const pos = geo.attributes.position;
      if (pos && !geo.attributes.color) {
        const cols = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          cols[i * 3] = 0.72;
          cols[i * 3 + 1] = 0.90;
          cols[i * 3 + 2] = 0.98;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      }
      bucket.geos.push(geo);
    };

    const { x: pondX, z: pondZ } = getWaterfallPondPos();

    // 1. North Creek Ribbon (West -> East into Waterfall Lagoon)
    const northPts: Array<{ x: number; z: number }> = [];
    for (let x = -800; x <= pondX + 6; x += 12) {
      northPts.push({ x, z: getNorthCreekZ(x) });
    }
    // 2. East Creek Ribbon (Waterfall Lagoon -> South along East Forest)
    const eastPts: Array<{ x: number; z: number }> = [];
    for (let z = pondZ - 6; z <= 640; z += 12) {
      eastPts.push({ x: getEastCreekX(z), z });
    }
    // 3. West Forest Tributary (North Creek -> South through West Hills)
    const westPts: Array<{ x: number; z: number }> = [];
    const westStartZ = getNorthCreekZ(getWestCreekBaseX()) - 6;
    for (let z = westStartZ; z <= 560; z += 12) {
      westPts.push({ x: getWestCreekX(z), z });
    }

    const emitCreekRibbon = (pts: Array<{ x: number; z: number }>, baseWidth: number) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) + 1.8;
        const cx = (a.x + b.x) * 0.5;
        const cz = (a.z + b.z) * 0.5;
        const rotY = Math.atan2(dx, dz);
        const w = baseWidth + Math.sin(i * 0.7) * 1.1;

        const waterGeo = new THREE.PlaneGeometry(w, len);
        waterGeo.rotateX(-Math.PI / 2);
        waterGeo.rotateY(rotY);
        waterGeo.translate(cx, CREEK_WATER_Y, cz);
        pushWaterGeo(waterGeo, cx, cz);

        const mw = Math.abs(Math.cos(rotY)) * w + Math.abs(Math.sin(rotY)) * len;
        const md = Math.abs(Math.sin(rotY)) * w + Math.abs(Math.cos(rotY)) * len;
        minimapRoads.push({ x: cx - mw * 0.5, z: cz - md * 0.5, w: mw, d: md, kind: 'creek' });

        const perpX = Math.cos(rotY) * (w * 0.68);
        const perpZ = -Math.sin(rotY) * (w * 0.68);
        if (i % 2 === 0) {
          addTallGrassPatch(cx + perpX * 1.18, cz + perpZ * 1.18, 12, 3.0);
          addCattailCluster(cx + perpX * 0.95, cz + perpZ * 0.95, 5, 1.3);
        } else {
          addCattailCluster(cx - perpX * 0.95, cz - perpZ * 0.95, 5, 1.3);
          addForestFernCluster(cx - perpX * 1.24, cz - perpZ * 1.24, 7, 2.8);
        }
        if (i % 3 === 1) {
          const rx = cx - perpX * 1.02;
          const rz = cz - perpZ * 1.02;
          const ry = terrainY(rx, rz);
          addBlock(rx, ry + 0.28, rz, 1.45, 0.85, 1.3, Materials.stone, false, true);
          addBlock(rx + 0.35, ry + 0.72, rz, 0.85, 0.16, 0.8, Materials.moss, false, false);
        }
        if (i % 9 === 4) {
          const sx = cx + perpX * 0.55;
          const sz = cz + perpZ * 0.55;
          const sy = terrainY(sx, sz);
          addBlock(sx, sy + 0.32, sz, 2.4, 0.45, 0.45, Materials.sequoiaBark, false, true, true, 0, rotY + 0.35, 0.08);
        }
      }
    };

    emitCreekRibbon(northPts, 10.6);
    emitCreekRibbon(eastPts, 10.2);
    emitCreekRibbon(westPts, 9.4);

    // 4. Scenic Waterfall & Deep Lagoon at NE cliff junction
    const pondGeo = new THREE.CircleGeometry(WATERFALL_POND_RADIUS + 2.5, 24);
    pondGeo.rotateX(-Math.PI / 2);
    pondGeo.translate(pondX, CREEK_WATER_Y + 0.01, pondZ);
    pushWaterGeo(pondGeo, pondX, pondZ);
    minimapRoads.push({
      x: pondX - WATERFALL_POND_RADIUS,
      z: pondZ - WATERFALL_POND_RADIUS,
      w: WATERFALL_POND_RADIUS * 2,
      d: WATERFALL_POND_RADIUS * 2,
      kind: 'creek',
    });

    // Rocky cascade cliff & whitewater falls pouring into the deep NE lagoon
    const cliffX = pondX + 12;
    const cliffZ = pondZ - 16;
    const cliffBase = terrainY(cliffX, cliffZ) - 1.5;
    addBlock(cliffX, cliffBase + 5.8, cliffZ, 16, 12.5, 7, Materials.stone, true, true);
    addBlock(cliffX, cliffBase + 12.2, cliffZ, 16.4, 0.8, 7.4, Materials.moss, false, false);
    const fallGeo = new THREE.PlaneGeometry(8.4, 13.0);
    const fallPos = fallGeo.attributes.position;
    if (fallPos) {
      const fCols = new Float32Array(fallPos.count * 3);
      for (let i = 0; i < fallPos.count; i++) {
        fCols[i * 3] = 0.88;
        fCols[i * 3 + 1] = 0.96;
        fCols[i * 3 + 2] = 1.0;
      }
      fallGeo.setAttribute('color', new THREE.BufferAttribute(fCols, 3));
    }
    const fallMesh = new THREE.Mesh(fallGeo, Materials.creekWater);
    fallMesh.position.set(cliffX - 1, cliffBase + 6.2, cliffZ + 3.6);
    fallMesh.userData.ignoreBullet = true;
    fallMesh.userData.chunkPos = { x: cliffX, z: cliffZ };
    fallMesh.userData.chunkRadius = 70;
    worldGroup.add(fallMesh);
    addBlock(cliffX - 1, CREEK_WATER_Y + 0.18, cliffZ + 4.4, 9.2, 0.72, 2.8, Materials.pillowWhite, false, false);
    smokeAnchors.push({ x: cliffX - 1, y: CREEK_WATER_Y + 0.55, z: cliffZ + 4.4, kind: 'mist' });
    addTallGrassPatch(pondX - 16, pondZ + 14, 18, 4.6);
    addCattailCluster(pondX - 14, pondZ + 12, 8, 2.4);
    addForestFernCluster(pondX - 17, pondZ + 15, 10, 4.0);

    // Emit chunked water meshes (high FPS + distance culled)
    waterChunkGeos.forEach(({ cx, cz, geos }) => {
      const merged = mergeGeometries(geos, false);
      if (merged) {
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, Materials.creekWater);
        mesh.userData.ignoreBullet = true;
        mesh.userData.chunkPos = { x: cx * TERRAIN_CHUNK_SIZE, z: cz * TERRAIN_CHUNK_SIZE };
        mesh.userData.chunkRadius = TERRAIN_CHUNK_SIZE * 0.95;
        worldGroup.add(mesh);
      }
      geos.forEach((g) => g.dispose());
    });

    // 5. Walkable Wooden Bridges (7 bridges across North, East & West creek branches)
    const northBridgeXs = [-310, 0, 310];
    northBridgeXs.forEach((bx) => {
      const bz = getNorthCreekZ(bx);
      const slopeDz = getNorthCreekZ(bx + 2) - getNorthCreekZ(bx - 2);
      const creekTangentAngle = Math.atan2(slopeDz, 4);
      buildWoodenBridge(bx, bz, 15.6, 4.6, -creekTangentAngle);
      bridgeCrossings.push({ x: bx, z: bz, rotY: -creekTangentAngle });
    });
    const eastBridgeZs = [-260, 0, 260];
    eastBridgeZs.forEach((ez) => {
      const ex = getEastCreekX(ez);
      const slopeDx = getEastCreekX(ez + 2) - getEastCreekX(ez - 2);
      const angle = Math.PI / 2 - Math.atan2(slopeDx, 4);
      buildWoodenBridge(ex, ez, 15.2, 4.6, angle);
      bridgeCrossings.push({ x: ex, z: ez, rotY: angle });
    });
    const westBz = 0;
    const westBx = getWestCreekX(westBz);
    buildWoodenBridge(westBx, westBz, 14.6, 4.6, Math.PI / 2);
    bridgeCrossings.push({ x: westBx, z: westBz, rotY: Math.PI / 2 });

    // 6. Terrain-Hugging Dirt Forest Trails connecting city gates -> bridges -> watchtowers & cabins
    addDirtTrailSegment(0, -346, 0, bridgeCrossings[1].z + 8, 5.2);
    addDirtTrailSegment(0, bridgeCrossings[1].z - 8, 0, -660, 4.4);
    addDirtTrailSegment(-310, -346, -310, bridgeCrossings[0].z + 8, 4.4);
    addDirtTrailSegment(-310, bridgeCrossings[0].z - 8, -440, -640, 4.2);
    addDirtTrailSegment(310, -346, 310, bridgeCrossings[2].z + 8, 4.4);
    addDirtTrailSegment(310, bridgeCrossings[2].z - 8, 350, -650, 4.2);
    addDirtTrailSegment(346, 0, bridgeCrossings[4].x - 8, 0, 5.0);
    addDirtTrailSegment(bridgeCrossings[4].x + 8, 0, 660, 40, 4.2);
    addDirtTrailSegment(346, -130, bridgeCrossings[3].x - 8, -260, 4.4);
    addDirtTrailSegment(bridgeCrossings[3].x + 8, -260, 620, -280, 4.2);
    addDirtTrailSegment(-346, 0, westBx + 8, 0, 5.0);
    addDirtTrailSegment(westBx - 8, 0, -660, 210, 4.2);
    addDirtTrailSegment(0, 346, 0, 650, 5.0);
    addDirtTrailSegment(-290, 346, -440, 620, 4.2);
    addDirtTrailSegment(290, 346, 430, 615, 4.2);

    // 7. Wildlife Spawns across Forest Clearings, Hills, Creek Banks & Sky (herds & flocks)
    const spawns: Array<{ species: AnimalSpecies; x: number; y: number; z: number; angle: number }> = [];
    const safeAnimalY = (ax: number, az: number): number | null => {
      const info = getCreekInfo(ax, az, flatPads);
      return info.inWater ? null : info.groundY;
    };

    const deerSpots: Array<[number, number]> = [
      [-180, -385], [-58, -395], [68, -392], [196, -394], [-370, -380], [-610, -310],
      [395, -260], [405, 64], [395, 290], [600, -140], [580, 220],
      [-400, -110], [-398, 128], [-610, -60], [-610, 340],
      [-320, 420], [-96, 435], [148, 430], [340, 410],
      [420, -450], [-250, -560], [45, -610], [-560, 175], [570, -410],
    ];
    deerSpots.forEach(([ax, az], idx) => {
      const sy = safeAnimalY(ax, az);
      if (sy !== null) spawns.push({ species: 'deer', x: ax, y: sy, z: az, angle: idx * 1.1 });
      if (idx % 2 === 0) {
        const cx2 = ax + 3.4;
        const cz2 = az - 2.6;
        const sy2 = safeAnimalY(cx2, cz2);
        if (sy2 !== null) spawns.push({ species: 'deer', x: cx2, y: sy2, z: cz2, angle: idx * 1.1 + 0.6 });
      }
    });

    const foxSpots: Array<[number, number]> = [
      [-280, -610], [-42, -620], [210, -580], [600, -480], [620, -30], [590, 380],
      [-600, -440], [-610, 96], [-520, 480], [-200, 580], [82, 600], [320, 580],
      [-140, -392], [120, -398], [385, -72], [-385, 64], [160, 392], [-160, 392],
    ];
    foxSpots.forEach(([ax, az], idx) => {
      const sy = safeAnimalY(ax, az);
      if (sy !== null) spawns.push({ species: 'fox', x: ax, y: sy, z: az, angle: idx * 0.9 });
    });

    const rabbitSpots: Array<[number, number]> = [
      [-150, -385], [48, -388], [180, -382], [392, -185], [392, 165], [-388, -190],
      [-392, 190], [-165, 396], [64, 405], [248, 398], [580, -370], [-575, -240],
      [-585, 270], [510, 480], [-280, -440], [285, -440], [-440, -32], [440, 38],
    ];
    rabbitSpots.forEach(([ax, az], idx) => {
      const sy = safeAnimalY(ax, az);
      if (sy !== null) spawns.push({ species: 'rabbit', x: ax, y: sy, z: az, angle: idx * 1.4 });
      if (idx % 3 === 0) {
        const rx2 = ax - 2.1;
        const rz2 = az + 1.8;
        const sy2 = safeAnimalY(rx2, rz2);
        if (sy2 !== null) spawns.push({ species: 'rabbit', x: rx2, y: sy2, z: rz2, angle: idx * 1.4 + 1.1 });
      }
    });

    const birdSpots: Array<[number, number, number]> = [
      [-360, 30, -520], [-50, 34, -560], [260, 32, -520], [490, 35, -440],
      [580, 30, -110], [540, 29, 290], [-560, 29, -160], [-530, 31, 250],
      [-240, 33, 520], [130, 32, 540], [0, 36, -240], [0, 36, 240],
      [470, 28, -480], [-200, 27, -450], [400, 26, 110], [-400, 26, -80],
    ];
    birdSpots.forEach(([ax, ay, az], idx) => {
      const baseH = ay + terrainY(ax, az) * 0.4;
      spawns.push({ species: 'bird', x: ax, y: baseH, z: az, angle: idx * 0.85 });
      spawns.push({ species: 'bird', x: ax + 4, y: baseH + 2.2, z: az - 3, angle: idx * 0.85 + 0.45 });
    });

    // 8. Automatic Forest Floor Undergrowth Carpet (instanced per 48m chunk for high FPS)
    for (let fx = -756; fx <= 756; fx += 18) {
      for (let fz = -756; fz <= 756; fz += 18) {
        if (Math.abs(fx) < CITY_HALF_SIZE + 8 && Math.abs(fz) < CITY_HALF_SIZE + 8) continue;
        if (Math.abs(fx) < 16 && Math.abs(fz) < 402) continue;
        if (Math.abs(fz) < 16 && Math.abs(fx) < 402) continue;
        const jx = fx + (hashPos(fx * 0.71, fz * 1.13) - 0.5) * 10.5;
        const jz = fz + (hashPos(fz * 0.93, fx * 0.67) - 0.5) * 10.5;
        if (Math.abs(jx) > 764 || Math.abs(jz) > 764) continue;
        if (flatPads.some((p) => Math.hypot(jx - p.x, jz - p.z) < p.r + 1.5)) continue;
        const cInfo = getCreekInfo(jx, jz, flatPads);
        if (cInfo.inWater || cInfo.groundY < CREEK_WATER_Y + 0.14) continue;

        const r = hashPos(jx * 1.9, jz * 2.3);
        if (r < 0.44) {
          addForestFernCluster(jx, jz, 3, 3.0, undefined);
        } else if (r < 0.82) {
          addTallGrassPatch(jx, jz, 5, 3.4);
        } else {
          addWeedCluster(jx, jz, 3, 2.6);
        }
        if (r > 0.87) {
          addMushroomCluster(jx + 1.1, jz - 0.8, 2, 1.3);
        }
      }
    }

    return spawns;
  }

  function buildVoxelTree(x: number, z: number, type: 'oak' | 'pine' | 'dead' = 'oak'): void {
    const baseY = Math.max(Math.abs(x), Math.abs(z)) > CITY_HALF_SIZE ? terrainY(x, z) - 0.25 : 0;
    const h = hashPos(x, z);
    const scale = Math.max(Math.abs(x), Math.abs(z)) > CITY_HALF_SIZE ? 0.82 + h * 0.45 : 1.0;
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
    if (baseY !== 0) {
      addForestFernCluster(x, z, 5, 2.8);
    }
  }

  function buildFireStation(cx: number, cz: number, rotY = 0): void {
    const w = 16;
    const d = 14;
    const floorH = 4.0;
    const hw = w / 2;
    const hd = d / 2;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special', 'Corpo de Bombeiros');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.grimeConcrete, true, false);
    // Ground & 2nd floor exterior walls
    for (let f = 0; f < 2; f++) {
      const yBase = 0.28 + f * floorH;
      loc.p(0, yBase + floorH / 2, -hd + 0.4, w, floorH, 0.8, Materials.brick, true, true);
      loc.p(-hw + 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, Materials.brick, true, true);
      loc.p(hw - 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, Materials.brick, true, true);
      if (f === 0) {
        // Left wide fire-truck bay + right pedestrian door
        loc.p(-6.9, yBase + floorH / 2, hd - 0.4, 2.2, floorH, 0.8, Materials.brick, true, true);
        loc.p(-3.0, yBase + 3.45, hd - 0.4, 5.6, 1.1, 0.8, Materials.redMetal, true, true);
        loc.p(0.8, yBase + floorH / 2, hd - 0.4, 2.0, floorH, 0.8, Materials.brick, true, true);
        loc.p(5.8, yBase + floorH / 2, hd - 0.4, 4.4, floorH, 0.8, Materials.brick, true, true);
        loc.p(2.7, yBase + 3.4, hd - 0.4, 2.4, 1.2, 0.8, Materials.brick, true, true);
        addInteractiveDoor(cx, cz, rotY, 2.7, yBase, hd - 0.4, 2.1, 2.75, 0.22, Materials.redMetal, 'Porta dos Bombeiros');
      } else {
        loc.p(-4.6, yBase + 0.6, hd - 0.4, 6.8, 1.2, 0.8, Materials.brick, true, false);
        loc.p(-4.6, yBase + 2.0, hd - 0.4, 6.8, 1.6, 0.6, Materials.window, true, false);
        loc.p(-4.6, yBase + 3.4, hd - 0.4, 6.8, 1.2, 0.8, Materials.brick, true, true);
        loc.p(4.6, yBase + 0.6, hd - 0.4, 6.8, 1.2, 0.8, Materials.brick, true, false);
        loc.p(4.6, yBase + 2.0, hd - 0.4, 6.8, 1.6, 0.6, Materials.window, true, false);
        loc.p(4.6, yBase + 3.4, hd - 0.4, 6.8, 1.2, 0.8, Materials.brick, true, true);
        loc.p(0, yBase + floorH / 2, hd - 0.4, 2.4, floorH, 0.8, Materials.brick, true, true);
      }
    }

    // Upper floor slab with clean West stairwell cutout (x in [-7.2, -4.0])
    const slabY = 0.28 + floorH - 0.15;
    loc.p(1.6, slabY, 0, 11.2, 0.3, 12.4, Materials.grimeConcrete, true, true);
    loc.p(-5.6, slabY, 4.2, 3.2, 0.3, 4.0, Materials.grimeConcrete, true, true);
    loc.p(-5.6, slabY, -4.55, 3.2, 0.3, 3.3, Materials.grimeConcrete, true, true);
    buildStaircaseRotated(cx, cz, rotY, -5.8, 0.28, -2.4, 7, 0, 1.0, 1.8, Materials.metal, floorH);

    // Roof + Red Beacon Siren Tower
    const roofY = 0.28 + floorH * 2;
    loc.p(0, roofY + 0.22, 0, w + 0.6, 0.44, d + 0.6, Materials.slateRoof, true, true);
    loc.p(0, 4.5, hd + 0.22, 7.2, 1.0, 0.3, Materials.redMetal, false, true);
    loc.p(-5.5, roofY + 2.2, -4.5, 2.4, 4.0, 2.4, Materials.brick, true, true);
    loc.p(-5.5, roofY + 4.4, -4.5, 2.7, 0.4, 2.7, Materials.redMetal, false, true);
    loc.p(-5.5, roofY + 4.85, -4.5, 0.45, 0.45, 0.45, Materials.redNeonGlow, false, false);

    // Firehouse interior props (fire pole, lockers, cots, desk)
    loc.p(4.6, 4.2, -3.5, 0.2, 7.6, 0.2, Materials.yellowMetal, false, false);
    const [cx1, cz1] = loc.toWorld(1.5, -4.2);
    addMilitaryCotAndRadio(cx1, 0.28, cz1, rotY);
    const [dx1, dz1] = loc.toWorld(2.2, -3.5);
    addDetailedOfficeDesk(dx1, 4.28, dz1, rotY);
    const [bx1, bz1] = loc.toWorld(-1.2, -3.6);
    addDetailedBed(bx1, 4.28, bz1, rotY);
    const [hx, hz] = loc.toWorld(hw + 1.2, hd - 1.2);
    addHydrant(hx, hz);

    const [l1x, l1z] = loc.toWorld(-2.4, 0.5);
    const [l2x, l2z] = loc.toWorld(1.2, 1.0);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: 'scrap' },
      { x: l2x, y: 4.35, z: l2z, type: 'medkit' }
    );
  }

  function buildCentralBank(cx: number, cz: number, rotY = 0): void {
    const w = 16;
    const d = 14;
    const floorH = 4.0;
    const hw = w / 2;
    const hd = d / 2;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special', 'Banco Central');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.tileFloor, true, false);
    // Classical entrance columns on front porch
    [-5.6, -2.6, 2.6, 5.6].forEach((px) => {
      loc.p(px, 4.2, hd + 0.55, 0.72, 8.0, 0.72, Materials.whiteConcrete, true, true);
    });
    loc.p(0, 8.45, hd + 0.55, w + 0.8, 0.7, 1.4, Materials.cobble, false, true);

    for (let f = 0; f < 2; f++) {
      const yBase = 0.28 + f * floorH;
      loc.p(0, yBase + floorH / 2, -hd + 0.4, w, floorH, 0.8, Materials.beigeConcrete, true, true);
      loc.p(-hw + 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, Materials.beigeConcrete, true, true);
      loc.p(hw - 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, Materials.beigeConcrete, true, true);
      if (f === 0) {
        loc.p(-4.6, yBase + floorH / 2, hd - 0.4, 6.8, floorH, 0.8, Materials.beigeConcrete, true, true);
        loc.p(4.6, yBase + floorH / 2, hd - 0.4, 6.8, floorH, 0.8, Materials.beigeConcrete, true, true);
        loc.p(0, yBase + 3.4, hd - 0.4, 2.8, 1.2, 0.8, Materials.beigeConcrete, true, true);
        addInteractiveDoor(cx, cz, rotY, 0, yBase, hd - 0.4, 2.5, 2.75, 0.24, Materials.modernGlass, 'Porta do Banco');
      } else {
        loc.p(-4.4, yBase + 0.6, hd - 0.4, 7.2, 1.2, 0.8, Materials.beigeConcrete, true, false);
        loc.p(-4.4, yBase + 2.0, hd - 0.4, 7.2, 1.6, 0.6, Materials.modernGlass, true, false);
        loc.p(-4.4, yBase + 3.4, hd - 0.4, 7.2, 1.2, 0.8, Materials.beigeConcrete, true, true);
        loc.p(4.4, yBase + 0.6, hd - 0.4, 7.2, 1.2, 0.8, Materials.beigeConcrete, true, false);
        loc.p(4.4, yBase + 2.0, hd - 0.4, 7.2, 1.6, 0.6, Materials.modernGlass, true, false);
        loc.p(4.4, yBase + 3.4, hd - 0.4, 7.2, 1.2, 0.8, Materials.beigeConcrete, true, true);
        loc.p(0, yBase + floorH / 2, hd - 0.4, 2.0, floorH, 0.8, Materials.beigeConcrete, true, true);
      }
    }

    // Armored Vault Room on ground floor (x in [-6.8, -1.6], z in [-6.0, -2.0])
    loc.p(-1.6, 2.28, -4.0, 0.5, 3.8, 4.0, Materials.grimeConcrete, true, true);
    loc.p(-5.8, 2.28, -2.0, 2.0, 3.8, 0.5, Materials.grimeConcrete, true, true);
    loc.p(-2.5, 2.28, -2.0, 1.8, 3.8, 0.5, Materials.grimeConcrete, true, true);
    loc.p(-4.1, 3.55, -2.0, 2.0, 1.2, 0.5, Materials.steelSafe, true, true);
    addInteractiveDoor(cx, cz, rotY, -4.1, 0.28, -2.0, 1.7, 2.7, 0.28, Materials.steelSafe, 'Porta do Cofre');
    addInteractiveSafe(cx, cz, rotY, -5.2, 0.28, -4.9, ['scrap', 'ammo', 'grenade']);
    addInteractiveSafe(cx, cz, rotY, -3.0, 0.28, -4.9, ['ammo', 'medkit', 'scrap']);

    // Teller counter
    loc.p(0.5, 0.85, -0.4, 4.4, 1.1, 0.75, Materials.darkWood, true, true);
    loc.p(0.5, 1.9, -0.4, 4.2, 1.0, 0.08, Materials.modernGlass, true, false);

    // East staircase & upper slab with clean cutout (x in [+4.0, +7.2])
    const slabY = 0.28 + floorH - 0.15;
    loc.p(-1.6, slabY, 0, 11.2, 0.3, 12.4, Materials.tileFloor, true, true);
    loc.p(5.6, slabY, -4.55, 3.2, 0.3, 3.3, Materials.tileFloor, true, true);
    loc.p(5.6, slabY, 4.2, 3.2, 0.3, 4.0, Materials.tileFloor, true, true);
    buildStaircaseRotated(cx, cz, rotY, 5.6, 0.28, -2.35, 7, 0, 1.0, 1.8, Materials.wood, floorH);

    // 2nd floor manager office
    const [dx, dz] = loc.toWorld(-3.5, 2.5);
    addDetailedOfficeDesk(dx, 4.28, dz, rotY + Math.PI);
    addInteractiveSafe(cx, cz, rotY, -5.8, 4.28, -4.8, ['grenade', 'ammo', 'scrap']);

    const roofY = 0.28 + floorH * 2;
    loc.p(0, roofY + 0.22, 0, w + 0.6, 0.44, d + 0.6, Materials.cobble, true, true);

    const [l1x, l1z] = loc.toWorld(-4.1, -3.5);
    const [l2x, l2z] = loc.toWorld(-1.2, 0.2);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: 'scrap' },
      { x: l2x, y: 4.35, z: l2z, type: 'ammo' }
    );
  }

  function buildPharmacy(cx: number, cz: number, rotY = 0): void {
    const w = 12;
    const d = 10;
    const hw = w / 2;
    const hd = d / 2;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'hospital', 'Farmácia');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.tileFloor, true, false);
    loc.p(0, 2.2, -hd + 0.4, w, 4.0, 0.8, Materials.whiteConcrete, true, true);
    loc.p(-hw + 0.4, 2.2, 0, 0.8, 4.0, d - 1.6, Materials.whiteConcrete, true, true);
    loc.p(hw - 0.4, 2.2, 0, 0.8, 4.0, d - 1.6, Materials.whiteConcrete, true, true);

    const doorZ = hd - 0.4;
    [-3.75, 3.75].forEach((sx) => {
      loc.p(sx, 0.65, doorZ, 4.5, 1.1, 0.8, Materials.whiteConcrete, true, false);
      loc.p(sx, 2.1, doorZ, 4.5, 1.8, 0.6, Materials.modernGlass, true, false);
      loc.p(sx, 3.6, doorZ, 4.5, 1.2, 0.8, Materials.whiteConcrete, true, true);
    });
    loc.p(0, 3.6, doorZ, 3.0, 1.2, 0.8, Materials.whiteConcrete, true, true);
    addInteractiveDoor(cx, cz, rotY, 0, 0.28, doorZ, 2.7, 2.7, 0.22, Materials.modernGlass, 'Porta da Farmácia');

    // Green medical cross fascia sign
    loc.p(0, 4.44, 0, w + 0.6, 0.45, d + 0.6, Materials.slateRoof, true, true);
    loc.p(0, 3.15, hd + 0.7, w - 1.0, 0.3, 1.4, Materials.stuccoSage, false, true);
    loc.p(0, 5.1, hd + 0.15, 1.8, 0.52, 0.22, Materials.toxicGlow, false, false);
    loc.p(0, 5.1, hd + 0.15, 0.52, 1.8, 0.22, Materials.toxicGlow, false, false);

    const [ax1, az1] = loc.toWorld(-3.0, -0.6);
    addSupermarketAisle(ax1, 0.28, az1, rotY, 3.6);
    const [ax2, az2] = loc.toWorld(3.0, -0.6);
    addSupermarketAisle(ax2, 0.28, az2, rotY, 3.6);
    const [ckx, ckz] = loc.toWorld(-0.8, -3.2);
    addCheckoutCounter(ckx, 0.28, ckz, rotY);
    addInteractiveFridge(cx, cz, rotY, 3.8, 0.28, -3.6);

    alarmZones.push({ x: cx, y: 1.5, z: cz, radius: 7.0, label: 'Alarme da Farmácia', triggered: false });
    const [l1x, l1z] = loc.toWorld(0, 0.4);
    const [l2x, l2z] = loc.toWorld(-2.4, -3.0);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: 'medkit' },
      { x: l2x, y: 0.35, z: l2z, type: 'water' }
    );
  }

  function buildAbandonedSchool(cx: number, cz: number, rotY = 0): void {
    const w = 16;
    const d = 14;
    const floorH = 3.8;
    const hw = w / 2;
    const hd = d / 2;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special', 'Escola Municipal');

    loc.p(0, 0.18, 0, w + 0.5, 0.2, d + 0.5, Materials.tileFloor, true, false);
    for (let f = 0; f < 2; f++) {
      const yBase = 0.28 + f * floorH;
      loc.p(0, yBase + floorH / 2, -hd + 0.4, w, floorH, 0.8, Materials.terracottaBrick, true, true);
      loc.p(-hw + 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, Materials.terracottaBrick, true, true);
      loc.p(hw - 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, Materials.terracottaBrick, true, true);
      [-4.6, 4.6].forEach((sx) => {
        loc.p(sx, yBase + 0.6, hd - 0.4, 6.8, 1.2, 0.8, Materials.terracottaBrick, true, false);
        loc.p(sx, yBase + 2.0, hd - 0.4, 6.8, 1.6, 0.6, Materials.window, true, false);
        loc.p(sx, yBase + 3.25, hd - 0.4, 6.8, 1.1, 0.8, Materials.terracottaBrick, true, true);
      });
      if (f === 0) {
        loc.p(0, yBase + 3.25, hd - 0.4, 2.4, 1.1, 0.8, Materials.terracottaBrick, true, true);
        addInteractiveDoor(cx, cz, rotY, 0, yBase, hd - 0.4, 2.3, 2.7, 0.22, Materials.darkWood, 'Entrada da Escola');
      } else {
        loc.p(0, yBase + floorH / 2, hd - 0.4, 2.4, floorH, 0.8, Materials.terracottaBrick, true, true);
      }

      // Classroom desks & hallway lockers (strictly clear of East staircase x >= 4.0)
      [-4.4, -1.8, 0.8].forEach((dxOff) => {
        loc.p(dxOff, yBase + 0.42, -3.8, 1.1, 0.84, 0.72, Materials.wood, true, true);
        loc.p(dxOff, yBase + 0.42, 2.2, 1.1, 0.84, 0.72, Materials.wood, true, true);
      });
      loc.p(-4.2, yBase + 1.0, 0, 5.2, 2.0, 0.55, Materials.blueMetal, true, true);
    }

    const slabY = 0.28 + floorH - 0.15;
    loc.p(-1.6, slabY, 0, 11.2, 0.3, 12.4, Materials.tileFloor, true, true);
    loc.p(5.6, slabY, -4.55, 3.2, 0.3, 3.3, Materials.tileFloor, true, true);
    loc.p(5.6, slabY, 4.2, 3.2, 0.3, 4.0, Materials.tileFloor, true, true);
    buildStaircaseRotated(cx, cz, rotY, 5.6, 0.28, -2.35, 7, 0, 1.0, 1.8, Materials.wood, floorH);

    const roofY = 0.28 + floorH * 2;
    loc.p(0, roofY + 0.25, 0, w + 0.6, 0.5, d + 0.6, Materials.slateRoof, true, true);
    loc.p(0, 3.2, hd + 0.6, 3.4, 0.25, 1.4, Materials.metal, false, true);

    const [l1x, l1z] = loc.toWorld(-3.0, 3.5);
    const [l2x, l2z] = loc.toWorld(-2.4, -2.2);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: 'food' },
      { x: l2x, y: 4.15, z: l2z, type: 'medkit' }
    );
  }

  function buildWarehouse(cx: number, cz: number, rotY = 0): void {
    const w = 16;
    const d = 14;
    const hw = w / 2;
    const hd = d / 2;
    const wallH = 6.8;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special', 'Galpão Industrial');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.grimeConcrete, true, false);
    loc.p(0, 0.28 + wallH / 2, -hd + 0.35, w, wallH, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(-hw + 0.35, 0.28 + wallH / 2, 0, 0.7, wallH, d - 1.4, Materials.corrugatedMetal, true, true);
    loc.p(hw - 0.35, 0.28 + wallH / 2, 0, 0.7, wallH, d - 1.4, Materials.corrugatedMetal, true, true);

    // Front wall with wide open loading dock (x in [-2.6, +2.6]) + pedestrian steel door at x=+5.0
    loc.p(-5.3, 0.28 + wallH / 2, hd - 0.35, 5.4, wallH, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(0, 0.28 + 5.15, hd - 0.35, 5.2, 3.3, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(3.4, 0.28 + wallH / 2, hd - 0.35, 1.6, wallH, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(6.9, 0.28 + wallH / 2, hd - 0.35, 2.2, wallH, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(5.0, 0.28 + 5.15, hd - 0.35, 1.8, 3.3, 0.7, Materials.corrugatedMetal, true, true);
    addInteractiveDoor(cx, cz, rotY, 5.0, 0.28, hd - 0.35, 1.6, 2.9, 0.22, Materials.metal, 'Porta do Galpão');

    // Roof
    loc.p(0, 0.28 + wallH + 0.22, 0, w + 0.8, 0.44, d + 0.8, Materials.slateRoof, true, true);

    // Cargo crate stacks inside bay
    loc.p(-0.6, 0.98, -3.5, 2.2, 1.4, 2.2, Materials.crate, true, true);
    loc.p(-0.6, 2.38, -3.5, 1.6, 1.4, 1.6, Materials.crate, true, true);
    loc.p(2.2, 0.98, -3.6, 2.0, 1.4, 2.0, Materials.crate, true, true);

    // Steel mezzanine catwalk (y=4.08) + West steel staircase (x in [-6.5, -4.7], clear of walls & catwalk)
    const catY = 3.93;
    loc.p(-5.55, catY, 4.2, 3.3, 0.3, 4.0, Materials.metal, true, true);
    loc.p(1.65, catY, 4.2, 11.1, 0.3, 4.0, Materials.metal, true, true);
    loc.p(5.4, catY, -2.05, 3.6, 0.3, 8.5, Materials.metal, true, true);
    buildStaircaseRotated(cx, cz, rotY, -5.6, 0.28, -2.35, 7, 0, 1.0, 1.8, Materials.metal, 3.8);

    const [dx, dz] = loc.toWorld(hw + 1.4, -2.0);
    addDumpster(dx, dz, rotY + Math.PI / 2);
    const [bx, bz] = loc.toWorld(-4.6, hd + 1.5);
    addExplosiveBarrel(bx, bz);

    const [l1x, l1z] = loc.toWorld(1.5, -1.0);
    const [l2x, l2z] = loc.toWorld(5.4, -3.5);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: 'scrap' },
      { x: l2x, y: 4.15, z: l2z, type: 'ammo' }
    );
  }

  function buildRetroDiner(cx: number, cz: number, rotY = 0): void {
    const w = 12;
    const d = 10;
    const hw = w / 2;
    const hd = d / 2;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special', 'Lanchonete');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.kitchenTile, true, false);
    loc.p(0, 2.2, -hd + 0.4, w, 4.0, 0.8, Materials.whiteConcrete, true, true);
    loc.p(-hw + 0.4, 2.2, 0, 0.8, 4.0, d - 1.6, Materials.whiteConcrete, true, true);
    loc.p(hw - 0.4, 2.2, 0, 0.8, 4.0, d - 1.6, Materials.whiteConcrete, true, true);

    const doorZ = hd - 0.4;
    [-3.75, 3.75].forEach((sx) => {
      loc.p(sx, 0.65, doorZ, 4.5, 1.1, 0.8, Materials.redMetal, true, false);
      loc.p(sx, 2.1, doorZ, 4.5, 1.8, 0.6, Materials.modernGlass, true, false);
      loc.p(sx, 3.6, doorZ, 4.5, 1.2, 0.8, Materials.whiteConcrete, true, true);
    });
    loc.p(0, 3.6, doorZ, 3.0, 1.2, 0.8, Materials.whiteConcrete, true, true);
    addInteractiveDoor(cx, cz, rotY, 0, 0.28, doorZ, 2.6, 2.7, 0.22, Materials.modernGlass, 'Porta da Lanchonete');

    // Roof + Retro red neon trim & awning
    loc.p(0, 4.44, 0, w + 0.8, 0.45, d + 0.8, Materials.slateRoof, true, true);
    loc.p(0, 4.68, hd + 0.35, w + 0.6, 0.22, 0.22, Materials.redNeonGlow, false, false);
    loc.p(0, 3.15, hd + 0.75, w - 0.8, 0.32, 1.5, Materials.awningRed, false, true, 0.2, 0, 0);

    // Serving counter, interactive fridge & diner booths
    loc.p(-0.5, 0.75, -1.6, 6.2, 0.95, 0.85, Materials.redMetal, true, true);
    addInteractiveFridge(cx, cz, rotY, -3.8, 0.28, -3.5);
    const [d1x, d1z] = loc.toWorld(-3.2, 1.8);
    addDetailedDiningSet(d1x, 0.28, d1z, rotY);
    const [d2x, d2z] = loc.toWorld(3.2, 1.8);
    addDetailedDiningSet(d2x, 0.28, d2z, rotY);

    const [l1x, l1z] = loc.toWorld(-0.5, -0.5);
    const [l2x, l2z] = loc.toWorld(2.8, -3.2);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: 'food' },
      { x: l2x, y: 0.35, z: l2z, type: 'water' }
    );
  }

  function buildTwoStoryMotel(cx: number, cz: number, rotY = 0): void {
    const w = 16;
    const d = 12;
    const floorH = 3.6;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'house', 'Motel de Beira de Estrada');

    // Ground slab across rooms + front walkway + exterior East staircase pad
    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.grimeConcrete, true, false);
    // Exterior East staircase footprint stays completely outside rooms (rooms x in [-7.6, +4.8], stairs x in [+5.6, +7.2])
    for (let f = 0; f < 2; f++) {
      const yBase = 0.28 + f * floorH;
      // Back & side walls of motel wing (x in [-7.6, +4.8], z in [-5.4, +1.8])
      loc.p(-1.4, yBase + floorH / 2, -5.0, 12.4, floorH, 0.8, Materials.stuccoBeige, true, true);
      loc.p(-7.2, yBase + floorH / 2, -1.8, 0.8, floorH, 6.4, Materials.stuccoBeige, true, true);
      loc.p(4.4, yBase + floorH / 2, -1.8, 0.8, floorH, 6.4, Materials.stuccoBeige, true, true);
      // Room divider walls
      loc.p(-3.2, yBase + floorH / 2, -1.8, 0.4, floorH, 6.0, Materials.stuccoBeige, true, true);
      loc.p(0.6, yBase + floorH / 2, -1.8, 0.4, floorH, 6.0, Materials.stuccoBeige, true, true);

      // Front room walls with open doorways onto balcony/walkway at z=+1.4
      [-5.2, -1.3, 2.5].forEach((rx) => {
        loc.p(rx - 1.35, yBase + floorH / 2, 1.4, 1.3, floorH, 0.6, Materials.stuccoBeige, true, true);
        loc.p(rx + 1.35, yBase + floorH / 2, 1.4, 1.3, floorH, 0.6, Materials.stuccoBeige, true, true);
        loc.p(rx, yBase + 3.1, 1.4, 1.6, 1.0, 0.6, Materials.stuccoBeige, true, true);
        addInteractiveDoor(cx, cz, rotY, rx, yBase, 1.4, 1.35, 2.6, 0.2, Materials.wood, `Quarto ${f === 0 ? '1' : '2'}`);
        const [bx, bz] = loc.toWorld(rx, -3.1);
        addDetailedBed(bx, yBase, bz, rotY);
      });
    }

    // 2nd floor room ceiling/floor + continuous front balcony + East landing
    const balY = 0.28 + floorH - 0.15;
    loc.p(-1.4, balY, -1.8, 12.4, 0.3, 6.8, Materials.parquetFloor, true, true);
    loc.p(-1.4, balY, 3.45, 12.4, 0.3, 3.9, Materials.grimeConcrete, true, true);
    loc.p(6.4, balY, 3.45, 3.2, 0.3, 3.9, Materials.grimeConcrete, true, true);
    // Balcony front safety railing (leaves East stair entry at x > 4.8 wide open)
    loc.p(-1.4, balY + 0.68, 5.28, 12.4, 1.05, 0.2, Materials.metal, true, false);
    // Exterior East staircase (clear of rooms & railing!)
    buildStaircaseRotated(cx, cz, rotY, 6.4, 0.28, -2.4, 6, 0, 1.0, 1.6, Materials.metal, floorH);

    // Roof + Motel sign
    const roofY = 0.28 + floorH * 2;
    loc.p(-1.4, roofY + 0.24, -0.4, 13.4, 0.48, 9.8, Materials.slateRoof, true, true);
    loc.p(-1.4, roofY + 0.85, 4.4, 4.6, 0.9, 0.24, Materials.redNeonGlow, false, false);

    const [l1x, l1z] = loc.toWorld(-5.2, -1.0);
    const [l2x, l2z] = loc.toWorld(2.5, -1.0);
    lootSpawns.push(
      { x: l1x, y: 0.35, z: l1z, type: 'food' },
      { x: l2x, y: 3.95, z: l2z, type: 'ammo' }
    );
  }

  function buildGasStation(cx: number, cz: number, rotY = 0): void {
    const w = 14;
    const d = 12;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special', 'Posto de Gasolina');

    // Concrete forecourt pad
    loc.p(0, 0.16, 0, w, 0.18, d, Materials.grimeConcrete, false, false);
    // Back convenience kiosk
    loc.p(0, 1.9, -4.0, 11.4, 3.4, 3.6, Materials.whiteConcrete, true, true);
    loc.p(0, 1.8, -2.18, 6.2, 1.7, 0.14, Materials.brokenWindow, true, false);
    loc.p(0, 3.85, -4.0, 12.0, 0.45, 4.0, Materials.redMetal, false, true);
    loc.p(-2.8, 1.1, -3.9, 1.0, 1.8, 2.4, Materials.groceryShelf, true, true);
    loc.p(2.8, 1.1, -3.9, 1.0, 1.8, 2.4, Materials.groceryShelf, true, true);

    // Tall canopy & 4 steel pillars
    [[-4.8, 0.6], [4.8, 0.6], [-4.8, 4.4], [4.8, 4.4]].forEach(([px, pz]) => {
      loc.p(px, 2.3, pz, 0.48, 4.2, 0.48, Materials.metal, true, true);
    });
    loc.p(0, 4.45, 2.4, 13.0, 0.6, 6.2, Materials.whiteConcrete, true, true);
    loc.p(0, 4.45, 5.56, 12.6, 0.72, 0.16, Materials.redMetal, false, false);
    loc.p(0, 4.5, 5.66, 7.6, 0.66, 0.08, Materials.gasSign, false, false);
    loc.p(0, 4.45, -0.76, 12.6, 0.72, 0.16, Materials.redMetal, false, false);

    // 2 pump islands + 4 fuel pumps
    [-2.4, 2.4].forEach((ix) => {
      loc.p(ix, 0.35, 2.4, 1.5, 0.3, 3.2, Materials.curb, true, false);
      [-0.75, 0.75].forEach((pz) => {
        loc.p(ix, 1.15, 2.4 + pz, 0.68, 1.4, 0.62, Materials.redMetal, true, true);
        loc.p(ix, 1.45, 2.4 + pz + 0.32, 0.42, 0.32, 0.08, Materials.brokenWindow, false, false);
      });
    });

    const [sx1, sz1] = loc.toWorld(0, -0.6);
    const [sx2, sz2] = loc.toWorld(-4.0, -3.5);
    lootSpawns.push(
      { x: sx1, y: 0.35, z: sz1, type: 'scrap' },
      { x: sx2, y: 0.35, z: sz2, type: 'food' }
    );
  }

  function buildMilitaryCamp(cx: number, cz: number, rotY = 0): void {
    const w = 14;
    const d = 12;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'military', 'Base Militar');

    loc.p(0, 0.13, 0, w, 0.14, d, Materials.dirt, false, false);
    // Two olive canvas tents with cots, radios & crates
    [-3.6, 3.6].forEach((tx, idx) => {
      loc.p(tx - 2.3, 1.35, -0.5, 0.35, 2.6, 6.2, Materials.oliveCanvas, true, true);
      loc.p(tx + 2.3, 1.35, -0.5, 0.35, 2.6, 6.2, Materials.oliveCanvas, true, true);
      loc.p(tx, 1.35, -3.5, 4.8, 2.6, 0.35, Materials.oliveCanvas, true, true);
      loc.p(tx, 2.85, -0.5, 5.2, 0.4, 6.6, Materials.oliveCanvas, true, true);
      loc.p(tx, 3.25, -0.5, 3.2, 0.42, 6.6, Materials.oliveCanvas, false, true);
      const [mx, mz] = loc.toWorld(tx, -0.8);
      addMilitaryCotAndRadio(mx, 0.2, mz, idx === 0 ? rotY : rotY + Math.PI);
    });

    // Front sandbag perimeter with central entry gap
    const [sb1x, sb1z] = loc.toWorld(-4.0, 5.0);
    addSandbagWall(sb1x, sb1z, rotY, 0.2);
    const [sb2x, sb2z] = loc.toWorld(4.0, 5.0);
    addSandbagWall(sb2x, sb2z, rotY, 0.2);

    // Unlit floodlight mast
    loc.p(0, 2.3, -4.6, 0.25, 4.4, 0.25, Materials.metal, true, true);
    loc.p(0, 4.4, -4.2, 1.1, 0.4, 0.4, Materials.brokenWindow, false, false);

    const [ax, az] = loc.toWorld(-3.6, 0.2);
    const [gx, gz] = loc.toWorld(3.6, 0.2);
    const [mx, mz] = loc.toWorld(0, -1.8);
    lootSpawns.push(
      { x: ax, y: 0.25, z: az, type: 'ammo' },
      { x: gx, y: 0.25, z: gz, type: 'grenade' },
      { x: mx, y: 0.25, z: mz, type: 'medkit' }
    );
  }

  function buildMetroEntrance(cx: number, cz: number, rotY = 0, itemId?: string): void {
    const w = 8;
    const d = 10;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special', 'Estação de Metrô');
    minimapMarkers.push({ x: cx, z: cz, kind: 'metro', label: 'Metrô' });

    const isConnected = itemId ? connectedMetroIds.has(itemId) : false;

    // Side concrete parapet walls & overhead steel sign arch at front entrance
    loc.p(-2.8, 1.15, 0, 0.8, 2.2, d - 0.6, Materials.mossyStoneBrick, true, true);
    loc.p(2.8, 1.15, 0, 0.8, 2.2, d - 0.6, Materials.mossyStoneBrick, true, true);
    loc.p(-2.8, 2.4, 3.8, 0.4, 2.8, 0.4, Materials.metal, true, true);
    loc.p(2.8, 2.4, 3.8, 0.4, 2.8, 0.4, Materials.metal, true, true);
    loc.p(0, 3.55, 3.8, 6.2, 0.95, 0.45, Materials.metal, false, true);
    loc.p(0, 3.55, 4.06, 5.4, 0.82, 0.08, Materials.metroSign, false, false);
    loc.p(0, 3.55, 3.54, 5.4, 0.82, 0.08, Materials.metroSign, false, false);
    loc.decal(-2.32, 1.35, 3.5, 2.2, 1.05, Materials.graffitiMetro, Math.PI / 2);

    if (isConnected) {
      // Open walkable downward staircase plunging cleanly to underground metro tunnel at y = -3.8
      loc.p(0, 0.08, 4.3, 4.8, 0.16, 1.4, Materials.tileFloor, true, false);
      const stairSteps = 16;
      const totalDrop = 3.96;
      const stepDrop = totalDrop / stairSteps;
      const startZ = 3.4;
      const endZ = -4.2;
      const stepRun = (endZ - startZ) / stairSteps;
      for (let s = 0; s < stairSteps; s++) {
        const topY = 0.16 - (s + 1) * stepDrop;
        const sz = startZ + (s + 0.5) * stepRun;
        loc.p(0, topY - 0.16, sz, 4.6, 0.32, Math.abs(stepRun) + 0.22, Materials.tileFloor, true, false);
      }
    } else {
      // Standalone entrance stays closed at surface level
      loc.p(0, 0.14, 0, w, 0.18, d, Materials.cobble, false, false);
      loc.p(0, 1.4, -4.4, 4.8, 2.6, 0.9, Materials.grimeConcrete, true, true);
      loc.p(0, 1.1, -3.6, 4.2, 2.0, 0.35, Materials.metal, true, true);
      for (let s = 0; s < 5; s++) {
        loc.p(0, 0.22 + (4 - s) * 0.12, -2.5 + s * 1.1, 4.6, 0.18, 1.0, Materials.tileFloor, false, false);
      }
      const [lx, lz] = loc.toWorld(0, 0.8);
      lootSpawns.push({ x: lx, y: 0.45, z: lz, type: 'medkit' });
    }
  }

  function buildConnectedMetroTunnel(pair: { x: number; north: PlacedMapItem; south: PlacedMapItem }): void {
    const cx = pair.x;
    const minZ = pair.north.z - 6.0;
    const maxZ = pair.south.z + 6.0;
    const len = maxZ - minZ;
    const midZ = (minZ + maxZ) * 0.5;
    const floorY = -3.8;

    undergroundZones.push({
      minX: cx - 4.4,
      maxX: cx + 4.4,
      minY: -5.2,
      maxY: 0.4,
      minZ,
      maxZ,
    });

    // Tiled subterranean floor & vaulted walls + bulkhead ends
    addBlock(cx, floorY - 0.18, midZ, 8.0, 0.36, len, Materials.tileFloor, true, false);
    addBlock(cx - 3.9, floorY + 1.85, midZ, 0.6, 3.9, len, Materials.grimeConcrete, true, false);
    addBlock(cx + 3.9, floorY + 1.85, midZ, 0.6, 3.9, len, Materials.grimeConcrete, true, false);
    addBlock(cx, floorY + 1.85, minZ - 0.3, 8.4, 3.9, 0.6, Materials.mossyStoneBrick, true, false);
    addBlock(cx, floorY + 1.85, maxZ + 0.3, 8.4, 3.9, 0.6, Materials.mossyStoneBrick, true, false);

    // Ceiling slab under street/blocks excluding open stairwell holes
    addRectWithCutouts(cx - 4.2, cx + 4.2, minZ - 0.4, maxZ + 0.4, metroCutouts, (rx0, rx1, rz0, rz1) => {
      addBlock((rx0 + rx1) * 0.5, -0.24, (rz0 + rz1) * 0.5, rx1 - rx0, 0.38, rz1 - rz0, Materials.grimeConcrete, true, false);
    });

    // Steel track rails & sleepers down east side of tunnel
    addBlock(cx + 1.5, floorY + 0.06, midZ, 0.14, 0.12, len - 6, Materials.rust, false, false);
    addBlock(cx + 2.7, floorY + 0.06, midZ, 0.14, 0.12, len - 6, Materials.rust, false, false);

    // Abandoned subway car parked mid-tunnel (walkable around west platform)
    const carZ = midZ;
    addBlock(cx + 2.0, floorY + 1.25, carZ, 2.4, 2.2, 13.0, Materials.corrugatedMetal, true, false);
    addBlock(cx + 0.78, floorY + 1.45, carZ - 3.0, 0.1, 0.85, 2.2, Materials.brokenWindow, false, false);
    addBlock(cx + 0.78, floorY + 1.45, carZ + 3.0, 0.1, 0.85, 2.2, Materials.brokenWindow, false, false);
    addBlock(cx + 2.0, floorY + 2.42, carZ, 2.5, 0.25, 13.2, Materials.blueMetal, false, false);

    // Dim survivor fire barrels & benches along underground tunnel (no electricity!)
    [pair.north.z + 8, midZ - 14, midZ + 14, pair.south.z - 8].forEach((fz, fi) => {
      addFireBarrel(cx - 2.3, fz, floorY);
      if (fi % 2 === 0) addBench(cx - 2.4, fz + 4.5, Math.PI / 2, floorY);
    });

    // Crowbar weapon pickup & rare underground loot
    addWeaponPickup(cx - 1.6, floorY + 0.1, midZ - 4.0, 'crowbar', 'Pé de Cabra');
    lootSpawns.push(
      { x: cx - 1.8, y: floorY + 0.2, z: pair.north.z + 3, type: 'ammo' },
      { x: cx - 1.8, y: floorY + 0.2, z: midZ + 6, type: 'medkit' },
      { x: cx - 1.8, y: floorY + 0.2, z: pair.south.z - 3, type: 'grenade' }
    );
  }

  function buildForestCabin(cx: number, cz: number, rotY = 0): void {
    const w = 8;
    const d = 8;
    const baseY = terrainY(cx, cz);
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.pushMinimap(w, d, 'house', 'Cabana da Floresta');

    loc.p(0, -0.28, 0, w + 1.6, 0.82, d + 2.6, Materials.mossyStoneBrick, false, false);
    loc.p(0, 0.16, 0, w + 1.2, 0.24, d + 2.2, Materials.wood, true, false);
    loc.p(0, 1.9, -d / 2 + 0.4, w, 3.4, 0.7, Materials.log, true, true);
    loc.p(-w / 2 + 0.4, 1.9, 0, 0.7, 3.4, d - 0.8, Materials.log, true, true);
    loc.p(w / 2 - 0.4, 1.9, 0, 0.7, 3.4, d - 0.8, Materials.log, true, true);
    loc.p(-2.5, 1.9, d / 2 - 0.4, 3.0, 3.4, 0.7, Materials.log, true, true);
    loc.p(2.5, 1.9, d / 2 - 0.4, 3.0, 3.4, 0.7, Materials.log, true, true);
    loc.p(0, 3.25, d / 2 - 0.4, 2.2, 0.7, 0.7, Materials.log, true, true);
    addInteractiveDoor(cx, cz, rotY, 0, baseY + 0.28, d / 2 - 0.4, 1.85, 2.55, 0.22, Materials.darkWood, 'Porta da Cabana');

    // Gable roof & stone chimney
    loc.p(0, 3.9, 0.4, w + 1.2, 0.45, d + 2.2, Materials.roof, true, true);
    loc.p(0, 4.45, 0, w - 1.8, 0.6, d + 1.2, Materials.roof, false, true);
    loc.p(-2.6, 3.4, -2.6, 1.2, 5.2, 1.2, Materials.stone, true, true);
    loc.decal(2.3, 2.1, d / 2 + 0.04, 2.0, 0.95, Materials.graffitiShelter, 0);

    // Interior furniture + safe + hunting rifle
    const [bx, bz] = loc.toWorld(-2.0, -1.8);
    addDetailedBed(bx, baseY + 0.28, bz, rotY);
    const [dx, dz] = loc.toWorld(1.8, -1.8);
    addDetailedDiningSet(dx, baseY + 0.28, dz, rotY);
    addInteractiveSafe(cx, cz, rotY, 2.2, baseY + 0.28, 1.8, ['ammo', 'medkit', 'grenade']);
    const [rx, rz] = loc.toWorld(-2.2, 1.8);
    addWeaponPickup(rx, baseY + 0.35, rz, 'rifle', 'Rifle de Caça');

    const [lx1, lz1] = loc.toWorld(0, 0);
    lootSpawns.push(
      { x: lx1, y: baseY + 0.35, z: lz1, type: 'food' },
      { x: rx, y: baseY + 0.35, z: rz, type: 'water' }
    );
  }

  function buildMilitaryCheckpoint(cx: number, cz: number, rotY = 0): void {
    const baseY = terrainY(cx, cz);
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.pushMinimap(12, 8, 'military', 'Bloqueio Militar');

    // Sandbag barricades framing single chokepoint lane
    const [s1x, s1z] = loc.toWorld(-3.6, 1.2);
    addSandbagWall(s1x, s1z, rotY, baseY + 0.04);
    const [s2x, s2z] = loc.toWorld(3.6, -1.2);
    addSandbagWall(s2x, s2z, rotY, baseY + 0.04);
    loc.p(-3.5, 0.55, -1.2, 2.2, 1.1, 0.75, Materials.barrierStripe, true, true);
    loc.p(3.5, 0.55, 1.2, 2.2, 1.1, 0.75, Materials.barrierStripe, true, true);

    // Guard booth on side
    loc.p(-5.2, 1.4, 0, 2.6, 2.6, 2.8, Materials.oliveCanvas, true, true);
    loc.p(-5.2, 2.85, 0, 3.0, 0.35, 3.2, Materials.corrugatedMetal, false, true);
    addBlock(cx, baseY + 0.12, cz, 0.18, 0.18, 0.18, Materials.metal, false, false);
    const [bx, bz] = loc.toWorld(4.8, 0);
    addExplosiveBarrel(bx, bz, baseY + 0.04);
    const [lx, lz] = loc.toWorld(-5.0, 1.8);
    lootSpawns.push({ x: lx, y: baseY + 0.2, z: lz, type: 'ammo' });
  }

  function buildQuarantineZone(cx: number, cz: number, rotY = 0): void {
    const w = 18;
    const d = 16;
    const baseY = terrainY(cx, cz);
    const loc = createLocal(cx, cz, rotY, baseY);
    loc.pushMinimap(w, d, 'military', 'Zona de Quarentena');

    loc.p(0, -0.32, 0, w + 1.0, 0.85, d + 1.0, Materials.grimeConcrete, false, false);
    loc.p(0, 0.14, 0, w, 0.18, d, Materials.grimeConcrete, true, false);
    // Biohazard perimeter chain fencing leaving front center entry open
    const [fn1x, fn1z] = loc.toWorld(0, -d / 2);
    addChainFenceSegment(fn1x, fn1z, w - 0.6, rotY, 2.4, baseY);
    const [fwx, fwz] = loc.toWorld(-w / 2, 0);
    addChainFenceSegment(fwx, fwz, d - 0.6, rotY + Math.PI / 2, 2.4, baseY);
    const [fex, fez] = loc.toWorld(w / 2, 0);
    addChainFenceSegment(fex, fez, d - 0.6, rotY + Math.PI / 2, 2.4, baseY);
    const [fs1x, fs1z] = loc.toWorld(-5.4, d / 2);
    addChainFenceSegment(fs1x, fs1z, 6.2, rotY, 2.4, baseY);
    const [fs2x, fs2z] = loc.toWorld(5.4, d / 2);
    addChainFenceSegment(fs2x, fs2z, 6.2, rotY, 2.4, baseY);

    // Yellow Hazmat Decon Tents + Banners
    loc.p(-4.6, 1.45, 1.2, 4.6, 2.7, 5.4, Materials.quarantineFabric, true, true);
    loc.p(-4.6, 3.0, 1.2, 5.0, 0.45, 5.8, Materials.quarantineFabric, false, true);
    loc.decal(-4.6, 2.0, 3.96, 2.4, 1.8, Materials.biohazardBanner, 0);
    loc.decal(0, 2.1, -1.3, 3.2, 1.5, Materials.graffitiDanger, 0);

    // Locked Quarantine Bunker Vault containing top-tier tactical gear
    loc.p(0, 2.0, -6.2, 7.6, 3.8, 0.8, Materials.mossyStoneBrick, true, true);
    loc.p(-3.5, 2.0, -3.9, 0.8, 3.8, 4.4, Materials.mossyStoneBrick, true, true);
    loc.p(3.5, 2.0, -3.9, 0.8, 3.8, 4.4, Materials.mossyStoneBrick, true, true);
    loc.p(-2.2, 2.0, -1.7, 2.2, 3.8, 0.8, Materials.mossyStoneBrick, true, true);
    loc.p(2.2, 2.0, -1.7, 2.2, 3.8, 0.8, Materials.mossyStoneBrick, true, true);
    loc.p(0, 3.35, -1.7, 2.4, 1.1, 0.8, Materials.yellowMetal, true, true);
    loc.p(0, 4.05, -3.9, 8.0, 0.4, 5.2, Materials.slateRoof, true, true);
    addInteractiveDoor(cx, cz, rotY, 0, baseY + 0.24, -1.7, 2.0, 2.6, 0.24, Materials.steelSafe, 'Bunker Quarentena', 'quarantine');
    addInteractiveSafe(cx, cz, rotY, -1.5, baseY + 0.24, -4.6, ['grenade', 'medkit', 'ammo']);
    const [wx, wz] = loc.toWorld(1.5, -4.4);
    addWeaponPickup(wx, baseY + 0.3, wz, 'shotgun', 'Escopeta Tática 12G');

    const [fbx, fbz] = loc.toWorld(5.0, 2.2);
    addFireBarrel(fbx, fbz, baseY + 0.24);
    const [ebx, ebz] = loc.toWorld(6.2, -1.8);
    addExplosiveBarrel(ebx, ebz, baseY + 0.24);

    const [l1x, l1z] = loc.toWorld(0, -3.4);
    const [l2x, l2z] = loc.toWorld(4.8, 4.2);
    lootSpawns.push(
      { x: l1x, y: baseY + 0.3, z: l1z, type: 'medkit' },
      { x: l2x, y: baseY + 0.3, z: l2z, type: 'grenade' }
    );
  }

  function buildSkybridge(cx: number, cz: number, rotY = 0, span = 10): void {
    const deckY = 7.8;
    const loc = createLocal(cx, cz, rotY);
    loc.p(0, deckY, 0, span, 0.45, 3.4, Materials.grimeConcrete, true, true);
    loc.p(0, deckY + 0.72, -1.55, span, 1.0, 0.26, Materials.metal, true, true);
    loc.p(0, deckY + 0.72, 1.55, span, 1.0, 0.26, Materials.metal, true, true);
    loc.p(0, deckY + 2.85, 0, span, 0.24, 3.5, Materials.corrugatedMetal, false, true);
    for (let px = -span * 0.4; px <= span * 0.4; px += span * 0.4) {
      loc.p(px, deckY + 1.4, -1.52, 0.2, 2.6, 0.2, Materials.metal, false, false);
      loc.p(px, deckY + 1.4, 1.52, 0.2, 2.6, 0.2, Materials.metal, false, false);
    }
    lootSpawns.push({ x: cx, y: deckY + 0.35, z: cz, type: 'ammo' });
  }

  function buildConstructionSite(cx: number, cz: number, rotY = 0): void {
    const w = 14;
    const d = 12;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'building', 'Canteiro de Obras');

    // Concrete foundation slab + rebar/concrete columns
    loc.p(0, 0.18, 0, w, 0.24, d, Materials.grimeConcrete, true, false);
    [[-5.5, -4.5], [0, -4.5], [5.5, -4.5], [-5.5, 4.5], [0, 4.5], [5.5, 4.5]].forEach(([px, pz]) => {
      loc.p(px, 3.8, pz, 0.75, 7.2, 0.75, Materials.grimeConcrete, true, true);
    });
    // Mid-level unfinished 2nd floor platform + landing pad + climbable ramp stairs
    loc.p(-2.2, 3.8, 0, 8.6, 0.35, 9.6, Materials.grimeConcrete, true, true);
    loc.p(3.62, 3.8, 2.9, 3.0, 0.35, 3.2, Materials.grimeConcrete, true, true);
    loc.p(-2.2, 4.5, 4.6, 8.6, 1.1, 0.25, Materials.wood, true, false);
    loc.p(-2.2, 4.5, -4.6, 8.6, 1.1, 0.25, Materials.wood, true, false);
    buildStaircaseRotated(cx, cz, rotY, 4.0, 0.2, -2.6, 8, 0, 0.74, 2.0, Materials.wood, 3.775);

    // Tall yellow tower crane rising on side
    loc.p(5.2, 7.5, -3.5, 1.1, 14.8, 1.1, Materials.yellowMetal, true, true);
    loc.p(0.6, 14.4, -3.5, 13.5, 0.9, 0.9, Materials.yellowMetal, false, true);
    loc.p(7.6, 14.2, -3.5, 2.6, 1.4, 1.6, Materials.grimeConcrete, false, true);
    loc.p(-3.5, 11.4, -3.5, 0.14, 5.4, 0.14, Materials.metal, false, false);
    loc.p(-3.5, 8.2, -3.5, 1.4, 1.4, 1.4, Materials.crate, false, true);

    const [cbx, cbz] = loc.toWorld(-4.0, -1.5);
    addWeaponPickup(cbx, 4.0, cbz, 'crowbar', 'Pé de Cabra');
    const [lx1, lz1] = loc.toWorld(-2.2, 0);
    const [lx2, lz2] = loc.toWorld(0, 2.5);
    lootSpawns.push(
      { x: lx1, y: 4.1, z: lz1, type: 'scrap' },
      { x: lx2, y: 0.35, z: lz2, type: 'ammo' }
    );
  }

  function buildCrashedHeli(cx: number, cz: number, rotY = 0): void {
    const loc = createLocal(cx, cz, rotY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    // Tight two-part fuselage + tail boom colliders instead of one oversized box
    const [fxCol, fzCol] = loc.toWorld(0, 0.8);
    const fw = 3.0 * c + 5.6 * s;
    const fd = 3.0 * s + 5.6 * c;
    colliders.push({ minX: fxCol - fw / 2, maxX: fxCol + fw / 2, minY: 0, maxY: 2.3, minZ: fzCol - fd / 2, maxZ: fzCol + fd / 2 });
    const [txCol, tzCol] = loc.toWorld(0, -3.2);
    const tw = 1.1 * c + 4.4 * s;
    const td = 1.1 * s + 4.4 * c;
    colliders.push({ minX: txCol - tw / 2, maxX: txCol + tw / 2, minY: 0.6, maxY: 2.2, minZ: tzCol - td / 2, maxZ: tzCol + td / 2 });

    // Tilted military fuselage, tail boom & crooked rotor blades
    loc.p(0, 1.15, 0.8, 2.9, 1.9, 5.4, Materials.militaryGreen, false, true, 0.14, 0, -0.18);
    loc.p(0, 1.2, 3.6, 2.3, 1.2, 1.4, Materials.brokenWindow, false, true, 0.25, 0, -0.18);
    loc.p(0, 1.5, -3.2, 0.95, 0.9, 4.6, Materials.militaryGreen, false, true, -0.12, 0, -0.18);
    loc.p(0, 2.45, -5.2, 0.35, 1.8, 1.1, Materials.rust, false, true, -0.1, 0, -0.2);
    loc.p(0, 2.35, 0.4, 7.4, 0.14, 0.45, Materials.metal, false, true, 0.1, 0.45, -0.18);
    loc.p(0, 2.35, 0.4, 0.45, 0.14, 7.4, Materials.metal, false, true, 0.1, 0.45, -0.18);

    // Engine fire + smoke column anchor + military loot
    loc.p(-0.4, 1.55, 0.2, 0.8, 0.65, 0.8, Materials.emberGlow, false, false);
    const [fx, fz] = loc.toWorld(-0.4, 0.2);
    lightAnchors.push({
      pos: new THREE.Vector3(fx, 1.8, fz),
      color: 0xff7b29,
      baseIntensity: 3.2,
      phase: Math.abs(cx + cz),
      flicker: true,
      nightOnly: false,
    });
    smokeAnchors.push({ x: fx, y: 2.0, z: fz });
    addRubblePatch(cx, cz, 8, 1.4, 0.02);

    const [lx1, lz1] = loc.toWorld(2.2, 1.5);
    const [lx2, lz2] = loc.toWorld(-2.4, -1.2);
    lootSpawns.push(
      { x: lx1, y: 0.2, z: lz1, type: 'ammo' },
      { x: lx2, y: 0.2, z: lz2, type: 'grenade' }
    );
  }

  function buildWreckPile(cx: number, cz: number, rotY = 0): void {
    const loc = createLocal(cx, cz, rotY);
    const [c1x, c1z] = loc.toWorld(-1.2, -0.8);
    buildVoxelCar(c1x, c1z, Materials.rustedRedCar, rotY + 0.38, false);
    const [c2x, c2z] = loc.toWorld(1.3, 1.2);
    buildVoxelCar(c2x, c2z, Materials.silverCar, rotY - 0.55, false);
    loc.p(0, 0.55, 2.9, 2.2, 1.0, 0.7, Materials.barrierStripe, true, true, 0, 0.2, 0);
    loc.p(-0.9, 1.05, -0.5, 0.55, 0.45, 0.55, Materials.emberGlow, false, false);
    const [sx, sz] = loc.toWorld(-0.9, -0.5);
    smokeAnchors.push({ x: sx, y: 1.35, z: sz });
    addRubblePatch(cx, cz, 6, 1.1, 0.02);
  }

  // ==================== CHUNKED TERRAIN (15x15 = 1080x1080m WITH HILLS & DEEP CREEK), TRAILS & BACKDROP ====================
  for (let cx = -CHUNK_GRID_HALF; cx <= CHUNK_GRID_HALF; cx++) {
    for (let cz = -CHUNK_GRID_HALF; cz <= CHUNK_GRID_HALF; cz++) {
      const x0 = cx * TERRAIN_CHUNK_SIZE - TERRAIN_CHUNK_SIZE * 0.5;
      const x1 = x0 + TERRAIN_CHUNK_SIZE;
      const z0 = cz * TERRAIN_CHUNK_SIZE - TERRAIN_CHUNK_SIZE * 0.5;
      const z1 = z0 + TERRAIN_CHUNK_SIZE;
      const chunkCenterX = (x0 + x1) * 0.5;
      const chunkCenterZ = (z0 + z1) * 0.5;

      const isPureFlatCity =
        x0 >= -CITY_HALF_SIZE &&
        x1 <= CITY_HALF_SIZE &&
        z0 >= -CITY_HALF_SIZE &&
        z1 <= CITY_HALF_SIZE;

      if (isPureFlatCity) {
        addRectWithCutouts(x0, x1, z0, z1, metroCutouts, (rx0, rx1, rz0, rz1) => {
          const gw = rx1 - rx0;
          const gd = rz1 - rz0;
          const gGeo = new THREE.BoxGeometry(gw, 1, gd);
          const uv = gGeo.attributes.uv;
          if (uv) {
            for (let i = 0; i < uv.count; i++) {
              uv.setXY(i, uv.getX(i) * (gw / 4.0), uv.getY(i) * (gd / 4.0));
            }
            uv.needsUpdate = true;
          }
          const pos = gGeo.attributes.position;
          if (pos) {
            const cols = new Float32Array(pos.count * 3);
            cols.fill(0.96);
            gGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
          }
          const gMesh = new THREE.Mesh(gGeo, Materials.grassGround);
          gMesh.position.set((rx0 + rx1) * 0.5, -0.5, (rz0 + rz1) * 0.5);
          gMesh.receiveShadow = true;
          gMesh.userData.isTerrainChunk = true;
          gMesh.userData.chunkPos = { x: (rx0 + rx1) * 0.5, z: (rz0 + rz1) * 0.5 };
          gMesh.userData.chunkRadius = Math.hypot(gw, gd) * 0.6;
          worldGroup.add(gMesh);
        });
      } else {
        const segs = 24;
        const vertCols = segs + 1;
        const vertCount = vertCols * vertCols;
        const positions = new Float32Array(vertCount * 3);
        const uvs = new Float32Array(vertCount * 2);
        const colors = new Float32Array(vertCount * 3);
        const indices: number[] = [];

        let ptr = 0;
        let uvPtr = 0;
        for (let iz = 0; iz <= segs; iz++) {
          const tz = iz / segs;
          const wz = z0 + tz * TERRAIN_CHUNK_SIZE;
          for (let ix = 0; ix <= segs; ix++) {
            const tx = ix / segs;
            const wx = x0 + tx * TERRAIN_CHUNK_SIZE;
            const wy = terrainY(wx, wz);

            positions[ptr] = wx;
            positions[ptr + 1] = wy;
            positions[ptr + 2] = wz;

            uvs[uvPtr] = wx / 4.0;
            uvs[uvPtr + 1] = wz / 4.0;

            let r = 0.96;
            let g = 0.99;
            let b = 0.93;
            if (wy < CREEK_WATER_Y - 0.45) {
              // Deep submerged pebble riverbed
              r = 0.42;
              g = 0.40;
              b = 0.36;
            } else if (wy < CREEK_WATER_Y + 0.35 && Math.max(Math.abs(wx), Math.abs(wz)) > CITY_HALF_SIZE) {
              // Damp muddy creek shoreline
              r = 0.62;
              g = 0.58;
              b = 0.45;
            } else if (wy > 6.0) {
              // Higher evergreen ridge tint
              r = 0.78;
              g = 0.88;
              b = 0.73;
            } else {
              const shade = 0.93 + hashPos(wx * 0.25, wz * 0.25) * 0.09;
              r = shade;
              g = shade * 1.03;
              b = shade * 0.95;
            }
            colors[ptr] = r;
            colors[ptr + 1] = g;
            colors[ptr + 2] = b;

            ptr += 3;
            uvPtr += 2;
          }
        }

        for (let iz = 0; iz < segs; iz++) {
          for (let ix = 0; ix < segs; ix++) {
            const a = iz * vertCols + ix;
            const b = a + 1;
            const c = a + vertCols;
            const d = c + 1;
            indices.push(a, c, b);
            indices.push(b, c, d);
          }
        }

        const tGeo = new THREE.BufferGeometry();
        tGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        tGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        tGeo.setIndex(indices);
        tGeo.computeVertexNormals();
        tGeo.computeBoundingBox();
        tGeo.computeBoundingSphere();

        const tMesh = new THREE.Mesh(tGeo, Materials.grassGround);
        tMesh.receiveShadow = true;
        tMesh.userData.isTerrainChunk = true;
        tMesh.userData.chunkPos = { x: chunkCenterX, z: chunkCenterZ };
        tMesh.userData.chunkRadius = TERRAIN_CHUNK_SIZE * 0.85;
        worldGroup.add(tMesh);
      }
    }
  }

  // Build connected underground metro corridors & deep forest creek/trails network
  connectedMetroPairs.forEach((pair) => buildConnectedMetroTunnel(pair));
  const animalSpawns = buildForestCreekAndTrails();

  // Distant Backdrop outside ±815: towering redwood mountain ridges on N/E/W & ruined skyline South
  const skylineMats = [Materials.grimeConcrete, Materials.mossyStoneBrick, Materials.slateRoof, Materials.officePanel];
  for (let side = 0; side < 4; side++) {
    for (let k = -MAP_HALF_SIZE; k <= MAP_HALF_SIZE; k += 36) {
      const seed = Math.abs(k * 13 + side * 37);
      const dist = MAP_HALF_SIZE - 12 + (seed % 42);
      const bx = side < 2 ? k : side === 2 ? -dist : dist;
      const bz = side === 0 ? -dist : side === 1 ? dist : k;
      if (side === 1 && Math.abs(k) < CITY_HALF_SIZE) {
        const bw = 16 + (seed % 11);
        const bd = 16 + ((seed >> 2) % 11);
        const bh = 28 + (seed % 32);
        const mat = skylineMats[seed % skylineMats.length];
        addBlock(bx, bh / 2, bz, bw, bh, bd, mat, false, false);
        if (seed % 3 === 0) {
          addBlock(bx, bh + 3.2, bz, bw * 0.45, 6.4, bd * 0.45, Materials.mossyStoneBrick, false, false);
          addBlock(bx, bh + 8.0, bz, 0.4, 4.0, 0.4, Materials.rust, false, false);
          addBlock(bx, bh + 10.2, bz, 0.5, 0.5, 0.5, Materials.redNeonGlow, false, false);
        }
      } else {
        const mw = 28 + (seed % 18);
        const mh = 24 + (seed % 26);
        addBlock(bx, mh / 2, bz, mw, mh, mw, Materials.sequoiaLeaves, false, false);
        addBlock(bx, mh + 6, bz, mw * 0.62, 12, mw * 0.62, Materials.pineLeaves, false, false);
      }
    }
  }

  // Always build core Survival Workbench & Beacon so custom cities stay 100% playable
  addBlock(-7.5, 6.5, -7.5, 0.45, 13.0, 0.45, Materials.rust, true, true);
  beaconLight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), Materials.redNeonGlow);
  beaconLight.position.set(-7.5, 13.2, -7.5);
  worldGroup.add(beaconLight);
  addBlock(workbenchPos.x, 0.55, workbenchPos.z, 1.8, 1.0, 1.1, Materials.crate, true, true);
  addBlock(workbenchPos.x, 1.12, workbenchPos.z, 2.0, 0.16, 1.3, Materials.wood, true, true);
  addBlock(workbenchPos.x + 0.65, 1.45, workbenchPos.z, 0.3, 0.5, 0.3, Materials.emberGlow, false, false);

  const catalogByType = new Map(MAP_CATALOG.map((c) => [c.type, c]));
  const wallMats = [
    Materials.terracottaBrick,
    Materials.brick,
    Materials.stuccoBlue,
    Materials.stuccoBeige,
    Materials.mossyStoneBrick,
  ];

  // ==================== BUILD ALL MAP ITEMS ====================
  items.forEach((item, idx) => {
    currentBuildingIdx = undefined;
    const cat = catalogByType.get(item.type);
    const w = item.w ?? cat?.w ?? 4;
    const d = item.d ?? cat?.d ?? 4;
    const h = cat?.h ?? 2;

    const groundY = Math.max(Math.abs(item.x), Math.abs(item.z)) > CITY_HALF_SIZE ? terrainY(item.x, item.z) : 0;

    itemHitBoxes.push({
      id: item.id,
      type: item.type,
      x: item.x,
      y: groundY + Math.max(0.15, h / 2),
      z: item.z,
      w,
      h: Math.max(0.3, h),
      d,
      rotY: item.rotY,
    });

    switch (item.type) {
      case 'asphalt_6':
        addWorldAlignedRoad(item.x, item.z, 6, 6, item.rotY);
        minimapRoads.push({ x: item.x - 3, z: item.z - 3, w: 6, d: 6, kind: 'road' });
        break;
      case 'asphalt_12':
        addWorldAlignedRoad(item.x, item.z, 12, 12, item.rotY);
        minimapRoads.push({ x: item.x - 6, z: item.z - 6, w: 12, d: 12, kind: 'road' });
        break;
      case 'asphalt_lane': {
        addWorldAlignedRoad(item.x, item.z, 6, 12, item.rotY);
        const loc = createLocal(item.x, item.z, item.rotY);
        [-4, 0, 4].forEach((lz) => loc.p(0, 0.050, lz, 0.34, 0.016, 2.2, Materials.roadStripe, false, false));
        const ac = Math.abs(Math.cos(item.rotY));
        const as = Math.abs(Math.sin(item.rotY));
        const mw = 6 * ac + 12 * as;
        const md = 6 * as + 12 * ac;
        minimapRoads.push({ x: item.x - mw / 2, z: item.z - md / 2, w: mw, d: md, kind: 'road' });
        break;
      }
      case 'asphalt_rect': {
        addWorldAlignedRoad(item.x, item.z, w, d, item.rotY);
        minimapRoads.push({ x: item.x - w / 2, z: item.z - d / 2, w, d, kind: 'road' });
        const nearRoadIntersection = (coord: number) =>
          Math.abs(coord) < 17 ||
          [55, 109, 163, 217, 271, 325].some((c) => Math.abs(Math.abs(coord) - c) < 8.5);
        if (item.variant === 1) {
          for (let z = item.z - d / 2 + 2; z <= item.z + d / 2 - 2; z += 4) {
            if (!nearRoadIntersection(z)) {
              addBlock(item.x, 0.050, z, 0.34, 0.016, 2.1, Materials.roadStripe, false, false);
            }
          }
          for (let z = item.z - d / 2 + 6; z <= item.z + d / 2 - 6; z += 18) {
            if (!nearRoadIntersection(z)) {
              const side = Math.abs(Math.round(z)) % 36 === 0 ? -1 : 1;
              addWeedCluster(item.x + side * (w / 2 - 0.8), z, 4, 1.3, 0.04);
              addRubblePatch(item.x - side * (w / 2 - 1.2), z + 5, 3, 0.65, 0.04);
            }
          }
        } else if (item.variant === 2) {
          for (let x = item.x - w / 2 + 2; x <= item.x + w / 2 - 2; x += 4) {
            if (!nearRoadIntersection(x)) {
              addBlock(x, 0.050, item.z, 2.1, 0.016, 0.34, Materials.roadStripe, false, false);
            }
          }
          for (let x = item.x - w / 2 + 6; x <= item.x + w / 2 - 6; x += 18) {
            if (!nearRoadIntersection(x)) {
              const side = Math.abs(Math.round(x)) % 36 === 0 ? -1 : 1;
              addWeedCluster(x, item.z + side * (d / 2 - 0.8), 4, 1.3, 0.04);
              addRubblePatch(x + 5, item.z - side * (d / 2 - 1.2), 3, 0.65, 0.04);
            }
          }
        }
        break;
      }
      case 'sidewalk_6':
        addBlock(item.x, 0.08, item.z, 6, 0.16, 6, Materials.sidewalk, false, false, true, 0, item.rotY, 0);
        minimapRoads.push({ x: item.x - 3, z: item.z - 3, w: 6, d: 6, kind: 'sidewalk' });
        break;
      case 'sidewalk_rect':
        buildCityBlockBase(item.x, item.z, w, d, item.variant === 1);
        break;
      case 'crosswalk':
        addBlock(item.x, 0.055, item.z, w, 0.020, d, Materials.crosswalk, false, false, true, 0, item.rotY, 0);
        break;
      case 'manhole':
        addBlock(item.x, 0.052, item.z, 1.1, 0.018, 1.1, Materials.manhole, false, false);
        break;
      case 'plaza_central': {
        const loc = createLocal(item.x, item.z, item.rotY);
        loc.p(0, 0.04, 0, 26, 0.08, 26, Materials.cobble, false, false);
        loc.p(-8.2, 0.52, 4.8, 1.8, 0.9, 1.8, Materials.mossyStoneBrick, true, true);
        loc.p(-9.6, 0.42, 6.1, 1.1, 0.7, 1.1, Materials.mossyStoneBrick, true, true);
        loc.p(8.2, 0.52, 4.8, 1.8, 0.9, 1.8, Materials.mossyStoneBrick, true, true);
        loc.p(9.6, 0.42, 3.6, 1.2, 0.7, 1.2, Materials.mossyStoneBrick, true, true);
        minimapRoads.push({ x: item.x - 13, z: item.z - 13, w: 26, d: 26, kind: 'sidewalk' });
        const [bx1, bz1] = loc.toWorld(-9.5, -6.5);
        addBench(bx1, bz1, item.rotY + Math.PI / 2, 0.08);
        const [bx2, bz2] = loc.toWorld(9.5, -6.5);
        addBench(bx2, bz2, item.rotY - Math.PI / 2, 0.08);
        const [px1, pz1] = loc.toWorld(-10.2, 8.8);
        addPlanterBox(px1, pz1, true);
        const [px2, pz2] = loc.toWorld(10.2, 8.8);
        addPlanterBox(px2, pz2, true);
        [
          [-5.2, 5.2],
          [-6.4, 2.0],
          [5.4, 4.6],
          [6.2, -1.8],
          [-5.8, -5.5],
          [5.6, -5.8],
          [-2.6, 7.4],
          [3.1, 6.8],
          [-4.8, -10.2],
          [4.6, -10.5],
        ].forEach(([wx, wz]) => {
          const [gwX, gwZ] = loc.toWorld(wx, wz);
          addWeedCluster(gwX, gwZ, 7, 1.7, 0.08);
          addRubblePatch(gwX, gwZ, 3, 0.65, 0.08);
        });
        break;
      }
      case 'house_1':
        buildExplorableHouse(
          item.x,
          item.z,
          item.rotY,
          10,
          8,
          wallMats[(item.variant ?? 3) % wallMats.length],
          Materials.roof,
          false,
          false
        );
        break;
      case 'house_2':
        buildExplorableHouse(
          item.x,
          item.z,
          item.rotY,
          10,
          10,
          wallMats[(item.variant ?? 3) % wallMats.length],
          Materials.slateRoof,
          true,
          false
        );
        break;
      case 'house_ruined':
        buildExplorableHouse(item.x, item.z, item.rotY, 10, 8, Materials.mossyStoneBrick, Materials.roof, false, true);
        break;
      case 'cabin_forest':
        buildForestCabin(item.x, item.z, item.rotY);
        break;
      case 'campsite_forest':
        buildForestCampsite(item.x, item.z, item.rotY);
        break;
      case 'building_apt':
        buildIntactBuilding(
          item.x,
          item.z,
          item.rotY,
          item.floors ?? 3,
          wallMats[(item.variant ?? 0) % wallMats.length],
          Materials.parquetFloor
        );
        break;
      case 'building_office':
        buildIntactBuilding(item.x, item.z, item.rotY, item.floors ?? 4, Materials.officePanel, Materials.tileFloor);
        break;
      case 'skyscraper':
        buildSkeletalSkyscraper(item.x, item.z, item.rotY, item.floors ?? 5, item.variant === 1);
        break;
      case 'skybridge':
        buildSkybridge(item.x, item.z, item.rotY, w);
        break;
      case 'corner_shop':
        buildCornerShop(
          item.x,
          item.z,
          item.rotY,
          item.variant === 1 ? Materials.stuccoBeige : Materials.stuccoSage
        );
        break;
      case 'church':
        buildRuinedChurch(item.x, item.z, item.rotY);
        break;
      case 'watchtower':
        buildWoodenWatchtower(item.x, item.z, item.rotY);
        break;
      case 'ranger_post':
        buildRangerWatchtower(item.x, item.z, item.rotY);
        break;
      case 'overpass':
        buildHighwayOverpass(item.x, item.z, item.rotY);
        break;
      case 'ferris_wheel':
        buildFerrisWheel(item.x, item.z, item.rotY);
        break;
      case 'construction_site':
        buildConstructionSite(item.x, item.z, item.rotY);
        break;
      case 'hospital':
        buildPoliceClinic(item.x, item.z, item.rotY, true);
        break;
      case 'police_station':
        buildPoliceClinic(item.x, item.z, item.rotY, false);
        break;
      case 'fire_station':
        buildFireStation(item.x, item.z, item.rotY);
        break;
      case 'bank':
        buildCentralBank(item.x, item.z, item.rotY);
        break;
      case 'pharmacy':
        buildPharmacy(item.x, item.z, item.rotY);
        break;
      case 'school':
        buildAbandonedSchool(item.x, item.z, item.rotY);
        break;
      case 'warehouse':
        buildWarehouse(item.x, item.z, item.rotY);
        break;
      case 'diner':
        buildRetroDiner(item.x, item.z, item.rotY);
        break;
      case 'motel':
        buildTwoStoryMotel(item.x, item.z, item.rotY);
        break;
      case 'supermarket':
        buildSupermarket(item.x, item.z, item.rotY);
        break;
      case 'gas_station':
        buildGasStation(item.x, item.z, item.rotY);
        break;
      case 'military_camp':
        buildMilitaryCamp(item.x, item.z, item.rotY);
        break;
      case 'military_checkpoint':
        buildMilitaryCheckpoint(item.x, item.z, item.rotY);
        break;
      case 'quarantine_zone':
        buildQuarantineZone(item.x, item.z, item.rotY);
        break;
      case 'metro_entrance':
        buildMetroEntrance(item.x, item.z, item.rotY, item.id);
        break;
      case 'car_police':
        buildVoxelCar(item.x, item.z, Materials.policeCar, item.rotY, true);
        break;
      case 'car_red':
        buildVoxelCar(item.x, item.z, Materials.rustedRedCar, item.rotY, false);
        break;
      case 'car_yellow':
        buildVoxelCar(item.x, item.z, Materials.yellowMetal, item.rotY, false);
        break;
      case 'car_blue':
        buildVoxelCar(item.x, item.z, Materials.blueMetal, item.rotY, false);
        break;
      case 'car_silver':
        buildVoxelCar(item.x, item.z, Materials.silverCar, item.rotY, false);
        break;
      case 'van_white':
        buildVoxelVan(item.x, item.z, Materials.whiteVan, item.rotY);
        break;
      case 'school_bus':
        buildRustedSchoolBus(item.x, item.z, item.rotY);
        break;
      case 'crashed_heli':
        buildCrashedHeli(item.x, item.z, item.rotY);
        break;
      case 'wreck_pile':
        buildWreckPile(item.x, item.z, item.rotY);
        break;
      case 'sign_stop':
        addStreetSign(item.x, item.z, 'stop', item.rotY);
        break;
      case 'sign_warning':
        addStreetSign(item.x, item.z, 'warning', item.rotY);
        break;
      case 'sign_highway': {
        const loc = createLocal(item.x, item.z, item.rotY);
        loc.p(2.2, 2.4, 0, 0.35, 4.8, 0.35, Materials.metal, true, true);
        loc.p(0, 3.8, 0, 4.6, 2.3, 0.16, Materials.metal, false, true);
        loc.decal(0, 3.8, 0.1, 4.4, 2.1, Materials.highwaySign, 0);
        break;
      }
      case 'trail_sign':
        buildTrailSignpost(item.x, item.z, item.rotY);
        break;
      case 'traffic_light':
        addTrafficLight(item.x, item.z, item.rotY);
        break;
      case 'barrier':
        addBlock(item.x, groundY + 0.55, item.z, 2.2, 1.1, 0.75, Materials.barrierStripe, true, true, true, 0, item.rotY, 0);
        break;
      case 'sandbag_wall':
        addSandbagWall(item.x, item.z, item.rotY, groundY + 0.04);
        break;
      case 'chain_fence':
        addChainFenceSegment(item.x, item.z, 6.0, item.rotY, 2.2, groundY);
        break;
      case 'tree_oak':
        buildVoxelTree(item.x, item.z, 'oak');
        break;
      case 'tree_pine':
        buildVoxelTree(item.x, item.z, 'pine');
        break;
      case 'tree_sequoia':
        buildSequoiaTree(item.x, item.z);
        break;
      case 'tree_dead':
        buildVoxelTree(item.x, item.z, 'dead');
        break;
      case 'tree_stump':
        buildTreeStump(item.x, item.z, item.rotY);
        break;
      case 'tall_grass':
        addTallGrassPatch(item.x, item.z, 26, 4.6);
        break;
      case 'boulder':
        addBoulder(item.x, item.z, item.rotY);
        break;
      case 'fallen_log':
        addFallenLog(item.x, item.z, item.rotY);
        break;
      case 'bush':
        addBush(item.x, item.z, idx % 2 === 0, groundY + (groundY === 0 ? 0.04 : -0.08));
        break;
      case 'planter':
        addPlanterBox(item.x, item.z, true);
        break;
      case 'bench':
        addBench(item.x, item.z, item.rotY, groundY + 0.04);
        break;
      case 'bus_stop':
        addBusStop(item.x, item.z, item.rotY, 0.04);
        break;
      case 'newsstand':
        addNewsstand(item.x, item.z, item.rotY, 0.04);
        break;
      case 'street_lamp':
        buildStreetLamp(item.x, item.z, item.rotY, false, false);
        break;
      case 'trash_bin':
        addTrashBin(item.x, item.z, groundY + 0.04);
        break;
      case 'dumpster':
        addDumpster(item.x, item.z, item.rotY, groundY + 0.04);
        break;
      case 'hydrant':
        addHydrant(item.x, item.z, 0.04);
        break;
      case 'fire_barrel':
        addFireBarrel(item.x, item.z, groundY);
        break;
      case 'explosive_barrel':
        addExplosiveBarrel(item.x, item.z, groundY);
        break;
      case 'campfire':
        addCampfire(item.x, item.z, groundY);
        break;
      case 'loot_crate': {
        addBlock(item.x, groundY + 0.5, item.z, 0.95, 0.95, 0.95, Materials.crate, true, true);
        const lootCycle: LootType[] = ['ammo', 'medkit', 'food', 'water', 'scrap', 'grenade'];
        lootSpawns.push({ x: item.x, y: groundY + 1.0, z: item.z, type: lootCycle[idx % lootCycle.length] });
        break;
      }
    }
  });

  // ==================== FINALIZE SPATIAL CHUNKED BATCHES & INSTANCES ====================
  const tagChunkMesh = (mesh: THREE.Object3D, chunkKey: string, radius: number) => {
    if (chunkKey === 'sky') {
      mesh.userData.isBackdrop = true;
      return;
    }
    const [cxStr, czStr] = chunkKey.split(',');
    const cx = Number(cxStr) || 0;
    const cz = Number(czStr) || 0;
    mesh.userData.chunkPos = { x: cx * TERRAIN_CHUNK_SIZE, z: cz * TERRAIN_CHUNK_SIZE };
    mesh.userData.chunkRadius = radius;
  };

  shadowChunkBatches.forEach(({ chunkKey, mat, geos }) => {
    const merged = mergeGeometries(geos, false);
    if (merged) {
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      mesh.userData.originallyCastsShadow = true;
      tagChunkMesh(mesh, chunkKey, TERRAIN_CHUNK_SIZE * 0.95);
      worldGroup.add(mesh);
    }
    geos.forEach((g) => g.dispose());
  });

  noShadowChunkBatches.forEach(({ chunkKey, mat, geos }) => {
    const merged = mergeGeometries(geos, false);
    if (merged) {
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      tagChunkMesh(mesh, chunkKey, TERRAIN_CHUNK_SIZE * 0.95);
      worldGroup.add(mesh);
    }
    geos.forEach((g) => g.dispose());
  });

  if (weedBuckets.size > 0) {
    const weedPlaneA = new THREE.PlaneGeometry(0.95, 0.76);
    weedPlaneA.rotateY(Math.PI / 4);
    const weedPlaneB = new THREE.PlaneGeometry(0.95, 0.76);
    weedPlaneB.rotateY(-Math.PI / 4);
    const weedGeo = mergeGeometries([weedPlaneA, weedPlaneB], false) ?? weedPlaneA;
    weedPlaneA.dispose();
    weedPlaneB.dispose();
    const weedMat = new THREE.MeshLambertMaterial({
      map: Materials.weedTuft.map,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });
    weedBuckets.forEach(({ cx, cz, matrices, colors }) => {
      const weedInst = new THREE.InstancedMesh(weedGeo, weedMat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        weedInst.setMatrixAt(i, matrices[i]);
        weedInst.setColorAt(i, colors[i]);
      }
      weedInst.instanceMatrix.needsUpdate = true;
      if (weedInst.instanceColor) weedInst.instanceColor.needsUpdate = true;
      weedInst.computeBoundingSphere();
      weedInst.receiveShadow = false;
      weedInst.userData.ignoreBullet = true;
      weedInst.userData.isFoliageChunk = true;
      weedInst.userData.chunkPos = { x: cx * FOLIAGE_CHUNK_SIZE, z: cz * FOLIAGE_CHUNK_SIZE };
      weedInst.userData.chunkRadius = FOLIAGE_CHUNK_SIZE * 0.72;
      worldGroup.add(weedInst);
    });
  }

  if (tallGrassBuckets.size > 0) {
    const tgPlaneA = new THREE.PlaneGeometry(1.45, 1.35);
    tgPlaneA.rotateY(Math.PI / 4);
    const tgPlaneB = new THREE.PlaneGeometry(1.45, 1.35);
    tgPlaneB.rotateY(-Math.PI / 4);
    const tgGeo = mergeGeometries([tgPlaneA, tgPlaneB], false) ?? tgPlaneA;
    tgPlaneA.dispose();
    tgPlaneB.dispose();
    const tgMat = new THREE.MeshLambertMaterial({
      map: Materials.tallGrassTuft.map,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
    });
    tallGrassBuckets.forEach(({ cx, cz, matrices, colors }) => {
      const tallGrassInst = new THREE.InstancedMesh(tgGeo, tgMat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        tallGrassInst.setMatrixAt(i, matrices[i]);
        tallGrassInst.setColorAt(i, colors[i]);
      }
      tallGrassInst.instanceMatrix.needsUpdate = true;
      if (tallGrassInst.instanceColor) tallGrassInst.instanceColor.needsUpdate = true;
      tallGrassInst.computeBoundingSphere();
      tallGrassInst.receiveShadow = false;
      tallGrassInst.userData.ignoreBullet = true;
      tallGrassInst.userData.isFoliageChunk = true;
      tallGrassInst.userData.chunkPos = { x: cx * FOLIAGE_CHUNK_SIZE, z: cz * FOLIAGE_CHUNK_SIZE };
      tallGrassInst.userData.chunkRadius = FOLIAGE_CHUNK_SIZE * 0.72;
      worldGroup.add(tallGrassInst);
    });
  }

  if (fernBuckets.size > 0) {
    const fBladeA = new THREE.BoxGeometry(1.15, 0.12, 0.42);
    fBladeA.rotateZ(0.28);
    const fBladeB = new THREE.BoxGeometry(1.15, 0.12, 0.42);
    fBladeB.rotateY(Math.PI / 2);
    fBladeB.rotateX(0.28);
    const fBladeC = new THREE.BoxGeometry(0.95, 0.12, 0.36);
    fBladeC.rotateY(Math.PI / 4);
    fBladeC.translate(0, 0.14, 0);
    const fernGeo = mergeGeometries([fBladeA, fBladeB, fBladeC], false) ?? fBladeA;
    fBladeA.dispose();
    fBladeB.dispose();
    fBladeC.dispose();
    const fernMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
    });
    fernBuckets.forEach(({ cx, cz, matrices, colors }) => {
      const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        fernInst.setMatrixAt(i, matrices[i]);
        fernInst.setColorAt(i, colors[i]);
      }
      fernInst.instanceMatrix.needsUpdate = true;
      if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
      fernInst.computeBoundingSphere();
      fernInst.receiveShadow = false;
      fernInst.userData.ignoreBullet = true;
      fernInst.userData.isFoliageChunk = true;
      fernInst.userData.chunkPos = { x: cx * FOLIAGE_CHUNK_SIZE, z: cz * FOLIAGE_CHUNK_SIZE };
      fernInst.userData.chunkRadius = FOLIAGE_CHUNK_SIZE * 0.72;
      worldGroup.add(fernInst);
    });
  }

  if (mushroomBuckets.size > 0) {
    const stem = new THREE.BoxGeometry(0.11, 0.16, 0.11);
    const cap = new THREE.BoxGeometry(0.28, 0.12, 0.28);
    cap.translate(0, 0.12, 0);
    const mushGeo = mergeGeometries([stem, cap], false) ?? cap;
    stem.dispose();
    cap.dispose();
    const mushMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    mushroomBuckets.forEach(({ cx, cz, matrices, colors }) => {
      const mushInst = new THREE.InstancedMesh(mushGeo, mushMat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        mushInst.setMatrixAt(i, matrices[i]);
        mushInst.setColorAt(i, colors[i]);
      }
      mushInst.instanceMatrix.needsUpdate = true;
      if (mushInst.instanceColor) mushInst.instanceColor.needsUpdate = true;
      mushInst.computeBoundingSphere();
      mushInst.receiveShadow = false;
      mushInst.userData.ignoreBullet = true;
      mushInst.userData.isFoliageChunk = true;
      mushInst.userData.chunkPos = { x: cx * FOLIAGE_CHUNK_SIZE, z: cz * FOLIAGE_CHUNK_SIZE };
      mushInst.userData.chunkRadius = FOLIAGE_CHUNK_SIZE * 0.72;
      worldGroup.add(mushInst);
    });
  }

  if (cattailBuckets.size > 0) {
    const stalk = new THREE.BoxGeometry(0.08, 1.55, 0.08);
    const head = new THREE.BoxGeometry(0.16, 0.34, 0.16);
    head.translate(0, 0.56, 0);
    const reedGeo = mergeGeometries([stalk, head], false) ?? stalk;
    stalk.dispose();
    head.dispose();
    const reedMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    cattailBuckets.forEach(({ cx, cz, matrices, colors }) => {
      const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        reedInst.setMatrixAt(i, matrices[i]);
        reedInst.setColorAt(i, colors[i]);
      }
      reedInst.instanceMatrix.needsUpdate = true;
      if (reedInst.instanceColor) reedInst.instanceColor.needsUpdate = true;
      reedInst.computeBoundingSphere();
      reedInst.receiveShadow = false;
      reedInst.userData.ignoreBullet = true;
      reedInst.userData.isFoliageChunk = true;
      reedInst.userData.chunkPos = { x: cx * FOLIAGE_CHUNK_SIZE, z: cz * FOLIAGE_CHUNK_SIZE };
      reedInst.userData.chunkRadius = FOLIAGE_CHUNK_SIZE * 0.72;
      worldGroup.add(reedInst);
    });
  }

  if (rubbleBuckets.size > 0) {
    const rubGeo = new THREE.BoxGeometry(1, 1, 1);
    const rubMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    rubbleBuckets.forEach(({ cx, cz, matrices, colors }) => {
      const rubInst = new THREE.InstancedMesh(rubGeo, rubMat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        rubInst.setMatrixAt(i, matrices[i]);
        rubInst.setColorAt(i, colors[i]);
      }
      rubInst.instanceMatrix.needsUpdate = true;
      if (rubInst.instanceColor) rubInst.instanceColor.needsUpdate = true;
      rubInst.computeBoundingSphere();
      rubInst.receiveShadow = false;
      rubInst.userData.isFoliageChunk = true;
      rubInst.userData.chunkPos = { x: cx * FOLIAGE_CHUNK_SIZE, z: cz * FOLIAGE_CHUNK_SIZE };
      rubInst.userData.chunkRadius = FOLIAGE_CHUNK_SIZE * 0.72;
      worldGroup.add(rubInst);
    });
  }

  return {
    worldGroup,
    colliders,
    interactables,
    lightAnchors,
    beaconLight,
    minimapBuildings,
    minimapRoads,
    minimapMarkers,
    lootSpawns,
    workbenchPos,
    itemHitBoxes,
    smokeAnchors,
    explosiveBarrels,
    undergroundZones,
    alarmZones,
    animalSpawns,
  };
}
