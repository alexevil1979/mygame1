import * as THREE from 'three';
import type { BossSpec } from '../data/worlds';
import type { UnitId } from '../data/units';

/**
 * Multi-part procedural articulated 3D instanced rigs.
 * Each rig consists of several sub-meshes (body, head/turret, weapon/shield, legs/wings)
 * so every unit class has a rich, distinct 3D silhouette rather than bare cubes.
 */
export interface InstancedRig {
  group: THREE.Group;
  parts: Array<{
    mesh: THREE.InstancedMesh;
    offset: THREE.Vector3;
    rotOffset?: THREE.Euler;
    animateRole?: 'bob' | 'legL' | 'legR' | 'turret' | 'rotor' | 'weapon' | 'shield';
  }>;
  maxCount: number;
}

const dummy = new THREE.Object3D();
const partMatrix = new THREE.Matrix4();
const subQuat = new THREE.Quaternion();
const subScale = new THREE.Vector3(1, 1, 1);
const subPos = new THREE.Vector3();

function makePart(
  geometry: THREE.BufferGeometry,
  color: number,
  maxCount: number,
  offset: [number, number, number],
  options: {
    metalness?: number;
    roughness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    rotOffset?: [number, number, number];
    animateRole?: InstancedRig['parts'][number]['animateRole'];
    castShadow?: boolean;
  } = {}
): InstancedRig['parts'][number] {
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: options.metalness ?? 0.35,
    roughness: options.roughness ?? 0.45,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
  });
  const mesh = new THREE.InstancedMesh(geometry, mat, maxCount);
  mesh.frustumCulled = false;
  mesh.castShadow = options.castShadow ?? false;
  mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return {
    mesh,
    offset: new THREE.Vector3(offset[0], offset[1], offset[2]),
    rotOffset: options.rotOffset ? new THREE.Euler(options.rotOffset[0], options.rotOffset[1], options.rotOffset[2]) : undefined,
    animateRole: options.animateRole,
  };
}

