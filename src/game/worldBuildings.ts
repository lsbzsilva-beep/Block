import * as THREE from 'three';
import type { ChunkBuildContext } from './worldCore';
import { addRectWithCutouts } from './worldCore';
import type { ChunkProps } from './worldProps';

export function createChunkBuildings(ctx: ChunkBuildContext, props: ChunkProps) {
  const { Materials, chunkGroup, undergroundZones, minimapRoads, minimapMarkers } = ctx;

  function buildSkeletalSkyscraper(bx: number, bz: number, rotY = 0, floors = 5, hasBiohazardBanner = false): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 14;
    const floorH = 3.8;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'building', 'Arranha-Céu em Ruínas');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.cobble, true, false);
    const colOffsets = [-w / 2 + 0.5, -2.1, 2.1, w / 2 - 0.5];
    const maxH = floors * floorH;
    colOffsets.forEach((ox) => {
      colOffsets.forEach((oz) => {
        if (Math.abs(ox) <= 5 && Math.abs(oz) <= 5) return;
        const colH = maxH - (Math.abs(Math.round(ox + oz)) % 3) * 1.4;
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
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, d / 2 - 0.5, 2.5, 2.75, 0.24, Materials.darkWood, 'Porta da Torre');
      } else if (f < floors - 1) {
        loc.p(-4.0, yBase + 0.7, d / 2 - 0.5, 5.0, 1.4, 0.7, Materials.grimeConcrete, true, false);
        loc.p(3.8, yBase + 0.7, -d / 2 + 0.5, 5.2, 1.4, 0.7, Materials.grimeConcrete, true, false);
        loc.p(-4.8, yBase + 1.75, d / 2 - 0.5, 1.2, 0.8, 0.7, Materials.mossyStoneBrick, false, true);
        loc.p(4.4, yBase + 1.7, -d / 2 + 0.5, 1.4, 0.7, 0.7, Materials.mossyStoneBrick, false, true);
        loc.p(-1.2, yBase + 0.5, d / 2 - 0.5, 0.14, 1.1, 0.14, Materials.rust, false, false);
        loc.p(1.5, yBase + 0.45, -d / 2 + 0.5, 0.14, 1.0, 0.14, Materials.rust, false, false);
      } else {
        loc.p(-4.6, nextY + 0.45, d / 2 - 0.5, 2.2, 0.9, 0.8, Materials.mossyStoneBrick, false, true);
        loc.p(3.8, nextY + 0.55, -d / 2 + 0.5, 2.6, 1.1, 0.8, Materials.mossyStoneBrick, false, true);
        loc.p(0.6, nextY + 0.4, d / 2 - 0.5, 0.14, 1.1, 0.14, Materials.rust, false, false);
        loc.p(-2.2, nextY + 0.45, d / 2 - 0.5, 0.14, 1.2, 0.14, Materials.rust, false, false);
      }

      if (f === 0) {
        const [ox, oz] = loc.toWorld(-4.0, -3.5);
        props.addDetailedOfficeDesk(ox, yBase, oz, rotY);
        const [cx1, cz1] = loc.toWorld(-3.5, 3.2);
        props.addMilitaryCotAndRadio(cx1, yBase, cz1, rotY);
      } else if (f < 3) {
        loc.p(-0.2, yBase + 0.45, -3.2, 1.3, 0.9, 1.3, Materials.crate, true, true);
        loc.p(0.2, yBase + 0.45, 3.2, 1.2, 0.9, 1.4, Materials.crate, true, true);
      }

      if (f < 3) {
        if (f % 2 === 0) {
          loc.p(-1.75, nextY - 0.15, 0, 8.7, 0.3, 12.2, Materials.grimeConcrete, true, true);
          loc.p(4.35, nextY - 0.15, 4.2, 3.5, 0.3, 3.8, Materials.grimeConcrete, true, true);
          loc.p(4.35, nextY - 0.15, -4.5, 3.5, 0.3, 3.2, Materials.grimeConcrete, true, true);
          props.buildStaircaseRotated(bx, bz, rotY, 4.4, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.darkWood, floorH);
        } else {
          loc.p(1.75, nextY - 0.15, 0, 8.7, 0.3, 12.2, Materials.grimeConcrete, true, true);
          loc.p(-4.35, nextY - 0.15, -4.2, 3.5, 0.3, 3.8, Materials.grimeConcrete, true, true);
          loc.p(-4.35, nextY - 0.15, 4.5, 3.5, 0.3, 3.2, Materials.grimeConcrete, true, true);
          props.buildStaircaseRotated(bx, bz, rotY, -4.4, yBase, 2.35, 7, 0, -1.0, 1.9, Materials.darkWood, floorH);
        }
      }
    }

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
    ctx.addOvergrowth(lx1, lz1, 1.15, 0.16);
    const [lx2, lz2] = loc.toWorld(4, d / 2 + 1.5);
    ctx.addRubblePatch(lx2, lz2, 7, 1.1, 0.16);
    const [lx3, lz3] = loc.toWorld(-5.2, -d / 2 - 1.3);
    ctx.addWeedCluster(lx3, lz3, 8, 1.5, 0.16);

    const [sp1x, sp1z] = loc.toWorld(-2.4, 0);
    const [sp2x, sp2z] = loc.toWorld(-2.0, -2.0);
    const [sp3x, sp3z] = loc.toWorld(1.8, 2.2);
    ctx.pushLootSpawn(sp1x, 0.3, sp1z, 'scrap');
    ctx.pushLootSpawn(sp2x, 4.1, sp2z, 'ammo');
    ctx.pushLootSpawn(sp3x, 7.9, sp3z, hasBiohazardBanner ? 'medkit' : 'grenade');
  }

  function buildIntactBuilding(
    bx: number,
    bz: number,
    rotY = 0,
    floors = 3,
    wallMat: THREE.Material = Materials.terracottaBrick,
    floorMat: THREE.Material = Materials.parquetFloor
  ): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 12;
    const floorH = 3.8;
    const halfW = w / 2;
    const halfD = d / 2;
    const isOffice = wallMat === Materials.officePanel;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'building');

    const bVariant = Math.abs(Math.round(bx * 0.3 + bz * 0.7)) % 3;
    const trimMat = bVariant === 0 ? Materials.cobble : bVariant === 1 ? Materials.grimeConcrete : Materials.darkBrick;
    const canopyMat = isOffice ? Materials.metal : bVariant === 1 ? Materials.blueMetal : Materials.awningRed;

    loc.p(0, 0.18, 0, w + 0.5, 0.22, d + 0.5, floorMat, true, false);
    loc.p(0, 0.42, halfD - 0.11, w + 0.25, 0.52, 0.3, trimMat, false, true);
    loc.p(0, 0.42, -halfD + 0.11, w + 0.25, 0.52, 0.3, trimMat, false, true);
    [
      [-halfW + 0.25, -halfD + 0.25],
      [halfW - 0.25, -halfD + 0.25],
      [-halfW + 0.25, halfD - 0.25],
      [halfW - 0.25, halfD - 0.25],
    ].forEach(([px, pz]) => {
      loc.p(
        px,
        0.29 + (floors * floorH) / 2,
        pz,
        0.6,
        floors * floorH,
        0.6,
        isOffice ? Materials.grimeConcrete : trimMat,
        false,
        true
      );
    });
    loc.p(0, 3.05, halfD + 0.55, 3.4, 0.24, 1.3, canopyMat, false, true);

    for (let f = 0; f < floors; f++) {
      const yBase = 0.29 + f * floorH;
      const nextY = yBase + floorH;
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
            loc.p(
              wx,
              yBase + 1.85,
              wz,
              bw,
              1.5,
              bd,
              isOffice || f % 2 === 1 ? Materials.modernGlass : Materials.window,
              true,
              false
            );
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
        ctx.addInteractiveDoor(
          bx,
          bz,
          rotY,
          0,
          yBase,
          halfD - 0.4,
          2.45,
          2.75,
          0.22,
          doorMat,
          isOffice ? 'Porta do Escritório' : 'Porta do Prédio'
        );
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, -halfD + 0.4, 2.45, 2.75, 0.22, doorMat, 'Porta dos Fundos');
      }

      const partH = floorH - 0.3;
      loc.p(-3.75, yBase + partH / 2, 0, 4.9, partH, 0.45, Materials.stuccoBeige, true, false);
      loc.p(0, yBase + 3.05, 0, 2.6, 0.9, 0.45, Materials.stuccoBeige, true, false);
      loc.p(1.85, yBase + partH / 2, 0, 1.3, partH, 0.45, Materials.stuccoBeige, true, false);

      if (isOffice) {
        const [ox1, oz1] = loc.toWorld(-4.2, -3.4);
        props.addDetailedOfficeDesk(ox1, yBase, oz1, rotY);
        const [ox2, oz2] = loc.toWorld(-4.2, 3.4);
        props.addDetailedOfficeDesk(ox2, yBase, oz2, rotY + Math.PI);
        const [ox3, oz3] = loc.toWorld(1.2, -3.4);
        props.addDetailedOfficeDesk(ox3, yBase, oz3, rotY);
        loc.p(-1.2, yBase + 1.0, -4.8, 1.8, 2.0, 0.6, Materials.bookshelf, true, true);
        loc.p(1.4, yBase + 0.7, 4.6, 0.75, 1.4, 0.75, Materials.whiteConcrete, true, true);
        if (f === floors - 1) {
          ctx.addInteractiveSafe(bx, bz, rotY, -1.5, yBase, 4.4, ['ammo', 'scrap', 'grenade']);
        }
      } else {
        const [bedX, bedZ] = loc.toWorld(-4.6, -3.6);
        props.addDetailedBed(bedX, yBase, bedZ, rotY);
        const [wx, wz] = loc.toWorld(-1.6, -4.7);
        props.addWardrobe(wx, yBase, wz, rotY);
        const [sx, sz] = loc.toWorld(-4.0, 3.8);
        props.addDetailedSofa(sx, yBase, sz, rotY + Math.PI);
        const [ctxX, ctxZ] = loc.toWorld(-3.6, 2.2);
        props.addCoffeeTableAndRug(ctxX, yBase, ctxZ, rotY);
        const [tx, tz] = loc.toWorld(-1.0, 4.8);
        props.addDetailedCabinetTv(tx, yBase, tz, rotY + Math.PI);
        if (f === 0) {
          const [kx, kz] = loc.toWorld(1.4, -3.6);
          props.addDetailedKitchen(kx, yBase, kz, rotY);
        } else {
          const [dx, dz] = loc.toWorld(1.4, 3.2);
          props.addDetailedDiningSet(dx, yBase, dz, rotY);
        }
      }

      const slabY = nextY - 0.15;
      loc.p(-1.775, slabY, 0, 8.85, 0.3, d - 1.66, floorMat, true, true);
      loc.p(4.45, slabY, -4.1, 3.55, 0.3, 2.2, floorMat, true, true);
      loc.p(4.45, slabY, 3.75, 3.55, 0.3, 2.9, floorMat, true, true);
      props.buildStaircaseRotated(bx, bz, rotY, 4.45, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.wood, floorH);
    }

    const roofY = 0.29 + floors * floorH;
    loc.p(0, roofY + 0.52, -halfD + 0.3, w, 1.0, 0.5, Materials.grimeConcrete, true, true);
    loc.p(0, roofY + 0.52, halfD - 0.3, w, 1.0, 0.5, Materials.grimeConcrete, true, true);
    loc.p(-halfW + 0.3, roofY + 0.52, 0, 0.5, 1.0, d - 1.1, Materials.grimeConcrete, true, true);
    loc.p(halfW - 0.3, roofY + 0.52, 0, 0.5, 1.0, d - 1.1, Materials.grimeConcrete, true, true);
    loc.p(-3.2, roofY + 0.65, -2.5, 2.2, 1.3, 1.8, Materials.corrugatedMetal, true, true);
    loc.p(-3.2, roofY + 0.65, -1.55, 1.6, 0.7, 0.14, Materials.metal, false, false);
    loc.p(1.4, roofY + 0.55, -3.2, 1.5, 1.1, 1.4, Materials.grimeConcrete, true, true);
    [
      [-4.0, 2.0],
      [-2.4, 2.0],
      [-4.0, 3.6],
      [-2.4, 3.6],
    ].forEach(([sx, sz]) => {
      loc.p(sx, roofY + 0.7, sz, 0.22, 1.4, 0.22, Materials.metal, false, false);
    });
    loc.p(-3.2, roofY + 2.0, 2.8, 1.9, 1.5, 1.9, Materials.wood, true, true);
    loc.p(-3.2, roofY + 2.85, 2.8, 2.1, 0.2, 2.1, Materials.rust, false, true);
    loc.p(5.6, roofY + 2.1, 4.6, 0.18, 4.2, 0.18, Materials.metal, false, false);
    loc.p(5.6, roofY + 4.3, 4.6, 0.28, 0.28, 0.28, Materials.redNeonGlow, false, false);

    loc.p(1.8, 2.9, halfD + 0.2, 0.35, 0.45, 0.35, Materials.brokenWindow, false, false);
    const [dx, dz] = loc.toWorld(-halfW - 1.3, -2.0);
    ctx.addDumpster(dx, dz, rotY + Math.PI / 2);
    const [px1, pz1] = loc.toWorld(-3.0, halfD + 1.3);
    ctx.addPlanterBox(px1, pz1, true);
    const [px2, pz2] = loc.toWorld(3.0, halfD + 1.3);
    ctx.addPlanterBox(px2, pz2, true);

    const [l1x, l1z] = loc.toWorld(-1.8, 2.0);
    const [l2x, l2z] = loc.toWorld(-3.0, -1.8);
    const [l3x, l3z] = loc.toWorld(0.6, 2.0);
    const [l4x, l4z] = loc.toWorld(0, -1.0);
    ctx.pushLootSpawn(l1x, 0.35, l1z, isOffice ? 'scrap' : 'food');
    ctx.pushLootSpawn(l2x, 4.15, l2z, isOffice ? 'ammo' : 'water');
    ctx.pushLootSpawn(l3x, 7.95, l3z, 'medkit');
    ctx.pushLootSpawn(l4x, roofY + 0.15, l4z, isOffice ? 'grenade' : 'ammo');
  }

  function buildCornerShop(bx: number, bz: number, rotY = 0, wallMat: THREE.Material = Materials.stuccoSage): void {
    ctx.resetBuildingIdx();
    const w = 12;
    const d = 10;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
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
    ctx.addInteractiveDoor(bx, bz, rotY, 0, 0.28, doorZ, 2.75, 2.7, 0.22, Materials.modernGlass, 'Porta da Loja');

    loc.p(0, 3.15, hd + 0.8, w - 0.8, 0.35, 1.6, Materials.awningRed, false, true, 0.25, 0, 0);
    loc.p(0, 4.44, 0, w + 0.8, 0.45, d + 0.8, Materials.slateRoof, true, true);

    const [ax1, az1] = loc.toWorld(-3.2, -0.8);
    props.addSupermarketAisle(ax1, 0.28, az1, rotY, 3.8);
    const [ax2, az2] = loc.toWorld(3.2, -0.8);
    props.addSupermarketAisle(ax2, 0.28, az2, rotY, 3.8);
    const [ckx, ckz] = loc.toWorld(0, -2.8);
    props.addCheckoutCounter(ckx, 0.28, ckz, rotY);
    const [tx, tz] = loc.toWorld(hw - 1.1, hd + 1.1);
    ctx.addTrashBin(tx, tz);

    ctx.pushAlarmZone(bx, 1.5, bz, 7.2, 'Alarme da Loja');

    const [l1x, l1z] = loc.toWorld(-1.4, -0.2);
    const [l2x, l2z] = loc.toWorld(1.5, -1.6);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'water');
    ctx.pushLootSpawn(l2x, 0.35, l2z, 'food');
  }

  function buildExplorableHouse(
    bx: number,
    bz: number,
    rotY = 0,
    width = 10,
    depth = 10,
    wallMat: THREE.Material = Materials.stuccoBeige,
    roofMat: THREE.Material = Materials.slateRoof,
    twoStory = false,
    overgrown = false
  ): void {
    ctx.resetBuildingIdx();
    const floors = twoStory ? 2 : 1;
    const wallH = 3.8;
    const halfW = width / 2;
    const halfD = depth / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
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
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, halfD - 0.5, 1.9, 2.75, 0.22, Materials.wood, 'Porta da Casa');
        const [kx, kz] = loc.toWorld(-halfW + 2.4, -halfD + 1.5);
        props.addDetailedKitchen(kx, yBase, kz, rotY);
        const [dx, dz] = loc.toWorld(-halfW + 2.4, 1.4);
        props.addDetailedDiningSet(dx, yBase, dz, rotY);
        if (!twoStory) {
          const [bedX, bedZ] = loc.toWorld(halfW - 2.0, -halfD + 2.1);
          props.addDetailedBed(bedX, yBase, bedZ, rotY);
          const [wx, wz] = loc.toWorld(halfW - 1.8, 1.5);
          props.addWardrobe(wx, yBase, wz, rotY - Math.PI / 2);
        } else {
          const [sx, sz] = loc.toWorld(0.6, -3.4);
          props.addDetailedSofa(sx, yBase, sz, rotY);
          const [ctxX, ctxZ] = loc.toWorld(0.4, 0.8);
          props.addCoffeeTableAndRug(ctxX, yBase, ctxZ, rotY);
        }
        const [tx, tz] = loc.toWorld(-halfW + 2.0, halfD - 1.4);
        props.addDetailedCabinetTv(tx, yBase, tz, rotY + Math.PI);
      }

      if (twoStory && f === 0) {
        const slabY = yBase + wallH - 0.15;
        loc.p(-1.35, slabY, 0, 5.3, 0.3, depth - 2.08, Materials.parquetFloor, true, true);
        loc.p(2.65, slabY, -(halfD - 1.8), 2.68, 0.3, 1.5, Materials.parquetFloor, true, true);
        loc.p(2.65, slabY, halfD - 2.05, 2.68, 0.3, 2.1, Materials.parquetFloor, true, true);
        props.buildStaircaseRotated(bx, bz, rotY, 2.65, yBase, -1.75, 6, 0, 0.95, 1.6, Materials.wood, wallH);
      } else if (twoStory && f === 1) {
        const [bedX, bedZ] = loc.toWorld(-halfW + 2.0, -halfD + 2.2);
        props.addDetailedBed(bedX, yBase, bedZ, rotY);
        const [wx, wz] = loc.toWorld(0, -halfD + 1.4);
        props.addWardrobe(wx, yBase, wz, rotY);
        const [ox, oz] = loc.toWorld(-halfW + 2.2, halfD - 1.8);
        props.addDetailedOfficeDesk(ox, yBase, oz, rotY + Math.PI);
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
    ctx.addBlock(lx, 2.6, lz, 0.35, 0.45, 0.35, Materials.brokenWindow, false, false);

    if (overgrown) {
      loc.decal(-halfW + 2, topY - 1.4, halfD + 0.08, 3.0, 2.8, Materials.vine, 0);
      const [ox, oz] = loc.toWorld(halfW + 1.2, halfD - 1.0);
      ctx.addOvergrowth(ox, oz, 0.85, 0.16);
    } else {
      const [px, pz] = loc.toWorld(-2.2, halfD + 1.1);
      ctx.addPlanterBox(px, pz, true);
      const [tbx, tbz] = loc.toWorld(2.4, halfD + 1.0);
      ctx.addTrashBin(tbx, tbz);
    }

    const [hl1x, hl1z] = loc.toWorld(-1.6, -1.0);
    ctx.pushLootSpawn(hl1x, 0.35, hl1z, overgrown ? 'water' : 'food');
    if (twoStory) {
      const [hl2x, hl2z] = loc.toWorld(-1.5, 0.4);
      ctx.pushLootSpawn(hl2x, 4.15, hl2z, 'ammo');
      ctx.pushLootSpawn(bx, 4.15, bz, 'medkit');
    }
  }

  function buildSupermarket(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 16;
    const d = 12;
    const loc = ctx.createLocal(bx, bz, rotY);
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
    ctx.addInteractiveDoor(bx, bz, rotY, 0, 0.28, d / 2 - 0.5, 3.1, 3.2, 0.22, Materials.modernGlass, 'Porta do Mercado');
    loc.p(0, 5.6, d / 2 + 0.25, 11.6, 1.3, 0.6, Materials.blueWall, false, true);
    loc.p(0, 5.6, d / 2 + 0.58, 10.4, 0.9, 0.12, Materials.marketSign, false, false);
    loc.p(0, 5.36, 0, w + 0.8, 0.5, d + 0.8, Materials.slateRoof, true, true);

    [-4.6, -1.6, 1.6, 4.6].forEach((gx) => {
      const [ax, az] = loc.toWorld(gx, -1.6);
      props.addSupermarketAisle(ax, 0.28, az, rotY, 4.8);
    });
    const [ck1x, ck1z] = loc.toWorld(-3.6, 3.2);
    props.addCheckoutCounter(ck1x, 0.28, ck1z, rotY);
    const [ck2x, ck2z] = loc.toWorld(3.6, 3.2);
    props.addCheckoutCounter(ck2x, 0.28, ck2z, rotY);

    loc.p(-3.5, 1.25, -4.8, 4.2, 2.1, 0.8, Materials.whiteConcrete, true, true);
    loc.p(-3.5, 1.45, -4.38, 3.8, 1.2, 0.06, Materials.modernGlass, false, false);
    loc.p(3.5, 1.25, -4.8, 4.2, 2.1, 0.8, Materials.whiteConcrete, true, true);
    loc.p(3.5, 1.45, -4.38, 3.8, 1.2, 0.06, Materials.modernGlass, false, false);

    const [dx, dz] = loc.toWorld(w / 2 + 1.3, -2.0);
    ctx.addDumpster(dx, dz, rotY + Math.PI / 2);
    loc.decal(-4.5, 3.7, d / 2 + 0.15, 4.0, 3.2, Materials.vine, 0);

    const [hkx, hkz] = loc.toWorld(-3.6, 2.1);
    ctx.addKeyPickup(hkx, 0.32, hkz, 'hospital', 'Chave da Farmácia');
    ctx.pushAlarmZone(bx, 1.5, bz, 8.5, 'Alarme do Supermercado');

    const [sx1, sz1] = loc.toWorld(-3.1, 0);
    const [sx2, sz2] = loc.toWorld(3.1, 0);
    const [sx3, sz3] = loc.toWorld(0, -3.5);
    ctx.pushLootSpawn(sx1, 0.35, sz1, 'food');
    ctx.pushLootSpawn(sx2, 0.35, sz2, 'water');
    ctx.pushLootSpawn(sx3, 0.35, sz3, 'scrap');
  }

  function buildPoliceClinic(bx: number, bz: number, rotY = 0, isHospital = false): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 12;
    const loc = ctx.createLocal(bx, bz, rotY);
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
    ctx.addInteractiveDoor(
      bx,
      bz,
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
      props.addMedicalGurney(bx1, 0.28, bz1, rotY);
      const [bx2, bz2] = loc.toWorld(-2.0, -2.6);
      props.addMedicalGurney(bx2, 0.28, bz2, rotY);
      const [bx3, bz3] = loc.toWorld(-4.6, 2.2);
      props.addMedicalGurney(bx3, 0.28, bz3, rotY + Math.PI / 2);

      loc.p(-0.1, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.whiteConcrete, true, true);
      loc.p(2.9, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.whiteConcrete, true, true);
      loc.p(0.35, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.whiteConcrete, true, true);
      loc.p(2.45, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.whiteConcrete, true, true);
      loc.p(1.4, 3.6, -1.6, 1.8, 1.2, 0.4, Materials.redMetal, true, true);
      ctx.addInteractiveDoor(bx, bz, rotY, 1.4, 0.28, -1.6, 1.6, 2.7, 0.24, Materials.steelSafe, 'Farmácia Trancada', 'hospital');
      loc.decal(1.4, 2.3, -1.36, 1.6, 0.78, Materials.graffitiArmory, 0);
      ctx.addInteractiveSafe(bx, bz, rotY, 1.4, 0.28, -4.1, ['medkit', 'grenade', 'medkit']);

      const [ox, oz] = loc.toWorld(-0.4, 2.2);
      props.addDetailedOfficeDesk(ox, 0.28, oz, rotY + Math.PI);
      loc.p(0, 5.4, d / 2 + 0.1, 2.6, 0.7, 0.18, Materials.redNeonGlow, false, false);
      loc.p(0, 5.4, d / 2 + 0.1, 0.7, 2.2, 0.24, Materials.redNeonGlow, false, false);

      const [h1x, h1z] = loc.toWorld(-3.2, 0);
      const [h2x, h2z] = loc.toWorld(1.7, -2.9);
      const [h3x, h3z] = loc.toWorld(-1.5, 0);
      ctx.pushLootSpawn(h1x, 0.35, h1z, 'medkit');
      ctx.pushLootSpawn(h2x, 0.35, h2z, 'medkit');
      ctx.pushLootSpawn(h3x, 4.65, h3z, 'medkit');
    } else {
      const [ox1, oz1] = loc.toWorld(-3.4, 2.2);
      props.addDetailedOfficeDesk(ox1, 0.28, oz1, rotY + Math.PI);
      const [ox2, oz2] = loc.toWorld(1.8, 2.2);
      props.addDetailedOfficeDesk(ox2, 0.28, oz2, rotY + Math.PI);
      const [jcx, jcz] = loc.toWorld(-3.6, -2.2);
      props.addJailCellAndArmory(jcx, 0.28, jcz, rotY);

      loc.p(-0.4, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.grimeConcrete, true, true);
      loc.p(2.8, 2.2, -3.3, 0.4, 4.0, 3.6, Materials.grimeConcrete, true, true);
      loc.p(0.0, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.grimeConcrete, true, true);
      loc.p(2.4, 2.2, -1.6, 0.7, 4.0, 0.4, Materials.grimeConcrete, true, true);
      loc.p(1.2, 3.6, -1.6, 1.9, 1.2, 0.4, Materials.blueWall, true, true);
      ctx.addInteractiveDoor(bx, bz, rotY, 1.2, 0.28, -1.6, 1.7, 2.7, 0.24, Materials.steelSafe, 'Arsenal Trancado', 'police');
      loc.decal(1.2, 2.3, -1.36, 1.7, 0.82, Materials.graffitiArmory, 0);
      ctx.addInteractiveSafe(bx, bz, rotY, 1.2, 0.28, -4.3, ['ammo', 'grenade', 'ammo']);
      const [sgx, sgz] = loc.toWorld(0.55, -2.9);
      ctx.addWeaponPickup(sgx, 0.35, sgz, 'shotgun', 'Escopeta Tática 12G');
      const [qkx, qkz] = loc.toWorld(1.85, -2.9);
      ctx.addKeyPickup(qkx, 0.35, qkz, 'quarantine', 'Cartão Quarentena');

      loc.p(0, 5.3, d / 2 + 0.25, 6.8, 1.5, 0.3, Materials.blueWall, false, true);
      loc.p(0, 5.3, d / 2 + 0.44, 6.2, 1.2, 0.08, Materials.policeSign, false, false);
      loc.p(-2.5, 4.9, d / 2 + 0.1, 0.6, 0.3, 0.4, Materials.blueMetal, false, false);
      loc.p(2.5, 4.9, d / 2 + 0.1, 0.6, 0.3, 0.4, Materials.redNeonGlow, false, false);

      const [p1x, p1z] = loc.toWorld(1.2, -2.4);
      const [p2x, p2z] = loc.toWorld(-3.6, -3.6);
      const [p3x, p3z] = loc.toWorld(-1.5, 0);
      ctx.pushLootSpawn(p1x, 0.35, p1z, 'ammo');
      ctx.pushLootSpawn(p2x, 0.35, p2z, 'scrap');
      ctx.pushLootSpawn(p3x, 4.65, p3z, 'grenade');
    }

    loc.p(-2.05, 4.52, 0, 9.9, 0.4, d, Materials.slateRoof, true, true);
    loc.p(4.95, 4.52, -4.45, 4.1, 0.4, 3.1, Materials.slateRoof, true, true);
    loc.p(4.95, 4.52, 4.1, 4.1, 0.4, 3.8, Materials.slateRoof, true, true);
    props.buildStaircaseRotated(bx, bz, rotY, 4.65, 0.28, -2.35, 7, 0, 1.0, 1.8, Materials.metal, 4.44);
    const [dx, dz] = loc.toWorld(-w / 2 - 1.3, 0);
    ctx.addDumpster(dx, dz, rotY + Math.PI / 2);
  }

  function buildRuinedChurch(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 12;
    const d = 18;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.cobble, true, false);
    loc.p(-w / 2 + 0.5, 2.8, 0, 1, 5.4, d - 2.0, Materials.mossyStoneBrick, true, true);
    loc.p(w / 2 - 0.5, 2.8, 0, 1, 5.4, d - 2.0, Materials.mossyStoneBrick, true, true);
    loc.p(0, 2.8, -d / 2 + 0.5, w, 5.4, 1, Materials.mossyStoneBrick, true, true);

    loc.p(-3.8, 2.8, d / 2 - 0.5, 4.4, 5.4, 1, Materials.mossyStoneBrick, true, true);
    loc.p(3.8, 2.8, d / 2 - 0.5, 4.4, 5.4, 1, Materials.mossyStoneBrick, true, true);
    loc.p(0, 4.4, d / 2 - 0.5, 3.2, 2.2, 1, Materials.mossyStoneBrick, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, 0, 0.28, d / 2 - 0.5, 2.9, 3.0, 0.28, Materials.darkWood, 'Portal da Igreja');

    loc.p(0, 8.62, d / 2 - 2.2, 4.4, 6.2, 4.4, Materials.mossyStoneBrick, true, true);
    loc.p(0, 13.02, d / 2 - 2.2, 3.0, 2.8, 3.0, Materials.slateRoof, false, true);
    loc.p(0, 15.62, d / 2 - 2.2, 1.4, 2.8, 1.4, Materials.slateRoof, false, true);
    loc.p(0, 17.82, d / 2 - 2.2, 0.45, 2.2, 0.45, Materials.rust, false, true);

    loc.p(0, 6.0, -3.5, w + 1.0, 0.7, 9.0, Materials.slateRoof, false, true);
    loc.p(0, 6.9, -3.5, w - 3.0, 0.7, 9.0, Materials.slateRoof, false, true);
    loc.p(0, 7.6, -3.5, w - 6.5, 0.6, 9.0, Materials.slateRoof, false, true);

    [-2.5, 0, 2.5].forEach((pz) => {
      const [bx1, bz1] = loc.toWorld(-2.8, pz);
      ctx.addBench(bx1, bz1, rotY, 0.28);
      const [bx2, bz2] = loc.toWorld(2.8, pz);
      ctx.addBench(bx2, bz2, rotY, 0.28);
    });
    const [ax, az] = loc.toWorld(0, -6.2);
    props.addChurchAltar(ax, 0.28, az, rotY);

    loc.decal(-2.0, 8.75, d / 2 - 0.02, 3.2, 4.5, Materials.vine, 0);
    loc.decal(-3.6, 2.5, d / 2 + 0.06, 2.4, 1.15, Materials.graffitiShelter, 0);
    loc.p(2.5, 5.8, 2.0, 4.2, 1.2, 4.2, Materials.leaves, false, true);
    const [c1x, c1z] = loc.toWorld(0, -4.4);
    const [c2x, c2z] = loc.toWorld(0, 1.5);
    ctx.pushLootSpawn(c1x, 0.35, c1z, 'medkit');
    ctx.pushLootSpawn(c2x, 0.35, c2z, 'water');
  }

  function buildWoodenWatchtower(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const h = 8.4;
    const baseY = ctx.terrainY(bx, bz);
    const loc = ctx.createLocal(bx, bz, rotY, baseY);
    loc.pushMinimap(5.2, 5.2, 'special', 'Torre de Vigia da Floresta');
    loc.p(0, -0.35, 0, 5.6, 0.85, 5.6, Materials.mossyStoneBrick, false, false);
    [
      [-1.8, -1.8],
      [1.8, -1.8],
      [-1.8, 1.8],
      [1.8, 1.8],
    ].forEach(([ox, oz]) => {
      loc.p(ox, h / 2, oz, 0.45, h, 0.45, Materials.darkWood, true, true);
    });
    loc.p(0, 4.4, 0, 4.4, 0.35, 4.4, Materials.wood, true, true);
    loc.p(0, h, 0, 4.8, 0.35, 4.8, Materials.wood, true, true);
    loc.p(0, h + 0.73, 2.2, 4.8, 1.1, 0.3, Materials.darkWood, true, false);
    loc.p(0, h + 0.73, -2.2, 4.8, 1.1, 0.3, Materials.darkWood, true, false);
    loc.p(0, h + 3.2, 0, 5.2, 0.35, 5.2, Materials.slateRoof, false, true);
    [
      [-2.0, -2.0],
      [2.0, -2.0],
      [-2.0, 2.0],
      [2.0, 2.0],
    ].forEach(([ox, oz]) => {
      loc.p(ox, h + 1.6, oz, 0.35, 2.8, 0.35, Materials.darkWood, false, true);
    });
    loc.p(-3.25, h, 0.0, 1.8, 0.35, 2.4, Materials.wood, true, true);
    loc.p(-2.3, h, 0.0, 0.8, 0.35, 2.4, Materials.wood, true, true);
    props.buildStaircaseRotated(bx, bz, rotY, -3.25, baseY, 4.4, 10, 0, -0.72, 1.5, Materials.wood, h + 0.175);
    const [wx, wz] = loc.toWorld(0.7, 0);
    ctx.addWeaponPickup(wx, baseY + h + 0.18, wz, 'rifle', 'Rifle de Caça');
    ctx.pushLootSpawn(bx, baseY + 4.6, bz, 'ammo');
    ctx.pushLootSpawn(bx, baseY + h + 0.25, bz, 'grenade');
  }

  function buildFireStation(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 16;
    const d = 14;
    const floorH = 4.0;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special', 'Corpo de Bombeiros');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.grimeConcrete, true, false);
    for (let f = 0; f < 2; f++) {
      const yBase = 0.28 + f * floorH;
      loc.p(0, yBase + floorH / 2, -hd + 0.4, w, floorH, 0.8, Materials.brick, true, true);
      loc.p(-hw + 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, Materials.brick, true, true);
      loc.p(hw - 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, Materials.brick, true, true);
      if (f === 0) {
        loc.p(-6.9, yBase + floorH / 2, hd - 0.4, 2.2, floorH, 0.8, Materials.brick, true, true);
        loc.p(-3.0, yBase + 3.45, hd - 0.4, 5.6, 1.1, 0.8, Materials.redMetal, true, true);
        loc.p(0.8, yBase + floorH / 2, hd - 0.4, 2.0, floorH, 0.8, Materials.brick, true, true);
        loc.p(5.8, yBase + floorH / 2, hd - 0.4, 4.4, floorH, 0.8, Materials.brick, true, true);
        loc.p(2.7, yBase + 3.4, hd - 0.4, 2.4, 1.2, 0.8, Materials.brick, true, true);
        ctx.addInteractiveDoor(bx, bz, rotY, 2.7, yBase, hd - 0.4, 2.1, 2.75, 0.22, Materials.redMetal, 'Porta dos Bombeiros');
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

    const slabY = 0.28 + floorH - 0.15;
    loc.p(1.6, slabY, 0, 11.2, 0.3, 12.4, Materials.grimeConcrete, true, true);
    loc.p(-5.6, slabY, 4.2, 3.2, 0.3, 4.0, Materials.grimeConcrete, true, true);
    loc.p(-5.6, slabY, -4.55, 3.2, 0.3, 3.3, Materials.grimeConcrete, true, true);
    props.buildStaircaseRotated(bx, bz, rotY, -5.8, 0.28, -2.4, 7, 0, 1.0, 1.8, Materials.metal, floorH);

    const roofY = 0.28 + floorH * 2;
    loc.p(0, roofY + 0.22, 0, w + 0.6, 0.44, d + 0.6, Materials.slateRoof, true, true);
    loc.p(0, 4.5, hd + 0.22, 7.2, 1.0, 0.3, Materials.redMetal, false, true);
    loc.p(-5.5, roofY + 2.2, -4.5, 2.4, 4.0, 2.4, Materials.brick, true, true);
    loc.p(-5.5, roofY + 4.4, -4.5, 2.7, 0.4, 2.7, Materials.redMetal, false, true);
    loc.p(-5.5, roofY + 4.85, -4.5, 0.45, 0.45, 0.45, Materials.redNeonGlow, false, false);

    loc.p(4.6, 4.2, -3.5, 0.2, 7.6, 0.2, Materials.yellowMetal, false, false);
    const [cx1, cz1] = loc.toWorld(1.5, -4.2);
    props.addMilitaryCotAndRadio(cx1, 0.28, cz1, rotY);
    const [dx1, dz1] = loc.toWorld(2.2, -3.5);
    props.addDetailedOfficeDesk(dx1, 4.28, dz1, rotY);
    const [bx1, bz1] = loc.toWorld(-1.2, -3.6);
    props.addDetailedBed(bx1, 4.28, bz1, rotY);
    const [hx, hz] = loc.toWorld(hw + 1.2, hd - 1.2);
    ctx.addHydrant(hx, hz);

    const [l1x, l1z] = loc.toWorld(-2.4, 0.5);
    const [l2x, l2z] = loc.toWorld(1.2, 1.0);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'scrap');
    ctx.pushLootSpawn(l2x, 4.35, l2z, 'medkit');
  }

  function buildCentralBank(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 16;
    const d = 14;
    const floorH = 4.0;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special', 'Banco Central');

    loc.p(0, 0.18, 0, w + 0.6, 0.2, d + 0.6, Materials.tileFloor, true, false);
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
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.4, 2.5, 2.75, 0.24, Materials.modernGlass, 'Porta do Banco');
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

    loc.p(-1.6, 2.28, -4.0, 0.5, 3.8, 4.0, Materials.grimeConcrete, true, true);
    loc.p(-5.8, 2.28, -2.0, 2.0, 3.8, 0.5, Materials.grimeConcrete, true, true);
    loc.p(-2.5, 2.28, -2.0, 1.8, 3.8, 0.5, Materials.grimeConcrete, true, true);
    loc.p(-4.1, 3.55, -2.0, 2.0, 1.2, 0.5, Materials.steelSafe, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, -4.1, 0.28, -2.0, 1.7, 2.7, 0.28, Materials.steelSafe, 'Porta do Cofre');
    ctx.addInteractiveSafe(bx, bz, rotY, -5.2, 0.28, -4.9, ['scrap', 'ammo', 'grenade']);
    ctx.addInteractiveSafe(bx, bz, rotY, -3.0, 0.28, -4.9, ['ammo', 'medkit', 'scrap']);

    loc.p(0.5, 0.85, -0.4, 4.4, 1.1, 0.75, Materials.darkWood, true, true);
    loc.p(0.5, 1.9, -0.4, 4.2, 1.0, 0.08, Materials.modernGlass, true, false);

    const slabY = 0.28 + floorH - 0.15;
    loc.p(-1.6, slabY, 0, 11.2, 0.3, 12.4, Materials.tileFloor, true, true);
    loc.p(5.6, slabY, -4.55, 3.2, 0.3, 3.3, Materials.tileFloor, true, true);
    loc.p(5.6, slabY, 4.2, 3.2, 0.3, 4.0, Materials.tileFloor, true, true);
    props.buildStaircaseRotated(bx, bz, rotY, 5.6, 0.28, -2.35, 7, 0, 1.0, 1.8, Materials.wood, floorH);

    const [dx, dz] = loc.toWorld(-3.5, 2.5);
    props.addDetailedOfficeDesk(dx, 4.28, dz, rotY + Math.PI);
    ctx.addInteractiveSafe(bx, bz, rotY, -5.8, 4.28, -4.8, ['grenade', 'ammo', 'scrap']);

    const roofY = 0.28 + floorH * 2;
    loc.p(0, roofY + 0.22, 0, w + 0.6, 0.44, d + 0.6, Materials.cobble, true, true);

    const [l1x, l1z] = loc.toWorld(-4.1, -3.5);
    const [l2x, l2z] = loc.toWorld(-1.2, 0.2);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'scrap');
    ctx.pushLootSpawn(l2x, 4.35, l2z, 'ammo');
  }

  function buildPharmacy(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 12;
    const d = 10;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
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
    ctx.addInteractiveDoor(bx, bz, rotY, 0, 0.28, doorZ, 2.7, 2.7, 0.22, Materials.modernGlass, 'Porta da Farmácia');

    loc.p(0, 4.44, 0, w + 0.6, 0.45, d + 0.6, Materials.slateRoof, true, true);
    loc.p(0, 3.15, hd + 0.7, w - 1.0, 0.3, 1.4, Materials.stuccoSage, false, true);
    loc.p(0, 5.1, hd + 0.15, 1.8, 0.52, 0.22, Materials.toxicGlow, false, false);
    loc.p(0, 5.1, hd + 0.15, 0.52, 1.8, 0.22, Materials.toxicGlow, false, false);

    const [ax1, az1] = loc.toWorld(-3.0, -0.6);
    props.addSupermarketAisle(ax1, 0.28, az1, rotY, 3.6);
    const [ax2, az2] = loc.toWorld(3.0, -0.6);
    props.addSupermarketAisle(ax2, 0.28, az2, rotY, 3.6);
    const [ckx, ckz] = loc.toWorld(-0.8, -3.2);
    props.addCheckoutCounter(ckx, 0.28, ckz, rotY);
    ctx.addInteractiveFridge(bx, bz, rotY, 3.8, 0.28, -3.6);

    ctx.pushAlarmZone(bx, 1.5, bz, 7.0, 'Alarme da Farmácia');
    const [l1x, l1z] = loc.toWorld(0, 0.4);
    const [l2x, l2z] = loc.toWorld(-2.4, -3.0);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'medkit');
    ctx.pushLootSpawn(l2x, 0.35, l2z, 'water');
  }

  function buildAbandonedSchool(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 16;
    const d = 14;
    const floorH = 3.8;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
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
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.4, 2.3, 2.7, 0.22, Materials.darkWood, 'Entrada da Escola');
      } else {
        loc.p(0, yBase + floorH / 2, hd - 0.4, 2.4, floorH, 0.8, Materials.terracottaBrick, true, true);
      }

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
    props.buildStaircaseRotated(bx, bz, rotY, 5.6, 0.28, -2.35, 7, 0, 1.0, 1.8, Materials.wood, floorH);

    const roofY = 0.28 + floorH * 2;
    loc.p(0, roofY + 0.25, 0, w + 0.6, 0.5, d + 0.6, Materials.slateRoof, true, true);
    loc.p(0, 3.2, hd + 0.6, 3.4, 0.25, 1.4, Materials.metal, false, true);

    const [l1x, l1z] = loc.toWorld(-3.0, 3.5);
    const [l2x, l2z] = loc.toWorld(-2.4, -2.2);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'food');
    ctx.pushLootSpawn(l2x, 4.15, l2z, 'medkit');
  }

  function buildWarehouse(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 16;
    const d = 14;
    const hw = w / 2;
    const hd = d / 2;
    const wallH = 6.8;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special', 'Galpão Industrial');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.grimeConcrete, true, false);
    loc.p(0, 0.28 + wallH / 2, -hd + 0.35, w, wallH, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(-hw + 0.35, 0.28 + wallH / 2, 0, 0.7, wallH, d - 1.4, Materials.corrugatedMetal, true, true);
    loc.p(hw - 0.35, 0.28 + wallH / 2, 0, 0.7, wallH, d - 1.4, Materials.corrugatedMetal, true, true);

    loc.p(-5.3, 0.28 + wallH / 2, hd - 0.35, 5.4, wallH, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(0, 0.28 + 5.15, hd - 0.35, 5.2, 3.3, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(3.4, 0.28 + wallH / 2, hd - 0.35, 1.6, wallH, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(6.9, 0.28 + wallH / 2, hd - 0.35, 2.2, wallH, 0.7, Materials.corrugatedMetal, true, true);
    loc.p(5.0, 0.28 + 5.15, hd - 0.35, 1.8, 3.3, 0.7, Materials.corrugatedMetal, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, 5.0, 0.28, hd - 0.35, 1.6, 2.9, 0.22, Materials.metal, 'Porta do Galpão');

    loc.p(0, 0.28 + wallH + 0.22, 0, w + 0.8, 0.44, d + 0.8, Materials.slateRoof, true, true);
    loc.p(-0.6, 0.98, -3.5, 2.2, 1.4, 2.2, Materials.crate, true, true);
    loc.p(-0.6, 2.38, -3.5, 1.6, 1.4, 1.6, Materials.crate, true, true);
    loc.p(2.2, 0.98, -3.6, 2.0, 1.4, 2.0, Materials.crate, true, true);

    const catY = 3.93;
    loc.p(-5.55, catY, 4.2, 3.3, 0.3, 4.0, Materials.metal, true, true);
    loc.p(1.65, catY, 4.2, 11.1, 0.3, 4.0, Materials.metal, true, true);
    loc.p(5.4, catY, -2.05, 3.6, 0.3, 8.5, Materials.metal, true, true);
    props.buildStaircaseRotated(bx, bz, rotY, -5.6, 0.28, -2.35, 7, 0, 1.0, 1.8, Materials.metal, 3.8);

    const [dx, dz] = loc.toWorld(hw + 1.4, -2.0);
    ctx.addDumpster(dx, dz, rotY + Math.PI / 2);
    const [ex, ez] = loc.toWorld(-4.6, hd + 1.5);
    ctx.addExplosiveBarrel(ex, ez);

    const [l1x, l1z] = loc.toWorld(1.5, -1.0);
    const [l2x, l2z] = loc.toWorld(5.4, -3.5);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'scrap');
    ctx.pushLootSpawn(l2x, 4.15, l2z, 'ammo');
  }

  function buildRetroDiner(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 12;
    const d = 10;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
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
    ctx.addInteractiveDoor(bx, bz, rotY, 0, 0.28, doorZ, 2.6, 2.7, 0.22, Materials.modernGlass, 'Porta da Lanchonete');

    loc.p(0, 4.44, 0, w + 0.8, 0.45, d + 0.8, Materials.slateRoof, true, true);
    loc.p(0, 4.68, hd + 0.35, w + 0.6, 0.22, 0.22, Materials.redNeonGlow, false, false);
    loc.p(0, 3.15, hd + 0.75, w - 0.8, 0.32, 1.5, Materials.awningRed, false, true, 0.2, 0, 0);

    loc.p(-0.5, 0.75, -1.6, 6.2, 0.95, 0.85, Materials.redMetal, true, true);
    ctx.addInteractiveFridge(bx, bz, rotY, -3.8, 0.28, -3.5);
    const [d1x, d1z] = loc.toWorld(-3.2, 1.8);
    props.addDetailedDiningSet(d1x, 0.28, d1z, rotY);
    const [d2x, d2z] = loc.toWorld(3.2, 1.8);
    props.addDetailedDiningSet(d2x, 0.28, d2z, rotY);

    const [l1x, l1z] = loc.toWorld(-0.5, -0.5);
    const [l2x, l2z] = loc.toWorld(2.8, -3.2);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'food');
    ctx.pushLootSpawn(l2x, 0.35, l2z, 'water');
  }

  function buildTwoStoryMotel(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 16;
    const d = 12;
    const floorH = 3.6;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'house', 'Motel de Beira de Estrada');

    loc.p(0, 0.18, 0, w + 0.4, 0.2, d + 0.4, Materials.grimeConcrete, true, false);
    for (let f = 0; f < 2; f++) {
      const yBase = 0.28 + f * floorH;
      loc.p(-1.4, yBase + floorH / 2, -5.0, 12.4, floorH, 0.8, Materials.stuccoBeige, true, true);
      loc.p(-7.2, yBase + floorH / 2, -1.8, 0.8, floorH, 6.4, Materials.stuccoBeige, true, true);
      loc.p(4.4, yBase + floorH / 2, -1.8, 0.8, floorH, 6.4, Materials.stuccoBeige, true, true);
      loc.p(-3.2, yBase + floorH / 2, -1.8, 0.4, floorH, 6.0, Materials.stuccoBeige, true, true);
      loc.p(0.6, yBase + floorH / 2, -1.8, 0.4, floorH, 6.0, Materials.stuccoBeige, true, true);

      [-5.2, -1.3, 2.5].forEach((rx) => {
        loc.p(rx - 1.35, yBase + floorH / 2, 1.4, 1.3, floorH, 0.6, Materials.stuccoBeige, true, true);
        loc.p(rx + 1.35, yBase + floorH / 2, 1.4, 1.3, floorH, 0.6, Materials.stuccoBeige, true, true);
        loc.p(rx, yBase + 3.1, 1.4, 1.6, 1.0, 0.6, Materials.stuccoBeige, true, true);
        ctx.addInteractiveDoor(bx, bz, rotY, rx, yBase, 1.4, 1.35, 2.6, 0.2, Materials.wood, `Quarto ${f === 0 ? '1' : '2'}`);
        const [bedX, bedZ] = loc.toWorld(rx, -3.1);
        props.addDetailedBed(bedX, yBase, bedZ, rotY);
      });
    }

    const balY = 0.28 + floorH - 0.15;
    loc.p(-1.4, balY, -1.8, 12.4, 0.3, 6.8, Materials.parquetFloor, true, true);
    loc.p(-1.4, balY, 3.45, 12.4, 0.3, 3.9, Materials.grimeConcrete, true, true);
    loc.p(6.4, balY, 3.45, 3.2, 0.3, 3.9, Materials.grimeConcrete, true, true);
    loc.p(-1.4, balY + 0.68, 5.28, 12.4, 1.05, 0.2, Materials.metal, true, false);
    props.buildStaircaseRotated(bx, bz, rotY, 6.4, 0.28, -2.4, 6, 0, 1.0, 1.6, Materials.metal, floorH);

    const roofY = 0.28 + floorH * 2;
    loc.p(-1.4, roofY + 0.24, -0.4, 13.4, 0.48, 9.8, Materials.slateRoof, true, true);
    loc.p(-1.4, roofY + 0.85, 4.4, 4.6, 0.9, 0.24, Materials.redNeonGlow, false, false);

    const [l1x, l1z] = loc.toWorld(-5.2, -1.0);
    const [l2x, l2z] = loc.toWorld(2.5, -1.0);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'food');
    ctx.pushLootSpawn(l2x, 3.95, l2z, 'ammo');
  }

  function buildGasStation(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 12;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special', 'Posto de Gasolina');

    loc.p(0, 0.16, 0, w, 0.18, d, Materials.grimeConcrete, false, false);
    loc.p(0, 1.9, -4.0, 11.4, 3.4, 3.6, Materials.whiteConcrete, true, true);
    loc.p(0, 1.8, -2.18, 6.2, 1.7, 0.14, Materials.brokenWindow, true, false);
    loc.p(0, 3.85, -4.0, 12.0, 0.45, 4.0, Materials.redMetal, false, true);
    loc.p(-2.8, 1.1, -3.9, 1.0, 1.8, 2.4, Materials.groceryShelf, true, true);
    loc.p(2.8, 1.1, -3.9, 1.0, 1.8, 2.4, Materials.groceryShelf, true, true);

    [
      [-4.8, 0.6],
      [4.8, 0.6],
      [-4.8, 4.4],
      [4.8, 4.4],
    ].forEach(([px, pz]) => {
      loc.p(px, 2.3, pz, 0.48, 4.2, 0.48, Materials.metal, true, true);
    });
    loc.p(0, 4.45, 2.4, 13.0, 0.6, 6.2, Materials.whiteConcrete, true, true);
    loc.p(0, 4.45, 5.56, 12.6, 0.72, 0.16, Materials.redMetal, false, false);
    loc.p(0, 4.5, 5.66, 7.6, 0.66, 0.08, Materials.gasSign, false, false);
    loc.p(0, 4.45, -0.76, 12.6, 0.72, 0.16, Materials.redMetal, false, false);

    [-2.4, 2.4].forEach((ix) => {
      loc.p(ix, 0.35, 2.4, 1.5, 0.3, 3.2, Materials.curb, true, false);
      [-0.75, 0.75].forEach((pz) => {
        loc.p(ix, 1.15, 2.4 + pz, 0.68, 1.4, 0.62, Materials.redMetal, true, true);
        loc.p(ix, 1.45, 2.4 + pz + 0.32, 0.42, 0.32, 0.08, Materials.brokenWindow, false, false);
      });
    });

    const [sx1, sz1] = loc.toWorld(0, -0.6);
    const [sx2, sz2] = loc.toWorld(-4.0, -3.5);
    ctx.pushLootSpawn(sx1, 0.35, sz1, 'scrap');
    ctx.pushLootSpawn(sx2, 0.35, sz2, 'food');
  }

  function buildMilitaryCamp(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 12;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'military', 'Base Militar');

    loc.p(0, 0.13, 0, w, 0.14, d, Materials.dirt, false, false);
    [-3.6, 3.6].forEach((tx, idx) => {
      loc.p(tx - 2.3, 1.35, -0.5, 0.35, 2.6, 6.2, Materials.oliveCanvas, true, true);
      loc.p(tx + 2.3, 1.35, -0.5, 0.35, 2.6, 6.2, Materials.oliveCanvas, true, true);
      loc.p(tx, 1.35, -3.5, 4.8, 2.6, 0.35, Materials.oliveCanvas, true, true);
      loc.p(tx, 2.85, -0.5, 5.2, 0.4, 6.6, Materials.oliveCanvas, true, true);
      loc.p(tx, 3.25, -0.5, 3.2, 0.42, 6.6, Materials.oliveCanvas, false, true);
      const [mx, mz] = loc.toWorld(tx, -0.8);
      props.addMilitaryCotAndRadio(mx, 0.2, mz, idx === 0 ? rotY : rotY + Math.PI);
    });

    const [sb1x, sb1z] = loc.toWorld(-4.0, 5.0);
    ctx.addSandbagWall(sb1x, sb1z, rotY, 0.2);
    const [sb2x, sb2z] = loc.toWorld(4.0, 5.0);
    ctx.addSandbagWall(sb2x, sb2z, rotY, 0.2);

    loc.p(0, 2.3, -4.6, 0.25, 4.4, 0.25, Materials.metal, true, true);
    loc.p(0, 4.4, -4.2, 1.1, 0.4, 0.4, Materials.brokenWindow, false, false);

    const [ax, az] = loc.toWorld(-3.6, 0.2);
    const [gx, gz] = loc.toWorld(3.6, 0.2);
    const [mx, mz] = loc.toWorld(0, -1.8);
    ctx.pushLootSpawn(ax, 0.25, az, 'ammo');
    ctx.pushLootSpawn(gx, 0.25, gz, 'grenade');
    ctx.pushLootSpawn(mx, 0.25, mz, 'medkit');
  }

  function buildConstructionSite(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 12;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'building', 'Canteiro de Obras');

    loc.p(0, 0.18, 0, w, 0.24, d, Materials.grimeConcrete, true, false);
    [
      [-5.5, -4.5],
      [0, -4.5],
      [5.5, -4.5],
      [-5.5, 4.5],
      [0, 4.5],
      [5.5, 4.5],
    ].forEach(([px, pz]) => {
      loc.p(px, 3.8, pz, 0.75, 7.2, 0.75, Materials.grimeConcrete, true, true);
    });
    loc.p(-2.2, 3.8, 0, 8.6, 0.35, 9.6, Materials.grimeConcrete, true, true);
    loc.p(3.62, 3.8, 2.9, 3.0, 0.35, 3.2, Materials.grimeConcrete, true, true);
    loc.p(-2.2, 4.5, 4.6, 8.6, 1.1, 0.25, Materials.wood, true, false);
    loc.p(-2.2, 4.5, -4.6, 8.6, 1.1, 0.25, Materials.wood, true, false);
    props.buildStaircaseRotated(bx, bz, rotY, 4.0, 0.2, -2.6, 8, 0, 0.74, 2.0, Materials.wood, 3.775);

    loc.p(5.2, 7.5, -3.5, 1.1, 14.8, 1.1, Materials.yellowMetal, true, true);
    loc.p(0.6, 14.4, -3.5, 13.5, 0.9, 0.9, Materials.yellowMetal, false, true);
    loc.p(7.6, 14.2, -3.5, 2.6, 1.4, 1.6, Materials.grimeConcrete, false, true);
    loc.p(-3.5, 11.4, -3.5, 0.14, 5.4, 0.14, Materials.metal, false, false);
    loc.p(-3.5, 8.2, -3.5, 1.4, 1.4, 1.4, Materials.crate, false, true);

    const [cbx, cbz] = loc.toWorld(-4.0, -1.5);
    ctx.addWeaponPickup(cbx, 4.0, cbz, 'crowbar', 'Pé de Cabra');
    const [lx1, lz1] = loc.toWorld(-2.2, 0);
    const [lx2, lz2] = loc.toWorld(0, 2.5);
    ctx.pushLootSpawn(lx1, 4.1, lz1, 'scrap');
    ctx.pushLootSpawn(lx2, 0.35, lz2, 'ammo');
  }

  function buildMetroEntrance(bx: number, bz: number, rotY = 0, isConnected = false): void {
    ctx.resetBuildingIdx();
    const w = 8;
    const d = 10;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special', 'Estação de Metrô');
    minimapMarkers.push({ x: bx, z: bz, kind: 'metro', label: 'Metrô' });

    loc.p(-2.8, 1.15, 0, 0.8, 2.2, d - 0.6, Materials.mossyStoneBrick, true, true);
    loc.p(2.8, 1.15, 0, 0.8, 2.2, d - 0.6, Materials.mossyStoneBrick, true, true);
    loc.p(-2.8, 2.4, 3.8, 0.4, 2.8, 0.4, Materials.metal, true, true);
    loc.p(2.8, 2.4, 3.8, 0.4, 2.8, 0.4, Materials.metal, true, true);
    loc.p(0, 3.55, 3.8, 6.2, 0.95, 0.45, Materials.metal, false, true);
    loc.p(0, 3.55, 4.06, 5.4, 0.82, 0.08, Materials.metroSign, false, false);
    loc.p(0, 3.55, 3.54, 5.4, 0.82, 0.08, Materials.metroSign, false, false);
    loc.decal(-2.32, 1.35, 3.5, 2.2, 1.05, Materials.graffitiMetro, Math.PI / 2);

    if (isConnected) {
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
      loc.p(0, 0.14, 0, w, 0.18, d, Materials.cobble, false, false);
      loc.p(0, 1.4, -4.4, 4.8, 2.6, 0.9, Materials.grimeConcrete, true, true);
      loc.p(0, 1.1, -3.6, 4.2, 2.0, 0.35, Materials.metal, true, true);
      for (let s = 0; s < 5; s++) {
        loc.p(0, 0.22 + (4 - s) * 0.12, -2.5 + s * 1.1, 4.6, 0.18, 1.0, Materials.tileFloor, false, false);
      }
      const [lx, lz] = loc.toWorld(0, 0.8);
      ctx.pushLootSpawn(lx, 0.45, lz, 'medkit');
    }
  }

  function buildMetroTunnelSlice(
    cxPos: number,
    zMin: number,
    zMax: number,
    hasNorthCap: boolean,
    hasSouthCap: boolean,
    hasSubwayCar: boolean
  ): void {
    const len = zMax - zMin;
    const midZ = (zMin + zMax) * 0.5;
    const floorY = -3.8;

    undergroundZones.push({
      minX: cxPos - 4.4,
      maxX: cxPos + 4.4,
      minY: -5.2,
      maxY: 0.4,
      minZ: zMin,
      maxZ: zMax,
    });

    ctx.addBlock(cxPos, floorY - 0.18, midZ, 8.0, 0.36, len, Materials.tileFloor, true, false);
    ctx.addBlock(cxPos - 3.9, floorY + 1.85, midZ, 0.6, 3.9, len, Materials.grimeConcrete, true, false);
    ctx.addBlock(cxPos + 3.9, floorY + 1.85, midZ, 0.6, 3.9, len, Materials.grimeConcrete, true, false);
    if (hasNorthCap) {
      ctx.addBlock(cxPos, floorY + 1.85, zMin - 0.3, 8.4, 3.9, 0.6, Materials.mossyStoneBrick, true, false);
    }
    if (hasSouthCap) {
      ctx.addBlock(cxPos, floorY + 1.85, zMax + 0.3, 8.4, 3.9, 0.6, Materials.mossyStoneBrick, true, false);
    }

    addRectWithCutouts(cxPos - 4.2, cxPos + 4.2, zMin, zMax, ctx.metroCutouts, (rx0, rx1, rz0, rz1) => {
      ctx.addBlock((rx0 + rx1) * 0.5, -0.24, (rz0 + rz1) * 0.5, rx1 - rx0, 0.38, rz1 - rz0, Materials.grimeConcrete, true, false);
    });

    const railPadNorth = hasNorthCap ? 3.0 : 0;
    const railPadSouth = hasSouthCap ? 3.0 : 0;
    const railLen = len - railPadNorth - railPadSouth;
    const railMid = zMin + railPadNorth + railLen * 0.5;
    ctx.addBlock(cxPos + 1.5, floorY + 0.06, railMid, 0.14, 0.12, railLen, Materials.rust, false, false);
    ctx.addBlock(cxPos + 2.7, floorY + 0.06, railMid, 0.14, 0.12, railLen, Materials.rust, false, false);

    ctx.addFireBarrel(cxPos - 2.3, midZ, floorY);
    ctx.addBench(cxPos - 2.4, midZ + 4.5, Math.PI / 2, floorY);

    if (hasSubwayCar) {
      ctx.addBlock(cxPos + 2.0, floorY + 1.25, midZ, 2.4, 2.2, 13.0, Materials.corrugatedMetal, true, false);
      ctx.addBlock(cxPos + 0.78, floorY + 1.45, midZ - 3.0, 0.1, 0.85, 2.2, Materials.brokenWindow, false, false);
      ctx.addBlock(cxPos + 0.78, floorY + 1.45, midZ + 3.0, 0.1, 0.85, 2.2, Materials.brokenWindow, false, false);
      ctx.addBlock(cxPos + 2.0, floorY + 2.42, midZ, 2.5, 0.25, 13.2, Materials.blueMetal, false, false);
      ctx.addWeaponPickup(cxPos - 1.6, floorY + 0.1, midZ - 4.0, 'crowbar', 'Pé de Cabra');
      ctx.pushLootSpawn(cxPos - 1.8, floorY + 0.2, midZ + 6.0, 'medkit');
      ctx.pushLootSpawn(cxPos - 1.8, floorY + 0.2, midZ - 14.0, 'ammo');
      ctx.pushLootSpawn(cxPos - 1.8, floorY + 0.2, midZ + 14.0, 'grenade');
    }
  }

  function buildPlazaCentral(): void {
    const loc = ctx.createLocal(0, 0, 0);
    loc.p(0, 0.04, 0, 26, 0.08, 26, Materials.plazaMarble, false, false);
    loc.p(-8.2, 0.52, 4.8, 1.8, 0.9, 1.8, Materials.limestoneBlock, true, true);
    loc.p(-9.6, 0.42, 6.1, 1.1, 0.7, 1.1, Materials.mossyStoneBrick, true, true);
    loc.p(8.2, 0.52, 4.8, 1.8, 0.9, 1.8, Materials.limestoneBlock, true, true);
    loc.p(9.6, 0.42, 3.6, 1.2, 0.7, 1.2, Materials.mossyStoneBrick, true, true);
    minimapRoads.push({ x: -13, z: -13, w: 26, d: 26, kind: 'sidewalk' });

    ctx.addBench(-9.5, -6.5, Math.PI / 2, 0.08);
    ctx.addBench(9.5, -6.5, -Math.PI / 2, 0.08);
    ctx.addPlanterBox(-10.2, 8.8, true);
    ctx.addPlanterBox(10.2, 8.8, true);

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
      ctx.addWeedCluster(wx, wz, 7, 1.7, 0.08);
      ctx.addRubblePatch(wx, wz, 3, 0.65, 0.08);
    });

    // Survival Workbench & Midtown Beacon Tower
    const wbPos = new THREE.Vector3(-4, 0, -4);
    ctx.setWorkbenchPos(wbPos);
    ctx.addBlock(-7.5, 6.5, -7.5, 0.45, 13.0, 0.45, Materials.rust, true, true);
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), Materials.redNeonGlow);
    beacon.position.set(-7.5, 13.2, -7.5);
    chunkGroup.add(beacon);
    ctx.setBeaconLight(beacon);
    ctx.addBlock(wbPos.x, 0.55, wbPos.z, 1.8, 1.0, 1.1, Materials.crate, true, true);
    ctx.addBlock(wbPos.x, 1.12, wbPos.z, 2.0, 0.16, 1.3, Materials.wood, true, true);
    ctx.addBlock(wbPos.x + 0.65, 1.45, wbPos.z, 0.3, 0.5, 0.3, Materials.emberGlow, false, false);

    // NYPD Security Booth on NE Plaza corner (holds Police Station Key instead of a city watchtower)
    const booth = ctx.createLocal(18.2, -18.2, -Math.PI / 4);
    booth.p(0, 0.2, 0, 3.8, 0.24, 3.8, Materials.nycSidewalk, true, false);
    booth.p(0, 1.5, -1.5, 3.4, 2.4, 0.35, Materials.blueWall, true, true);
    booth.p(-1.5, 1.5, 0, 0.35, 2.4, 3.0, Materials.blueWall, true, true);
    booth.p(1.5, 1.5, 0, 0.35, 2.4, 3.0, Materials.blueWall, true, true);
    booth.p(0, 0.75, 1.5, 3.0, 0.9, 0.4, Materials.steelSafe, true, true);
    booth.p(0, 2.85, 0, 4.0, 0.28, 4.0, Materials.metal, true, true);
    booth.decal(0, 2.45, 1.72, 2.6, 0.55, Materials.policeSign, 0);
    const [pkx, pkz] = booth.toWorld(0, 0.2);
    ctx.addKeyPickup(pkx, 0.42, pkz, 'police', 'Chave da Delegacia');

    ctx.addFireBarrel(-7.2, -2.5, 0);
    ctx.addCampfire(-18, 22, 0);
  }

  function buildForestCabin(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 8;
    const d = 8;
    const baseY = ctx.terrainY(bx, bz);
    const loc = ctx.createLocal(bx, bz, rotY, baseY);
    loc.pushMinimap(w, d, 'house', 'Cabana da Floresta');

    loc.p(0, -0.28, 0, w + 1.6, 0.82, d + 2.6, Materials.mossyStoneBrick, false, false);
    loc.p(0, 0.16, 0, w + 1.2, 0.24, d + 2.2, Materials.wood, true, false);
    loc.p(0, 1.9, -d / 2 + 0.4, w, 3.4, 0.7, Materials.log, true, true);
    loc.p(-w / 2 + 0.4, 1.9, 0, 0.7, 3.4, d - 0.8, Materials.log, true, true);
    loc.p(w / 2 - 0.4, 1.9, 0, 0.7, 3.4, d - 0.8, Materials.log, true, true);
    loc.p(-2.5, 1.9, d / 2 - 0.4, 3.0, 3.4, 0.7, Materials.log, true, true);
    loc.p(2.5, 1.9, d / 2 - 0.4, 3.0, 3.4, 0.7, Materials.log, true, true);
    loc.p(0, 3.25, d / 2 - 0.4, 2.2, 0.7, 0.7, Materials.log, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, 0, baseY + 0.28, d / 2 - 0.4, 1.85, 2.55, 0.22, Materials.darkWood, 'Porta da Cabana');

    loc.p(0, 3.9, 0.4, w + 1.2, 0.45, d + 2.2, Materials.roof, true, true);
    loc.p(0, 4.45, 0, w - 1.8, 0.6, d + 1.2, Materials.roof, false, true);
    loc.p(-2.6, 3.4, -2.6, 1.2, 5.2, 1.2, Materials.stone, true, true);
    loc.decal(2.3, 2.1, d / 2 + 0.04, 2.0, 0.95, Materials.graffitiShelter, 0);

    const [bedX, bedZ] = loc.toWorld(-2.0, -1.8);
    props.addDetailedBed(bedX, baseY + 0.28, bedZ, rotY);
    const [dx, dz] = loc.toWorld(1.8, -1.8);
    props.addDetailedDiningSet(dx, baseY + 0.28, dz, rotY);
    ctx.addInteractiveSafe(bx, bz, rotY, 2.2, baseY + 0.28, 1.8, ['ammo', 'medkit', 'grenade']);
    const [rx, rz] = loc.toWorld(-2.2, 1.8);
    ctx.addWeaponPickup(rx, baseY + 0.35, rz, 'rifle', 'Rifle de Caça');

    const [lx1, lz1] = loc.toWorld(0, 0);
    ctx.pushLootSpawn(lx1, baseY + 0.35, lz1, 'food');
    ctx.pushLootSpawn(rx, baseY + 0.35, rz, 'water');
  }

  function buildMilitaryCheckpoint(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const baseY = ctx.terrainY(bx, bz);
    const loc = ctx.createLocal(bx, bz, rotY, baseY);
    loc.pushMinimap(12, 8, 'military', 'Bloqueio Militar');

    const [s1x, s1z] = loc.toWorld(-3.6, 1.2);
    ctx.addSandbagWall(s1x, s1z, rotY, baseY + 0.04);
    const [s2x, s2z] = loc.toWorld(3.6, -1.2);
    ctx.addSandbagWall(s2x, s2z, rotY, baseY + 0.04);
    loc.p(-3.5, 0.55, -1.2, 2.2, 1.1, 0.75, Materials.barrierStripe, true, true);
    loc.p(3.5, 0.55, 1.2, 2.2, 1.1, 0.75, Materials.barrierStripe, true, true);

    loc.p(-5.2, 1.4, 0, 2.6, 2.6, 2.8, Materials.oliveCanvas, true, true);
    loc.p(-5.2, 2.85, 0, 3.0, 0.35, 3.2, Materials.corrugatedMetal, false, true);
    const [ex, ez] = loc.toWorld(4.8, 0);
    ctx.addExplosiveBarrel(ex, ez, baseY + 0.04);
    const [lx, lz] = loc.toWorld(-5.0, 1.8);
    ctx.pushLootSpawn(lx, baseY + 0.2, lz, 'ammo');
  }

  function buildQuarantineZone(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 18;
    const d = 16;
    const baseY = ctx.terrainY(bx, bz);
    const loc = ctx.createLocal(bx, bz, rotY, baseY);
    loc.pushMinimap(w, d, 'military', 'Zona de Quarentena');

    loc.p(0, -0.32, 0, w + 1.0, 0.85, d + 1.0, Materials.grimeConcrete, false, false);
    loc.p(0, 0.14, 0, w, 0.18, d, Materials.grimeConcrete, true, false);
    const [fn1x, fn1z] = loc.toWorld(0, -d / 2);
    ctx.addChainFenceSegment(fn1x, fn1z, w - 0.6, rotY, 2.4, baseY);
    const [fwx, fwz] = loc.toWorld(-w / 2, 0);
    ctx.addChainFenceSegment(fwx, fwz, d - 0.6, rotY + Math.PI / 2, 2.4, baseY);
    const [fex, fez] = loc.toWorld(w / 2, 0);
    ctx.addChainFenceSegment(fex, fez, d - 0.6, rotY + Math.PI / 2, 2.4, baseY);
    const [fs1x, fs1z] = loc.toWorld(-5.4, d / 2);
    ctx.addChainFenceSegment(fs1x, fs1z, 6.2, rotY, 2.4, baseY);
    const [fs2x, fs2z] = loc.toWorld(5.4, d / 2);
    ctx.addChainFenceSegment(fs2x, fs2z, 6.2, rotY, 2.4, baseY);

    loc.p(-4.6, 1.45, 1.2, 4.6, 2.7, 5.4, Materials.quarantineFabric, true, true);
    loc.p(-4.6, 3.0, 1.2, 5.0, 0.45, 5.8, Materials.quarantineFabric, false, true);
    loc.decal(-4.6, 2.0, 3.96, 2.4, 1.8, Materials.biohazardBanner, 0);
    loc.decal(0, 2.1, -1.3, 3.2, 1.5, Materials.graffitiDanger, 0);

    loc.p(0, 2.0, -6.2, 7.6, 3.8, 0.8, Materials.mossyStoneBrick, true, true);
    loc.p(-3.5, 2.0, -3.9, 0.8, 3.8, 4.4, Materials.mossyStoneBrick, true, true);
    loc.p(3.5, 2.0, -3.9, 0.8, 3.8, 4.4, Materials.mossyStoneBrick, true, true);
    loc.p(-2.2, 2.0, -1.7, 2.2, 3.8, 0.8, Materials.mossyStoneBrick, true, true);
    loc.p(2.2, 2.0, -1.7, 2.2, 3.8, 0.8, Materials.mossyStoneBrick, true, true);
    loc.p(0, 3.35, -1.7, 2.4, 1.1, 0.8, Materials.yellowMetal, true, true);
    loc.p(0, 4.05, -3.9, 8.0, 0.4, 5.2, Materials.slateRoof, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, 0, baseY + 0.24, -1.7, 2.0, 2.6, 0.24, Materials.steelSafe, 'Bunker Quarentena', 'quarantine');
    ctx.addInteractiveSafe(bx, bz, rotY, -1.5, baseY + 0.24, -4.6, ['grenade', 'medkit', 'ammo']);
    const [wx, wz] = loc.toWorld(1.5, -4.4);
    ctx.addWeaponPickup(wx, baseY + 0.3, wz, 'shotgun', 'Escopeta Tática 12G');

    const [fbx, fbz] = loc.toWorld(5.0, 2.2);
    ctx.addFireBarrel(fbx, fbz, baseY + 0.24);
    const [ebx, ebz] = loc.toWorld(6.2, -1.8);
    ctx.addExplosiveBarrel(ebx, ebz, baseY + 0.24);

    const [l1x, l1z] = loc.toWorld(0, -3.4);
    const [l2x, l2z] = loc.toWorld(4.8, 4.2);
    ctx.pushLootSpawn(l1x, baseY + 0.3, l1z, 'medkit');
    ctx.pushLootSpawn(l2x, baseY + 0.3, l2z, 'grenade');
  }

  function buildRangerWatchtower(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const deckY = 10.0;
    const baseY = ctx.terrainY(bx, bz);
    const loc = ctx.createLocal(bx, bz, rotY, baseY);
    loc.pushMinimap(7.0, 7.0, 'special', 'Posto de Vigia Florestal');
    minimapMarkers.push({ x: bx, z: bz, kind: 'watchtower', label: 'Posto Florestal' });

    loc.p(0, -0.35, 0, 7.8, 0.9, 7.8, Materials.stone, false, false);
    loc.p(0, 0.14, 0, 7.4, 0.24, 7.4, Materials.stone, true, false);
    [
      [-2.5, -2.5],
      [2.5, -2.5],
      [-2.5, 2.5],
      [2.5, 2.5],
    ].forEach(([px, pz]) => {
      loc.p(px, deckY * 0.5, pz, 0.52, deckY, 0.52, Materials.darkWood, true, true);
      loc.p(px, 0.45, pz, 0.78, 0.7, 0.78, Materials.mossyStoneBrick, true, false);
    });

    loc.p(0, 5.0, 0, 5.6, 0.34, 5.6, Materials.wood, true, true);
    loc.p(-2.5, 2.6, 0, 0.22, 0.22, 4.8, Materials.darkWood, false, false);
    loc.p(2.5, 2.6, 0, 0.22, 0.22, 4.8, Materials.darkWood, false, false);
    loc.p(0, 7.5, -2.5, 4.8, 0.22, 0.22, Materials.darkWood, false, false);

    loc.p(-3.85, 5.0, -0.3, 2.1, 0.34, 2.2, Materials.wood, true, true);
    props.buildStaircaseRotated(bx, bz, rotY, -3.85, baseY + 0.24, 3.8, 8, 0, -0.72, 1.6, Materials.wood, 4.93);
    loc.p(-1.05, 5.0, 3.45, 2.1, 0.34, 2.2, Materials.wood, true, true);
    loc.p(1.1, deckY, 3.6, 2.1, 0.36, 2.2, Materials.wood, true, true);
    props.buildStaircaseRotated(bx, bz, rotY, -0.7, baseY + 5.17, 3.85, 8, 0.5, 0, 1.55, Materials.wood, 5.01);

    loc.p(0, deckY, 0, 6.8, 0.36, 6.8, Materials.wood, true, true);
    loc.p(0, deckY + 0.7, -3.2, 6.8, 1.05, 0.22, Materials.darkWood, true, false);
    loc.p(-1.65, deckY + 0.7, 3.2, 3.3, 1.05, 0.22, Materials.darkWood, true, false);
    loc.p(2.75, deckY + 0.7, 3.2, 1.1, 1.05, 0.22, Materials.darkWood, true, false);
    loc.p(-3.2, deckY + 0.7, 0, 0.22, 1.05, 6.4, Materials.darkWood, true, false);
    loc.p(3.2, deckY + 0.7, 0, 0.22, 1.05, 6.4, Materials.darkWood, true, false);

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

    const [rx, rz] = loc.toWorld(-1.1, -1.1);
    props.addMilitaryCotAndRadio(rx, baseY + deckY + 0.18, rz, rotY);
    ctx.addWeaponPickup(bx, baseY + deckY + 0.22, bz + 0.9, 'rifle', 'Rifle de Longo Alcance');
    ctx.pushLootSpawn(bx + 0.9, baseY + deckY + 0.25, bz - 0.8, 'ammo');
    ctx.pushLootSpawn(bx - 0.8, baseY + 5.25, bz + 0.8, 'medkit');
    ctx.pushLootSpawn(bx + 0.8, baseY + 0.3, bz + 1.2, 'water');
  }

  function buildForestCampsite(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const baseY = ctx.terrainY(bx, bz);
    const loc = ctx.createLocal(bx, bz, rotY, baseY);
    loc.pushMinimap(6.5, 6.5, 'special', 'Acampamento');
    minimapMarkers.push({ x: bx, z: bz, kind: 'campfire', label: 'Acampamento' });

    loc.p(-1.6, 0.06, -0.8, 3.2, 0.1, 3.6, Materials.forestDirt, false, false);
    loc.p(-2.75, 0.82, -0.8, 0.14, 1.65, 3.1, Materials.oliveCanvas, true, true, 0, 0, -0.45);
    loc.p(-0.45, 0.82, -0.8, 0.14, 1.65, 3.1, Materials.oliveCanvas, true, true, 0, 0, 0.45);
    loc.p(-1.6, 0.82, -2.3, 2.1, 1.45, 0.14, Materials.oliveCanvas, true, true);
    loc.p(-1.6, 1.56, -0.8, 0.18, 0.18, 3.2, Materials.darkWood, false, false);
    loc.p(-1.6, 0.24, -0.8, 1.05, 0.2, 2.1, Materials.bedRed, false, false);

    loc.p(2.2, 0.3, 0.9, 0.58, 0.56, 2.3, Materials.log, true, true);
    loc.p(1.4, 0.46, -1.7, 0.92, 0.88, 0.92, Materials.crate, true, true);
    loc.p(2.3, 1.35, -1.7, 0.14, 2.7, 0.14, Materials.darkWood, true, true);
    loc.p(2.05, 2.55, -1.7, 0.55, 0.12, 0.12, Materials.metal, false, false);
    loc.p(1.82, 2.28, -1.7, 0.24, 0.34, 0.24, Materials.emberGlow, false, false);

    const [fx, fz] = loc.toWorld(0.6, 1.2);
    ctx.addCampfire(fx, fz, baseY);
    const [lx1, lz1] = loc.toWorld(-1.6, -0.2);
    const [lx2, lz2] = loc.toWorld(1.4, -0.9);
    ctx.pushLootSpawn(lx1, baseY + 0.35, lz1, 'food');
    ctx.pushLootSpawn(lx2, baseY + 0.95, lz2, 'water');
    ctx.addForestFernCluster(bx, bz, 8, 4.6);
  }

  // ==================== NEW DISTINCT URBAN ARCHITECTURES ====================

  function buildBrickApartmentBlock(
    bx: number,
    bz: number,
    rotY = 0,
    floors = 3,
    wallMat: THREE.Material = Materials.brickCream
  ): void {
    ctx.resetBuildingIdx();
    const w = 15;
    const d = 12;
    const floorH = 3.7;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'building', 'Bloco Residencial');

    loc.p(0, 0.18, 0, w + 0.6, 0.22, d + 0.6, Materials.cobble, true, false);
    loc.p(0, 0.28, 0, w - 0.4, 0.1, d - 0.4, Materials.parquetFloor, true, false);

    for (let f = 0; f < floors; f++) {
      const yBase = 0.33 + f * floorH;
      const nextY = yBase + floorH;

      // Exterior front/back walls with window bays & front door
      [-5.2, -2.6, 0, 2.6, 5.2].forEach((wx, idx) => {
        if (f === 0 && idx === 2) {
          loc.p(wx, yBase + 3.2, hd - 0.4, 2.6, 1.0, 0.8, wallMat, true, true);
        } else if (idx === 1 || idx === 3) {
          loc.p(wx, yBase + 0.55, hd - 0.4, 2.6, 1.1, 0.8, wallMat, true, false);
          loc.p(wx, yBase + 1.85, hd - 0.4, 2.6, 1.5, 0.5, Materials.window, true, false);
          loc.p(wx, yBase + 3.15, hd - 0.4, 2.6, 1.1, 0.8, wallMat, true, true);
        } else {
          loc.p(wx, yBase + floorH / 2, hd - 0.4, 2.6, floorH, 0.8, wallMat, true, true);
        }
        // Back wall
        if (idx === 1 || idx === 3) {
          loc.p(wx, yBase + 0.55, -hd + 0.4, 2.6, 1.1, 0.8, wallMat, true, false);
          loc.p(wx, yBase + 1.85, -hd + 0.4, 2.6, 1.5, 0.5, Materials.brokenWindow, true, false);
          loc.p(wx, yBase + 3.15, -hd + 0.4, 2.6, 1.1, 0.8, wallMat, true, true);
        } else {
          loc.p(wx, yBase + floorH / 2, -hd + 0.4, 2.6, floorH, 0.8, wallMat, true, true);
        }
      });

      // Side walls
      loc.p(-hw + 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, wallMat, true, true);
      loc.p(hw - 0.4, yBase + floorH / 2, 0, 0.8, floorH, d - 1.6, wallMat, true, true);

      // Exterior iron balconies on upper floors
      if (f > 0) {
        loc.p(-2.6, yBase + 0.1, hd + 0.65, 3.2, 0.2, 1.3, Materials.metal, true, true);
        loc.p(-2.6, yBase + 0.65, hd + 1.25, 3.2, 0.9, 0.14, Materials.rust, true, false);
        loc.p(2.6, yBase + 0.1, hd + 0.65, 3.2, 0.2, 1.3, Materials.metal, true, true);
        loc.p(2.6, yBase + 0.65, hd + 1.25, 3.2, 0.9, 0.14, Materials.rust, true, false);
      }

      if (f === 0) {
        loc.p(0, 2.95, hd + 0.8, 3.6, 0.25, 1.6, Materials.slateRoof, false, true);
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.4, 2.4, 2.65, 0.22, Materials.darkWood, 'Porta do Prédio');
      }

      // Interior room divider & furniture
      loc.p(-1.2, yBase + 1.6, 0, 0.35, 3.2, 5.2, Materials.stuccoBeige, true, false);
      const [bx1, bz1] = loc.toWorld(-4.6, -3.2);
      props.addDetailedBed(bx1, yBase, bz1, rotY);
      const [kx1, kz1] = loc.toWorld(-4.2, 3.4);
      props.addDetailedKitchen(kx1, yBase, kz1, rotY + Math.PI);
      if (f === floors - 1) {
        ctx.addInteractiveSafe(bx, bz, rotY, 1.2, yBase, -4.4, ['medkit', 'ammo', 'scrap']);
      }

      // Clean wide non-blocked stairwell on the +X wing
      const slabY = nextY - 0.15;
      loc.p(-1.95, slabY, 0, 9.5, 0.3, d - 1.66, Materials.parquetFloor, true, true);
      loc.p(4.75, slabY, -4.1, 3.9, 0.3, 2.2, Materials.parquetFloor, true, true);
      loc.p(4.75, slabY, 3.75, 3.9, 0.3, 2.9, Materials.parquetFloor, true, true);
      props.buildStaircaseRotated(bx, bz, rotY, 4.75, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.wood, floorH);
    }

    const roofY = 0.33 + floors * floorH;
    loc.p(0, roofY + 0.45, -hd + 0.3, w, 0.9, 0.5, Materials.darkBrick, true, true);
    loc.p(0, roofY + 0.45, hd - 0.3, w, 0.9, 0.5, Materials.darkBrick, true, true);
    loc.p(-hw + 0.3, roofY + 0.45, 0, 0.5, 0.9, d - 1.0, Materials.darkBrick, true, true);
    loc.p(hw - 0.3, roofY + 0.45, 0, 0.5, 0.9, d - 1.0, Materials.darkBrick, true, true);
    // Rooftop water tower
    [
      [-4.2, -3.0],
      [-2.2, -3.0],
      [-4.2, -1.0],
      [-2.2, -1.0],
    ].forEach(([tx, tz]) => loc.p(tx, roofY + 0.85, tz, 0.24, 1.7, 0.24, Materials.metal, false, false));
    loc.p(-3.2, roofY + 2.55, -2.0, 2.4, 1.8, 2.4, Materials.wood, true, true);
    loc.p(-3.2, roofY + 3.6, -2.0, 2.7, 0.3, 2.7, Materials.slateRoof, false, true);

    const [l1x, l1z] = loc.toWorld(-2.8, 1.2);
    const [l2x, l2z] = loc.toWorld(-3.2, -1.4);
    ctx.pushLootSpawn(l1x, 0.4, l1z, 'food');
    ctx.pushLootSpawn(l2x, 4.1, l2z, 'ammo');
    ctx.pushLootSpawn(bx, roofY + 0.2, bz, 'scrap');
  }

  function buildAutoRepairGarage(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 15;
    const d = 12;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special', 'Oficina Mecânica');

    loc.p(0, 0.16, 0, w + 0.6, 0.2, d + 0.6, Materials.grimeConcrete, true, false);
    loc.p(0, 2.3, -hd + 0.4, w, 4.2, 0.8, Materials.darkBrick, true, true);
    loc.p(-hw + 0.4, 2.3, 0, 0.8, 4.2, d - 1.6, Materials.corrugatedMetal, true, true);
    loc.p(hw - 0.4, 2.3, 0, 0.8, 4.2, d - 1.6, Materials.corrugatedMetal, true, true);

    // Wide open mechanic bay on left + office door on right
    loc.p(-hw + 1.2, 2.3, hd - 0.4, 1.6, 4.2, 0.8, Materials.darkBrick, true, true);
    loc.p(-2.5, 3.85, hd - 0.4, 5.2, 1.1, 0.8, Materials.corrugatedMetal, true, true);
    loc.p(1.4, 2.3, hd - 0.4, 2.6, 4.2, 0.8, Materials.darkBrick, true, true);
    loc.p(4.0, 3.6, hd - 0.4, 2.6, 1.6, 0.8, Materials.darkBrick, true, true);
    loc.p(6.4, 2.3, hd - 0.4, 2.2, 4.2, 0.8, Materials.darkBrick, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, 4.0, 0.26, hd - 0.4, 2.2, 2.65, 0.22, Materials.metal, 'Porta da Oficina');

    // Roof & awning sign
    loc.p(0, 4.58, 0, w + 0.8, 0.38, d + 0.8, Materials.corrugatedMetal, true, true);
    loc.p(-2.5, 4.6, hd + 0.35, 5.4, 0.75, 0.22, Materials.yellowMetal, false, true);

    // Inside bay: car on lift blocks, crates, tool desk
    const [carX, carZ] = loc.toWorld(-2.6, -0.8);
    props.buildVoxelCar(carX, carZ, Materials.rustedRedCar, rotY, false);
    const [deskX, deskZ] = loc.toWorld(4.2, -2.6);
    props.addDetailedOfficeDesk(deskX, 0.26, deskZ, rotY);
    loc.p(-5.4, 0.76, -3.6, 1.2, 1.0, 1.2, Materials.crate, true, true);
    loc.p(4.8, 0.76, -4.4, 1.3, 1.0, 1.1, Materials.crate, true, true);

    const [ex, ez] = loc.toWorld(-5.6, hd + 1.6);
    ctx.addExplosiveBarrel(ex, ez, 0.16);
    const [dx, dz] = loc.toWorld(hw + 1.2, -1.5);
    ctx.addDumpster(dx, dz, rotY + Math.PI / 2);

    const [l1x, l1z] = loc.toWorld(-4.6, 2.4);
    const [l2x, l2z] = loc.toWorld(3.8, -0.5);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'scrap');
    ctx.pushLootSpawn(l2x, 0.35, l2z, 'ammo');
  }

  function buildHardwareStore(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 12;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special', 'Loja de Ferragens');

    loc.p(0, 0.18, 0, w + 0.5, 0.2, d + 0.5, Materials.tileFloor, true, false);
    loc.p(0, 2.4, -hd + 0.4, w, 4.4, 0.8, Materials.terracottaBrick, true, true);
    loc.p(-hw + 0.4, 2.4, 0, 0.8, 4.4, d - 1.6, Materials.terracottaBrick, true, true);
    loc.p(hw - 0.4, 2.4, 0, 0.8, 4.4, d - 1.6, Materials.terracottaBrick, true, true);

    // Front glass & door
    loc.p(-4.2, 0.7, hd - 0.4, 4.6, 1.0, 0.8, Materials.terracottaBrick, true, false);
    loc.p(-4.2, 2.1, hd - 0.4, 4.6, 1.8, 0.5, Materials.modernGlass, true, false);
    loc.p(-4.2, 3.8, hd - 0.4, 4.6, 1.6, 0.8, Materials.terracottaBrick, true, true);
    loc.p(4.2, 0.7, hd - 0.4, 4.6, 1.0, 0.8, Materials.terracottaBrick, true, false);
    loc.p(4.2, 2.1, hd - 0.4, 4.6, 1.8, 0.5, Materials.modernGlass, true, false);
    loc.p(4.2, 3.8, hd - 0.4, 4.6, 1.6, 0.8, Materials.terracottaBrick, true, true);
    loc.p(0, 3.8, hd - 0.4, 3.8, 1.6, 0.8, Materials.terracottaBrick, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, 0, 0.28, hd - 0.4, 2.8, 2.75, 0.22, Materials.metal, 'Porta da Loja');

    loc.p(0, 3.25, hd + 0.75, w - 1.2, 0.32, 1.5, Materials.yellowMetal, false, true, 0.2, 0, 0);
    loc.p(0, 4.78, 0, w + 0.8, 0.4, d + 0.8, Materials.slateRoof, true, true);
    // Rooftop billboard
    loc.p(0, 6.2, hd - 0.5, 8.0, 2.2, 0.3, Materials.blueWall, false, true);

    // Stocked hardware aisles + safe
    const [ax1, az1] = loc.toWorld(-3.6, -0.8);
    props.addSupermarketAisle(ax1, 0.28, az1, rotY, 4.4);
    const [ax2, az2] = loc.toWorld(3.6, -0.8);
    props.addSupermarketAisle(ax2, 0.28, az2, rotY, 4.4);
    loc.p(0, 0.8, -3.6, 1.4, 1.1, 1.2, Materials.crate, true, true);
    ctx.addInteractiveSafe(bx, bz, rotY, -4.6, 0.28, -4.2, ['scrap', 'ammo', 'grenade']);
    ctx.pushAlarmZone(bx, 1.5, bz, 7.2, 'Alarme da Ferragem');

    const [l1x, l1z] = loc.toWorld(0, 0.4);
    const [l2x, l2z] = loc.toWorld(2.2, -3.6);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'scrap');
    ctx.pushLootSpawn(l2x, 0.35, l2z, 'grenade');
  }

  function buildSuburbanBungalow(
    bx: number,
    bz: number,
    rotY = 0,
    wallMat: THREE.Material = Materials.woodSiding,
    roofMat: THREE.Material = Materials.roof
  ): void {
    ctx.resetBuildingIdx();
    const w = 12;
    const d = 10;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d + 2, 'house', 'Bangalô Suburbano');

    // Raised stone foundation + front wooden porch
    loc.p(0, 0.22, 0, w + 0.4, 0.28, d + 0.4, Materials.cobble, true, false);
    loc.p(0, 0.38, 0, w - 0.4, 0.08, d - 0.4, Materials.parquetFloor, true, false);
    loc.p(0, 0.22, hd + 1.1, w - 1.2, 0.28, 2.0, Materials.wood, true, false);
    [-4.2, -1.6, 1.6, 4.2].forEach((px) => {
      loc.p(px, 1.75, hd + 1.85, 0.26, 2.9, 0.26, Materials.whiteConcrete, true, true);
    });
    loc.p(0, 3.3, hd + 1.1, w - 0.8, 0.28, 2.2, roofMat, false, true, 0.14, 0, 0);

    const yBase = 0.42;
    // Walls with windows & front doorway
    loc.p(0, yBase + 1.8, -hd + 0.35, w, 3.6, 0.7, wallMat, true, true);
    loc.p(-hw + 0.35, yBase + 1.8, 0, 0.7, 3.6, d - 1.4, wallMat, true, true);
    loc.p(hw - 0.35, yBase + 1.8, 0, 0.7, 3.6, d - 1.4, wallMat, true, true);

    [-4.2, -2.0, 2.0, 4.2].forEach((wx, idx) => {
      if (idx === 1 || idx === 2) {
        loc.p(wx, yBase + 0.55, hd - 0.35, 2.0, 1.1, 0.7, wallMat, true, false);
        loc.p(wx, yBase + 1.8, hd - 0.35, 2.0, 1.4, 0.45, Materials.window, true, false);
        loc.p(wx, yBase + 3.05, hd - 0.35, 2.0, 1.1, 0.7, wallMat, true, true);
      } else {
        loc.p(wx, yBase + 1.8, hd - 0.35, 2.4, 3.6, 0.7, wallMat, true, true);
      }
    });
    loc.p(0, yBase + 3.1, hd - 0.35, 2.2, 1.0, 0.7, wallMat, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.35, 1.9, 2.6, 0.22, Materials.wood, 'Porta do Bangalô');

    // Gabled pitched roof + stone chimney
    for (let s = 0; s < 5; s++) {
      loc.p(0, yBase + 3.8 + s * 0.55, 0, w + 1.2 - s * 1.8, 0.56, d + 1.2 - s * 1.1, roofMat, false, true);
    }
    loc.p(-hw + 1.2, yBase + 3.6, -hd + 1.2, 1.1, 4.6, 1.1, Materials.mossyStoneBrick, false, true);

    // Cozy interior
    const [bedX, bedZ] = loc.toWorld(-3.6, -2.4);
    props.addDetailedBed(bedX, yBase, bedZ, rotY);
    const [kx, kz] = loc.toWorld(3.4, -2.6);
    props.addDetailedKitchen(kx, yBase, kz, rotY);
    const [sx, sz] = loc.toWorld(3.2, 2.0);
    props.addDetailedSofa(sx, yBase, sz, rotY + Math.PI);
    const [dx, dz] = loc.toWorld(-3.0, 2.2);
    props.addDetailedDiningSet(dx, yBase, dz, rotY);

    const [l1x, l1z] = loc.toWorld(0, -1.2);
    const [l2x, l2z] = loc.toWorld(-2.4, 0.5);
    ctx.pushLootSpawn(l1x, yBase + 0.1, l1z, 'food');
    ctx.pushLootSpawn(l2x, yBase + 0.1, l2z, 'water');
  }

  function buildGlassOfficeTower(bx: number, bz: number, rotY = 0, floors = 5): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 14;
    const floorH = 3.8;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'building', 'Torre Comercial');

    loc.p(0, 0.18, 0, w + 0.6, 0.22, d + 0.6, Materials.whiteConcrete, true, false);
    // Corner steel columns
    [
      [-hw + 0.4, -hd + 0.4],
      [hw - 0.4, -hd + 0.4],
      [-hw + 0.4, hd - 0.4],
      [hw - 0.4, hd - 0.4],
    ].forEach(([px, pz]) => {
      loc.p(px, 0.29 + (floors * floorH) / 2, pz, 0.8, floors * floorH, 0.8, Materials.metal, true, true);
    });

    for (let f = 0; f < floors; f++) {
      const yBase = 0.29 + f * floorH;
      const nextY = yBase + floorH;

      // Curtain-wall glass bands on all 4 facades
      loc.p(0, yBase + 0.55, -hd + 0.4, w - 1.6, 1.1, 0.5, Materials.officePanel, true, false);
      loc.p(0, yBase + 2.05, -hd + 0.4, w - 1.6, 1.9, 0.35, Materials.modernGlass, true, false);
      loc.p(0, yBase + 3.4, -hd + 0.4, w - 1.6, 0.8, 0.5, Materials.officePanel, true, true);

      loc.p(-hw + 0.4, yBase + 0.55, 0, 0.5, 1.1, d - 1.6, Materials.officePanel, true, false);
      loc.p(-hw + 0.4, yBase + 2.05, 0, 0.35, 1.9, d - 1.6, Materials.modernGlass, true, false);
      loc.p(-hw + 0.4, yBase + 3.4, 0, 0.5, 0.8, d - 1.6, Materials.officePanel, true, true);

      loc.p(hw - 0.4, yBase + 0.55, 0, 0.5, 1.1, d - 1.6, Materials.officePanel, true, false);
      loc.p(hw - 0.4, yBase + 2.05, 0, 0.35, 1.9, d - 1.6, Materials.modernGlass, true, false);
      loc.p(hw - 0.4, yBase + 3.4, 0, 0.5, 0.8, d - 1.6, Materials.officePanel, true, true);

      if (f === 0) {
        loc.p(-4.2, yBase + 1.9, hd - 0.4, 4.4, 3.8, 0.5, Materials.modernGlass, true, false);
        loc.p(4.2, yBase + 1.9, hd - 0.4, 4.4, 3.8, 0.5, Materials.modernGlass, true, false);
        loc.p(0, yBase + 3.3, hd - 0.4, 4.0, 1.0, 0.5, Materials.officePanel, true, true);
        loc.p(0, 3.0, hd + 0.8, 4.2, 0.25, 1.6, Materials.metal, false, true);
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.4, 2.6, 2.75, 0.22, Materials.modernGlass, 'Entrada da Torre');
      } else {
        loc.p(0, yBase + 0.55, hd - 0.4, w - 1.6, 1.1, 0.5, Materials.officePanel, true, false);
        loc.p(0, yBase + 2.05, hd - 0.4, w - 1.6, 1.9, 0.35, Materials.modernGlass, true, false);
        loc.p(0, yBase + 3.4, hd - 0.4, w - 1.6, 0.8, 0.5, Materials.officePanel, true, true);
      }

      if (f < 3) {
        const [dx, dz] = loc.toWorld(-3.6, -3.2);
        props.addDetailedOfficeDesk(dx, yBase, dz, rotY);
        const [dx2, dz2] = loc.toWorld(-3.6, 3.2);
        props.addDetailedOfficeDesk(dx2, yBase, dz2, rotY + Math.PI);
      }

      if (f < floors - 1) {
        const slabY = nextY - 0.15;
        loc.p(-1.75, slabY, 0, 8.7, 0.3, 12.2, Materials.tileFloor, true, true);
        loc.p(4.35, slabY, 4.2, 3.5, 0.3, 3.8, Materials.tileFloor, true, true);
        loc.p(4.35, slabY, -4.5, 3.5, 0.3, 3.2, Materials.tileFloor, true, true);
        props.buildStaircaseRotated(bx, bz, rotY, 4.4, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.metal, floorH);
      }
    }

    const roofY = 0.29 + floors * floorH;
    loc.p(0, roofY - 0.15, 0, w - 0.6, 0.3, d - 0.6, Materials.grimeConcrete, true, true);
    loc.p(0, roofY + 0.45, -hd + 0.3, w, 0.9, 0.45, Materials.metal, true, true);
    loc.p(0, roofY + 0.45, hd - 0.3, w, 0.9, 0.45, Materials.metal, true, true);
    loc.p(-hw + 0.3, roofY + 0.45, 0, 0.45, 0.9, d - 0.9, Materials.metal, true, true);
    loc.p(hw - 0.3, roofY + 0.45, 0, 0.45, 0.9, d - 0.9, Materials.metal, true, true);
    // Helipad 'H' on roof
    loc.p(-1.4, roofY + 0.03, 0, 0.6, 0.05, 4.4, Materials.yellowMetal, false, false);
    loc.p(1.4, roofY + 0.03, 0, 0.6, 0.05, 4.4, Materials.yellowMetal, false, false);
    loc.p(0, roofY + 0.03, 0, 2.8, 0.05, 0.6, Materials.yellowMetal, false, false);

    const [l1x, l1z] = loc.toWorld(-2.4, 0);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'scrap');
    ctx.pushLootSpawn(bx, 4.15, bz, 'ammo');
    ctx.pushLootSpawn(bx, roofY + 0.15, bz, 'medkit');
  }

  function buildRadioBroadcastStation(bx: number, bz: number, rotY = 0): void {
    ctx.resetBuildingIdx();
    const w = 12;
    const d = 12;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'military', 'Estação de Rádio');

    loc.p(0, 0.16, 0, w + 0.6, 0.2, d + 0.6, Materials.grimeConcrete, true, false);
    // Fenced perimeter
    const [fnx, fnz] = loc.toWorld(0, -6);
    ctx.addChainFenceSegment(fnx, fnz, 11.4, rotY, 2.2, 0.16);
    const [fwx, fwz] = loc.toWorld(-6, 0);
    ctx.addChainFenceSegment(fwx, fwz, 11.4, rotY + Math.PI / 2, 2.2, 0.16);
    const [fex, fez] = loc.toWorld(6, 0);
    ctx.addChainFenceSegment(fex, fez, 11.4, rotY + Math.PI / 2, 2.2, 0.16);

    // Concrete radio bunker on left
    loc.p(-2.2, 1.8, -1.6, 6.4, 3.2, 6.2, Materials.grimeConcrete, true, true);
    loc.p(-2.2, 3.55, -1.6, 6.8, 0.32, 6.6, Materials.metal, true, true);
    ctx.addInteractiveDoor(bx, bz, rotY, -2.2, 0.26, 1.5, 1.9, 2.55, 0.24, Materials.steelSafe, 'Porta da Estação');
    const [rx, rz] = loc.toWorld(-2.6, -2.2);
    props.addMilitaryCotAndRadio(rx, 0.26, rz, rotY);
    ctx.addInteractiveSafe(bx, bz, rotY, -0.4, 0.26, -3.4, ['ammo', 'grenade', 'scrap']);

    // Tall 18m steel radio mast on right
    [
      [2.6, -2.6],
      [4.4, -2.6],
      [2.6, -0.8],
      [4.4, -0.8],
    ].forEach(([tx, tz]) => {
      loc.p(tx, 9.0, tz, 0.24, 18.0, 0.24, Materials.rust, true, true);
    });
    for (let h = 3; h <= 15; h += 4) {
      loc.p(3.5, h, -1.7, 2.0, 0.2, 2.0, Materials.metal, false, false);
    }
    loc.p(3.5, 18.4, -1.7, 0.42, 0.42, 0.42, Materials.redNeonGlow, false, false);

    const [l1x, l1z] = loc.toWorld(2.2, 3.4);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'ammo');
    ctx.pushLootSpawn(bx, 0.35, bz + 3.2, 'scrap');
  }

  // ==================== NEW YORK CITY INSPIRED SKYSCRAPERS & TOWNHOUSES ====================

  function buildNycArtDecoSkyscraper(bx: number, bz: number, rotY = 0, totalFloors = 8): void {
    ctx.resetBuildingIdx();
    const w = 16;
    const d = 16;
    const floorH = 3.8;
    const hw = w / 2;
    const hd = d / 2;
    const explorableFloors = Math.min(4, totalFloors);
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'building', 'Arranha-Céu Art Déco NY');

    // Granite lobby plinth & Art Deco entrance marquee
    loc.p(0, 0.18, 0, w + 0.8, 0.24, d + 0.8, Materials.plazaMarble, true, false);
    loc.p(0, 3.1, hd + 0.85, 5.2, 0.35, 1.8, Materials.yellowMetal, false, true);

    const lowerFloors = Math.min(5, totalFloors);
    for (let f = 0; f < lowerFloors; f++) {
      const yBase = 0.3 + f * floorH;
      const nextY = yBase + floorH;

      // Limestone corner pilasters & recessed steel/glass bays
      loc.p(0, yBase + 0.55, -hd + 0.4, w - 1.2, 1.1, 0.65, Materials.limestoneBlock, true, false);
      loc.p(0, yBase + 2.05, -hd + 0.4, w - 1.6, 1.9, 0.4, Materials.nycGlassFacade, true, false);
      loc.p(0, yBase + 3.4, -hd + 0.4, w - 1.2, 0.8, 0.65, Materials.limestoneBlock, true, true);

      loc.p(-hw + 0.4, yBase + 0.55, 0, 0.65, 1.1, d - 1.2, Materials.limestoneBlock, true, false);
      loc.p(-hw + 0.4, yBase + 2.05, 0, 0.4, 1.9, d - 1.6, Materials.nycGlassFacade, true, false);
      loc.p(-hw + 0.4, yBase + 3.4, 0, 0.65, 0.8, d - 1.2, Materials.limestoneBlock, true, true);

      loc.p(hw - 0.4, yBase + 0.55, 0, 0.65, 1.1, d - 1.2, Materials.limestoneBlock, true, false);
      loc.p(hw - 0.4, yBase + 2.05, 0, 0.4, 1.9, d - 1.6, Materials.nycGlassFacade, true, false);
      loc.p(hw - 0.4, yBase + 3.4, 0, 0.65, 0.8, d - 1.2, Materials.limestoneBlock, true, true);

      if (f === 0) {
        loc.p(-4.8, yBase + 1.9, hd - 0.4, 5.2, 3.8, 0.65, Materials.limestoneBlock, true, true);
        loc.p(4.8, yBase + 1.9, hd - 0.4, 5.2, 3.8, 0.65, Materials.limestoneBlock, true, true);
        loc.p(0, yBase + 3.3, hd - 0.4, 4.4, 1.0, 0.65, Materials.limestoneBlock, true, true);
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.4, 2.7, 2.75, 0.24, Materials.metal, 'Entrada do Arranha-Céu');
      } else {
        loc.p(0, yBase + 0.55, hd - 0.4, w - 1.2, 1.1, 0.65, Materials.limestoneBlock, true, false);
        loc.p(0, yBase + 2.05, hd - 0.4, w - 1.6, 1.9, 0.4, Materials.nycGlassFacade, true, false);
        loc.p(0, yBase + 3.4, hd - 0.4, w - 1.2, 0.8, 0.65, Materials.limestoneBlock, true, true);
      }

      if (f < explorableFloors - 1) {
        const slabY = nextY - 0.15;
        loc.p(-2.0, slabY, 0, 10.2, 0.3, 14.2, Materials.tileFloor, true, true);
        loc.p(4.9, slabY, 4.7, 4.2, 0.3, 4.6, Materials.tileFloor, true, true);
        loc.p(4.9, slabY, -4.9, 4.2, 0.3, 4.2, Materials.tileFloor, true, true);
        props.buildStaircaseRotated(bx, bz, rotY, 4.9, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.metal, floorH);
      }

      if (f < 3) {
        const [dx, dz] = loc.toWorld(-4.2, -3.5);
        props.addDetailedOfficeDesk(dx, yBase, dz, rotY);
      }
    }

    // Corner limestone fins
    [
      [-hw + 0.5, -hd + 0.5],
      [hw - 0.5, -hd + 0.5],
      [-hw + 0.5, hd - 0.5],
      [hw - 0.5, hd - 0.5],
    ].forEach(([cx, cz]) => {
      loc.p(cx, 0.3 + (lowerFloors * floorH) / 2, cz, 1.1, lowerFloors * floorH, 1.1, Materials.limestoneBlock, true, true);
    });

    // Stepped upper shaft (floors 5..totalFloors)
    const midStart = 0.3 + lowerFloors * floorH;
    const midFloors = Math.max(2, totalFloors - lowerFloors);
    const midH = midFloors * floorH;
    loc.p(0, midStart, 0, 16.2, 0.4, 16.2, Materials.limestoneBlock, true, true);
    loc.p(0, midStart + midH / 2, 0, 11.4, midH, 11.4, Materials.limestoneBlock, true, true);
    loc.p(0, midStart + midH / 2, 0, 11.7, midH - 1.2, 9.2, Materials.nycGlassFacade, false, false);
    loc.p(0, midStart + midH / 2, 0, 9.2, midH - 1.2, 11.7, Materials.nycGlassFacade, false, false);

    // Chrysler/Empire crown setback + tall spire antenna
    const crownBase = midStart + midH;
    loc.p(0, crownBase + 1.8, 0, 7.2, 3.6, 7.2, Materials.limestoneBlock, false, true);
    loc.p(0, crownBase + 4.8, 0, 4.0, 2.4, 4.0, Materials.metal, false, true);
    loc.p(0, crownBase + 9.2, 0, 0.35, 7.2, 0.35, Materials.silverCar, false, false);
    loc.p(0, crownBase + 13.0, 0, 0.45, 0.45, 0.45, Materials.redNeonGlow, false, false);

    const [l1x, l1z] = loc.toWorld(-3.2, 1.5);
    ctx.pushLootSpawn(l1x, 0.4, l1z, 'scrap');
    ctx.pushLootSpawn(bx, 4.2, bz, 'ammo');
    ctx.pushLootSpawn(bx, 8.0, bz, 'medkit');
  }

  function buildNycTallGlassTower(bx: number, bz: number, rotY = 0, totalFloors = 7): void {
    ctx.resetBuildingIdx();
    const w = 15;
    const d = 15;
    const floorH = 3.8;
    const hw = w / 2;
    const hd = d / 2;
    const explorableFloors = Math.min(4, totalFloors);
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'building', 'Torre Midtown NY');

    loc.p(0, 0.18, 0, w + 0.6, 0.22, d + 0.6, Materials.nycSidewalk, true, false);

    for (let f = 0; f < explorableFloors; f++) {
      const yBase = 0.29 + f * floorH;
      const nextY = yBase + floorH;

      loc.p(0, yBase + 0.5, -hd + 0.4, w - 1.4, 1.0, 0.5, Materials.officePanel, true, false);
      loc.p(0, yBase + 2.0, -hd + 0.4, w - 1.4, 2.0, 0.35, Materials.nycGlassFacade, true, false);
      loc.p(0, yBase + 3.4, -hd + 0.4, w - 1.4, 0.8, 0.5, Materials.officePanel, true, true);

      loc.p(-hw + 0.4, yBase + 0.5, 0, 0.5, 1.0, d - 1.4, Materials.officePanel, true, false);
      loc.p(-hw + 0.4, yBase + 2.0, 0, 0.35, 2.0, d - 1.4, Materials.nycGlassFacade, true, false);
      loc.p(-hw + 0.4, yBase + 3.4, 0, 0.5, 0.8, d - 1.4, Materials.officePanel, true, true);

      loc.p(hw - 0.4, yBase + 0.5, 0, 0.5, 1.0, d - 1.4, Materials.officePanel, true, false);
      loc.p(hw - 0.4, yBase + 2.0, 0, 0.35, 2.0, d - 1.4, Materials.nycGlassFacade, true, false);
      loc.p(hw - 0.4, yBase + 3.4, 0, 0.5, 0.8, d - 1.4, Materials.officePanel, true, true);

      if (f === 0) {
        loc.p(-4.6, yBase + 1.9, hd - 0.4, 4.6, 3.8, 0.5, Materials.nycGlassFacade, true, false);
        loc.p(4.6, yBase + 1.9, hd - 0.4, 4.6, 3.8, 0.5, Materials.nycGlassFacade, true, false);
        loc.p(0, yBase + 3.3, hd - 0.4, 4.4, 1.0, 0.5, Materials.officePanel, true, true);
        loc.p(0, 3.0, hd + 0.85, 4.8, 0.25, 1.6, Materials.metal, false, true);
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.4, 2.6, 2.75, 0.22, Materials.nycGlassFacade, 'Lobby Midtown');
      } else {
        loc.p(0, yBase + 0.5, hd - 0.4, w - 1.4, 1.0, 0.5, Materials.officePanel, true, false);
        loc.p(0, yBase + 2.0, hd - 0.4, w - 1.4, 2.0, 0.35, Materials.nycGlassFacade, true, false);
        loc.p(0, yBase + 3.4, hd - 0.4, w - 1.4, 0.8, 0.5, Materials.officePanel, true, true);
      }

      if (f < 2) {
        const [dx, dz] = loc.toWorld(-3.8, -3.4);
        props.addDetailedOfficeDesk(dx, yBase, dz, rotY);
      }

      if (f < explorableFloors - 1) {
        const slabY = nextY - 0.15;
        loc.p(-1.9, slabY, 0, 9.5, 0.3, 13.2, Materials.tileFloor, true, true);
        loc.p(4.65, slabY, 4.4, 3.9, 0.3, 4.2, Materials.tileFloor, true, true);
        loc.p(4.65, slabY, -4.6, 3.9, 0.3, 3.8, Materials.tileFloor, true, true);
        props.buildStaircaseRotated(bx, bz, rotY, 4.65, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.metal, floorH);
      }
    }

    // Corner steel columns through lower section
    [
      [-hw + 0.4, -hd + 0.4],
      [hw - 0.4, -hd + 0.4],
      [-hw + 0.4, hd - 0.4],
      [hw - 0.4, hd - 0.4],
    ].forEach(([px, pz]) => {
      loc.p(px, 0.29 + (explorableFloors * floorH) / 2, pz, 0.85, explorableFloors * floorH, 0.85, Materials.metal, true, true);
    });

    // Upper high-rise glass floors
    const upperStart = 0.29 + explorableFloors * floorH;
    const upperFloors = Math.max(2, totalFloors - explorableFloors);
    const upperH = upperFloors * floorH;
    loc.p(0, upperStart, 0, w, 0.32, d, Materials.officePanel, true, true);
    loc.p(0, upperStart + upperH / 2, 0, w - 0.8, upperH, d - 0.8, Materials.nycGlassFacade, true, true);
    for (let u = 1; u <= upperFloors; u++) {
      loc.p(0, upperStart + u * floorH - 0.25, 0, w - 0.5, 0.5, d - 0.5, Materials.officePanel, false, false);
    }

    // Mechanical penthouse & twin aviation lights
    const roofY = upperStart + upperH;
    loc.p(0, roofY + 1.3, 0, 8.2, 2.6, 8.2, Materials.grimeConcrete, false, true);
    loc.p(-3.2, roofY + 3.0, -3.2, 0.3, 0.3, 0.3, Materials.redNeonGlow, false, false);
    loc.p(3.2, roofY + 3.0, 3.2, 0.3, 0.3, 0.3, Materials.redNeonGlow, false, false);

    const [l1x, l1z] = loc.toWorld(-2.4, 0);
    ctx.pushLootSpawn(l1x, 0.35, l1z, 'scrap');
    ctx.pushLootSpawn(bx, 4.15, bz, 'ammo');
  }

  function buildNycMidtownCorner(bx: number, bz: number, rotY = 0, totalFloors = 5): void {
    ctx.resetBuildingIdx();
    const w = 14;
    const d = 14;
    const floorH = 3.7;
    const hw = w / 2;
    const hd = d / 2;
    const explorableFloors = Math.min(3, totalFloors);
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'special', 'Edifício Times Square');

    loc.p(0, 0.18, 0, w + 0.6, 0.22, d + 0.6, Materials.nycSidewalk, true, false);
    loc.p(0, 3.0, hd + 0.65, 5.2, 0.26, 1.3, Materials.awningRed, false, true);

    for (let f = 0; f < explorableFloors; f++) {
      const yBase = 0.29 + f * floorH;
      const nextY = yBase + floorH;
      const wallM = f === 0 ? Materials.darkBrick : Materials.brick;

      loc.p(0, yBase + floorH / 2, -hd + 0.35, w, floorH, 0.65, wallM, true, true);
      loc.p(-hw + 0.35, yBase + floorH / 2, 0, 0.65, floorH, d - 1.3, wallM, true, true);
      loc.p(hw - 0.35, yBase + floorH / 2, 0, 0.65, floorH, d - 1.3, wallM, true, true);

      if (f === 0) {
        loc.p(-4.3, yBase + floorH / 2, hd - 0.35, 5.4, floorH, 0.65, wallM, true, true);
        loc.p(4.3, yBase + floorH / 2, hd - 0.35, 5.4, floorH, 0.65, wallM, true, true);
        loc.p(0, yBase + 3.25, hd - 0.35, 3.2, 0.9, 0.65, wallM, true, true);
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.35, 2.2, 2.7, 0.22, Materials.darkWood, 'Entrada Bodega NY');
      } else {
        loc.p(0, yBase + 0.55, hd - 0.35, w, 1.1, 0.65, wallM, true, false);
        loc.p(0, yBase + 2.0, hd - 0.35, w - 1.2, 1.8, 0.4, Materials.window, true, false);
        loc.p(0, yBase + 3.3, hd - 0.35, w, 0.8, 0.65, wallM, true, true);
      }

      if (f < explorableFloors - 1) {
        const slabY = nextY - 0.15;
        loc.p(-1.8, slabY, 0, 9.0, 0.3, 12.2, Materials.parquetFloor, true, true);
        loc.p(4.4, slabY, 4.2, 3.6, 0.3, 3.8, Materials.parquetFloor, true, true);
        loc.p(4.4, slabY, -4.4, 3.6, 0.3, 3.4, Materials.parquetFloor, true, true);
        props.buildStaircaseRotated(bx, bz, rotY, 4.4, yBase, -2.35, 7, 0, 1.0, 1.9, Materials.darkWood, floorH);
      }
    }

    // Upper floors & Times Square glowing billboard panels
    const upStart = 0.29 + explorableFloors * floorH;
    const upFloors = Math.max(2, totalFloors - explorableFloors);
    const upH = upFloors * floorH;
    loc.p(0, upStart, 0, w, 0.3, d, Materials.limestoneBlock, true, true);
    loc.p(0, upStart + upH / 2, 0, w - 0.8, upH, d - 0.8, Materials.darkBrick, true, true);

    // Bright Times Square neon billboards facing forward & right
    loc.p(0, upStart + 2.2, hd - 0.15, 8.6, 3.8, 0.35, Materials.billboardNeon, false, false);
    loc.p(hw - 0.15, 5.8, 0, 0.35, 3.4, 7.2, Materials.billboardNeon, false, false);

    // Classic NYC wooden rooftop water tower on steel legs
    const roofY = upStart + upH;
    [
      [-3.8, -3.8],
      [-2.0, -3.8],
      [-3.8, -2.0],
      [-2.0, -2.0],
    ].forEach(([lx, lz]) => {
      loc.p(lx, roofY + 1.1, lz, 0.24, 2.2, 0.24, Materials.rust, false, false);
    });
    loc.p(-2.9, roofY + 3.2, -2.9, 2.4, 2.2, 2.4, Materials.wood, false, true);
    loc.p(-2.9, roofY + 4.5, -2.9, 1.8, 0.55, 1.8, Materials.darkWood, false, true);

    const [sx, sz] = loc.toWorld(-3.4, -2.8);
    props.addCheckoutCounter(sx, 0.29, sz, rotY);
    ctx.pushLootSpawn(bx, 0.4, bz + 2.5, 'food');
    ctx.pushLootSpawn(bx, 4.0, bz, 'ammo');
  }

  function buildNycBrownstone(bx: number, bz: number, rotY = 0, floors = 4): void {
    ctx.resetBuildingIdx();
    const w = 11;
    const d = 13;
    const floorH = 3.5;
    const hw = w / 2;
    const hd = d / 2;
    const loc = ctx.createLocal(bx, bz, rotY);
    loc.pushMinimap(w, d, 'house', 'Brownstone NY');

    // Raised parlor-level stone base + iconic Manhattan front stoop stairs
    loc.p(0, 0.55, -0.4, w + 0.4, 1.1, d - 0.8, Materials.brownstoneBrick, true, false);
    loc.p(0, 0.25, hd + 0.55, 2.6, 0.5, 0.9, Materials.brownstoneBrick, true, true);
    loc.p(0, 0.55, hd - 0.15, 2.6, 1.1, 0.9, Materials.brownstoneBrick, true, true);
    loc.p(-1.45, 0.9, hd + 0.2, 0.22, 1.2, 1.6, Materials.metal, true, false);
    loc.p(1.45, 0.9, hd + 0.2, 0.22, 1.2, 1.6, Materials.metal, true, false);

    const explorable = Math.min(3, floors);
    for (let f = 0; f < explorable; f++) {
      const yBase = 1.1 + f * floorH;
      const nextY = yBase + floorH;
      loc.p(0, yBase + floorH / 2, -hd + 0.35, w, floorH, 0.65, Materials.brownstoneBrick, true, true);
      loc.p(-hw + 0.35, yBase + floorH / 2, 0, 0.65, floorH, d - 1.4, Materials.brownstoneBrick, true, true);
      loc.p(hw - 0.35, yBase + floorH / 2, 0, 0.65, floorH, d - 1.4, Materials.brownstoneBrick, true, true);

      if (f === 0) {
        loc.p(-3.3, yBase + floorH / 2, hd - 0.45, 4.4, floorH, 0.65, Materials.brownstoneBrick, true, true);
        loc.p(3.3, yBase + floorH / 2, hd - 0.45, 4.4, floorH, 0.65, Materials.brownstoneBrick, true, true);
        loc.p(0, yBase + 3.05, hd - 0.45, 2.2, 0.9, 0.65, Materials.brownstoneBrick, true, true);
        ctx.addInteractiveDoor(bx, bz, rotY, 0, yBase, hd - 0.45, 1.9, 2.55, 0.22, Materials.darkWood, 'Porta da Brownstone');
      } else {
        loc.p(0, yBase + 0.55, hd - 0.45, w, 1.1, 0.65, Materials.brownstoneBrick, true, false);
        loc.p(0, yBase + 1.9, hd - 0.45, w - 1.6, 1.6, 0.4, Materials.window, true, false);
        loc.p(0, yBase + 3.1, hd - 0.45, w, 0.8, 0.65, Materials.brownstoneBrick, true, true);
        // Exterior black iron NYC fire-escape balcony
        loc.p(-2.5, yBase + 0.08, hd + 0.3, 4.2, 0.16, 1.2, Materials.metal, false, false);
        loc.p(-2.5, yBase + 0.65, hd + 0.85, 4.2, 0.9, 0.12, Materials.metal, false, false);
      }

      if (f < explorable - 1) {
        const slabY = nextY - 0.15;
        loc.p(-1.4, slabY, 0, 6.8, 0.28, d - 1.8, Materials.parquetFloor, true, true);
        loc.p(3.3, slabY, 3.6, 2.8, 0.28, 3.4, Materials.parquetFloor, true, true);
        loc.p(3.3, slabY, -3.8, 2.8, 0.28, 3.2, Materials.parquetFloor, true, true);
        props.buildStaircaseRotated(bx, bz, rotY, 3.3, yBase, -2.0, 6, 0, 1.0, 1.75, Materials.wood, floorH);
      }
    }

    // Optional top floor + ornate cornice + rooftop NYC water tank
    const upStart = 1.1 + explorable * floorH;
    const upFloors = Math.max(0, floors - explorable);
    if (upFloors > 0) {
      loc.p(0, upStart + (upFloors * floorH) / 2, 0, w, upFloors * floorH, d - 0.4, Materials.brownstoneBrick, true, true);
    }
    const roofY = upStart + upFloors * floorH;
    loc.p(0, roofY - 0.12, 0, w + 0.5, 0.32, d, Materials.slateRoof, true, true);
    loc.p(0, roofY + 0.35, hd - 0.35, w + 0.7, 0.5, 0.6, Materials.limestoneBlock, false, true);
    // Water tank on stilts
    [
      [2.2, -3.2],
      [3.6, -3.2],
      [2.2, -1.8],
      [3.6, -1.8],
    ].forEach(([tx, tz]) => loc.p(tx, roofY + 0.9, tz, 0.2, 1.8, 0.2, Materials.rust, false, false));
    loc.p(2.9, roofY + 2.5, -2.5, 1.9, 1.7, 1.9, Materials.wood, false, true);

    const [bedX, bedZ] = loc.toWorld(-2.8, -2.4);
    props.addDetailedBed(bedX, 1.1, bedZ, rotY);
    const [sx, sz] = loc.toWorld(-2.6, 2.2);
    props.addDetailedSofa(sx, 1.1, sz, rotY + Math.PI);
    ctx.pushLootSpawn(bx, 1.2, bz, 'food');
    ctx.pushLootSpawn(bx, 1.1 + floorH + 0.15, bz, 'water');
  }

  return {
    buildSkeletalSkyscraper,
    buildIntactBuilding,
    buildCornerShop,
    buildExplorableHouse,
    buildSupermarket,
    buildPoliceClinic,
    buildRuinedChurch,
    buildWoodenWatchtower,
    buildFireStation,
    buildCentralBank,
    buildPharmacy,
    buildAbandonedSchool,
    buildWarehouse,
    buildRetroDiner,
    buildTwoStoryMotel,
    buildGasStation,
    buildMilitaryCamp,
    buildConstructionSite,
    buildMetroEntrance,
    buildMetroTunnelSlice,
    buildPlazaCentral,
    buildForestCabin,
    buildMilitaryCheckpoint,
    buildQuarantineZone,
    buildRangerWatchtower,
    buildForestCampsite,
    buildBrickApartmentBlock,
    buildAutoRepairGarage,
    buildHardwareStore,
    buildSuburbanBungalow,
    buildGlassOfficeTower,
    buildRadioBroadcastStation,
    buildNycArtDecoSkyscraper,
    buildNycTallGlassTower,
    buildNycMidtownCorner,
    buildNycBrownstone,
  };
}
