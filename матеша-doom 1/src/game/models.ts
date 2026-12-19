import * as THREE from 'three';
import {
  ARENA_GROUND_SIZE,
  DIRE_ANCIENT_POS,
  DIRE_FOUNTAIN,
  HIGH_GROUND_PLATEAUS,
  MAP_HALF,
  NEUTRAL_CAMPS,
  NeutralCampTier,
  RADIANT_ANCIENT_POS,
  RADIANT_FOUNTAIN,
  RUNE_META,
  RUNE_SPOTS,
  TOWER_BLUEPRINTS,
  groundHeightAt,
} from './constants';
import { CreepRole, CreepTier, HeroClassId, RuneType, Team } from './types';
import { ProceduralTextureSet } from './textures';

export interface AnimatedModelParts {
  root: THREE.Group;
  body?: THREE.Object3D;
  weaponPivot?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  floatingCrystal?: THREE.Object3D;
  ring?: THREE.Mesh;
  shieldDome?: THREE.Mesh;
  cape?: THREE.Object3D;
}

export interface InteractiveTree {
  id: number;
  x: number;
  z: number;
  y: number;
  radius: number;
  isRad: boolean;
  species: 'pine' | 'oak' | 'dead' | 'ember';
  meshes: THREE.InstancedMesh[];
  instanceIdx: number;
  stumpIdx: number;
  baseMatrix: THREE.Matrix4;
  stumpMatrix: THREE.Matrix4;
  alive: boolean;
  regrowTimer: number;
}

function makeContactShadow(tex: THREE.CanvasTexture, radius: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.4, radius * 2.4), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.04;
  return mesh;
}

// Composite Hero 3D Models (8–12 distinct PBR parts each, grounded bottom-center pivot)
export function buildHeroModel(
  classId: HeroClassId,
  team: Team,
  shadowTex: THREE.CanvasTexture,
  isPlayer: boolean,
): AnimatedModelParts {
  const root = new THREE.Group();
  const isRad = team === 'radiant';

  const teamColor = isRad ? 0x22c55e : 0xef4444;
  const trimColor = isRad ? 0xf5c542 : 0xfb923c;
  const primaryArmorColor =
    classId === 'paladin'
      ? isRad
        ? 0xe2e8f0
        : 0x3b3538
      : classId === 'mage'
        ? isRad
          ? 0x1d4ed8
          : 0x6b21a8
        : classId === 'ranger'
          ? isRad
            ? 0x15803d
            : 0x7f1d1d
          : classId === 'berserker'
            ? isRad
              ? 0x9a3412
              : 0x5f1818
            : classId === 'assassin'
              ? isRad
                ? 0x312e81
                : 0x2e1065
              : isRad
                ? 0x0f766e
                : 0x3b0764;

  const isHeavyMetal = classId === 'paladin' || classId === 'berserker';
  const armorMat = new THREE.MeshStandardMaterial({
    color: primaryArmorColor,
    metalness: isHeavyMetal ? 0.86 : 0.34,
    roughness: isHeavyMetal ? 0.2 : 0.48,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: classId === 'assassin' ? 0xc084fc : classId === 'warlock' ? 0x5eead4 : trimColor,
    metalness: 0.92,
    roughness: 0.16,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color:
      classId === 'berserker'
        ? 0xb91c1c
        : classId === 'assassin'
          ? 0x581c87
          : classId === 'warlock'
            ? 0x115e59
            : teamColor,
    metalness: 0.08,
    roughness: 0.78,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: classId === 'warlock' ? 0xcbd5e1 : isRad ? 0xe8c3a5 : 0x9ca3af,
    metalness: 0.0,
    roughness: 0.75,
  });
  const glowColor =
    classId === 'paladin'
      ? isRad
        ? 0xffe484
        : 0xff6b3d
      : classId === 'mage'
        ? isRad
          ? 0x38bdf8
          : 0xf43f5e
        : classId === 'ranger'
          ? isRad
            ? 0x4ade80
            : 0xf97316
          : classId === 'berserker'
            ? 0xf87171
            : classId === 'assassin'
              ? 0xe879f9
              : 0x2dd4bf;
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.72,
    roughness: 0.28,
    metalness: 0.22,
  });

  // Contact shadow
  root.add(makeContactShadow(shadowTex, 1.05));

  // Selection ring under feet (bright gold for player, subtle team ring for others)
  const ringMat = new THREE.MeshBasicMaterial({
    color: isPlayer ? 0xfacc15 : teamColor,
    transparent: true,
    opacity: isPlayer ? 0.62 : 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.02, isPlayer ? 1.28 : 1.18, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  root.add(ring);

  // Body pivot for walk bob
  const body = new THREE.Group();
  root.add(body);

  // Legs (grounded at y = 0)
  const legGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.9, 8);
  const leftLeg = new THREE.Mesh(legGeo, armorMat);
  leftLeg.position.set(-0.28, 0.45, 0);
  leftLeg.castShadow = true;
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, armorMat);
  rightLeg.position.set(0.28, 0.45, 0);
  rightLeg.castShadow = true;
  body.add(rightLeg);

  // Boots
  const bootGeo = new THREE.BoxGeometry(0.32, 0.22, 0.46);
  const lBoot = new THREE.Mesh(bootGeo, trimMat);
  lBoot.position.set(0, -0.35, 0.08);
  leftLeg.add(lBoot);
  const rBoot = new THREE.Mesh(bootGeo, trimMat);
  rBoot.position.set(0, -0.35, 0.08);
  rightLeg.add(rBoot);

  // Weapon pivot
  const weaponPivot = new THREE.Group();
  body.add(weaponPivot);

  // Cape
  const cape = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.45, 0.12), clothMat);
  cape.position.set(0, 1.32, -0.45);
  cape.rotation.x = 0.18;
  cape.castShadow = true;
  body.add(cape);

  if (classId === 'paladin') {
    // Broad armored torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.44, 1.15, 8), armorMat);
    torso.position.set(0, 1.45, 0);
    torso.castShadow = true;
    body.add(torso);

    // Belt + buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.18, 8), trimMat);
    belt.position.set(0, 0.96, 0);
    body.add(belt);

    // Large pauldrons
    const pauldronGeo = new THREE.SphereGeometry(0.34, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
    const lp = new THREE.Mesh(pauldronGeo, trimMat);
    lp.position.set(-0.68, 1.85, 0);
    lp.castShadow = true;
    body.add(lp);
    const rp = new THREE.Mesh(pauldronGeo, trimMat);
    rp.position.set(0.68, 1.85, 0);
    rp.castShadow = true;
    body.add(rp);

    // Helmet + visor + plume
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.56, 8), armorMat);
    head.position.set(0, 2.34, 0);
    head.castShadow = true;
    body.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.25), glowMat);
    visor.position.set(0, 2.32, 0.28);
    body.add(visor);

    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 6), clothMat);
    plume.position.set(0, 2.75, -0.1);
    plume.rotation.x = -0.35;
    body.add(plume);

    // Shield (left hand)
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 0.85), armorMat);
    shield.position.set(-0.82, 1.38, 0.35);
    shield.rotation.y = 0.35;
    shield.castShadow = true;
    body.add(shield);
    const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.32), trimMat);
    shieldTrim.position.set(-0.82, 1.42, 0.35);
    shieldTrim.rotation.y = 0.35;
    body.add(shieldTrim);

    // Radiant Greatsword (right weapon pivot)
    weaponPivot.position.set(0.75, 1.5, 0.15);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 6), trimMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.z = 0.1;
    weaponPivot.add(hilt);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.14), trimMat);
    guard.position.set(0, 0, 0.35);
    weaponPivot.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.9), glowMat);
    blade.position.set(0, 0, 1.32);
    blade.castShadow = true;
    weaponPivot.add(blade);
  } else if (classId === 'mage') {
    // Robe skirt
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.35, 10), armorMat);
    robe.position.set(0, 0.72, 0);
    robe.castShadow = true;
    body.add(robe);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.36, 0.92, 8), armorMat);
    torso.position.set(0, 1.55, 0);
    torso.castShadow = true;
    body.add(torso);

    // Arcane collar mantle
    const mantle = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.12, 6, 12), trimMat);
    mantle.rotation.x = Math.PI / 2;
    mantle.position.set(0, 1.98, -0.04);
    body.add(mantle);

    // Head + pointed hood/crown
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), skinMat);
    head.position.set(0, 2.32, 0);
    body.add(head);

    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.92, 8), clothMat);
    hat.position.set(0, 2.75, -0.05);
    hat.rotation.x = -0.15;
    hat.castShadow = true;
    body.add(hat);

    // Staff with levitating orb
    weaponPivot.position.set(0.68, 1.35, 0.2);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.7, 6), trimMat);
    shaft.position.set(0, 0.25, 0.12);
    shaft.castShadow = true;
    weaponPivot.add(shaft);

    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
    orb.position.set(0, 1.72, 0.12);
    weaponPivot.add(orb);
  } else {
    // Ranger: agile hooded archer
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.35, 1.0, 8), armorMat);
    torso.position.set(0, 1.4, 0);
    torso.castShadow = true;
    body.add(torso);

    // Leather harness
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.08, 0.78), trimMat);
    sash.rotation.z = 0.55;
    sash.position.set(0, 1.4, 0);
    body.add(sash);

    // Quiver on back
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.88, 6), trimMat);
    quiver.position.set(0.25, 1.65, -0.42);
    quiver.rotation.z = -0.35;
    body.add(quiver);

    // Head + Hood
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), skinMat);
    head.position.set(0, 2.2, 0);
    body.add(head);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.37, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), clothMat);
    hood.position.set(0, 2.26, -0.04);
    hood.rotation.x = -0.2;
    hood.castShadow = true;
    body.add(hood);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.14), glowMat);
    eyes.position.set(0, 2.2, 0.24);
    body.add(eyes);

    // Composite Recurve Bow
    weaponPivot.position.set(0.55, 1.45, 0.35);
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.065, 6, 14, Math.PI * 1.05), trimMat);
    bowArc.rotation.y = Math.PI / 2;
    bowArc.rotation.z = -Math.PI * 0.52;
    bowArc.castShadow = true;
    weaponPivot.add(bowArc);

    const bowGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.45, 4), glowMat);
    bowGlow.position.set(0, 0, -0.04);
    weaponPivot.add(bowGlow);
  }

  // Hero 4: Berserker (broad horned juggernaut with massive double-headed battleaxe)
  if (classId === 'berserker') {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.48, 1.24, 8), armorMat);
    torso.position.set(0, 1.48, 0);
    torso.castShadow = true;
    body.add(torso);

    const chestX = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.9), trimMat);
    chestX.position.set(0, 1.62, 0.08);
    chestX.rotation.z = 0.45;
    body.add(chestX);

    // Huge spiked pauldrons
    [-0.78, 0.78].forEach((sx, idx) => {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), trimMat);
      p.position.set(sx, 1.92, 0);
      p.castShadow = true;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 5), glowMat);
      spike.position.set(sx + (idx === 0 ? -0.22 : 0.22), 2.28, 0);
      spike.rotation.z = idx === 0 ? 0.5 : -0.5;
      body.add(p, spike);
    });

    // Horned iron helm
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.52), armorMat);
    head.position.set(0, 2.38, 0);
    head.castShadow = true;
    body.add(head);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.16), glowMat);
    eyes.position.set(0, 2.38, 0.24);
    body.add(eyes);

    [-0.36, 0.36].forEach((hx, idx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.62, 5), trimMat);
      horn.position.set(hx, 2.72, 0.04);
      horn.rotation.z = idx === 0 ? 0.68 : -0.68;
      body.add(horn);
    });

    // Giant double-headed crimson battleaxe
    weaponPivot.position.set(0.84, 1.56, 0.16);
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 2.55, 6), trimMat);
    haft.rotation.x = Math.PI / 2.2;
    haft.position.set(0, 0.1, 0.9);
    haft.castShadow = true;
    const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.68), glowMat);
    bladeL.position.set(-0.32, 0.26, 1.88);
    const bladeR = bladeL.clone();
    bladeR.position.x = 0.32;
    weaponPivot.add(haft, bladeL, bladeR);
  }

  // Hero 5: Assassin (sleek shadow blade dancer with dual glowing daggers & horned mask)
  if (classId === 'assassin') {
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 1.05, 8), armorMat);
    torso.position.set(0, 1.42, 0);
    torso.castShadow = true;
    body.add(torso);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 6, 12), clothMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 1.94, 0);
    body.add(scarf);

    [-0.5, 0.5].forEach((sx) => {
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 5), armorMat);
      p.position.set(sx, 1.96, 0);
      p.rotation.z = sx < 0 ? 0.55 : -0.55;
      body.add(p);
    });

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), armorMat);
    head.position.set(0, 2.26, 0);
    head.castShadow = true;
    body.add(head);

    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.16), glowMat);
    mask.position.set(0, 2.26, 0.26);
    body.add(mask);

    [-0.22, 0.22].forEach((hx, idx) => {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 4), trimMat);
      fin.position.set(hx, 2.58, -0.06);
      fin.rotation.x = -0.5;
      fin.rotation.z = idx === 0 ? 0.35 : -0.35;
      body.add(fin);
    });

    // Left off-hand glowing shadow blade
    const offBlade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 1.38), glowMat);
    offBlade.position.set(-0.66, 1.38, 0.56);
    offBlade.rotation.y = 0.2;
    body.add(offBlade);

    // Right primary shadow dagger
    weaponPivot.position.set(0.66, 1.4, 0.16);
    const mainBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 1.56), glowMat);
    mainBlade.position.set(0, 0, 0.72);
    mainBlade.castShadow = true;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.12), trimMat);
    guard.position.set(0, 0, 0.12);
    weaponPivot.add(guard, mainBlade);
  }

  // Hero 6: Warlock / Necromancer (spectral robes, floating bone crown, twisted scythe-staff)
  if (classId === 'warlock') {
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.74, 1.45, 10), armorMat);
    robe.position.set(0, 0.72, 0);
    robe.castShadow = true;
    body.add(robe);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.96, 8), armorMat);
    torso.position.set(0, 1.56, 0);
    torso.castShadow = true;
    body.add(torso);

    [-0.56, 0.56].forEach((sx, idx) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 6, 10, Math.PI), trimMat);
      rib.position.set(sx, 1.88, 0);
      rib.rotation.z = idx === 0 ? 0.8 : -0.8;
      body.add(rib);
    });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8), skinMat);
    head.position.set(0, 2.34, 0);
    body.add(head);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.15), glowMat);
    eyes.position.set(0, 2.34, 0.25);
    body.add(eyes);

    // Floating spectral crown ring
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 5, 12), glowMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.set(0, 2.74, 0);
    body.add(crown);

    // Twisted scythe-staff with soul crystal
    weaponPivot.position.set(0.72, 1.38, 0.2);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 2.95, 6), armorMat);
    pole.position.set(0, 0.35, 0.12);
    pole.castShadow = true;
    const scythe = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 5, 12, Math.PI * 0.9), glowMat);
    scythe.position.set(-0.28, 1.68, 0.2);
    scythe.rotation.z = Math.PI * 0.25;
    const soulOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
    soulOrb.position.set(-0.1, 1.32, 0.22);
    weaponPivot.add(pole, scythe, soulOrb);
  }

  // Optional shield dome (for Paladin W, Berserker W, Assassin E, Warlock E)
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.65, 14, 12),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldDome.position.y = 1.35;
  shieldDome.visible = false;
  root.add(shieldDome);

  return { root, body, weaponPivot, leftLeg, rightLeg, ring, shieldDome, cape };
}