export function createUnitRig(unitId: UnitId, maxCount: number, castShadow = true): InstancedRig {
  const group = new THREE.Group();
  let parts: InstancedRig['parts'] = [];

  switch (unitId) {
    case 'infantry':
      parts = [
        makePart(new THREE.CapsuleGeometry(0.24, 0.38, 4, 8), 0x2563eb, maxCount, [0, 0.72, 0], { metalness: 0.25, castShadow }),
        makePart(new THREE.SphereGeometry(0.21, 10, 8), 0xfde68a, maxCount, [0, 1.18, 0], { roughness: 0.6 }),
        makePart(new THREE.CylinderGeometry(0.23, 0.26, 0.16, 10), 0x1d4ed8, maxCount, [0, 1.3, 0], { metalness: 0.45 }),
        makePart(new THREE.BoxGeometry(0.11, 0.11, 0.65), 0x1e293b, maxCount, [0.28, 0.78, -0.34], { metalness: 0.75, animateRole: 'weapon' }),
        makePart(new THREE.CapsuleGeometry(0.09, 0.24, 3, 6), 0x1e3a8a, maxCount, [-0.13, 0.24, 0], { animateRole: 'legL' }),
        makePart(new THREE.CapsuleGeometry(0.09, 0.24, 3, 6), 0x1e3a8a, maxCount, [0.13, 0.24, 0], { animateRole: 'legR' }),
      ];
      break;
    case 'marksman':
      parts = [
        makePart(new THREE.CapsuleGeometry(0.21, 0.42, 4, 8), 0x0284c7, maxCount, [0, 0.74, 0], { castShadow }),
        makePart(new THREE.SphereGeometry(0.19, 10, 8), 0xe2e8f0, maxCount, [0, 1.2, 0]),
        makePart(new THREE.BoxGeometry(0.28, 0.08, 0.14), 0x38bdf8, maxCount, [0, 1.22, -0.17], { emissive: 0x0ea5e9, emissiveIntensity: 0.8 }),
        makePart(new THREE.CylinderGeometry(0.04, 0.045, 1.05, 6), 0x0f172a, maxCount, [0.24, 0.86, -0.48], { rotOffset: [Math.PI / 2, 0, 0], metalness: 0.85, animateRole: 'weapon' }),
        makePart(new THREE.CapsuleGeometry(0.08, 0.26, 3, 6), 0x0369a1, maxCount, [-0.12, 0.25, 0], { animateRole: 'legL' }),
        makePart(new THREE.CapsuleGeometry(0.08, 0.26, 3, 6), 0x0369a1, maxCount, [0.12, 0.25, 0], { animateRole: 'legR' }),
      ];
      break;
    case 'vanguard':
      parts = [
        makePart(new THREE.CylinderGeometry(0.29, 0.24, 0.72, 8), 0x0891b2, maxCount, [0, 0.74, 0], { metalness: 0.55, castShadow }),
        makePart(new THREE.SphereGeometry(0.22, 10, 8), 0x164e63, maxCount, [0, 1.26, 0], { metalness: 0.6 }),
        makePart(new THREE.BoxGeometry(0.76, 0.92, 0.12), 0x22d3ee, maxCount, [0, 0.74, -0.44], { emissive: 0x06b6d4, emissiveIntensity: 0.55, animateRole: 'shield' }),
        makePart(new THREE.CapsuleGeometry(0.11, 0.24, 3, 6), 0x0e7490, maxCount, [-0.16, 0.24, 0], { animateRole: 'legL' }),
        makePart(new THREE.CapsuleGeometry(0.11, 0.24, 3, 6), 0x0e7490, maxCount, [0.16, 0.24, 0], { animateRole: 'legR' }),
      ];
      break;
    case 'tank':
      parts = [
        makePart(new THREE.BoxGeometry(1.18, 0.48, 1.56), 0x1d4ed8, maxCount, [0, 0.48, 0], { metalness: 0.65, roughness: 0.35, castShadow }),
        makePart(new THREE.BoxGeometry(0.28, 0.36, 1.72), 0x1e293b, maxCount, [-0.62, 0.22, 0], { roughness: 0.8 }),
        makePart(new THREE.BoxGeometry(0.28, 0.36, 1.72), 0x1e293b, maxCount, [0.62, 0.22, 0], { roughness: 0.8 }),
        makePart(new THREE.CylinderGeometry(0.45, 0.5, 0.34, 8), 0x1e40af, maxCount, [0, 0.88, 0.05], { metalness: 0.7, animateRole: 'turret' }),
        makePart(new THREE.CylinderGeometry(0.09, 0.11, 1.38, 8), 0xfacc15, maxCount, [0, 0.92, -0.78], { rotOffset: [Math.PI / 2, 0, 0], metalness: 0.7, animateRole: 'weapon' }),
      ];
      break;
    case 'artillery':
      parts = [
        makePart(new THREE.BoxGeometry(1.06, 0.42, 1.38), 0x4f46e5, maxCount, [0, 0.42, 0], { metalness: 0.6, castShadow }),
        makePart(new THREE.BoxGeometry(0.24, 0.32, 1.5), 0x1f2937, maxCount, [-0.56, 0.2, 0]),
        makePart(new THREE.BoxGeometry(0.24, 0.32, 1.5), 0x1f2937, maxCount, [0.56, 0.2, 0]),
        makePart(new THREE.CylinderGeometry(0.36, 0.4, 0.34, 8), 0x3730a3, maxCount, [0, 0.76, 0.12]),
        makePart(new THREE.CylinderGeometry(0.13, 0.17, 1.48, 8), 0xf97316, maxCount, [0, 1.15, -0.45], { rotOffset: [Math.PI / 3.4, 0, 0], metalness: 0.65, animateRole: 'weapon' }),
      ];
      break;
    case 'rocketeer':
      parts = [
        makePart(new THREE.BoxGeometry(0.98, 0.42, 1.34), 0x7c3aed, maxCount, [0, 0.44, 0], { metalness: 0.6, castShadow }),
        makePart(new THREE.BoxGeometry(0.22, 0.3, 1.42), 0x111827, maxCount, [-0.54, 0.2, 0]),
        makePart(new THREE.BoxGeometry(0.22, 0.3, 1.42), 0x111827, maxCount, [0.54, 0.2, 0]),
        makePart(new THREE.BoxGeometry(0.86, 0.48, 0.72), 0x4c1d95, maxCount, [0, 0.92, 0.05], { rotOffset: [0.35, 0, 0], animateRole: 'turret' }),
        makePart(new THREE.SphereGeometry(0.13, 8, 6), 0xf43f5e, maxCount, [-0.22, 1.04, -0.35], { emissive: 0xf43f5e, emissiveIntensity: 0.7 }),
        makePart(new THREE.SphereGeometry(0.13, 8, 6), 0xf43f5e, maxCount, [0.22, 1.04, -0.35], { emissive: 0xf43f5e, emissiveIntensity: 0.7 }),
      ];
      break;
    case 'mech':
      parts = [
        makePart(new THREE.BoxGeometry(0.96, 0.94, 0.74), 0x0f766e, maxCount, [0, 1.38, 0], { metalness: 0.75, roughness: 0.3, castShadow }),
        makePart(new THREE.BoxGeometry(0.56, 0.18, 0.14), 0x5eead4, maxCount, [0, 1.56, -0.4], { emissive: 0x2dd4bf, emissiveIntensity: 1.0 }),
        makePart(new THREE.BoxGeometry(0.32, 0.38, 1.08), 0x1e293b, maxCount, [-0.66, 1.32, -0.32], { metalness: 0.85, animateRole: 'weapon' }),
        makePart(new THREE.BoxGeometry(0.32, 0.38, 1.08), 0x1e293b, maxCount, [0.66, 1.32, -0.32], { metalness: 0.85, animateRole: 'weapon' }),
        makePart(new THREE.BoxGeometry(0.34, 0.86, 0.42), 0x115e59, maxCount, [-0.34, 0.48, 0], { metalness: 0.65, animateRole: 'legL' }),
        makePart(new THREE.BoxGeometry(0.34, 0.86, 0.42), 0x115e59, maxCount, [0.34, 0.48, 0], { metalness: 0.65, animateRole: 'legR' }),
      ];
      break;
    case 'airsupport':
      parts = [
        makePart(new THREE.ConeGeometry(0.45, 1.4, 6), 0x0ea5e9, maxCount, [0, 3.6, 0], { rotOffset: [-Math.PI / 2, 0, 0], metalness: 0.7, castShadow: false }),
        makePart(new THREE.BoxGeometry(1.85, 0.12, 0.5), 0x38bdf8, maxCount, [0, 3.6, 0.08], { metalness: 0.6 }),
        makePart(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 6), 0xfef08a, maxCount, [0, 3.92, 0], { emissive: 0xfacc15, emissiveIntensity: 0.5, animateRole: 'rotor' }),
        makePart(new THREE.SphereGeometry(0.24, 8, 6), 0xe0f2fe, maxCount, [0, 3.74, -0.3], { emissive: 0x38bdf8, emissiveIntensity: 0.7 }),
      ];
      break;
  }

  for (const p of parts) {
    group.add(p.mesh);
  }
  return { group, parts, maxCount };
}

