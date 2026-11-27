import * as THREE from 'three';
import type { MaterialBank, ZombieAppearance } from './textures';
import { LOOT_DEFINITIONS, type LootType, type ZombieClass, type ZombieRig } from './types';

export interface WeaponRefs {
  weaponPivot: THREE.Group;
  weaponMeshGroup: THREE.Group;
  muzzleFlashMesh: THREE.Group;
  muzzlePointLight: THREE.PointLight;
  boltMesh: THREE.Mesh;
  tacticalFlashlight: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
}

export function buildFirstPersonWeapon(camera: THREE.PerspectiveCamera, Materials: MaterialBank): WeaponRefs {
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.24, -0.21, -0.42);
  weaponPivot.rotation.set(0.02, 0.07, 0);
  camera.add(weaponPivot);

  const weaponMeshGroup = new THREE.Group();
  weaponPivot.add(weaponMeshGroup);

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x14181f, metalness: 0.78, roughness: 0.36 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.82, roughness: 0.30 });
  const tanPolymer = new THREE.MeshStandardMaterial({ color: 0x735638, metalness: 0.1, roughness: 0.68 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: 0.9, roughness: 0.22 });
  const redDotGlass = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32 });
  const redDotReticle = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const laserGlow = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1e1a19, roughness: 0.84 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x8a5d3b, roughness: 0.88 });

  const upperReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.38), gunMetal);
  upperReceiver.position.set(0, 0.025, 0.02);
  const lowerReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.28), darkMetal);
  lowerReceiver.position.set(0, -0.035, 0.05);
  weaponMeshGroup.add(upperReceiver, lowerReceiver);

  const boltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.11), chromeMat);
  boltMesh.position.set(0.045, 0.025, -0.01);
  weaponMeshGroup.add(boltMesh);

  for (let z = -0.32; z <= 0.18; z += 0.035) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.018, 0.02), darkMetal);
    rib.position.set(0, 0.07, z);
    weaponMeshGroup.add(rib);
  }

  // Holographic sight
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
  weaponMeshGroup.add(sightBase, sightHoodLeft, sightHoodRight, sightHoodTop, lens, dot);

  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.085, 0.28), darkMetal);
  handguard.position.set(0, 0.015, -0.24);
  weaponMeshGroup.add(handguard);

  const flashlightBody = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.13), gunMetal);
  flashlightBody.position.set(-0.064, 0.02, -0.28);
  const flashlightLens = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.01), Materials.headlightGlow);
  flashlightLens.position.set(-0.064, 0.02, -0.346);
  weaponMeshGroup.add(flashlightBody, flashlightLens);

  const tacticalFlashlight = new THREE.SpotLight(0xfff4d4, 0, 52, Math.PI / 5.2, 0.42, 1.0);
  tacticalFlashlight.position.set(-0.064, 0.02, -0.36);
  const flashlightTarget = new THREE.Object3D();
  flashlightTarget.position.set(0, -0.02, -12);
  weaponMeshGroup.add(tacticalFlashlight, flashlightTarget);
  tacticalFlashlight.target = flashlightTarget;

  const laserBox = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.09), darkMetal);
  laserBox.position.set(0.062, 0.025, -0.28);
  const laserDot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.01), laserGlow);
  laserDot.position.set(0.062, 0.025, -0.326);
  weaponMeshGroup.add(laserBox, laserDot);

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

  weaponMeshGroup.add(
    foregrip,
    barrel,
    muzzleBrake,
    frontSight,
    magUpper,
    magLower,
    pistolGrip,
    stockTube,
    stockBody,
    rightHand,
    rightArm,
    leftHand,
    leftArm
  );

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

  return {
    weaponPivot,
    weaponMeshGroup,
    muzzleFlashMesh,
    muzzlePointLight,
    boltMesh,
    tacticalFlashlight,
    flashlightTarget,
  };
}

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

  if (appearance.hatType === 'riot_helmet') {
    const helmet = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.28, 0.64),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.42 })
    );
    helmet.position.set(0, 1.98, 0);
    const shoulderPadL = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.24, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.48 })
    );
    shoulderPadL.position.set(-0.44, 1.35, 0);
    const shoulderPadR = shoulderPadL.clone();
    shoulderPadR.position.set(0.44, 1.35, 0);
    root.add(helmet, shoulderPadL, shoulderPadR);
  } else if (appearance.hatType === 'toxic_cysts') {
    const cystMat = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x65a30d,
      emissiveIntensity: 1.4,
      roughness: 0.35,
    });
    const cyst1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), cystMat);
    cyst1.position.set(0.26, 1.42, 0.08);
    const cyst2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), cystMat);
    cyst2.position.set(-0.22, 1.88, -0.1);
    root.add(cyst1, cyst2);
  }

  if (zClass === 'runner') {
    torso.rotation.x = 0.22;
    head.position.z = 0.11;
  }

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
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
  };
}

export function createLootMesh(type: LootType): THREE.Group {
  const def = LOOT_DEFINITIONS[type];
  const group = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.40, 0.36, 0.40),
    new THREE.MeshStandardMaterial({
      color: def.color,
      emissive: def.color,
      emissiveIntensity: 0.14,
      roughness: 0.68,
      metalness: 0.25,
    })
  );
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.43, 0.08, 0.43),
    new THREE.MeshStandardMaterial({ color: 0x161b22, metalness: 0.55, roughness: 0.48 })
  );
  group.add(box, band);
  return group;
}
