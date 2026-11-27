import * as THREE from 'three';
import type { MaterialBank, ZombieAppearance } from './textures';
import {
  LOOT_DEFINITIONS,
  type AnimalSpecies,
  type KeyId,
  type LootType,
  type WeaponId,
  type ZombieClass,
  type ZombieRig,
} from './types';

export interface WeaponRefs {
  weaponPivot: THREE.Group;
  weaponMeshGroup: THREE.Group;
  m4Group: THREE.Group;
  shotgunGroup: THREE.Group;
  rifleGroup: THREE.Group;
  crowbarGroup: THREE.Group;
  muzzleFlashMesh: THREE.Group;
  muzzlePointLight: THREE.PointLight;
  boltMesh: THREE.Mesh;
  tacticalFlashlight: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
  flashlightLensMat: THREE.MeshStandardMaterial;
  setActiveWeapon: (id: WeaponId) => void;
}

export function buildFirstPersonWeapon(camera: THREE.PerspectiveCamera, _Materials: MaterialBank): WeaponRefs {
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.24, -0.21, -0.42);
  weaponPivot.rotation.set(0.02, 0.07, 0);
  camera.add(weaponPivot);

  const weaponMeshGroup = new THREE.Group();
  weaponPivot.add(weaponMeshGroup);

  const m4Group = new THREE.Group();
  const shotgunGroup = new THREE.Group();
  const rifleGroup = new THREE.Group();
  const crowbarGroup = new THREE.Group();
  shotgunGroup.visible = false;
  rifleGroup.visible = false;
  crowbarGroup.visible = false;
  weaponMeshGroup.add(m4Group, shotgunGroup, rifleGroup, crowbarGroup);

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x14181f, metalness: 0.78, roughness: 0.36 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.82, roughness: 0.30 });
  const tanPolymer = new THREE.MeshStandardMaterial({ color: 0x735638, metalness: 0.1, roughness: 0.68 });
  const woodStockMat = new THREE.MeshStandardMaterial({ color: 0x6b3e22, metalness: 0.06, roughness: 0.78 });
  const crowbarRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.45, roughness: 0.48 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: 0.9, roughness: 0.22 });
  const redDotGlass = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32 });
  const redDotReticle = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const laserGlow = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e1a19, roughness: 0.84 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x8a5d3b, roughness: 0.88 });

  // Arms & Tactical Flashlight stay on weaponMeshGroup so all weapons share them
  const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.11), gloveMat);
  rightHand.position.set(0.01, -0.11, 0.15);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.26), sleeveMat);
  rightArm.position.set(0.06, -0.17, 0.30);
  rightArm.rotation.y = -0.25;
  rightArm.rotation.x = 0.25;

  const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.085, 0.10), gloveMat);
  leftHand.position.set(-0.035, -0.065, -0.23);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.34), sleeveMat);
  leftArm.position.set(-0.14, -0.15, -0.04);
  leftArm.rotation.y = 0.38;
  leftArm.rotation.x = 0.22;
  weaponMeshGroup.add(rightHand, rightArm, leftHand, leftArm);

  const flashlightBody = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.13), gunMetal);
  flashlightBody.position.set(-0.064, 0.02, -0.28);
  const flashlightLensMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0xfef08a,
    emissiveIntensity: 0,
    roughness: 0.28,
    envMapIntensity: 0.2,
  });
  const flashlightLens = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.01), flashlightLensMat);
  flashlightLens.position.set(-0.064, 0.02, -0.346);
  weaponMeshGroup.add(flashlightBody, flashlightLens);

  const tacticalFlashlight = new THREE.SpotLight(0xfff1cc, 0, 48, Math.PI / 5.2, 0.55, 1.35);
  tacticalFlashlight.position.set(-0.064, 0.02, -0.36);
  const flashlightTarget = new THREE.Object3D();
  flashlightTarget.position.set(0, -0.02, -12);
  weaponMeshGroup.add(tacticalFlashlight, flashlightTarget);
  tacticalFlashlight.target = flashlightTarget;

  // --- M4A1 CARBINE ---
  const upperReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.38), gunMetal);
  upperReceiver.position.set(0, 0.025, 0.02);
  const lowerReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.28), darkMetal);
  lowerReceiver.position.set(0, -0.035, 0.05);
  m4Group.add(upperReceiver, lowerReceiver);

  const boltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.11), chromeMat);
  boltMesh.position.set(0.045, 0.025, -0.01);
  m4Group.add(boltMesh);

  for (let z = -0.32; z <= 0.18; z += 0.035) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.018, 0.02), darkMetal);
    rib.position.set(0, 0.07, z);
    m4Group.add(rib);
  }

  const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.11), darkMetal);
  sightBase.position.set(0, 0.088, 0.04);
  const sightHoodLeft = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.06, 0.09), darkMetal);
  sightHoodLeft.position.set(-0.032, 0.125, 0.04);
  const sightHoodRight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.06, 0.09), darkMetal);
  sightHoodRight.position.set(0.032, 0.125, 0.04);
  const sightHoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.012, 0.09), darkMetal);
  sightHoodTop.position.set(0, 0.155, 0.04);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.048, 0.008), redDotGlass);
  lens.position.set(0, 0.124, 0.04);
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.009, 0.01), redDotReticle);
  dot.position.set(0, 0.124, 0.04);
  m4Group.add(sightBase, sightHoodLeft, sightHoodRight, sightHoodTop, lens, dot);

  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.085, 0.28), darkMetal);
  handguard.position.set(0, 0.015, -0.24);
  const laserBox = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.09), darkMetal);
  laserBox.position.set(0.062, 0.025, -0.28);
  const laserDot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.01), laserGlow);
  laserDot.position.set(0.062, 0.025, -0.326);
  const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.065), darkMetal);
  foregrip.position.set(0, -0.065, -0.24);
  foregrip.rotation.x = 0.25;
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.22), darkMetal);
  barrel.position.set(0, 0.022, -0.46);
  const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.07), gunMetal);
  muzzleBrake.position.set(0, 0.022, -0.58);
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.045, 0.025), darkMetal);
  frontSight.position.set(0, 0.085, -0.35);
  const magUpper = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.095), darkMetal);
  magUpper.position.set(0, -0.10, -0.04);
  magUpper.rotation.x = 0.15;
  const magLower = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.095), tanPolymer);
  magLower.position.set(0, -0.19, -0.065);
  magLower.rotation.x = 0.32;
  const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.075), darkMetal);
  pistolGrip.position.set(0, -0.11, 0.14);
  pistolGrip.rotation.x = -0.26;
  const stockTube = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.18), gunMetal);
  stockTube.position.set(0, 0.02, 0.27);
  const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.14), tanPolymer);
  stockBody.position.set(0, -0.015, 0.34);

  m4Group.add(
    handguard,
    laserBox,
    laserDot,
    foregrip,
    barrel,
    muzzleBrake,
    frontSight,
    magUpper,
    magLower,
    pistolGrip,
    stockTube,
    stockBody
  );

  // --- ESCOPETA TÁTICA 12G ---
  const sgReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.32), darkMetal);
  sgReceiver.position.set(0, 0.01, 0.04);
  const sgBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 0.56), gunMetal);
  sgBarrel.position.set(0, 0.045, -0.34);
  const sgTube = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.046, 0.48), darkMetal);
  sgTube.position.set(0, -0.008, -0.30);
  const sgPump = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.075, 0.20), tanPolymer);
  sgPump.position.set(0, -0.012, -0.24);
  const sgStock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.28), darkMetal);
  sgStock.position.set(0, -0.035, 0.29);
  sgStock.rotation.x = 0.14;
  const sgGrip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, 0.078), darkMetal);
  sgGrip.position.set(0, -0.09, 0.15);
  sgGrip.rotation.x = -0.3;
  const sgSight = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.03), redDotReticle);
  sgSight.position.set(0, 0.078, -0.58);
  shotgunGroup.add(sgReceiver, sgBarrel, sgTube, sgPump, sgStock, sgGrip, sgSight);

  // --- RIFLE DE CAÇA ---
  const rfStockBody = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.11, 0.62), woodStockMat);
  rfStockBody.position.set(0, -0.015, 0.04);
  const rfButt = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.14, 0.22), woodStockMat);
  rfButt.position.set(0, -0.045, 0.30);
  rfButt.rotation.x = 0.08;
  const rfReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.072, 0.24), gunMetal);
  rfReceiver.position.set(0, 0.045, 0.02);
  const rfBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.62), darkMetal);
  rfBarrel.position.set(0, 0.052, -0.40);
  const rfScopeTube = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.28), darkMetal);
  rfScopeTube.position.set(0, 0.125, -0.02);
  const rfScopeFront = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.064, 0.08), gunMetal);
  rfScopeFront.position.set(0, 0.125, -0.15);
  const rfScopeLens = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.01), redDotGlass);
  rfScopeLens.position.set(0, 0.125, -0.19);
  const rfBoltHandle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.022), chromeMat);
  rfBoltHandle.position.set(0.055, 0.05, 0.04);
  rifleGroup.add(rfStockBody, rfButt, rfReceiver, rfBarrel, rfScopeTube, rfScopeFront, rfScopeLens, rfBoltHandle);

  // --- PÉ DE CABRA ---
  const cbShaft = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.68), crowbarRedMat);
  cbShaft.position.set(0.02, -0.02, -0.16);
  cbShaft.rotation.x = -0.35;
  cbShaft.rotation.y = 0.08;
  const cbHook = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.16, 0.08), chromeMat);
  cbHook.position.set(0.05, 0.16, -0.44);
  cbHook.rotation.x = 0.45;
  const cbTip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.04, 0.14), chromeMat);
  cbTip.position.set(0.055, 0.22, -0.37);
  cbTip.rotation.x = 0.9;
  const cbClaw = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.05, 0.11), chromeMat);
  cbClaw.position.set(-0.01, -0.12, 0.15);
  cbClaw.rotation.x = -0.35;
  crowbarGroup.add(cbShaft, cbHook, cbTip, cbClaw);

  const muzzleFlashMesh = new THREE.Group();
  const flashCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })
  );
  const flashCross1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.08, 0.09),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
  );
  const flashCross2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.36, 0.09),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  muzzleFlashMesh.add(flashCore, flashCross1, flashCross2);
  muzzleFlashMesh.position.set(0, 0.022, -0.68);
  muzzleFlashMesh.visible = false;
  weaponMeshGroup.add(muzzleFlashMesh);

  const muzzlePointLight = new THREE.PointLight(0xfbbf24, 0, 18);
  muzzlePointLight.position.set(0, 0.05, -0.85);
  weaponMeshGroup.add(muzzlePointLight);

  const setActiveWeapon = (id: WeaponId) => {
    m4Group.visible = id === 'm4';
    shotgunGroup.visible = id === 'shotgun';
    rifleGroup.visible = id === 'rifle';
    crowbarGroup.visible = id === 'crowbar';
    leftHand.visible = id !== 'crowbar';
    leftArm.visible = id !== 'crowbar';
    if (id === 'shotgun') {
      muzzleFlashMesh.position.set(0, 0.045, -0.66);
      muzzleFlashMesh.scale.setScalar(1.35);
    } else if (id === 'rifle') {
      muzzleFlashMesh.position.set(0, 0.052, -0.76);
      muzzleFlashMesh.scale.setScalar(1.15);
    } else {
      muzzleFlashMesh.position.set(0, 0.022, -0.68);
      muzzleFlashMesh.scale.setScalar(1);
    }
  };

  return {
    weaponPivot,
    weaponMeshGroup,
    m4Group,
    shotgunGroup,
    rifleGroup,
    crowbarGroup,
    muzzleFlashMesh,
    muzzlePointLight,
    boltMesh,
    tacticalFlashlight,
    flashlightTarget,
    flashlightLensMat,
    setActiveWeapon,
  };
}

