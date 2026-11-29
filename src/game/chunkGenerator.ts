import * as THREE from 'three';
import {
  CHUNK_SIZE,
  CREEK_WATER_Y,
  getChunkBiome,
  getChunkFlatPad,
  getCoreDistrictOrder,
  getCreekDistance,
  getForestBlend,
  getHighwayAxis,
  getTerrainHeight,
  getTerrainProfile,
  getUrbanChunkBaseY,
  getUrbanStreetY,
  hashChunk01,
  hashChunkInt,
  type HighwayAxis,
} from './terrain';
import type { MaterialBank } from './textures';
import type { AnimalSpecies, BuiltWorldChunk, ChunkSavedState } from './types';
import { addRectWithCutouts, createChunkBuildContext, hashPos, type RectCutout } from './worldCore';
import { createChunkProps } from './worldProps';
import { createChunkBuildings } from './worldBuildings';

const METRO_CUTOUTS: RectCutout[] = [
  { minX: -18.35, maxX: -13.65, minZ: -47.8, maxZ: -39.6 },
  { minX: -18.35, maxX: -13.65, minZ: 39.6, maxZ: 47.8 },
];

type BlockDistrictKind =
  | 'residential'
  | 'downtown'
  | 'commercial'
  | 'industrial'
  | 'park'
  | 'hospital'
  | 'police'
  | 'bank'
  | 'market'
  | 'fire'
  | 'pharmacy'
  | 'diner'
  | 'school'
  | 'motel'
  | 'military'
  | 'construction'
  | 'church'
  | 'garage'
  | 'broadcast';

function isFlatChunk(cx: number, cz: number, seed: number): boolean {
  const b = getChunkBiome(cx, cz, seed);
  return b === 'plaza' || b === 'urban';
}

