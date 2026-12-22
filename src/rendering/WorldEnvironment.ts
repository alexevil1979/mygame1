import * as THREE from 'three';
import type { WorldConfig } from '../data/worlds';
import { createOceanTexture, getSkyTexture } from './ProceduralTextures';

export interface WorldEnvironmentRefs {
  sun: THREE.DirectionalLight;
  ambientParticles: THREE.Points;
  sceneryGroup: THREE.Group;
  update: (dt: number, anchorZ: number) => void;
}

export function buildWorldEnvironment(
  scene: THREE.Scene,
  worldRoot: THREE.Group,
  world: WorldConfig,
  trackLength: number,
  trackWidth: number,
  shadowsEnabled: boolean
): WorldEnvironmentRefs {
  // Bright vibrant gradient sky & clean crisp atmospheric depth fog (never washes out the castle!)
  scene.background = getSkyTexture(world.skyTop, world.skyBottom);
  scene.fog = new THREE.Fog(world.fogColor, world.fogNear + 48, world.fogFar + 145);

  // Balanced sky/ground hemisphere fill + crisp warm directional sun key light
  const hemi = new THREE.HemisphereLight(world.hemiSky, world.hemiGround, 0.5);
  worldRoot.add(hemi);

  const sun = new THREE.DirectionalLight(world.sunColor, 1.38);
  sun.position.set(22, 46, 20);
  sun.castShadow = shadowsEnabled;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -38;
  sun.shadow.bias = -0.0004;
  worldRoot.add(sun);
  worldRoot.add(sun.target);

  // Animated sparkling turquoise ocean / world-themed sea floor below the elevated bridge
  const oceanPalette: Record<number, [string, string]> = {
    1: ['#0284c7', '#38bdf8'],
    2: ['#0369a1', '#0ea5e9'],
    3: ['#4c1d95', '#a855f7'],
    4: ['#0f172a', '#06b6d4'],
    5: ['#020617', '#1d4ed8'],
    6: ['#b45309', '#f59e0b'],
    7: ['#047857', '#10b981'],
    8: ['#0369a1', '#7dd3fc'],
    9: ['#7c2d12', '#ea580c'],
    10: ['#44403c', '#78716c'],
    11: ['#0e7490', '#14b8a6'],
    12: ['#111827', '#d97706'],
  };
  const [seaBase, seaCrest] = oceanPalette[world.id] ?? ['#0284c7', '#38bdf8'];
  const oceanTex = createOceanTexture(seaBase, seaCrest);
  const groundGeo = new THREE.PlaneGeometry(320, trackLength + 320);
  const groundMat = new THREE.MeshStandardMaterial({
    map: oceanTex,
    roughness: 0.42,
    metalness: 0.08,
    envMapIntensity: 0.25,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -5.2, -trackLength * 0.5);
  ground.receiveShadow = true;
  worldRoot.add(ground);

  // Side floating islands with rounded trees / world props
  const sceneryGroup = new THREE.Group();
  worldRoot.add(sceneryGroup);
  const floatingIslands: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];

  const rockMat = new THREE.MeshStandardMaterial({ color: world.id === 8 ? 0x7dd3fc : 0x78716c, roughness: 0.85, envMapIntensity: 0.25 });
  const grassMat = new THREE.MeshStandardMaterial({
    color: world.id === 6 ? 0xd97706 : world.id === 9 ? 0x292524 : world.id === 8 ? 0xbae6fd : 0x16a34a,
    roughness: 0.72,
    envMapIntensity: 0.22,
  });
  const propMatA = new THREE.MeshStandardMaterial({ color: world.railColor, roughness: 0.55, metalness: 0.25 });
  const propMatB = new THREE.MeshStandardMaterial({
    color: world.enemyAccent,
    roughness: 0.35,
    metalness: 0.35,
    emissive: world.sceneryStyle === 'skyscrapers' || world.sceneryStyle === 'crystals' ? world.enemyAccent : 0x000000,
    emissiveIntensity: 0.55,
  });
  const propMatC = new THREE.MeshStandardMaterial({ color: world.enemyPrimary, roughness: 0.45, metalness: 0.2 });

  const stepZ = 28;
  const sideOffsetBase = trackWidth * 0.5 + 12;

  for (let z = 6; z >= -trackLength - 55; z -= stepZ) {
    for (const side of [-1, 1]) {
      const jitterX = (Math.abs(Math.sin(z * 0.31 + side * 7)) * 10);
      const x = side * (sideOffsetBase + jitterX);
      const isFloating = Math.abs(Math.sin(z * 0.13 + side * 3)) > 0.48;
      const yBase = isFloating ? 1.5 + Math.abs(Math.cos(z * 0.21)) * 4.5 : -4.4;
      const scale = 0.82 + Math.abs(Math.cos(z * 0.17 + side)) * 0.55;

      const island = new THREE.Group();
      // Tapered rocky floating island base + grass cap
      const base = new THREE.Mesh(new THREE.ConeGeometry(5.2, isFloating ? 6.2 : 3.2, 7), rockMat);
      base.rotation.x = Math.PI;
      base.position.y = isFloating ? -3.1 : -1.0;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 4.9, 1.35, 9), grassMat);
      cap.position.y = 0.2;
      island.add(base, cap);

      // Stylized landmark on top of the island
      const prop = createThemedProp(world.sceneryStyle, propMatA, propMatB, propMatC);
      prop.position.y = 0.8;
      island.add(prop);

      island.position.set(x, yBase, z);
      island.scale.setScalar(scale);
      sceneryGroup.add(island);
      if (isFloating) {
        floatingIslands.push({ group: island, baseY: yBase, phase: z * 0.2 + side });
      }
    }
  }

  // Grand Destination Castle / World Citadel perched at the end of the bridge (Panels 1, 2, 4!)
  const castleGroup = buildDestinationCastle(world);
  castleGroup.position.set(0, -1.8, -trackLength - 28);
  worldRoot.add(castleGroup);

  // Fluffy 3D stylized cloud clusters
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) {
    const cl = new THREE.Group();
    const puffs = [
      [0, 0, 0, 2.8],
      [2.4, -0.4, 0.3, 2.1],
      [-2.4, -0.5, -0.2, 2.0],
      [1.0, 1.1, 0.1, 1.9],
    ];
    for (const [px, py, pz, r] of puffs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      m.position.set(px, py, pz);
      cl.add(m);
    }
    const side = i % 2 === 0 ? -1 : 1;
    cl.position.set(side * (24 + (i * 9) % 36), 14 + (i % 4) * 5, -i * 22 + 12);
    cl.scale.setScalar(0.85 + (i % 3) * 0.35);
    sceneryGroup.add(cl);
    clouds.push(cl);
  }

  // Ambient sparkling particles (dust, snow, embers, bubbles, magic)
  const pCount = 110;
  const positions = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = Math.random() * 14;
    positions[i * 3 + 2] = -Math.random() * 85 + 15;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: world.ambientParticleColor,
    size: 0.32,
    transparent: true,
    opacity: 0.85,
  });
  const ambientParticles = new THREE.Points(pGeo, pMat);
  worldRoot.add(ambientParticles);

  let animTime = 0;

  return {
    sun,
    ambientParticles,
    sceneryGroup,
    update: (dt: number, anchorZ: number) => {
      animTime += dt;
      sun.position.set(22, 46, anchorZ + 20);
      sun.target.position.set(0, 0, anchorZ - 16);
      sun.target.updateMatrixWorld();

      // Gentle ocean ripple scroll
      oceanTex.offset.y -= dt * 0.14;
      oceanTex.offset.x = Math.sin(animTime * 0.35) * 0.04;

      // Subtle floating island bob
      for (const fi of floatingIslands) {
        fi.group.position.y = fi.baseY + Math.sin(animTime * 1.15 + fi.phase) * 0.55;
      }

      // Soft drifting clouds
      for (let i = 0; i < clouds.length; i++) {
        clouds[i].position.x += dt * (0.4 + (i % 3) * 0.15);
      }

      ambientParticles.position.z = anchorZ;
      const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pCount; i++) {
        let py = attr.getY(i);
        py += (world.sceneryStyle === 'volcanoes' || world.sceneryStyle === 'corals' ? 1.5 : -0.75) * dt;
        if (py > 14) py = 0.2;
        if (py < 0) py = 13.8;
        attr.setY(i, py);
      }
      attr.needsUpdate = true;
    },
  };
}