const ZOMBIE_HITBOX_MAT = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
  colorWrite: false,
});
const ZOMBIE_HEAD_HIT_GEO = new THREE.BoxGeometry(0.84, 0.74, 0.84);
const ZOMBIE_BODY_HIT_GEO = new THREE.BoxGeometry(0.98, 1.38, 0.78);

const HAT_RIOT_MAT = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.42 });
const HAT_PAD_MAT = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.48 });
const HAT_CYST_MAT = new THREE.MeshStandardMaterial({
  color: 0x84cc16,
  emissive: 0x65a30d,
  emissiveIntensity: 1.4,
  roughness: 0.35,
});
const HAT_POLICE_MAT = new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.58 });
const HAT_BADGE_MAT = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.3 });
const HAT_HARDHAT_MAT = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.15 });
const HAT_MASK_MAT = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.72 });

export function createZombieRig(
  zClass: ZombieClass,
  appearance: ZombieAppearance,
  isSoftwareGl: boolean
): ZombieRig {
  const root = new THREE.Group();

  const torsoMat = appearance.shirtMat.clone();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.76, 0.36), torsoMat);
  torso.position.set(0, 1.05, 0);
  torso.castShadow = !isSoftwareGl;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), appearance.headMats);
  head.position.set(0, 1.70, 0);
  head.castShadow = !isSoftwareGl;
  root.add(head);

  if (zClass === 'runner') {
    torso.rotation.x = 0.22;
    head.position.z = 0.11;
  }

  const headZ = head.position.z;

  if (appearance.hatType === 'riot_helmet') {
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.28, 0.64), HAT_RIOT_MAT);
    helmet.position.set(0, 1.98, headZ);
    const shoulderPadL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.42), HAT_PAD_MAT);
    shoulderPadL.position.set(-0.44, 1.35, 0);
    const shoulderPadR = shoulderPadL.clone();
    shoulderPadR.position.set(0.44, 1.35, 0);
    root.add(helmet, shoulderPadL, shoulderPadR);
  } else if (appearance.hatType === 'toxic_cysts') {
    const cyst1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), HAT_CYST_MAT);
    cyst1.position.set(0.26, 1.42, 0.08);
    const cyst2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), HAT_CYST_MAT);
    cyst2.position.set(-0.22, 1.88, headZ - 0.1);
    root.add(cyst1, cyst2);
  } else if (appearance.hatType === 'police_cap') {
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.18, 0.60), HAT_POLICE_MAT);
    crown.position.set(0, 1.99, headZ);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.22), HAT_PAD_MAT);
    visor.position.set(0, 1.90, headZ + 0.34);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.04), HAT_BADGE_MAT);
    badge.position.set(0, 1.99, headZ + 0.31);
    root.add(crown, visor, badge);
  } else if (appearance.hatType === 'hardhat') {
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.22, 0.64), HAT_HARDHAT_MAT);
    dome.position.set(0, 1.98, headZ);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.74), HAT_HARDHAT_MAT);
    brim.position.set(0, 1.89, headZ + 0.04);
    root.add(dome, brim);
  } else if (appearance.hatType === 'med_mask') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.06), HAT_MASK_MAT);
    mask.position.set(0, 1.56, headZ + 0.285);
    root.add(mask);
  }

  // Forgiving invisible raycast hit-proxies for reliable FPS hit registration
  const headHit = new THREE.Mesh(ZOMBIE_HEAD_HIT_GEO, ZOMBIE_HITBOX_MAT);
  headHit.position.set(0, 1.72, headZ);
  const bodyHit = new THREE.Mesh(ZOMBIE_BODY_HIT_GEO, ZOMBIE_HITBOX_MAT);
  bodyHit.position.set(0, 0.72, 0);
  root.add(headHit, bodyHit);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.43, 1.32, 0);
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), appearance.skinMat);
  leftArm.position.set(0, -0.28, 0.25);
  leftArm.rotation.x = -Math.PI / 2.1;
  leftArm.castShadow = !isSoftwareGl;
  leftArmPivot.add(leftArm);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.43, 1.32, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), appearance.skinMat);
  rightArm.position.set(0, -0.28, 0.25);
  rightArm.rotation.x = -Math.PI / 2.1;
  rightArm.castShadow = !isSoftwareGl;
  rightArmPivot.add(rightArm);
  root.add(rightArmPivot);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.16, 0.68, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.68, 0.26), appearance.pantsMat);
  leftLeg.position.set(0, -0.34, 0);
  leftLeg.castShadow = !isSoftwareGl;
  leftLegPivot.add(leftLeg);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.16, 0.68, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.68, 0.26), appearance.pantsMat);
  rightLeg.position.set(0, -0.34, 0);
  rightLeg.castShadow = !isSoftwareGl;
  rightLegPivot.add(rightLeg);
  root.add(rightLegPivot);

  return {
    root,
    head,
    torso,
    headHit,
    bodyHit,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
  };
}