// Articulated Dota 2–style Creep Models: Melee Knights/Fiends, Ranged Acolytes/Cultists, Siege Catapults & Super/Mega visuals
export function buildCreepModel(
  team: Team,
  isRanged: boolean,
  shadowTex: THREE.CanvasTexture,
  tier: CreepTier = 'normal',
  role?: CreepRole,
): AnimatedModelParts {
  const effectiveRole: CreepRole = role ?? (isRanged ? 'ranged' : 'melee');
  const root = new THREE.Group();
  const isRad = team === 'radiant';
  const isSuper = tier === 'super';
  const isMega = tier === 'mega';

  const clothMat = new THREE.MeshStandardMaterial({
    color: isRad ? (isMega ? 0x0f766e : 0x166534) : isMega ? 0x581c1c : 0x7f1d1d,
    roughness: 0.72,
    metalness: 0.14,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: isRad ? (isSuper || isMega ? 0xf5d061 : 0x6b7c59) : isSuper || isMega ? 0x991b1b : 0x2f2829,
    roughness: isSuper || isMega ? 0.28 : 0.44,
    metalness: isSuper || isMega ? 0.85 : 0.58,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isRad ? 0xfacc15 : isSuper || isMega ? 0xf97316 : 0xb45309,
    roughness: 0.26,
    metalness: 0.86,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: isRad ? 0x5c4028 : 0x261d1c,
    roughness: 0.86,
    metalness: 0.08,
  });
  const glowColor = isRad
    ? isMega
      ? 0x2dd4bf
      : isSuper
        ? 0xfef08a
        : 0x4ade80
    : isMega
      ? 0xfacc15
      : isSuper
        ? 0xfb923c
        : 0xef4444;
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: isMega ? 0.92 : isSuper ? 0.68 : 0.48,
    roughness: 0.3,
  });

  // Subtle aura ring on Mega/Super creeps so players immediately spot pushed waves
  let ring: THREE.Mesh | undefined;
  if (isMega || isSuper) {
    ring = new THREE.Mesh(
      new THREE.RingGeometry(isMega ? 0.58 : 0.46, isMega ? 0.76 : 0.58, 18),
      new THREE.MeshBasicMaterial({
        color: glowColor,
        transparent: true,
        opacity: isMega ? 0.42 : 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    root.add(ring);
  }

  // === DOTA 2 SIEGE WAGON / CATAPULT ===
  if (effectiveRole === 'siege') {
    root.add(makeContactShadow(shadowTex, 1.05));
    const body = new THREE.Group();
    root.add(body);

    // Reinforced wooden/iron wagon deck
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 1.56), woodMat);
    chassis.position.y = 0.58;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    body.add(chassis);

    // Armored front bumper & corner struts
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.28, 0.22), armorMat);
    bumper.position.set(0, 0.6, 0.8);
    bumper.castShadow = true;
    body.add(bumper);

    [-0.52, 0.52].forEach((sx) => {
      const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 1.1), armorMat);
      sideFrame.position.set(sx, 0.92, -0.05);
      sideFrame.castShadow = true;
      body.add(sideFrame);
    });

    // Four spoked wagon wheels
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.16, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    [
      [-0.68, 0.5],
      [0.68, 0.5],
      [-0.68, -0.52],
      [0.68, -0.52],
    ].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, woodMat);
      wheel.position.set(wx, 0.36, wz);
      wheel.castShadow = true;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 6), trimMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, 0.36, wz);
      body.add(wheel, hub);
    });

    // Side faction banner poles
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65, 0.42), clothMat);
    flag.position.set(0, 1.35, -0.74);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.25, 5), trimMat);
    pole.position.set(0, 1.15, -0.62);
    body.add(pole, flag);

    // Throwing catapult arm + glowing siege boulder
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0, 0.98, 0.05);
    const armBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.38), woodMat);
    armBeam.position.set(0, 0.22, -0.45);
    armBeam.rotation.x = 0.42;
    armBeam.castShadow = true;
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.44), armorMat);
    basket.position.set(0, 0.46, -0.95);
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), glowMat);
    boulder.position.set(0, 0.66, -0.95);
    weaponPivot.add(armBeam, basket, boulder);
    body.add(weaponPivot);

    return { root, body, weaponPivot, ring, floatingCrystal: boulder };
  }

  // === ARTICULATED MELEE & RANGED LANE CREEPS ===
  const isRangedRole = effectiveRole === 'ranged';
  root.add(makeContactShadow(shadowTex, isRangedRole ? 0.56 : 0.68));

  const body = new THREE.Group();
  root.add(body);

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.18), isRangedRole ? clothMat : armorMat);
  leftLeg.position.set(-0.15, 0.22, 0);
  leftLeg.castShadow = true;
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.15;
  body.add(leftLeg, rightLeg);

  if (isRangedRole) {
    // Flowing layered robe / acolyte skirt
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.72, 7), clothMat);
    skirt.position.y = 0.48;
    skirt.castShadow = true;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.52, 7), clothMat);
    torso.position.y = 0.88;
    torso.castShadow = true;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 10), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.1;
    body.add(skirt, torso, collar);

    // Shoulder pads
    const padGeo = new THREE.BoxGeometry(0.2, 0.14, 0.24);
    const padL = new THREE.Mesh(padGeo, armorMat);
    padL.position.set(-0.3, 1.05, 0);
    const padR = padL.clone();
    padR.position.x = 0.3;
    body.add(padL, padR);

    // Hooded head & glowing eyes
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 7, 6), isRad ? armorMat : woodMat);
    head.position.set(0, 1.28, 0.02);
    head.castShadow = true;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.48, 6), clothMat);
    hood.position.set(0, 1.46, -0.06);
    hood.rotation.x = -0.32;
    hood.castShadow = true;
    const eyeGeo = new THREE.SphereGeometry(0.036, 5, 5);
    const eyeL = new THREE.Mesh(eyeGeo, glowMat);
    eyeL.position.set(-0.07, 1.29, 0.18);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.07;
    body.add(head, hood, eyeL, eyeR);

    // Detailed mage staff with spinning floating crystal
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.38, 0.88, 0.08);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.048, 1.55, 6), isRad ? woodMat : armorMat);
    staff.position.y = 0.18;
    staff.castShadow = true;
    const finial = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 5, 10), trimMat);
    finial.position.y = 1.02;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
    orb.position.y = 1.02;
    weaponPivot.add(staff, finial, orb);
    body.add(weaponPivot);

    // Short cape strip on back
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.06), clothMat);
    cape.position.set(0, 0.72, -0.26);
    cape.rotation.x = 0.14;
    body.add(cape);

    return { root, body, leftLeg, rightLeg, weaponPivot, floatingCrystal: orb, ring, cape };
  }

  // Melee Knight (Radiant) / Armored Fiend (Dire)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.68, 7), armorMat);
  torso.position.y = 0.74;
  torso.castShadow = true;
  const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.52, 0.08), clothMat);
  tabard.position.set(0, 0.62, 0.29);
  const coreVent = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.08), glowMat);
  coreVent.position.set(0, 0.82, 0.31);
  body.add(torso, tabard, coreVent);

  // Broad armored pauldrons (spiked on Dire / Super)
  const pauldronGeo = isRad ? new THREE.DodecahedronGeometry(0.24, 0) : new THREE.ConeGeometry(0.22, 0.42, 5);
  const padL = new THREE.Mesh(pauldronGeo, isSuper || isMega ? trimMat : armorMat);
  padL.position.set(-0.42, 1.02, 0);
  if (!isRad) padL.rotation.z = 0.65;
  padL.castShadow = true;
  const padR = padL.clone();
  padR.position.x = 0.42;
  if (!isRad) padR.rotation.z = -0.65;
  body.add(padL, padR);

  // Helmet with crest / demon horns
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), armorMat);
  head.position.set(0, 1.28, 0.02);
  head.castShadow = true;
  const eyeGeo = new THREE.BoxGeometry(0.08, 0.045, 0.05);
  const eyeL = new THREE.Mesh(eyeGeo, glowMat);
  eyeL.position.set(-0.08, 1.29, 0.19);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  body.add(head, eyeL, eyeR);

  if (isRad) {
    // Golden winged plume crest on Radiant knight helm
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.44), isSuper || isMega ? glowMat : trimMat);
    crest.position.set(0, 1.52, -0.02);
    body.add(crest);
  } else {
    // Curved obsidian demon horns on Dire melee creep
    const hornGeo = new THREE.ConeGeometry(0.06, 0.34, 4);
    const hornL = new THREE.Mesh(hornGeo, isSuper || isMega ? glowMat : trimMat);
    hornL.position.set(-0.18, 1.5, 0.02);
    hornL.rotation.z = 0.48;
    const hornR = hornL.clone();
    hornR.position.x = 0.18;
    hornR.rotation.z = -0.48;
    body.add(hornL, hornR);
  }

  // Kite / Tower Shield with glowing center emblem
  const shield = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, isRad ? 0.68 : 0.74, isRad ? 0.48 : 0.54),
    armorMat,
  );
  shield.position.set(-0.46, 0.74, 0.16);
  shield.castShadow = true;
  const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.28, 0.16), isSuper || isMega ? glowMat : trimMat);
  shieldTrim.position.set(-0.47, 0.76, 0.16);
  body.add(shield, shieldTrim);

  // Weapon pivot: Broadleaf Sword (Radiant) or Jagged War Cleaver (Dire)
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.46, 0.84, 0.12);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.36, 5), woodMat);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.z = 0.12;
  const blade = isRad
    ? new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.92), isSuper || isMega ? glowMat : trimMat)
    : new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.72), isSuper || isMega ? glowMat : armorMat);
  blade.position.set(0, 0.02, isRad ? 0.56 : 0.48);
  blade.castShadow = true;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, isRad ? 0.86 : 0.68), glowMat);
  edge.position.set(0, isRad ? 0.08 : 0.18, isRad ? 0.56 : 0.48);
  weaponPivot.add(hilt, blade, edge);
  body.add(weaponPivot);

  return { root, body, leftLeg, rightLeg, weaponPivot, ring };
}

