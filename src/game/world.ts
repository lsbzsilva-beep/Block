import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaterialBank } from './textures';
import {
  MAP_CATALOG,
  type AABB,
  type LightSourceAnchor,
  type LootType,
  type MapItemType,
  type MinimapBuilding,
  type MinimapRoad,
  type PlacedMapItem,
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
  lightAnchors: LightSourceAnchor[];
  beaconLight: THREE.Mesh | null;
  minimapBuildings: MinimapBuilding[];
  minimapRoads: MinimapRoad[];
  lootSpawns: LootSpawnPoint[];
  workbenchPos: THREE.Vector3;
  itemHitBoxes: ItemHitBox[];
  smokeAnchors: SmokeAnchor[];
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

  // 2. Seamless 5x5 Planned Road Grid (intersections + segments)
  const xBands: Array<[number, number]> = [
    [-100.5, -91.5],
    [-53, -43],
    [-6, 6],
    [43, 53],
    [91.5, 100.5],
  ];
  const zBands: Array<[number, number]> = [
    [-100.5, -91.5],
    [-53, -43],
    [-6, 6],
    [43, 53],
    [91.5, 100.5],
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
    [-125, -100.5],
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
    [100.5, 125],
  ];
  xBands.forEach(([x0, x1], xi) => {
    intervals.forEach(([z0, z1], zi) => {
      if ((xi === 0 || xi === 4) && (zi === 0 || zi === 5)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: xi >= 1 && xi <= 3 ? 1 : 0, // N-S dashed stripes
      });
    });
  });
  zBands.forEach(([z0, z1], zi) => {
    intervals.forEach(([x0, x1], xi) => {
      if ((zi === 0 || zi === 4) && (xi === 0 || xi === 5)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: zi >= 1 && zi <= 3 ? 2 : 0, // E-W dashed stripes
      });
    });
  });

  // 3. 16 City Block Sidewalk Bases + Outer Perimeter Belt Sidewalk Strips
  const xRanges: Array<[number, number]> = [
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
  ];
  const zRanges: Array<[number, number]> = [
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
  ];
  xRanges.forEach(([xMin, xMax], xi) => {
    zRanges.forEach(([zMin, zMax], zi) => {
      const isInner = (xi === 1 || xi === 2) && (zi === 1 || zi === 2);
      push('sidewalk_rect', (xMin + xMax) / 2, (zMin + zMax) / 2, 0, {
        w: xMax - xMin,
        d: zMax - zMin,
        variant: isInner ? 1 : 0,
      });
    });
  });

  // Outer Perimeter Belt Sidewalks (framing the ±96 ring road on all 4 sides)
  xRanges.forEach(([xMin, xMax]) => {
    push('sidewalk_rect', (xMin + xMax) / 2, -111.5, 0, { w: xMax - xMin, d: 22, variant: 0 });
    push('sidewalk_rect', (xMin + xMax) / 2, 111.5, 0, { w: xMax - xMin, d: 22, variant: 0 });
  });
  zRanges.forEach(([zMin, zMax]) => {
    push('sidewalk_rect', -111.5, (zMin + zMax) / 2, 0, { w: 22, d: zMax - zMin, variant: 0 });
    push('sidewalk_rect', 111.5, (zMin + zMax) / 2, 0, { w: 22, d: zMax - zMin, variant: 0 });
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
  ].forEach(([mx, mz]) => push('manhole', mx, mz, 0));

  // 5. Highway Overpass spanning the North Avenue & Skyline Ferris Wheel
  push('overpass', 0, -48, 0);
  push('ferris_wheel', -72, -112, 0);

  // 6. Inner Core Districts (All doors oriented outward toward fronting avenues)
  // NE Inner Block: Biohazard Ruined Skyscraper & Civic District
  push('corner_shop', 15, -34, Math.PI, { variant: 0 });
  push('building_apt', 34, -34, Math.PI, { floors: 4, variant: 0 });
  push('skyscraper', 15, -17, -Math.PI / 2, { floors: 6, variant: 1 });
  push('supermarket', 34, -14, 0);

  // NW Inner Block: Mossy Ruined Skyscraper & Financial District
  push('skyscraper', -34, -34, Math.PI, { floors: 5, variant: 1 });
  push('building_office', -15, -34, Math.PI, { floors: 4 });
  push('building_office', -35, -14, 0, { floors: 3 });
  push('skyscraper', -15, -17, Math.PI / 2, { floors: 5, variant: 0 });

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

  // 7. Outer Ring Blocks (4 street-facing buildings per block, clearing Z=-72 Overpass)
  // East Mid Block
  push('corner_shop', 62, -34, Math.PI, { variant: 1 });
  push('building_apt', 82, -34, Math.PI, { floors: 4, variant: 0 });
  push('building_office', 62, -16, -Math.PI / 2, { floors: 4 });
  push('house_2', 82, -14, 0, { variant: 3 });

  // NE Outer Block (Overpass Corridor)
  push('skyscraper', 62, -84, Math.PI, { floors: 5, variant: 0 });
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
  push('building_office', -62, -34, Math.PI, { floors: 3 });
  push('house_2', -82, -14, 0, { variant: 1 });
  push('skyscraper', -62, -17, Math.PI / 2, { floors: 6, variant: 0 });

  // NW Outer Block (Overpass Corridor)
  push('building_office', -82, -84, Math.PI, { floors: 4 });
  push('skyscraper', -62, -84, Math.PI, { floors: 5, variant: 0 });
  push('corner_shop', -82, -60, 0, { variant: 0 });
  push('building_apt', -62, -60, 0, { floors: 3, variant: 2 });

  // SW Mid Block (Police District)
  push('house_2', -82, 13, Math.PI, { variant: 1 });
  push('house_1', -62, 13, Math.PI, { variant: 3 });
  push('building_apt', -82, 34, 0, { floors: 3, variant: 2 });
  push('police_station', -62, 32, Math.PI / 2);

  // North-West Outer Block (Overpass Corridor)
  push('building_apt', -34, -84, Math.PI, { floors: 4, variant: 1 });
  push('building_office', -15, -84, Math.PI, { floors: 4 });
  push('house_2', -35, -60, 0, { variant: 1 });
  push('corner_shop', -22, -60, 0, { variant: 0 });
  push('metro_entrance', -11, -60, 0);

  // North-East Outer Block (Overpass Corridor & Construction)
  push('skyscraper', 15, -84, Math.PI, { floors: 5, variant: 0 });
  push('construction_site', 34, -84, Math.PI);
  push('building_office', 15, -60, 0, { floors: 3 });
  push('building_apt', 34, -60, 0, { floors: 3, variant: 4 });

  // SW Outer Block: Mixed Suburban Corner + Urban Park Square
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

  // South-Central-West Outer Block (Fuel & Metro Hub)
  push('gas_station', -34, 61, Math.PI);
  push('house_1', -14, 60, Math.PI, { variant: 2 });
  push('building_office', -34, 83, 0, { floors: 3 });
  push('metro_entrance', -13, 83, 0);

  // South-Central-East Outer Block (Residential Apartments)
  push('building_apt', 15, 61, Math.PI, { floors: 4, variant: 3 });
  push('house_2', 34, 61, Math.PI, { variant: 4 });
  push('building_apt', 15, 83, 0, { floors: 3, variant: 1 });
  push('house_ruined', 34, 83, 0);

  // South-East Outer Block
  push('corner_shop', 62, 60, Math.PI, { variant: 0 });
  push('building_apt', 82, 61, Math.PI, { floors: 3, variant: 0 });
  push('house_2', 63, 83, 0, { variant: 1 });
  push('building_office', 82, 83, 0, { floors: 4 });

  // 7B. Planned Outer Perimeter Belt Districts (North, South, East, West along ±112)
  // North Suburban & Highway Strip (z = -112, facing South toward Z=-96 Rd)
  push('house_1', -34, -112, 0, { variant: 0 });
  push('house_2', -15, -112, 0, { variant: 2 });
  push('building_apt', 15, -112, 0, { floors: 3, variant: 1 });
  push('gas_station', 34, -112, 0);
  push('house_ruined', 64, -112, 0);
  push('corner_shop', 82, -112, 0, { variant: 1 });

  // South Quarantine Perimeter & Outer Suburbs (z = +112, facing North toward Z=+96 Rd)
  push('building_apt', -82, 112, Math.PI, { floors: 3, variant: 0 });
  push('house_1', -62, 112, Math.PI, { variant: 3 });
  push('house_2', -35, 112, Math.PI, { variant: 0 });
  push('crashed_heli', -20, 112, 0.45);
  push('military_camp', 0, 112, Math.PI);
  push('watchtower', 13, 111, 0);
  push('hospital', 34, 112, Math.PI);
  push('construction_site', 64, 112, Math.PI);
  push('house_ruined', 84, 112, Math.PI);

  // West Outer Belt (x = -112, facing East toward X=-96 Rd)
  push('house_ruined', -112, -80, Math.PI / 2);
  push('building_apt', -112, -62, Math.PI / 2, { floors: 3, variant: 2 });
  push('house_1', -112, -32, Math.PI / 2, { variant: 1 });
  push('house_2', -112, -14, Math.PI / 2, { variant: 3 });
  push('supermarket', -112, 24, Math.PI / 2);
  push('house_1', -112, 64, Math.PI / 2, { variant: 0 });
  push('house_2', -112, 82, Math.PI / 2, { variant: 2 });

  // East Outer Belt (x = +112, facing West toward X=+96 Rd)
  push('building_office', 112, -80, -Math.PI / 2, { floors: 3 });
  push('house_2', 112, -62, -Math.PI / 2, { variant: 1 });
  push('building_apt', 112, -32, -Math.PI / 2, { floors: 4, variant: 0 });
  push('house_1', 112, -14, -Math.PI / 2, { variant: 2 });
  push('corner_shop', 112, 16, -Math.PI / 2, { variant: 0 });
  push('house_2', 112, 34, -Math.PI / 2, { variant: 4 });
  push('military_camp', 112, 72, -Math.PI / 2);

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

  push('traffic_light', -6.6, -6.6, 0);
  push('traffic_light', 6.6, 6.6, Math.PI);
  push('traffic_light', -6.6, -42.5, 0);
  push('traffic_light', 6.6, 42.5, Math.PI);

  [
    [-3.5, 40, 0],
    [3.5, 40, 0],
    [40, -3.5, Math.PI / 2],
    [-40, 3.5, Math.PI / 2],
    [-3.5, 92, 0],
    [3.5, 92, 0],
  ].forEach(([sx, sz, sr]) => push('sandbag_wall', sx, sz, sr));

  [
    [8.2, -26, -Math.PI / 2],
    [-8.2, 26, Math.PI / 2],
    [26, 8.2, Math.PI],
    [-26, -8.2, 0],
    [54.5, -24, -Math.PI / 2],
    [-54.5, 24, Math.PI / 2],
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
  ].forEach(([bx, bz]) => push('barrier', bx, bz, 0));

  // 9. Abandoned Vehicles & Burning Wreck Pile-Ups
  push('wreck_pile', 0, 26, 0.2);
  push('wreck_pile', 48, -14, Math.PI / 2 + 0.1);
  push('wreck_pile', -24, -48, 0.15);
  push('wreck_pile', 24, 48, -0.2);

  push('school_bus', -3.9, -11.5, 0.12);
  push('school_bus', 24, -48, Math.PI / 2);
  push('school_bus', -72, 48, Math.PI / 2);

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
  push('van_white', -3.2, -62, 0);
  push('van_white', -48.5, 16, Math.PI);
  push('van_white', 36, -24, Math.PI / 2);

  // 10. Fire Barrels, Trees & Bushes
  push('fire_barrel', -5.4, 3.8, 0);
  push('fire_barrel', -7.2, -2.5, 0);
  push('fire_barrel', -6.8, -17.5, 0);
  push('fire_barrel', 8.5, 11.5, 0);
  push('fire_barrel', -13.5, 13.5, 0);
  push('fire_barrel', 43, -43, 0);
  push('fire_barrel', -43, 43, 0);
  push('fire_barrel', 5.8, 92, 0);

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
    [-108, -106, 'tree_pine'],
    [108, -106, 'tree_oak'],
    [-108, 106, 'tree_oak'],
    [108, 106, 'tree_pine'],
    [-50, -110, 'tree_dead'],
    [50, 110, 'tree_pine'],
    [-4, -112, 'tree_oak'],
    [50, -112, 'tree_pine'],
  ].forEach(([tx, tz, kind]) => push(kind as MapItemType, tx as number, tz as number, 0));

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

  // 2. Seamless Connected Planned Road Grid (randomly choose full 5x5 or wide cross avenues)
  const useOuterRing = Math.random() > 0.25;
  const xBands: Array<[number, number]> = useOuterRing
    ? [[-100.5, -91.5], [-53, -43], [-6, 6], [43, 53], [91.5, 100.5]]
    : [[-53, -43], [-6, 6], [43, 53]];
  const zBands: Array<[number, number]> = useOuterRing
    ? [[-100.5, -91.5], [-53, -43], [-6, 6], [43, 53], [91.5, 100.5]]
    : [[-53, -43], [-6, 6], [43, 53]];

  const intervals: Array<[number, number]> = useOuterRing
    ? [[-125, -100.5], [-91.5, -53], [-43, -6], [6, 43], [53, 91.5], [100.5, 125]]
    : [[-115, -53], [-43, -6], [6, 43], [53, 115]];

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
      if (useOuterRing && (xi === 0 || xi === 4) && (zi === 0 || zi === 5)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: 1,
      });
    });
  });

  zBands.forEach(([z0, z1], zi) => {
    intervals.forEach(([x0, x1], xi) => {
      if (useOuterRing && (zi === 0 || zi === 4) && (xi === 0 || xi === 5)) return;
      push('asphalt_rect', (x0 + x1) / 2, (z0 + z1) / 2, 0, {
        w: x1 - x0,
        d: z1 - z0,
        variant: 2,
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

  // Optional Overpass & Ferris Wheel
  if (Math.random() > 0.2) {
    const ovPos = pick([-72, 72]);
    push('overpass', 0, ovPos, Math.random() > 0.5 ? 0 : Math.PI / 2);
  }
  const fwSpot = pick([[-72, -112], [72, -112], [-72, 112], [72, 112]]);
  push('ferris_wheel', fwSpot[0], fwSpot[1], 0);

  // 3. Build 16 City Blocks with randomized district assignments
  const blockRanges: Array<[number, number]> = [
    [-91.5, -53],
    [-43, -6],
    [6, 43],
    [53, 91.5],
  ];

  type BlockRole = 'hospital' | 'police' | 'market' | 'church' | 'park' | 'downtown' | 'residential' | 'ruins' | 'gas' | 'military' | 'construction';
  const allBlocks: Array<{ xi: number; zi: number; xMin: number; xMax: number; zMin: number; zMax: number; role: BlockRole }> = [];

  blockRanges.forEach(([xMin, xMax], xi) => {
    blockRanges.forEach(([zMin, zMax], zi) => {
      allBlocks.push({ xi, zi, xMin, xMax, zMin, zMax, role: 'residential' });
    });
  });

  // Shuffle inner blocks first for landmarks so Hospital, Delegacia & Mercado are easy to reach
  const innerIndices = allBlocks
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => (b.xi === 1 || b.xi === 2) && (b.zi === 1 || b.zi === 2))
    .map(({ i }) => i);
  for (let i = innerIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [innerIndices[i], innerIndices[j]] = [innerIndices[j], innerIndices[i]];
  }

  allBlocks[innerIndices[0]].role = 'hospital';
  allBlocks[innerIndices[1]].role = 'police';
  allBlocks[innerIndices[2]].role = 'market';
  allBlocks[innerIndices[3]].role = pick(['church', 'downtown']);

  const outerIndices = allBlocks
    .map((_, i) => i)
    .filter((i) => !innerIndices.includes(i));
  for (let i = outerIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [outerIndices[i], outerIndices[j]] = [outerIndices[j], outerIndices[i]];
  }
  allBlocks[outerIndices[0]].role = 'gas';
  allBlocks[outerIndices[1]].role = 'military';
  allBlocks[outerIndices[2]].role = 'construction';
  allBlocks[outerIndices[3]].role = 'park';

  outerIndices.slice(4).forEach((idx) => {
    allBlocks[idx].role = pick(['residential', 'residential', 'downtown', 'ruins', 'church']);
  });

  allBlocks.forEach((blk) => {
    const cx = (blk.xMin + blk.xMax) / 2;
    const cz = (blk.zMin + blk.zMax) / 2;
    const w = blk.xMax - blk.xMin;
    const d = blk.zMax - blk.zMin;
    const isInner = (blk.xi === 1 || blk.xi === 2) && (blk.zi === 1 || blk.zi === 2);

    if (blk.role !== 'park') {
      push('sidewalk_rect', cx, cz, 0, { w, d, variant: isInner ? 1 : 0 });
    }

    // Helper for 4 street-facing quadrant slots inside each 37x37m block
    const slots = [
      { x: cx - 9, z: cz - 10, rot: pick([Math.PI, -Math.PI / 2]) },
      { x: cx + 9, z: cz - 10, rot: pick([Math.PI, Math.PI / 2]) },
      { x: cx - 9, z: cz + 10, rot: pick([0, -Math.PI / 2]) },
      { x: cx + 9, z: cz + 10, rot: pick([0, Math.PI / 2]) },
    ];

    if (blk.role === 'hospital') {
      push('hospital', cx - 8, cz - 9, Math.PI);
      push('van_white', cx + 12, cz - 14, Math.PI / 2);
      push('building_apt', cx + 9, cz + 10, 0, { floors: 3, variant: 1 });
      push('corner_shop', cx - 9, cz + 10, 0, { variant: 0 });
      push('building_office', cx + 9, cz - 9, Math.PI, { floors: 3 });
      push('fire_barrel', cx + 14, cz + 14, 0);
    } else if (blk.role === 'police') {
      push('police_station', cx - 8, cz + 6, 0);
      push('car_police', cx + 14, cz + 4, 0);
      push('watchtower', cx + 10, cz + 10, 0);
      push('chain_fence', cx + 12, cz - 16, 0);
      push('house_2', cx - 9, cz - 10, Math.PI, { variant: 2 });
      push('building_apt', cx + 9, cz - 10, Math.PI, { floors: 3, variant: 0 });
    } else if (blk.role === 'market') {
      push('supermarket', cx + 8, cz - 10, Math.PI);
      push('building_office', cx - 9, cz - 9, -Math.PI / 2, { floors: 4 });
      push('corner_shop', cx - 9, cz + 10, 0, { variant: 1 });
      push('building_apt', cx + 9, cz + 10, 0, { floors: 3, variant: 2 });
      push('loot_crate', cx + 1, cz + 1, 0);
      push('dumpster', cx + 15, cz + 2, Math.PI / 2);
    } else if (blk.role === 'gas') {
      push('gas_station', cx - 8, cz - 9, Math.PI);
      push('car_red', cx + 10, cz - 9, Math.PI / 2);
      push('building_apt', cx + 9, cz + 10, 0, { floors: 3, variant: 0 });
      push('corner_shop', cx + 9, cz - 10, Math.PI, { variant: 0 });
      push('newsstand', cx - 10, cz + 10, 0);
    } else if (blk.role === 'military') {
      push('military_camp', cx - 7, cz + 8, 0);
      push('watchtower', cx + 11, cz - 10, 0);
      push('house_ruined', cx - 9, cz - 10, Math.PI);
      push('sandbag_wall', cx - 12, cz - 14, 0);
      push('sandbag_wall', cx + 2, cz - 14, 0);
      push('fire_barrel', cx + 12, cz + 10, 0);
    } else if (blk.role === 'construction') {
      push('construction_site', cx - 8, cz - 9, Math.PI);
      push('metro_entrance', cx + 10, cz + 10, 0);
      push('building_apt', cx - 9, cz + 10, 0, { floors: 3, variant: 1 });
      push('dumpster', cx + 12, cz - 10, 0);
      push('barrier', cx + 8, cz - 14, 0);
    } else if (blk.role === 'church') {
      push('church', cx - 7, cz - 2, -Math.PI / 2);
      push('house_2', cx + 10, cz - 10, Math.PI, { variant: 1 });
      push('building_apt', cx + 9, cz + 10, 0, { floors: 3, variant: 3 });
      push('bench', cx - 12, cz + 11, Math.PI / 2);
      push('tree_oak', cx + 12, cz + 1, 0);
    } else if (blk.role === 'park') {
      push('bench', cx, cz - 9, 0);
      push('bench', cx, cz + 9, Math.PI);
      push('bench', cx - 9, cz, Math.PI / 2);
      push('planter', cx, cz, 0);
      push('tree_oak', cx - 11, cz - 11, 0);
      push('tree_pine', cx + 11, cz - 11, 0);
      push('tree_oak', cx - 11, cz + 11, 0);
      push('tree_pine', cx + 11, cz + 11, 0);
      push('bush', cx - 6, cz + 5, 0);
      push('bush', cx + 6, cz - 5, 0);
      push('street_lamp', cx + 13, cz, -Math.PI / 2);
    } else if (blk.role === 'downtown') {
      slots.forEach((s, si) => {
        const bType: MapItemType = si === 0 ? 'skyscraper' : pick(['building_office', 'building_apt', 'corner_shop']);
        push(bType, s.x, s.z, s.rot, {
          floors: bType === 'skyscraper' ? 4 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 2),
          variant: Math.floor(Math.random() * 5),
        });
      });
    } else if (blk.role === 'ruins') {
      slots.forEach((s) => {
        const rType: MapItemType = pick(['house_ruined', 'skyscraper', 'watchtower', 'house_ruined']);
        push(rType, s.x, s.z, s.rot, { floors: 4, variant: 1 });
      });
      push('fire_barrel', cx, cz, 0);
      push('tree_dead', cx + 4, cz - 4, 0);
    } else {
      // Residential
      slots.forEach((s) => {
        const hType: MapItemType = pick(['house_1', 'house_2', 'house_ruined', 'corner_shop']);
        push(hType, s.x, s.z, s.rot, { variant: Math.floor(Math.random() * 5) });
      });
      push(pick(['tree_oak', 'tree_pine']), cx, cz, 0);
      push('hydrant', cx + 15, cz + 15, 0);
    }
  });

  // Outer Belt Planned Buildings along ±112 perimeter
  if (useOuterRing) {
    blockRanges.forEach(([xMin, xMax]) => {
      push('sidewalk_rect', (xMin + xMax) / 2, -111.5, 0, { w: xMax - xMin, d: 22, variant: 0 });
      push('sidewalk_rect', (xMin + xMax) / 2, 111.5, 0, { w: xMax - xMin, d: 22, variant: 0 });
    });
    blockRanges.forEach(([zMin, zMax]) => {
      push('sidewalk_rect', -111.5, (zMin + zMax) / 2, 0, { w: 22, d: zMax - zMin, variant: 0 });
      push('sidewalk_rect', 111.5, (zMin + zMax) / 2, 0, { w: 22, d: zMax - zMin, variant: 0 });
    });
    const outerPool: MapItemType[] = ['house_1', 'house_2', 'house_ruined', 'building_apt', 'corner_shop'];
    [-72, -24, 24, 72].forEach((pos) => {
      if (Math.hypot(pos - fwSpot[0], -112 - fwSpot[1]) > 18) {
        push(pick(outerPool), pos, -112, 0, { floors: 3, variant: Math.floor(Math.random() * 5) });
      }
      if (Math.hypot(pos - fwSpot[0], 112 - fwSpot[1]) > 18) {
        push(pick(outerPool), pos, 112, Math.PI, { floors: 3, variant: Math.floor(Math.random() * 5) });
      }
      if (Math.hypot(-112 - fwSpot[0], pos - fwSpot[1]) > 18) {
        push(pick(outerPool), -112, pos, Math.PI / 2, { floors: 3, variant: Math.floor(Math.random() * 5) });
      }
      if (Math.hypot(112 - fwSpot[0], pos - fwSpot[1]) > 18) {
        push(pick(outerPool), 112, pos, -Math.PI / 2, { floors: 3, variant: Math.floor(Math.random() * 5) });
      }
    });
  }

  // 4. Randomize Abandoned Vehicles, Wrecks, Heli Crash, Bus Stops & Sandbag Barricades
  const heliSpot = pick([[-48, -72], [48, 72], [-72, 48], [0, -110]]);
  push('crashed_heli', heliSpot[0], heliSpot[1], rand(-0.7, 0.7));

  [
    [0, 26, 0.2],
    [48, -16, Math.PI / 2 - 0.15],
    [-26, -48, 0.15],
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
  for (let i = 0; i < 16; i++) {
    const onNS = Math.random() > 0.5;
    const roadCenter = pick([-48, 0, 48]);
    const posAlong = pick([-84, -62, -34, -22, 20, 34, 62, 74]);
    const laneOffset = rand(-3.5, 3.5);
    const vx = onNS ? roadCenter + laneOffset : posAlong;
    const vz = onNS ? posAlong : roadCenter + laneOffset;
    if (Math.hypot(vx, vz) < 16) continue;
    const vType = pick(vehiclePool);
    const vRot = (onNS ? 0 : Math.PI / 2) + rand(-0.22, 0.22) + (Math.random() > 0.5 ? Math.PI : 0);
    push(vType, Math.round(vx * 2) / 2, Math.round(vz * 2) / 2, vRot);
  }

  for (let i = 0; i < 8; i++) {
    const onNS = Math.random() > 0.5;
    const rc = pick([-48, 0, 48]);
    const al = pick([-36, -28, 28, 36]);
    push('barrier', onNS ? rc + rand(-2.5, 2.5) : al, onNS ? al : rc + rand(-2.5, 2.5), onNS ? 0 : Math.PI / 2);
  }

  // 5. Outer Perimeter Trees & Manholes
  [
    [2.5, -24],
    [-2.5, 24],
    [24, 2.5],
    [-24, -2.5],
  ].forEach(([mx, mz]) => push('manhole', mx, mz, 0));

  for (let i = 0; i < 16; i++) {
    const edge = Math.floor(Math.random() * 4);
    const along = rand(-118, 118);
    const depth = rand(120, 125);
    const tx = edge === 0 ? along : edge === 1 ? along : edge === 2 ? -depth : depth;
    const tz = edge === 0 ? -depth : edge === 1 ? depth : along;
    push(pick(['tree_oak', 'tree_pine', 'tree_dead']), Math.round(tx), Math.round(tz), 0);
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
  const lightAnchors: LightSourceAnchor[] = [];
  const minimapBuildings: MinimapBuilding[] = [];
  const minimapRoads: MinimapRoad[] = [];
  const lootSpawns: LootSpawnPoint[] = [];
  const itemHitBoxes: ItemHitBox[] = [];
  const smokeAnchors: SmokeAnchor[] = [];
  const workbenchPos = new THREE.Vector3(-4, 0, -4);
  let beaconLight: THREE.Mesh | null = null;

  const shadowBatches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const noShadowBatches = new Map<THREE.Material, THREE.BufferGeometry[]>();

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
    [Materials.officePanel, 2.0],
    [Materials.awningRed, 1.4],
    [Materials.parquetFloor, 1.5],
    [Materials.kitchenTile, 1.6],
    [Materials.tileFloor, 2.0],
    [Materials.wood, 1.6],
    [Materials.darkWood, 1.6],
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
        if (wy < 0.65) {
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
    const map = castShadow ? shadowBatches : noShadowBatches;
    let list = map.get(material);
    if (!list) {
      list = [];
      map.set(material, list);
    }
    list.push(geo);
  }

  function applyBoxWorldUvs(geo: THREE.BoxGeometry, w: number, h: number, d: number, tileMeters: number): void {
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
      const uScale = Math.max(0.25, faceDims[f][0] / tileMeters);
      const vScale = Math.max(0.25, faceDims[f][1] / tileMeters);
      const base = f * 4;
      for (let v = 0; v < 4; v++) {
        uv.setXY(base + v, uv.getX(base + v) * uScale, uv.getY(base + v) * vScale);
      }
    }
    uv.needsUpdate = true;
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
    if (tileMeters) {
      applyBoxWorldUvs(geo, w, h, d, tileMeters);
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
      minimapBuildings.push({ x: cx - mw / 2, z: cz - md / 2, w: mw, d: md, kind, label });
    };
    return { toWorld, p, decal, pushMinimap };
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

  function addOvergrowth(cx: number, cz: number, scale = 1): void {
    addBlock(cx, 0.05, cz, 2.8 * scale, 0.08, 2.8 * scale, Materials.moss, false, false);
    addWeedCluster(cx, cz, Math.round(9 * scale), 1.7 * scale, 0.05);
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
    loc.p(0, yBase + 0.58, -1.0, 1.45, 0.82, 0.14, Materials.darkWood, false, true);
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
    loc.p(-0.98, yBase + 0.48, 0, 0.22, 0.52, 0.94, Materials.sofaBlue, false, true);
    loc.p(0.98, yBase + 0.48, 0, 0.22, 0.52, 0.94, Materials.sofaBlue, false, true);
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
    loc.p(0.85, yBase + 0.95, 0, 0.82, 1.9, 0.82, Materials.whiteConcrete, true, true);
    loc.p(0.85, yBase + 1.18, 0.42, 0.82, 0.05, 0.04, Materials.metal, false, false);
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
  }

  function addDetailedCabinetTv(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, yBase + 0.3, 0, 1.5, 0.6, 0.56, Materials.darkWood, true, true);
    loc.p(0, yBase + 0.92, 0, 1.05, 0.62, 0.1, Materials.metal, false, true);
    loc.p(0, yBase + 0.92, 0.05, 0.92, 0.5, 0.02, Materials.modernGlass, false, false);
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
    mat: THREE.Material = Materials.darkWood
  ): void {
    const loc = createLocal(cx, cz, rotY);
    for (let i = 0; i < steps; i++) {
      const stepH = 0.475;
      const sy = startY + i * stepH + stepH / 2;
      const sx = startLX + dirX * i * 0.7;
      const sz = startLZ + dirZ * i * 0.7;
      const w = dirX !== 0 ? 0.85 : width;
      const d = dirZ !== 0 ? 0.85 : width;
      loc.p(sx, sy, sz, w, stepH, d, mat, true, true);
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

  function buildStreetLamp(x: number, z: number, rotY = 0, activeLight = false, flicker = false): void {
    const loc = createLocal(x, z, rotY);
    loc.p(0, 0.3, 0, 0.75, 0.6, 0.75, Materials.cobble, true, true);
    loc.p(0, 2.9, 0, 0.28, 5.0, 0.28, Materials.rust, true, true);
    loc.p(0, 5.3, 0.65, 0.3, 0.25, 1.5, Materials.metal, false, true);
    loc.p(0, 5.05, 1.15, 0.6, 0.32, 0.6, Materials.lampGlow, false, false);
    if (activeLight) {
      const [lx, lz] = loc.toWorld(0, 1.15);
      lightAnchors.push({
        pos: new THREE.Vector3(lx, 4.7, lz),
        color: 0xfde047,
        baseIntensity: 2.2,
        phase: Math.abs(x + z),
        flicker,
        nightOnly: true,
      });
    }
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

  function buildCityBlockBase(cx: number, cz: number, w: number, d: number, withLamps = true): void {
    const curbW = 0.45;
    const xMin = cx - w / 2;
    const xMax = cx + w / 2;
    const zMin = cz - d / 2;
    const zMax = cz + d / 2;
    addBlock(cx, 0.08, cz, w, 0.16, d, Materials.sidewalk, false, false);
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
      loc.p(0, nextY - 0.3, -d / 2 + 0.5, w, 0.6, 0.8, Materials.mossyStoneBrick, true, true);
      loc.p(0, nextY - 0.3, d / 2 - 0.5, w, 0.6, 0.8, Materials.mossyStoneBrick, true, true);
      loc.p(-w / 2 + 0.5, nextY - 0.3, 0, 0.8, 0.6, d, Materials.mossyStoneBrick, true, true);
      loc.p(w / 2 - 0.5, nextY - 0.3, 0, 0.8, 0.6, d, Materials.mossyStoneBrick, true, true);

      if (f === 0) {
        loc.p(-4.2, yBase + 1.6, -d / 2 + 0.5, 4.8, 3.2, 0.8, Materials.mossyStoneBrick, true, true);
        loc.p(4.2, yBase + 1.6, d / 2 - 0.5, 4.8, 3.2, 0.8, Materials.mossyStoneBrick, true, true);
        loc.p(-w / 2 + 0.5, yBase + 1.6, -3.5, 0.8, 3.2, 5.2, Materials.mossyStoneBrick, true, true);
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

      if (f < 3) {
        if (f % 2 === 0) {
          loc.p(-1.4, nextY - 0.15, 0, w - 3.2, 0.3, d - 0.8, Materials.grimeConcrete, true, true);
          loc.p(4.6, nextY - 0.15, 3.6, 2.8, 0.3, 3.4, Materials.grimeConcrete, true, true);
          buildStaircaseRotated(cx, cz, rotY, 4.6, yBase, -2.2, 8, 0, 0.72, 2.0, Materials.darkWood);
        } else {
          loc.p(1.4, nextY - 0.15, 0, w - 3.2, 0.3, d - 0.8, Materials.grimeConcrete, true, true);
          loc.p(-4.6, nextY - 0.15, -3.6, 2.8, 0.3, 3.4, Materials.grimeConcrete, true, true);
          buildStaircaseRotated(cx, cz, rotY, -4.6, yBase, 2.2, 8, 0, -0.72, 2.0, Materials.darkWood);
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
    addOvergrowth(lx1, lz1, 1.15);
    const [lx2, lz2] = loc.toWorld(4, d / 2 + 1.5);
    addRubblePatch(lx2, lz2, 7, 1.1, 0.16);
    const [lx3, lz3] = loc.toWorld(-5.2, -d / 2 - 1.3);
    addWeedCluster(lx3, lz3, 8, 1.5, 0.16);

    lootSpawns.push(
      { x: cx, y: 0.3, z: cz, type: 'scrap' },
      { x: cx, y: 4.1, z: cz, type: 'ammo' }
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
    loc.p(0, 0.42, halfD - 0.15, w + 0.25, 0.52, 0.3, Materials.cobble, false, true);
    loc.p(0, 0.42, -halfD + 0.15, w + 0.25, 0.52, 0.3, Materials.cobble, false, true);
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
        loc.p(0, yBase, halfD - 0.05, w + 0.24, 0.18, 0.22, Materials.grimeConcrete, false, false);
        loc.p(0, yBase, -halfD + 0.05, w + 0.24, 0.18, 0.22, Materials.grimeConcrete, false, false);
      }

      const buildWallSpan = (isFrontBack: boolean, offset: number, hasDoor: boolean) => {
        const segs = isFrontBack ? [-5.2, -2.6, 0, 2.6, 5.2] : [-4.2, -1.6, 1.6, 4.2];
        const segLen = isFrontBack ? 2.6 : 2.8;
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

      loc.p(-3.6, yBase + floorH / 2, 0, 4.6, floorH, 0.45, Materials.stuccoBeige, true, false);
      loc.p(3.6, yBase + floorH / 2, 0, 4.6, floorH, 0.45, Materials.stuccoBeige, true, false);
      loc.p(0, yBase + 3.25, 0, 2.6, 1.1, 0.45, Materials.stuccoBeige, true, false);

      if (isOffice) {
        const [ox1, oz1] = loc.toWorld(-4.2, -3.4);
        addDetailedOfficeDesk(ox1, yBase, oz1, rotY);
        const [ox2, oz2] = loc.toWorld(-4.2, 3.4);
        addDetailedOfficeDesk(ox2, yBase, oz2, rotY + Math.PI);
        loc.p(-1.2, yBase + 1.0, -4.8, 1.8, 2.0, 0.6, Materials.bookshelf, true, true);
      } else {
        const [bx, bz] = loc.toWorld(-4.6, -3.6);
        addDetailedBed(bx, yBase, bz, rotY);
        const [sx, sz] = loc.toWorld(-3.8, 3.6);
        addDetailedSofa(sx, yBase, sz, rotY + Math.PI);
        const [tx, tz] = loc.toWorld(-1.2, 4.8);
        addDetailedCabinetTv(tx, yBase, tz, rotY + Math.PI);
        loc.p(-1.4, yBase + 1.0, -4.8, 1.6, 2.0, 0.6, Materials.bookshelf, true, true);
      }

      const slabY = nextY - 0.15;
      loc.p(-1.7, slabY, 0, w - 4.4, 0.3, d - 0.8, floorMat, true, true);
      loc.p(4.4, slabY, -3.6, 3.6, 0.3, 4.0, floorMat, true, true);
      loc.p(4.4, slabY, 4.3, 3.6, 0.3, 2.6, floorMat, true, true);
      buildStaircaseRotated(cx, cz, rotY, 4.6, yBase, -1.2, 8, 0, 0.78, 2.2, Materials.wood);
    }

    const roofY = 0.29 + floors * floorH;
    loc.p(0, roofY + 0.5, -halfD + 0.3, w, 1.0, 0.5, Materials.grimeConcrete, true, true);
    loc.p(0, roofY + 0.5, halfD - 0.3, w, 1.0, 0.5, Materials.grimeConcrete, true, true);
    loc.p(-halfW + 0.3, roofY + 0.5, 0, 0.5, 1.0, d, Materials.grimeConcrete, true, true);
    loc.p(halfW - 0.3, roofY + 0.5, 0, 0.5, 1.0, d, Materials.grimeConcrete, true, true);
    // HVAC units, rooftop water tank on stilts & radio antenna
    loc.p(-3.2, roofY + 0.65, -2.5, 2.2, 1.3, 1.8, Materials.corrugatedMetal, true, true);
    loc.p(-3.2, roofY + 0.65, -1.55, 1.6, 0.7, 0.14, Materials.metal, false, false);
    loc.p(1.4, roofY + 0.55, -3.2, 1.5, 1.1, 1.4, Materials.grimeConcrete, true, true);
    [[-4.0, 2.0], [-2.4, 2.0], [-4.0, 3.6], [-2.4, 3.6]].forEach(([sx, sz]) => {
      loc.p(sx, roofY + 0.7, sz, 0.22, 1.4, 0.22, Materials.metal, false, false);
    });
    loc.p(-3.2, roofY + 2.0, 2.8, 1.9, 1.5, 1.9, Materials.wood, true, true);
    loc.p(-3.2, roofY + 2.85, 2.8, 2.1, 0.2, 2.1, Materials.rust, false, true);
    loc.p(4.4, roofY + 2.1, 3.2, 0.18, 4.2, 0.18, Materials.metal, false, false);
    loc.p(4.4, roofY + 4.3, 3.2, 0.28, 0.28, 0.28, Materials.redNeonGlow, false, false);

    loc.p(1.8, 2.9, halfD + 0.2, 0.35, 0.45, 0.35, Materials.lampGlow, false, false);
    const [dx, dz] = loc.toWorld(-halfW - 1.3, -2.0);
    addDumpster(dx, dz, rotY + Math.PI / 2);
    const [px1, pz1] = loc.toWorld(-3.0, halfD + 1.3);
    addPlanterBox(px1, pz1, true);
    const [px2, pz2] = loc.toWorld(3.0, halfD + 1.3);
    addPlanterBox(px2, pz2, true);

    lootSpawns.push(
      { x: cx, y: 0.35, z: cz, type: isOffice ? 'scrap' : 'food' },
      { x: cx, y: 4.1, z: cz, type: 'ammo' }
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
    loc.p(-hw + 0.4, 2.2, 0, 0.8, 4.0, d, wallMat, true, true);
    loc.p(hw - 0.4, 2.2, 0, 0.8, 4.0, d, wallMat, true, true);

    const doorZ = hd - 0.4;
    loc.p(-3.7, 0.65, doorZ, 4.4, 1.1, 0.8, wallMat, true, false);
    loc.p(-3.7, 2.1, doorZ, 4.4, 1.8, 0.6, Materials.modernGlass, true, false);
    loc.p(-3.7, 3.6, doorZ, 4.4, 1.2, 0.8, wallMat, true, true);

    loc.p(3.7, 0.65, doorZ, 4.4, 1.1, 0.8, wallMat, true, false);
    loc.p(3.7, 2.1, doorZ, 4.4, 1.8, 0.6, Materials.modernGlass, true, false);
    loc.p(3.7, 3.6, doorZ, 4.4, 1.2, 0.8, wallMat, true, true);
    loc.p(0, 3.6, doorZ, 3.0, 1.2, 0.8, wallMat, true, true);

    loc.p(0, 3.15, hd + 0.8, w - 0.8, 0.35, 1.6, Materials.awningRed, false, true, 0.25, 0, 0);
    loc.p(0, 4.4, 0, w + 0.8, 0.45, d + 0.8, Materials.slateRoof, true, true);

    loc.p(-3.4, 1.25, -1.2, 1.0, 2.1, 4.2, Materials.groceryShelf, true, true);
    loc.p(3.4, 1.25, -1.2, 1.0, 2.1, 4.2, Materials.groceryShelf, true, true);
    const [dx, dz] = loc.toWorld(0, -3.2);
    addDetailedOfficeDesk(dx, 0.28, dz, rotY);
    const [tx, tz] = loc.toWorld(hw - 1.1, hd + 1.1);
    addTrashBin(tx, tz);

    lootSpawns.push({ x: cx, y: 0.35, z: cz, type: 'water' });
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
        const [kx, kz] = loc.toWorld(-halfW + 2.4, -halfD + 1.5);
        addDetailedKitchen(kx, yBase, kz, rotY);
        const [dx, dz] = loc.toWorld(-halfW + 2.4, 1.4);
        addDetailedDiningSet(dx, yBase, dz, rotY);
        if (!twoStory) {
          const [bx, bz] = loc.toWorld(halfW - 2.0, -halfD + 2.1);
          addDetailedBed(bx, yBase, bz, rotY);
        } else {
          const [sx, sz] = loc.toWorld(halfW - 2.2, -halfD + 1.8);
          addDetailedSofa(sx, yBase, sz, rotY);
        }
        const [tx, tz] = loc.toWorld(-halfW + 2.0, halfD - 1.4);
        addDetailedCabinetTv(tx, yBase, tz, rotY + Math.PI);
      }

      if (twoStory && f === 0) {
        const slabY = yBase + wallH - 0.15;
        loc.p(-1.3, slabY, 0, width - 3.6, 0.3, depth - 0.8, Materials.parquetFloor, true, true);
        loc.p(halfW - 1.8, slabY, -2.2, 2.2, 0.3, depth / 2 - 0.4, Materials.parquetFloor, true, true);
        loc.p(halfW - 1.8, slabY, halfD - 1.2, 2.2, 0.3, 1.6, Materials.parquetFloor, true, true);
        buildStaircaseRotated(cx, cz, rotY, halfW - 1.8, yBase, -0.4, 8, 0, 0.45, 1.5, Materials.wood);
      } else if (twoStory && f === 1) {
        const [bx, bz] = loc.toWorld(-halfW + 2.0, -halfD + 2.2);
        addDetailedBed(bx, yBase, bz, rotY);
        const [ox, oz] = loc.toWorld(-halfW + 2.2, halfD - 1.8);
        addDetailedOfficeDesk(ox, yBase, oz, rotY + Math.PI);
        loc.p(0, yBase + 1.0, -halfD + 1.4, 1.5, 2.0, 0.6, Materials.bookshelf, true, true);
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
    addBlock(lx, 2.6, lz, 0.35, 0.45, 0.35, Materials.emberGlow, false, false);
    lightAnchors.push({
      pos: new THREE.Vector3(lx, 2.5, lz),
      color: 0xffaa44,
      baseIntensity: 2.2,
      phase: Math.abs(cx + cz) * 0.2,
      flicker: false,
      nightOnly: false,
    });

    if (overgrown) {
      loc.decal(-halfW + 2, topY - 1.4, halfD + 0.08, 3.0, 2.8, Materials.vine, 0);
      const [ox, oz] = loc.toWorld(halfW + 1.2, halfD - 1.0);
      addOvergrowth(ox, oz, 0.85);
    } else {
      const [px, pz] = loc.toWorld(-2.2, halfD + 1.1);
      addPlanterBox(px, pz, true);
      const [bx, bz] = loc.toWorld(2.4, halfD + 1.0);
      addTrashBin(bx, bz);
    }

    lootSpawns.push({ x: cx, y: 0.35, z: cz, type: overgrown ? 'water' : 'food' });
    if (twoStory) {
      lootSpawns.push({ x: cx, y: 4.15, z: cz, type: 'ammo' });
    }
  }

  function buildSupermarket(cx: number, cz: number, rotY = 0): void {
    const w = 16;
    const d = 12;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.tileFloor, true, false);
    loc.p(0, 2.6, -d / 2 + 0.5, w, 5.0, 1, Materials.mossyStoneBrick, true, true);
    loc.p(-w / 2 + 0.5, 2.6, 0, 1, 5.0, d, Materials.mossyStoneBrick, true, true);
    loc.p(w / 2 - 0.5, 2.6, 0, 1, 5.0, d, Materials.mossyStoneBrick, true, true);

    loc.p(-4.8, 0.7, d / 2 - 0.5, 6.2, 1.2, 1, Materials.whiteConcrete, true, false);
    loc.p(-4.8, 2.5, d / 2 - 0.5, 6.2, 2.4, 1, Materials.brokenWindow, true, false);
    loc.p(-4.8, 4.4, d / 2 - 0.5, 6.2, 1.4, 1, Materials.whiteConcrete, true, false);

    loc.p(4.8, 0.7, d / 2 - 0.5, 6.2, 1.2, 1, Materials.whiteConcrete, true, false);
    loc.p(4.8, 2.5, d / 2 - 0.5, 6.2, 2.4, 1, Materials.boardedWood, true, false);
    loc.p(4.8, 4.4, d / 2 - 0.5, 6.2, 1.4, 1, Materials.whiteConcrete, true, false);

    loc.p(0, 4.4, d / 2 - 0.5, 3.6, 1.4, 1, Materials.whiteConcrete, true, false);
    loc.p(0, 5.6, d / 2 + 0.25, 11.6, 1.3, 0.6, Materials.blueWall, false, true);
    loc.p(0, 5.6, d / 2 + 0.58, 10.4, 0.9, 0.12, Materials.marketSign, false, false);
    loc.p(0, 5.3, 0, w + 0.8, 0.5, d + 0.8, Materials.slateRoof, true, true);

    [-4.6, -1.6, 1.6, 4.6].forEach((gx) => {
      loc.p(gx, 1.25, -1.5, 1.1, 2.2, 4.8, Materials.groceryShelf, true, true);
    });
    const [dx, dz] = loc.toWorld(w / 2 + 1.3, -2.0);
    addDumpster(dx, dz, rotY + Math.PI / 2);
    loc.decal(-4.5, 3.7, d / 2 + 0.15, 4.0, 3.2, Materials.vine, 0);

    const [sx1, sz1] = loc.toWorld(-2.5, 0);
    const [sx2, sz2] = loc.toWorld(2.5, 0);
    lootSpawns.push(
      { x: sx1, y: 0.35, z: sz1, type: 'food' },
      { x: sx2, y: 0.35, z: sz2, type: 'water' }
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
    loc.p(-w / 2 + 0.5, 2.2, 0, 1, 4.2, d, wallMat, true, true);
    loc.p(w / 2 - 0.5, 2.2, 0, 1, 4.2, d, wallMat, true, true);
    loc.p(-4.2, 2.2, d / 2 - 0.5, 5.4, 4.2, 1, wallMat, true, true);
    loc.p(4.2, 2.2, d / 2 - 0.5, 5.4, 4.2, 1, wallMat, true, true);
    loc.p(0, 3.6, d / 2 - 0.5, 3.2, 1.4, 1, accentMat, true, false);

    if (isHospital) {
      const [bx1, bz1] = loc.toWorld(-4.2, -2.6);
      addDetailedBed(bx1, 0.28, bz1, rotY);
      const [bx2, bz2] = loc.toWorld(-1.8, -2.6);
      addDetailedBed(bx2, 0.28, bz2, rotY);
      const [ox, oz] = loc.toWorld(2.4, -2.6);
      addDetailedOfficeDesk(ox, 0.28, oz, rotY);
      loc.p(0, 5.4, d / 2 + 0.1, 2.6, 0.7, 0.2, Materials.redNeonGlow, false, false);
      loc.p(0, 5.4, d / 2 + 0.1, 0.7, 2.2, 0.2, Materials.redNeonGlow, false, false);
      lootSpawns.push({ x: cx, y: 0.35, z: cz, type: 'medkit' });
    } else {
      // Police Station ("Delegacia"): Reception desks, armory shelf, police sign & beacon
      const [ox1, oz1] = loc.toWorld(-3.4, -2.6);
      addDetailedOfficeDesk(ox1, 0.28, oz1, rotY);
      const [ox2, oz2] = loc.toWorld(1.8, -2.6);
      addDetailedOfficeDesk(ox2, 0.28, oz2, rotY);
      loc.p(-5.2, 1.2, 1.8, 1.2, 2.1, 3.2, Materials.bookshelf, true, true);
      loc.p(0, 5.3, d / 2 + 0.25, 6.8, 1.5, 0.3, Materials.blueWall, false, true);
      loc.p(0, 5.3, d / 2 + 0.44, 6.2, 1.2, 0.08, Materials.policeSign, false, false);
      loc.p(-2.5, 4.9, d / 2 + 0.1, 0.6, 0.3, 0.4, Materials.blueMetal, false, false);
      loc.p(2.5, 4.9, d / 2 + 0.1, 0.6, 0.3, 0.4, Materials.redNeonGlow, false, false);
      lootSpawns.push({ x: cx, y: 0.35, z: cz, type: 'ammo' });
    }

    loc.p(-1.2, 4.4, 0, w - 2.6, 0.4, d, Materials.slateRoof, true, true);
    buildStaircaseRotated(cx, cz, rotY, 5.0, 0.2, -2.2, 9, 0, 1, 1.8, Materials.metal);
    const [dx, dz] = loc.toWorld(-w / 2 - 1.3, 0);
    addDumpster(dx, dz, rotY + Math.PI / 2);
  }

  function buildRuinedChurch(cx: number, cz: number, rotY = 0): void {
    const w = 12;
    const d = 18;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.cobble, true, false);
    loc.p(-w / 2 + 0.5, 2.8, 0, 1, 5.4, d, Materials.mossyStoneBrick, true, true);
    loc.p(w / 2 - 0.5, 2.8, 0, 1, 5.4, d, Materials.mossyStoneBrick, true, true);
    loc.p(0, 2.8, -d / 2 + 0.5, w, 5.4, 1, Materials.mossyStoneBrick, true, true);

    loc.p(-3.8, 2.8, d / 2 - 0.5, 4.4, 5.4, 1, Materials.mossyStoneBrick, true, true);
    loc.p(3.8, 2.8, d / 2 - 0.5, 4.4, 5.4, 1, Materials.mossyStoneBrick, true, true);
    loc.p(0, 4.4, d / 2 - 0.5, 3.2, 2.2, 1, Materials.mossyStoneBrick, true, true);

    loc.p(0, 8.2, d / 2 - 2.2, 4.4, 6.2, 4.4, Materials.mossyStoneBrick, true, true);
    loc.p(0, 12.6, d / 2 - 2.2, 3.0, 2.8, 3.0, Materials.slateRoof, false, true);
    loc.p(0, 15.2, d / 2 - 2.2, 1.4, 2.8, 1.4, Materials.slateRoof, false, true);
    loc.p(0, 17.4, d / 2 - 2.2, 0.45, 2.2, 0.45, Materials.rust, false, true);

    loc.p(0, 6.0, -3.5, w + 1.0, 0.7, 9.0, Materials.slateRoof, false, true);
    loc.p(0, 6.9, -3.5, w - 3.0, 0.7, 9.0, Materials.slateRoof, false, true);
    loc.p(0, 7.6, -3.5, w - 6.5, 0.6, 9.0, Materials.slateRoof, false, true);

    [-3.5, -1.0, 1.5].forEach((pz) => {
      const [bx1, bz1] = loc.toWorld(-2.8, pz);
      addBench(bx1, bz1, rotY, 0.28);
      const [bx2, bz2] = loc.toWorld(2.8, pz);
      addBench(bx2, bz2, rotY, 0.28);
    });

    loc.decal(-2.0, 8.75, d / 2 - 0.02, 3.2, 4.5, Materials.vine, 0);
    loc.p(2.5, 5.8, 2.0, 4.2, 1.2, 4.2, Materials.leaves, false, true);
    lootSpawns.push({ x: cx, y: 0.35, z: cz, type: 'medkit' });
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
    loc.p(0, h + 0.7, 2.2, 4.8, 1.1, 0.3, Materials.darkWood, true, false);
    loc.p(0, h + 0.7, -2.2, 4.8, 1.1, 0.3, Materials.darkWood, true, false);
    loc.p(0, h + 3.2, 0, 5.2, 0.35, 5.2, Materials.slateRoof, false, true);
    [[-2.0, -2.0], [2.0, -2.0], [-2.0, 2.0], [2.0, 2.0]].forEach(([ox, oz]) => {
      loc.p(ox, h + 1.6, oz, 0.35, 2.8, 0.35, Materials.darkWood, false, true);
    });
    buildStaircaseRotated(cx, cz, rotY, -3.2, 0, 2.2, 17, 0, -0.5, 1.4, Materials.wood);
    lootSpawns.push({ x: cx, y: 4.6, z: cz, type: 'ammo' }, { x: cx, y: 8.6, z: cz, type: 'grenade' });
  }

  function buildHighwayOverpass(cx: number, cz: number, rotY = 0): void {
    const deckY = 7.8;
    const loc = createLocal(cx, cz, rotY);
    loc.p(0, deckY, 0, 210, 0.9, 8.2, Materials.mossyStoneBrick, true, true);
    loc.p(0, deckY + 0.48, 0, 210, 0.08, 7.2, Materials.asphalt, false, false);
    loc.p(0, deckY + 0.9, -3.9, 210, 0.9, 0.4, Materials.grimeConcrete, true, false);
    loc.p(0, deckY + 0.9, 3.9, 210, 0.9, 0.4, Materials.grimeConcrete, true, false);
    [-82, -62, -34, -14, 14, 34, 62, 82].forEach((px) => {
      loc.p(px, deckY / 2, -2.6, 1.6, deckY, 1.6, Materials.mossyStoneBrick, true, true);
      loc.p(px, deckY / 2, 2.6, 1.6, deckY, 1.6, Materials.mossyStoneBrick, true, true);
      loc.decal(px, deckY - 2.6, 3.6, 2.2, 4.5, Materials.vine, 0);
    });
    [-42, -12, 22, 68].forEach((gx) => {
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
    loc.p(0, 2.15, 3.65, 2.6, 0.85, 0.2, Materials.brokenWindow, false, true);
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
    loc.p(0.2, 2.82, -0.6, 2.4, 0.15, 3.8, Materials.moss, false, true);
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
        loc.p(ix, 1.45, 2.4 + pz + 0.32, 0.42, 0.32, 0.08, Materials.lampGlow, false, false);
      });
    });

    const [lx1, lz1] = loc.toWorld(0, 2.4);
    lightAnchors.push({
      pos: new THREE.Vector3(lx1, 3.8, lz1),
      color: 0xfef08a,
      baseIntensity: 2.3,
      phase: Math.abs(cx + cz),
      flicker: true,
      nightOnly: true,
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

    loc.p(0, 0.1, 0, w, 0.12, d, Materials.dirt, false, false);
    // Two olive canvas tents
    [-3.6, 3.6].forEach((tx) => {
      loc.p(tx - 2.3, 1.35, -0.5, 0.35, 2.6, 6.2, Materials.oliveCanvas, true, true);
      loc.p(tx + 2.3, 1.35, -0.5, 0.35, 2.6, 6.2, Materials.oliveCanvas, true, true);
      loc.p(tx, 1.35, -3.5, 4.8, 2.6, 0.35, Materials.oliveCanvas, true, true);
      loc.p(tx, 2.85, -0.5, 5.2, 0.4, 6.6, Materials.oliveCanvas, true, true);
      loc.p(tx, 3.25, -0.5, 3.2, 0.42, 6.6, Materials.oliveCanvas, false, true);
      loc.p(tx - 1.2, 0.45, -1.8, 1.2, 0.7, 1.6, Materials.crate, true, true);
    });

    // Front sandbag perimeter with central entry gap
    const [sb1x, sb1z] = loc.toWorld(-4.0, 5.0);
    addSandbagWall(sb1x, sb1z, rotY, 0.1);
    const [sb2x, sb2z] = loc.toWorld(4.0, 5.0);
    addSandbagWall(sb2x, sb2z, rotY, 0.1);

    // Floodlight mast
    loc.p(0, 2.3, -4.6, 0.25, 4.4, 0.25, Materials.metal, true, true);
    loc.p(0, 4.4, -4.2, 1.1, 0.4, 0.4, Materials.lampGlow, false, false);
    const [fx, fz] = loc.toWorld(0, -3.5);
    lightAnchors.push({
      pos: new THREE.Vector3(fx, 4.2, fz),
      color: 0xe0f2fe,
      baseIntensity: 2.8,
      phase: 1.2,
      flicker: false,
      nightOnly: true,
    });

    const [ax, az] = loc.toWorld(-3.6, 0.2);
    const [gx, gz] = loc.toWorld(3.6, 0.2);
    lootSpawns.push(
      { x: ax, y: 0.25, z: az, type: 'ammo' },
      { x: gx, y: 0.25, z: gz, type: 'grenade' }
    );
  }

  function buildMetroEntrance(cx: number, cz: number, rotY = 0): void {
    const w = 8;
    const d = 10;
    const loc = createLocal(cx, cz, rotY);
    loc.pushMinimap(w, d, 'special', 'Estação de Metrô');

    loc.p(0, 0.14, 0, w, 0.18, d, Materials.cobble, false, false);
    // Side concrete parapet walls & rear bulkhead
    loc.p(-2.8, 1.15, 0, 0.8, 2.2, d - 0.6, Materials.mossyStoneBrick, true, true);
    loc.p(2.8, 1.15, 0, 0.8, 2.2, d - 0.6, Materials.mossyStoneBrick, true, true);
    loc.p(0, 1.4, -4.4, 6.4, 2.6, 0.9, Materials.grimeConcrete, true, true);
    // Dark blocked tunnel gate
    loc.p(0, 1.1, -3.6, 4.2, 2.0, 0.35, Materials.metal, true, true);
    // Overhead steel sign arch at front entrance
    loc.p(-2.8, 2.4, 3.8, 0.4, 2.8, 0.4, Materials.metal, true, true);
    loc.p(2.8, 2.4, 3.8, 0.4, 2.8, 0.4, Materials.metal, true, true);
    loc.p(0, 3.55, 3.8, 6.2, 0.95, 0.45, Materials.metal, false, true);
    loc.p(0, 3.55, 4.06, 5.4, 0.82, 0.08, Materials.metroSign, false, false);
    loc.p(0, 3.55, 3.54, 5.4, 0.82, 0.08, Materials.metroSign, false, false);

    // Decorative tiled stair steps leading down to tunnel gate
    for (let s = 0; s < 5; s++) {
      loc.p(0, 0.22 + (4 - s) * 0.12, -2.5 + s * 1.1, 4.6, 0.18, 1.0, Materials.tileFloor, false, false);
    }

    const [lx, lz] = loc.toWorld(0, 0.8);
    lootSpawns.push({ x: lx, y: 0.45, z: lz, type: 'medkit' });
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
    // Mid-level unfinished 2nd floor platform + wooden scaffolding + climbable ramp stairs
    loc.p(-2.2, 3.8, 0, 8.6, 0.35, 9.6, Materials.grimeConcrete, true, true);
    loc.p(-2.2, 4.5, 4.6, 8.6, 1.1, 0.25, Materials.wood, true, false);
    loc.p(-2.2, 4.5, -4.6, 8.6, 1.1, 0.25, Materials.wood, true, false);
    buildStaircaseRotated(cx, cz, rotY, 4.0, 0.2, -2.6, 8, 0, 0.72, 2.0, Materials.wood);

    // Tall yellow tower crane rising on side
    loc.p(5.2, 7.5, -3.5, 1.1, 14.8, 1.1, Materials.yellowMetal, true, true);
    loc.p(0.6, 14.4, -3.5, 13.5, 0.9, 0.9, Materials.yellowMetal, false, true);
    loc.p(7.6, 14.2, -3.5, 2.6, 1.4, 1.6, Materials.grimeConcrete, false, true);
    loc.p(-3.5, 11.4, -3.5, 0.14, 5.4, 0.14, Materials.metal, false, false);
    loc.p(-3.5, 8.2, -3.5, 1.4, 1.4, 1.4, Materials.crate, false, true);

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
    const bw = 4.2 * c + 9.2 * s;
    const bd = 4.2 * s + 9.2 * c;
    colliders.push({ minX: cx - bw / 2, maxX: cx + bw / 2, minY: 0, maxY: 2.6, minZ: cz - bd / 2, maxZ: cz + bd / 2 });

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

  // ==================== GROUND, PERIMETER CLIFFS, DISTANT SKYLINE & SURVIVAL WORKBENCH ====================
  const ground = new THREE.Mesh(new THREE.BoxGeometry(280, 1, 280), Materials.grassGround);
  ground.position.set(0, -0.5, 0);
  ground.receiveShadow = true;
  worldGroup.add(ground);

  for (let i = -132; i <= 132; i += 6) {
    const h1 = 6 + (Math.abs(i * 7) % 5);
    const h2 = 6 + (Math.abs(i * 11) % 5);
    addBlock(i, h1 / 2, -133, 6.2, h1, 3, Materials.stone, true, false);
    addBlock(i, h1 + 0.5, -133, 6.2, 1, 3, Materials.grassBlock, false, false);
    addBlock(i, h2 / 2, 133, 6.2, h2, 3, Materials.stone, true, false);
    addBlock(i, h2 + 0.5, 133, 6.2, 1, 3, Materials.grassBlock, false, false);
    addBlock(-133, h2 / 2, i, 3, h2, 6.2, Materials.stone, true, false);
    addBlock(-133, h2 + 0.5, i, 3, 1, 6.2, Materials.grassBlock, false, false);
    addBlock(133, h1 / 2, i, 3, h1, 6.2, Materials.stone, true, false);
    addBlock(133, h1 + 0.5, i, 3, 1, 6.2, Materials.grassBlock, false, false);
  }

  // Distant Urban Skyline Backdrop beyond perimeter cliffs (zero physics / shadow cost)
  const skylineMats = [Materials.grimeConcrete, Materials.mossyStoneBrick, Materials.slateRoof, Materials.officePanel];
  for (let side = 0; side < 4; side++) {
    for (let k = -168; k <= 168; k += 24) {
      const seed = Math.abs(k * 13 + side * 37);
      const dist = 148 + (seed % 28);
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
        [-4, 0, 4].forEach((lz) => loc.p(0, 0.043, lz, 0.34, 0.015, 2.2, Materials.roadStripe, false, false));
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
            if (Math.abs(z) >= 17 && Math.abs(Math.abs(z) - 48) >= 9 && Math.abs(Math.abs(z) - 96) >= 8) {
              addBlock(item.x, 0.043, z, 0.34, 0.015, 2.1, Materials.roadStripe, false, false);
            }
          }
          // Cracked-curb grass tufts & scattered street gravel along N-S avenues
          for (let z = item.z - d / 2 + 6; z <= item.z + d / 2 - 6; z += 18) {
            if (Math.abs(z) >= 16 && Math.abs(Math.abs(z) - 48) >= 8 && Math.abs(Math.abs(z) - 96) >= 8) {
              const side = (Math.abs(Math.round(z)) % 36 === 0) ? -1 : 1;
              addWeedCluster(item.x + side * (w / 2 - 0.8), z, 4, 1.3, 0.04);
              addRubblePatch(item.x - side * (w / 2 - 1.2), z + 5, 3, 0.65, 0.04);
            }
          }
        } else if (item.variant === 2) {
          for (let x = item.x - w / 2 + 2; x <= item.x + w / 2 - 2; x += 4) {
            if (Math.abs(x) >= 17 && Math.abs(Math.abs(x) - 48) >= 9 && Math.abs(Math.abs(x) - 96) >= 8) {
              addBlock(x, 0.043, item.z, 2.1, 0.015, 0.34, Materials.roadStripe, false, false);
            }
          }
          // Cracked-curb grass tufts & scattered street gravel along E-W avenues
          for (let x = item.x - w / 2 + 6; x <= item.x + w / 2 - 6; x += 18) {
            if (Math.abs(x) >= 16 && Math.abs(Math.abs(x) - 48) >= 8 && Math.abs(Math.abs(x) - 96) >= 8) {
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
        addBlock(item.x, 0.044, item.z, w, 0.016, d, Materials.crosswalk, false, false, true, 0, item.rotY, 0);
        break;
      case 'manhole':
        addBlock(item.x, 0.043, item.z, 1.1, 0.015, 1.1, Materials.manhole, false, false);
        break;
      case 'plaza_central': {
        const loc = createLocal(item.x, item.z, item.rotY);
        // Open weathered cobblestone intersection so central avenue vista stays clear
        loc.p(0, 0.04, 0, 26, 0.08, 26, Materials.cobble, false, false);
        // Low ruined stone corner blocks & overgrown rubble framing the plaza edges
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
        // Lush wild grass tufts & rubble sprouting through cracked central plaza pavers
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
      case 'metro_entrance':
        buildMetroEntrance(item.x, item.z, item.rotY);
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
        buildStreetLamp(item.x, item.z, item.rotY, true, idx % 3 === 0);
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
      case 'loot_crate': {
        addBlock(item.x, 0.5, item.z, 0.95, 0.95, 0.95, Materials.crate, true, true);
        const lootCycle: LootType[] = ['ammo', 'medkit', 'food', 'water', 'scrap', 'grenade'];
        lootSpawns.push({ x: item.x, y: 1.0, z: item.z, type: lootCycle[idx % lootCycle.length] });
        break;
      }
    }
  });

  // ==================== FINALIZE MERGED BATCHES & INSTANCES ====================
  shadowBatches.forEach((geos, mat) => {
    const merged = mergeGeometries(geos, false);
    if (merged) {
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      worldGroup.add(mesh);
    }
    geos.forEach((g) => g.dispose());
  });

  noShadowBatches.forEach((geos, mat) => {
    const merged = mergeGeometries(geos, false);
    if (merged) {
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
      roughness: 0.9,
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
    lightAnchors,
    beaconLight,
    minimapBuildings,
    minimapRoads,
    lootSpawns,
    workbenchPos,
    itemHitBoxes,
    smokeAnchors,
  };
}