export function createEnemyRig(kind: 'grunt' | 'brute' | 'shooter' | 'tank', primary: number, accent: number, maxCount: number): InstancedRig {
  const group = new THREE.Group();
  let parts: InstancedRig['parts'] = [];

  if (kind === 'tank') {
    parts = [
      makePart(new THREE.BoxGeometry(1.22, 0.52, 1.62), primary, maxCount, [0, 0.5, 0], { metalness: 0.65 }),
      makePart(new THREE.CylinderGeometry(0.46, 0.52, 0.36, 8), 0x1f2937, maxCount, [0, 0.92, 0]),
      makePart(new THREE.CylinderGeometry(0.1, 0.12, 1.4, 8), accent, maxCount, [0, 0.95, 0.72], { rotOffset: [Math.PI / 2, 0, 0] }),
    ];
  } else if (kind === 'brute') {
    parts = [
      makePart(new THREE.CylinderGeometry(0.44, 0.36, 1.05, 8), primary, maxCount, [0, 0.95, 0], { metalness: 0.45 }),
      makePart(new THREE.SphereGeometry(0.32, 10, 8), 0x1e293b, maxCount, [0, 1.68, 0]),
      makePart(new THREE.ConeGeometry(0.14, 0.42, 6), accent, maxCount, [-0.26, 1.92, 0], { rotOffset: [0, 0, 0.3] }),
      makePart(new THREE.ConeGeometry(0.14, 0.42, 6), accent, maxCount, [0.26, 1.92, 0], { rotOffset: [0, 0, -0.3] }),
      makePart(new THREE.CapsuleGeometry(0.15, 0.32, 3, 6), 0x334155, maxCount, [-0.22, 0.32, 0], { animateRole: 'legL' }),
      makePart(new THREE.CapsuleGeometry(0.15, 0.32, 3, 6), 0x334155, maxCount, [0.22, 0.32, 0], { animateRole: 'legR' }),
    ];
  } else if (kind === 'shooter') {
    parts = [
      makePart(new THREE.CapsuleGeometry(0.24, 0.4, 4, 8), primary, maxCount, [0, 0.76, 0]),
      makePart(new THREE.SphereGeometry(0.21, 8, 8), 0x0f172a, maxCount, [0, 1.24, 0]),
      makePart(new THREE.BoxGeometry(0.28, 0.1, 0.14), accent, maxCount, [0, 1.26, 0.16], { emissive: accent, emissiveIntensity: 0.8 }),
      makePart(new THREE.BoxGeometry(0.12, 0.12, 0.72), 0x111827, maxCount, [-0.26, 0.8, 0.36], { animateRole: 'weapon' }),
    ];
  } else {
    parts = [
      makePart(new THREE.CapsuleGeometry(0.26, 0.38, 4, 8), primary, maxCount, [0, 0.72, 0]),
      makePart(new THREE.SphereGeometry(0.22, 8, 8), accent, maxCount, [0, 1.18, 0]),
      makePart(new THREE.BoxGeometry(0.32, 0.08, 0.12), 0x0f172a, maxCount, [0, 1.2, 0.18]),
      makePart(new THREE.CapsuleGeometry(0.1, 0.24, 3, 6), 0x1f2937, maxCount, [-0.14, 0.24, 0], { animateRole: 'legL' }),
      makePart(new THREE.CapsuleGeometry(0.1, 0.24, 3, 6), 0x1f2937, maxCount, [0.14, 0.24, 0], { animateRole: 'legR' }),
    ];
  }

  for (const p of parts) {
    group.add(p.mesh);
  }
  return { group, parts, maxCount };
}