function buildDestinationCastle(world: WorldConfig): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: world.id === 4 || world.id === 5 ? 0x334155 : 0xd6d3d1, roughness: 0.65, metalness: 0.18 });
  const roofMat = new THREE.MeshStandardMaterial({ color: world.id === 1 || world.id === 2 ? 0x3b82f6 : world.enemyPrimary, roughness: 0.35, metalness: 0.25 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.25 });
  const grassMat = new THREE.MeshStandardMaterial({ color: world.id === 6 ? 0xd97706 : world.id === 8 ? 0xe0f2fe : 0x22c55e, roughness: 0.7 });

  // Wide fortress island base
  const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(20, 14, 5.5, 10), grassMat);
  islandBase.position.y = -1.8;
  g.add(islandBase);

  // Main keep wall
  const wall = new THREE.Mesh(new THREE.BoxGeometry(20, 8.5, 6.5), stoneMat);
  wall.position.set(0, 4.2, 0);
  g.add(wall);

  // Grand central wooden arched gate
  const gate = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 5.5, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
  );
  gate.position.set(0, 2.75, 3.3);
  g.add(gate);

  // 4 Castle Towers with conical roofs and red banners
  const towerPositions: Array<[number, number, number]> = [
    [-9.5, 0, 2.2],
    [9.5, 0, 2.2],
    [-4.8, 3.0, -2.5],
    [4.8, 3.0, -2.5],
  ];
  for (const [tx, tyOffset, tz] of towerPositions) {
    const h = 11.5 + tyOffset;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, h, 10), stoneMat);
    t.position.set(tx, h * 0.5, tz);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 5.0, 10), roofMat);
    roof.position.set(tx, h + 2.5, tz);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.6, 0.2), flagMat);
    banner.position.set(tx, h - 2.6, tz + 2.45);
    g.add(t, roof, banner);
  }

  return g;
}

