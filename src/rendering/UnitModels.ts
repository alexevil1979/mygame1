import * as THREE from 'three';
import type { BossSpec } from '../data/worlds';
import type { UnitId } from '../data/units';
import { createShadowBlobTexture } from './ProceduralTextures';

/**
 * Glossy, chunky, mobile-heroic multi-part articulated 3D instanced rigs.
 * Every unit includes a soft ground contact shadow blob and articulated limbs
 * for lively running, shooting, and flying animations.
 */
export interface InstancedRig {
  group: THREE.Group;
  parts: Array<{
    mesh: THREE.InstancedMesh;
    offset: THREE.Vector3;
    rotOffset?: THREE.Euler;
    animateRole?: 'bob' | 'legL' | 'legR' | 'armL' | 'armR' | 'turret' | 'rotor' | 'tailRotor' | 'weapon' | 'shield' | 'shadow';
  }>;
  maxCount: number;
}

const dummy = new THREE.Object3D();
const partMatrix = new THREE.Matrix4();
const subQuat = new THREE.Quaternion();
const subScale = new THREE.Vector3(1, 1, 1);
const subPos = new THREE.Vector3();

let sharedShadowGeo: THREE.PlaneGeometry | null = null;
let sharedShadowMat: THREE.MeshBasicMaterial | null = null;

