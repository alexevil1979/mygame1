import { WORLDS, getWorldById } from './worlds';

export type MechanicTag =
  | 'gates'
  | 'shoot_gates'
  | 'split_merge'
  | 'prisoners'
  | 'buy_pads'
  | 'generators'
  | 'converters'
  | 'risky_gates'
  | 'moving_platform'
  | 'crumbling_bridge'
  | 'lava_zone'
  | 'ice_patch'
  | 'water_current'
  | 'teleporter'
  | 'magnet'
  | 'rotating_saw'
  | 'destructible_wall'
  | 'secret_route'
  | 'bonus_room'
  | 'speed_boost'
  | 'time_slow'
  | 'shield_field'
  | 'towers';

export interface GateSpec {
  op: 'add' | 'sub' | 'mul' | 'div';
  value: number;
  label: string;
  risky?: boolean;
  riskyPenalty?: string;
  shootable?: boolean;
}

export interface LevelSegmentSpec {
  z: number;
  type:
    | 'gate_pair'
    | 'split_fork'
    | 'merge_allies'
    | 'prisoner_cage'
    | 'buy_pad'
    | 'generator'
    | 'converter'
    | 'enemy_squad'
    | 'tower'
    | 'destructible_wall'
    | 'rotating_saw'
    | 'moving_platform'
    | 'crumbling_bridge'
    | 'lava_zone'
    | 'ice_patch'
    | 'water_current'
    | 'teleporter'
    | 'magnet'
    | 'secret_room'
    | 'pickup_buff'
    | 'coin_line';
  lane?: number; // -1, 0, 1
  width?: number;
  leftGate?: GateSpec;
  rightGate?: GateSpec;
  amount?: number;
  hp?: number;
  buffKind?: 'speed' | 'time_slow' | 'shield' | 'clone_surge' | 'overdrive' | 'crystal_chest';
  unitReward?: 'infantry' | 'marksman' | 'vanguard' | 'tank' | 'artillery' | 'rocketeer' | 'mech' | 'airsupport';
  cost?: number;
  secondaryValue?: number;
}

