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
  MAP_CATALOG,
  type AABB,
  type AlarmZone,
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

  // 2. Seamless 7x7 Planned Road Grid creating 36 Full Explorable City Blocks (6x6)
  const xBands: Array<[number, number]> = [
    [-146, -137],
    [-100.5, -91.5],
    [-53, -43],
    [-6, 6],
    [43, 53],
    [91.5, 100.5],
    [137, 146],
  ];
  const zBands: Array<[number, number]> = [
    [-146, -137],
    [-100.5, -91.5],
    [-53, -43],
    [-6, 6],
    [43, 53],
    [91.5, 100.5],
    [137, 146],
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
    [-160, -146],
    [-137, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 137],
    [146, 160],
  ];
  xBands.forEach(([x0, x1], xi) => {
    intervals.forEach(([z0, z1], zi) => {
      if ((xi === 0 || xi === 6) && (zi === 0 || zi === 7)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: xi >= 1 && xi <= 5 ? 1 : 0, // N-S dashed stripes
      });
    });
  });
  zBands.forEach(([z0, z1], zi) => {
    intervals.forEach(([x0, x1], xi) => {
      if ((zi === 0 || zi === 6) && (xi === 0 || xi === 7)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: zi >= 1 && zi <= 5 ? 2 : 0, // E-W dashed stripes
      });
    });
  });

  // 3. 36 City Block Sidewalk Bases + Outer Perimeter Belt Sidewalk Strips
  const xRanges: Array<[number, number]> = [
    [-137, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 137],
  ];
  const zRanges: Array<[number, number]> = [
    [-137, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 137],
  ];
  xRanges.forEach(([xMin, xMax], xi) => {
    zRanges.forEach(([zMin, zMax], zi) => {
      const isInner = xi >= 1 && xi <= 4 && zi >= 1 && zi <= 4;
      push('sidewalk_rect', (xMin + xMax) / 2, (zMin + zMax) / 2, 0, {
        w: xMax - xMin,
        d: zMax - zMin,
        variant: isInner ? 1 : 0,
      });
    });
  });

  // Outer Perimeter Belt Sidewalks (framing the ±141.5 ring road on all 4 sides)
  xRanges.forEach(([xMin, xMax]) => {
    push('sidewalk_rect', (xMin + xMax) / 2, -154, 0, { w: xMax - xMin, d: 16, variant: 0 });
    push('sidewalk_rect', (xMin + xMax) / 2, 154, 0, { w: xMax - xMin, d: 16, variant: 0 });
  });
  zRanges.forEach(([zMin, zMax]) => {
    push('sidewalk_rect', -154, (zMin + zMax) / 2, 0, { w: 16, d: zMax - zMin, variant: 0 });
    push('sidewalk_rect', 154, (zMin + zMax) / 2, 0, { w: 16, d: zMax - zMin, variant: 0 });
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
  ].forEach(([mx, mz]) => push('manhole', mx, mz, 0));

  // 5. Highway Overpass spanning the North Avenue & Skyline Ferris Wheel
  push('overpass', 0, -48, 0);
  push('ferris_wheel', -72, -153, 0);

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
  // East Mid Block
  push('corner_shop', 62, -34, Math.PI, { variant: 1 });
  push('skyscraper', 82, -34, Math.PI, { floors: 5, variant: 0 });
  push('building_office', 62, -16, -Math.PI / 2, { floors: 4 });
  push('house_2', 82, -14, 0, { variant: 3 });

  // NE Mid Block (Overpass Corridor)
  push('skyscraper', 62, -84, Math.PI, { floors: 6, variant: 0 });
  push('building_apt', 82, -84, Math.PI, { floors: 4, variant: 1 });
  push('building_office', 62, -60, 0, { floors: 3 });
  push('house_1', 82, -60, 0, { variant: 2 });

  // SE Mid Block
  push('house_2', 62, 14, Math.PI, { variant: 2 });
  push('house_ruined', 82, 14, Math.PI);
  push('building_apt', 62, 34, 0, { floors: 4, variant: 0 });
  push('corner_shop', 82, 34, 0, { variant: 0 });

  // West Mid Block
  push('building_apt', -82, -34, Math.PI, { floors: 4, variant: 2 });
  push('building_office', -62, -34, Math.PI, { floors: 4 });
  push('house_2', -82, -14, 0, { variant: 1 });
  push('skyscraper', -62, -17, Math.PI / 2, { floors: 6, variant: 0 });

  // NW Mid Block (Overpass Corridor)
  push('building_office', -82, -84, Math.PI, { floors: 4 });
  push('skyscraper', -62, -84, Math.PI, { floors: 6, variant: 1 });
  push('corner_shop', -82, -60, 0, { variant: 0 });
  push('building_apt', -62, -60, 0, { floors: 3, variant: 2 });

  // SW Mid Block (Police District)
  push('house_2', -82, 13, Math.PI, { variant: 1 });
  push('house_1', -62, 13, Math.PI, { variant: 3 });
  push('building_apt', -82, 34, 0, { floors: 3, variant: 2 });
  push('police_station', -62, 32, Math.PI / 2);

  // North-West Mid Block (Overpass Corridor & Connected Metro North Station)
  push('building_apt', -34, -84, Math.PI, { floors: 4, variant: 1 });
  push('skyscraper', -15, -84, Math.PI, { floors: 5, variant: 0 });
  push('house_2', -35, -60, 0, { variant: 1 });
  push('corner_shop', -22, -60, 0, { variant: 0 });
  push('metro_entrance', -12, -60, 0);

  // North-East Mid Block (Overpass Corridor & Construction)
  push('skyscraper', 15, -84, Math.PI, { floors: 6, variant: 0 });
  push('construction_site', 34, -84, Math.PI);
  push('building_office', 15, -60, 0, { floors: 3 });
  push('building_apt', 34, -60, 0, { floors: 3, variant: 4 });

  // Skybridges connecting opposite Skyscrapers over main North Avenue
  push('skybridge', 0, -17, 0, { w: 17 });
  push('skybridge', 0, -84, 0, { w: 17 });

  // SW Mid-Outer Block: Urban Park Square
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

  // South-Central-West Mid-Outer Block (Fuel & Connected Metro South Station)
  push('gas_station', -34, 61, Math.PI);
  push('house_1', -14, 60, Math.PI, { variant: 2 });
  push('building_office', -34, 83, 0, { floors: 3 });
  push('metro_entrance', -12, 83, Math.PI);

  // South-Central-East Mid-Outer Block (Residential Apartments)
  push('building_apt', 15, 61, Math.PI, { floors: 4, variant: 3 });
  push('house_2', 34, 61, Math.PI, { variant: 4 });
  push('building_apt', 15, 83, 0, { floors: 3, variant: 1 });
  push('house_ruined', 34, 83, 0);

  // South-East Mid-Outer Block
  push('corner_shop', 62, 60, Math.PI, { variant: 0 });
  push('skyscraper', 82, 61, Math.PI, { floors: 5, variant: 0 });
  push('house_2', 63, 83, 0, { variant: 1 });
  push('building_office', 82, 83, 0, { floors: 4 });

  // 7B. Expanded 6x6 Outer Ring Districts (Centers at ±118.75, covering blocks 100.5..137)
  // North Outer Row (z in [-137, -100.5], center -118.75)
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

  // South Outer Row (z in [100.5, 137], center +118.75)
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

  // West Outer Column (x in [-137, -100.5], center -118.75, intermediate rows)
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

  // East Outer Column (x in [100.5, 137], center +118.75, intermediate rows)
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
  push('sign_stop', -90.5, -6.8, Math.PI / 2);
  push('sign_stop', 90.5, 6.8, -Math.PI / 2);

  push('traffic_light', -6.6, -6.6, 0);
  push('traffic_light', 6.6, 6.6, Math.PI);
  push('traffic_light', -6.6, -42.5, 0);
  push('traffic_light', 6.6, 42.5, Math.PI);
  push('traffic_light', -6.6, 90.5, 0);
  push('traffic_light', 6.6, -90.5, Math.PI);

  [
    [-3.5, 40, 0],
    [3.5, 40, 0],
    [40, -3.5, Math.PI / 2],
    [-40, 3.5, Math.PI / 2],
    [-3.5, 92, 0],
    [3.5, 92, 0],
    [92, -3.5, Math.PI / 2],
    [-92, 3.5, Math.PI / 2],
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
  ].forEach(([bx, bz]) => push('barrier', bx, bz, 0));

  // 9. Abandoned Vehicles & Burning Wreck Pile-Ups
  push('wreck_pile', 0, 26, 0.2);
  push('wreck_pile', 48, -14, Math.PI / 2 + 0.1);
  push('wreck_pile', -24, -48, 0.15);
  push('wreck_pile', 24, 48, -0.2);
  push('wreck_pile', -96, -24, 0.25);

  push('school_bus', -3.9, -11.5, 0.12);
  push('school_bus', 24, -48, Math.PI / 2);
  push('school_bus', -72, 48, Math.PI / 2);
  push('school_bus', 72, -96, Math.PI / 2);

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
  push('van_white', -3.2, -62, 0);
  push('van_white', -48.5, 16, Math.PI);
  push('van_white', 36, -24, Math.PI / 2);
  push('van_white', 96, -64, 0.12);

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
    [-150, -148, 'tree_pine'],
    [150, -148, 'tree_oak'],
    [-150, 148, 'tree_oak'],
    [150, 148, 'tree_pine'],
    [-50, -152, 'tree_dead'],
    [50, 152, 'tree_pine'],
    [-4, -152, 'tree_oak'],
    [50, -152, 'tree_pine'],
    [-152, 0, 'tree_oak'],
    [152, 0, 'tree_pine'],
    [-152, -72, 'tree_dead'],
    [152, 72, 'tree_oak'],
  ].forEach(([tx, tz, kind]) => push(kind as MapItemType, tx as number, tz as number, 0));

  // 11. Outskirts Highway Approaches, Military Checkpoints, Quarantine Zone, Forest Cabins, Campfires & Explosive Barrels
  // Four outer highway approaches + military checkpoints
  push('asphalt_rect', 0, -166, 0, { w: 12, d: 28, variant: 1 });
  push('asphalt_rect', 0, 166, 0, { w: 12, d: 28, variant: 1 });
  push('asphalt_rect', -166, 0, 0, { w: 28, d: 12, variant: 2 });
  push('asphalt_rect', 166, 0, 0, { w: 28, d: 12, variant: 2 });
  push('military_checkpoint', 0, -165, 0);
  push('military_checkpoint', 0, 165, Math.PI);
  push('military_checkpoint', -165, 0, Math.PI / 2);
  push('military_checkpoint', 165, 0, -Math.PI / 2);

  // Biohazard Quarantine Compound (East Outskirts)
  push('quarantine_zone', 170, -72, -Math.PI / 2);

  // 4 Survivor Cabins + Dense Outskirts Pine/Oak Forests
  const forestClusters = [
    { cx: -170, cz: -126, rot: 0.3 },
    { cx: -170, cz: 126, rot: 2.7 },
    { cx: 170, cz: -126, rot: -0.4 },
    { cx: 170, cz: 126, rot: -2.6 },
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

  // Extra perimeter forest treeline framing North & South borders
  for (let fx = -168; fx <= 168; fx += 24) {
    if (Math.abs(fx) < 18) continue;
    push(fx % 48 === 0 ? 'tree_oak' : 'tree_pine', fx, -172, 0);
    push(fx % 48 === 0 ? 'tree_pine' : 'tree_oak', fx, 172, 0);
  }

  // Safehouse Rest Campfires in city shelters
  push('campfire', -24.5, 19, 0); // Watchtower courtyard
  push('campfire', -64, 78, 0); // Urban Park
  push('campfire', 18, 103, 0); // South Military Camp

  // Strategic Explosive Red Barrels near zombie choke points, checkpoints & fuel stations
  [
    [-4.5, -31],
    [14, -4.5],
    [-31, 67],
    [45, -18],
    [157, -72],
    [3.5, -158],
    [-3.5, 158],
    [-158, 3.5],
    [158, -3.5],
    [-64, 38],
  ].forEach(([bx, bz]) => push('explosive_barrel', bx, bz, 0));

  return items;
}

