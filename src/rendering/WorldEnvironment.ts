import * as THREE from 'three';
import type { WorldConfig } from '../data/worlds';
import { getSkyTexture } from './ProceduralTextures';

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
  // Sky & fog
  scene.background = getSkyTexture(world.skyTop, world.skyBottom);
  scene.fog = new THREE.Fog(world.fogColor, world.fogNear, world.fogFar);

  // Hemisphere fill + sun directional light
  const hemi = new THREE.HemisphereLight(world.hemiSky, world.hemiGround, 0.95);
  worldRoot.add(hemi);

  const sun = new THREE.DirectionalLight(world.sunColor, world.sunIntensity);
  sun.position.set(22, 42, 18);
  sun.castShadow = shadowsEnabled;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -38;
  sun.shadow.bias = -0.0005;
  worldRoot.add(sun);
  worldRoot.add(sun.target);

  // Wide ground plane below the elevated track
  const groundGeo = new THREE.PlaneGeometry(240, trackLength + 240);
  const groundMat = new THREE.MeshStandardMaterial({
    color: world.groundColor,
    roughness: 0.92,
    metalness: 0.05,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -3.2, -trackLength / 2);
  ground.receiveShadow = true;
  worldRoot.add(ground);

  // Side themed scenery
  const sceneryGroup = new THREE.Group();
  worldRoot.add(sceneryGroup);

  const propMatA = new THREE.MeshStandardMaterial({ color: world.railColor, roughness: 0.65, metalness: 0.25 });
  const propMatB = new THREE.MeshStandardMaterial({ color: world.enemyAccent, roughness: 0.45, metalness: 0.35, emissive: world.sceneryStyle === 'skyscrapers' || world.sceneryStyle === 'crystals' || world.sceneryStyle === 'station_rings' ? world.enemyAccent : 0x000000, emissiveIntensity: 0.35 });
  const propMatC = new THREE.MeshStandardMaterial({ color: world.enemyPrimary, roughness: 0.55, metalness: 0.2 });

  const stepZ = 22;
  const sideOffsetBase = trackWidth * 0.5 + 8.5;

  for (let z = 12; z >= -trackLength - 55; z -= stepZ) {
    for (const side of [-1, 1]) {
      const jitterX = ((Math.abs(Math.sin(z * 0.31 + side * 7)) * 12) | 0);
      const x = side * (sideOffsetBase + jitterX);
      const scale = 0.8 + Math.abs(Math.cos(z * 0.17 + side)) * 0.7;
      const prop = createThemedProp(world.sceneryStyle, propMatA, propMatB, propMatC);
      prop.position.set(x, -3.2, z);
      prop.scale.setScalar(scale);
      prop.rotation.y = side * 0.3 + Math.sin(z) * 0.4;
      sceneryGroup.add(prop);
    }
  }

  // Ambient floating particles (dust, snow, embers, bubbles, sparks)
  const pCount = 120;
  const positions = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = Math.random() * 14;
    positions[i * 3 + 2] = -Math.random() * 80 + 15;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: world.ambientParticleColor,
    size: 0.28,
    transparent: true,
    opacity: 0.75,
  });
  const ambientParticles = new THREE.Points(pGeo, pMat);
  worldRoot.add(ambientParticles);

  return {
    sun,
    ambientParticles,
    sceneryGroup,
    update: (dt: number, anchorZ: number) => {
      sun.position.set(22, 42, anchorZ + 18);
      sun.target.position.set(0, 0, anchorZ - 14);
      sun.target.updateMatrixWorld();

      ambientParticles.position.z = anchorZ;
      const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pCount; i++) {
        let py = attr.getY(i);
        py += (world.sceneryStyle === 'volcanoes' || world.sceneryStyle === 'corals' ? 1.4 : -0.8) * dt;
        if (py > 14) py = 0.2;
        if (py < 0) py = 13.8;
        attr.setY(i, py);
      }
      attr.needsUpdate = true;
    },
  };
}

function createThemedProp(
  style: WorldConfig['sceneryStyle'],
  matA: THREE.Material,
  matB: THREE.Material,
  matC: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  switch (style) {
    case 'castles': {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 11, 8), matA);
      tower.position.y = 5.5;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 4.2, 8), matC);
      roof.position.y = 13.1;
      g.add(tower, roof);
      break;
    }
    case 'aqueducts': {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 9, 1.5), matA);
      p1.position.set(-2, 4.5, 0);
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 9, 1.5), matA);
      p2.position.set(2, 4.5, 0);
      const top = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.4, 1.8), matA);
      top.position.set(0, 9.2, 0);
      g.add(p1, p2, top);
      break;
    }
    case 'crystals': {
      const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), matB);
      c1.scale.set(0.7, 2.4, 0.7);
      c1.position.y = 5.2;
      const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(1.5, 0), matC);
      c2.scale.set(0.7, 1.8, 0.7);
      c2.position.set(1.8, 3.0, 1);
      g.add(c1, c2);
      break;
    }
    case 'skyscrapers': {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 20, 4.6), matA);
      b1.position.y = 10;
      const neon = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 4.8), matB);
      neon.position.y = 17;
      g.add(b1, neon);
      break;
    }
    case 'station_rings': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.45, 8, 24), matA);
      ring.position.y = 9;
      ring.rotation.y = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), matB);
      core.position.y = 9;
      g.add(ring, core);
      break;
    }
    case 'pyramids': {
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(6.2, 9.5, 4), matA);
      pyr.position.y = 4.75;
      pyr.rotation.y = Math.PI / 4;
      g.add(pyr);
      break;
    }
    case 'palms': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 8.2, 6), matA);
      trunk.position.y = 4.1;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 }));
      crown.scale.set(1.3, 0.65, 1.3);
      crown.position.y = 8.4;
      g.add(trunk, crown);
      break;
    }
    case 'icebergs': {
      const berg = new THREE.Mesh(new THREE.ConeGeometry(4.2, 11.5, 6), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.25, metalness: 0.1 }));
      berg.position.y = 5.75;
      g.add(berg);
      break;
    }
    case 'volcanoes': {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(6.0, 12.5, 7), matA);
      cone.position.y = 6.25;
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 0.8, 7), matB);
      glow.position.y = 12.4;
      g.add(cone, glow);
      break;
    }
    case 'ruins': {
      const col = new THREE.Mesh(new THREE.BoxGeometry(3.2, 9.5, 3.2), matA);
      col.position.y = 4.75;
      col.rotation.z = 0.12;
      g.add(col);
      break;
    }
    case 'corals': {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 7.2, 7), matC);
      stem.position.y = 3.6;
      const bulb = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 1), matB);
      bulb.position.y = 7.2;
      g.add(stem, bulb);
      break;
    }
    case 'giant_mechs': {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.5, 3.2), matA);
      torso.position.y = 10;
      const legs = new THREE.Mesh(new THREE.BoxGeometry(3.6, 6.0, 2.2), matA);
      legs.position.y = 3.0;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 0.5), matB);
      visor.position.set(0, 12.8, 1.65);
      g.add(torso, legs, visor);
      break;
    }
  }
  return g;
}