function createThemedProp(
  style: WorldConfig['sceneryStyle'],
  matA: THREE.Material,
  matB: THREE.Material,
  matC: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const treeFoliage = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });

  const addStylizedTree = (x: number, z: number, s = 1) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.45 * s, 2.6 * s, 6), trunkMat);
    trunk.position.set(x, 1.3 * s, z);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * s, 1), treeFoliage);
    crown.position.set(x, 3.2 * s, z);
    g.add(trunk, crown);
  };

  switch (style) {
    case 'castles':
      addStylizedTree(-1.8, 0.5, 1.0);
      addStylizedTree(1.9, -0.8, 0.85);
      break;
    case 'aqueducts': {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.2, 1.2), matA);
      p1.position.set(-1.8, 3.1, 0);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.2, 1.2), matA);
      p2.position.set(1.8, 3.1, 0);
      const top = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 1.5), matA);
      top.position.set(0, 6.3, 0);
      g.add(p1, p2, top);
      break;
    }
    case 'crystals': {
      const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(2.0, 0), matB);
      c1.scale.set(0.65, 2.3, 0.65);
      c1.position.y = 3.8;
      const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), matC);
      c2.scale.set(0.7, 1.7, 0.7);
      c2.position.set(1.6, 2.2, 0.8);
      g.add(c1, c2);
      break;
    }
    case 'skyscrapers': {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 14, 4.0), matA);
      b1.position.y = 7;
      const neon = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 4.2), matB);
      neon.position.y = 12;
      g.add(b1, neon);
      break;
    }
    case 'station_rings': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.4, 8, 22), matA);
      ring.position.y = 6.2;
      ring.rotation.y = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), matB);
      core.position.y = 6.2;
      g.add(ring, core);
      break;
    }
    case 'pyramids': {
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(4.4, 6.8, 4), matA);
      pyr.position.y = 3.4;
      pyr.rotation.y = Math.PI / 4;
      g.add(pyr);
      break;
    }
    case 'palms':
      addStylizedTree(-1.5, 0, 1.2);
      addStylizedTree(1.8, 1.0, 0.9);
      break;
    case 'icebergs': {
      const berg = new THREE.Mesh(new THREE.ConeGeometry(3.4, 8.5, 6), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2 }));
      berg.position.y = 4.25;
      g.add(berg);
      break;
    }
    case 'volcanoes': {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(4.6, 9.2, 7), matA);
      cone.position.y = 4.6;
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.4, 0.6, 7), matB);
      glow.position.y = 9.2;
      g.add(cone, glow);
      break;
    }
    case 'ruins': {
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.6, 7.2, 2.6), matA);
      col.position.y = 3.6;
      col.rotation.z = 0.12;
      g.add(col);
      break;
    }
    case 'corals': {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.2, 5.2, 7), matC);
      stem.position.y = 2.6;
      const bulb = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), matB);
      bulb.position.y = 5.4;
      g.add(stem, bulb);
      break;
    }
    case 'giant_mechs': {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(3.6, 7.2, 2.8), matA);
      torso.position.y = 7.2;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 0.4), matB);
      visor.position.set(0, 9.6, 1.4);
      g.add(torso, visor);
      break;
    }
  }
  return g;
}