const LOOT_SHARED = {
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.65, roughness: 0.42 }),
  brightSteel: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.32 }),
  brassMat: new THREE.MeshStandardMaterial({ color: 0xd4a72c, metalness: 0.72, roughness: 0.35 }),
  caseMat: new THREE.MeshStandardMaterial({
    color: 0xd9dee6,
    emissive: 0xb53737,
    emissiveIntensity: 0.08,
    roughness: 0.55,
    metalness: 0.12,
  }),
  crossMat: new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.16,
    roughness: 0.45,
  }),
  ammoGreen: new THREE.MeshStandardMaterial({
    color: 0x4b5d33,
    emissive: 0x3b4a26,
    emissiveIntensity: 0.1,
    roughness: 0.65,
    metalness: 0.32,
  }),
  canMat: new THREE.MeshStandardMaterial({
    color: 0xc2652a,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.12,
    roughness: 0.58,
    metalness: 0.22,
  }),
  rationMat: new THREE.MeshStandardMaterial({ color: 0x785538, roughness: 0.85 }),
  bottleMat: new THREE.MeshStandardMaterial({
    color: 0x2b7cb3,
    emissive: 0x1e4e79,
    emissiveIntensity: 0.16,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.88,
  }),
  labelMat: new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.65 }),
  capMat: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 }),
  rustMat: new THREE.MeshStandardMaterial({ color: 0x734932, roughness: 0.8, metalness: 0.45 }),
  copperMat: new THREE.MeshStandardMaterial({ color: 0xb86f38, roughness: 0.45, metalness: 0.72 }),
  oliveBody: new THREE.MeshStandardMaterial({
    color: 0x4b6b2b,
    emissive: 0x2f451a,
    emissiveIntensity: 0.12,
    roughness: 0.65,
    metalness: 0.25,
  }),
  geo: {
    medBody: new THREE.BoxGeometry(0.46, 0.28, 0.36),
    medHandle: new THREE.BoxGeometry(0.18, 0.06, 0.06),
    medCrossH: new THREE.BoxGeometry(0.22, 0.03, 0.07),
    medCrossV: new THREE.BoxGeometry(0.07, 0.03, 0.20),
    medFrontH: new THREE.BoxGeometry(0.18, 0.06, 0.03),
    medFrontV: new THREE.BoxGeometry(0.06, 0.16, 0.03),
    ammoBody: new THREE.BoxGeometry(0.44, 0.26, 0.26),
    ammoLid: new THREE.BoxGeometry(0.47, 0.06, 0.29),
    ammoLatch: new THREE.BoxGeometry(0.08, 0.1, 0.04),
    ammoHandle: new THREE.BoxGeometry(0.18, 0.04, 0.05),
    ammoBullet: new THREE.BoxGeometry(0.04, 0.11, 0.04),
    foodCan1: new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10),
    foodRim1: new THREE.CylinderGeometry(0.115, 0.115, 0.03, 10),
    foodCan2: new THREE.CylinderGeometry(0.10, 0.10, 0.18, 10),
    foodRim2: new THREE.CylinderGeometry(0.105, 0.105, 0.03, 10),
    foodPouch: new THREE.BoxGeometry(0.28, 0.28, 0.10),
    waterBody: new THREE.CylinderGeometry(0.12, 0.12, 0.30, 8),
    waterLabel: new THREE.CylinderGeometry(0.125, 0.125, 0.11, 8),
    waterNeck: new THREE.CylinderGeometry(0.055, 0.10, 0.08, 8),
    waterCap: new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8),
    scrapPlate: new THREE.BoxGeometry(0.42, 0.06, 0.34),
    scrapCogA: new THREE.BoxGeometry(0.24, 0.08, 0.08),
    scrapCogB: new THREE.BoxGeometry(0.08, 0.08, 0.24),
    scrapCoil: new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8),
    scrapBar: new THREE.BoxGeometry(0.32, 0.05, 0.07),
    grenHull: new THREE.BoxGeometry(0.22, 0.26, 0.22),
    grenBelt: new THREE.BoxGeometry(0.24, 0.06, 0.24),
    grenNeck: new THREE.BoxGeometry(0.11, 0.08, 0.11),
    grenSpoon: new THREE.BoxGeometry(0.05, 0.20, 0.04),
    grenRing: new THREE.BoxGeometry(0.08, 0.08, 0.02),
  },
};