function makeShadowPart(maxCount: number, radius = 0.56): InstancedRig['parts'][number] {
  if (!sharedShadowGeo) {
    sharedShadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
    sharedShadowGeo.rotateX(-Math.PI / 2);
  }
  if (!sharedShadowMat) {
    sharedShadowMat = new THREE.MeshBasicMaterial({
      map: createShadowBlobTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
  }
  const mesh = new THREE.InstancedMesh(sharedShadowGeo, sharedShadowMat, maxCount);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.sharedGeometry = true;
  mesh.userData.sharedMaterial = true;
  return {
    mesh,
    offset: new THREE.Vector3(0, 0.03, 0),
    animateRole: 'shadow',
  };
  void radius;
}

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
    envMapIntensity?: number;
  } = {}
): InstancedRig['parts'][number] {
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: options.metalness ?? 0.1,
    roughness: options.roughness ?? 0.34,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    envMapIntensity: options.envMapIntensity ?? 0.42,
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

  // Rich, deeply saturated royal cerulean blue palette matching reference crowd runners
  const bodyBlue = 0x0066ee;
  const trimBlue = 0x003ba8;
  const helmetBlue = 0x0d7dff;
  const skin = 0x2589ff;

  switch (unitId) {
    case 'infantry':
      parts = [
        makeShadowPart(maxCount),
        // Chunky rounded heroic torso
        makePart(new THREE.CapsuleGeometry(0.27, 0.34, 6, 12), bodyBlue, maxCount, [0, 0.72, 0], { roughness: 0.24, metalness: 0.16, castShadow }),
        // Smooth head + sculpted helmet + rim
        makePart(new THREE.SphereGeometry(0.24, 12, 10), skin, maxCount, [0, 1.24, 0], { roughness: 0.26 }),
        makePart(new THREE.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), helmetBlue, maxCount, [0, 1.27, 0], { roughness: 0.22, metalness: 0.28 }),
        // Shoulder pads for strong silhouette
        makePart(new THREE.SphereGeometry(0.14, 8, 8), trimBlue, maxCount, [-0.29, 0.92, 0], { roughness: 0.25 }),
        makePart(new THREE.SphereGeometry(0.14, 8, 8), trimBlue, maxCount, [0.29, 0.92, 0], { roughness: 0.25 }),
        // Articulated arms
        makePart(new THREE.CapsuleGeometry(0.09, 0.26, 4, 8), bodyBlue, maxCount, [-0.31, 0.68, 0], { animateRole: 'armL' }),
        makePart(new THREE.CapsuleGeometry(0.09, 0.26, 4, 8), bodyBlue, maxCount, [0.31, 0.68, -0.06], { animateRole: 'armR' }),
        // Compact glossy blaster
        makePart(new THREE.BoxGeometry(0.12, 0.14, 0.58), 0x1e293b, maxCount, [0.32, 0.76, -0.34], { metalness: 0.72, roughness: 0.25, animateRole: 'weapon' }),
        // Striding legs
        makePart(new THREE.CapsuleGeometry(0.11, 0.24, 4, 8), trimBlue, maxCount, [-0.14, 0.25, 0], { animateRole: 'legL' }),
        makePart(new THREE.CapsuleGeometry(0.11, 0.24, 4, 8), trimBlue, maxCount, [0.14, 0.25, 0], { animateRole: 'legR' }),
      ];
      break;
    case 'marksman':
      parts = [
        makeShadowPart(maxCount),
        makePart(new THREE.CapsuleGeometry(0.24, 0.38, 6, 12), 0x0ea5e9, maxCount, [0, 0.74, 0], { roughness: 0.25, castShadow }),
        makePart(new THREE.SphereGeometry(0.22, 12, 10), 0x7dd3fc, maxCount, [0, 1.24, 0]),
        makePart(new THREE.BoxGeometry(0.32, 0.09, 0.14), 0xfef08a, maxCount, [0, 1.26, -0.2], { emissive: 0x38bdf8, emissiveIntensity: 1.2 }),
        makePart(new THREE.CapsuleGeometry(0.08, 0.24, 4, 6), 0x0284c7, maxCount, [-0.28, 0.7, 0], { animateRole: 'armL' }),
        makePart(new THREE.CylinderGeometry(0.045, 0.055, 1.15, 8), 0x0f172a, maxCount, [0.26, 0.86, -0.52], { rotOffset: [Math.PI / 2, 0, 0], metalness: 0.85, animateRole: 'weapon' }),
        makePart(new THREE.CapsuleGeometry(0.1, 0.26, 4, 8), 0x0369a1, maxCount, [-0.13, 0.25, 0], { animateRole: 'legL' }),
        makePart(new THREE.CapsuleGeometry(0.1, 0.26, 4, 8), 0x0369a1, maxCount, [0.13, 0.25, 0], { animateRole: 'legR' }),
      ];
      break;
    case 'vanguard':
      parts = [
        makeShadowPart(maxCount),
        makePart(new THREE.CapsuleGeometry(0.3, 0.38, 6, 12), 0x0284c7, maxCount, [0, 0.78, 0], { metalness: 0.42, roughness: 0.22, castShadow }),
        makePart(new THREE.SphereGeometry(0.25, 12, 10), 0x0c4a6e, maxCount, [0, 1.32, 0], { metalness: 0.5 }),
        makePart(new THREE.BoxGeometry(0.84, 0.98, 0.14), 0x38bdf8, maxCount, [0, 0.76, -0.48], { emissive: 0x0ea5e9, emissiveIntensity: 0.85, animateRole: 'shield' }),
        makePart(new THREE.BoxGeometry(0.92, 0.12, 0.18), 0xfacc15, maxCount, [0, 1.24, -0.48], { metalness: 0.75, animateRole: 'shield' }),
        makePart(new THREE.CapsuleGeometry(0.12, 0.25, 4, 8), 0x075985, maxCount, [-0.17, 0.25, 0], { animateRole: 'legL' }),
        makePart(new THREE.CapsuleGeometry(0.12, 0.25, 4, 8), 0x075985, maxCount, [0.17, 0.25, 0], { animateRole: 'legR' }),
      ];
      break;
    case 'tank':
      parts = [
        makeShadowPart(maxCount),
        makePart(new THREE.BoxGeometry(1.24, 0.5, 1.62), 0x2563eb, maxCount, [0, 0.5, 0], { metalness: 0.55, roughness: 0.25, castShadow }),
        makePart(new THREE.BoxGeometry(0.3, 0.38, 1.76), 0x1e293b, maxCount, [-0.66, 0.22, 0], { roughness: 0.7 }),
        makePart(new THREE.BoxGeometry(0.3, 0.38, 1.76), 0x1e293b, maxCount, [0.66, 0.22, 0], { roughness: 0.7 }),
        makePart(new THREE.CylinderGeometry(0.48, 0.54, 0.36, 12), 0x3b82f6, maxCount, [0, 0.9, 0.04], { metalness: 0.6, roughness: 0.22, animateRole: 'turret' }),
        makePart(new THREE.CylinderGeometry(0.1, 0.12, 1.45, 10), 0xfacc15, maxCount, [0, 0.94, -0.82], { rotOffset: [Math.PI / 2, 0, 0], metalness: 0.75, animateRole: 'weapon' }),
      ];
      break;
    case 'artillery':
      parts = [
        makeShadowPart(maxCount),
        makePart(new THREE.BoxGeometry(1.12, 0.44, 1.42), 0x4f46e5, maxCount, [0, 0.44, 0], { metalness: 0.55, castShadow }),
        makePart(new THREE.BoxGeometry(0.26, 0.34, 1.56), 0x1f2937, maxCount, [-0.58, 0.2, 0]),
        makePart(new THREE.BoxGeometry(0.26, 0.34, 1.56), 0x1f2937, maxCount, [0.58, 0.2, 0]),
        makePart(new THREE.CylinderGeometry(0.38, 0.44, 0.36, 10), 0x6366f1, maxCount, [0, 0.78, 0.12]),
        makePart(new THREE.CylinderGeometry(0.14, 0.18, 1.54, 10), 0xfb923c, maxCount, [0, 1.18, -0.45], { rotOffset: [Math.PI / 3.4, 0, 0], metalness: 0.65, animateRole: 'weapon' }),
      ];
      break;
    case 'rocketeer':
      parts = [
        makeShadowPart(maxCount),
        makePart(new THREE.BoxGeometry(1.02, 0.44, 1.38), 0x7c3aed, maxCount, [0, 0.46, 0], { metalness: 0.55, castShadow }),
        makePart(new THREE.BoxGeometry(0.24, 0.32, 1.48), 0x111827, maxCount, [-0.56, 0.2, 0]),
        makePart(new THREE.BoxGeometry(0.24, 0.32, 1.48), 0x111827, maxCount, [0.56, 0.2, 0]),
        makePart(new THREE.BoxGeometry(0.9, 0.5, 0.76), 0x6d28d9, maxCount, [0, 0.94, 0.05], { rotOffset: [0.35, 0, 0], animateRole: 'turret' }),
        makePart(new THREE.SphereGeometry(0.14, 10, 8), 0xf43f5e, maxCount, [-0.22, 1.06, -0.36], { emissive: 0xf43f5e, emissiveIntensity: 1.4 }),
        makePart(new THREE.SphereGeometry(0.14, 10, 8), 0xf43f5e, maxCount, [0.22, 1.06, -0.36], { emissive: 0xf43f5e, emissiveIntensity: 1.4 }),
      ];
      break;
    case 'mech':
      parts = [
        makeShadowPart(maxCount),
        makePart(new THREE.BoxGeometry(1.0, 0.98, 0.78), 0x0d9488, maxCount, [0, 1.42, 0], { metalness: 0.7, roughness: 0.22, castShadow }),
        makePart(new THREE.BoxGeometry(0.62, 0.2, 0.16), 0x5eead4, maxCount, [0, 1.6, -0.42], { emissive: 0x2dd4bf, emissiveIntensity: 1.6 }),
        makePart(new THREE.BoxGeometry(0.36, 0.42, 1.12), 0x1e293b, maxCount, [-0.68, 1.34, -0.34], { metalness: 0.8, animateRole: 'weapon' }),
        makePart(new THREE.BoxGeometry(0.36, 0.42, 1.12), 0x1e293b, maxCount, [0.68, 1.34, -0.34], { metalness: 0.8, animateRole: 'weapon' }),
        makePart(new THREE.BoxGeometry(0.36, 0.9, 0.44), 0x115e59, maxCount, [-0.36, 0.48, 0], { metalness: 0.6, animateRole: 'legL' }),
        makePart(new THREE.BoxGeometry(0.36, 0.9, 0.44), 0x115e59, maxCount, [0.36, 0.48, 0], { metalness: 0.6, animateRole: 'legR' }),
      ];
      break;
    case 'airsupport':
      // Stylized 3D Attack Helicopter (matching Panel 7!)
      parts = [
        makeShadowPart(maxCount),
        // Fuselage cabin
        makePart(new THREE.CapsuleGeometry(0.46, 0.9, 6, 12), 0x1e3a8a, maxCount, [0, 3.85, 0], { rotOffset: [Math.PI / 2, 0, 0], metalness: 0.55, roughness: 0.22 }),
        // Glossy sky-blue cockpit canopy
        makePart(new THREE.SphereGeometry(0.42, 12, 10), 0x38bdf8, maxCount, [0, 3.92, -0.48], { metalness: 0.75, roughness: 0.1, emissive: 0x0284c7, emissiveIntensity: 0.35 }),
        // Tail boom + fin
        makePart(new THREE.CylinderGeometry(0.11, 0.22, 1.65, 8), 0x1d4ed8, maxCount, [0, 3.95, 1.18], { rotOffset: [Math.PI / 2, 0, 0], metalness: 0.5 }),
        makePart(new THREE.BoxGeometry(0.1, 0.62, 0.42), 0xfacc15, maxCount, [0, 4.2, 1.85], { metalness: 0.4 }),
        // Side rocket pods
        makePart(new THREE.CylinderGeometry(0.14, 0.14, 0.66, 8), 0x475569, maxCount, [-0.62, 3.68, -0.05], { rotOffset: [Math.PI / 2, 0, 0], metalness: 0.7 }),
        makePart(new THREE.CylinderGeometry(0.14, 0.14, 0.66, 8), 0x475569, maxCount, [0.62, 3.68, -0.05], { rotOffset: [Math.PI / 2, 0, 0], metalness: 0.7 }),
        // Landing skids
        makePart(new THREE.BoxGeometry(0.08, 0.08, 1.4), 0x0f172a, maxCount, [-0.42, 3.24, 0]),
        makePart(new THREE.BoxGeometry(0.08, 0.08, 1.4), 0x0f172a, maxCount, [0.42, 3.24, 0]),
        // Main spinning rotor (cross blades)
        makePart(new THREE.BoxGeometry(2.85, 0.06, 0.22), 0x0f172a, maxCount, [0, 4.48, 0], { animateRole: 'rotor' }),
        makePart(new THREE.BoxGeometry(0.22, 0.06, 2.85), 0x0f172a, maxCount, [0, 4.48, 0], { animateRole: 'rotor' }),
        // Tail spinning rotor
        makePart(new THREE.BoxGeometry(0.06, 0.72, 0.12), 0xe2e8f0, maxCount, [0.12, 4.22, 1.92], { animateRole: 'tailRotor' }),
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
  const trim = 0x7f1d1d;

  if (kind === 'tank') {
    parts = [
      makeShadowPart(maxCount),
      makePart(new THREE.BoxGeometry(1.26, 0.54, 1.66), primary, maxCount, [0, 0.5, 0], { metalness: 0.55, roughness: 0.26 }),
      makePart(new THREE.CylinderGeometry(0.48, 0.54, 0.38, 10), 0x1f2937, maxCount, [0, 0.94, 0]),
      makePart(new THREE.CylinderGeometry(0.11, 0.13, 1.45, 8), accent, maxCount, [0, 0.96, 0.76], { rotOffset: [Math.PI / 2, 0, 0] }),
    ];
  } else if (kind === 'brute') {
    parts = [
      makeShadowPart(maxCount),
      makePart(new THREE.CapsuleGeometry(0.38, 0.58, 6, 10), primary, maxCount, [0, 0.96, 0], { roughness: 0.26, metalness: 0.35 }),
      makePart(new THREE.SphereGeometry(0.32, 12, 10), trim, maxCount, [0, 1.68, 0], { roughness: 0.24 }),
      makePart(new THREE.ConeGeometry(0.14, 0.44, 6), accent, maxCount, [-0.26, 1.94, 0], { rotOffset: [0, 0, 0.34] }),
      makePart(new THREE.ConeGeometry(0.14, 0.44, 6), accent, maxCount, [0.26, 1.94, 0], { rotOffset: [0, 0, -0.34] }),
      makePart(new THREE.CapsuleGeometry(0.16, 0.32, 4, 8), 0x1e293b, maxCount, [-0.22, 0.32, 0], { animateRole: 'legL' }),
      makePart(new THREE.CapsuleGeometry(0.16, 0.32, 4, 8), 0x1e293b, maxCount, [0.22, 0.32, 0], { animateRole: 'legR' }),
    ];
  } else if (kind === 'shooter') {
    parts = [
      makeShadowPart(maxCount),
      makePart(new THREE.CapsuleGeometry(0.25, 0.38, 6, 10), primary, maxCount, [0, 0.76, 0], { roughness: 0.25 }),
      makePart(new THREE.SphereGeometry(0.23, 10, 10), trim, maxCount, [0, 1.24, 0]),
      makePart(new THREE.BoxGeometry(0.3, 0.1, 0.14), accent, maxCount, [0, 1.26, 0.18], { emissive: accent, emissiveIntensity: 1.3 }),
      makePart(new THREE.BoxGeometry(0.12, 0.14, 0.72), 0x111827, maxCount, [-0.26, 0.8, 0.36], { animateRole: 'weapon' }),
      makePart(new THREE.CapsuleGeometry(0.1, 0.24, 4, 6), trim, maxCount, [-0.14, 0.24, 0], { animateRole: 'legL' }),
      makePart(new THREE.CapsuleGeometry(0.1, 0.24, 4, 6), trim, maxCount, [0.14, 0.24, 0], { animateRole: 'legR' }),
    ];
  } else {
    parts = [
      makeShadowPart(maxCount),
      makePart(new THREE.CapsuleGeometry(0.27, 0.34, 6, 12), primary, maxCount, [0, 0.72, 0], { roughness: 0.24, metalness: 0.16 }),
      makePart(new THREE.SphereGeometry(0.24, 12, 10), primary, maxCount, [0, 1.24, 0], { roughness: 0.22 }),
      makePart(new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), trim, maxCount, [0, 1.28, 0], { roughness: 0.25 }),
      makePart(new THREE.CapsuleGeometry(0.09, 0.24, 4, 6), primary, maxCount, [-0.31, 0.68, 0], { animateRole: 'armL' }),
      makePart(new THREE.CapsuleGeometry(0.09, 0.24, 4, 6), primary, maxCount, [0.31, 0.68, 0], { animateRole: 'armR' }),
      makePart(new THREE.CapsuleGeometry(0.11, 0.24, 4, 8), trim, maxCount, [-0.14, 0.25, 0], { animateRole: 'legL' }),
      makePart(new THREE.CapsuleGeometry(0.11, 0.24, 4, 8), trim, maxCount, [0.14, 0.25, 0], { animateRole: 'legR' }),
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

  const bob = Math.abs(Math.sin(animPhase)) * 0.12;
  dummy.position.set(x, y, z);
  dummy.rotation.set(0, yaw, 0);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();

  for (const part of rig.parts) {
    subPos.copy(part.offset);
    subQuat.identity();
    if (part.rotOffset) subQuat.setFromEuler(part.rotOffset);

    if (part.animateRole === 'shadow') {
      // Ground contact shadow stays glued to y=0.03 regardless of helicopter altitude or hop
      subPos.set(0, 0.03 - y, 0);
    } else if (part.animateRole === 'legL') {
      const swing = Math.sin(animPhase) * 0.52;
      subPos.z += Math.sin(animPhase) * 0.18;
      subQuat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(swing, 0, 0)));
    } else if (part.animateRole === 'legR') {
      const swing = -Math.sin(animPhase) * 0.52;
      subPos.z -= Math.sin(animPhase) * 0.18;
      subQuat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(swing, 0, 0)));
    } else if (part.animateRole === 'armL') {
      const swing = -Math.sin(animPhase) * 0.42;
      subQuat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(swing, 0, 0.12)));
      subPos.y += bob * 0.6;
    } else if (part.animateRole === 'armR') {
      const swing = Math.sin(animPhase) * 0.3;
      subQuat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(swing, 0, -0.12)));
      subPos.y += bob * 0.6;
    } else if (part.animateRole === 'weapon') {
      subPos.z += recoil * 0.24;
      subPos.y += bob * 0.5;
    } else if (part.animateRole === 'rotor') {
      subQuat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, animPhase * 5.2, 0)));
    } else if (part.animateRole === 'tailRotor') {
      subQuat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(animPhase * 6.5, 0, 0)));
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
    if (!part.mesh.userData.sharedGeometry) part.mesh.geometry.dispose();
    if (!part.mesh.userData.sharedMaterial) (part.mesh.material as THREE.Material).dispose();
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

  // Glossy heroic armor matching reference Panel 3 (deep crimson & bright gold mecha-king boss)
  const primaryMat = new THREE.MeshStandardMaterial({
    color: spec.primaryColor === 0x334155 ? 0xd0192d : spec.primaryColor,
    metalness: 0.35,
    roughness: 0.28,
    envMapIntensity: 0.55,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: 0x9e1123,
    metalness: 0.3,
    roughness: 0.32,
    envMapIntensity: 0.48,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.72,
    roughness: 0.22,
    emissive: 0xb45309,
    emissiveIntensity: 0.18,
    envMapIntensity: 0.75,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.8,
    roughness: 0.12,
  });

  // Ground glowing power aura ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.1 * s, 1.55 * s, 28),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.08;
  root.add(auraRing);

  // Heavy armored legs + golden knee guards
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.52 * s, 0.96 * s, 0.58 * s), primaryMat);
    leg.position.set(side * 0.46 * s, 0.48 * s, 0);
    leg.castShadow = true;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 10, 8), goldMat);
    knee.position.set(side * 0.46 * s, 0.62 * s, 0.28 * s);
    root.add(leg, knee);
  }

  // Chunky armored torso carapace with gold chest trim
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.58 * s, 1.18 * s, 1.02 * s), primaryMat);
  torso.position.set(0, 1.46 * s, 0);
  torso.castShadow = true;
  const waist = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, 0.34 * s, 0.78 * s), goldMat);
  waist.position.set(0, 0.96 * s, 0);
  root.add(torso, waist);

  // Massive rounded shoulder pauldrons with gold rim
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.52 * s, 14, 10), primaryMat);
    pauldron.scale.set(1.05, 0.85, 0.95);
    pauldron.position.set(side * 1.04 * s, 1.92 * s, 0);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.46 * s, 0.07 * s, 8, 18), goldMat);
    trim.position.set(side * 1.04 * s, 1.84 * s, 0);
    trim.rotation.x = Math.PI / 2;
    root.add(pauldron, trim);
  }

  // Glowing golden diamond chest reactor (triggers selective bloom!)
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32 * s, 0), glowMat);
  core.position.set(0, 1.54 * s, 0.56 * s);
  root.add(core);

  // Head + golden crown + blazing yellow visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.72 * s, 0.58 * s, 0.64 * s), secondaryMat);
  head.position.set(0, 2.34 * s, 0.08 * s);
  head.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54 * s, 0.16 * s, 0.12 * s), glowMat);
  visor.position.set(0, 2.36 * s, 0.4 * s);
  root.add(head, visor);

  // Multi-point golden crown
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * s, 0.34 * s, 0.22 * s, 8), goldMat);
  crownBase.position.set(0, 2.72 * s, 0.08 * s);
  root.add(crownBase);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.38 * s, 5), goldMat);
    spike.position.set(Math.cos(ang) * 0.28 * s, 2.94 * s, 0.08 * s + Math.sin(ang) * 0.28 * s);
    root.add(spike);
  }

  // Left Arm + Heavy Battle Shield
  const leftArm = new THREE.Group();
  leftArm.position.set(-1.12 * s, 1.55 * s, 0);
  const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 1.15 * s, 0.46 * s), primaryMat);
  armMeshL.position.y = -0.38 * s;
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 1.1 * s, 0.85 * s), goldMat);
  shield.position.set(-0.28 * s, -0.45 * s, 0.28 * s);
  leftArm.add(armMeshL, shield);

  // Right Arm + Mega Blaster Cannon
  const rightArm = new THREE.Group();
  rightArm.position.set(1.12 * s, 1.55 * s, 0);
  const armMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 1.15 * s, 0.46 * s), primaryMat);
  armMeshR.position.y = -0.38 * s;
  const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.22 * s, 1.05 * s, 10), goldMat);
  cannon.rotation.x = Math.PI / 2;
  cannon.position.set(0, -0.58 * s, 0.56 * s);
  const muzzleGlow = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 10, 8), glowMat);
  muzzleGlow.position.set(0, -0.58 * s, 1.1 * s);
  rightArm.add(armMeshR, cannon, muzzleGlow);
  root.add(leftArm, rightArm);

  // Phase 2 armor shield dome
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(2.0 * s, 20, 16),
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