export function setRigInstance(
  rig: InstancedRig,
  index: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number,
  animPhase: number,
  recoil = 0
): void {
  if (index < 0 || index >= rig.maxCount) return;

  const bob = Math.abs(Math.sin(animPhase)) * 0.1;
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, yaw, 0);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();

  for (const part of rig.parts) {
    subPos.copy(part.offset);
    subQuat.identity();
    if (part.rotOffset) subQuat.setFromEuler(part.rotOffset);

    if (part.animateRole === 'legL') {
      const swing = Math.sin(animPhase) * 0.45;
      subPos.z += Math.sin(animPhase) * 0.16;
      const e = new THREE.Euler(swing, 0, 0);
      subQuat.multiply(new THREE.Quaternion().setFromEuler(e));
    } else if (part.animateRole === 'legR') {
      const swing = -Math.sin(animPhase) * 0.45;
      subPos.z -= Math.sin(animPhase) * 0.16;
      const e = new THREE.Euler(swing, 0, 0);
      subQuat.multiply(new THREE.Quaternion().setFromEuler(e));
    } else if (part.animateRole === 'weapon') {
      subPos.z += recoil * 0.24;
      subPos.y += bob * 0.5;
    } else if (part.animateRole === 'rotor') {
      const e = new THREE.Euler(0, animPhase * 3.8, 0);
      subQuat.multiply(new THREE.Quaternion().setFromEuler(e));
    } else {
      subPos.y += bob;
    }

    partMatrix.compose(subPos, subQuat, subScale);
    partMatrix.premultiply(dummy.matrix);
    part.mesh.setMatrixAt(index, partMatrix);
  }
}