export function createLootMesh(type: LootType): THREE.Group {
  const group = new THREE.Group();
  const { darkSteel, brightSteel, brassMat, geo } = LOOT_SHARED;

  if (type === 'medkit') {
    const body = new THREE.Mesh(geo.medBody, LOOT_SHARED.caseMat);
    const handle = new THREE.Mesh(geo.medHandle, darkSteel);
    handle.position.set(0, 0.17, 0);
    const crossH = new THREE.Mesh(geo.medCrossH, LOOT_SHARED.crossMat);
    crossH.position.set(0, 0.145, 0);
    const crossV = new THREE.Mesh(geo.medCrossV, LOOT_SHARED.crossMat);
    crossV.position.set(0, 0.145, 0);
    const frontCrossH = new THREE.Mesh(geo.medFrontH, LOOT_SHARED.crossMat);
    frontCrossH.position.set(0, 0, 0.185);
    const frontCrossV = new THREE.Mesh(geo.medFrontV, LOOT_SHARED.crossMat);
    frontCrossV.position.set(0, 0, 0.185);
    group.add(body, handle, crossH, crossV, frontCrossH, frontCrossV);
  } else if (type === 'ammo') {
    const body = new THREE.Mesh(geo.ammoBody, LOOT_SHARED.ammoGreen);
    const lid = new THREE.Mesh(geo.ammoLid, LOOT_SHARED.ammoGreen);
    lid.position.set(0, 0.13, 0);
    const latch = new THREE.Mesh(geo.ammoLatch, brassMat);
    latch.position.set(0, 0.08, 0.145);
    const handle = new THREE.Mesh(geo.ammoHandle, darkSteel);
    handle.position.set(0, 0.18, 0);
    group.add(body, lid, latch, handle);
    for (let b = -1.5; b <= 1.5; b += 1) {
      const bullet = new THREE.Mesh(geo.ammoBullet, brassMat);
      bullet.position.set(b * 0.075, 0.18, -0.05);
      group.add(bullet);
    }
  } else if (type === 'food') {
    const can1 = new THREE.Mesh(geo.foodCan1, LOOT_SHARED.canMat);
    can1.position.set(-0.11, 0, 0.04);
    const rim1 = new THREE.Mesh(geo.foodRim1, brightSteel);
    rim1.position.set(-0.11, 0.12, 0.04);
    const can2 = new THREE.Mesh(geo.foodCan2, LOOT_SHARED.canMat);
    can2.position.set(0.12, -0.03, 0.06);
    const rim2 = new THREE.Mesh(geo.foodRim2, brightSteel);
    rim2.position.set(0.12, 0.06, 0.06);
    const pouch = new THREE.Mesh(geo.foodPouch, LOOT_SHARED.rationMat);
    pouch.position.set(0, 0.02, -0.10);
    group.add(can1, rim1, can2, rim2, pouch);
  } else if (type === 'water') {
    const body = new THREE.Mesh(geo.waterBody, LOOT_SHARED.bottleMat);
    const label = new THREE.Mesh(geo.waterLabel, LOOT_SHARED.labelMat);
    const neck = new THREE.Mesh(geo.waterNeck, LOOT_SHARED.bottleMat);
    neck.position.set(0, 0.19, 0);
    const cap = new THREE.Mesh(geo.waterCap, LOOT_SHARED.capMat);
    cap.position.set(0, 0.25, 0);
    group.add(body, label, neck, cap);
  } else if (type === 'scrap') {
    const plate = new THREE.Mesh(geo.scrapPlate, darkSteel);
    plate.position.set(0, -0.06, 0);
    const cogA = new THREE.Mesh(geo.scrapCogA, brightSteel);
    cogA.position.set(-0.04, 0.03, 0.02);
    cogA.rotation.y = 0.4;
    const cogB = new THREE.Mesh(geo.scrapCogB, brightSteel);
    cogB.position.set(-0.04, 0.03, 0.02);
    cogB.rotation.y = 0.4;
    const coil = new THREE.Mesh(geo.scrapCoil, LOOT_SHARED.copperMat);
    coil.position.set(0.11, 0.04, -0.04);
    coil.rotation.z = Math.PI / 2;
    const bar = new THREE.Mesh(geo.scrapBar, LOOT_SHARED.rustMat);
    bar.position.set(0, 0.10, 0.05);
    bar.rotation.z = 0.25;
    group.add(plate, cogA, cogB, coil, bar);
  } else {
    // 'grenade'
    const hull = new THREE.Mesh(geo.grenHull, LOOT_SHARED.oliveBody);
    const beltH = new THREE.Mesh(geo.grenBelt, darkSteel);
    const neck = new THREE.Mesh(geo.grenNeck, brightSteel);
    neck.position.set(0, 0.17, 0);
    const spoon = new THREE.Mesh(geo.grenSpoon, darkSteel);
    spoon.position.set(0.12, 0.08, 0);
    spoon.rotation.z = -0.18;
    const ring = new THREE.Mesh(geo.grenRing, brassMat);
    ring.position.set(-0.08, 0.19, 0);
    group.add(hull, beltH, neck, spoon, ring);
  }

  return group;
}