export function buildWorldChunk(
  cx: number,
  cz: number,
  seed: number,
  Materials: MaterialBank,
  isSoftwareGl: boolean,
  savedState?: ChunkSavedState
): BuiltWorldChunk {
  const bx = cx * CHUNK_SIZE;
  const bz = cz * CHUNK_SIZE;
  const half = CHUNK_SIZE * 0.5;
  const x0 = bx - half;
  const x1 = bx + half;
  const z0 = bz - half;
  const z1 = bz + half;

  const biome = getChunkBiome(cx, cz, seed);
  const profile = getTerrainProfile();
  const urbanBaseY = biome === 'urban' ? getUrbanChunkBaseY(cx, cz, seed) : 0;
  const useMetroCutouts = cx === 0 && Math.abs(cz) <= 1 ? METRO_CUTOUTS : [];

  const ctx = createChunkBuildContext(cx, cz, Materials, isSoftwareGl, savedState, useMetroCutouts);
  const props = createChunkProps(ctx);
  const buildings = createChunkBuildings(ctx, props);

  const carMaterials = [
    Materials.yellowMetal,
    Materials.yellowMetal,
    Materials.rustedRedCar,
    Materials.blueMetal,
    Materials.silverCar,
    Materials.rust,
  ];
  const houseWallMats = [
    Materials.brownstoneBrick,
    Materials.limestoneBlock,
    Materials.stuccoBeige,
    Materials.stuccoBlue,
    Materials.terracottaBrick,
    Materials.brick,
    Materials.brickCream,
    Materials.woodSiding,
  ];
  const roofMats = [Materials.slateRoof, Materials.wood, Materials.darkWood, Materials.grimeConcrete];

  const emitFlatGround = () => {
    // Emit block ground strictly inside the 44x44 interior ([±22]) so sloped perimeter streets never clip
    addRectWithCutouts(x0 + 5, x1 - 5, z0 + 5, z1 - 5, useMetroCutouts, (rx0, rx1, rz0, rz1) => {
      const gw = rx1 - rx0;
      const gd = rz1 - rz0;
      const gGeo = new THREE.BoxGeometry(gw, 0.8, gd);
      const uv = gGeo.attributes.uv;
      if (uv) {
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, uv.getX(i) * (gw / 3.2), uv.getY(i) * (gd / 3.2));
        }
        uv.needsUpdate = true;
      }
      const pos = gGeo.attributes.position;
      if (pos) {
        const cols = new Float32Array(pos.count * 3);
        cols.fill(0.95);
        gGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      }
      const gMesh = new THREE.Mesh(gGeo, Materials.grassGround);
      gMesh.position.set((rx0 + rx1) * 0.5, -0.4, (rz0 + rz1) * 0.5);
      gMesh.receiveShadow = true;
      gMesh.userData.isTerrainChunk = true;
      ctx.chunkGroup.add(gMesh);
    });

    // Solid retaining curb skirts under terraced blocks so elevated city blocks never float over lower neighbors
    if (useMetroCutouts.length === 0) {
      ctx.addBlock(bx - 21.8, -2.1, bz, 0.45, 4.2, 44, Materials.mossyStoneBrick, false, false);
      ctx.addBlock(bx + 21.8, -2.1, bz, 0.45, 4.2, 44, Materials.mossyStoneBrick, false, false);
      ctx.addBlock(bx, -2.1, bz - 21.8, 44, 4.2, 0.45, Materials.mossyStoneBrick, false, false);
      ctx.addBlock(bx, -2.1, bz + 21.8, 44, 4.2, 0.45, Materials.mossyStoneBrick, false, false);
    }
  };

  const emitDisplacedTerrain = () => {
    const segs = 20;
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
      const wz = z0 + tz * CHUNK_SIZE;
      for (let ix = 0; ix <= segs; ix++) {
        const tx = ix / segs;
        const wx = x0 + tx * CHUNK_SIZE;
        const wy = ctx.terrainY(wx, wz);

        positions[ptr] = wx;
        positions[ptr + 1] = wy;
        positions[ptr + 2] = wz;

        uvs[uvPtr] = wx / 3.2;
        uvs[uvPtr + 1] = wz / 3.2;

        // Finite-difference terrain slope so ridges & creek banks get realistic rock/soil contrast
        const hx = ctx.terrainY(wx + 1.5, wz);
        const hz = ctx.terrainY(wx, wz + 1.5);
        const slope = Math.hypot(hx - wy, hz - wy) / 1.5;

        let r = 0.96;
        let g = 0.99;
        let b = 0.92;
        if (wy < CREEK_WATER_Y - 0.45) {
          r = 0.40;
          g = 0.37;
          b = 0.32;
        } else if (wy < CREEK_WATER_Y + 0.42 && getForestBlend(wx, wz, seed) > 0.08) {
          r = 0.62;
          g = 0.59;
          b = 0.45;
        } else if (slope > 0.52) {
          const rockMix = Math.min(1, (slope - 0.52) / 0.55);
          r = 0.86 - rockMix * 0.24;
          g = 0.86 - rockMix * 0.27;
          b = 0.82 - rockMix * 0.24;
        } else if (wy > 13.0) {
          r = 0.80;
          g = 0.84;
          b = 0.72;
        } else if (biome === 'forest') {
          const mottle =
            0.82 +
            hashPos(wx * 0.16, wz * 0.16) * 0.14 +
            (Math.sin(wx * 0.12) * Math.cos(wz * 0.14) * 0.07);
          r = mottle * (profile.forestMix === 'burned_woods' ? 0.96 : 0.95);
          g = mottle * (profile.forestMix === 'burned_woods' ? 0.88 : 1.02);
          b = mottle * 0.88;
        } else {
          const shade = 0.92 + hashPos(wx * 0.22, wz * 0.22) * 0.1;
          r = shade;
          g = shade * 1.02;
          b = shade * 0.94;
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

    const avgTerrainY =
      (ctx.terrainY(bx, bz) +
        ctx.terrainY(x0 + 8, z0 + 8) +
        ctx.terrainY(x1 - 8, z1 - 8)) /
      3;
    let terrainMat = Materials.meadowGrass;
    if (biome === 'forest') {
      if (avgTerrainY > 9.5 || (profile.archetype === 'alpine_ridges' && avgTerrainY > 5.5)) {
        terrainMat = Materials.alpineRockGround;
      } else if (profile.forestMix === 'burned_woods') {
        terrainMat = Materials.ashForestGround;
      } else if (profile.forestMix === 'oak_highlands') {
        terrainMat = Materials.autumnForestGround;
      } else {
        terrainMat = Materials.forestGround;
      }
    } else if (biome === 'highway') {
      terrainMat = avgTerrainY > 9.0 ? Materials.alpineRockGround : Materials.meadowGrass;
    }

    const tMesh = new THREE.Mesh(tGeo, terrainMat);
    tMesh.receiveShadow = true;
    tMesh.userData.isTerrainChunk = true;
    ctx.chunkGroup.add(tMesh);
  };

  const emitStreetStrip = (rx0: number, rx1: number, rz0: number, rz1: number, segX: number, segZ: number) => {
    const mx = (rx0 + rx1) * 0.5;
    const mz = (rz0 + rz1) * 0.5;
    const ys = [
      getUrbanStreetY(rx0 + 0.05, rz0 + 0.05, seed) - urbanBaseY,
      getUrbanStreetY(rx1 - 0.05, rz0 + 0.05, seed) - urbanBaseY,
      getUrbanStreetY(rx0 + 0.05, rz1 - 0.05, seed) - urbanBaseY,
      getUrbanStreetY(rx1 - 0.05, rz1 - 0.05, seed) - urbanBaseY,
      getUrbanStreetY(mx, mz, seed) - urbanBaseY,
    ];
    let minY = ys[0];
    let maxY = ys[0];
    for (let i = 1; i < ys.length; i++) {
      if (ys[i] < minY) minY = ys[i];
      if (ys[i] > maxY) maxY = ys[i];
    }
    if (maxY - minY < 0.025) {
      ctx.addWorldAlignedRoad(mx, mz, rx1 - rx0, rz1 - rz0, ys[4]);
    } else {
      ctx.addSlopedRoadGrid(rx0, rx1, rz0, rz1, segX, segZ, (wx, wz) => getUrbanStreetY(wx, wz, seed) - urbanBaseY);
    }
  };

  const emitUrbanPerimeterRoads = () => {
    // 4 straight 5m street strips + 4 corner 5x5 intersections (sloped seamlessly when blocks differ in altitude)
    emitStreetStrip(bx - 27, bx - 22, bz - 22, bz + 22, 2, 12);
    emitStreetStrip(bx + 22, bx + 27, bz - 22, bz + 22, 2, 12);
    emitStreetStrip(bx - 22, bx + 22, bz - 27, bz - 22, 12, 2);
    emitStreetStrip(bx - 22, bx + 22, bz + 22, bz + 27, 12, 2);
    emitStreetStrip(bx - 27, bx - 22, bz - 27, bz - 22, 2, 2);
    emitStreetStrip(bx + 22, bx + 27, bz - 27, bz - 22, 2, 2);
    emitStreetStrip(bx - 27, bx - 22, bz + 22, bz + 27, 2, 2);
    emitStreetStrip(bx + 22, bx + 27, bz + 22, bz + 27, 2, 2);

    ctx.minimapRoads.push({ x: x0, z: z0, w: 5, d: CHUNK_SIZE, kind: 'road' });
    ctx.minimapRoads.push({ x: x1 - 5, z: z0, w: 5, d: CHUNK_SIZE, kind: 'road' });
    ctx.minimapRoads.push({ x: x0 + 5, z: z0, w: CHUNK_SIZE - 10, d: 5, kind: 'road' });
    ctx.minimapRoads.push({ x: x0 + 5, z: z1 - 5, w: CHUNK_SIZE - 10, d: 5, kind: 'road' });

    // Center dashed lane markings along shared seams where slope is gentle
    if (isFlatChunk(cx + 1, cz, seed)) {
      for (let dz = -18; dz <= 18; dz += 9) {
        const syA = getUrbanStreetY(bx + 26.85, bz + dz - 1.5, seed);
        const syB = getUrbanStreetY(bx + 26.85, bz + dz + 1.5, seed);
        if (Math.abs(syA - syB) < 0.14) {
          ctx.addBlock(bx + 26.85, (syA + syB) * 0.5 - urbanBaseY + 0.045, bz + dz, 0.28, 0.015, 3.8, Materials.roadStripe, false, false);
        }
      }
    }
    if (isFlatChunk(cx, cz + 1, seed)) {
      for (let dx = -18; dx <= 18; dx += 9) {
        const syA = getUrbanStreetY(bx + dx - 1.5, bz + 26.85, seed);
        const syB = getUrbanStreetY(bx + dx + 1.5, bz + 26.85, seed);
        if (Math.abs(syA - syB) < 0.14) {
          ctx.addBlock(bx + dx, (syA + syB) * 0.5 - urbanBaseY + 0.045, bz + 26.85, 3.8, 0.015, 0.28, Materials.roadStripe, false, false);
        }
      }
    }

    // Crosswalks on flat avenue approaches
    if ((cx !== 0 || cz !== 0) && (Math.abs(cx) + Math.abs(cz)) % 2 === 0) {
      const northFlat = Math.abs(getUrbanStreetY(bx, bz - 24.5, seed) - urbanBaseY) < 0.08;
      const westFlat = Math.abs(getUrbanStreetY(bx - 24.5, bz, seed) - urbanBaseY) < 0.08;
      for (let s = -3; s <= 3; s += 1.5) {
        if (northFlat) ctx.addBlock(bx + s, 0.048, bz - 23.6, 0.75, 0.02, 2.2, Materials.roadStripe, false, false);
        if (westFlat) ctx.addBlock(bx - 23.6, 0.048, bz + s, 2.2, 0.02, 0.75, Materials.roadStripe, false, false);
      }
    }

    // Sparse street vehicles strictly on level street edges (prevents clipping into sloped avenues)
    const rRoad = hashChunk01(cx, cz, seed, 401);
    if (cx !== 0 || cz !== 0) {
      const wFlat = Math.abs(getUrbanChunkBaseY(cx - 1, cz, seed) - urbanBaseY) < 0.05;
      const eFlat = Math.abs(getUrbanChunkBaseY(cx + 1, cz, seed) - urbanBaseY) < 0.05;
      const nFlat = Math.abs(getUrbanChunkBaseY(cx, cz - 1, seed) - urbanBaseY) < 0.05;
      const sFlat = Math.abs(getUrbanChunkBaseY(cx, cz + 1, seed) - urbanBaseY) < 0.05;

      if (rRoad < 0.34) {
        const carMat = carMaterials[hashChunkInt(cx, cz, seed, 403) % carMaterials.length];
        const side = hashChunkInt(cx, cz, seed, 405) % 4;
        const offset = (hashChunk01(cx, cz, seed, 407) - 0.5) * 20;
        if (side === 0 && wFlat) props.buildVoxelCar(bx - 24.4, bz + offset, carMat, 0, rRoad < 0.06);
        else if (side === 1 && eFlat) props.buildVoxelCar(bx + 24.4, bz + offset, carMat, Math.PI, rRoad < 0.06);
        else if (side === 2 && nFlat) props.buildVoxelCar(bx + offset, bz - 24.4, carMat, Math.PI / 2, rRoad < 0.06);
        else if (sFlat) props.buildVoxelCar(bx + offset, bz + 24.4, carMat, -Math.PI / 2, rRoad < 0.06);
      } else if (rRoad < 0.48) {
        const isEast = hashChunkInt(cx, cz, seed, 409) % 2 === 0;
        const vz = bz + (hashChunk01(cx, cz, seed, 411) - 0.5) * 16;
        const vx = bx + (hashChunk01(cx, cz, seed, 413) - 0.5) * 16;
        if (isEast && eFlat) props.buildVoxelVan(bx + 24.4, vz, Materials.whiteVan, Math.PI);
        else if (nFlat) props.buildRustedSchoolBus(vx, bz - 24.4, Math.PI / 2);
      } else if (rRoad < 0.58 && wFlat) {
        props.buildWreckPile(bx - 24.4, bz + 6, 0.25);
      } else if (rRoad < 0.63 && Math.abs(cx) + Math.abs(cz) >= 2 && eFlat) {
        props.buildCrashedHeli(bx + 24.2, bz - 4, 0.4);
      }

      const rProp = hashChunk01(cx, cz, seed, 421);
      if (rProp < 0.26) {
        ctx.addExplosiveBarrel(bx - 21.8, bz - 14, 0.16);
      } else if (rProp < 0.45) {
        ctx.addBusStop(bx + 21.4, bz + 10, -Math.PI / 2, 0.16);
      } else if (rProp < 0.65) {
        ctx.addFireBarrel(bx - 21.6, bz + 16, 0.16);
      }
      if (hashChunk01(cx, cz, seed, 431) < 0.35) {
        ctx.addTrafficLight(bx - 21.6, bz - 21.6, 0.16);
      }
      if (hashChunk01(cx, cz, seed, 439) < 0.25) {
        ctx.addStreetSign(bx + 21.6, bz - 21.6, 'stop', 0.16);
      }
    }
  };

  const getDistrictKind = (): BlockDistrictKind => {
    // Seed-shuffled essential core ring around Central Plaza so every seed rearranges city layout!
    const coreCoords: Array<[number, number]> = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    const coreOrder = getCoreDistrictOrder();
    for (let i = 0; i < coreCoords.length; i++) {
      if (coreCoords[i][0] === cx && coreCoords[i][1] === cz) {
        return coreOrder[i];
      }
    }

    const ring = Math.max(Math.abs(cx), Math.abs(cz));
    const h = hashChunk01(cx, cz, seed, 503);
    if (ring === 2) {
      if (h < 0.12) return 'downtown';
      if (h < 0.22) return 'construction';
      if (h < 0.31) return 'motel';
      if (h < 0.40) return 'church';
      if (h < 0.50) return 'military';
      if (h < 0.60) return 'commercial';
      if (h < 0.69) return 'industrial';
      if (h < 0.78) return 'garage';
      if (h < 0.85) return 'broadcast';
      if (h < 0.92) return 'park';
      return 'residential';
    }
    if (h < 0.08) return 'hospital';
    if (h < 0.15) return 'police';
    if (h < 0.22) return 'pharmacy';
    if (h < 0.29) return 'market';
    if (h < 0.36) return 'fire';
    if (h < 0.43) return 'bank';
    if (h < 0.51) return 'downtown';
    if (h < 0.58) return 'industrial';
    if (h < 0.65) return 'commercial';
    if (h < 0.71) return 'school';
    if (h < 0.77) return 'motel';
    if (h < 0.83) return 'garage';
    if (h < 0.89) return 'broadcast';
    if (h < 0.94) return 'park';
    return 'residential';
  };

  const populateQuadResidentialOrFiller = (qx: number, qz: number, rotY: number, salt: number) => {
    const r = hashChunk01(cx, cz, seed, salt);
    const ring = Math.max(Math.abs(cx), Math.abs(cz));
    const wMat = houseWallMats[hashChunkInt(cx, cz, seed, salt + 1) % houseWallMats.length];
    const rMat = roofMats[hashChunkInt(cx, cz, seed, salt + 2) % roofMats.length];
    const altRot = rotY + (hashChunkInt(cx, cz, seed, salt + 3) % 2 === 0 ? 0 : Math.PI / 2);
    const tallFloors = ring <= 2 ? 7 + (salt % 3) : 5 + (salt % 3);

    if (r < 0.22) {
      buildings.buildNycBrownstone(qx, qz, rotY, 3 + (salt % 2));
    } else if (r < 0.36) {
      buildings.buildNycMidtownCorner(qx, qz, rotY, 4 + (salt % 3));
    } else if (r < 0.50) {
      buildings.buildNycTallGlassTower(qx, qz, rotY, tallFloors);
    } else if (r < 0.62) {
      buildings.buildNycArtDecoSkyscraper(qx, qz, rotY, tallFloors + 1);
    } else if (r < 0.72) {
      buildings.buildBrickApartmentBlock(qx, qz, rotY, 4 + (salt % 2), wMat);
    } else if (r < 0.80) {
      buildings.buildCornerShop(qx, qz, altRot, wMat);
    } else if (r < 0.87) {
      buildings.buildGlassOfficeTower(qx, qz, rotY, 5 + (salt % 2));
    } else if (r < 0.93) {
      buildings.buildExplorableHouse(qx, qz, rotY, 10, 10, wMat, rMat, true, false);
    } else if (r < 0.97) {
      buildings.buildSkeletalSkyscraper(qx, qz, rotY, 5 + (salt % 2), r < 0.95);
    } else {
      ctx.buildVoxelTree(qx - 3.5, qz + 2.5, 'oak');
      ctx.buildVoxelTree(qx + 3.5, qz - 2.5, 'pine');
      ctx.addBench(qx, qz + 3, rotY, 0.16);
      ctx.addPlanterBox(qx, qz - 1, true);
    }
  };

  // ==================== BIOME BUILD DISPATCH ====================

  if (biome === 'plaza') {
    emitFlatGround();
    emitUrbanPerimeterRoads();

    // Avenues leaving Plaza Central ([-13..13]) out to the 4 perimeter streets ([±22..±27])
    ctx.addWorldAlignedRoad(0, -17.5, 10, 9, 0);
    ctx.addWorldAlignedRoad(0, 17.5, 10, 9, 0);
    ctx.addWorldAlignedRoad(-17.5, 0, 9, 10, 0);
    ctx.addWorldAlignedRoad(17.5, 0, 9, 10, 0);
    ctx.minimapRoads.push({ x: -5, z: -22, w: 10, d: 9, kind: 'road' });
    ctx.minimapRoads.push({ x: -5, z: 13, w: 10, d: 9, kind: 'road' });
    ctx.minimapRoads.push({ x: -22, z: -5, w: 9, d: 10, kind: 'road' });
    ctx.minimapRoads.push({ x: 13, z: -5, w: 9, d: 10, kind: 'road' });

    // Crosswalks around Central Plaza
    for (let s = -3; s <= 3; s += 1.5) {
      ctx.addBlock(s, 0.048, -14.6, 0.75, 0.02, 2.2, Materials.roadStripe, false, false);
      ctx.addBlock(s, 0.048, 14.6, 0.75, 0.02, 2.2, Materials.roadStripe, false, false);
      ctx.addBlock(-14.6, 0.048, s, 2.2, 0.02, 0.75, Materials.roadStripe, false, false);
      ctx.addBlock(14.6, 0.048, s, 2.2, 0.02, 0.75, Materials.roadStripe, false, false);
    }

    // 4 Corner Sidewalk Quadrants around Plaza Central ([±5..±22] excluding [-13..13])
    const quadCorners: Array<[number, number, number, number]> = [
      [-17.5, -17.5, 9, 9],
      [17.5, -17.5, 9, 9],
      [-17.5, 17.5, 9, 9],
      [17.5, 17.5, 9, 9],
    ];
    quadCorners.forEach(([qx, qz, qw, qd]) => {
      ctx.addBlock(qx, 0.08, qz, qw, 0.16, qd, Materials.nycSidewalk, false, false);
    });
    ctx.addBlock(-9, 0.08, -17.5, 8, 0.16, 9, Materials.nycSidewalk, false, false);
    ctx.addBlock(9, 0.08, -17.5, 8, 0.16, 9, Materials.nycSidewalk, false, false);
    ctx.addBlock(-9, 0.08, 17.5, 8, 0.16, 9, Materials.nycSidewalk, false, false);
    ctx.addBlock(9, 0.08, 17.5, 8, 0.16, 9, Materials.nycSidewalk, false, false);
    ctx.addBlock(-17.5, 0.08, -9, 9, 0.16, 8, Materials.nycSidewalk, false, false);
    ctx.addBlock(17.5, 0.08, -9, 9, 0.16, 8, Materials.nycSidewalk, false, false);
    ctx.addBlock(-17.5, 0.08, 9, 9, 0.16, 8, Materials.nycSidewalk, false, false);
    ctx.addBlock(17.5, 0.08, 9, 9, 0.16, 8, Materials.nycSidewalk, false, false);

    buildings.buildPlazaCentral();
    buildings.buildMetroTunnelSlice(-16, -27, 27, false, false, true);

    ctx.addNewsstand(15.5, 15.5, Math.PI, 0.16);
    ctx.addNewsstand(-15.5, -15.5, 0, 0.16);
    props.buildRustedSchoolBus(-16.5, -18.5, Math.PI / 2);
    props.buildVoxelCar(16.8, 18.2, Materials.yellowMetal, Math.PI * 0.5, false);
    props.buildVoxelCar(-18.2, 10.5, Materials.yellowMetal, Math.PI, false);
    props.buildVoxelCar(2.6, -24.4, Materials.policeCar, Math.PI * 0.5, true);
    ctx.addBusStop(6.5, 17.2, -Math.PI / 2, 0.16);
    ctx.addBusStop(-6.5, -17.2, Math.PI / 2, 0.16);
    ctx.buildStreetLamp(-13.8, -13.8, 0);
    ctx.buildStreetLamp(13.8, 13.8, Math.PI);
    ctx.buildStreetLamp(-13.8, 13.8, Math.PI * 0.5);
    ctx.buildStreetLamp(13.8, -13.8, -Math.PI * 0.5);
    ctx.buildVoxelTree(-20.2, -10.5, 'oak');
    ctx.buildVoxelTree(20.2, 10.5, 'oak');
    ctx.addSandbagWall(-6.8, -14.8, 0, 0.16);
    ctx.addSandbagWall(6.8, 14.8, Math.PI, 0.16);
    ctx.addExplosiveBarrel(11.5, -19.5, 0.16);
    ctx.pushLootSpawn(3.2, 0.3, 8.2, 'food');
    ctx.pushLootSpawn(-3.2, 0.3, 6.2, 'water');
  } else if (biome === 'urban') {
    emitFlatGround();
    emitUrbanPerimeterRoads();

    // Gateway corridor chunks connect city avenues directly to active cardinal highways at ring 4
    const isNsGateway =
      cx === 0 &&
      Math.abs(cz) === 3 &&
      ((cz < 0 && profile.highwayMask[0]) || (cz > 0 && profile.highwayMask[1]));
    const isEwGateway =
      cz === 0 &&
      Math.abs(cx) === 3 &&
      ((cx < 0 && profile.highwayMask[2]) || (cx > 0 && profile.highwayMask[3]));

    if (isNsGateway) {
      ctx.addWorldAlignedRoad(bx, bz, 12, 44, 0);
      ctx.minimapRoads.push({ x: bx - 6, z: bz - 22, w: 12, d: 44, kind: 'road' });
      for (let dz = -18; dz <= 18; dz += 9) {
        ctx.addBlock(bx, 0.045, bz + dz, 0.28, 0.015, 3.8, Materials.roadStripe, false, false);
      }
      props.buildCityBlockBase(bx - 14, bz, 16, 44, true, Materials.nycSidewalk);
      props.buildCityBlockBase(bx + 14, bz, 16, 44, true, Materials.nycSidewalk);
      buildings.buildNycMidtownCorner(bx - 14, bz - 11, Math.PI / 2, 5);
      buildings.buildGasStation(bx + 14, bz + 10, -Math.PI / 2);
      buildings.buildNycBrownstone(bx - 14, bz + 11, Math.PI / 2, 4);
      buildings.buildNycTallGlassTower(bx + 14, bz - 12, -Math.PI / 2, 7);
      props.buildVoxelCar(bx + 2.8, bz - 6, Materials.yellowMetal, 0.15, false);
      props.buildVoxelVan(bx - 2.8, bz + 8, Materials.whiteVan, Math.PI - 0.12);
    } else if (isEwGateway) {
      ctx.addWorldAlignedRoad(bx, bz, 44, 12, 0);
      ctx.minimapRoads.push({ x: bx - 22, z: bz - 6, w: 44, d: 12, kind: 'road' });
      for (let dx = -18; dx <= 18; dx += 9) {
        ctx.addBlock(bx + dx, 0.045, bz, 3.8, 0.015, 0.28, Materials.roadStripe, false, false);
      }
      props.buildCityBlockBase(bx, bz - 14, 44, 16, true, Materials.nycSidewalk);
      props.buildCityBlockBase(bx, bz + 14, 44, 16, true, Materials.nycSidewalk);
      buildings.buildAutoRepairGarage(bx - 11, bz - 14, 0);
      buildings.buildRetroDiner(bx + 11, bz + 14, Math.PI);
      buildings.buildNycBrownstone(bx + 11, bz - 14, 0, 4);
      buildings.buildNycMidtownCorner(bx - 12, bz + 14, Math.PI, 5);
      props.buildVoxelCar(bx - 6, bz + 2.8, Materials.yellowMetal, Math.PI / 2, false);
      props.buildRustedSchoolBus(bx + 9, bz - 2.6, -Math.PI / 2);
    } else {
      const district = getDistrictKind();
      const ring = Math.max(Math.abs(cx), Math.abs(cz));
      const useNycSidewalk =
        ring <= 2 ||
        district === 'downtown' ||
        district === 'bank' ||
        district === 'commercial' ||
        district === 'hospital' ||
        district === 'police' ||
        district === 'broadcast' ||
        district === 'park';
      const blockSidewalkMat = useNycSidewalk ? Materials.nycSidewalk : Materials.sidewalk;

      if (district === 'park') {
        props.buildCityBlockBase(bx, bz, 44, 44, true, Materials.nycSidewalk);
        ctx.addBlock(bx, 0.18, bz, 28, 0.06, 28, Materials.meadowGrass, false, false);
        ctx.addBlock(bx, 0.2, bz, 4.5, 0.07, 40, Materials.plazaMarble, false, false);
        ctx.addBlock(bx, 0.2, bz, 40, 0.07, 4.5, Materials.plazaMarble, false, false);
        ctx.buildVoxelTree(bx - 12, bz - 12, 'oak');
        ctx.buildVoxelTree(bx + 12, bz - 12, 'pine');
        ctx.buildVoxelTree(bx - 12, bz + 12, 'pine');
        ctx.buildVoxelTree(bx + 12, bz + 12, 'oak');
        ctx.buildVoxelTree(bx - 7, bz + 7, 'dead');
        ctx.addBench(bx - 4.2, bz - 6, Math.PI / 2, 0.22);
        ctx.addBench(bx + 4.2, bz + 6, -Math.PI / 2, 0.22);
        ctx.addPlanterBox(bx - 5, bz + 5, true);
        ctx.addPlanterBox(bx + 5, bz - 5, true);
        ctx.addCampfire(bx + 8, bz - 8, 0.22);
        ctx.addTallGrassPatch(bx - 10, bz - 6, 16, 4.5);
        ctx.addTallGrassPatch(bx + 10, bz + 8, 16, 4.5);
        ctx.pushLootSpawn(bx, 0.32, bz, 'water');
        ctx.pushLootSpawn(bx - 9, 0.32, bz + 9, 'food');
      } else {
        props.buildCityBlockBase(bx, bz, 44, 44, ring <= 2 || hashChunk01(cx, cz, seed, 509) < 0.65, blockSidewalkMat);

        // Connected Metro Entrances & Underground Tunnel Slices in (0, -1) and (0, 1)
        const hasNorthMetro = cx === 0 && cz === -1;
        const hasSouthMetro = cx === 0 && cz === 1;
        if (hasNorthMetro) {
          buildings.buildMetroEntrance(-16, -44, 0, true);
          buildings.buildMetroTunnelSlice(-16, -48, -27, true, false, false);
        }
        if (hasSouthMetro) {
          buildings.buildMetroEntrance(-16, 44, Math.PI, true);
          buildings.buildMetroTunnelSlice(-16, 27, 48, false, true, false);
        }

        // 4 quadrant centers inside the 44x44 block (each 22x22m)
        const qNW: [number, number, number] = [bx - 11, bz - 11, Math.PI];
        const qNE: [number, number, number] = [bx + 11, bz - 11, Math.PI / 2];
        const qSW: [number, number, number] = [bx - 11, bz + 11, -Math.PI / 2];
        const qSE: [number, number, number] = [bx + 11, bz + 11, 0];

        // Metro entrances sit in SW of (0,-1) and NW of (0,1); skip buildings on whichever slot overlaps!
        const swFree = !hasNorthMetro;
        const nwFree = !hasSouthMetro;

        switch (district) {
          case 'hospital':
            buildings.buildPoliceClinic(qNE[0], qNE[1], Math.PI, true);
            if (nwFree) {
              buildings.buildNycTallGlassTower(qNW[0], qNW[1], Math.PI, 7);
            }
            if (swFree) {
              buildings.buildNycBrownstone(qSW[0], qSW[1], 0, 4);
            }
            buildings.buildPharmacy(qSE[0], qSE[1], 0);
            props.buildVoxelVan(bx + 18.5, bz + 2, Materials.whiteVan, 0);
            break;

          case 'police':
            if (nwFree) {
              buildings.buildPoliceClinic(qNW[0], qNW[1], -Math.PI / 2, false);
            } else {
              buildings.buildPoliceClinic(qNE[0], qNE[1], Math.PI / 2, false);
            }
            if (nwFree) {
              buildings.buildNycArtDecoSkyscraper(qNE[0], qNE[1], Math.PI / 2, 8);
            }
            buildings.buildNycMidtownCorner(qSE[0], qSE[1], 0, 5);
            if (swFree) {
              buildings.buildNycBrownstone(qSW[0], qSW[1], 0, 4);
            }
            props.buildVoxelCar(bx - 17, bz + 18, Materials.policeCar, Math.PI / 2, true);
            break;

          case 'bank':
            buildings.buildCentralBank(qNE[0], qNE[1], 0);
            if (nwFree) {
              buildings.buildNycArtDecoSkyscraper(qNW[0], qNW[1], Math.PI, 9);
            }
            if (swFree) {
              buildings.buildNycTallGlassTower(qSW[0], qSW[1], 0, 7);
            }
            buildings.buildNycMidtownCorner(qSE[0], qSE[1], Math.PI / 2, 5);
            break;

          case 'market':
            if (nwFree) {
              buildings.buildSupermarket(qNW[0], qNW[1], -Math.PI / 2);
            } else {
              buildings.buildSupermarket(qNE[0], qNE[1], Math.PI / 2);
            }
            if (swFree) {
              buildings.buildGasStation(qSW[0], qSW[1], 0);
            }
            if (nwFree) {
              buildings.buildNycBrownstone(qNE[0], qNE[1], Math.PI, 4);
            }
            buildings.buildNycMidtownCorner(qSE[0], qSE[1], Math.PI / 2, 5);
            break;

          case 'fire':
            if (nwFree) {
              buildings.buildFireStation(qNW[0], qNW[1], Math.PI);
            } else {
              buildings.buildFireStation(qNE[0], qNE[1], Math.PI);
            }
            buildings.buildAutoRepairGarage(qSE[0], qSE[1], 0);
            if (nwFree) {
              buildings.buildNycBrownstone(qNE[0], qNE[1], Math.PI / 2, 4);
            }
            if (swFree) {
              buildings.buildMetroEntrance(qSW[0], qSW[1], 0, false);
            }
            break;

          case 'pharmacy':
            if (swFree) {
              buildings.buildPharmacy(qSW[0], qSW[1], 0);
            } else {
              buildings.buildPharmacy(qSE[0], qSE[1], 0);
            }
            if (nwFree) {
              buildings.buildNycBrownstone(qNW[0], qNW[1], Math.PI, 4);
            }
            buildings.buildNycMidtownCorner(qNE[0], qNE[1], Math.PI / 2, 5);
            if (swFree) {
              buildings.buildNycTallGlassTower(qSE[0], qSE[1], 0, 7);
            }
            break;

          case 'diner':
            buildings.buildRetroDiner(qNE[0], qNE[1], Math.PI);
            if (nwFree) {
              buildings.buildGasStation(qNW[0], qNW[1], -Math.PI / 2);
            }
            if (swFree) {
              buildings.buildNycBrownstone(qSW[0], qSW[1], 0, 4);
            }
            buildings.buildTwoStoryMotel(qSE[0], qSE[1], 0);
            break;

          case 'school':
            if (nwFree) {
              buildings.buildAbandonedSchool(qNW[0], qNW[1], 0);
            } else {
              buildings.buildAbandonedSchool(qSE[0], qSE[1], 0);
            }
            buildings.buildRuinedChurch(qNE[0], qNE[1], Math.PI / 2);
            if (swFree) {
              buildings.buildNycBrownstone(qSW[0], qSW[1], -Math.PI / 2, 4);
            }
            if (nwFree) {
              buildings.buildBrickApartmentBlock(qSE[0], qSE[1], 0, 4, Materials.brownstoneBrick);
            }
            props.buildRustedSchoolBus(bx - 10, bz + 19.2, Math.PI / 2);
            break;

          case 'garage':
            buildings.buildAutoRepairGarage(qNW[0], qNW[1], -Math.PI / 2);
            buildings.buildGasStation(qNE[0], qNE[1], Math.PI / 2);
            buildings.buildHardwareStore(qSE[0], qSE[1], 0);
            populateQuadResidentialOrFiller(qSW[0], qSW[1], qSW[2], 613);
            props.buildWreckPile(bx + 4, bz + 4, 0.6);
            break;

          case 'broadcast':
            buildings.buildRadioBroadcastStation(qNW[0], qNW[1], 0);
            buildings.buildNycArtDecoSkyscraper(qNE[0], qNE[1], Math.PI / 2, 9);
            buildings.buildNycMidtownCorner(qSW[0], qSW[1], qSW[2], 5);
            buildings.buildNycTallGlassTower(qSE[0], qSE[1], qSE[2], 7);
            break;

          case 'downtown': {
            const f1 = 7 + (hashChunkInt(cx, cz, seed, 601) % 3);
            const f2 = 6 + (hashChunkInt(cx, cz, seed, 603) % 3);
            if (hashChunk01(cx, cz, seed, 604) < 0.55) {
              buildings.buildNycArtDecoSkyscraper(qNW[0], qNW[1], qNW[2], f1 + 1);
            } else {
              buildings.buildNycTallGlassTower(qNW[0], qNW[1], qNW[2], f1);
            }
            buildings.buildNycMidtownCorner(qNE[0], qNE[1], qNE[2], 5 + (f2 % 2));
            buildings.buildNycTallGlassTower(qSE[0], qSE[1], qSE[2], f2 + 1);
            if (hashChunk01(cx, cz, seed, 606) < 0.5) {
              buildings.buildNycBrownstone(qSW[0], qSW[1], qSW[2], 4);
            } else {
              buildings.buildNycArtDecoSkyscraper(qSW[0], qSW[1], qSW[2], f1);
            }
            if (hashChunk01(cx, cz, seed, 607) < 0.5) {
              ctx.addBlock(bx, 11.4, bz - 11, 8.6, 0.35, 3.2, Materials.metal, true, true);
              ctx.addBlock(bx, 12.0, bz - 12.5, 8.6, 1.0, 0.22, Materials.rust, true, false);
              ctx.addBlock(bx, 12.0, bz - 9.5, 8.6, 1.0, 0.22, Materials.rust, true, false);
            }
            break;
          }

          case 'construction':
            buildings.buildConstructionSite(qNW[0], qNW[1], Math.PI);
            buildings.buildNycTallGlassTower(qSE[0], qSE[1], 0, 7);
            populateQuadResidentialOrFiller(qNE[0], qNE[1], qNE[2], 621);
            populateQuadResidentialOrFiller(qSW[0], qSW[1], qSW[2], 625);
            break;

          case 'motel':
            buildings.buildTwoStoryMotel(qNW[0], qNW[1], 0);
            buildings.buildGasStation(qSE[0], qSE[1], Math.PI / 2);
            populateQuadResidentialOrFiller(qNE[0], qNE[1], qNE[2], 631);
            populateQuadResidentialOrFiller(qSW[0], qSW[1], qSW[2], 635);
            break;

          case 'military':
            buildings.buildMilitaryCamp(qNW[0], qNW[1], 0);
            buildings.buildRadioBroadcastStation(qNE[0], qNE[1], Math.PI / 2);
            buildings.buildWarehouse(qSE[0], qSE[1], Math.PI);
            ctx.addSandbagWall(bx - 11, bz + 16, 0, 0.16);
            ctx.addExplosiveBarrel(bx - 8, bz + 12, 0.16);
            break;

          case 'commercial':
            buildings.buildSupermarket(qNW[0], qNW[1], 0);
            buildings.buildNycMidtownCorner(qNE[0], qNE[1], Math.PI / 2, 5);
            buildings.buildRetroDiner(qSW[0], qSW[1], -Math.PI / 2);
            buildings.buildNycTallGlassTower(qSE[0], qSE[1], qSE[2], 7);
            break;

          case 'industrial':
            buildings.buildWarehouse(qNW[0], qNW[1], -Math.PI / 2);
            buildings.buildAutoRepairGarage(qSE[0], qSE[1], Math.PI / 2);
            buildings.buildGasStation(qNE[0], qNE[1], Math.PI);
            ctx.addDumpster(bx - 12, bz + 12, 0, 0.16);
            ctx.addExplosiveBarrel(bx - 9, bz + 9, 0.16);
            break;

          case 'church':
            buildings.buildRuinedChurch(qNW[0], qNW[1], 0);
            buildings.buildNycBrownstone(qNE[0], qNE[1], qNE[2], 4);
            populateQuadResidentialOrFiller(qSE[0], qSE[1], qSE[2], 655);
            ctx.buildVoxelTree(bx - 11, bz + 12, 'dead');
            break;

          case 'residential':
          default:
            if (nwFree) populateQuadResidentialOrFiller(qNW[0], qNW[1], qNW[2], 661);
            populateQuadResidentialOrFiller(qNE[0], qNE[1], qNE[2], 667);
            if (swFree) populateQuadResidentialOrFiller(qSW[0], qSW[1], qSW[2], 673);
            populateQuadResidentialOrFiller(qSE[0], qSE[1], qSE[2], 679);
            break;
        }
      }
    }
  } else if (biome === 'highway') {
    const axis: HighwayAxis = getHighwayAxis(cx, cz, seed);
    emitDisplacedTerrain();

    if (axis === 'ns') {
      ctx.addWorldAlignedRoad(bx, bz, 12, CHUNK_SIZE, 0);
      ctx.minimapRoads.push({ x: bx - 6, z: z0, w: 12, d: CHUNK_SIZE, kind: 'road' });
      for (let dz = -22; dz <= 22; dz += 9) {
        ctx.addBlock(bx, 0.045, bz + dz, 0.28, 0.015, 3.8, Materials.roadStripe, false, false);
      }
      ctx.buildStreetLamp(bx - 6.8, bz - 14, Math.PI / 2);
      ctx.buildStreetLamp(bx + 6.8, bz + 14, -Math.PI / 2);
    } else {
      ctx.addWorldAlignedRoad(bx, bz, CHUNK_SIZE, 12, 0);
      ctx.minimapRoads.push({ x: x0, z: bz - 6, w: CHUNK_SIZE, d: 12, kind: 'road' });
      for (let dx = -22; dx <= 22; dx += 9) {
        ctx.addBlock(bx + dx, 0.045, bz, 3.8, 0.015, 0.28, Materials.roadStripe, false, false);
      }
      ctx.buildStreetLamp(bx - 14, bz - 6.8, 0);
      ctx.buildStreetLamp(bx + 14, bz + 6.8, Math.PI);
    }

    const pad = getChunkFlatPad(cx, cz, seed);
    if (pad && pad.kind === 'military_checkpoint') {
      buildings.buildMilitaryCheckpoint(pad.x, pad.z, pad.rotY);
    } else {
      const carMat = carMaterials[hashChunkInt(cx, cz, seed, 701) % carMaterials.length];
      if (axis === 'ns') {
        props.buildVoxelCar(bx - 3.2, bz + 6, carMat, 0.18, false);
        props.buildWreckPile(bx + 3.0, bz - 11, -0.3);
        ctx.addExplosiveBarrel(bx - 4.8, bz - 16, 0);
      } else {
        props.buildVoxelCar(bx + 6, bz - 3.2, carMat, Math.PI / 2 + 0.15, false);
        props.buildWreckPile(bx - 11, bz + 3.0, 1.3);
        ctx.addExplosiveBarrel(bx + 16, bz + 4.8, 0);
      }
    }

    // Highway shoulder pine & sequoia trees
    for (let i = 0; i < 6; i++) {
      const rx = x0 + 4 + hashChunk01(cx, cz, seed, 710 + i * 2) * (CHUNK_SIZE - 8);
      const rz = z0 + 4 + hashChunk01(cx, cz, seed, 711 + i * 2) * (CHUNK_SIZE - 8);
      if (axis === 'ns' && Math.abs(rx - bx) < 11.5) continue;
      if (axis === 'ew' && Math.abs(rz - bz) < 11.5) continue;
      if (getCreekDistance(rx, rz, seed) < 8.5) continue;
      if (hashChunk01(cx, cz, seed, 730 + i) < 0.45) {
        ctx.buildSequoiaTree(rx, rz);
      } else {
        ctx.buildVoxelTree(rx, rz, i % 2 === 0 ? 'pine' : 'oak');
      }
    }
  } else {
    // ==================== FOREST & WILDERNESS CHUNK ====================
    emitDisplacedTerrain();

    // 1. Creek Water Plane Quads & Shoreline Foliage (9x9 = 6m cells across 54m chunk)
    const waterCellSize = 6;
    const cellHalf = waterCellSize * 0.5;
    let bankPropsCount = 0;
    for (let ix = 0; ix < 9; ix++) {
      const wx = x0 + cellHalf + ix * waterCellSize;
      for (let iz = 0; iz < 9; iz++) {
        const wz = z0 + cellHalf + iz * waterCellSize;
        const dCreek = getCreekDistance(wx, wz, seed);
        if (dCreek < 7.2) {
          const wy = ctx.terrainY(wx, wz);
          if (wy < CREEK_WATER_Y + 0.16) {
            const wg = new THREE.PlaneGeometry(waterCellSize + 0.2, waterCellSize + 0.2);
            wg.rotateX(-Math.PI / 2);
            wg.translate(wx, CREEK_WATER_Y, wz);
            ctx.pushWaterGeo(wg);
            ctx.minimapRoads.push({
              x: wx - cellHalf,
              z: wz - cellHalf,
              w: waterCellSize,
              d: waterCellSize,
              kind: 'creek',
            });
          }
        } else if (dCreek < 10.6 && bankPropsCount < 8 && hashChunk01(cx * 9 + ix, cz * 9 + iz, seed, 809) < 0.34) {
          bankPropsCount++;
          const by = ctx.terrainY(wx, wz);
          if (by > CREEK_WATER_Y + 0.05) {
            ctx.addCattailCluster(wx, wz, 4, 1.3);
            if (bankPropsCount % 2 === 0) {
              ctx.addBoulder(wx + 0.8, wz - 0.6, hashPos(wx, wz) * Math.PI);
            }
          }
        }
      }
    }

    // 2. Deterministic Forest POI Pads (Cabins, Ranger Towers, Wooden Watchtowers, Quarantine Zones, Campsites)
    const pad = getChunkFlatPad(cx, cz, seed);
    if (pad) {
      if (pad.kind === 'quarantine_zone') {
        buildings.buildQuarantineZone(pad.x, pad.z, pad.rotY);
      } else if (pad.kind === 'ranger_post') {
        buildings.buildRangerWatchtower(pad.x, pad.z, pad.rotY);
      } else if (pad.kind === 'wooden_watchtower') {
        buildings.buildWoodenWatchtower(pad.x, pad.z, pad.rotY);
      } else if (pad.kind === 'cabin_forest') {
        buildings.buildForestCabin(pad.x, pad.z, pad.rotY);
      } else if (pad.kind === 'campsite_forest') {
        buildings.buildForestCampsite(pad.x, pad.z, pad.rotY);
      }
    }

    // 3. Cardinal Wilderness Dirt Trails & Bridges where trails cross creeks
    if (cx === 0 && Math.abs(cz) >= 6) {
      let minCreekD = 999;
      let crossZ = bz;
      for (let sampleZ = z0 + 4; sampleZ <= z1 - 4; sampleZ += 3) {
        const d = getCreekDistance(0, sampleZ, seed);
        if (d < minCreekD) {
          minCreekD = d;
          crossZ = sampleZ;
        }
      }
      if (minCreekD < 5.2 && !pad) {
        const eps = 2.0;
        const slope =
          (getCreekDistance(eps, crossZ, seed) - getCreekDistance(-eps, crossZ, seed)) /
          (eps * 2);
        ctx.buildWoodenBridge(0, crossZ, 15.6, 4.6, Math.atan(slope) * 0.65);
        ctx.addDirtTrailSegment(0, z0, 0, crossZ - 7.8, 4.4);
        ctx.addDirtTrailSegment(0, crossZ + 7.8, 0, z1, 4.4);
      } else {
        ctx.addDirtTrailSegment(0, z0, 0, z1, 4.4);
      }
      if (Math.abs(cz) % 2 === 0 && getCreekDistance(3.4, bz, seed) > 8) {
        ctx.buildTrailSignpost(3.4, bz, 0);
      }
    } else if (cz === 0 && Math.abs(cx) >= 6) {
      let minCreekD = 999;
      let crossX = bx;
      for (let sampleX = x0 + 4; sampleX <= x1 - 4; sampleX += 3) {
        const d = getCreekDistance(sampleX, 0, seed);
        if (d < minCreekD) {
          minCreekD = d;
          crossX = sampleX;
        }
      }
      if (minCreekD < 5.2 && !pad) {
        ctx.buildWoodenBridge(crossX, 0, 15.6, 4.6, Math.PI / 2);
        ctx.addDirtTrailSegment(x0, 0, crossX - 7.8, 0, 4.4);
        ctx.addDirtTrailSegment(crossX + 7.8, 0, x1, 0, 4.4);
      } else {
        ctx.addDirtTrailSegment(x0, 0, x1, 0, 4.4);
      }
      if (Math.abs(cx) % 2 === 0 && getCreekDistance(bx, 3.4, seed) > 8) {
        ctx.buildTrailSignpost(bx, 3.4, Math.PI / 2);
      }
    }

    // 4. Forest Trees, Sequoias, Boulders, Fallen Logs & Stumps tuned per world forestMix
    const seqCut = profile.forestMix === 'sequoia_belt' ? 0.42 : profile.forestMix === 'pine_taiga' ? 0.16 : 0.12;
    const pineCut = seqCut + (profile.forestMix === 'pine_taiga' ? 0.52 : profile.forestMix === 'burned_woods' ? 0.22 : 0.28);
    const oakCut = pineCut + (profile.forestMix === 'oak_highlands' ? 0.40 : 0.14);
    const deadCut = oakCut + (profile.forestMix === 'burned_woods' ? 0.30 : 0.06);

    for (let sx = 0; sx < 3; sx++) {
      for (let sz = 0; sz < 3; sz++) {
        const cellCenterX = x0 + 9 + sx * 18;
        const cellCenterZ = z0 + 9 + sz * 18;
        const saltBase = 900 + (sx * 3 + sz) * 7;
        const tx = cellCenterX + (hashChunk01(cx, cz, seed, saltBase) - 0.5) * 12;
        const tz = cellCenterZ + (hashChunk01(cx, cz, seed, saltBase + 1) - 0.5) * 12;

        if (getForestBlend(tx, tz, seed) < 0.35) continue;
        if (getCreekDistance(tx, tz, seed) < 8.5) continue;
        if (pad && Math.hypot(tx - pad.x, tz - pad.z) < pad.r + 3.5) continue;
        if (cx === 0 && Math.abs(tx) < 5.5) continue;
        if (cz === 0 && Math.abs(tz) < 5.5) continue;

        const roll = hashChunk01(cx, cz, seed, saltBase + 2);
        if (roll < seqCut) {
          ctx.buildSequoiaTree(tx, tz);
        } else if (roll < pineCut) {
          ctx.buildVoxelTree(tx, tz, 'pine');
        } else if (roll < oakCut) {
          ctx.buildVoxelTree(tx, tz, 'oak');
        } else if (roll < deadCut) {
          ctx.buildVoxelTree(tx, tz, 'dead');
        } else if (roll < deadCut + 0.05) {
          ctx.addFallenLog(tx, tz, hashChunk01(cx, cz, seed, saltBase + 3) * Math.PI);
        } else if (roll < 0.97) {
          ctx.addBoulder(tx, tz, hashChunk01(cx, cz, seed, saltBase + 3) * Math.PI);
        } else {
          ctx.buildTreeStump(tx, tz, hashChunk01(cx, cz, seed, saltBase + 3) * Math.PI);
        }
      }
    }

    // 5. Forest Floor Undergrowth (Ferns, Tall Grass, Mushrooms)
    for (let ux = 0; ux < 4; ux++) {
      for (let uz = 0; uz < 4; uz++) {
        const saltU = 1100 + (ux * 4 + uz) * 5;
        const gx = x0 + 6.75 + ux * 13.5 + (hashChunk01(cx, cz, seed, saltU) - 0.5) * 8;
        const gz = z0 + 6.75 + uz * 13.5 + (hashChunk01(cx, cz, seed, saltU + 1) - 0.5) * 8;
        if (getForestBlend(gx, gz, seed) < 0.25) continue;
        if (getCreekDistance(gx, gz, seed) < 7.5) continue;
        if (pad && Math.hypot(gx - pad.x, gz - pad.z) < pad.r + 1.5) continue;
        const gy = ctx.terrainY(gx, gz);
        if (gy < CREEK_WATER_Y + 0.14) continue;

        const r = hashChunk01(cx, cz, seed, saltU + 2);
        if (r < 0.44) {
          ctx.addForestFernCluster(gx, gz, 3, 2.8);
        } else if (r < 0.84) {
          ctx.addTallGrassPatch(gx, gz, 5, 3.2);
        } else {
          ctx.addWeedCluster(gx, gz, 3, 2.5);
        }
        if (r > 0.88) {
          ctx.addMushroomCluster(gx + 0.9, gz - 0.7, 2, 1.2);
        }
      }
    }

    // 6. Deterministic Chunk Wildlife Spawns
    const wildRoll = hashChunk01(cx, cz, seed, 1301);
    if (wildRoll < 0.58) {
      const ax = bx + (hashChunk01(cx, cz, seed, 1303) - 0.5) * 24;
      const az = bz + (hashChunk01(cx, cz, seed, 1305) - 0.5) * 24;
      const dCreek = getCreekDistance(ax, az, seed);
      const ay = ctx.terrainY(ax, az);
      if (wildRoll < 0.14) {
        ctx.animalSpawns.push({
          species: 'bird',
          x: ax,
          y: Math.max(24, ay + 24),
          z: az,
          angle: hashChunk01(cx, cz, seed, 1307) * Math.PI * 2,
        });
      } else if (dCreek > 8.2 && ay > CREEK_WATER_Y + 0.25 && (!pad || Math.hypot(ax - pad.x, az - pad.z) > pad.r + 3)) {
        const species: AnimalSpecies = wildRoll < 0.30 ? 'deer' : wildRoll < 0.44 ? 'fox' : 'rabbit';
        ctx.animalSpawns.push({
          species,
          x: ax,
          y: ay,
          z: az,
          angle: hashChunk01(cx, cz, seed, 1309) * Math.PI * 2,
        });
      }
    }
  }

  return ctx.finalizeChunk(biome, urbanBaseY);
}