export function generateRandomCityItems(): PlacedMapItem[] {
  const items: PlacedMapItem[] = [];
  let seq = 1;
  const uid = () => `gen_${Date.now().toString(36)}_${seq++}`;
  const push = (
    type: MapItemType,
    x: number,
    z: number,
    rotY = 0,
    extra?: Partial<PlacedMapItem>
  ) => {
    items.push({ id: uid(), type, x, z, rotY, ...extra });
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const rand = (min: number, max: number) => min + Math.random() * (max - min);

  // 1. Always keep central plaza & workbench-adjacent fire barrel open for safe spawning
  push('plaza_central', 0, 0, 0);
  push('fire_barrel', -7.2, -2.5, 0);

  // 2. Seamless Connected 7x7 Road Grid (6x6 Blocks)
  const xBands: Array<[number, number]> = [
    [-146, -137],
    [-100.5, -91.5],
    [-53, -43],
    [-6, 6],
    [43, 53],
    [91.5, 100.5],
    [137, 146],
  ];
  const zBands: Array<[number, number]> = [
    [-146, -137],
    [-100.5, -91.5],
    [-53, -43],
    [-6, 6],
    [43, 53],
    [91.5, 100.5],
    [137, 146],
  ];
  const intervals: Array<[number, number]> = [
    [-160, -146],
    [-137, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 137],
    [146, 160],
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

  xBands.forEach(([x0, x1], xi) => {
    intervals.forEach(([z0, z1], zi) => {
      if ((xi === 0 || xi === 6) && (zi === 0 || zi === 7)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: xi >= 1 && xi <= 5 ? 1 : 0,
      });
    });
  });

  zBands.forEach(([z0, z1], zi) => {
    intervals.forEach(([x0, x1], xi) => {
      if ((zi === 0 || zi === 6) && (xi === 0 || xi === 7)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: zi >= 1 && zi <= 5 ? 2 : 0,
      });
    });
  });

  // Crosswalks around Central Plaza & main intersections
  [
    [0, -14.5, 0, 10, 2.6],
    [0, 14.5, 0, 10, 2.6],
    [-14.5, 0, Math.PI / 2, 10, 2.6],
    [14.5, 0, Math.PI / 2, 10, 2.6],
    [0, -41.5, 0, 10, 2.4],
    [0, 41.5, 0, 10, 2.4],
    [-41.5, 0, Math.PI / 2, 10, 2.4],
    [41.5, 0, Math.PI / 2, 10, 2.4],
    [0, -90, 0, 10, 2.4],
    [0, 90, 0, 10, 2.4],
  ].forEach(([cx, cz, r, w, d]) => push('crosswalk', cx, cz, r, { w, d }));

  // Traffic lights & signs at intersections
  [
    [-6.6, -6.6, 0],
    [6.6, 6.6, Math.PI],
    [-6.6, -42.5, 0],
    [6.6, 42.5, Math.PI],
  ].forEach(([tx, tz, rot]) => push('traffic_light', tx, tz, rot));
  push('sign_stop', -6.8, -13.8, 0);
  push('sign_stop', 6.8, 13.8, Math.PI);
  push('sign_warning', 6.8, -42.5, 0);
  push('sign_warning', -6.8, 42.5, Math.PI);
  push('sign_highway', 6.2, pick([-42.5, 42.5]), 0);

  // Overpass & Ferris Wheel
  if (Math.random() > 0.15) {
    const ovPos = pick([-72, 72]);
    push('overpass', 0, ovPos, Math.random() > 0.5 ? 0 : Math.PI / 2);
  }
  const fwSpot = pick([[-72, -153], [72, -153], [-72, 153], [72, 153]]);
  push('ferris_wheel', fwSpot[0], fwSpot[1], 0);

  // 3. Build 36 City Blocks with randomized district assignments
  const blockRanges: Array<[number, number]> = [
    [-137, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 137],
  ];

  type BlockRole = 'hospital' | 'police' | 'market' | 'church' | 'park' | 'downtown' | 'residential' | 'ruins' | 'gas' | 'military' | 'construction';
  const allBlocks: Array<{ xi: number; zi: number; xMin: number; xMax: number; zMin: number; zMax: number; role: BlockRole }> = [];

  blockRanges.forEach(([xMin, xMax], xi) => {
    blockRanges.forEach(([zMin, zMax], zi) => {
      allBlocks.push({ xi, zi, xMin, xMax, zMin, zMax, role: 'residential' });
    });
  });

  const innerIndices = allBlocks
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => (b.xi === 2 || b.xi === 3) && (b.zi === 2 || b.zi === 3))
    .map(({ i }) => i);
  for (let i = innerIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [innerIndices[i], innerIndices[j]] = [innerIndices[j], innerIndices[i]];
  }

  allBlocks[innerIndices[0]].role = 'hospital';
  allBlocks[innerIndices[1]].role = 'police';
  allBlocks[innerIndices[2]].role = 'market';
  allBlocks[innerIndices[3]].role = pick(['downtown', 'church']);

  const outerIndices = allBlocks.map((_, i) => i).filter((i) => !innerIndices.includes(i));
  for (let i = outerIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [outerIndices[i], outerIndices[j]] = [outerIndices[j], outerIndices[i]];
  }
  allBlocks[outerIndices[0]].role = 'gas';
  allBlocks[outerIndices[1]].role = 'military';
  allBlocks[outerIndices[2]].role = 'construction';
  allBlocks[outerIndices[3]].role = 'park';
  allBlocks[outerIndices[4]].role = 'hospital';
  allBlocks[outerIndices[5]].role = 'market';
  allBlocks[outerIndices[6]].role = 'police';
  allBlocks[outerIndices[7]].role = 'gas';
  allBlocks[outerIndices[8]].role = 'park';

  outerIndices.slice(9).forEach((idx) => {
    allBlocks[idx].role = pick(['downtown', 'downtown', 'residential', 'residential', 'ruins', 'church']);
  });

  allBlocks.forEach((blk) => {
    const cx = (blk.xMin + blk.xMax) / 2;
    const cz = (blk.zMin + blk.zMax) / 2;
    const w = blk.xMax - blk.xMin;
    const d = blk.zMax - blk.zMin;
    const isInner = blk.xi >= 1 && blk.xi <= 4 && blk.zi >= 1 && blk.zi <= 4;

    if (blk.role !== 'park') {
      push('sidewalk_rect', cx, cz, 0, { w, d, variant: isInner ? 1 : 0 });
    }

    const slots = [
      { x: cx - 9, z: cz - 9, rot: pick([Math.PI, -Math.PI / 2]) },
      { x: cx + 9, z: cz - 9, rot: pick([Math.PI, Math.PI / 2]) },
      { x: cx - 9, z: cz + 9, rot: pick([0, -Math.PI / 2]) },
      { x: cx + 9, z: cz + 9, rot: pick([0, Math.PI / 2]) },
    ];

    if (blk.role === 'hospital') {
      push('hospital', cx - 8, cz - 9, Math.PI);
      push('van_white', cx + 11, cz - 13, Math.PI / 2);
      push('building_apt', cx + 9, cz + 9, 0, { floors: 3, variant: 1 });
      push('corner_shop', cx - 9, cz + 9, 0, { variant: 0 });
      push('building_office', cx + 9, cz - 9, Math.PI, { floors: 3 });
      push('fire_barrel', cx + 14, cz + 14, 0);
    } else if (blk.role === 'police') {
      push('police_station', cx - 8, cz + 6, 0);
      push('car_police', cx + 13, cz + 4, 0);
      push('watchtower', cx + 10, cz + 10, 0);
      push('house_2', cx - 9, cz - 9, Math.PI, { variant: 2 });
      push('building_apt', cx + 9, cz - 9, Math.PI, { floors: 3, variant: 0 });
    } else if (blk.role === 'market') {
      push('supermarket', cx + 8, cz - 9, Math.PI);
      push('building_office', cx - 9, cz - 9, -Math.PI / 2, { floors: 4 });
      push('corner_shop', cx - 9, cz + 9, 0, { variant: 1 });
      push('building_apt', cx + 9, cz + 9, 0, { floors: 3, variant: 2 });
      push('loot_crate', cx + 1, cz + 1, 0);
    } else if (blk.role === 'gas') {
      push('gas_station', cx - 8, cz - 9, Math.PI);
      push('car_red', cx + 10, cz - 9, Math.PI / 2);
      push('building_apt', cx + 9, cz + 9, 0, { floors: 3, variant: 0 });
      push('corner_shop', cx + 9, cz - 9, Math.PI, { variant: 0 });
    } else if (blk.role === 'military') {
      push('military_camp', cx - 7, cz + 8, 0);
      push('watchtower', cx + 10, cz - 9, 0);
      push('house_ruined', cx - 9, cz - 9, Math.PI);
      push('fire_barrel', cx + 11, cz + 9, 0);
    } else if (blk.role === 'construction') {
      push('construction_site', cx - 8, cz - 9, Math.PI);
      push('metro_entrance', cx + 9, cz + 9, 0);
      push('building_apt', cx - 9, cz + 9, 0, { floors: 3, variant: 1 });
      push('dumpster', cx + 11, cz - 9, 0);
    } else if (blk.role === 'church') {
      push('church', cx - 7, cz - 2, -Math.PI / 2);
      push('house_2', cx + 9, cz - 9, Math.PI, { variant: 1 });
      push('building_apt', cx + 9, cz + 9, 0, { floors: 3, variant: 3 });
      push('tree_oak', cx + 12, cz + 1, 0);
    } else if (blk.role === 'park') {
      push('bench', cx, cz - 9, 0);
      push('bench', cx, cz + 9, Math.PI);
      push('bench', cx - 9, cz, Math.PI / 2);
      push('planter', cx, cz, 0);
      push('tree_oak', cx - 10, cz - 10, 0);
      push('tree_pine', cx + 10, cz - 10, 0);
      push('tree_oak', cx - 10, cz + 10, 0);
      push('tree_pine', cx + 10, cz + 10, 0);
      push('bush', cx - 5, cz + 5, 0);
      push('bush', cx + 5, cz - 5, 0);
      push('street_lamp', cx + 12, cz, -Math.PI / 2);
    } else if (blk.role === 'downtown') {
      slots.forEach((s, si) => {
        const bType: MapItemType = si <= 1 ? 'skyscraper' : pick(['skyscraper', 'building_office', 'building_apt', 'corner_shop']);
        push(bType, s.x, s.z, s.rot, {
          floors: bType === 'skyscraper' ? 5 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 2),
          variant: Math.floor(Math.random() * 5),
        });
      });
    } else if (blk.role === 'ruins') {
      slots.forEach((s) => {
        const rType: MapItemType = pick(['house_ruined', 'skyscraper', 'watchtower', 'house_ruined']);
        push(rType, s.x, s.z, s.rot, { floors: 5, variant: 1 });
      });
      push('fire_barrel', cx, cz, 0);
      push('tree_dead', cx + 4, cz - 4, 0);
    } else {
      slots.forEach((s) => {
        const hType: MapItemType = pick(['house_1', 'house_2', 'house_ruined', 'corner_shop', 'building_apt']);
        push(hType, s.x, s.z, s.rot, { floors: 3, variant: Math.floor(Math.random() * 5) });
      });
      push(pick(['tree_oak', 'tree_pine']), cx, cz, 0);
    }
  });

  // Outer Perimeter Belt Sidewalks at ±154
  blockRanges.forEach(([xMin, xMax]) => {
    push('sidewalk_rect', (xMin + xMax) / 2, -154, 0, { w: xMax - xMin, d: 16, variant: 0 });
    push('sidewalk_rect', (xMin + xMax) / 2, 154, 0, { w: xMax - xMin, d: 16, variant: 0 });
  });
  blockRanges.forEach(([zMin, zMax]) => {
    push('sidewalk_rect', -154, (zMin + zMax) / 2, 0, { w: 16, d: zMax - zMin, variant: 0 });
    push('sidewalk_rect', 154, (zMin + zMax) / 2, 0, { w: 16, d: zMax - zMin, variant: 0 });
  });

  // 4. Abandoned Vehicles, Wrecks, Heli Crash, Bus Stops & Sandbag Barricades
  const heliSpot = pick([[-48, -72], [48, 72], [-72, 48], [96, -96]]);
  push('crashed_heli', heliSpot[0], heliSpot[1], rand(-0.7, 0.7));

  [
    [0, 26, 0.2],
    [48, -16, Math.PI / 2 - 0.15],
    [-26, -48, 0.15],
    [96, 24, 0.1],
  ].forEach(([wx, wz, wr]) => push('wreck_pile', wx, wz, wr));

  [
    [8.2, -26, -Math.PI / 2],
    [-8.2, 26, Math.PI / 2],
    [26, 8.2, Math.PI],
    [-26, -8.2, 0],
  ].forEach(([bx, bz, br]) => push('bus_stop', bx, bz, br));

  [
    [11, 11, Math.PI],
    [-11, -11, 0],
  ].forEach(([nx, nz, nr]) => push('newsstand', nx, nz, nr));

  [
    [-3.5, 40, 0],
    [3.5, 40, 0],
    [40, -3.5, Math.PI / 2],
    [-40, 3.5, Math.PI / 2],
  ].forEach(([sx, sz, sr]) => push('sandbag_wall', sx, sz, sr));

  const vehiclePool: MapItemType[] = ['car_red', 'car_yellow', 'car_blue', 'car_silver', 'car_police', 'van_white', 'school_bus'];
  for (let i = 0; i < 24; i++) {
    const onNS = Math.random() > 0.5;
    const roadCenter = pick([-96, -48, 0, 48, 96]);
    const posAlong = pick([-120, -84, -62, -34, -22, 20, 34, 62, 74, 120]);
    const laneOffset = rand(-3.5, 3.5);
    const vx = onNS ? roadCenter + laneOffset : posAlong;
    const vz = onNS ? posAlong : roadCenter + laneOffset;
    if (Math.hypot(vx, vz) < 16) continue;
    const vType = pick(vehiclePool);
    const vRot = (onNS ? 0 : Math.PI / 2) + rand(-0.22, 0.22) + (Math.random() > 0.5 ? Math.PI : 0);
    push(vType, Math.round(vx * 2) / 2, Math.round(vz * 2) / 2, vRot);
  }

  for (let i = 0; i < 10; i++) {
    const onNS = Math.random() > 0.5;
    const rc = pick([-96, -48, 0, 48, 96]);
    const al = pick([-84, -36, -28, 28, 36, 84]);
    push('barrier', onNS ? rc + rand(-2.5, 2.5) : al, onNS ? al : rc + rand(-2.5, 2.5), onNS ? 0 : Math.PI / 2);
  }

  // 5. Outer Perimeter Trees & Manholes
  [
    [2.5, -24],
    [-2.5, 24],
    [24, 2.5],
    [-24, -2.5],
  ].forEach(([mx, mz]) => push('manhole', mx, mz, 0));

  for (let i = 0; i < 24; i++) {
    const edge = Math.floor(Math.random() * 4);
    const along = rand(-172, 172);
    const depth = rand(158, 178);
    const tx = edge === 0 ? along : edge === 1 ? along : edge === 2 ? -depth : depth;
    const tz = edge === 0 ? -depth : edge === 1 ? depth : along;
    if (Math.abs(tx) < 16 || Math.abs(tz) < 16) continue;
    push(pick(['tree_oak', 'tree_pine', 'tree_dead']), Math.round(tx), Math.round(tz), 0);
  }

  // Outskirts highway approaches, military checkpoints, quarantine zone & forest cabins
  push('asphalt_rect', 0, -166, 0, { w: 12, d: 28, variant: 1 });
  push('asphalt_rect', 0, 166, 0, { w: 12, d: 28, variant: 1 });
  push('asphalt_rect', -166, 0, 0, { w: 28, d: 12, variant: 2 });
  push('asphalt_rect', 166, 0, 0, { w: 28, d: 12, variant: 2 });
  push('military_checkpoint', 0, -165, 0);
  push('military_checkpoint', 0, 165, Math.PI);
  push('military_checkpoint', -165, 0, Math.PI / 2);
  push('military_checkpoint', 165, 0, -Math.PI / 2);
  push('quarantine_zone', 170, -72, -Math.PI / 2);
  [
    [-170, -126, 0.3],
    [-170, 126, 2.7],
    [170, 126, -2.6],
  ].forEach(([cx, cz, rot]) => {
    push('cabin_forest', cx, cz, rot);
    push('campfire', cx + (cx < 0 ? 7 : -7), cz, 0);
  });
  push('campfire', -18, 22, 0);
  for (let i = 0; i < 8; i++) {
    push('explosive_barrel', pick([-4.5, 14, -46, 46, -94, 94]), pick([-32, 32, -62, 62]), 0);
  }

  return items;
}