const PICKUP_MATS = {
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.72, roughness: 0.38 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.78 }),
  crowbarRed: new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.45, roughness: 0.48 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 }),
  goldKey: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.35, metalness: 0.78, roughness: 0.28 }),
  blueKey: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.38, metalness: 0.65, roughness: 0.3 }),
  greenKey: new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x166534, emissiveIntensity: 0.38, metalness: 0.45, roughness: 0.35 }),
  stoneRing: new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.94 }),
  charredLog: new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.92 }),
};

export function createWorldWeaponMesh(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  if (id === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.72), PICKUP_MATS.darkSteel);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.24), PICKUP_MATS.wood);
    pump.position.set(0, -0.02, 0.12);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.82), PICKUP_MATS.chrome);
    barrel.position.set(0, 0.06, 0.10);
    g.add(body, pump, barrel);
  } else if (id === 'rifle') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.95), PICKUP_MATS.wood);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.85), PICKUP_MATS.darkSteel);
    barrel.position.set(0, 0.08, 0.18);
    const scope = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.34), PICKUP_MATS.chrome);
    scope.position.set(0, 0.16, -0.05);
    g.add(stock, barrel, scope);
  } else {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.85), PICKUP_MATS.crowbarRed);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.14), PICKUP_MATS.chrome);
    hook.position.set(0, 0.08, 0.38);
    hook.rotation.x = 0.55;
    g.add(shaft, hook);
  }
  return g;
}

