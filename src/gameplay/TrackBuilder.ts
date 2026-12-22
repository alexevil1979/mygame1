import * as THREE from 'three';
import type { GateSpec, LevelConfig, LevelSegmentSpec } from '../data/levels';
import type { UnitId } from '../data/units';
import type { WorldConfig } from '../data/worlds';
import {
  createCrowdBubbleTexture,
  createFloorGlowTexture,
  createGateTexture,
  createLabelTexture,
  createSpeedChevronTexture,
  createWoodCrateTexture,
  getGateThemeColors,
  getRoadTexture,
} from '../rendering/ProceduralTextures';
import { createEnemyRig, finalizeRig, setRigInstance, type InstancedRig } from '../rendering/UnitModels';

export interface ActiveGate {
  id: number;
  x: number;
  z: number;
  halfW: number;
  spec: GateSpec;
  mesh: THREE.Mesh;
  frame: THREE.Group;
  triggered: boolean;
  shotAccum: number;
  pairId: number;
  side: 'left' | 'right';
}

export interface ActiveEnemySquad {
  id: number;
  x: number;
  z: number;
  count: number;
  maxCount: number;
  unitHp: number;
  hpBuffer: number;
  speed: number;
  aggroRange: number;
  kind: 'grunt' | 'brute' | 'shooter' | 'tank';
  fireTimer: number;
  rewardGold: number;
  labelSprite: THREE.Sprite;
  alive: boolean;
  lastLabelCount: number;
}

export interface ActiveStructure {
  id: number;
  kind: 'cage' | 'wall' | 'tower' | 'secret_vault' | 'converter' | 'generator';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  hp: number;
  maxHp: number;
  rewardAmount: number;
  mesh: THREE.Group;
  hpFill?: THREE.Mesh;
  fireTimer?: number;
  triggered: boolean;
  alive: boolean;
}

export interface ActiveHazard {
  id: number;
  kind:
    | 'saw'
    | 'moving_platform'
    | 'crumbling_bridge'
    | 'lava'
    | 'ice'
    | 'water'
    | 'teleporter'
    | 'magnet'
    | 'buy_pad'
    | 'merge_allies'
    | 'buff'
    | 'coin';
  x: number;
  z: number;
  baseX: number;
  halfW: number;
  halfD: number;
  phase: number;
  mesh: THREE.Object3D;
  triggered: boolean;
  activeTimer: number;
  buffKind?: LevelSegmentSpec['buffKind'];
  unitReward?: UnitId;
  cost?: number;
  amount?: number;
  pairedZ?: number;
}

export class TrackWorld {
  root = new THREE.Group();
  gates: ActiveGate[] = [];
  enemies: ActiveEnemySquad[] = [];
  structures: ActiveStructure[] = [];
  hazards: ActiveHazard[] = [];
  enemyRigs: Record<'grunt' | 'brute' | 'shooter' | 'tank', InstancedRig>;

  private nextId = 1;
  private animTime = 0;
  private roadMesh: THREE.Mesh | null = null;
  private finishZ = -180;
  private trackWidth = 10.5;
  private world: WorldConfig;

  constructor(world: WorldConfig, trackWidth = 10.5) {
    this.world = world;
    this.trackWidth = trackWidth;
    this.enemyRigs = {
      grunt: createEnemyRig('grunt', world.enemyPrimary, world.enemyAccent, 95),
      brute: createEnemyRig('brute', world.enemyPrimary, 0xfef08a, 24),
      shooter: createEnemyRig('shooter', world.enemyPrimary, 0x38bdf8, 35),
      tank: createEnemyRig('tank', world.enemyPrimary, world.enemyAccent, 12),
    };
    this.root.add(this.enemyRigs.grunt.group);
    this.root.add(this.enemyRigs.brute.group);
    this.root.add(this.enemyRigs.shooter.group);
    this.root.add(this.enemyRigs.tank.group);
  }