export function finalizeRig(rig: InstancedRig, activeCount: number): void {
  const clamped = Math.max(0, Math.min(rig.maxCount, activeCount));
  for (const part of rig.parts) {
    part.mesh.count = clamped;
    part.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function disposeRig(rig: InstancedRig): void {
  for (const part of rig.parts) {
    part.mesh.geometry.dispose();
    (part.mesh.material as THREE.Material).dispose();
  }
}

export interface BossMeshRig {
  root: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  core: THREE.Mesh;
  shieldDome: THREE.Mesh;
}

export function createBossMesh(spec: BossSpec): BossMeshRig {
  const root = new THREE.Group();
  const s = spec.scale;

  const primaryMat = new THREE.MeshStandardMaterial({
    color: spec.primaryColor,
    metalness: 0.65,
    roughness: 0.3,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: spec.secondaryColor,
    metalness: 0.5,
    roughness: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    emissive: spec.accentColor,
    emissiveIntensity: 0.9,
    metalness: 0.4,
    roughness: 0.2,
  });

  // Legs / pedestal
  const legGeo = new THREE.BoxGeometry(0.45 * s, 0.9 * s, 0.55 * s);
  const legL = new THREE.Mesh(legGeo, primaryMat);
  legL.position.set(-0.42 * s, 0.45 * s, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, primaryMat);
  legR.position.set(0.42 * s, 0.45 * s, 0);
  legR.castShadow = true;
  root.add(legL, legR);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.45 * s, 1.15 * s, 0.95 * s), primaryMat);
  torso.position.set(0, 1.42 * s, 0);
  torso.castShadow = true;
  root.add(torso);

  // Shoulder pauldrons
  const pauldronGeo = new THREE.DodecahedronGeometry(0.42 * s, 0);
  const pL = new THREE.Mesh(pauldronGeo, secondaryMat);
  pL.position.set(-0.92 * s, 1.88 * s, 0);
  const pR = new THREE.Mesh(pauldronGeo, secondaryMat);
  pR.position.set(0.92 * s, 1.88 * s, 0);
  root.add(pL, pR);

  // Glowing reactor core
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 * s, 1), accentMat);
  core.position.set(0, 1.48 * s, 0.5 * s);
  root.add(core);

  // Head / crown tailored to archetype
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.68 * s, 0.56 * s, 0.62 * s), secondaryMat);
  head.position.set(0, 2.28 * s, 0.08 * s);
  head.castShadow = true;
  root.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.16 * s, 0.12 * s), accentMat);
  visor.position.set(0, 2.3 * s, 0.38 * s);
  root.add(visor);

  // Archetype crest / horns / wings
  if (spec.archetype === 'knight' || spec.archetype === 'colossus' || spec.archetype === 'magma_overlord') {
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.45 * s, 0.55 * s, 5), accentMat);
    crown.position.set(0, 2.75 * s, 0.08 * s);
    root.add(crown);
  } else if (spec.archetype === 'dreadnought' || spec.archetype === 'omega_titan' || spec.archetype === 'cyber_titan') {
    const wingGeo = new THREE.BoxGeometry(1.5 * s, 0.62 * s, 0.14 * s);
    const wL = new THREE.Mesh(wingGeo, secondaryMat);
    wL.position.set(-1.35 * s, 1.95 * s, -0.35 * s);
    wL.rotation.z = 0.32;
    const wR = new THREE.Mesh(wingGeo, secondaryMat);
    wR.position.set(1.35 * s, 1.95 * s, -0.35 * s);
    wR.rotation.z = -0.32;
    root.add(wL, wR);
  } else {
    const hornGeo = new THREE.ConeGeometry(0.16 * s, 0.72 * s, 6);
    const hL = new THREE.Mesh(hornGeo, accentMat);
    hL.position.set(-0.38 * s, 2.68 * s, 0.05 * s);
    hL.rotation.z = 0.42;
    const hR = new THREE.Mesh(hornGeo, accentMat);
    hR.position.set(0.38 * s, 2.68 * s, 0.05 * s);
    hR.rotation.z = -0.42;
    root.add(hL, hR);
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.98 * s, 1.55 * s, 0);
  const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 1.1 * s, 0.42 * s), primaryMat);
  armMeshL.position.y = -0.38 * s;
  const cannonL = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.16 * s, 0.9 * s, 8), secondaryMat);
  cannonL.rotation.x = Math.PI / 2;
  cannonL.position.set(0, -0.58 * s, 0.45 * s);
  leftArm.add(armMeshL, cannonL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.98 * s, 1.55 * s, 0);
  const armMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 1.1 * s, 0.42 * s), primaryMat);
  armMeshR.position.y = -0.38 * s;
  const cannonR = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.16 * s, 0.9 * s, 8), secondaryMat);
  cannonR.rotation.x = Math.PI / 2;
  cannonR.position.set(0, -0.58 * s, 0.45 * s);
  rightArm.add(armMeshR, cannonR);
  root.add(leftArm, rightArm);

  // Phase 2 armor shield dome
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.95 * s, 20, 16),
    new THREE.MeshBasicMaterial({
      color: spec.accentColor,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
    })
  );
  shieldDome.position.set(0, 1.45 * s, 0);
  root.add(shieldDome);

  return { root, leftArm, rightArm, core, shieldDome };
}