export function createKeyMesh(keyId: KeyId): THREE.Group {
  const g = new THREE.Group();
  const mat = keyId === 'police' ? PICKUP_MATS.blueKey : keyId === 'hospital' ? PICKUP_MATS.goldKey : PICKUP_MATS.greenKey;
  if (keyId === 'quarantine') {
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.04), mat);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.046), PICKUP_MATS.darkSteel);
    stripe.position.y = 0.04;
    g.add(card, stripe);
  } else {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.05), mat);
    ring.position.x = -0.14;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.05), mat);
    shaft.position.x = 0.08;
    const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.05), mat);
    tooth1.position.set(0.14, -0.06, 0);
    const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.05), mat);
    tooth2.position.set(0.21, -0.06, 0);
    g.add(ring, shaft, tooth1, tooth2);
  }
  return g;
}

export function createExplosiveBarrelMesh(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.18, 12), mat);
  drum.position.y = 0.59;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 12), PICKUP_MATS.darkSteel);
  lid.position.y = 1.19;
  g.add(drum, lid);
  return g;
}

export function createCampfireMesh(Materials: MaterialBank): { group: THREE.Group; flameMesh: THREE.Mesh } {
  const group = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.26), PICKUP_MATS.stoneRing);
    stone.position.set(Math.cos(a) * 0.56, 0.11, Math.sin(a) * 0.56);
    stone.rotation.y = a;
    group.add(stone);
  }
  const log1 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.16), PICKUP_MATS.charredLog);
  log1.position.set(0, 0.14, 0);
  log1.rotation.y = 0.6;
  const log2 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.16), PICKUP_MATS.charredLog);
  log2.position.set(0, 0.20, 0);
  log2.rotation.y = -0.8;
  const flameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.32), Materials.emberGlow);
  flameMesh.position.set(0, 0.42, 0);
  group.add(log1, log2, flameMesh);
  return { group, flameMesh };
}

export interface AnimalRigResult {
  root: THREE.Group;
  headPivot?: THREE.Group;
  tailPivot?: THREE.Group;
  leftWingPivot?: THREE.Group;
  rightWingPivot?: THREE.Group;
  legPivots: THREE.Group[];
}

