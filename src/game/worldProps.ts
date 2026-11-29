import * as THREE from 'three';
import { getForestBlend } from './terrain';
import type { ChunkBuildContext } from './worldCore';
import { addRectWithCutouts, hashPos } from './worldCore';

export function createChunkProps(ctx: ChunkBuildContext) {
  const {
    Materials,
    isSoftwareGl,
    savedState,
    metroCutouts,
    chunkGroup,
    colliders,
    interactables,
    lightAnchors,
    smokeAnchors,
    minimapRoads,
  } = ctx;

  function addDetailedBed(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(0, yBase + 0.22, 0, 1.45, 0.28, 2.15, Materials.darkWood, true, true);
    loc.p(0, yBase + 0.58, -1.02, 1.48, 0.82, 0.14, Materials.darkWood, false, true);
    loc.p(0, yBase + 0.42, -0.05, 1.32, 0.18, 1.92, Materials.pillowWhite, false, true);
    loc.p(0, yBase + 0.45, 0.35, 1.34, 0.16, 1.15, Materials.bedRed, false, true);
    loc.p(-0.34, yBase + 0.56, -0.68, 0.5, 0.14, 0.36, Materials.pillowWhite, false, true);
    loc.p(0.34, yBase + 0.56, -0.68, 0.5, 0.14, 0.36, Materials.pillowWhite, false, true);
  }

  function addDetailedSofa(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(0, yBase + 0.16, 0, 2.1, 0.24, 0.92, Materials.darkWood, true, true);
    loc.p(-0.5, yBase + 0.36, 0.04, 0.92, 0.2, 0.82, Materials.sofaBlue, false, true);
    loc.p(0.5, yBase + 0.36, 0.04, 0.92, 0.2, 0.82, Materials.sofaBlue, false, true);
    loc.p(0, yBase + 0.65, -0.34, 2.1, 0.56, 0.24, Materials.sofaBlue, true, true);
    loc.p(-0.98, yBase + 0.48, 0.14, 0.22, 0.52, 0.68, Materials.sofaBlue, false, true);
    loc.p(0.98, yBase + 0.48, 0.14, 0.22, 0.52, 0.68, Materials.sofaBlue, false, true);
    loc.p(-0.62, yBase + 0.54, -0.1, 0.34, 0.28, 0.2, Materials.pillowWhite, false, true);
  }

  function addDetailedDiningSet(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    [
      [-0.68, -0.46],
      [0.68, -0.46],
      [-0.68, 0.46],
      [0.68, 0.46],
    ].forEach(([lx, lz]) => loc.p(lx, yBase + 0.36, lz, 0.12, 0.72, 0.12, Materials.darkWood, false, true));
    loc.p(0, yBase + 0.76, 0, 1.65, 0.12, 1.15, Materials.wood, true, true);
    loc.p(-0.35, yBase + 0.84, 0.15, 0.3, 0.04, 0.3, Materials.pillowWhite, false, false);
    loc.p(0.32, yBase + 0.9, -0.12, 0.12, 0.18, 0.12, Materials.redMetal, false, false);
    [-0.95, 0.95].forEach((cxOff) => {
      loc.p(cxOff, yBase + 0.24, 0, 0.46, 0.44, 0.46, Materials.darkWood, false, true);
      loc.p(cxOff * 1.18, yBase + 0.68, 0, 0.1, 0.52, 0.46, Materials.darkWood, false, true);
    });
  }

  function addDetailedKitchen(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(-0.45, yBase + 0.42, 0, 1.65, 0.84, 0.82, Materials.wood, true, true);
    loc.p(-0.45, yBase + 0.88, 0, 1.72, 0.08, 0.88, Materials.whiteConcrete, false, false);
    loc.p(-0.85, yBase + 0.93, 0, 0.48, 0.04, 0.45, Materials.silverCar, false, false);
    loc.p(-0.85, yBase + 1.05, -0.18, 0.08, 0.22, 0.12, Materials.metal, false, false);
    loc.p(-0.05, yBase + 0.94, 0, 0.52, 0.06, 0.52, Materials.metal, false, false);
    ctx.addInteractiveFridge(x, z, rotY, 0.85, yBase, 0);
    ctx.addInteractiveDrawer(
      x,
      z,
      rotY,
      -0.45,
      yBase + 0.52,
      0.22,
      0.72,
      0.34,
      0.44,
      Materials.darkWood,
      Materials.silverCar,
      ['food', 'water', 'scrap'],
      'Gaveta da Cozinha',
      0.65
    );
  }

  function addDetailedOfficeDesk(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(-0.66, yBase + 0.36, 0, 0.36, 0.72, 0.76, Materials.darkWood, false, true);
    loc.p(0.66, yBase + 0.36, 0, 0.36, 0.72, 0.76, Materials.darkWood, false, true);
    loc.p(0, yBase + 0.76, 0, 1.75, 0.1, 0.84, Materials.wood, true, true);
    loc.p(0, yBase + 1.04, -0.18, 0.68, 0.42, 0.08, Materials.metal, false, true);
    loc.p(0, yBase + 1.04, -0.13, 0.58, 0.34, 0.02, Materials.modernGlass, false, false);
    loc.p(0, yBase + 0.83, 0.12, 0.44, 0.04, 0.16, Materials.grimeConcrete, false, false);
    loc.p(0, yBase + 0.25, 0.68, 0.46, 0.44, 0.46, Materials.metal, false, true);
    loc.p(0, yBase + 0.66, 0.9, 0.46, 0.48, 0.1, Materials.sofaBlue, false, true);
    ctx.addInteractiveDrawer(
      x,
      z,
      rotY,
      0.66,
      yBase + 0.48,
      0.22,
      0.34,
      0.28,
      0.4,
      Materials.wood,
      Materials.silverCar,
      ['scrap', 'ammo', 'food'],
      'Gaveta da Mesa',
      0.6
    );
  }

  function addDetailedCabinetTv(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(0, yBase + 0.3, 0, 1.5, 0.6, 0.56, Materials.darkWood, true, true);
    loc.p(0, yBase + 0.92, 0, 1.05, 0.62, 0.1, Materials.metal, false, true);
    loc.p(0, yBase + 0.92, 0.05, 0.92, 0.5, 0.02, Materials.modernGlass, false, false);
    ctx.addInteractiveDrawer(
      x,
      z,
      rotY,
      0,
      yBase + 0.3,
      0.14,
      0.88,
      0.32,
      0.34,
      Materials.wood,
      Materials.silverCar,
      ['scrap', 'ammo', 'water'],
      'Gaveta do Rack',
      0.58
    );
  }

  function addCoffeeTableAndRug(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(0, yBase + 0.025, 0, 2.6, 0.04, 1.8, Materials.awningRed, false, false);
    loc.p(0, yBase + 0.36, 0, 1.35, 0.08, 0.78, Materials.wood, true, true);
    [
      [-0.55, -0.3],
      [0.55, -0.3],
      [-0.55, 0.3],
      [0.55, 0.3],
    ].forEach(([lx, lz]) => {
      loc.p(lx, yBase + 0.18, lz, 0.1, 0.32, 0.1, Materials.darkWood, false, false);
    });
    loc.p(-0.25, yBase + 0.44, 0.05, 0.28, 0.06, 0.22, Materials.pillowWhite, false, false);
  }

  function addWardrobe(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(0, yBase + 1.05, 0, 1.4, 2.1, 0.65, Materials.darkWood, true, true);
    loc.p(-0.34, yBase + 1.28, 0.34, 0.62, 1.35, 0.04, Materials.wood, false, false);
    loc.p(0.34, yBase + 1.28, 0.34, 0.62, 1.35, 0.04, Materials.wood, false, false);
    loc.p(-0.08, yBase + 1.22, 0.37, 0.05, 0.22, 0.04, Materials.silverCar, false, false);
    loc.p(0.08, yBase + 1.22, 0.37, 0.05, 0.22, 0.04, Materials.silverCar, false, false);
    ctx.addInteractiveDrawer(
      x,
      z,
      rotY,
      0,
      yBase + 0.34,
      0.16,
      1.16,
      0.38,
      0.4,
      Materials.wood,
      Materials.silverCar,
      ['food', 'water', 'medkit', 'scrap'],
      'Gaveta do Armário',
      0.62
    );
  }

  function addMedicalGurney(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    [
      [-0.52, -0.85],
      [0.52, -0.85],
      [-0.52, 0.85],
      [0.52, 0.85],
    ].forEach(([lx, lz]) => {
      loc.p(lx, yBase + 0.35, lz, 0.1, 0.7, 0.1, Materials.silverCar, false, true);
    });
    loc.p(0, yBase + 0.72, 0, 1.18, 0.1, 2.0, Materials.metal, true, true);
    loc.p(0, yBase + 0.84, 0, 1.1, 0.16, 1.9, Materials.pillowWhite, false, true);
    loc.p(0, yBase + 0.93, 0.25, 1.12, 0.06, 1.25, Materials.stuccoBlue, false, false);
    loc.p(0, yBase + 0.97, -0.72, 0.62, 0.12, 0.36, Materials.pillowWhite, false, true);
    loc.p(0.74, yBase + 0.95, -0.65, 0.06, 1.9, 0.06, Materials.silverCar, false, false);
    loc.p(0.74, yBase + 1.88, -0.65, 0.32, 0.05, 0.06, Materials.silverCar, false, false);
    loc.p(0.62, yBase + 1.68, -0.65, 0.14, 0.24, 0.08, Materials.modernGlass, false, false);
  }

  function addJailCellAndArmory(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(0, yBase + 0.15, 0, 4.4, 0.2, 0.24, Materials.metal, true, false);
    loc.p(0, yBase + 3.1, 0, 4.4, 0.22, 0.24, Materials.metal, true, false);
    for (let bx = -1.9; bx <= 1.9; bx += 0.48) {
      if (Math.abs(bx) < 0.55) continue;
      loc.p(bx, yBase + 1.6, 0, 0.1, 2.9, 0.1, Materials.metal, true, true);
    }
    loc.p(-1.1, yBase + 0.42, -1.6, 1.6, 0.14, 0.55, Materials.silverCar, true, true);
  }

  function addCheckoutCounter(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(0, yBase + 0.48, 0, 2.3, 0.96, 0.85, Materials.blueWall, true, true);
    loc.p(0, yBase + 0.98, 0, 2.4, 0.08, 0.92, Materials.silverCar, false, false);
    loc.p(-0.45, yBase + 1.04, 0, 1.15, 0.04, 0.56, Materials.metal, false, false);
    loc.p(0.62, yBase + 1.18, 0.05, 0.48, 0.32, 0.42, Materials.grimeConcrete, false, true);
    loc.p(0.62, yBase + 1.38, -0.06, 0.34, 0.22, 0.08, Materials.modernGlass, false, false);
  }

  function addSupermarketAisle(x: number, yBase: number, z: number, rotY = 0, len = 4.8): void {
    const loc = ctx.createLocal(x, z, rotY);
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
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(0, yBase + 0.16, 0, 5.2, 0.32, 2.8, Materials.cobble, true, false);
    loc.p(0, yBase + 0.82, 0.15, 2.4, 1.0, 1.0, Materials.darkWood, true, true);
    loc.p(0, yBase + 1.36, 0.15, 2.5, 0.1, 1.1, Materials.pillowWhite, false, false);
    loc.p(-0.85, yBase + 1.56, 0.15, 0.12, 0.32, 0.12, Materials.emberGlow, false, false);
    loc.p(0.85, yBase + 1.56, 0.15, 0.12, 0.32, 0.12, Materials.emberGlow, false, false);
    loc.p(0, yBase + 2.8, -1.1, 0.35, 2.6, 0.2, Materials.wood, false, true);
    loc.p(0, yBase + 3.25, -1.1, 1.5, 0.32, 0.2, Materials.wood, false, true);
  }

  function addMilitaryCotAndRadio(x: number, yBase: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    loc.p(-1.2, yBase + 0.35, 0, 0.95, 0.25, 2.0, Materials.oliveCanvas, true, true);
    loc.p(1.0, yBase + 0.42, -0.4, 1.3, 0.84, 0.72, Materials.crate, true, true);
    loc.p(1.0, yBase + 1.05, -0.4, 0.72, 0.42, 0.48, Materials.metal, false, true);
    loc.p(1.22, yBase + 1.65, -0.5, 0.05, 1.1, 0.05, Materials.silverCar, false, false);
  }

  function buildStaircaseRotated(
    bx: number,
    bz: number,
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
    const loc = ctx.createLocal(bx, bz, rotY);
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
      loc.p(sx, topY - stepH * 0.5, sz, w, stepH, d, mat, true, i % 2 === 0);
      if (i > 0) {
        loc.p(sx, startY + i * stepH * 0.5, sz, w * 0.9, i * stepH, d * 0.7, mat, false, false);
      }
      if (i % 4 === 0 || i === smoothSteps - 1) {
        const offX = dirZ !== 0 ? width * 0.47 : 0;
        const offZ = dirX !== 0 ? width * 0.47 : 0;
        loc.p(sx - offX, topY + 0.46, sz - offZ, 0.08, 0.92, 0.08, railMat, false, false);
        loc.p(sx + offX, topY + 0.46, sz + offZ, 0.08, 0.92, 0.08, railMat, false, false);
      }
    }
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

  function buildCityBlockBase(
    bx: number,
    bz: number,
    w: number,
    d: number,
    withLamps = true,
    sidewalkMat: THREE.Material = Materials.sidewalk
  ): void {
    const curbW = 0.45;
    const xMin = bx - w / 2;
    const xMax = bx + w / 2;
    const zMin = bz - d / 2;
    const zMax = bz + d / 2;
    addRectWithCutouts(xMin + 0.02, xMax - 0.02, zMin + 0.02, zMax - 0.02, metroCutouts, (rx0, rx1, rz0, rz1) => {
      ctx.addBlock((rx0 + rx1) * 0.5, 0.08, (rz0 + rz1) * 0.5, rx1 - rx0, 0.16, rz1 - rz0, sidewalkMat, false, false);
    });
    ctx.addBlock(bx, 0.12, zMin + curbW / 2, w, 0.24, curbW, Materials.curb, false, false);
    ctx.addBlock(bx, 0.12, zMax - curbW / 2, w, 0.24, curbW, Materials.curb, false, false);
    ctx.addBlock(xMin + curbW / 2, 0.12, bz, curbW, 0.24, d - curbW * 2, Materials.curb, false, false);
    ctx.addBlock(xMax - curbW / 2, 0.12, bz, curbW, 0.24, d - curbW * 2, Materials.curb, false, false);
    minimapRoads.push({ x: xMin, z: zMin, w, d, kind: 'sidewalk' });

    ctx.addWeedCluster(xMin + 1.0, zMax - 1.0, 8, 1.4, 0.16);
    ctx.addWeedCluster(xMax - 1.0, zMin + 1.0, 8, 1.4, 0.16);
    ctx.addWeedCluster(bx - w * 0.25, zMax - 0.8, 6, 1.2, 0.16);
    ctx.addWeedCluster(bx + w * 0.25, zMin + 0.8, 6, 1.2, 0.16);
    ctx.addRubblePatch(bx + 0.5, zMin + 1.0, 5, 0.85, 0.16);
    ctx.addRubblePatch(bx - 1.8, zMax - 1.1, 4, 0.75, 0.16);
    ctx.addBlock(xMin + 1.0, 0.52, zMax - 2.6, 0.26, 0.72, 0.26, Materials.metal, false, false);
    ctx.addBlock(xMax - 1.0, 0.52, zMin + 2.6, 0.26, 0.72, 0.26, Materials.metal, false, false);

    if (withLamps) {
      ctx.buildStreetLamp(xMin + 1.2, zMin + 1.2, Math.PI);
      ctx.buildStreetLamp(xMax - 1.2, zMax - 1.2, 0);
      ctx.addTrashBin(xMin + 2.4, zMin + 1.1, 0.16);
      ctx.addTrashBin(xMax - 2.4, zMax - 1.1, 0.16);
      ctx.addHydrant(xMax - 2.3, zMin + 1.1, 0.16);
      ctx.addTrafficCone(xMin + 1.2, zMax - 1.2, 0.16);
    } else {
      ctx.addTrafficCone(xMax - 1.3, zMin + 1.3, 0.16);
    }
  }

  function buildRustedSchoolBus(x: number, z: number, rotY = 0): void {
    const loc = ctx.createLocal(x, z, rotY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const bw = 3.2 * c + 9.0 * s;
    const bd = 3.2 * s + 9.0 * c;
    colliders.push({ minX: x - bw / 2, maxX: x + bw / 2, minY: 0, maxY: 2.9, minZ: z - bd / 2, maxZ: z + bd / 2 });

    loc.p(0, 1.0, 0, 3.0, 1.4, 8.8, Materials.schoolBusRust, false, true);
    loc.p(0, 2.15, -0.35, 2.85, 1.25, 6.8, Materials.schoolBusRust, false, true);
    loc.p(0, 2.15, 3.06, 2.6, 0.85, 0.14, Materials.brokenWindow, false, true);
    loc.p(0, 0.96, 4.44, 1.85, 0.72, 0.14, Materials.rust, false, false);
    loc.p(0, 0.48, 4.48, 3.08, 0.24, 0.22, Materials.metal, false, true);
    loc.p(0, 0.48, -4.46, 3.08, 0.24, 0.22, Materials.metal, false, true);
    loc.p(-1.08, 0.96, 4.44, 0.34, 0.28, 0.1, Materials.headlightGlow, false, false);
    loc.p(1.08, 0.96, 4.44, 0.34, 0.28, 0.1, Materials.headlightGlow, false, false);
    for (let z0 = -3.0; z0 <= 2.4; z0 += 1.35) {
      loc.p(-1.44, 2.15, z0, 0.1, 0.78, 0.92, Materials.brokenWindow, false, true);
      loc.p(1.44, 2.15, z0, 0.1, 0.78, 0.92, Materials.brokenWindow, false, true);
    }
    [
      [-1.25, -2.7],
      [1.25, -2.7],
      [-1.25, 2.7],
      [1.25, 2.7],
    ].forEach(([wx, wz]) => {
      loc.p(wx, 0.48, wz, 0.46, 0.94, 0.94, Materials.metal, false, true);
      loc.p(wx + (wx < 0 ? -0.22 : 0.22), 0.48, wz, 0.08, 0.44, 0.44, Materials.rust, false, false);
    });
    loc.p(0.2, 2.84, -0.6, 2.4, 0.12, 3.8, Materials.moss, false, true);
    ctx.addWeedCluster(x, z, 7, 3.2, 0.04);
  }

  function buildVoxelCar(x: number, z: number, bodyMat: THREE.Material, rotY = 0, isPolice = false): void {
    const baseY = getForestBlend(x, z) > 0.05 ? ctx.terrainY(x, z) : 0;
    const loc = ctx.createLocal(x, z, rotY, baseY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const cw = 2.2 * c + 4.2 * s;
    const cd = 2.2 * s + 4.2 * c;
    colliders.push({ minX: x - cw / 2, maxX: x + cw / 2, minY: baseY, maxY: baseY + 1.55, minZ: z - cd / 2, maxZ: z + cd / 2 });

    loc.p(0, 0.65, 0, 2.1, 0.7, 4.2, bodyMat, false, true);
    loc.p(0, 1.25, -0.2, 1.85, 0.6, 2.2, bodyMat, false, true);
    loc.p(0, 1.25, 0.92, 1.75, 0.48, 0.12, Materials.brokenWindow, false, true);
    loc.p(0, 1.25, -1.32, 1.75, 0.48, 0.12, Materials.brokenWindow, false, true);
    loc.p(-0.94, 1.25, -0.2, 0.08, 0.44, 1.65, Materials.brokenWindow, false, false);
    loc.p(0.94, 1.25, -0.2, 0.08, 0.44, 1.65, Materials.brokenWindow, false, false);
    loc.p(0, 0.36, 2.14, 2.16, 0.22, 0.16, Materials.metal, false, true);
    loc.p(0, 0.36, -2.14, 2.16, 0.22, 0.16, Materials.metal, false, true);
    loc.p(0, 0.66, 2.12, 0.92, 0.3, 0.08, Materials.rust, false, false);
    [
      [-1.0, 1.3],
      [1.0, 1.3],
      [-1.0, -1.3],
      [1.0, -1.3],
    ].forEach(([wx, wz]) => {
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

    const id = ctx.nextInteractId();
    const wasLooted = Boolean(savedState?.lootedIds.has(id));
    const isOpen = wasLooted || Boolean(savedState?.openedDoorIds.has(id));
    const openAngle = Math.PI * 0.42;

    const trunkHinge = loc.toWorld(0, -1.32);
    const trunkPivot = new THREE.Group();
    trunkPivot.rotation.order = 'YXZ';
    trunkPivot.position.set(trunkHinge[0], baseY + 1.01, trunkHinge[1]);
    trunkPivot.rotation.y = rotY;
    trunkPivot.rotation.x = isOpen ? openAngle : 0;
    const lidMesh = new THREE.Mesh(ctx.prepareStandaloneBoxGeo(1.94, 0.1, 0.76, bodyMat), bodyMat);
    lidMesh.position.set(0, 0.05, -0.38);
    lidMesh.castShadow = !isSoftwareGl;
    lidMesh.receiveShadow = true;
    const latchMesh = new THREE.Mesh(ctx.prepareStandaloneBoxGeo(0.28, 0.06, 0.06, Materials.silverCar), Materials.silverCar);
    latchMesh.position.set(0, 0.09, -0.73);
    trunkPivot.add(lidMesh, latchMesh);
    chunkGroup.add(trunkPivot);

    const [tx, tz] = loc.toWorld(0, -2.02);
    interactables.push({
      id,
      kind: 'trunk',
      x: tx,
      y: baseY + 0.9,
      z: tz,
      pivot: trunkPivot,
      isOpen,
      isBroken: false,
      looted: wasLooted,
      animProgress: isOpen ? 1 : 0,
      openDir: { x: -Math.sin(rotY), z: -Math.cos(rotY) },
      openAngle,
      closedAngle: 0,
      spawnOffsetY: 0.65,
      lootPool: isPolice ? ['ammo', 'medkit', 'grenade', 'scrap'] : ['food', 'water', 'scrap', 'ammo'],
      lootChance: isPolice ? 0.78 : 0.68,
      label: isPolice ? 'Porta-malas da Viatura' : 'Porta-malas',
    });

    if (baseY <= 0.05 && hashPos(x, z) > 0.65) {
      ctx.pushAlarmZone(x, 0.7, z, 5.2, 'Alarme do Carro');
    }
    ctx.addWeedCluster(x, z, 5, 2.1, baseY + 0.04);
  }

  function buildVoxelVan(x: number, z: number, bodyMat: THREE.Material, rotY = 0): void {
    const baseY = getForestBlend(x, z) > 0.05 ? ctx.terrainY(x, z) : 0;
    const loc = ctx.createLocal(x, z, rotY, baseY);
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
    [
      [-1.1, 1.6],
      [1.1, 1.6],
      [-1.1, -1.6],
      [1.1, -1.6],
    ].forEach(([wx, wz]) => {
      loc.p(wx, 0.4, wz, 0.36, 0.82, 0.82, Materials.metal, false, true);
      loc.p(wx + (wx < 0 ? -0.17 : 0.17), 0.4, wz, 0.06, 0.38, 0.38, Materials.grimeConcrete, false, false);
    });
    loc.p(-0.75, 0.72, 2.52, 0.36, 0.25, 0.08, Materials.headlightGlow, false, false);
    loc.p(0.75, 0.72, 2.52, 0.36, 0.25, 0.08, Materials.headlightGlow, false, false);

    const id = ctx.nextInteractId();
    const wasLooted = Boolean(savedState?.lootedIds.has(id));
    const isOpen = wasLooted || Boolean(savedState?.openedDoorIds.has(id));
    const openAngle = Math.PI * 0.44;

    const hatchHinge = loc.toWorld(0, -2.51);
    const hatchPivot = new THREE.Group();
    hatchPivot.rotation.order = 'YXZ';
    hatchPivot.position.set(hatchHinge[0], baseY + 1.92, hatchHinge[1]);
    hatchPivot.rotation.y = rotY;
    hatchPivot.rotation.x = isOpen ? openAngle : 0;
    const hatchLeaf = new THREE.Mesh(ctx.prepareStandaloneBoxGeo(2.05, 1.15, 0.12, bodyMat), bodyMat);
    hatchLeaf.position.set(0, -0.58, -0.06);
    hatchLeaf.castShadow = !isSoftwareGl;
    hatchLeaf.receiveShadow = true;
    const hatchHandle = new THREE.Mesh(ctx.prepareStandaloneBoxGeo(0.32, 0.08, 0.06, Materials.silverCar), Materials.silverCar);
    hatchHandle.position.set(0, -1.0, -0.14);
    hatchPivot.add(hatchLeaf, hatchHandle);
    chunkGroup.add(hatchPivot);

    const [tx, tz] = loc.toWorld(0, -2.55);
    interactables.push({
      id,
      kind: 'trunk',
      x: tx,
      y: baseY + 1.0,
      z: tz,
      pivot: hatchPivot,
      isOpen,
      isBroken: false,
      looted: wasLooted,
      animProgress: isOpen ? 1 : 0,
      openDir: { x: -Math.sin(rotY), z: -Math.cos(rotY) },
      openAngle,
      closedAngle: 0,
      spawnOffsetY: 0.75,
      lootPool: ['medkit', 'food', 'water', 'scrap', 'ammo'],
      lootChance: 0.74,
      label: 'Porta-malas da Van',
    });

    ctx.addWeedCluster(x, z, 5, 2.4, baseY + 0.04);
  }

  function buildCrashedHeli(bx: number, bz: number, rotY = 0): void {
    const loc = ctx.createLocal(bx, bz, rotY);
    const c = Math.abs(Math.cos(rotY));
    const s = Math.abs(Math.sin(rotY));
    const [fxCol, fzCol] = loc.toWorld(0, 0.8);
    const fw = 3.0 * c + 5.6 * s;
    const fd = 3.0 * s + 5.6 * c;
    colliders.push({ minX: fxCol - fw / 2, maxX: fxCol + fw / 2, minY: 0, maxY: 2.3, minZ: fzCol - fd / 2, maxZ: fzCol + fd / 2 });
    const [txCol, tzCol] = loc.toWorld(0, -3.2);
    const tw = 1.1 * c + 4.4 * s;
    const td = 1.1 * s + 4.4 * c;
    colliders.push({ minX: txCol - tw / 2, maxX: txCol + tw / 2, minY: 0.6, maxY: 2.2, minZ: tzCol - td / 2, maxZ: tzCol + td / 2 });

    loc.p(0, 1.15, 0.8, 2.9, 1.9, 5.4, Materials.militaryGreen, false, true, 0.14, 0, -0.18);
    loc.p(0, 1.2, 3.6, 2.3, 1.2, 1.4, Materials.brokenWindow, false, true, 0.25, 0, -0.18);
    loc.p(0, 1.5, -3.2, 0.95, 0.9, 4.6, Materials.militaryGreen, false, true, -0.12, 0, -0.18);
    loc.p(0, 2.45, -5.2, 0.35, 1.8, 1.1, Materials.rust, false, true, -0.1, 0, -0.2);
    loc.p(0, 2.35, 0.4, 7.4, 0.14, 0.45, Materials.metal, false, true, 0.1, 0.45, -0.18);
    loc.p(0, 2.35, 0.4, 0.45, 0.14, 7.4, Materials.metal, false, true, 0.1, 0.45, -0.18);

    loc.p(-0.4, 1.55, 0.2, 0.8, 0.65, 0.8, Materials.emberGlow, false, false);
    const [fx, fz] = loc.toWorld(-0.4, 0.2);
    lightAnchors.push({
      pos: new THREE.Vector3(fx, 1.8, fz),
      color: 0xff7b29,
      baseIntensity: 3.2,
      phase: Math.abs(bx + bz),
      flicker: true,
      nightOnly: false,
    });
    smokeAnchors.push({ x: fx, y: 2.0, z: fz });
    ctx.addRubblePatch(bx, bz, 8, 1.4, 0.02);

    const [lx1, lz1] = loc.toWorld(2.2, 1.5);
    const [lx2, lz2] = loc.toWorld(-2.4, -1.2);
    ctx.pushLootSpawn(lx1, 0.2, lz1, 'ammo');
    ctx.pushLootSpawn(lx2, 0.2, lz2, 'grenade');
  }

  function buildWreckPile(bx: number, bz: number, rotY = 0): void {
    const loc = ctx.createLocal(bx, bz, rotY);
    const [c1x, c1z] = loc.toWorld(-1.2, -0.8);
    buildVoxelCar(c1x, c1z, Materials.rustedRedCar, rotY + 0.38, false);
    const [c2x, c2z] = loc.toWorld(1.3, 1.2);
    buildVoxelCar(c2x, c2z, Materials.silverCar, rotY - 0.55, false);
    loc.p(0, 0.55, 2.9, 2.2, 1.0, 0.7, Materials.barrierStripe, true, true, 0, 0.2, 0);
    loc.p(-0.9, 1.05, -0.5, 0.55, 0.45, 0.55, Materials.emberGlow, false, false);
    const [sx, sz] = loc.toWorld(-0.9, -0.5);
    smokeAnchors.push({ x: sx, y: 1.35, z: sz });
    ctx.addRubblePatch(bx, bz, 6, 1.1, 0.02);
  }

  return {
    addDetailedBed,
    addDetailedSofa,
    addDetailedDiningSet,
    addDetailedKitchen,
    addDetailedOfficeDesk,
    addDetailedCabinetTv,
    addCoffeeTableAndRug,
    addWardrobe,
    addMedicalGurney,
    addMedicalCabinet: (x: number, yBase: number, z: number, rotY = 0) => {
      const loc = ctx.createLocal(x, z, rotY);
      loc.p(0, yBase + 1.0, 0, 1.5, 2.0, 0.56, Materials.whiteConcrete, true, true);
      loc.p(0, yBase + 1.42, 0.29, 1.25, 0.85, 0.04, Materials.modernGlass, false, false);
      loc.p(0, yBase + 1.42, 0.32, 0.36, 0.1, 0.025, Materials.redMetal, false, false);
      loc.p(0, yBase + 1.42, 0.32, 0.1, 0.36, 0.04, Materials.redMetal, false, false);
      ctx.addInteractiveDrawer(
        x,
        z,
        rotY,
        0,
        yBase + 0.52,
        0.12,
        1.24,
        0.64,
        0.38,
        Materials.silverCar,
        Materials.redMetal,
        ['medkit', 'water', 'medkit'],
        'Gaveta Médica',
        0.75
      );
    },
    addJailCellAndArmory,
    addCheckoutCounter,
    addSupermarketAisle,
    addChurchAltar,
    addMilitaryCotAndRadio,
    buildStaircaseRotated,
    buildCityBlockBase,
    buildRustedSchoolBus,
    buildVoxelCar,
    buildVoxelVan,
    buildCrashedHeli,
    buildWreckPile,
  };
}

export type ChunkProps = ReturnType<typeof createChunkProps>;