// Composite Defense Tower Model (8 parts)
export function buildTowerModel(
  team: Team,
  tier: 1 | 2,
  textures: ProceduralTextureSet,
): AnimatedModelParts {
  const root = new THREE.Group();
  const isRad = team === 'radiant';
  const heightBoost = tier === 2 ? 1.2 : 0;

  const stoneMat = new THREE.MeshStandardMaterial({
    map: isRad ? textures.radiantStone : textures.direObsidian,
    roughness: 0.72,
    metalness: 0.1,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isRad ? 0xeab308 : 0x7c2d12,
    roughness: 0.26,
    metalness: 0.85,
  });
  const glowColor = isRad ? 0x34d399 : 0xff4526;
  const crystalMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.78,
    roughness: 0.28,
    metalness: 0.22,
  });

  root.add(makeContactShadow(textures.contactShadow, 2.35));

  // Stepped stone plinth
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.55, 0.9, 8), stoneMat);
  base1.position.y = 0.45;
  base1.castShadow = true;
  base1.receiveShadow = true;
  root.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2.0, 0.85, 8), trimMat);
  base2.position.y = 1.25;
  base2.castShadow = true;
  root.add(base2);

  // Fluted main shaft
  const shaftH = 3.8 + heightBoost;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.48, shaftH, 8), stoneMat);
  shaft.position.y = 1.65 + shaftH / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  root.add(shaft);

  // 4 Corner buttresses
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.48, shaftH * 0.65, 0.65), stoneMat);
    buttress.position.set(Math.cos(a) * 1.32, 1.6 + shaftH * 0.32, Math.sin(a) * 1.32);
    buttress.rotation.y = -a + Math.PI / 2;
    buttress.castShadow = true;
    root.add(buttress);
  }

  // Upper crown collar
  const crownY = 1.65 + shaftH;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.15, 0.85, 8), trimMat);
  crown.position.y = crownY + 0.35;
  crown.castShadow = true;
  root.add(crown);

  // Floating glowing energy core
  const floatingCrystal = new THREE.Group();
  floatingCrystal.position.y = crownY + 1.85;
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.88, 0), crystalMat);
  floatingCrystal.add(core);
  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.08, 6, 18), trimMat);
  orbitRing.rotation.x = Math.PI / 3;
  floatingCrystal.add(orbitRing);
  root.add(floatingCrystal);

  // Subtle range indicator ring on ground
  const ringMat = new THREE.MeshBasicMaterial({
    color: isRad ? 0x34d399 : 0xef4444,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(13.25, 13.55, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);

  return { root, floatingCrystal, ring };
}

// Composite Ancient (Throne) Monument
export function buildAncientModel(team: Team, textures: ProceduralTextureSet): AnimatedModelParts {
  const root = new THREE.Group();
  const isRad = team === 'radiant';

  const stoneMat = new THREE.MeshStandardMaterial({
    map: isRad ? textures.radiantStone : textures.direObsidian,
    roughness: 0.65,
    metalness: 0.18,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isRad ? 0xf5c542 : 0x9a3412,
    roughness: 0.2,
    metalness: 0.88,
  });
  const glowColor = isRad ? 0x5ef2be : 0xff3b2f;
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.82,
    roughness: 0.26,
    metalness: 0.2,
  });

  root.add(makeContactShadow(textures.contactShadow, 4.6));

  const podium1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.9, 1.1, 10), stoneMat);
  podium1.position.y = 0.55;
  podium1.castShadow = true;
  podium1.receiveShadow = true;
  root.add(podium1);

  const podium2 = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.8, 1.0, 10), trimMat);
  podium2.position.y = 1.5;
  podium2.castShadow = true;
  root.add(podium2);

  // 4 tall spires cradling the Ancient core
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.68, 6.2, 6), stoneMat);
    spire.position.set(Math.cos(a) * 2.55, 3.6, Math.sin(a) * 2.55);
    spire.rotation.z = Math.cos(a) * 0.22;
    spire.rotation.x = -Math.sin(a) * 0.22;
    spire.castShadow = true;
    root.add(spire);
  }

  const floatingCrystal = new THREE.Group();
  floatingCrystal.position.y = 4.6;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.95, 0), glowMat);
  crystal.scale.set(1, 1.4, 1);
  floatingCrystal.add(crystal);

  const halo1 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.14, 8, 28), trimMat);
  halo1.rotation.x = Math.PI / 2.6;
  floatingCrystal.add(halo1);

  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.1, 8, 24), glowMat);
  halo2.rotation.y = Math.PI / 3;
  floatingCrystal.add(halo2);

  root.add(floatingCrystal);

  return { root, floatingCrystal };
}

// Composite Destructible Dota 2 Barracks (Melee War Hall / Ranged Arcane Spire Hall)
export function buildBarracksModel(
  team: Team,
  kind: 'melee' | 'ranged',
  textures: ProceduralTextureSet,
): AnimatedModelParts {
  const root = new THREE.Group();
  const isRad = team === 'radiant';
  const isMelee = kind === 'melee';

  const stoneMat = new THREE.MeshStandardMaterial({
    map: isRad ? textures.radiantStone : textures.direObsidian,
    roughness: 0.68,
    metalness: isRad ? 0.14 : 0.28,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: isRad ? 0x5c6f63 : 0x221918,
    roughness: 0.88,
    metalness: 0.16,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isRad ? 0xe0bd57 : 0xb45309,
    metalness: 0.88,
    roughness: 0.22,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: isRad ? (isMelee ? 0x166534 : 0x0f766e) : (isMelee ? 0x450a0a : 0x581c1c),
    roughness: 0.54,
    metalness: isRad ? 0.26 : 0.5,
  });
  const glowColor = isRad ? (isMelee ? 0x5ef2be : 0x38bdf8) : (isMelee ? 0xff5a2f : 0xfb923c);
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.72,
    roughness: 0.28,
  });

  root.add(makeContactShadow(textures.contactShadow, 3.6));

  const pad = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.48, 5.2), darkStoneMat);
  pad.position.y = 0.22;
  pad.receiveShadow = true;
  pad.castShadow = true;
  root.add(pad);

  const bodyW = isMelee ? 4.8 : 4.2;
  const bodyH = isMelee ? 2.85 : 3.25;
  const bodyD = isMelee ? 4.0 : 3.8;
  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), stoneMat);
  body.position.y = 0.44 + bodyH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  [-bodyW * 0.5, bodyW * 0.5].forEach((cx) => {
    [-bodyD * 0.5, bodyD * 0.5].forEach((cz) => {
      const pil = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, bodyH + 0.55, 0.7),
        isRad ? trimMat : darkStoneMat,
      );
      pil.position.set(cx * 0.96, 0.44 + bodyH * 0.5, cz * 0.96);
      pil.castShadow = true;
      root.add(pil);
    });
  });

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.1, 0.36), trimMat);
  doorFrame.position.set(0, 1.45, -bodyD * 0.5 - 0.08);
  const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.72, 0.22), glowMat);
  doorGlow.position.set(0, 1.3, -bodyD * 0.5 - 0.14);
  root.add(doorFrame, doorGlow);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.6, 0.3, bodyD + 0.6), trimMat);
  cornice.position.y = 0.44 + bodyH;
  root.add(cornice);

  let floatingCrystal: THREE.Object3D | undefined;
  if (isRad) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(isMelee ? 3.95 : 3.4, isMelee ? 2.15 : 3.0, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = bodyH + (isMelee ? 1.5 : 1.88);
    roof.castShadow = true;
    root.add(roof);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(isMelee ? 0.55 : 0.7, 0), glowMat);
    orb.position.y = bodyH + (isMelee ? 2.85 : 3.65);
    root.add(orb);
    floatingCrystal = orb;
  } else {
    const roofBase = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.55, 0.68, bodyD + 0.55), roofMat);
    roofBase.position.y = bodyH + 0.68;
    roofBase.castShadow = true;
    root.add(roofBase);
    if (isMelee) {
      [-1.55, 1.55].forEach((sx) => {
        [-1.2, 1.2].forEach((sz) => {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.46, 2.15, 4), darkStoneMat);
          spike.position.set(sx, bodyH + 1.9, sz);
          spike.castShadow = true;
          root.add(spike);
        });
      });
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), glowMat);
      orb.position.y = bodyH + 2.55;
      root.add(orb);
      floatingCrystal = orb;
    } else {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.18, 3.65, 5), roofMat);
      spire.position.y = bodyH + 2.65;
      spire.castShadow = true;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), glowMat);
      orb.position.y = bodyH + 4.8;
      root.add(spire, orb);
      floatingCrystal = orb;
    }
  }

  return { root, floatingCrystal };
}

export function buildRuneModel(type: RuneType): THREE.Group {
  const g = new THREE.Group();
  const meta = RUNE_META[type];
  const mat = new THREE.MeshStandardMaterial({
    color: meta.hex,
    emissive: meta.hex,
    emissiveIntensity: 0.8,
    roughness: 0.28,
    metalness: 0.25,
  });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), mat);
  gem.scale.set(0.85, 1.25, 0.85);
  gem.position.y = 1.45;
  g.add(gem);

  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.05, 20),
    new THREE.MeshBasicMaterial({
      color: meta.hex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.08;
  g.add(baseRing);

  return g;
}

// Composite neutral jungle camp creep models (Cobalt/Kobold, Wolf, Centaur, Ancient Golem)
export function buildNeutralModel(
  tier: NeutralCampTier,
  isLeader: boolean,
  shadowTex: THREE.CanvasTexture,
): AnimatedModelParts {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const eyeMat = new THREE.MeshStandardMaterial({
    color: tier === 'ancient' ? 0xe6cf75 : 0xd69e36,
    emissive: tier === 'ancient' ? 0xb47b1e : 0x925410,
    emissiveIntensity: tier === 'ancient' ? 0.8 : 0.55,
    roughness: 0.3,
  });

  if (tier === 'small') {
    // Kobold miner/raider (nimble amber-brown imp with pickaxe & hood)
    const scale = isLeader ? 1.18 : 0.96;
    root.add(makeContactShadow(shadowTex, 0.72 * scale));

    const skinMat = new THREE.MeshStandardMaterial({ color: isLeader ? 0xb45309 : 0x92400e, roughness: 0.78 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.8, roughness: 0.32 });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.2), leatherMat);
    leftLeg.position.set(-0.15, 0.21, 0);
    leftLeg.castShadow = true;
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.15;
    body.add(leftLeg, rightLeg);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.62, 7), skinMat);
    torso.position.y = 0.68;
    torso.castShadow = true;
    body.add(torso);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), skinMat);
    head.position.set(0, 1.14, 0.04);
    head.castShadow = true;
    body.add(head);

    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.44, 6), leatherMat);
    hood.position.set(0, 1.36, -0.02);
    hood.rotation.x = -0.2;
    body.add(hood);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat);
    eyeL.position.set(-0.08, 1.16, 0.22);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08;
    body.add(eyeL, eyeR);

    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.32, 0.82, 0.08);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.92, 6), leatherMat);
    shaft.rotation.x = Math.PI / 3;
    shaft.position.set(0, 0.1, 0.26);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.08), ironMat);
    pick.position.set(0, 0.3, 0.56);
    weaponPivot.add(shaft, pick);
    body.add(weaponPivot);

    body.scale.setScalar(scale);
    return { root, body, leftLeg, rightLeg, weaponPivot };
  }

  if (tier === 'medium') {
    // Timber / Alpha Wolf (sleek quadruped with snout, pointed ears, bushy tail)
    const scale = isLeader ? 1.24 : 0.96;
    root.add(makeContactShadow(shadowTex, 0.95 * scale));

    const furMat = new THREE.MeshStandardMaterial({
      color: isLeader ? 0xd6d3d1 : 0x78716c,
      roughness: 0.88,
      metalness: 0.04,
    });
    const darkFurMat = new THREE.MeshStandardMaterial({
      color: isLeader ? 0x57534e : 0x44403c,
      roughness: 0.92,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 1.18), furMat);
    torso.position.set(0, 0.72, 0);
    torso.castShadow = true;
    body.add(torso);

    const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), darkFurMat);
    mane.position.set(0, 0.82, 0.42);
    mane.scale.set(1.05, 0.92, 0.9);
    body.add(mane);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.46), furMat);
    head.position.set(0, 0.92, 0.68);
    head.castShadow = true;
    body.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.28), darkFurMat);
    snout.position.set(0, 0.86, 0.96);
    body.add(snout);

    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), darkFurMat);
    earL.position.set(-0.13, 1.16, 0.6);
    const earR = earL.clone();
    earR.position.x = 0.13;
    body.add(earL, earR);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), eyeMat);
    eyeL.position.set(-0.1, 0.96, 0.9);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    body.add(eyeL, eyeR);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 5), darkFurMat);
    tail.position.set(0, 0.82, -0.78);
    tail.rotation.x = -Math.PI / 2.6;
    body.add(tail);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.16), darkFurMat);
    leftLeg.position.set(-0.2, 0.28, 0.36);
    leftLeg.castShadow = true;
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.2;
    const backL = leftLeg.clone();
    backL.position.z = -0.36;
    const backR = rightLeg.clone();
    backR.position.z = -0.36;
    body.add(leftLeg, rightLeg, backL, backR);

    body.scale.setScalar(scale);
    return { root, body, leftLeg, rightLeg };
  }

  if (tier === 'large') {
    // Centaur Conqueror / Courser (armored brute with horns & heavy war axe)
    const scale = isLeader ? 1.2 : 1.0;
    root.add(makeContactShadow(shadowTex, 1.18 * scale));

    const hideMat = new THREE.MeshStandardMaterial({ color: isLeader ? 0x7c2d12 : 0x78350f, roughness: 0.82 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: isLeader ? 0xd97706 : 0xa16207, metalness: 0.78, roughness: 0.3 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.24 });

    const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.64, 1.32), hideMat);
    horseBody.position.set(0, 0.92, -0.1);
    horseBody.castShadow = true;
    body.add(horseBody);

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.74, 0.2), hideMat);
    leftLeg.position.set(-0.26, 0.37, 0.42);
    leftLeg.castShadow = true;
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.26;
    const rearL = leftLeg.clone();
    rearL.position.z = -0.52;
    const rearR = rightLeg.clone();
    rearR.position.z = -0.52;
    body.add(leftLeg, rightLeg, rearL, rearR);

    const upperTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.88, 7), bronzeMat);
    upperTorso.position.set(0, 1.62, 0.3);
    upperTorso.castShadow = true;
    body.add(upperTorso);

    const pauldronL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), bronzeMat);
    pauldronL.position.set(-0.48, 1.88, 0.28);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.48;
    body.add(pauldronL, pauldronR);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), hideMat);
    head.position.set(0, 2.22, 0.32);
    head.castShadow = true;
    body.add(head);

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 5), steelMat);
    hornL.position.set(-0.26, 2.46, 0.34);
    hornL.rotation.z = 0.55;
    const hornR = hornL.clone();
    hornR.position.x = 0.26;
    hornR.rotation.z = -0.55;
    body.add(hornL, hornR);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), eyeMat);
    eyeL.position.set(-0.1, 2.24, 0.52);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    body.add(eyeL, eyeR);

    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.56, 1.72, 0.36);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.55, 6), hideMat);
    handle.rotation.x = Math.PI / 3.2;
    handle.position.set(0, 0.1, 0.42);
    const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.52), steelMat);
    axeBlade.position.set(0, 0.48, 0.96);
    axeBlade.castShadow = true;
    weaponPivot.add(handle, axeBlade);
    body.add(weaponPivot);

    body.scale.setScalar(scale);
    return { root, body, leftLeg, rightLeg, weaponPivot };
  }

  // Ancient Granite Golem (towering boss with glowing amber crystal core)
  const scale = isLeader ? 1.24 : 1.02;
  root.add(makeContactShadow(shadowTex, 1.65 * scale));

  const rockMat = new THREE.MeshStandardMaterial({
    color: isLeader ? 0x57534e : 0x44403c,
    roughness: 0.9,
    metalness: 0.12,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x3f6212,
    roughness: 0.92,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xd99b32,
    emissive: 0xb06c14,
    emissiveIntensity: 0.82,
    roughness: 0.3,
    metalness: 0.28,
  });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.0, 0.62), rockMat);
  leftLeg.position.set(-0.56, 0.5, 0);
  leftLeg.castShadow = true;
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.56;
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.08, 0), rockMat);
  torso.position.set(0, 1.85, 0);
  torso.scale.set(1.18, 1.08, 0.88);
  torso.castShadow = true;
  body.add(torso);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
  core.position.set(0, 1.92, 0.68);
  body.add(core);

  const shoulderL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), mossMat);
  shoulderL.position.set(-1.35, 2.35, 0);
  shoulderL.castShadow = true;
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 1.35;
  body.add(shoulderL, shoulderR);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.66, 0.72), rockMat);
  head.position.set(0, 3.02, 0.16);
  head.castShadow = true;
  body.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), eyeMat);
  eyeL.position.set(-0.18, 3.05, 0.52);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;
  body.add(eyeL, eyeR);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(1.38, 1.85, 0.12);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.48, 0.54), rockMat);
  arm.position.set(0.08, -0.35, 0.2);
  arm.rotation.x = -0.22;
  arm.castShadow = true;
  const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), rockMat);
  fist.position.set(0.08, -1.12, 0.36);
  weaponPivot.add(arm, fist);
  body.add(weaponPivot);

  body.scale.setScalar(scale);
  return { root, body, leftLeg, rightLeg, weaponPivot, floatingCrystal: core };
}