const ANIMAL_MATS = {
  deerFur: new THREE.MeshStandardMaterial({ color: 0x9c6638, roughness: 0.90 }),
  deerBelly: new THREE.MeshStandardMaterial({ color: 0xd8c3a2, roughness: 0.92 }),
  deerAntler: new THREE.MeshStandardMaterial({ color: 0x4f3d2c, roughness: 0.85 }),
  foxFur: new THREE.MeshStandardMaterial({ color: 0xd96b27, roughness: 0.88 }),
  foxBelly: new THREE.MeshStandardMaterial({ color: 0xf3e8d8, roughness: 0.90 }),
  darkFur: new THREE.MeshStandardMaterial({ color: 0x1e1917, roughness: 0.85 }),
  rabbitFur: new THREE.MeshStandardMaterial({ color: 0xa89b8c, roughness: 0.92 }),
  birdFeather: new THREE.MeshStandardMaterial({ color: 0x5d4430, roughness: 0.84 }),
  birdWing: new THREE.MeshStandardMaterial({ color: 0x3f2d20, roughness: 0.86 }),
  birdBeak: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 }),
};

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

function makeScaledBox(sx: number, sy: number, sz: number, mat: THREE.Material, castShadow: boolean): THREE.Mesh {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.scale.set(sx, sy, sz);
  m.castShadow = castShadow;
  return m;
}