export function buildPostApocalypticWorld(
  scene: THREE.Scene,
  Materials: MaterialBank,
  isSoftwareGl: boolean,
  mapItems?: PlacedMapItem[]
): WorldBuildResult {
  const items = mapItems ?? getDefaultCityItems();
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

  const CHUNK_SIZE = 85;
  const shadowChunkBatches = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const noShadowChunkBatches = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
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
    [Materials.whiteConcrete, 2.5],
    [Materials.beigeConcrete, 2.5],
    [Materials.grimeConcrete, 2.5],
    [Materials.moss, 2.0],
    [Materials.flowerGrass, 1.6],
    [Materials.roof, 1.6],
    [Materials.slateRoof, 1.8],
    [Materials.dirt, 2.0],
    [Materials.leaves, 2.0],
    [Materials.pineLeaves, 2.0],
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
      if (Math.abs(_chunkCenter.x) > 196 || Math.abs(_chunkCenter.z) > 196) {
        chunkKey = 'sky';
      } else {
        const cx = Math.max(-3, Math.min(3, Math.round(_chunkCenter.x / CHUNK_SIZE)));
        const cz = Math.max(-3, Math.min(3, Math.round(_chunkCenter.z / CHUNK_SIZE)));
        chunkKey = `${cx},${cz}`;
      }
    }
    const map = castShadow ? shadowChunkBatches : noShadowChunkBatches;
    const key = `${chunkKey}|${material.id}`;
    let entry = map.get(key);
    if (!entry) {
      entry = { mat: material, geos: [] };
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

  const weedMatrices: THREE.Matrix4[] = [];
  const weedColors: THREE.Color[] = [];
  const rubbleMatrices: THREE.Matrix4[] = [];
  const rubbleColors: THREE.Color[] = [];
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

  function createLocal(cx: number, cz: number, rotY: number) {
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
      addBlock(wx, ly, wz, w, h, d, mat, solid, castShadow, true, rx, rotY + ry, rz);
    };
    const decal = (lx: number, ly: number, lz: number, w: number, h: number, mat: THREE.Material, localRotY = 0) => {
      const [wx, wz] = toWorld(lx, lz);
      addDecalPlane(wx, ly, wz, w, h, mat, rotY + localRotY);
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
      worldGroup.add(pivot);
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

  function addWeedCluster(cx: number, cz: number, count = 10, radius = 2.0, baseY = 0): void {
    const palette = [0x86ad4c, 0x739c3d, 0x99bd57, 0x8ea644, 0xa8c456];
    for (let i = 0; i < count; i++) {
      const ang = (i * 1.9 + cx * 0.3 + cz * 0.17) % (Math.PI * 2);
      const dist = ((i * 0.37) % 1) * radius;
      const scaleY = 0.72 + ((i * 0.29) % 0.65);
      const scaleXZ = 0.8 + ((i * 0.23) % 0.5);
      dummy.position.set(cx + Math.cos(ang) * dist, baseY + (0.76 * scaleY) / 2 - 0.04, cz + Math.sin(ang) * dist);
      dummy.rotation.set(0.05 * Math.sin(i), i * 0.85, 0.05 * Math.cos(i));
      dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      dummy.updateMatrix();
      weedMatrices.push(dummy.matrix.clone());
      weedColors.push(new THREE.Color(palette[i % palette.length]));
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
      dummy.position.set(cx + Math.cos(ang) * dist, baseY + sy / 2, cz + Math.sin(ang) * dist);
      dummy.rotation.set(0.1 * Math.sin(i), i * 1.1, 0.1 * Math.cos(i));
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rubbleMatrices.push(dummy.matrix.clone());
      rubbleColors.push(new THREE.Color(palette[i % palette.length]));
    }
  }

  function addOvergrowth(cx: number, cz: number, scale = 1, baseY = 0.04): void {
    addBlock(cx, baseY + 0.04, cz, 2.8 * scale, 0.08, 2.8 * scale, Materials.moss, false, false);
    addWeedCluster(cx, cz, Math.round(9 * scale), 1.7 * scale, baseY + 0.08);
  }

  function addBush(cx: number, cz: number, flowering = false, baseY = 0.06): void {
    const mat = flowering ? Materials.flowerGrass : Materials.leaves;
    addBlock(cx, baseY + 0.55, cz, 1.35, 1.1, 1.35, mat, false, true);
    addBlock(cx + 0.35, baseY + 0.9, cz - 0.2, 0.75, 0.55, 0.75, mat, false, true);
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

  function addChainFenceSegment(cx: number, cz: number, len = 6.0, rotY = 0, height = 2.2): void {
    const loc = createLocal(cx, cz, rotY);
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
    colliders.push({ minX: cx - bw / 2, maxX: cx + bw / 2, minY: 0, maxY: height, minZ: cz - bd / 2, maxZ: cz + bd / 2 });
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
    // Dense sub-steps (stepHeight <= 0.25m) reaching exact landing end with flush top tread
    const smoothSteps = Math.max(steps, Math.ceil(totalHeight / 0.25));
    const stepH = totalHeight / smoothSteps;
    const totalRunX = dirX * steps * 0.66;
    const totalRunZ = dirZ * steps * 0.66;
    const denom = Math.max(1, smoothSteps - 1);
    const stepRunX = totalRunX / denom;
    const stepRunZ = totalRunZ / denom;
    const treadDepth = Math.max(0.52, Math.hypot(stepRunX, stepRunZ) + 0.18);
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
        loc.p(-3.8, yBase + 0.45, -3.4, 1.3, 0.9, 1.3, Materials.crate, true, true);
        loc.p(-1.8, yBase + 0.45, 3.6, 1.2, 0.9, 1.4, Materials.crate, true, true);
      }

      if (f < 3) {
        if (f % 2 === 0) {
          loc.p(-1.58, nextY - 0.15, 0, 9.84, 0.3, 12.24, Materials.grimeConcrete, true, true);
          loc.p(4.68, nextY - 0.15, 4.46, 2.92, 0.3, 3.32, Materials.grimeConcrete, true, true);
          loc.p(4.68, nextY - 0.15, -4.36, 2.92, 0.3, 3.52, Materials.grimeConcrete, true, true);
          buildStaircaseRotated(cx, cz, rotY, 4.6, yBase, -2.4, 8, 0, 0.98, 2.0, Materials.darkWood, floorH);
        } else {
          loc.p(1.58, nextY - 0.15, 0, 9.84, 0.3, 12.24, Materials.grimeConcrete, true, true);
          loc.p(-4.68, nextY - 0.15, -4.46, 2.92, 0.3, 3.32, Materials.grimeConcrete, true, true);
          loc.p(-4.68, nextY - 0.15, 4.36, 2.92, 0.3, 3.52, Materials.grimeConcrete, true, true);
          buildStaircaseRotated(cx, cz, rotY, -4.6, yBase, 2.4, 8, 0, -0.98, 2.0, Materials.darkWood, floorH);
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
      loc.p(2.1, yBase + partH / 2, 0, 1.6, partH, 0.45, Materials.stuccoBeige, true, false);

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
      loc.p(-1.5, slabY, 0, 9.36, 0.3, d - 1.66, floorMat, true, true);
      loc.p(4.68, slabY, -3.9, 2.98, 0.3, 2.52, floorMat, true, true);
      loc.p(4.68, slabY, 4.0, 2.98, 0.3, 2.32, floorMat, true, true);
      buildStaircaseRotated(cx, cz, rotY, 4.6, yBase, -2.35, 8, 0, 1.0, 2.1, Materials.wood, floorH);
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
          const [sx, sz] = loc.toWorld(1.2, -3.4);
          addDetailedSofa(sx, yBase, sz, rotY);
          const [ctx, ctz] = loc.toWorld(0.4, 0.8);
          addCoffeeTableAndRug(ctx, yBase, ctz, rotY);
        }
        const [tx, tz] = loc.toWorld(-halfW + 2.0, halfD - 1.4);
        addDetailedCabinetTv(tx, yBase, tz, rotY + Math.PI);
      }

      if (twoStory && f === 0) {
        const slabY = yBase + wallH - 0.15;
        loc.p(-0.98, slabY, 0, 5.96, 0.3, depth - 2.08, Materials.parquetFloor, true, true);
        loc.p(3.0, slabY, -(halfD - 2.0), 1.96, 0.3, 1.9, Materials.parquetFloor, true, true);
        loc.p(3.0, slabY, halfD - 1.9, 1.96, 0.3, 1.7, Materials.parquetFloor, true, true);
        buildStaircaseRotated(cx, cz, rotY, 3.1, yBase, -1.7, 7, 0, 0.86, 1.6, Materials.wood, wallH);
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
      // Locked Pharmacy Room (right back, clear of staircase at x=5.0)
      loc.p(0.2, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.whiteConcrete, true, true);
      loc.p(3.2, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.whiteConcrete, true, true);
      loc.p(0.65, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.whiteConcrete, true, true);
      loc.p(2.75, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.whiteConcrete, true, true);
      loc.p(1.7, 3.6, -1.6, 1.8, 1.2, 0.4, Materials.redMetal, true, true);
      addInteractiveDoor(cx, cz, rotY, 1.7, 0.28, -1.6, 1.6, 2.7, 0.24, Materials.steelSafe, 'Farmácia Trancada', 'hospital');
      loc.decal(1.7, 2.3, -1.36, 1.6, 0.78, Materials.graffitiArmory, 0);
      addInteractiveSafe(cx, cz, rotY, 1.7, 0.28, -4.1, ['medkit', 'grenade', 'medkit']);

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

    loc.p(-1.6, 4.52, 0, 10.8, 0.4, d, Materials.slateRoof, true, true);
    loc.p(5.4, 4.52, -4.3, 3.2, 0.4, 3.4, Materials.slateRoof, true, true);
    loc.p(5.4, 4.52, 3.8, 3.2, 0.4, 4.4, Materials.slateRoof, true, true);
    buildStaircaseRotated(cx, cz, rotY, 5.0, 0.28, -2.4, 7, 0, 0.86, 1.8, Materials.metal, 4.44);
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
    loc.p(-3.26, h, -1.9, 1.72, 0.35, 1.8, Materials.wood, true, true);
    buildStaircaseRotated(cx, cz, rotY, -3.26, 0, 3.8, 10, 0, -0.72, 1.5, Materials.wood, h + 0.175);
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
    const loc = createLocal(x, z, rotY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const cw = 2.2 * c + 4.2 * s;
    const cd = 2.2 * s + 4.2 * c;
    colliders.push({ minX: x - cw / 2, maxX: x + cw / 2, minY: 0, maxY: 1.55, minZ: z - cd / 2, maxZ: z + cd / 2 });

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

    // Hinged openable rear trunk lid with loot chance
    const trunkHinge = loc.toWorld(0, -1.32);
    const trunkPivot = new THREE.Group();
    trunkPivot.rotation.order = 'YXZ';
    trunkPivot.position.set(trunkHinge[0], 1.01, trunkHinge[1]);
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
      y: 0.9,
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

    if (hashPos(x, z) > 0.65) {
      alarmZones.push({ x, y: 0.7, z, radius: 5.2, label: 'Alarme do Carro', triggered: false });
    }
    addWeedCluster(x, z, 5, 2.1, 0.04);
  }

  function buildVoxelVan(x: number, z: number, bodyMat: THREE.Material, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const vw = 2.4 * c + 5.2 * s;
    const vd = 2.4 * s + 5.2 * c;
    colliders.push({ minX: x - vw / 2, maxX: x + vw / 2, minY: 0, maxY: 2.1, minZ: z - vd / 2, maxZ: z + vd / 2 });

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
    hatchPivot.position.set(hatchHinge[0], 1.92, hatchHinge[1]);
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
      y: 1.0,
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

    addWeedCluster(x, z, 5, 2.4, 0.04);
  }

  function buildVoxelTree(x: number, z: number, type: 'oak' | 'pine' | 'dead' = 'oak'): void {
    if (type === 'dead') {
      addBlock(x, 2.2, z, 0.75, 4.4, 0.75, Materials.log, true, true);
      addBlock(x + 1.1, 3.6, z, 1.8, 0.35, 0.35, Materials.log, false, true);
    } else if (type === 'pine') {
      addBlock(x, 2.5, z, 0.9, 5, 0.9, Materials.log, true, true);
      addBlock(x, 4.5, z, 5, 1.5, 5, Materials.pineLeaves, false, true);
      addBlock(x, 6.0, z, 3.6, 1.5, 3.6, Materials.pineLeaves, false, true);
      addBlock(x, 7.5, z, 2.2, 1.5, 2.2, Materials.pineLeaves, false, true);
    } else {
      addBlock(x, 2.0, z, 1, 4, 1, Materials.log, true, true);
      addBlock(x, 4.6, z, 5, 2.2, 5, Materials.leaves, false, true);
      addBlock(x, 6.2, z, 3, 1.2, 3, Materials.leaves, false, true);
    }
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
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'house', 'Cabana da Floresta');

    loc.p(0, 0.16, 0, w + 1.2, 0.24, d + 2.2, Materials.wood, true, false);
    loc.p(0, 1.9, -d / 2 + 0.4, w, 3.4, 0.7, Materials.log, true, true);
    loc.p(-w / 2 + 0.4, 1.9, 0, 0.7, 3.4, d - 0.8, Materials.log, true, true);
    loc.p(w / 2 - 0.4, 1.9, 0, 0.7, 3.4, d - 0.8, Materials.log, true, true);
    loc.p(-2.5, 1.9, d / 2 - 0.4, 3.0, 3.4, 0.7, Materials.log, true, true);
    loc.p(2.5, 1.9, d / 2 - 0.4, 3.0, 3.4, 0.7, Materials.log, true, true);
    loc.p(0, 3.25, d / 2 - 0.4, 2.2, 0.7, 0.7, Materials.log, true, true);
    addInteractiveDoor(cx, cz, rotY, 0, 0.28, d / 2 - 0.4, 1.85, 2.55, 0.22, Materials.darkWood, 'Porta da Cabana');

    // Gable roof & stone chimney
    loc.p(0, 3.9, 0.4, w + 1.2, 0.45, d + 2.2, Materials.roof, true, true);
    loc.p(0, 4.45, 0, w - 1.8, 0.6, d + 1.2, Materials.roof, false, true);
    loc.p(-2.6, 3.4, -2.6, 1.2, 5.2, 1.2, Materials.stone, true, true);
    loc.decal(2.3, 2.1, d / 2 + 0.04, 2.0, 0.95, Materials.graffitiShelter, 0);

    // Interior furniture + safe + hunting rifle
    const [bx, bz] = loc.toWorld(-2.0, -1.8);
    addDetailedBed(bx, 0.28, bz, rotY);
    const [dx, dz] = loc.toWorld(1.8, -1.8);
    addDetailedDiningSet(dx, 0.28, dz, rotY);
    addInteractiveSafe(cx, cz, rotY, 2.2, 0.28, 1.8, ['ammo', 'medkit', 'grenade']);
    const [rx, rz] = loc.toWorld(-2.2, 1.8);
    addWeaponPickup(rx, 0.35, rz, 'rifle', 'Rifle de Caça');

    const [lx1, lz1] = loc.toWorld(0, 0);
    lootSpawns.push(
      { x: lx1, y: 0.35, z: lz1, type: 'food' },
      { x: rx, y: 0.35, z: rz, type: 'water' }
    );
  }

  function buildMilitaryCheckpoint(cx: number, cz: number, rotY = 0): void {
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(12, 8, 'military', 'Bloqueio Militar');

    // Sandbag barricades framing single chokepoint lane
    const [s1x, s1z] = loc.toWorld(-3.6, 1.2);
    addSandbagWall(s1x, s1z, rotY, 0.04);
    const [s2x, s2z] = loc.toWorld(3.6, -1.2);
    addSandbagWall(s2x, s2z, rotY, 0.04);
    loc.p(-3.5, 0.55, -1.2, 2.2, 1.1, 0.75, Materials.barrierStripe, true, true);
    loc.p(3.5, 0.55, 1.2, 2.2, 1.1, 0.75, Materials.barrierStripe, true, true);

    // Guard booth on side
    loc.p(-5.2, 1.4, 0, 2.6, 2.6, 2.8, Materials.oliveCanvas, true, true);
    loc.p(-5.2, 2.85, 0, 3.0, 0.35, 3.2, Materials.corrugatedMetal, false, true);
    addBlock(cx, 0.12, cz, 0.18, 0.18, 0.18, Materials.metal, false, false);
    const [bx, bz] = loc.toWorld(4.8, 0);
    addExplosiveBarrel(bx, bz, 0.04);
    const [lx, lz] = loc.toWorld(-5.0, 1.8);
    lootSpawns.push({ x: lx, y: 0.2, z: lz, type: 'ammo' });
  }

  function buildQuarantineZone(cx: number, cz: number, rotY = 0): void {
    const w = 18;
    const d = 16;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'military', 'Zona de Quarentena');

    loc.p(0, 0.14, 0, w, 0.18, d, Materials.grimeConcrete, true, false);
    // Biohazard perimeter chain fencing leaving front center entry open
    const [fn1x, fn1z] = loc.toWorld(0, -d / 2);
    addChainFenceSegment(fn1x, fn1z, w - 0.6, rotY, 2.4);
    const [fwx, fwz] = loc.toWorld(-w / 2, 0);
    addChainFenceSegment(fwx, fwz, d - 0.6, rotY + Math.PI / 2, 2.4);
    const [fex, fez] = loc.toWorld(w / 2, 0);
    addChainFenceSegment(fex, fez, d - 0.6, rotY + Math.PI / 2, 2.4);
    const [fs1x, fs1z] = loc.toWorld(-5.4, d / 2);
    addChainFenceSegment(fs1x, fs1z, 6.2, rotY, 2.4);
    const [fs2x, fs2z] = loc.toWorld(5.4, d / 2);
    addChainFenceSegment(fs2x, fs2z, 6.2, rotY, 2.4);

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
    addInteractiveDoor(cx, cz, rotY, 0, 0.24, -1.7, 2.0, 2.6, 0.24, Materials.steelSafe, 'Bunker Quarentena', 'quarantine');
    addInteractiveSafe(cx, cz, rotY, -1.5, 0.24, -4.6, ['grenade', 'medkit', 'ammo']);
    const [wx, wz] = loc.toWorld(1.5, -4.4);
    addWeaponPickup(wx, 0.3, wz, 'shotgun', 'Escopeta Tática 12G');

    const [fbx, fbz] = loc.toWorld(5.0, 2.2);
    addFireBarrel(fbx, fbz, 0.24);
    const [ebx, ebz] = loc.toWorld(6.2, -1.8);
    addExplosiveBarrel(ebx, ebz, 0.24);

    const [l1x, l1z] = loc.toWorld(0, -3.4);
    const [l2x, l2z] = loc.toWorld(4.8, 4.2);
    lootSpawns.push(
      { x: l1x, y: 0.3, z: l1z, type: 'medkit' },
      { x: l2x, y: 0.3, z: l2z, type: 'grenade' }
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

  // ==================== GROUND (420x420 WITH METRO STAIRWELL CUTOUTS), CLIFFS & SKYLINE ====================
  addRectWithCutouts(-210, 210, -210, 210, metroCutouts, (rx0, rx1, rz0, rz1) => {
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
    const gMesh = new THREE.Mesh(gGeo, Materials.grassGround);
    gMesh.position.set((rx0 + rx1) * 0.5, -0.5, (rz0 + rz1) * 0.5);
    gMesh.receiveShadow = true;
    worldGroup.add(gMesh);
  });

  // Build connected underground metro corridors for aligned station pairs
  connectedMetroPairs.forEach((pair) => buildConnectedMetroTunnel(pair));

  for (let i = -190; i <= 190; i += 6) {
    const h1 = 6 + (Math.abs(i * 7) % 5);
    const h2 = 6 + (Math.abs(i * 11) % 5);
    addBlock(i, h1 / 2, -191, 6.2, h1, 3, Materials.stone, true, false);
    addBlock(i, h1 + 0.5, -191, 6.2, 1, 3, Materials.grassBlock, false, false);
    addBlock(i, h2 / 2, 191, 6.2, h2, 3, Materials.stone, true, false);
    addBlock(i, h2 + 0.5, 191, 6.2, 1, 3, Materials.grassBlock, false, false);
    addBlock(-191, h2 / 2, i, 3, h2, 6.2, Materials.stone, true, false);
    addBlock(-191, h2 + 0.5, i, 3, 1, 6.2, Materials.grassBlock, false, false);
    addBlock(191, h1 / 2, i, 3, h1, 6.2, Materials.stone, true, false);
    addBlock(191, h1 + 0.5, i, 3, 1, 6.2, Materials.grassBlock, false, false);
  }

  // Distant Urban Skyline Backdrop beyond perimeter cliffs (zero physics / shadow cost)
  const skylineMats = [Materials.grimeConcrete, Materials.mossyStoneBrick, Materials.slateRoof, Materials.officePanel];
  for (let side = 0; side < 4; side++) {
    for (let k = -224; k <= 224; k += 24) {
      const seed = Math.abs(k * 13 + side * 37);
      const dist = 208 + (seed % 34);
      const bx = side < 2 ? k : side === 2 ? -dist : dist;
      const bz = side === 0 ? -dist : side === 1 ? dist : k;
      const bw = 12 + (seed % 9);
      const bd = 12 + ((seed >> 2) % 9);
      const bh = 22 + (seed % 26);
      const mat = skylineMats[seed % skylineMats.length];
      addBlock(bx, bh / 2, bz, bw, bh, bd, mat, false, false);
      if (seed % 3 === 0) {
        addBlock(bx, bh + 3.2, bz, bw * 0.45, 6.4, bd * 0.45, Materials.mossyStoneBrick, false, false);
        addBlock(bx, bh + 8.0, bz, 0.4, 4.0, 0.4, Materials.rust, false, false);
        addBlock(bx, bh + 10.2, bz, 0.5, 0.5, 0.5, Materials.redNeonGlow, false, false);
      } else if (seed % 5 === 0) {
        // Distant silhouette crane
        addBlock(bx, bh + 6.5, bz, 1.2, 13, 1.2, Materials.yellowMetal, false, false);
        addBlock(bx + 5, bh + 12, bz, 14, 1.0, 1.0, Materials.yellowMetal, false, false);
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

    itemHitBoxes.push({
      id: item.id,
      type: item.type,
      x: item.x,
      y: Math.max(0.15, h / 2),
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
        if (item.variant === 1) {
          for (let z = item.z - d / 2 + 2; z <= item.z + d / 2 - 2; z += 4) {
            if (
              Math.abs(z) >= 17 &&
              Math.abs(Math.abs(z) - 48) >= 9 &&
              Math.abs(Math.abs(z) - 96) >= 8 &&
              Math.abs(Math.abs(z) - 141.5) >= 8
            ) {
              addBlock(item.x, 0.050, z, 0.34, 0.016, 2.1, Materials.roadStripe, false, false);
            }
          }
          for (let z = item.z - d / 2 + 6; z <= item.z + d / 2 - 6; z += 18) {
            if (
              Math.abs(z) >= 16 &&
              Math.abs(Math.abs(z) - 48) >= 8 &&
              Math.abs(Math.abs(z) - 96) >= 8 &&
              Math.abs(Math.abs(z) - 141.5) >= 8
            ) {
              const side = (Math.abs(Math.round(z)) % 36 === 0) ? -1 : 1;
              addWeedCluster(item.x + side * (w / 2 - 0.8), z, 4, 1.3, 0.04);
              addRubblePatch(item.x - side * (w / 2 - 1.2), z + 5, 3, 0.65, 0.04);
            }
          }
        } else if (item.variant === 2) {
          for (let x = item.x - w / 2 + 2; x <= item.x + w / 2 - 2; x += 4) {
            if (
              Math.abs(x) >= 17 &&
              Math.abs(Math.abs(x) - 48) >= 9 &&
              Math.abs(Math.abs(x) - 96) >= 8 &&
              Math.abs(Math.abs(x) - 141.5) >= 8
            ) {
              addBlock(x, 0.050, item.z, 2.1, 0.016, 0.34, Materials.roadStripe, false, false);
            }
          }
          for (let x = item.x - w / 2 + 6; x <= item.x + w / 2 - 6; x += 18) {
            if (
              Math.abs(x) >= 16 &&
              Math.abs(Math.abs(x) - 48) >= 8 &&
              Math.abs(Math.abs(x) - 96) >= 8 &&
              Math.abs(Math.abs(x) - 141.5) >= 8
            ) {
              const side = (Math.abs(Math.round(x)) % 36 === 0) ? -1 : 1;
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
      case 'traffic_light':
        addTrafficLight(item.x, item.z, item.rotY);
        break;
      case 'barrier':
        addBlock(item.x, 0.55, item.z, 2.2, 1.1, 0.75, Materials.barrierStripe, true, true, true, 0, item.rotY, 0);
        break;
      case 'sandbag_wall':
        addSandbagWall(item.x, item.z, item.rotY, 0.04);
        break;
      case 'chain_fence':
        addChainFenceSegment(item.x, item.z, 6.0, item.rotY, 2.2);
        break;
      case 'tree_oak':
        buildVoxelTree(item.x, item.z, 'oak');
        break;
      case 'tree_pine':
        buildVoxelTree(item.x, item.z, 'pine');
        break;
      case 'tree_dead':
        buildVoxelTree(item.x, item.z, 'dead');
        break;
      case 'bush':
        addBush(item.x, item.z, idx % 2 === 0, 0.04);
        break;
      case 'planter':
        addPlanterBox(item.x, item.z, true);
        break;
      case 'bench':
        addBench(item.x, item.z, item.rotY, 0.04);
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
        addTrashBin(item.x, item.z, 0.04);
        break;
      case 'dumpster':
        addDumpster(item.x, item.z, item.rotY, 0.04);
        break;
      case 'hydrant':
        addHydrant(item.x, item.z, 0.04);
        break;
      case 'fire_barrel':
        addFireBarrel(item.x, item.z, 0);
        break;
      case 'explosive_barrel':
        addExplosiveBarrel(item.x, item.z, 0);
        break;
      case 'campfire':
        addCampfire(item.x, item.z, 0);
        break;
      case 'loot_crate': {
        addBlock(item.x, 0.5, item.z, 0.95, 0.95, 0.95, Materials.crate, true, true);
        const lootCycle: LootType[] = ['ammo', 'medkit', 'food', 'water', 'scrap', 'grenade'];
        lootSpawns.push({ x: item.x, y: 1.0, z: item.z, type: lootCycle[idx % lootCycle.length] });
        break;
      }
    }
  });

  // ==================== FINALIZE SPATIAL CHUNKED BATCHES & INSTANCES ====================
  shadowChunkBatches.forEach(({ mat, geos }) => {
    const merged = mergeGeometries(geos, false);
    if (merged) {
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      worldGroup.add(mesh);
    }
    geos.forEach((g) => g.dispose());
  });

  noShadowChunkBatches.forEach(({ mat, geos }) => {
    const merged = mergeGeometries(geos, false);
    if (merged) {
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      worldGroup.add(mesh);
    }
    geos.forEach((g) => g.dispose());
  });

  if (weedMatrices.length > 0) {
    const weedPlaneA = new THREE.PlaneGeometry(0.95, 0.76);
    weedPlaneA.rotateY(Math.PI / 4);
    const weedPlaneB = new THREE.PlaneGeometry(0.95, 0.76);
    weedPlaneB.rotateY(-Math.PI / 4);
    const weedGeo = mergeGeometries([weedPlaneA, weedPlaneB], false) ?? weedPlaneA;
    weedPlaneA.dispose();
    weedPlaneB.dispose();
    // Create a local material instance sharing only the cached texture so rebuildWorld disposal leaves MaterialBank intact
    const weedMat = new THREE.MeshStandardMaterial({
      map: Materials.weedTuft.map,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.94,
      envMapIntensity: 0.04,
    });
    const weedInst = new THREE.InstancedMesh(weedGeo, weedMat, weedMatrices.length);
    for (let i = 0; i < weedMatrices.length; i++) {
      weedInst.setMatrixAt(i, weedMatrices[i]);
      weedInst.setColorAt(i, weedColors[i]);
    }
    weedInst.instanceMatrix.needsUpdate = true;
    if (weedInst.instanceColor) weedInst.instanceColor.needsUpdate = true;
    weedInst.computeBoundingSphere();
    weedInst.receiveShadow = true;
    weedInst.userData.ignoreBullet = true;
    worldGroup.add(weedInst);
  }

  if (rubbleMatrices.length > 0) {
    const rubGeo = new THREE.BoxGeometry(1, 1, 1);
    const rubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
    const rubInst = new THREE.InstancedMesh(rubGeo, rubMat, rubbleMatrices.length);
    for (let i = 0; i < rubbleMatrices.length; i++) {
      rubInst.setMatrixAt(i, rubbleMatrices[i]);
      rubInst.setColorAt(i, rubbleColors[i]);
    }
    rubInst.instanceMatrix.needsUpdate = true;
    if (rubInst.instanceColor) rubInst.instanceColor.needsUpdate = true;
    rubInst.computeBoundingSphere();
    rubInst.receiveShadow = true;
    worldGroup.add(rubInst);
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
  };
}