export interface LevelConfig {
  levelNumber: number; // 1..120+
  worldId: number;
  indexInWorld: number; // 1..10
  title: string;
  isHandcrafted: boolean;
  isMiniBoss: boolean;
  isWorldBoss: boolean;
  trackLength: number;
  trackWidth: number;
  forwardSpeed: number;
  difficulty: number;
  hasBoss: boolean;
  bossHpMult: number;
  mechanics: MechanicTag[];
  segments: LevelSegmentSpec[];
  rewardGold: number;
  rewardCrystals: number;
  rewardRareCores: number;
  rewardTokens: number;
  starTargets: [number, number, number]; // score thresholds
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGate(op: GateSpec['op'], value: number, shootable = false, risky = false, riskyPenalty?: string): GateSpec {
  const symbol = op === 'add' ? '+' : op === 'sub' ? '-' : op === 'mul' ? '×' : '÷';
  return {
    op,
    value,
    label: `${symbol}${value}`,
    shootable,
    risky,
    riskyPenalty,
  };
}

function buildHandcraftedIntro(levelNumber: number): LevelConfig | null {
  const world = getWorldById(1);
  if (levelNumber === 1) {
    return {
      levelNumber: 1,
      worldId: 1,
      indexInWorld: 1,
      title: 'Первый марш',
      isHandcrafted: true,
      isMiniBoss: false,
      isWorldBoss: false,
      trackLength: 175,
      trackWidth: 10.5,
      forwardSpeed: 10.2,
      difficulty: 1.0,
      hasBoss: false,
      bossHpMult: 0.45,
      mechanics: ['gates', 'prisoners', 'speed_boost', 'coin_line' as MechanicTag].slice(0, 3) as MechanicTag[],
      segments: [
        { z: -26, type: 'gate_pair', leftGate: makeGate('add', 5), rightGate: makeGate('add', 2) },
        { z: -48, type: 'coin_line', lane: -0.45, amount: 6 },
        { z: -56, type: 'enemy_squad', lane: 0.35, amount: 3, hp: 22 },
        { z: -76, type: 'gate_pair', leftGate: makeGate('mul', 2), rightGate: makeGate('add', 6) },
        { z: -98, type: 'prisoner_cage', lane: -0.4, amount: 5, hp: 65 },
        { z: -102, type: 'pickup_buff', lane: 0.45, buffKind: 'shield' },
        { z: -124, type: 'enemy_squad', lane: 0, amount: 6, hp: 26 },
        { z: -144, type: 'gate_pair', leftGate: makeGate('add', 10), rightGate: makeGate('sub', 4) },
        { z: -158, type: 'pickup_buff', lane: 0, buffKind: 'speed' },
      ],
      rewardGold: 220,
      rewardCrystals: 8,
      rewardRareCores: 0,
      rewardTokens: 1,
      starTargets: [100, 260, 460],
    };
  }
  if (levelNumber === 2) {
    return {
      levelNumber: 2,
      worldId: 1,
      indexInWorld: 2,
      title: 'Развилка у замка',
      isHandcrafted: true,
      isMiniBoss: false,
      isWorldBoss: false,
      trackLength: 195,
      trackWidth: 10.5,
      forwardSpeed: 10.5,
      difficulty: 1.15,
      hasBoss: false,
      bossHpMult: 0.55,
      mechanics: ['gates', 'shoot_gates', 'split_merge', 'rotating_saw', 'buy_pads'],
      segments: [
        { z: -26, type: 'gate_pair', leftGate: makeGate('add', 4, true), rightGate: makeGate('add', 7) },
        { z: -50, type: 'rotating_saw', lane: 0, width: 3.4 },
        { z: -64, type: 'buy_pad', lane: 0.45, unitReward: 'marksman', cost: 40, amount: 3 },
        { z: -84, type: 'split_fork', leftGate: makeGate('mul', 2), rightGate: makeGate('add', 10) },
        { z: -108, type: 'enemy_squad', lane: -0.35, amount: 7, hp: 28 },
        { z: -112, type: 'merge_allies', lane: 0.4, amount: 6 },
        { z: -136, type: 'destructible_wall', lane: 0, hp: 110, amount: 4 },
        {
          z: -160,
          type: 'gate_pair',
          leftGate: makeGate('add', 12),
          rightGate: makeGate('mul', 3, false, true, 'Скорость врагов +20%'),
        },
        { z: -172, type: 'enemy_squad', lane: 0, amount: 9, hp: 32 },
      ],
      rewardGold: 280,
      rewardCrystals: 10,
      rewardRareCores: 0,
      rewardTokens: 1,
      starTargets: [140, 320, 560],
    };
  }
  if (levelNumber === 3) {
    return {
      levelNumber: 3,
      worldId: 1,
      indexInWorld: 3,
      title: 'Осада бастиона',
      isHandcrafted: true,
      isMiniBoss: false,
      isWorldBoss: false,
      trackLength: 210,
      trackWidth: 10.5,
      forwardSpeed: 10.8,
      difficulty: 1.3,
      hasBoss: false,
      bossHpMult: 0.65,
      mechanics: ['towers', 'generators', 'prisoners', 'secret_route', 'converters'],
      segments: [
        { z: -26, type: 'gate_pair', leftGate: makeGate('add', 8), rightGate: makeGate('mul', 2) },
        { z: -48, type: 'generator', lane: -0.42, amount: 8 },
        { z: -58, type: 'tower', lane: 0.42, hp: 160, amount: 4 },
        { z: -84, type: 'secret_room', lane: -0.78, amount: 12 },
        { z: -96, type: 'converter', lane: 0.25, amount: 6 },
        { z: -118, type: 'enemy_squad', lane: 0, amount: 10, hp: 34 },
        { z: -140, type: 'prisoner_cage', lane: 0.45, amount: 7, hp: 120 },
        { z: -142, type: 'pickup_buff', lane: -0.45, buffKind: 'overdrive' },
        { z: -168, type: 'gate_pair', leftGate: makeGate('add', 15, true), rightGate: makeGate('mul', 2) },
        { z: -188, type: 'tower', lane: 0, hp: 220, amount: 6 },
      ],
      rewardGold: 340,
      rewardCrystals: 12,
      rewardRareCores: 1,
      rewardTokens: 1,
      starTargets: [180, 420, 720],
    };
  }
  void world;
  return null;
}

export function generateLevelConfig(levelNumber: number): LevelConfig {
  const safeNum = Math.max(1, Math.floor(levelNumber));
  const handcrafted = buildHandcraftedIntro(safeNum);
  if (handcrafted) return handcrafted;

  const worldId = Math.min(WORLDS.length, Math.floor((safeNum - 1) / 10) + 1);
  const indexInWorld = ((safeNum - 1) % 10) + 1;
  const world = getWorldById(worldId);
  const rng = mulberry32(safeNum * 7919 + worldId * 104729);

  const isWorldBoss = indexInWorld === 10;
  const isMiniBoss = indexInWorld === 5;
  const hasBoss = isWorldBoss || isMiniBoss;

  const difficulty = 1 + (safeNum - 1) * 0.16 + (worldId - 1) * 0.22;
  const trackLength = Math.min(310, 185 + indexInWorld * 10 + (isWorldBoss ? 25 : 0));
  const trackWidth = 10.8;
  const forwardSpeed = Math.min(15.2, 10.4 + (worldId - 1) * 0.28 + indexInWorld * 0.08);

  const hazardToSegment = (h: string): LevelSegmentSpec['type'] => {
    switch (h) {
      case 'lava_zone': return 'lava_zone';
      case 'ice_patch': return 'ice_patch';
      case 'water_current':
      case 'whirlpool': return 'water_current';
      case 'teleporter': return 'teleporter';
      case 'magnet': return 'magnet';
      case 'moving_platform': return 'moving_platform';
      case 'crumbling_bridge': return 'crumbling_bridge';
      case 'destructible_wall': return 'destructible_wall';
      case 'laser_gate':
      case 'minefield':
      case 'rotating_saw':
      default: return 'rotating_saw';
    }
  };

  const mechanicsSet = new Set<MechanicTag>(['gates', 'prisoners']);
  const segments: LevelSegmentSpec[] = [];

  const spacing = isWorldBoss ? 22 : 21;
  const usableEnd = trackLength - (hasBoss ? 48 : 30);

  let step = 0;
  for (let dist = 26; dist < usableEnd; dist += spacing) {
    const z = -dist;
    const lanePick = (rng() - 0.5) * 1.1;

    if (step === 0) {
      const addA = Math.round(5 + worldId * 2 + rng() * 6);
      const addB = rng() > 0.45 ? 2 : Math.round(addA + 4);
      segments.push({
        z,
        type: 'gate_pair',
        leftGate: makeGate('add', addA, rng() > 0.45),
        rightGate: rng() > 0.45 ? makeGate('mul', addB === 2 ? 2 : 2) : makeGate('add', addB),
      });
      if (rng() > 0.4) mechanicsSet.add('shoot_gates');
    } else if (step % 5 === 1) {
      const roll = rng();
      if (roll < 0.34) {
        const type = hazardToSegment(world.primaryHazard);
        segments.push({ z, type, lane: lanePick * 0.4, width: 3.8 + rng() * 1.2, hp: Math.round(90 * difficulty) });
        mechanicsSet.add(world.primaryHazard === 'minefield' || world.primaryHazard === 'laser_gate' ? 'rotating_saw' : (world.primaryHazard as MechanicTag));
      } else if (roll < 0.68) {
        const type = hazardToSegment(world.secondaryHazard);
        segments.push({ z, type, lane: -lanePick * 0.35, width: 3.6 + rng() * 1.2, hp: Math.round(95 * difficulty) });
        mechanicsSet.add(world.secondaryHazard === 'minefield' || world.secondaryHazard === 'laser_gate' ? 'rotating_saw' : (world.secondaryHazard as MechanicTag));
      } else {
        segments.push({
          z,
          type: 'split_fork',
          leftGate: makeGate('add', Math.round(8 + worldId * 3)),
          rightGate: makeGate('mul', rng() > 0.5 ? 2 : 3),
        });
        mechanicsSet.add('split_merge');
      }
    } else if (step % 5 === 2) {
      const subRoll = rng();
      if (subRoll < 0.45) {
        segments.push({
          z,
          type: 'enemy_squad',
          lane: (rng() - 0.5) * 0.7,
          amount: Math.round(5 + difficulty * 3.4 + rng() * 5),
          hp: Math.round(24 * difficulty),
        });
      } else if (subRoll < 0.72) {
        segments.push({
          z,
          type: 'tower',
          lane: rng() > 0.5 ? 0.42 : -0.42,
          hp: Math.round(140 * difficulty),
          amount: Math.round(3 + difficulty * 1.5),
        });
        mechanicsSet.add('towers');
      } else {
        segments.push({
          z,
          type: 'destructible_wall',
          lane: 0,
          hp: Math.round(130 * difficulty),
          amount: Math.round(4 + difficulty),
        });
        mechanicsSet.add('destructible_wall');
      }
      if (rng() > 0.4) {
        segments.push({
          z: z - 6,
          type: 'coin_line',
          lane: rng() > 0.5 ? 0.48 : -0.48,
          amount: 5 + Math.floor(rng() * 4),
        });
      }
    } else if (step % 5 === 3) {
      const specialRoll = rng();
      if (specialRoll < 0.25) {
        segments.push({
          z,
          type: 'prisoner_cage',
          lane: rng() > 0.5 ? -0.4 : 0.4,
          amount: Math.round(4 + worldId * 1.5 + rng() * 5),
          hp: Math.round(70 * difficulty),
        });
      } else if (specialRoll < 0.48) {
        const unitPool: Array<LevelSegmentSpec['unitReward']> =
          worldId >= 7
            ? ['tank', 'artillery', 'rocketeer', 'mech', 'airsupport']
            : worldId >= 3
              ? ['marksman', 'vanguard', 'tank', 'artillery']
              : ['infantry', 'marksman', 'vanguard', 'tank'];
        const chosen = unitPool[Math.floor(rng() * unitPool.length)]!;
        segments.push({
          z,
          type: 'buy_pad',
          lane: rng() > 0.5 ? 0.42 : -0.42,
          unitReward: chosen,
          cost: Math.round(50 + worldId * 18 + (chosen === 'mech' || chosen === 'airsupport' ? 120 : chosen === 'tank' ? 60 : 0)),
          amount: chosen === 'infantry' || chosen === 'marksman' ? 4 : 1,
        });
        mechanicsSet.add('buy_pads');
      } else if (specialRoll < 0.68) {
        segments.push({
          z,
          type: 'generator',
          lane: rng() > 0.5 ? -0.35 : 0.35,
          amount: Math.round(6 + worldId * 2),
        });
        mechanicsSet.add('generators');
      } else if (specialRoll < 0.84) {
        segments.push({
          z,
          type: 'converter',
          lane: 0,
          amount: Math.round(6 + worldId * 2),
        });
        mechanicsSet.add('converters');
      } else {
        segments.push({
          z,
          type: 'secret_room',
          lane: rng() > 0.5 ? 0.78 : -0.78,
          amount: Math.round(10 + worldId * 3),
        });
        mechanicsSet.add('secret_route');
        mechanicsSet.add('bonus_room');
      }
      if (rng() > 0.35) {
        const buffs: Array<NonNullable<LevelSegmentSpec['buffKind']>> = ['speed', 'time_slow', 'shield', 'clone_surge', 'overdrive', 'crystal_chest'];
        const b = buffs[Math.floor(rng() * buffs.length)];
        segments.push({ z: z - 4, type: 'pickup_buff', lane: rng() > 0.5 ? 0.45 : -0.45, buffKind: b });
        if (b === 'speed') mechanicsSet.add('speed_boost');
        if (b === 'time_slow') mechanicsSet.add('time_slow');
        if (b === 'shield') mechanicsSet.add('shield_field');
      }
    } else {
      const risky = rng() > 0.55;
      const bigAdd = Math.round((8 + worldId * 4 + rng() * 14) * (rng() > 0.8 ? 2 : 1));
      const mult = rng() > 0.85 ? 5 : rng() > 0.45 ? 3 : 2;
      const leftGate =
        rng() > 0.42
          ? makeGate('mul', mult, rng() > 0.5, risky, risky ? 'Минус 20% отряда при прорыве' : undefined)
          : makeGate('add', bigAdd, rng() > 0.5);
      const rightGate =
        risky
          ? makeGate('add', Math.round(bigAdd * 1.4), false, true, 'Враги ускоряются')
          : rng() > 0.5
            ? makeGate('sub', Math.round(3 + worldId * 2))
            : makeGate('div', 2);
      if (risky) mechanicsSet.add('risky_gates');
      segments.push({ z, type: 'gate_pair', leftGate, rightGate });
      if (rng() > 0.55) {
        segments.push({ z: z - 10, type: 'merge_allies', lane: (rng() - 0.5) * 0.5, amount: Math.round(4 + worldId) });
      }
    }
    step++;
  }

  // Final gauntlet enemy squad before finish / boss
  segments.push({
    z: -(trackLength - (hasBoss ? 36 : 20)),
    type: 'enemy_squad',
    lane: 0,
    amount: Math.round(8 + difficulty * 4.5),
    hp: Math.round(28 * difficulty),
  });

  const stageNames = [
    'Авангардный прорыв',
    'Врата испытаний',
    'Долина ловушек',
    'Перекрёсток легионов',
    'Крепость стражей',
    'Тракт завоевателя',
    'Каньон бурь',
    'Линия обороны',
    'Преддверие цитадели',
    `Трон: ${world.boss.name}`,
  ];

  const rewardGold = Math.round((200 + safeNum * 42) * world.rewardMultiplier * (isWorldBoss ? 1.85 : isMiniBoss ? 1.4 : 1));
  const rewardCrystals = Math.round((6 + worldId * 2 + (isWorldBoss ? 18 : isMiniBoss ? 8 : 0)) * (safeNum > 100 ? 1.25 : 1));
  const rewardRareCores = isWorldBoss ? 3 + Math.floor(worldId / 2) : isMiniBoss ? 1 : safeNum % 4 === 0 ? 1 : 0;
  const rewardTokens = isWorldBoss ? 4 : isMiniBoss ? 2 : 1;

  return {
    levelNumber: safeNum,
    worldId,
    indexInWorld,
    title: stageNames[indexInWorld - 1] ?? `Этап ${indexInWorld}`,
    isHandcrafted: isMiniBoss || isWorldBoss,
    isMiniBoss,
    isWorldBoss,
    trackLength,
    trackWidth,
    forwardSpeed,
    difficulty,
    hasBoss,
    bossHpMult: isWorldBoss ? 1.0 + Math.floor((safeNum - 1) / 120) * 0.6 : isMiniBoss ? 0.55 : 0.4,
    mechanics: Array.from(mechanicsSet),
    segments,
    rewardGold,
    rewardCrystals,
    rewardRareCores,
    rewardTokens,
    starTargets: [
      Math.round(140 * difficulty),
      Math.round(320 * difficulty),
      Math.round(560 * difficulty),
    ],
  };
}

export const TOTAL_CAMPAIGN_LEVELS = 120;

const cachedLevels = new Map<number, LevelConfig>();

export function getLevelConfig(levelNumber: number): LevelConfig {
  const key = Math.max(1, Math.floor(levelNumber));
  let cfg = cachedLevels.get(key);
  if (!cfg) {
    cfg = generateLevelConfig(key);
    cachedLevels.set(key, cfg);
  }
  return cfg;
}

export function getLevelsForWorld(worldId: number): LevelConfig[] {
  const start = (worldId - 1) * 10 + 1;
  const list: LevelConfig[] = [];
  for (let i = 0; i < 10; i++) {
    list.push(getLevelConfig(start + i));
  }
  return list;
}