export function createAnimalRig(species: AnimalSpecies, isSoftwareGl: boolean): AnimalRigResult {
  const cast = !isSoftwareGl;
  const root = new THREE.Group();
  const legPivots: THREE.Group[] = [];

  if (species === 'deer') {
    const torso = makeScaledBox(0.56, 0.50, 1.12, ANIMAL_MATS.deerFur, cast);
    torso.position.set(0, 0.84, 0);
    const belly = makeScaledBox(0.46, 0.14, 0.96, ANIMAL_MATS.deerBelly, false);
    belly.position.set(0, 0.60, 0);
    root.add(torso, belly);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.98, 0.46);
    const neck = makeScaledBox(0.24, 0.46, 0.24, ANIMAL_MATS.deerFur, cast);
    neck.position.set(0, 0.20, 0.08);
    neck.rotation.x = 0.26;
    const head = makeScaledBox(0.26, 0.24, 0.34, ANIMAL_MATS.deerFur, cast);
    head.position.set(0, 0.45, 0.18);
    const snout = makeScaledBox(0.16, 0.14, 0.18, ANIMAL_MATS.deerBelly, false);
    snout.position.set(0, 0.41, 0.36);
    const nose = makeScaledBox(0.08, 0.06, 0.05, ANIMAL_MATS.darkFur, false);
    nose.position.set(0, 0.43, 0.45);
    const eyeL = makeScaledBox(0.04, 0.05, 0.05, ANIMAL_MATS.darkFur, false);
    eyeL.position.set(-0.12, 0.49, 0.26);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    const earL = makeScaledBox(0.12, 0.08, 0.16, ANIMAL_MATS.deerFur, false);
    earL.position.set(-0.15, 0.56, 0.06);
    earL.rotation.z = 0.35;
    const earR = earL.clone();
    earR.position.x = 0.15;
    earR.rotation.z = -0.35;
    // Antlers
    const antL = makeScaledBox(0.045, 0.30, 0.045, ANIMAL_MATS.deerAntler, cast);
    antL.position.set(-0.08, 0.70, 0.14);
    antL.rotation.z = 0.24;
    const antLTip = makeScaledBox(0.04, 0.16, 0.04, ANIMAL_MATS.deerAntler, false);
    antLTip.position.set(-0.16, 0.80, 0.18);
    antLTip.rotation.set(0.4, 0, 0.5);
    const antR = antL.clone();
    antR.position.x = 0.08;
    antR.rotation.z = -0.24;
    const antRTip = antLTip.clone();
    antRTip.position.x = 0.16;
    antRTip.rotation.z = -0.5;
    headPivot.add(neck, head, snout, nose, eyeL, eyeR, earL, earR, antL, antLTip, antR, antRTip);
    root.add(headPivot);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.96, -0.56);
    const tail = makeScaledBox(0.12, 0.16, 0.14, ANIMAL_MATS.deerBelly, false);
    tail.position.set(0, 0.02, -0.06);
    tailPivot.add(tail);
    root.add(tailPivot);

    const legCoords: [number, number][] = [
      [-0.19, 0.40],
      [0.19, 0.40],
      [-0.19, -0.40],
      [0.19, -0.40],
    ];
    legCoords.forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.62, lz);
      const leg = makeScaledBox(0.12, 0.54, 0.12, ANIMAL_MATS.deerFur, cast);
      leg.position.y = -0.27;
      const hoof = makeScaledBox(0.13, 0.08, 0.13, ANIMAL_MATS.darkFur, false);
      hoof.position.y = -0.58;
      lp.add(leg, hoof);
      root.add(lp);
      legPivots.push(lp);
    });

    return { root, headPivot, tailPivot, legPivots };
  }

  if (species === 'fox') {
    const torso = makeScaledBox(0.32, 0.28, 0.64, ANIMAL_MATS.foxFur, cast);
    torso.position.set(0, 0.40, 0);
    const chest = makeScaledBox(0.28, 0.18, 0.22, ANIMAL_MATS.foxBelly, false);
    chest.position.set(0, 0.36, 0.22);
    root.add(torso, chest);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.48, 0.30);
    const head = makeScaledBox(0.26, 0.22, 0.26, ANIMAL_MATS.foxFur, cast);
    head.position.set(0, 0.05, 0.10);
    const snout = makeScaledBox(0.14, 0.11, 0.18, ANIMAL_MATS.foxFur, false);
    snout.position.set(0, 0.0, 0.26);
    const nose = makeScaledBox(0.06, 0.05, 0.04, ANIMAL_MATS.darkFur, false);
    nose.position.set(0, 0.02, 0.35);
    const earL = makeScaledBox(0.08, 0.12, 0.06, ANIMAL_MATS.foxFur, false);
    earL.position.set(-0.08, 0.20, 0.06);
    const earR = earL.clone();
    earR.position.x = 0.08;
    const eyeL = makeScaledBox(0.04, 0.04, 0.04, ANIMAL_MATS.darkFur, false);
    eyeL.position.set(-0.11, 0.08, 0.20);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.11;
    headPivot.add(head, snout, nose, earL, earR, eyeL, eyeR);
    root.add(headPivot);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.44, -0.32);
    const tailBase = makeScaledBox(0.16, 0.16, 0.38, ANIMAL_MATS.foxFur, cast);
    tailBase.position.set(0, 0.02, -0.18);
    const tailTip = makeScaledBox(0.15, 0.15, 0.16, ANIMAL_MATS.foxBelly, false);
    tailTip.position.set(0, 0.02, -0.44);
    tailPivot.add(tailBase, tailTip);
    root.add(tailPivot);

    const legCoords: [number, number][] = [
      [-0.11, 0.22],
      [0.11, 0.22],
      [-0.11, -0.22],
      [0.11, -0.22],
    ];
    legCoords.forEach(([lx, lz]) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.28, lz);
      const leg = makeScaledBox(0.08, 0.20, 0.08, ANIMAL_MATS.foxFur, cast);
      leg.position.y = -0.10;
      const paw = makeScaledBox(0.085, 0.08, 0.09, ANIMAL_MATS.darkFur, false);
      paw.position.y = -0.24;
      lp.add(leg, paw);
      root.add(lp);
      legPivots.push(lp);
    });

    return { root, headPivot, tailPivot, legPivots };
  }

  if (species === 'rabbit') {
    const body = makeScaledBox(0.24, 0.22, 0.34, ANIMAL_MATS.rabbitFur, cast);
    body.position.set(0, 0.17, 0);
    const tail = makeScaledBox(0.11, 0.11, 0.10, ANIMAL_MATS.foxBelly, false);
    tail.position.set(0, 0.18, -0.20);
    root.add(body, tail);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.24, 0.15);
    const head = makeScaledBox(0.18, 0.16, 0.18, ANIMAL_MATS.rabbitFur, cast);
    head.position.set(0, 0.04, 0.06);
    const earL = makeScaledBox(0.05, 0.18, 0.05, ANIMAL_MATS.rabbitFur, false);
    earL.position.set(-0.05, 0.20, 0.02);
    earL.rotation.x = -0.15;
    const earR = earL.clone();
    earR.position.x = 0.05;
    const nose = makeScaledBox(0.04, 0.04, 0.03, ANIMAL_MATS.darkFur, false);
    nose.position.set(0, 0.03, 0.16);
    headPivot.add(head, earL, earR, nose);
    root.add(headPivot);

    const legCoords: [number, number][] = [
      [-0.08, 0.10],
      [0.08, 0.10],
      [-0.09, -0.10],
      [0.09, -0.10],
    ];
    legCoords.forEach(([lx, lz], idx) => {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.10, lz);
      const leg = makeScaledBox(0.06, 0.10, idx >= 2 ? 0.12 : 0.07, ANIMAL_MATS.rabbitFur, false);
      leg.position.y = -0.05;
      lp.add(leg);
      root.add(lp);
      legPivots.push(lp);
    });

    return { root, headPivot, legPivots };
  }

  // Woodland hawk / bird
  const body = makeScaledBox(0.22, 0.16, 0.44, ANIMAL_MATS.birdFeather, cast);
  const head = makeScaledBox(0.15, 0.14, 0.16, ANIMAL_MATS.birdFeather, false);
  head.position.set(0, 0.04, 0.26);
  const beak = makeScaledBox(0.06, 0.05, 0.10, ANIMAL_MATS.birdBeak, false);
  beak.position.set(0, 0.02, 0.37);
  const tail = makeScaledBox(0.26, 0.04, 0.22, ANIMAL_MATS.birdWing, false);
  tail.position.set(0, 0.01, -0.30);

  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.11, 0.04, 0.02);
  const wingL = makeScaledBox(0.56, 0.04, 0.26, ANIMAL_MATS.birdWing, cast);
  wingL.position.set(-0.28, 0, -0.02);
  leftWingPivot.add(wingL);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.11, 0.04, 0.02);
  const wingR = makeScaledBox(0.56, 0.04, 0.26, ANIMAL_MATS.birdWing, cast);
  wingR.position.set(0.28, 0, -0.02);
  rightWingPivot.add(wingR);

  root.add(body, head, beak, tail, leftWingPivot, rightWingPivot);
  return { root, leftWingPivot, rightWingPivot, legPivots };
}