// Build complete outdoor Dota-style 3D arena environment with high-ground cliffs, diverse forests, shrines & water
export function buildArenaEnvironment(scene: THREE.Scene, textures: ProceduralTextureSet) {
  const envGroup = new THREE.Group();
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Deterministic pseudo-random helper
  const hash = (n: number, salt: number) => {
    const v = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };

  // 1. High-resolution displaced terrain mesh with vertex-color elevation & slope shading
  const segs = 168;
  const groundGeo = new THREE.PlaneGeometry(ARENA_GROUND_SIZE, ARENA_GROUND_SIZE, segs, segs);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position as THREE.BufferAttribute;
  const vColors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    // Subtle elevation & slope shading so cliffs, hills & river trench pop dramatically
    const isRad = x - z < 0;
    const slopeX = groundHeightAt(x + 1.5, z) - groundHeightAt(x - 1.5, z);
    const slopeZ = groundHeightAt(x, z + 1.5) - groundHeightAt(x, z - 1.5);
    const slope = Math.min(1, Math.hypot(slopeX, slopeZ) / 2.4);

    let r = 1.0;
    let g = 1.0;
    let b = 1.0;

    if (y < -0.4) {
      // Cool dark ambient occlusion in sunken river bed
      const t = Math.min(1, (-y - 0.4) / 1.6);
      r = 1.0 - t * 0.28;
      g = 1.0 - t * 0.18;
      b = 1.0 - t * 0.1;
    } else if (y > 2.2) {
      // Warm sunlit crests on bases, plateaus & alpine peaks
      const t = Math.min(1, (y - 2.2) / 12);
      if (y > 18) {
        // Distant mountain stone/snow-dusted peaks
        const peakT = Math.min(1, (y - 18) / 22);
        if (isRad) {
          r = 0.85 + peakT * 0.35;
          g = 0.88 + peakT * 0.32;
          b = 0.92 + peakT * 0.35;
        } else {
          r = 0.82 + peakT * 0.16;
          g = 0.68 + peakT * 0.1;
          b = 0.64 + peakT * 0.08;
        }
      } else {
        r = 1.0 + t * (isRad ? 0.14 : 0.1);
        g = 1.0 + t * (isRad ? 0.15 : 0.05);
        b = 1.0 + t * (isRad ? 0.04 : 0.02);
      }
    }

    // Darken steep cliff walls slightly for crisp stone relief
    if (slope > 0.22) {
      const rockMix = (slope - 0.22) / 0.78;
      r *= 1.0 - rockMix * 0.26;
      g *= 1.0 - rockMix * 0.28;
      b *= 1.0 - rockMix * 0.24;
    }

    vColors[i * 3] = Math.max(0.25, Math.min(1.04, r));
    vColors[i * 3 + 1] = Math.max(0.25, Math.min(1.04, g));
    vColors[i * 3 + 2] = Math.max(0.25, Math.min(1.04, b));
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.groundAlbedo,
    roughnessMap: textures.groundRoughness,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.03,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  envGroup.add(ground);

  // 2. River water plane sitting inside the sunken -1.95 canyon + soft shoreline foam strips
  const waterGeo = new THREE.PlaneGeometry(360, 24);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.rotateY(-Math.PI / 4);
  const waterMat = new THREE.MeshStandardMaterial({
    map: textures.waterTexture,
    color: 0x2a6170,
    roughness: 0.46,
    metalness: 0.14,
    transparent: true,
    opacity: 0.88,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = -0.68;
  water.receiveShadow = true;
  envGroup.add(water);

  // Subtle shoreline whitewater foam ribbons along both riverbanks
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0x8eaeb5,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
  });
  [-9.1, 9.1].forEach((offset) => {
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(348, 1.35), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.rotation.z = Math.PI / 4;
    foam.position.set(offset * 0.707, -0.64, -offset * 0.707);
    envGroup.add(foam);
  });

  // 3. Grand Mid Stone Bridge with end pillars & glowing lanterns + top/bot stone crossings
  const radBridgeMat = new THREE.MeshStandardMaterial({
    map: textures.radiantStone,
    roughness: 0.74,
    metalness: 0.14,
  });
  const dirBridgeMat = new THREE.MeshStandardMaterial({
    map: textures.direObsidian,
    roughness: 0.68,
    metalness: 0.22,
  });
  const midBridge = new THREE.Mesh(new THREE.BoxGeometry(20.5, 1.3, 14.8), radBridgeMat);
  midBridge.position.set(0, -0.45, 0);
  midBridge.rotation.y = Math.PI / 4;
  midBridge.receiveShadow = true;
  midBridge.castShadow = true;
  envGroup.add(midBridge);

  // Bridge stone parapets & carved lantern pillars
  const angle = Math.PI / 4;
  const radLampMat = new THREE.MeshStandardMaterial({
    color: 0x62b595,
    emissive: 0x2b8564,
    emissiveIntensity: 0.68,
    roughness: 0.32,
  });
  const dirLampMat = new THREE.MeshStandardMaterial({
    color: 0xd99b66,
    emissive: 0xb8581f,
    emissiveIntensity: 0.68,
    roughness: 0.32,
  });
  [-7.2, 7.2].forEach((offset) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(20.8, 0.78, 0.92), radBridgeMat);
    curb.position.set(Math.sin(angle) * offset, 0.45, Math.cos(angle) * offset);
    curb.rotation.y = angle;
    curb.castShadow = true;
    curb.receiveShadow = true;
    envGroup.add(curb);

    [-9.6, 9.6].forEach((along) => {
      const px = Math.cos(angle) * along + Math.sin(angle) * offset;
      const pz = -Math.sin(angle) * along + Math.cos(angle) * offset;
      const isRadEnd = px - pz < 0;
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 2.35, 1.15),
        isRadEnd ? radBridgeMat : dirBridgeMat,
      );
      pillar.position.set(px, 1.0, pz);
      pillar.rotation.y = angle;
      pillar.castShadow = true;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 0.65, 4),
        isRadEnd ? radBridgeMat : dirBridgeMat,
      );
      cap.position.set(px, 2.48, pz);
      cap.rotation.y = angle + Math.PI / 4;
      const lamp = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        isRadEnd ? radLampMat : dirLampMat,
      );
      lamp.position.set(px, 2.05, pz);
      envGroup.add(pillar, cap, lamp);
    });
  });

  // Top & Bot lane stone river crossings with corner bollards
  [
    { x: -106, z: -106 },
    { x: 106, z: 106 },
  ].forEach((pos) => {
    const sideBridge = new THREE.Mesh(new THREE.BoxGeometry(17.5, 1.2, 17.5), radBridgeMat);
    sideBridge.position.set(pos.x, -0.4, pos.z);
    sideBridge.rotation.y = Math.PI / 4;
    sideBridge.receiveShadow = true;
    sideBridge.castShadow = true;
    envGroup.add(sideBridge);

    [
      [-7.5, -7.5],
      [7.5, -7.5],
      [-7.5, 7.5],
      [7.5, 7.5],
    ].forEach(([dx, dz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 1.5, 6), radBridgeMat);
      post.position.set(pos.x + dx, 0.85, pos.z + dz);
      post.castShadow = true;
      envGroup.add(post);
    });
  });

  // 4. Grand Fountain healing sanctuaries + Monumental Dota 2 Citadel / Fortress Base Complexes
  const buildFountain = (pos: { x: number; z: number }, isRad: boolean) => {
    const fg = new THREE.Group();
    const y = groundHeightAt(pos.x, pos.z);
    fg.position.set(pos.x, y, pos.z);
    fg.rotation.y = isRad ? Math.PI * 0.75 : -Math.PI * 0.25;

    const stoneMat = new THREE.MeshStandardMaterial({
      map: isRad ? textures.radiantStone : textures.direObsidian,
      roughness: 0.68,
      metalness: isRad ? 0.12 : 0.28,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: isRad ? 0x6b7c74 : 0x261d1c,
      roughness: 0.85,
      metalness: 0.16,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isRad ? 0xe0bd57 : 0xb45309,
      metalness: 0.88,
      roughness: 0.2,
    });
    const glowColor = isRad ? 0x5ef2be : 0xff6b2b;
    const glowMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: isRad ? 0x0f8a62 : 0xb84a16,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.18,
    });
    const bannerMat = new THREE.MeshStandardMaterial({
      color: isRad ? 0x0f766e : 0x991b1b,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });

    // Multi-tiered octagonal healing plinth
    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.6, 0.36, 16), darkStoneMat);
    basePlinth.position.y = 0.08;
    basePlinth.receiveShadow = true;
    fg.add(basePlinth);

    const step = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.9, 0.44, 16), stoneMat);
    step.position.y = 0.28;
    step.receiveShadow = true;
    step.castShadow = true;
    fg.add(step);

    const poolRim = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.62, 8, 24), stoneMat);
    poolRim.rotation.x = Math.PI / 2;
    poolRim.position.y = 0.62;
    poolRim.castShadow = true;
    poolRim.receiveShadow = true;
    fg.add(poolRim);

    const waterDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(6.0, 6.0, 0.56, 20),
      new THREE.MeshStandardMaterial({
        color: isRad ? 0x2d8a68 : 0xb0531f,
        emissive: isRad ? 0x145e44 : 0x7d3410,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.22,
      }),
    );
    waterDisc.position.y = 0.42;
    fg.add(waterDisc);

    // Inner floating golden/iron halo in the pool
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.14, 6, 20), trimMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.72;
    fg.add(innerRing);

    // Front ceremonial stone steps facing toward the Ancient
    for (let s = 0; s < 3; s++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(5.6 - s * 0.4, 0.22, 0.9), stoneMat);
      stair.position.set(0, 0.12 + s * 0.16, -8.8 + s * 0.65);
      stair.receiveShadow = true;
      fg.add(stair);
    }

    // 4 Corner brazier pylons ringing the fountain
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const bx = Math.cos(a) * 8.1;
      const bz = Math.sin(a) * 8.1;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.9, 6), stoneMat);
      ped.position.set(bx, 1.0, bz);
      ped.castShadow = true;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.38, 0.42, 8), trimMat);
      bowl.position.set(bx, 2.05, bz);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glowMat);
      flame.scale.set(0.8, 1.35, 0.8);
      flame.position.set(bx, 2.65, bz);
      fg.add(ped, bowl, flame);
    }

    // Monumental Back Sanctuary Arch with colonnade wings, keystone crown & hanging banners
    const archGroup = new THREE.Group();
    archGroup.position.set(0, 0, 7.2);

    // Twin main fluted obelisk columns
    [-3.1, 3.1].forEach((ox) => {
      const colBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.0, 1.65), darkStoneMat);
      colBase.position.set(ox, 0.5, 0);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 6.4, 8), stoneMat);
      col.position.set(ox, 3.8, 0);
      col.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 1.6), trimMat);
      cap.position.set(ox, 7.1, 0);
      const spire = new THREE.Mesh(
        isRad ? new THREE.ConeGeometry(0.55, 2.0, 6) : new THREE.ConeGeometry(0.45, 2.6, 4),
        trimMat,
      );
      spire.position.set(ox, 8.35, 0);
      archGroup.add(colBase, col, cap, spire);

      // Hanging team war banner
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 3.6), bannerMat);
      banner.position.set(ox, 4.1, -0.82);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.14), trimMat);
      bar.position.set(ox, 5.95, -0.82);
      archGroup.add(banner, bar);
    });

    // Side wing buttresses
    [-5.4, 5.4].forEach((ox) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.8, 1.05), stoneMat);
      wing.position.set(ox, 1.9, 0.5);
      wing.rotation.y = ox < 0 ? 0.35 : -0.35;
      wing.castShadow = true;
      const wingCap = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.4, 1.25), trimMat);
      wingCap.position.set(ox, 3.95, 0.5);
      wingCap.rotation.y = ox < 0 ? 0.35 : -0.35;
      archGroup.add(wing, wingCap);
    });

    // Arch lintel + stepped keystone crown
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.05, 1.45), stoneMat);
    lintel.position.set(0, 7.25, 0);
    lintel.castShadow = true;
    const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.35, 1.68), trimMat);
    crownTrim.position.set(0, 7.85, 0);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), isRad ? trimMat : darkStoneMat);
    crest.scale.set(1.2, 1.5, 0.6);
    crest.position.set(0, 8.95, 0);
    archGroup.add(lintel, crownTrim, crest);

    // Suspended Sanctuary Core Orb inside the arch
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), glowMat);
    orb.position.set(0, 4.9, 0);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.12, 8, 24), trimMat);
    halo.position.set(0, 4.9, 0);
    halo.rotation.x = Math.PI / 3;
    archGroup.add(orb, halo);

    fg.add(archGroup);
    return fg;
  };
  envGroup.add(buildFountain(RADIANT_FOUNTAIN, true));
  envGroup.add(buildFountain(DIRE_FOUNTAIN, false));

  // 4a. Complete Detailed Dota 2 Team Bases (Plazas, 6 Barracks, High-Ground Gateways, Ramparts, Shops & Biome Props)
  const buildBaseComplex = (ancientPos: { x: number; z: number }, isRad: boolean) => {
    const bg = new THREE.Group();
    const baseY = groundHeightAt(ancientPos.x, ancientPos.z);

    const stoneMat = new THREE.MeshStandardMaterial({
      map: isRad ? textures.radiantStone : textures.direObsidian,
      roughness: 0.7,
      metalness: isRad ? 0.12 : 0.25,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: isRad ? 0x5c6f63 : 0x221918,
      roughness: 0.88,
      metalness: 0.14,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isRad ? 0xdcb955 : 0xb45309,
      metalness: 0.86,
      roughness: 0.22,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: isRad ? 0x166534 : 0x450a0a,
      roughness: 0.56,
      metalness: isRad ? 0.24 : 0.5,
    });
    const glowColor = isRad ? 0x5ef2be : 0xff5a2f;
    const glowMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: isRad ? 0x0f8a62 : 0xb84a16,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });
    const bannerMat = new THREE.MeshStandardMaterial({
      color: isRad ? 0x0f766e : 0x991b1b,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: isRad ? 0x785032 : 0x3b261d,
      roughness: 0.9,
    });

    // Helper: place a sub-group flush on terrain
    const placeOnGround = (obj: THREE.Object3D, x: number, z: number, rotY = 0) => {
      obj.position.set(x, groundHeightAt(x, z), z);
      obj.rotation.y = rotY;
      bg.add(obj);
    };

    // (1) Ornate Ceremonial Ancient Plaza Floor Rings (subtle polygon offset, zero Z-fighting)
    const plazaMat = new THREE.MeshStandardMaterial({
      map: isRad ? textures.radiantStone : textures.direObsidian,
      roughness: 0.72,
      metalness: isRad ? 0.14 : 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const outerPlaza = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 12.2, 0.24, 24), plazaMat);
    outerPlaza.position.set(ancientPos.x, baseY + 0.04, ancientPos.z);
    outerPlaza.receiveShadow = true;
    bg.add(outerPlaza);

    const runeRingMat = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerRuneRing = new THREE.Mesh(new THREE.RingGeometry(7.2, 7.65, 36), runeRingMat);
    innerRuneRing.rotation.x = -Math.PI / 2;
    innerRuneRing.position.set(ancientPos.x, baseY + 0.2, ancientPos.z);
    const outerRuneRing = new THREE.Mesh(new THREE.RingGeometry(10.1, 10.45, 36), runeRingMat);
    outerRuneRing.rotation.x = -Math.PI / 2;
    outerRuneRing.position.set(ancientPos.x, baseY + 0.2, ancientPos.z);
    bg.add(innerRuneRing, outerRuneRing);

    // 4 low ceremonial obelisk lamps flanking the Ancient monument
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const ox = ancientPos.x + Math.cos(a) * 10.8;
      const oz = ancientPos.z + Math.sin(a) * 10.8;
      const lg = new THREE.Group();
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.8, 0.95), stoneMat);
      ped.position.y = 0.9;
      ped.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.3, 1.18), trimMat);
      cap.position.y = 1.9;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glowMat);
      crystal.position.y = 2.48;
      lg.add(ped, cap, crystal);
      placeOnGround(lg, ox, oz, a);
    }

    // (2) Builder for a High-Ground Lane Gateway Bastion Pillar with Banner & Brazier
    const buildGateBastion = () => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 3.2), darkStoneMat);
      base.position.y = 0.45;
      base.castShadow = true;
      base.receiveShadow = true;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.58, 5.4, 8), stoneMat);
      tower.position.y = 3.2;
      tower.castShadow = true;
      tower.receiveShadow = true;
      const parapet = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.38, 0.9, 8), darkStoneMat);
      parapet.position.y = 6.0;
      parapet.castShadow = true;
      const trimBand = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.14, 6, 12), trimMat);
      trimBand.rotation.x = Math.PI / 2;
      trimBand.position.y = 5.55;
      const brazier = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), glowMat);
      brazier.position.y = 7.05;

      // Tall flagpole + waving war banner
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 6), trimMat);
      pole.position.set(1.25, 7.2, 0);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.35), bannerMat);
      flag.position.set(1.98, 7.9, 0);

      g.add(base, tower, parapet, trimBand, brazier, pole, flag);
      return g;
    };

    // Place 3 High-Ground Gateways + 6 Barracks flanking Top, Mid, and Bot lane exits!
    const laneGates: { x: number; z: number; dirX: number; dirZ: number }[] = isRad
      ? [
          { x: -108, z: 72, dirX: 0, dirZ: -1 }, // Top gate
          { x: -81, z: 81, dirX: 0.7071, dirZ: -0.7071 }, // Mid gate
          { x: -72, z: 108, dirX: 1, dirZ: 0 }, // Bot gate
        ]
      : [
          { x: 72, z: -108, dirX: -1, dirZ: 0 }, // Top gate
          { x: 81, z: -81, dirX: -0.7071, dirZ: 0.7071 }, // Mid gate
          { x: 108, z: -72, dirX: 0, dirZ: 1 }, // Bot gate
        ];

    laneGates.forEach((gate) => {
      const perpX = -gate.dirZ;
      const perpZ = gate.dirX;
      const faceAngle = Math.atan2(-gate.dirX, -gate.dirZ);

      // Pair of flanking Gate Bastion towers (wide 15.6-unit clear lane opening!)
      [-7.9, 7.9].forEach((off) => {
        const bx = gate.x + perpX * off;
        const bz = gate.z + perpZ * off;
        placeOnGround(buildGateBastion(), bx, bz, faceAngle);
      });
    });

    // (4) Fortified Stone Rampart Walls framing the rear base perimeter (zero lane obstruction!)
    const wallSegments: { x: number; z: number; len: number; rotY: number }[] = isRad
      ? [
          { x: -124, z: 86, len: 20, rotY: 0.25 },
          { x: -140, z: 106, len: 22, rotY: Math.PI / 2 - 0.1 },
          { x: -140, z: 132, len: 22, rotY: Math.PI / 2 + 0.15 },
          { x: -122, z: 142, len: 24, rotY: 0.08 },
          { x: -96, z: 140, len: 22, rotY: -0.15 },
          { x: -84, z: 124, len: 18, rotY: Math.PI / 2 - 0.25 },
        ]
      : [
          { x: 124, z: -86, len: 20, rotY: 0.25 },
          { x: 140, z: -106, len: 22, rotY: Math.PI / 2 - 0.1 },
          { x: 140, z: -132, len: 22, rotY: Math.PI / 2 + 0.15 },
          { x: 122, z: -142, len: 24, rotY: 0.08 },
          { x: 96, z: -140, len: 22, rotY: -0.15 },
          { x: 84, z: -124, len: 18, rotY: Math.PI / 2 - 0.25 },
        ];

    wallSegments.forEach((w) => {
      const wg = new THREE.Group();
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w.len, 3.6, 2.2), stoneMat);
      wall.position.y = 1.8;
      wall.castShadow = true;
      wall.receiveShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w.len + 0.2, 0.42, 2.6), darkStoneMat);
      trim.position.y = 3.75;
      wg.add(wall, trim);

      // Merlons / battlements along wall crest
      const merlonCount = Math.floor(w.len / 3.4);
      for (let m = 0; m < merlonCount; m++) {
        const mx = -w.len * 0.42 + (m / Math.max(1, merlonCount - 1)) * w.len * 0.84;
        const merlon = new THREE.Mesh(
          isRad ? new THREE.BoxGeometry(1.4, 1.05, 1.1) : new THREE.ConeGeometry(0.75, 1.5, 4),
          isRad ? stoneMat : darkStoneMat,
        );
        merlon.position.set(mx, 4.35, 0);
        merlon.castShadow = true;
        wg.add(merlon);
      }
      placeOnGround(wg, w.x, w.z, w.rotY);
    });

    // (5) Base Shopkeeper Pavilion (detailed stall tucked beside Fountain)
    const shopPos = isRad ? { x: -116, z: 128 } : { x: 116, z: -128 };
    const shop = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.4, 4.6), woodMat);
    deck.position.y = 0.2;
    deck.receiveShadow = true;
    deck.castShadow = true;
    shop.add(deck);
    // 4 timber posts
    [-2.9, 2.9].forEach((px) => {
      [-1.8, 1.8].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.2, 6), woodMat);
        post.position.set(px, 1.8, pz);
        post.castShadow = true;
        shop.add(post);
      });
    });
    // Sloped merchant canopy awning
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 5.2), roofMat);
    canopy.position.set(0, 3.55, 0);
    canopy.rotation.x = 0.14;
    canopy.castShadow = true;
    const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.18, 5.35), trimMat);
    canopyTrim.position.set(0, 3.38, 0);
    canopyTrim.rotation.x = 0.14;
    shop.add(canopy, canopyTrim);
    // Glowing artifact counter & hanging lantern
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 1.1), woodMat);
    counter.position.set(0, 0.9, -0.7);
    counter.castShadow = true;
    const relic = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glowMat);
    relic.position.set(0, 1.85, -0.7);
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
    lantern.position.set(2.3, 2.8, -1.6);
    // Crates & barrel stack
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), woodMat);
    crate1.position.set(-2.3, 0.85, 0.8);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 1.05, 8), darkStoneMat);
    barrel.position.set(2.1, 0.9, 0.85);
    shop.add(counter, relic, lantern, crate1, barrel);
    placeOnGround(shop, shopPos.x, shopPos.z, isRad ? Math.PI * 0.78 : -Math.PI * 0.22);

    // (6) Base Courtyard Decorations: Radiant stone-planter cypresses vs Dire obsidian monolith spikes + plaza lamps
    const planterSpots = isRad
      ? [
          { x: -116, z: 96 },
          { x: -96, z: 116 },
          { x: -124, z: 112 },
          { x: -112, z: 124 },
          { x: -102, z: 128 },
          { x: -128, z: 102 },
        ]
      : [
          { x: 116, z: -96 },
          { x: 96, z: -116 },
          { x: 124, z: -112 },
          { x: 112, z: -124 },
          { x: 102, z: -128 },
          { x: 128, z: -102 },
        ];

    const cypressLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f6e38, roughness: 0.82 });
    planterSpots.forEach((pt, idx) => {
      const pg = new THREE.Group();
      if (isRad) {
        const planter = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.65, 8), stoneMat);
        planter.position.y = 0.32;
        planter.receiveShadow = true;
        planter.castShadow = true;
        const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.68, 8), woodMat);
        soil.position.y = 0.34;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.2, 6), woodMat);
        trunk.position.y = 1.6;
        const crown = new THREE.Mesh(
          new THREE.ConeGeometry(1.25, 4.1 + (idx % 2) * 0.8, 7),
          cypressLeafMat,
        );
        crown.position.y = 3.85;
        crown.castShadow = true;
        pg.add(planter, soil, trunk, crown);
      } else {
        // Dire jagged obsidian crystal/magma monolith cluster
        const base = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), darkStoneMat);
        base.scale.set(1.2, 0.55, 1.2);
        base.position.y = 0.32;
        const spike1 = new THREE.Mesh(new THREE.ConeGeometry(0.72, 4.8 + (idx % 2) * 1.1, 5), darkStoneMat);
        spike1.position.y = 2.45;
        spike1.rotation.z = 0.14;
        spike1.castShadow = true;
        const spike2 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.0, 5), roofMat);
        spike2.position.set(0.62, 1.65, 0.35);
        spike2.rotation.z = -0.32;
        const magmaOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glowMat);
        magmaOrb.position.set(-0.35, 2.6, 0.45);
        pg.add(base, spike1, spike2, magmaOrb);
      }
      placeOnGround(pg, pt.x, pt.z, idx * 0.7);
    });

    // Ornate base boulevard lamp posts along the diagonal avenue between Fountain and Ancient
    const lampCoords = isRad
      ? [
          { x: -118, z: 112 },
          { x: -112, z: 118 },
          { x: -94, z: 86 },
          { x: -86, z: 94 },
        ]
      : [
          { x: 118, z: -112 },
          { x: 112, z: -118 },
          { x: 94, z: -86 },
          { x: 86, z: -94 },
        ];
    lampCoords.forEach((lc) => {
      const lp = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 3.6, 6), darkStoneMat);
      post.position.y = 1.8;
      post.castShadow = true;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.16), trimMat);
      arm.position.set(0.32, 3.5, 0);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), glowMat);
      lamp.position.set(0.68, 3.2, 0);
      lp.add(post, arm, lamp);
      placeOnGround(lp, lc.x, lc.z, isRad ? Math.PI * 0.75 : -Math.PI * 0.25);
    });

    return bg;
  };
  envGroup.add(buildBaseComplex(RADIANT_ANCIENT_POS, true));
  envGroup.add(buildBaseComplex(DIRE_ANCIENT_POS, false));

  // 4b. Sacred River Rune Shrines (sunken stone dais + 3 weathered pillars around each rune spot)
  for (const spot of RUNE_SPOTS) {
    const sg = new THREE.Group();
    const sy = groundHeightAt(spot.x, spot.z);
    sg.position.set(spot.x, Math.max(-0.56, sy), spot.z);
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 0.42, 12), radBridgeMat);
    dais.position.y = 0.08;
    dais.receiveShadow = true;
    sg.add(dais);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.3;
      const pH = 1.6 + (k % 2) * 0.85;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, pH, 6), radBridgeMat);
      col.position.set(Math.cos(a) * 2.55, pH * 0.5 + 0.1, Math.sin(a) * 2.55);
      col.castShadow = true;
      sg.add(col);
    }
    envGroup.add(sg);
  }

  // 4c. High-Ground Ward/Beacon Pillars perched on every jungle plateau overlook
  for (const plat of HIGH_GROUND_PLATEAUS) {
    const isRad = plat.side === 'radiant';
    const pg = new THREE.Group();
    const py = groundHeightAt(plat.x, plat.z);
    pg.position.set(plat.x, py, plat.z);

    const baseStone = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.8, 0.55, 8),
      isRad ? radBridgeMat : dirBridgeMat,
    );
    baseStone.position.y = 0.18;
    baseStone.receiveShadow = true;
    baseStone.castShadow = true;
    pg.add(baseStone);

    const obelisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.72, 3.4, 6),
      isRad ? radBridgeMat : dirBridgeMat,
    );
    obelisk.position.y = 1.95;
    obelisk.castShadow = true;
    pg.add(obelisk);

    const brazierRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.12, 6, 12),
      new THREE.MeshStandardMaterial({
        color: isRad ? 0x6ee7b7 : 0xfb923c,
        emissive: isRad ? 0x10805c : 0xb84a14,
        emissiveIntensity: 0.55,
        metalness: 0.45,
        roughness: 0.38,
      }),
    );
    brazierRing.rotation.x = Math.PI / 2;
    brazierRing.position.y = 3.65;
    pg.add(brazierRing);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 0),
      isRad ? radLampMat : dirLampMat,
    );
    crystal.position.y = 4.25;
    pg.add(crystal);

    envGroup.add(pg);
  }

  // 5. Diverse Multi-Species Instanced Forests (Alpine Pines, Broadleaf Oaks, Dead Dire Trees, Ember Trees)
  interface TreeSpot {
    x: number;
    z: number;
    scale: number;
    isRad: boolean;
    species: 'pine' | 'oak' | 'dead' | 'ember';
  }
  const treeSpots: TreeSpot[] = [];

  const isClearOfLaneOrBase = (x: number, z: number): boolean => {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge > MAP_HALF + 4 && edge < ARENA_GROUND_SIZE / 2 - 16) return true;
    if (edge > MAP_HALF - 3) return false;
    // River channel
    if (Math.abs(x - z) / Math.SQRT2 < 14.0) return false;
    // Mid lane
    if (Math.abs(x + z) / Math.SQRT2 < 11.4) return false;
    // Top & Bot lanes
    if (Math.abs(x + 108) < 11.2 || Math.abs(z + 108) < 11.2) return false;
    if (Math.abs(x - 108) < 11.2 || Math.abs(z - 108) < 11.2) return false;
    // Bases
    if (Math.hypot(x - RADIANT_ANCIENT_POS.x, z - RADIANT_ANCIENT_POS.z) < 40) return false;
    if (Math.hypot(x - DIRE_ANCIENT_POS.x, z - DIRE_ANCIENT_POS.z) < 40) return false;
    // Towers
    for (const tb of TOWER_BLUEPRINTS) {
      if (Math.hypot(x - tb.pos.x, z - tb.pos.z) < 9.6) return false;
    }
    // Neutral jungle camp clearings
    for (const camp of NEUTRAL_CAMPS) {
      if (Math.hypot(x - camp.pos.x, z - camp.pos.z) < camp.clearingRadius + 0.6) return false;
    }
    // Keep plateau central ward shrines unobstructed
    for (const plat of HIGH_GROUND_PLATEAUS) {
      if (Math.hypot(x - plat.x, z - plat.z) < 5.0) return false;
    }
    // Keep Roshan-style pit & Lotus Sanctuary clearings open
    if (Math.hypot(x + 42, z + 32) < 13.5) return false;
    if (Math.hypot(x - 46, z - 36) < 12.5) return false;
    return true;
  };

  for (let i = 0; i < 11500; i++) {
    const u1 = hash(i, 1.1);
    const u2 = hash(i, 2.3);
    const u3 = hash(i, 3.7);
    const u4 = hash(i, 4.9);
    const x = (u1 - 0.5) * (ARENA_GROUND_SIZE - 26);
    const z = (u2 - 0.5) * (ARENA_GROUND_SIZE - 26);
    if (!isClearOfLaneOrBase(x, z)) continue;

    // Dense Dota 2 style forest pockets & outer mountain timberline
    const isOuter = Math.max(Math.abs(x), Math.abs(z)) > MAP_HALF + 4;
    const minDist = isOuter ? 4.4 : 4.65;
    let tooClose = false;
    for (let j = Math.max(0, treeSpots.length - 120); j < treeSpots.length; j++) {
      if (Math.hypot(x - treeSpots[j].x, z - treeSpots[j].z) < minDist) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const isRad = x - z < 0;
    const species: TreeSpot['species'] = isRad
      ? u4 < 0.54
        ? 'pine'
        : 'oak'
      : u4 < 0.56
        ? 'dead'
        : 'ember';

    treeSpots.push({
      x,
      z,
      scale: (isOuter ? 1.2 : 0.94) + u3 * (isOuter ? 0.92 : 0.68),
      isRad,
      species,
    });
    if (treeSpots.length >= 1950) break;
  }

  const pines = treeSpots.filter((t) => t.species === 'pine');
  const oaks = treeSpots.filter((t) => t.species === 'oak');
  const deads = treeSpots.filter((t) => t.species === 'dead');
  const embers = treeSpots.filter((t) => t.species === 'ember');

  const barkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.0 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.0 });
  const emberLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x6e2812,
    emissiveIntensity: 0.16,
    roughness: 0.82,
    metalness: 0.02,
  });

  const interactiveTrees: InteractiveTree[] = [];
  const registerSpeciesTrees = (
    speciesSpots: TreeSpot[],
    meshes: THREE.InstancedMesh[],
    baseRadius: number,
  ) => {
    speciesSpots.forEach((spot, i) => {
      const edge = Math.max(Math.abs(spot.x), Math.abs(spot.z));
      if (edge > MAP_HALF - 2.5) return; // Outer mountain border stays permanent
      const y = groundHeightAt(spot.x, spot.z) - 0.25;
      const baseMatrix = new THREE.Matrix4();
      meshes[0].getMatrixAt(i, baseMatrix);

      const stumpMatrix = new THREE.Matrix4();
      dummy.position.set(spot.x, y + 0.25, spot.z);
      dummy.rotation.set(0, hash(i, spot.x) * Math.PI * 2, 0);
      dummy.scale.set(0, 0, 0); // Hidden until tree is cut!
      dummy.updateMatrix();
      stumpMatrix.copy(dummy.matrix);

      interactiveTrees.push({
        id: interactiveTrees.length,
        x: spot.x,
        z: spot.z,
        y: y + 0.25,
        radius: baseRadius * Math.min(1.25, spot.scale),
        isRad: spot.isRad,
        species: spot.species,
        meshes,
        instanceIdx: i,
        stumpIdx: interactiveTrees.length,
        baseMatrix,
        stumpMatrix,
        alive: true,
        regrowTimer: 0,
      });
    });
  };

  // 5a. Species 1: Tall 3-tier Alpine Pines
  if (pines.length > 0) {
    const tGeo = new THREE.CylinderGeometry(0.24, 0.52, 3.6, 6);
    tGeo.translate(0, 1.8, 0);
    const c1Geo = new THREE.ConeGeometry(2.35, 3.8, 7);
    c1Geo.translate(0, 3.6, 0);
    const c2Geo = new THREE.ConeGeometry(1.78, 3.4, 7);
    c2Geo.translate(0, 5.5, 0);
    const c3Geo = new THREE.ConeGeometry(1.12, 2.8, 7);
    c3Geo.translate(0, 7.2, 0);

    const trunks = new THREE.InstancedMesh(tGeo, barkMat, pines.length);
    const tier1 = new THREE.InstancedMesh(c1Geo, leafMat, pines.length);
    const tier2 = new THREE.InstancedMesh(c2Geo, leafMat, pines.length);
    const tier3 = new THREE.InstancedMesh(c3Geo, leafMat, pines.length);
    trunks.castShadow = true;
    tier1.castShadow = true;
    tier2.castShadow = true;

    pines.forEach((spot, i) => {
      const y = groundHeightAt(spot.x, spot.z) - 0.25;
      dummy.position.set(spot.x, y, spot.z);
      dummy.rotation.set(0, hash(i, 7.1) * Math.PI * 2, (hash(i, 9.2) - 0.5) * 0.06);
      dummy.scale.set(spot.scale, spot.scale * (0.95 + hash(i, 5.4) * 0.3), spot.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      tier1.setMatrixAt(i, dummy.matrix);
      tier2.setMatrixAt(i, dummy.matrix);
      tier3.setMatrixAt(i, dummy.matrix);

      const vary = hash(i, 12.1);
      color.setHex(0x4d3626).offsetHSL(0, 0, (vary - 0.5) * 0.06);
      trunks.setColorAt(i, color);
      color.setHex(vary > 0.5 ? 0x225a34 : 0x2f6d34).offsetHSL((vary - 0.5) * 0.04, 0, (vary - 0.5) * 0.06);
      tier1.setColorAt(i, color);
      color.offsetHSL(0, 0, 0.05);
      tier2.setColorAt(i, color);
      color.offsetHSL(0.01, 0.04, 0.06);
      tier3.setColorAt(i, color);
    });
    trunks.computeBoundingSphere();
    tier1.computeBoundingSphere();
    tier2.computeBoundingSphere();
    tier3.computeBoundingSphere();
    envGroup.add(trunks, tier1, tier2, tier3);
    registerSpeciesTrees(pines, [trunks, tier1, tier2, tier3], 1.15);
  }

  // 5b. Species 2: Lush Broadleaf Oaks & Sunlit Canopy Trees
  if (oaks.length > 0) {
    const tGeo = new THREE.CylinderGeometry(0.32, 0.62, 3.8, 7);
    tGeo.translate(0, 1.9, 0);
    const b1Geo = new THREE.DodecahedronGeometry(2.2, 0);
    b1Geo.scale(1.18, 0.86, 1.12);
    b1Geo.translate(0, 4.7, 0);
    const b2Geo = new THREE.DodecahedronGeometry(1.6, 0);
    b2Geo.translate(1.15, 4.3, 0.65);
    const b3Geo = new THREE.DodecahedronGeometry(1.52, 0);
    b3Geo.translate(-1.05, 5.1, -0.55);

    const trunks = new THREE.InstancedMesh(tGeo, barkMat, oaks.length);
    const puff1 = new THREE.InstancedMesh(b1Geo, leafMat, oaks.length);
    const puff2 = new THREE.InstancedMesh(b2Geo, leafMat, oaks.length);
    const puff3 = new THREE.InstancedMesh(b3Geo, leafMat, oaks.length);
    trunks.castShadow = true;
    puff1.castShadow = true;

    oaks.forEach((spot, i) => {
      const y = groundHeightAt(spot.x, spot.z) - 0.25;
      dummy.position.set(spot.x, y, spot.z);
      dummy.rotation.set(0, hash(i, 15.1) * Math.PI * 2, (hash(i, 17.3) - 0.5) * 0.08);
      dummy.scale.setScalar(spot.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      puff1.setMatrixAt(i, dummy.matrix);
      puff2.setMatrixAt(i, dummy.matrix);
      puff3.setMatrixAt(i, dummy.matrix);

      const vary = hash(i, 19.7);
      color.setHex(vary > 0.82 ? 0x9b8e78 : 0x5c422c).offsetHSL(0, 0, (vary - 0.5) * 0.05);
      trunks.setColorAt(i, color);
      const oakBase = vary > 0.78 ? 0x8ea036 : vary > 0.42 ? 0x458034 : 0x386e2e;
      color.setHex(oakBase).offsetHSL((vary - 0.5) * 0.04, 0, (vary - 0.5) * 0.06);
      puff1.setColorAt(i, color);
      color.offsetHSL(0.015, 0.03, 0.05);
      puff2.setColorAt(i, color);
      color.offsetHSL(-0.01, 0, -0.04);
      puff3.setColorAt(i, color);
    });
    trunks.computeBoundingSphere();
    puff1.computeBoundingSphere();
    puff2.computeBoundingSphere();
    puff3.computeBoundingSphere();
    envGroup.add(trunks, puff1, puff2, puff3);
    registerSpeciesTrees(oaks, [trunks, puff1, puff2, puff3], 1.25);
  }

  // 5c. Species 3: Twisted Dead Dire Pines with bare forked limbs
  if (deads.length > 0) {
    const tGeo = new THREE.CylinderGeometry(0.22, 0.58, 4.8, 6);
    tGeo.translate(0, 2.4, 0);
    const branchGeo = new THREE.CylinderGeometry(0.08, 0.22, 2.6, 5);
    branchGeo.rotateZ(0.85);
    branchGeo.translate(0.9, 3.6, 0);
    const twigGeo = new THREE.CylinderGeometry(0.06, 0.16, 2.1, 5);
    twigGeo.rotateZ(-0.78);
    twigGeo.rotateY(1.2);
    twigGeo.translate(-0.65, 4.3, 0.4);
    const crownGeo = new THREE.ConeGeometry(1.5, 2.9, 5);
    crownGeo.translate(0, 5.2, 0);

    const trunks = new THREE.InstancedMesh(tGeo, barkMat, deads.length);
    const branches = new THREE.InstancedMesh(branchGeo, barkMat, deads.length);
    const twigs = new THREE.InstancedMesh(twigGeo, barkMat, deads.length);
    const crowns = new THREE.InstancedMesh(crownGeo, leafMat, deads.length);
    trunks.castShadow = true;
    crowns.castShadow = true;

    deads.forEach((spot, i) => {
      const y = groundHeightAt(spot.x, spot.z) - 0.25;
      dummy.position.set(spot.x, y, spot.z);
      dummy.rotation.set(0, hash(i, 21.1) * Math.PI * 2, (hash(i, 23.3) - 0.5) * 0.14);
      dummy.scale.setScalar(spot.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      branches.setMatrixAt(i, dummy.matrix);
      twigs.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);

      const vary = hash(i, 25.4);
      color.setHex(0x2c2220).offsetHSL(0, 0, (vary - 0.5) * 0.04);
      trunks.setColorAt(i, color);
      branches.setColorAt(i, color);
      twigs.setColorAt(i, color);
      color.setHex(vary > 0.5 ? 0x52312a : 0x3b2624).offsetHSL(0, 0, (vary - 0.5) * 0.06);
      crowns.setColorAt(i, color);
    });
    trunks.computeBoundingSphere();
    branches.computeBoundingSphere();
    twigs.computeBoundingSphere();
    crowns.computeBoundingSphere();
    envGroup.add(trunks, branches, twigs, crowns);
    registerSpeciesTrees(deads, [trunks, branches, twigs, crowns], 1.15);
  }

  // 5d. Species 4: Ember-Crowned Volcanic Dire Trees
  if (embers.length > 0) {
    const tGeo = new THREE.CylinderGeometry(0.28, 0.58, 3.8, 6);
    tGeo.translate(0, 1.9, 0);
    const e1Geo = new THREE.DodecahedronGeometry(1.95, 0);
    e1Geo.scale(1.12, 0.8, 1.12);
    e1Geo.translate(0, 4.4, 0);
    const e2Geo = new THREE.DodecahedronGeometry(1.3, 0);
    e2Geo.translate(0.65, 5.2, -0.4);

    const trunks = new THREE.InstancedMesh(tGeo, barkMat, embers.length);
    const c1 = new THREE.InstancedMesh(e1Geo, emberLeafMat, embers.length);
    const c2 = new THREE.InstancedMesh(e2Geo, emberLeafMat, embers.length);
    trunks.castShadow = true;
    c1.castShadow = true;

    embers.forEach((spot, i) => {
      const y = groundHeightAt(spot.x, spot.z) - 0.25;
      dummy.position.set(spot.x, y, spot.z);
      dummy.rotation.set(0, hash(i, 31.1) * Math.PI * 2, (hash(i, 33.3) - 0.5) * 0.09);
      dummy.scale.setScalar(spot.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      c1.setMatrixAt(i, dummy.matrix);
      c2.setMatrixAt(i, dummy.matrix);

      const vary = hash(i, 35.7);
      color.setHex(0x211919).offsetHSL(0, 0, (vary - 0.5) * 0.03);
      trunks.setColorAt(i, color);
      color.setHex(vary > 0.5 ? 0x7c2d12 : 0x5c2419).offsetHSL(0, 0, (vary - 0.5) * 0.05);
      c1.setColorAt(i, color);
      color.setHex(vary > 0.45 ? 0xc2410c : 0x991b1b).offsetHSL(0, 0, 0.04);
      c2.setColorAt(i, color);
    });
    trunks.computeBoundingSphere();
    c1.computeBoundingSphere();
    c2.computeBoundingSphere();
    envGroup.add(trunks, c1, c2);
    registerSpeciesTrees(embers, [trunks, c1, c2], 1.2);
  }

  // 5e. Cut Tree Stumps InstancedMesh (shown dynamically when trees are chopped or blasted!)
  const stumpGeo = new THREE.CylinderGeometry(0.46, 0.68, 0.72, 7);
  stumpGeo.translate(0, 0.34, 0);
  const stumpMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.02 });
  const stumpMesh = new THREE.InstancedMesh(stumpGeo, stumpMat, Math.max(1, interactiveTrees.length));
  stumpMesh.castShadow = true;
  stumpMesh.receiveShadow = true;
  stumpMesh.frustumCulled = false;
  interactiveTrees.forEach((tr) => {
    stumpMesh.setMatrixAt(tr.stumpIdx, tr.stumpMatrix);
    color.setHex(tr.isRad ? 0x9c7448 : 0x3b2c26);
    stumpMesh.setColorAt(tr.stumpIdx, color);
  });
  stumpMesh.instanceMatrix.needsUpdate = true;
  if (stumpMesh.instanceColor) stumpMesh.instanceColor.needsUpdate = true;
  envGroup.add(stumpMesh);

  // 6. Undergrowth: Bushes/Ferns, Tall Reeds & Glowing Biome Flora (mushrooms / magma crystals)
  const bushGeo = new THREE.DodecahedronGeometry(0.95, 0);
  bushGeo.scale(1.3, 0.68, 1.15);
  const bushCount = 520;
  const bushes = new THREE.InstancedMesh(bushGeo, leafMat, bushCount);
  bushes.receiveShadow = true;
  for (let i = 0; i < bushCount; i++) {
    const t = treeSpots[(i * 7) % Math.max(1, treeSpots.length)];
    const a = hash(i, 41.2) * Math.PI * 2;
    const dist = 2.2 + hash(i, 42.7) * 3.6;
    const x = (t ? t.x : 0) + Math.cos(a) * dist;
    const z = (t ? t.z : 0) + Math.sin(a) * dist;
    const y = groundHeightAt(x, z);
    dummy.position.set(x, y + 0.15, z);
    dummy.rotation.set(0, a, 0);
    dummy.scale.setScalar(0.65 + hash(i, 43.3) * 0.9);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
    const isRad = x - z < 0;
    color.setHex(isRad ? (i % 3 === 0 ? 0x4d7c2f : 0x2f6833) : 0x3b2a26).offsetHSL(0, 0, (hash(i, 44.1) - 0.5) * 0.08);
    bushes.setColorAt(i, color);
  }
  bushes.computeBoundingSphere();
  envGroup.add(bushes);

  // Riverbank reeds / grass tufts
  const reedGeo = new THREE.ConeGeometry(0.28, 1.55, 4);
  reedGeo.translate(0, 0.72, 0);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
  const reeds = new THREE.InstancedMesh(reedGeo, reedMat, 240);
  let reedIdx = 0;
  for (let i = 0; i < 320 && reedIdx < 240; i++) {
    const t = -148 + hash(i, 51.1) * 296;
    const side = i % 2 === 0 ? 1 : -1;
    const off = 10.6 + hash(i, 52.3) * 3.8;
    const x = t + side * off * 0.707;
    const z = t - side * off * 0.707;
    if (Math.abs(x + z) / Math.SQRT2 < 12) continue;
    if (Math.abs(x) > 122 && Math.abs(z) > 122) continue;
    const y = groundHeightAt(x, z);
    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set((hash(i, 53.1) - 0.5) * 0.25, hash(i, 54.4) * Math.PI * 2, (hash(i, 55.2) - 0.5) * 0.25);
    dummy.scale.set(0.85 + hash(i, 56.1) * 0.65, 0.75 + hash(i, 57.3) * 0.95, 0.85);
    dummy.updateMatrix();
    reeds.setMatrixAt(reedIdx, dummy.matrix);
    color.setHex(x - z < 0 ? 0x65a30d : 0x713f12).offsetHSL(0, 0, (hash(i, 58.1) - 0.5) * 0.08);
    reeds.setColorAt(reedIdx, color);
    reedIdx++;
  }
  reeds.count = reedIdx;
  reeds.computeBoundingSphere();
  envGroup.add(reeds);

  // Glowing jungle mushrooms (Radiant) & ember magma shards (Dire)
  const glowFloraGeo = new THREE.OctahedronGeometry(0.38, 0);
  glowFloraGeo.scale(1.0, 1.45, 1.0);
  const glowFloraMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x147052,
    emissiveIntensity: 0.28,
    roughness: 0.45,
  });
  const radFloraCount = 60;
  const dirFloraCount = 60;
  const radFlora = new THREE.InstancedMesh(glowFloraGeo, glowFloraMat, radFloraCount);
  const dirFloraMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x8a3a14,
    emissiveIntensity: 0.32,
    roughness: 0.45,
  });
  const dirFlora = new THREE.InstancedMesh(glowFloraGeo, dirFloraMat, dirFloraCount);
  let rfi = 0;
  let dfi = 0;
  for (let i = 0; i < treeSpots.length && (rfi < radFloraCount || dfi < dirFloraCount); i += 5) {
    const sp = treeSpots[i];
    if (Math.max(Math.abs(sp.x), Math.abs(sp.z)) > MAP_HALF - 8) continue;
    const x = sp.x + (hash(i, 61.1) - 0.5) * 4.5;
    const z = sp.z + (hash(i, 62.2) - 0.5) * 4.5;
    const y = groundHeightAt(x, z);
    dummy.position.set(x, y + 0.35, z);
    dummy.rotation.set(0, hash(i, 63.3) * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + hash(i, 64.4) * 0.9);
    dummy.updateMatrix();
    if (sp.isRad && rfi < radFloraCount) {
      radFlora.setMatrixAt(rfi, dummy.matrix);
      color.setHex(rfi % 2 === 0 ? 0x6ee7b7 : 0x38bdf8);
      radFlora.setColorAt(rfi, color);
      rfi++;
    } else if (!sp.isRad && dfi < dirFloraCount) {
      dirFlora.setMatrixAt(dfi, dummy.matrix);
      color.setHex(dfi % 2 === 0 ? 0xfb923c : 0xfacc15);
      dirFlora.setColorAt(dfi, color);
      dfi++;
    }
  }
  radFlora.count = rfi;
  dirFlora.count = dfi;
  radFlora.computeBoundingSphere();
  dirFlora.computeBoundingSphere();
  envGroup.add(radFlora, dirFlora);

  // 7. Dramatic Cliff Ledges ringing every high-ground plateau + River canyon boulders
  const rockGeo = new THREE.DodecahedronGeometry(1.55, 0);
  rockGeo.scale(1.28, 0.82, 1.05);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.06 });

  const rockSpots: { x: number; z: number; sx: number; sy: number; sz: number; isRad: boolean }[] = [];

  // Ring every plateau edge with craggy stone cliff slabs!
  for (const plat of HIGH_GROUND_PLATEAUS) {
    const slabCount = 16;
    for (let k = 0; k < slabCount; k++) {
      const a = (k / slabCount) * Math.PI * 2 + hash(k, plat.x) * 0.25;
      const dist = plat.radius * (0.86 + hash(k, plat.z) * 0.22);
      const x = plat.x + Math.cos(a) * dist;
      const z = plat.z + Math.sin(a) * dist;
      rockSpots.push({
        x,
        z,
        sx: 1.55 + hash(k, 71.1) * 0.9,
        sy: 1.35 + hash(k, 72.2) * 0.95,
        sz: 1.35 + hash(k, 73.3) * 0.8,
        isRad: plat.side === 'radiant',
      });
    }
  }

  // River canyon rocks
  for (let i = 0; i < 240; i++) {
    const t = -144 + (i / 240) * 288;
    const side = i % 2 === 0 ? 1 : -1;
    const off = 11.4 + ((i * 19) % 10) * 0.52;
    const x = t + side * off * 0.707;
    const z = t - side * off * 0.707;
    if (Math.abs(x + z) / Math.SQRT2 < 12.8) continue;
    if (Math.abs(x) > 122 && Math.abs(z) > 122) continue;
    const s = 0.88 + ((i * 23) % 10) * 0.16;
    rockSpots.push({ x, z, sx: s, sy: s * 0.85, sz: s, isRad: x - z < 0 });
  }

  // Dramatic outer cliff boulders framing the mountain foothills
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const rad = MAP_HALF + 8 + hash(i, 81.2) * 22;
    const x = Math.cos(a) * rad * 1.18;
    const z = Math.sin(a) * rad * 1.18;
    const s = 2.6 + hash(i, 82.4) * 2.4;
    rockSpots.push({ x, z, sx: s, sy: s * 1.25, sz: s, isRad: x - z < 0 });
  }

  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  rockSpots.forEach((r, i) => {
    const y = groundHeightAt(r.x, r.z);
    dummy.position.set(r.x, y + r.sy * 0.15, r.z);
    dummy.rotation.set(hash(i, 91.1) * 0.4, hash(i, 92.2) * Math.PI * 2, hash(i, 93.3) * 0.3);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    color.setHex(r.isRad ? 0x737d6e : 0x4b403f).offsetHSL(0, 0, ((i % 7) - 3) * 0.025);
    rocks.setColorAt(i, color);
  });
  rocks.computeBoundingSphere();
  envGroup.add(rocks);

  // 8. Stone totems/braziers around each neutral camp clearing edge
  const totemStoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88, metalness: 0.1 });
  const totemGlowMat = new THREE.MeshStandardMaterial({
    color: 0xd49a38,
    emissive: 0xa66516,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  for (const camp of NEUTRAL_CAMPS) {
    const cg = new THREE.Group();
    const cy = groundHeightAt(camp.pos.x, camp.pos.z);
    cg.position.set(camp.pos.x, cy, camp.pos.z);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(camp.clearingRadius * 0.62, camp.clearingRadius * 0.66, 28),
      new THREE.MeshBasicMaterial({
        color: camp.hex,
        transparent: true,
        opacity: camp.tier === 'ancient' ? 0.36 : 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.07;
    cg.add(ring);

    const markerCount = camp.tier === 'ancient' ? 3 : 2;
    for (let m = 0; m < markerCount; m++) {
      const a = (m / markerCount) * Math.PI * 2 + 0.6;
      const rx = Math.cos(a) * (camp.clearingRadius * 0.72);
      const rz = Math.sin(a) * (camp.clearingRadius * 0.72);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.38, camp.tier === 'ancient' ? 1.9 : 1.25, 6),
        totemStoneMat,
      );
      pillar.position.set(rx, camp.tier === 'ancient' ? 0.95 : 0.62, rz);
      pillar.castShadow = true;
      const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), totemGlowMat);
      ember.position.set(rx, camp.tier === 'ancient' ? 2.15 : 1.48, rz);
      cg.add(pillar, ember);
    }
    envGroup.add(cg);
  }

  // 9. Atmospheric Gradient Sky Dome (horizon mist blending smoothly into sunlit alpine zenith)
  const skyGeo = new THREE.SphereGeometry(420, 24, 14);
  const sPos = skyGeo.attributes.position as THREE.BufferAttribute;
  const sCol = new Float32Array(sPos.count * 3);
  for (let i = 0; i < sPos.count; i++) {
    const ny = Math.max(0, Math.min(1, (sPos.getY(i) + 40) / 360));
    // Horizon mist (#2c444f) -> twilight sky blue (#182b3a)
    sCol[i * 3] = 0.2 + (0.09 - 0.2) * ny;
    sCol[i * 3 + 1] = 0.31 + (0.16 - 0.31) * ny;
    sCol[i * 3 + 2] = 0.36 + (0.24 - 0.36) * ny;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const skyDome = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  envGroup.add(skyDome);

  // 10. Drifting Ambient Fireflies (Radiant emerald-gold) & Volcanic Embers (Dire orange)
  const pCount = 260;
  const pPositions = new Float32Array(pCount * 3);
  const pColors = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const x = (hash(i, 101.1) - 0.5) * 280;
    const z = (hash(i, 102.3) - 0.5) * 280;
    const y = groundHeightAt(x, z) + 1.2 + hash(i, 103.7) * 9.5;
    pPositions[i * 3] = x;
    pPositions[i * 3 + 1] = y;
    pPositions[i * 3 + 2] = z;
    if (x - z < 0) {
      color.setHex(i % 2 === 0 ? 0xfef08a : 0x6ee7b7);
    } else {
      color.setHex(i % 2 === 0 ? 0xfb923c : 0xfde047);
    }
    pColors[i * 3] = color.r;
    pColors[i * 3 + 1] = color.g;
    pColors[i * 3 + 2] = color.b;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.62,
    vertexColors: true,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const ambientPoints = new THREE.Points(pGeo, pMat);
  envGroup.add(ambientPoints);

  // 11. Handcrafted Dota 2 Map Landmarks: Roshan-style Ancient Pit, Lotus Sanctuary, Fallen Logs, Wildflowers & River Lily Pads
  const ruinStoneMat = new THREE.MeshStandardMaterial({
    map: textures.direObsidian,
    roughness: 0.85,
    metalness: 0.16,
  });
  const lotusStoneMat = new THREE.MeshStandardMaterial({
    map: textures.radiantStone,
    roughness: 0.72,
    metalness: 0.18,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe5be58,
    metalness: 0.86,
    roughness: 0.24,
  });
  const roshanGlowMat = new THREE.MeshStandardMaterial({
    color: 0xd98040,
    emissive: 0xb04b14,
    emissiveIntensity: 0.72,
    roughness: 0.32,
  });
  const lotusGlowMat = new THREE.MeshStandardMaterial({
    color: 0x5ab592,
    emissive: 0x137857,
    emissiveIntensity: 0.62,
    roughness: 0.32,
  });

  // 11a. Ancient Boss Pit / Ruined Arena (-42, -32)
  {
    const pitGroup = new THREE.Group();
    const px = -42;
    const pz = -32;
    const py = groundHeightAt(px, pz);
    pitGroup.position.set(px, py, pz);

    const floorRing = new THREE.Mesh(
      new THREE.CylinderGeometry(8.6, 9.2, 0.35, 16),
      ruinStoneMat,
    );
    floorRing.position.y = 0.06;
    floorRing.receiveShadow = true;
    pitGroup.add(floorRing);

    const runeCircle = new THREE.Mesh(
      new THREE.RingGeometry(4.6, 5.15, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    runeCircle.rotation.x = -Math.PI / 2;
    runeCircle.position.y = 0.28;
    pitGroup.add(runeCircle);

    // Horseshoe ring of jagged crag pillars opening toward the river
    for (let k = 0; k < 11; k++) {
      const a = 0.95 + (k / 10) * (Math.PI * 2 - 1.9);
      const rx = Math.cos(a) * 8.4;
      const rz = Math.sin(a) * 8.4;
      const h = 3.2 + hash(k, 121.3) * 2.8;
      const pillar = new THREE.Mesh(new THREE.ConeGeometry(1.45, h, 5), ruinStoneMat);
      pillar.position.set(rx, h * 0.46, rz);
      pillar.rotation.set((hash(k, 122) - 0.5) * 0.22, a, (hash(k, 123) - 0.5) * 0.22);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      pitGroup.add(pillar);
    }

    // Two flaming entry braziers framing the pit mouth
    [0.58, -0.58].forEach((offset) => {
      const bx = Math.cos(offset) * 7.8;
      const bz = Math.sin(offset) * 7.8;
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.85, 1.1), ruinStoneMat);
      ped.position.set(bx, 0.92, bz);
      ped.castShadow = true;
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), roshanGlowMat);
      flame.position.set(bx, 2.25, bz);
      pitGroup.add(ped, flame);
    });

    // Central carved altar monolith
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.8, 1.1, 6), ruinStoneMat);
    altar.position.y = 0.6;
    altar.castShadow = true;
    const idol = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), roshanGlowMat);
    idol.position.y = 2.05;
    pitGroup.add(altar, idol);

    envGroup.add(pitGroup);
  }

  // 11b. Lotus Sanctuary / Secret Shrine Pavilion (46, 36)
  {
    const shrineGroup = new THREE.Group();
    const sx = 46;
    const sz = 36;
    const sy = groundHeightAt(sx, sz);
    shrineGroup.position.set(sx, sy, sz);

    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 8.4, 0.42, 12), lotusStoneMat);
    terrace.position.y = 0.14;
    terrace.receiveShadow = true;
    shrineGroup.add(terrace);

    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 20),
      new THREE.MeshStandardMaterial({
        color: 0x135969,
        emissive: 0x0f544e,
        emissiveIntensity: 0.2,
        roughness: 0.38,
        metalness: 0.18,
      }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.38;
    shrineGroup.add(pool);

    // 4 arched sanctuary columns
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const cx = Math.cos(a) * 5.6;
      const cz = Math.sin(a) * 5.6;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 4.6, 8), lotusStoneMat);
      col.position.set(cx, 2.4, cz);
      col.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, 1.1), goldTrimMat);
      cap.position.set(cx, 4.82, cz);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), lotusGlowMat);
      lamp.position.set(cx, 5.42, cz);
      shrineGroup.add(col, cap, lamp);
    }

    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), lotusGlowMat);
    centerGem.position.y = 1.65;
    shrineGroup.add(centerGem);

    envGroup.add(shrineGroup);
  }

  // 11c. Fallen Mossy Logs & Broken Stone Ruin Columns scattered across the jungles
  {
    const logGeo = new THREE.CylinderGeometry(0.32, 0.38, 3.8, 6);
    logGeo.rotateZ(Math.PI / 2);
    const logMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 });
    const logCount = 120;
    const logs = new THREE.InstancedMesh(logGeo, logMat, logCount);
    logs.castShadow = true;
    logs.receiveShadow = true;
    let lIdx = 0;
    for (let i = 0; i < treeSpots.length && lIdx < logCount; i += 14) {
      const sp = treeSpots[i];
      if (Math.max(Math.abs(sp.x), Math.abs(sp.z)) > MAP_HALF - 6) continue;
      const a = hash(i, 131.2) * Math.PI * 2;
      const x = sp.x + Math.cos(a) * 2.1;
      const z = sp.z + Math.sin(a) * 2.1;
      const y = groundHeightAt(x, z);
      dummy.position.set(x, y + 0.16, z);
      dummy.rotation.set(0.06, a + 0.8, 0.08);
      dummy.scale.setScalar(0.8 + hash(i, 132.4) * 0.6);
      dummy.updateMatrix();
      logs.setMatrixAt(lIdx, dummy.matrix);
      color.setHex(sp.isRad ? 0x4b3826 : 0x2a201e).offsetHSL(0, 0, (hash(i, 133.1) - 0.5) * 0.06);
      logs.setColorAt(lIdx, color);
      lIdx++;
    }
    logs.count = lIdx;
    logs.computeBoundingSphere();
    envGroup.add(logs);
  }

  // 11d. Jungle Wildflower Clusters (Radiant) & Glowing Lava Embers (Dire)
  {
    const petalGeo = new THREE.DodecahedronGeometry(0.22, 0);
    petalGeo.scale(1.3, 0.55, 1.3);
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
    const fCount = 160;
    const flowers = new THREE.InstancedMesh(petalGeo, flowerMat, fCount);
    let fi = 0;
    for (let i = 0; i < treeSpots.length && fi < fCount; i += 9) {
      const sp = treeSpots[i];
      if (!sp.isRad || Math.max(Math.abs(sp.x), Math.abs(sp.z)) > MAP_HALF - 8) continue;
      const x = sp.x + (hash(i, 141.1) - 0.5) * 5.0;
      const z = sp.z + (hash(i, 142.2) - 0.5) * 5.0;
      const y = groundHeightAt(x, z);
      dummy.position.set(x, y + 0.14, z);
      dummy.rotation.set(0, hash(i, 143.3) * Math.PI * 2, 0);
      dummy.scale.setScalar(0.85 + hash(i, 144.4) * 0.75);
      dummy.updateMatrix();
      flowers.setMatrixAt(fi, dummy.matrix);
      const palette = [0xd4c682, 0xc77d9e, 0x7c9ec2, 0xc8ccc4];
      color.setHex(palette[fi % palette.length]);
      flowers.setColorAt(fi, color);
      fi++;
    }
    flowers.count = fi;
    flowers.computeBoundingSphere();
    envGroup.add(flowers);
  }

  // 11e. Floating River Lily Pads & Soft Lotus Blossoms
  {
    const padGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.06, 10);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1f5933, roughness: 0.78 });
    const padCount = 64;
    const pads = new THREE.InstancedMesh(padGeo, padMat, padCount);
    const blossomGeo = new THREE.OctahedronGeometry(0.24, 0);
    const blossomMat = new THREE.MeshStandardMaterial({
      color: 0xd18ca9,
      emissive: 0x9c3d6a,
      emissiveIntensity: 0.32,
      roughness: 0.45,
    });
    const blossoms = new THREE.InstancedMesh(blossomGeo, blossomMat, 22);
    let pi = 0;
    let bi = 0;
    for (let i = 0; i < 120 && pi < padCount; i++) {
      const t = -132 + hash(i, 151.1) * 264;
      const off = (hash(i, 152.2) - 0.5) * 14.0;
      const x = t + off * 0.707;
      const z = t - off * 0.707;
      if (Math.abs(x + z) / Math.SQRT2 < 12.5) continue;
      if (Math.abs(x) > 118 && Math.abs(z) > 118) continue;
      dummy.position.set(x, -0.63, z);
      dummy.rotation.set(0, hash(i, 153.3) * Math.PI * 2, 0);
      dummy.scale.setScalar(0.65 + hash(i, 154.4) * 0.75);
      dummy.updateMatrix();
      pads.setMatrixAt(pi, dummy.matrix);
      pi++;
      if (i % 3 === 0 && bi < 22) {
        dummy.position.set(x, -0.46, z);
        dummy.scale.setScalar(0.8 + hash(i, 155.5) * 0.45);
        dummy.updateMatrix();
        blossoms.setMatrixAt(bi, dummy.matrix);
        bi++;
      }
    }
    pads.count = pi;
    blossoms.count = bi;
    pads.computeBoundingSphere();
    blossoms.computeBoundingSphere();
    envGroup.add(pads, blossoms);
  }

  scene.add(envGroup);
  return { envGroup, water, ambientPoints, trees: interactiveTrees, stumpMesh };
}