  buildFromLevel(level: LevelConfig): void {
    this.trackWidth = level.trackWidth;
    this.finishZ = -level.trackLength;

    const roadLen = level.trackLength + 85;
    const roadTex = getRoadTexture(this.world.roadTexture);
    roadTex.repeat.set(1, Math.max(8, Math.round(roadLen / 16)));

    const roadGeo = new THREE.BoxGeometry(level.trackWidth, 0.8, roadLen);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      color: 0xdbeafe,
      roughness: 0.62,
      metalness: 0.06,
      envMapIntensity: 0.22,
    });
    this.roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.roadMesh.position.set(0, -0.4, -level.trackLength * 0.5 + 10);
    this.roadMesh.receiveShadow = true;
    this.root.add(this.roadMesh);

    // Sleek glossy raised side rails (vivid deep purple/gold trim matching reference!)
    const railTint = this.world.id === 1 ? 0x6d28d9 : this.world.railColor;
    const railGeo = new THREE.BoxGeometry(0.56, 0.78, roadLen);
    const railMat = new THREE.MeshStandardMaterial({ color: railTint, roughness: 0.28, metalness: 0.25, envMapIntensity: 0.45 });
    const leftRail = new THREE.Mesh(railGeo, railMat);
    leftRail.position.set(-level.trackWidth * 0.5 - 0.28, 0.28, -level.trackLength * 0.5 + 10);
    const rightRail = new THREE.Mesh(railGeo, railMat);
    rightRail.position.set(level.trackWidth * 0.5 + 0.28, 0.28, -level.trackLength * 0.5 + 10);
    const capGeo = new THREE.BoxGeometry(0.68, 0.14, roadLen);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.24, metalness: 0.35, envMapIntensity: 0.45 });
    const leftCap = new THREE.Mesh(capGeo, capMat);
    leftCap.position.set(-level.trackWidth * 0.5 - 0.28, 0.7, -level.trackLength * 0.5 + 10);
    const rightCap = new THREE.Mesh(capGeo, capMat);
    rightCap.position.set(level.trackWidth * 0.5 + 0.28, 0.7, -level.trackLength * 0.5 + 10);
    this.root.add(leftRail, rightRail, leftCap, rightCap);

    // Finish line checkered arch
    const finishGroup = new THREE.Group();
    const archMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.25 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.2, 0.65), archMat);
    pL.position.set(-level.trackWidth * 0.5, 2.6, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.2, 0.65), archMat);
    pR.position.set(level.trackWidth * 0.5, 2.6, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(level.trackWidth + 1.2, 0.9, 0.9), archMat);
    topBar.position.set(0, 5.3, 0);
    const bannerTex = createLabelTexture(level.hasBoss ? 'АРЕНА БОССА' : 'ФИНИШ', `×${(1 + level.indexInWorld * 0.1).toFixed(1)}`, '#1e3a8a', '#fbbf24');
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(level.trackWidth - 1.2, 1.8),
      new THREE.MeshBasicMaterial({ map: bannerTex, transparent: true })
    );
    banner.position.set(0, 4.1, 0.5);
    finishGroup.add(pL, pR, topBar, banner);
    finishGroup.position.set(0, 0, this.finishZ);
    this.root.add(finishGroup);

    // Bonus multiplier stairs behind finish
    for (let i = 0; i < 6; i++) {
      const stepColor = [0x38bdf8, 0x22c55e, 0xeab308, 0xf97316, 0xef4444, 0xa855f7][i];
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(level.trackWidth, 0.5 + i * 0.25, 6),
        new THREE.MeshStandardMaterial({ color: stepColor, roughness: 0.45, metalness: 0.3 })
      );
      pad.position.set(0, i * 0.12 - 0.15, this.finishZ - 5 - i * 6.5);
      this.root.add(pad);
    }

    // Spawn all level segments
    for (const seg of level.segments) {
      this.spawnSegment(seg);
    }
  }

  buildArena(width: number, depth: number): void {
    this.trackWidth = width;
    const roadTex = getRoadTexture(this.world.roadTexture);
    roadTex.repeat.set(2, 4);
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(width + 2, 0.8, depth),
      new THREE.MeshStandardMaterial({ map: roadTex, color: 0xdbeafe, roughness: 0.62, metalness: 0.06, envMapIntensity: 0.22 })
    );
    floor.position.set(0, -0.4, -depth * 0.28);
    floor.receiveShadow = true;
    this.root.add(floor);

    const railGeo = new THREE.BoxGeometry(0.55, 0.75, depth);
    const railMat = new THREE.MeshStandardMaterial({ color: this.world.railColor, metalness: 0.4, roughness: 0.5 });
    const l = new THREE.Mesh(railGeo, railMat);
    l.position.set(-width * 0.5 - 1.25, 0.25, -depth * 0.28);
    const r = new THREE.Mesh(railGeo, railMat);
    r.position.set(width * 0.5 + 1.25, 0.25, -depth * 0.28);
    this.root.add(l, r);
  }

  spawnSegment(seg: LevelSegmentSpec): void {
    const halfW = this.trackWidth * 0.5;
    const laneX = (seg.lane ?? 0) * (halfW - 1.4);

    switch (seg.type) {
      case 'gate_pair':
      case 'split_fork': {
        const pairId = this.nextId++;
        if (seg.leftGate) this.spawnGate(-halfW * 0.5, seg.z, halfW * 0.46, seg.leftGate, pairId, 'left');
        if (seg.rightGate) this.spawnGate(halfW * 0.5, seg.z, halfW * 0.46, seg.rightGate, pairId, 'right');
        // Raised glossy center divider rail (matching Panel 4)
        if (seg.type === 'split_fork') {
          const divider = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.68, 20),
            new THREE.MeshStandardMaterial({ color: 0x8b5cf6, metalness: 0.4, roughness: 0.22 })
          );
          divider.position.set(0, 0.32, seg.z + 8);
          this.root.add(divider);
        }
        break;
      }
      case 'enemy_squad': {
        const count = Math.max(1, seg.amount ?? 6);
        const kind: ActiveEnemySquad['kind'] = count >= 14 ? 'brute' : seg.z < -120 && Math.abs(seg.z) % 2 < 1 ? 'shooter' : 'grunt';
        this.spawnEnemySquad(laneX, seg.z, count, seg.hp ?? 28, kind, 2.2);
        break;
      }
      case 'prisoner_cage':
        this.spawnStructure('cage', laneX, seg.z, 1.35, 1.35, seg.hp ?? 75, seg.amount ?? 5);
        break;
      case 'destructible_wall':
        this.spawnStructure('wall', laneX, seg.z, 2.6, 0.65, seg.hp ?? 120, seg.amount ?? 4);
        break;
      case 'tower':
        this.spawnStructure('tower', laneX, seg.z, 1.2, 1.2, seg.hp ?? 150, seg.amount ?? 5);
        break;
      case 'secret_room':
        this.spawnStructure('secret_vault', laneX > 0 ? halfW - 1.15 : -halfW + 1.15, seg.z, 1.3, 1.3, 1, seg.amount ?? 12);
        break;
      case 'converter':
        this.spawnStructure('converter', laneX, seg.z, 1.4, 1.2, 1, seg.amount ?? 6);
        break;
      case 'generator':
        this.spawnStructure('generator', laneX, seg.z, 1.1, 1.1, 1, seg.amount ?? 8);
        break;
      case 'buy_pad':
        this.spawnBuyPad(laneX, seg.z, seg.unitReward ?? 'tank', seg.cost ?? 60, seg.amount ?? 1);
        break;
      case 'merge_allies':
        this.spawnMergeAllies(laneX, seg.z, seg.amount ?? 6);
        break;
      case 'rotating_saw':
        this.spawnRotatingSaw(laneX, seg.z, seg.width ?? 3.6);
        break;
      case 'moving_platform':
        this.spawnMovingPlatform(laneX, seg.z, seg.width ?? 4.0);
        break;
      case 'crumbling_bridge':
        this.spawnGroundHazard('crumbling_bridge', laneX, seg.z, 2.2, 3.2, 0x92400e);
        break;
      case 'lava_zone':
        this.spawnGroundHazard('lava', laneX, seg.z, 2.3, 3.2, 0xf97316);
        break;
      case 'ice_patch':
        this.spawnGroundHazard('ice', laneX, seg.z, 2.9, 4.2, 0x7dd3fc);
        break;
      case 'water_current':
        this.spawnGroundHazard('water', laneX, seg.z, 3.2, 4.0, 0x06b6d4);
        break;
      case 'teleporter':
        this.spawnTeleporter(laneX, seg.z, seg.z - 14);
        break;
      case 'magnet':
        this.spawnMagnet(laneX, seg.z);
        break;
      case 'pickup_buff':
        this.spawnBuffOrb(laneX, seg.z, seg.buffKind ?? 'shield');
        break;
      case 'coin_line': {
        const count = seg.amount ?? 5;
        for (let i = 0; i < count; i++) {
          this.spawnCoin(laneX, seg.z - i * 2.1);
        }
        break;
      }
    }
  }

  private spawnGate(x: number, z: number, halfW: number, spec: GateSpec, pairId: number, side: 'left' | 'right'): void {
    const positive = spec.op === 'add' || spec.op === 'mul';
    const sub = spec.risky ? 'РИСК!' : spec.shootable ? 'СТРЕЛЯЙ ↑' : '';
    const tex = createGateTexture(spec.label, sub, positive, !!spec.risky, !!spec.shootable, spec.op, spec.value);
    const theme = getGateThemeColors(spec.op, spec.value, !!spec.risky);

    const frame = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({
      color: theme.post,
      metalness: 0.62,
      roughness: 0.2,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.85,
      roughness: 0.18,
    });
    const pGeo = new THREE.CylinderGeometry(0.24, 0.28, 3.85, 12);
    const pL = new THREE.Mesh(pGeo, postMat);
    pL.position.set(-halfW + 0.18, 1.92, 0);
    const pR = new THREE.Mesh(pGeo, postMat);
    pR.position.set(halfW - 0.18, 1.92, 0);

    // Golden spherical finial caps & plinth bases
    const ballGeo = new THREE.SphereGeometry(0.32, 10, 8);
    const bL = new THREE.Mesh(ballGeo, goldMat);
    bL.position.set(-halfW + 0.18, 3.92, 0);
    const bR = new THREE.Mesh(ballGeo, goldMat);
    bR.position.set(halfW - 0.18, 3.92, 0);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 - 0.2, 0.26, 0.34), postMat);
    topBeam.position.set(0, 3.72, 0);

    // Luminous translucent energy pane (toneMapped:false keeps colors vibrant and saturated!)
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW * 1.9, 3.35),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.96, side: THREE.DoubleSide, toneMapped: false })
    );
    panel.position.set(0, 1.92, 0);

    // Additive radial light pool decal cast on the bridge floor beneath the gate!
    const glowPool = new THREE.Mesh(
      new THREE.PlaneGeometry(halfW * 2.3, 4.6),
      new THREE.MeshBasicMaterial({
        map: createFloorGlowTexture(theme.glow),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.72,
      })
    );
    glowPool.rotation.x = -Math.PI / 2;
    glowPool.position.set(0, 0.04, 1.25);

    frame.add(pL, pR, bL, bR, topBeam, panel, glowPool);
    frame.position.set(x, 0, z);
    this.root.add(frame);

    this.gates.push({
      id: this.nextId++,
      x,
      z,
      halfW,
      spec: { ...spec },
      mesh: panel,
      frame,
      triggered: false,
      shotAccum: 0,
      pairId,
      side,
    });
  }

  refreshGateLabel(gate: ActiveGate): void {
    const sym = gate.spec.op === 'add' ? '+' : gate.spec.op === 'sub' ? '-' : gate.spec.op === 'mul' ? '×' : '÷';
    gate.spec.label = `${sym}${gate.spec.value}`;
    const positive = gate.spec.op === 'add' || gate.spec.op === 'mul';
    const sub = gate.spec.risky ? 'РИСК!' : gate.spec.shootable ? 'СТРЕЛЯЙ ↑' : '';
    const mat = gate.mesh.material as THREE.MeshBasicMaterial;
    mat.map?.dispose();
    mat.map = createGateTexture(gate.spec.label, sub, positive, !!gate.spec.risky, !!gate.spec.shootable, gate.spec.op, gate.spec.value);
    mat.needsUpdate = true;
  }

  spawnEnemySquad(
    x: number,
    z: number,
    count: number,
    unitHp: number,
    kind: ActiveEnemySquad['kind'],
    speed: number,
    aggroRange = 26
  ): ActiveEnemySquad {
    const tex = createCrowdBubbleTexture(`${count}`, true, kind === 'tank' ? 'ТАНК' : kind === 'brute' ? 'ЭЛИТА' : '');
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
    sprite.renderOrder = 18;
    sprite.scale.set(2.55, 1.4, 1);
    sprite.position.set(x, kind === 'brute' ? 3.4 : 2.8, z);
    this.root.add(sprite);

    const squad: ActiveEnemySquad = {
      id: this.nextId++,
      x,
      z,
      count,
      maxCount: count,
      unitHp,
      hpBuffer: 0,
      speed,
      aggroRange,
      kind,
      fireTimer: Math.random() * 1.2,
      rewardGold: Math.max(8, Math.round(count * (kind === 'tank' ? 18 : kind === 'brute' ? 9 : 4.5))),
      labelSprite: sprite,
      alive: true,
      lastLabelCount: count,
    };
    this.enemies.push(squad);
    return squad;
  }

  private spawnStructure(
    kind: ActiveStructure['kind'],
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    hp: number,
    rewardAmount: number
  ): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    let hpFill: THREE.Mesh | undefined;

    if (kind === 'cage') {
      const barMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.3 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.25, 2.3), new THREE.MeshStandardMaterial({ color: 0x475569 }));
      base.position.y = 0.12;
      g.add(base);
      for (const sx of [-0.95, 0, 0.95]) {
        for (const sz of [-0.95, 0.95]) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), barMat);
          bar.position.set(sx, 1.15, sz);
          g.add(bar);
        }
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 2.4), barMat);
      roof.position.y = 2.3;
      g.add(roof);
      // Glowing ally silhouettes inside
      const allyOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      allyOrb.position.y = 1.05;
      g.add(allyOrb);
      const tex = createLabelTexture(`+${rewardAmount}`, 'СПАСИ!', '#0284c7', '#fde047');
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(2.5, 1.25, 1);
      sp.position.y = 3.2;
      g.add(sp);
    } else if (kind === 'wall') {
      // Stylized wooden crate barricade matching reference Panel 6
      const crateMat = new THREE.MeshStandardMaterial({ map: createWoodCrateTexture(), roughness: 0.65, metalness: 0.1 });
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 2.3, halfD * 2), crateMat);
      wMesh.position.y = 1.15;
      wMesh.castShadow = true;
      g.add(wMesh);
    } else if (kind === 'tower') {
      // Stilted watchtower matching reference Panel 6
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });
      const roofMat = new THREE.MeshStandardMaterial({ color: this.world.enemyPrimary, roughness: 0.35 });
      for (const sx of [-0.75, 0.75]) {
        for (const sz of [-0.75, 0.75]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 6), woodMat);
          leg.position.set(sx, 1.8, sz);
          g.add(leg);
        }
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 2.3), woodMat);
      deck.position.y = 3.65;
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.3, 4), roofMat);
      top.rotation.y = Math.PI / 4;
      top.position.y = 5.2;
      g.add(deck, top);
    } else if (kind === 'secret_vault') {
      const chest = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 1.35, 1.4),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.25, emissive: 0xd97706, emissiveIntensity: 0.45 })
      );
      chest.position.y = 0.7;
      const tex = createLabelTexture('СЕКРЕТ', `+${rewardAmount} 💎`, '#7c3aed', '#fde047');
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(2.8, 1.4, 1);
      sp.position.y = 2.4;
      g.add(chest, sp);
    } else if (kind === 'converter') {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 1.5, 0.28, 12),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.6 })
      );
      pad.position.y = 0.14;
      const tex = createLabelTexture('ОБМЕН', `💰→+${rewardAmount}`, '#047857', '#6ee7b7');
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(2.6, 1.3, 1);
      sp.position.y = 1.9;
      g.add(pad, sp);
    } else if (kind === 'generator') {
      const pylon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 0),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.8 })
      );
      pylon.position.y = 1.6;
      const tex = createLabelTexture('ГЕНЕРАТОР', `+${rewardAmount}⚡`, '#0369a1', '#bae6fd');
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(2.6, 1.3, 1);
      sp.position.y = 3.1;
      g.add(pylon, sp);
    }

    if (hp > 5) {
      const bg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.34), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      bg.position.set(0, kind === 'tower' ? 5.1 : 3.2, 0.3);
      hpFill = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 0.22), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      hpFill.position.set(0, kind === 'tower' ? 5.1 : 3.2, 0.33);
      g.add(bg, hpFill);
    }

    this.root.add(g);
    this.structures.push({
      id: this.nextId++,
      kind,
      x,
      z,
      halfW,
      halfD,
      hp,
      maxHp: hp,
      rewardAmount,
      mesh: g,
      hpFill,
      fireTimer: 0.8,
      triggered: false,
      alive: true,
    });
  }

  private spawnBuyPad(x: number, z: number, unitReward: UnitId, cost: number, amount: number): void {
    const g = new THREE.Group();
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.6, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0xca8a04, emissiveIntensity: 0.55 })
    );
    pad.position.y = 0.12;
    const nameMap: Record<UnitId, string> = {
      infantry: 'ПЕХОТА',
      marksman: 'СТРЕЛКИ',
      vanguard: 'ЩИТЫ',
      tank: 'ТАНК',
      artillery: 'ГАУБИЦА',
      rocketeer: 'РСЗО',
      mech: 'РОБОТ',
      airsupport: 'ДРОН',
    };
    const tex = createLabelTexture(`+${amount} ${nameMap[unitReward]}`, `${cost}💰`, '#854d0e', '#fde047');
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(2.9, 1.45, 1);
    sp.position.y = 1.9;
    g.add(pad, sp);
    g.position.set(x, 0, z);
    this.root.add(g);

    this.hazards.push({
      id: this.nextId++,
      kind: 'buy_pad',
      x,
      z,
      baseX: x,
      halfW: 1.55,
      halfD: 1.55,
      phase: 0,
      mesh: g,
      triggered: false,
      activeTimer: 0,
      unitReward,
      cost,
      amount,
    });
  }

  private spawnMergeAllies(x: number, z: number, amount: number): void {
    const g = new THREE.Group();
    const orb = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x3b82f6, emissiveIntensity: 0.7 })
    );
    orb.position.y = 0.14;
    const tex = createLabelTexture(`+${amount}`, 'СОЮЗНИКИ', '#1d4ed8', '#93c5fd');
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(2.5, 1.25, 1);
    sp.position.y = 1.9;
    g.add(orb, sp);
    g.position.set(x, 0, z);
    this.root.add(g);

    this.hazards.push({
      id: this.nextId++,
      kind: 'merge_allies',
      x,
      z,
      baseX: x,
      halfW: 1.6,
      halfD: 1.6,
      phase: 0,
      mesh: g,
      triggered: false,
      activeTimer: 0,
      amount,
    });
  }

  private spawnRotatingSaw(x: number, z: number, width: number): void {
    // Chunky bright red spiked hazard trap matching reference Panel 6!
    const g = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.38, width * 0.44, 0.48, 12),
      new THREE.MeshStandardMaterial({ color: 0xef233c, metalness: 0.35, roughness: 0.25 })
    );
    disc.position.y = 0.26;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(width * 0.24, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4, roughness: 0.22 })
    );
    dome.position.y = 0.56;
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.85, roughness: 0.15 });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.88, 6), spikeMat);
      spike.position.set(Math.cos(ang) * width * 0.38, 0.38, Math.sin(ang) * width * 0.38);
      spike.rotation.z = -Math.cos(ang) * 1.15;
      spike.rotation.x = Math.sin(ang) * 1.15;
      g.add(spike);
    }
    const topSpike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.82, 6), spikeMat);
    topSpike.position.y = 1.12;
    g.add(disc, dome, topSpike);
    g.position.set(x, 0, z);
    this.root.add(g);

    this.hazards.push({
      id: this.nextId++,
      kind: 'saw',
      x,
      z,
      baseX: x,
      halfW: width * 0.45,
      halfD: 1.0,
      phase: Math.random() * Math.PI * 2,
      mesh: g,
      triggered: false,
      activeTimer: 0,
    });
  }

  private spawnMovingPlatform(x: number, z: number, width: number): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.42, 3.0),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.3 })
    );
    mesh.position.set(x, 0.25, z);
    this.root.add(mesh);
    this.hazards.push({
      id: this.nextId++,
      kind: 'moving_platform',
      x,
      z,
      baseX: 0,
      halfW: width * 0.5,
      halfD: 1.5,
      phase: Math.random() * Math.PI * 2,
      mesh,
      triggered: false,
      activeTimer: 0,
    });
  }

  private spawnGroundHazard(kind: 'crumbling_bridge' | 'lava' | 'ice' | 'water', x: number, z: number, halfW: number, halfD: number, color: number): void {
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: kind === 'lava' ? 0xea580c : kind === 'ice' ? 0x0284c7 : 0x000000,
      emissiveIntensity: kind === 'lava' ? 0.65 : kind === 'ice' ? 0.25 : 0,
      transparent: kind !== 'crumbling_bridge',
      opacity: kind === 'lava' ? 0.92 : kind === 'ice' || kind === 'water' ? 0.72 : 1,
      roughness: kind === 'ice' ? 0.1 : 0.6,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.16, halfD * 2), mat);
    mesh.position.set(x, 0.06, z);
    this.root.add(mesh);
    this.hazards.push({
      id: this.nextId++,
      kind,
      x,
      z,
      baseX: x,
      halfW,
      halfD,
      phase: Math.random() * Math.PI * 2,
      mesh,
      triggered: false,
      activeTimer: 0,
    });
  }

  private spawnTeleporter(x: number, z: number, destZ: number): void {
    // Ornate stone-arch glowing cyan vortex portal matching reference Panel 7!
    const g = new THREE.Group();
    const archMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.45, roughness: 0.35 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.34, 10, 22, Math.PI), archMat);
    arch.position.y = 1.1;
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 0.65), archMat);
    pL.position.set(-1.75, 0.68, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 0.65), archMat);
    pR.position.set(1.75, 0.68, 0);
    const core = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 22),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    core.position.y = 1.45;
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({ map: createFloorGlowTexture('#22d3ee'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.78 })
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.04;
    g.add(arch, pL, pR, core, glow);
    g.position.set(x, 0, z);
    this.root.add(g);

    this.hazards.push({
      id: this.nextId++,
      kind: 'teleporter',
      x,
      z,
      baseX: x,
      halfW: 1.5,
      halfD: 1.5,
      phase: 0,
      mesh: g,
      triggered: false,
      activeTimer: 0,
      pairedZ: destZ,
    });
  }

  private spawnMagnet(x: number, z: number): void {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 1),
      new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xdb2777, emissiveIntensity: 0.7 })
    );
    core.position.y = 1.4;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.1;
    g.add(core, ring);
    g.position.set(x, 0, z);
    this.root.add(g);

    this.hazards.push({
      id: this.nextId++,
      kind: 'magnet',
      x,
      z,
      baseX: x,
      halfW: 4.5,
      halfD: 4.5,
      phase: 0,
      mesh: g,
      triggered: false,
      activeTimer: 0,
    });
  }

  private spawnBuffOrb(x: number, z: number, buffKind: NonNullable<LevelSegmentSpec['buffKind']>): void {
    const colors: Record<string, number> = {
      speed: 0x22c55e,
      time_slow: 0x38bdf8,
      shield: 0x06b6d4,
      clone_surge: 0xa855f7,
      overdrive: 0xf97316,
      crystal_chest: 0xeab308,
    };
    const labels: Record<string, string> = {
      speed: 'УСКОРЕНИЕ',
      time_slow: 'ЗАМЕДЛЕНИЕ',
      shield: 'ЩИТ',
      clone_surge: 'КЛОНЫ +8',
      overdrive: 'ОГОНЬ ×1.8',
      crystal_chest: 'КРИСТАЛЛЫ',
    };
    const col = colors[buffKind] ?? 0x38bdf8;
    const g = new THREE.Group();
    if (buffKind === 'speed') {
      // Glowing green chevron speed boost ramp (Panel 7!)
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.22, 3.8),
        new THREE.MeshBasicMaterial({ map: createSpeedChevronTexture() })
      );
      ramp.rotation.x = 0.12;
      ramp.position.y = 0.28;
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 4.8),
        new THREE.MeshBasicMaterial({ map: createFloorGlowTexture('#4ade80'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.68 })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.04;
      g.add(ramp, glow);
    } else {
      const orb = new THREE.Mesh(
        buffKind === 'crystal_chest' ? new THREE.OctahedronGeometry(0.85, 0) : new THREE.SphereGeometry(0.75, 14, 12),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.95, metalness: 0.35 })
      );
      orb.position.y = 1.3;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: createLabelTexture(labels[buffKind] ?? 'БОНУС', '', '#0f172a', '#fde047'), transparent: true })
      );
      sp.scale.set(2.4, 1.0, 1);
      sp.position.y = 2.6;
      g.add(orb, sp);
    }
    g.position.set(x, 0, z);
    this.root.add(g);

    this.hazards.push({
      id: this.nextId++,
      kind: 'buff',
      x,
      z,
      baseX: x,
      halfW: 1.25,
      halfD: 1.25,
      phase: Math.random() * Math.PI * 2,
      mesh: g,
      triggered: false,
      activeTimer: 0,
      buffKind,
    });
  }

  private spawnCoin(x: number, z: number): void {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.4, metalness: 0.85, roughness: 0.2 })
    );
    coin.rotation.x = Math.PI / 2;
    coin.position.set(x, 0.9, z);
    this.root.add(coin);
    this.hazards.push({
      id: this.nextId++,
      kind: 'coin',
      x,
      z,
      baseX: x,
      halfW: 1.1,
      halfD: 1.1,
      phase: Math.random() * Math.PI * 2,
      mesh: coin,
      triggered: false,
      activeTimer: 0,
      amount: 10,
    });
  }

  updateVisuals(dt: number, playerX: number, playerZ: number): void {
    this.animTime += dt;

    // Update animated hazards
    for (const h of this.hazards) {
      if (h.triggered && (h.kind === 'coin' || h.kind === 'buff' || h.kind === 'merge_allies' || h.kind === 'buy_pad')) {
        h.mesh.visible = false;
        continue;
      }
      if (h.kind === 'saw') {
        h.mesh.rotation.y += dt * 7.5;
        h.x = Math.sin(this.animTime * 1.65 + h.phase) * (this.trackWidth * 0.34);
        h.mesh.position.x = h.x;
      } else if (h.kind === 'moving_platform') {
        h.x = Math.sin(this.animTime * 1.4 + h.phase) * (this.trackWidth * 0.32);
        h.mesh.position.x = h.x;
      } else if (h.kind === 'coin') {
        h.mesh.rotation.z += dt * 4.2;
        h.mesh.position.y = 0.85 + Math.sin(this.animTime * 4 + h.phase) * 0.18;
      } else if (h.kind === 'buff' || h.kind === 'magnet' || h.kind === 'teleporter') {
        h.mesh.rotation.y += dt * 2.2;
      } else if (h.kind === 'crumbling_bridge' && h.triggered) {
        h.mesh.position.y -= dt * 3.8;
      }
    }

    // Update structure hp bars & pulsing
    for (const s of this.structures) {
      if (!s.alive) {
        s.mesh.visible = false;
        continue;
      }
      if (s.hpFill) {
        const pct = Math.max(0.001, s.hp / s.maxHp);
        s.hpFill.scale.x = pct;
        (s.hpFill.material as THREE.MeshBasicMaterial).color.setHex(pct > 0.5 ? 0x22c55e : pct > 0.25 ? 0xf59e0b : 0xef4444);
      }
      if (s.kind === 'generator') {
        s.mesh.children[0].rotation.y += dt * 3.2;
      }
    }

    // Render enemy crowds using multi-part instanced rigs
    const indices = { grunt: 0, brute: 0, shooter: 0, tank: 0 };
    const golden = 2.399963229728653;

    for (const sq of this.enemies) {
      if (!sq.alive || sq.count <= 0) {
        sq.labelSprite.visible = false;
        continue;
      }
      sq.labelSprite.visible = true;
      sq.labelSprite.position.set(sq.x, sq.kind === 'brute' ? 3.2 : 2.6, sq.z);
      if (sq.lastLabelCount !== sq.count) {
        sq.lastLabelCount = sq.count;
        const mat = sq.labelSprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.map = createCrowdBubbleTexture(`${sq.count}`, true, sq.kind === 'tank' ? 'ТАНК' : sq.kind === 'brute' ? 'ЭЛИТА' : '');
        mat.needsUpdate = true;
      }

      const rig = this.enemyRigs[sq.kind];
      const visCount = Math.min(sq.count, sq.kind === 'tank' ? 4 : sq.kind === 'brute' ? 8 : 22);
      const yaw = Math.atan2(playerX - sq.x, playerZ - sq.z);

      for (let i = 0; i < visCount; i++) {
        const idx = indices[sq.kind];
        if (idx >= rig.maxCount) break;
        const rad = Math.sqrt(i + 0.3) * (sq.kind === 'tank' ? 1.55 : sq.kind === 'brute' ? 0.95 : 0.65);
        const ang = i * golden;
        setRigInstance(
          rig,
          idx,
          sq.x + Math.cos(ang) * rad,
          0,
          sq.z + Math.sin(ang) * rad * 0.72,
          yaw,
          sq.kind === 'brute' ? 1.15 : 1.0,
          this.animTime * 9.2 + i * 0.7
        );
        indices[sq.kind]++;
      }
    }

    finalizeRig(this.enemyRigs.grunt, indices.grunt);
    finalizeRig(this.enemyRigs.brute, indices.brute);
    finalizeRig(this.enemyRigs.shooter, indices.shooter);
    finalizeRig(this.enemyRigs.tank, indices.tank);
  }

  getFinishZ(): number {
    return this.finishZ;
  }

  removeAllEnemiesAndStructures(): void {
    for (const sq of this.enemies) {
      sq.alive = false;
      this.root.remove(sq.labelSprite);
    }
    this.enemies = [];
    for (const st of this.structures) {
      st.alive = false;
      this.root.remove(st.mesh);
    }
    this.structures = [];
  }
}
