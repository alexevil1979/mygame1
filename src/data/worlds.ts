export type RoadTextureType =
  | 'medieval_stone'
  | 'roman_tile'
  | 'fantasy_marble'
  | 'cyber_asphalt'
  | 'space_deck'
  | 'desert_sandstone'
  | 'jungle_ruin'
  | 'ice_glacier'
  | 'volcanic_basalt'
  | 'wasteland_highway'
  | 'underwater_coral'
  | 'mech_steel';

export type SceneryStyle =
  | 'castles'
  | 'aqueducts'
  | 'crystals'
  | 'skyscrapers'
  | 'station_rings'
  | 'pyramids'
  | 'palms'
  | 'icebergs'
  | 'volcanoes'
  | 'ruins'
  | 'corals'
  | 'giant_mechs';

export type BossArchetype =
  | 'knight'
  | 'colossus'
  | 'arcane_golem'
  | 'cyber_titan'
  | 'dreadnought'
  | 'sphinx'
  | 'hydra'
  | 'frost_behemoth'
  | 'magma_overlord'
  | 'juggernaut'
  | 'kraken'
  | 'omega_titan';

export type HazardAffinity =
  | 'rotating_saw'
  | 'destructible_wall'
  | 'teleporter'
  | 'magnet'
  | 'moving_platform'
  | 'crumbling_bridge'
  | 'water_current'
  | 'ice_patch'
  | 'lava_zone'
  | 'minefield'
  | 'whirlpool'
  | 'laser_gate';

export interface BossSpec {
  name: string;
  title: string;
  archetype: BossArchetype;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  baseHp: number;
  baseDamage: number;
  scale: number;
  phasePatterns: [string, string, string];
}

export interface WorldConfig {
  id: number;
  name: string;
  nameEn: string;
  description: string;
  icon: string;
  musicPreset: number;
  roadTexture: RoadTextureType;
  sceneryStyle: SceneryStyle;
  primaryHazard: HazardAffinity;
  secondaryHazard: HazardAffinity;
  enemyFaction: string;
  enemyPrimary: number;
  enemyAccent: number;
  skyTop: string;
  skyBottom: string;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  roadTint: number;
  railColor: number;
  groundColor: number;
  ambientParticleColor: number;
  rewardMultiplier: number;
  unlockStars: number;
  boss: BossSpec;
}

export const WORLDS: WorldConfig[] = [
  {
    id: 1,
    name: 'Средневековое королевство',
    nameEn: 'Medieval Kingdom',
    description: 'Каменные тракты, замковые башни и легионы железных рыцарей.',
    icon: '🏰',
    musicPreset: 0,
    roadTexture: 'medieval_stone',
    sceneryStyle: 'castles',
    primaryHazard: 'rotating_saw',
    secondaryHazard: 'destructible_wall',
    enemyFaction: 'Орден Чёрного Щита',
    enemyPrimary: 0xdc2626,
    enemyAccent: 0xfbbf24,
    skyTop: '#2563eb',
    skyBottom: '#bae6fd',
    fogColor: 0x93c5fd,
    fogNear: 55,
    fogFar: 185,
    sunColor: 0xfff7ed,
    sunIntensity: 1.8,
    hemiSky: 0xdbeafe,
    hemiGround: 0x4d7c0f,
    roadTint: 0xe5e7eb,
    railColor: 0x78716c,
    groundColor: 0x4d7c0f,
    ambientParticleColor: 0xfef08a,
    rewardMultiplier: 1.0,
    unlockStars: 0,
    boss: {
      name: 'Железный Король Мордред',
      title: 'Страж Цитадели',
      archetype: 'knight',
      primaryColor: 0x334155,
      secondaryColor: 0xb91c1c,
      accentColor: 0xfbbf24,
      baseHp: 900,
      baseDamage: 14,
      scale: 2.3,
      phasePatterns: ['volley', 'slam', 'enrage'],
    },
  },
  {
    id: 2,
    name: 'Древний Рим',
    nameEn: 'Ancient Rome',
    description: 'Мраморные форумы, акведуки и железные когорты преторианцев.',
    icon: '🏛️',
    musicPreset: 0,
    roadTexture: 'roman_tile',
    sceneryStyle: 'aqueducts',
    primaryHazard: 'destructible_wall',
    secondaryHazard: 'moving_platform',
    enemyFaction: 'Тёмный Сенат',
    enemyPrimary: 0x991b1b,
    enemyAccent: 0xf59e0b,
    skyTop: '#1d4ed8',
    skyBottom: '#fde68a',
    fogColor: 0xfde68a,
    fogNear: 55,
    fogFar: 180,
    sunColor: 0xffedd5,
    sunIntensity: 1.9,
    hemiSky: 0xfef3c7,
    hemiGround: 0x65a30d,
    roadTint: 0xfef3c7,
    railColor: 0xd6d3d1,
    groundColor: 0x84a94d,
    ambientParticleColor: 0xfde68a,
    rewardMultiplier: 1.25,
    unlockStars: 6,
    boss: {
      name: 'Колосс Цезаря',
      title: 'Бронзовый Титан',
      archetype: 'colossus',
      primaryColor: 0xb45309,
      secondaryColor: 0x7f1d1d,
      accentColor: 0xfef08a,
      baseHp: 1550,
      baseDamage: 19,
      scale: 2.5,
      phasePatterns: ['volley', 'laser_sweep', 'enrage'],
    },
  },
  {
    id: 3,
    name: 'Фантастическая империя',
    nameEn: 'Fantasy Empire',
    description: 'Парящие кристаллы, рунные врата и армии арканных стражей.',
    icon: '✨',
    musicPreset: 1,
    roadTexture: 'fantasy_marble',
    sceneryStyle: 'crystals',
    primaryHazard: 'teleporter',
    secondaryHazard: 'rotating_saw',
    enemyFaction: 'Алый Ковен',
    enemyPrimary: 0x9333ea,
    enemyAccent: 0xf43f5e,
    skyTop: '#4c1d95',
    skyBottom: '#c4b5fd',
    fogColor: 0x7c3aed,
    fogNear: 55,
    fogFar: 185,
    sunColor: 0xf5d0fe,
    sunIntensity: 1.75,
    hemiSky: 0xddd6fe,
    hemiGround: 0x312e81,
    roadTint: 0xe9d5ff,
    railColor: 0xc084fc,
    groundColor: 0x3b0764,
    ambientParticleColor: 0xe879f9,
    rewardMultiplier: 1.55,
    unlockStars: 14,
    boss: {
      name: 'Аркановый Голем',
      title: 'Повелитель Рун',
      archetype: 'arcane_golem',
      primaryColor: 0x581c87,
      secondaryColor: 0xe11d48,
      accentColor: 0x38bdf8,
      baseHp: 2350,
      baseDamage: 24,
      scale: 2.6,
      phasePatterns: ['volley', 'meteor', 'enrage'],
    },
  },
  {
    id: 4,
    name: 'Футуристический мегаполис',
    nameEn: 'Futuristic Megapolis',
    description: 'Неоновые магистрали, дроны и синтетические штурмовики.',
    icon: '🌆',
    musicPreset: 2,
    roadTexture: 'cyber_asphalt',
    sceneryStyle: 'skyscrapers',
    primaryHazard: 'magnet',
    secondaryHazard: 'laser_gate',
    enemyFaction: 'Синдикат Нексус',
    enemyPrimary: 0xf43f5e,
    enemyAccent: 0x22d3ee,
    skyTop: '#0f172a',
    skyBottom: '#312e81',
    fogColor: 0x1e1b4b,
    fogNear: 55,
    fogFar: 185,
    sunColor: 0xe0f2fe,
    sunIntensity: 1.65,
    hemiSky: 0x38bdf8,
    hemiGround: 0x1e1b4b,
    roadTint: 0x475569,
    railColor: 0x06b6d4,
    groundColor: 0x0f172a,
    ambientParticleColor: 0x22d3ee,
    rewardMultiplier: 1.9,
    unlockStars: 22,
    boss: {
      name: 'Кибер-Титан V9',
      title: 'Голографический Каратель',
      archetype: 'cyber_titan',
      primaryColor: 0x0f172a,
      secondaryColor: 0xf43f5e,
      accentColor: 0x22d3ee,
      baseHp: 3400,
      baseDamage: 29,
      scale: 2.7,
      phasePatterns: ['laser_sweep', 'volley', 'enrage'],
    },
  },
  {
    id: 5,
    name: 'Космическая станция',
    nameEn: 'Space Station',
    description: 'Орбитальные мосты, телепорты и гравитационные аномалии.',
    icon: '🚀',
    musicPreset: 2,
    roadTexture: 'space_deck',
    sceneryStyle: 'station_rings',
    primaryHazard: 'moving_platform',
    secondaryHazard: 'teleporter',
    enemyFaction: 'Флот Пустоты',
    enemyPrimary: 0xe11d48,
    enemyAccent: 0xa855f7,
    skyTop: '#020617',
    skyBottom: '#1e293b',
    fogColor: 0x0f172a,
    fogNear: 60,
    fogFar: 195,
    sunColor: 0xf8fafc,
    sunIntensity: 1.85,
    hemiSky: 0x60a5fa,
    hemiGround: 0x0f172a,
    roadTint: 0x94a3b8,
    railColor: 0x38bdf8,
    groundColor: 0x020617,
    ambientParticleColor: 0xe0f2fe,
    rewardMultiplier: 2.3,
    unlockStars: 32,
    boss: {
      name: 'Орбитальный Дредноут',
      title: 'Разрушитель Звёзд',
      archetype: 'dreadnought',
      primaryColor: 0x1e293b,
      secondaryColor: 0xef4444,
      accentColor: 0x38bdf8,
      baseHp: 4600,
      baseDamage: 34,
      scale: 2.8,
      phasePatterns: ['meteor', 'laser_sweep', 'enrage'],
    },
  },
  {
    id: 6,
    name: 'Пустыня',
    nameEn: 'Desert',
    description: 'Песчаные бури, древние пирамиды и хрупкие мосты над каньоном.',
    icon: '🏜️',
    musicPreset: 1,
    roadTexture: 'desert_sandstone',
    sceneryStyle: 'pyramids',
    primaryHazard: 'crumbling_bridge',
    secondaryHazard: 'rotating_saw',
    enemyFaction: 'Кочевники Бури',
    enemyPrimary: 0xc2410c,
    enemyAccent: 0xfacc15,
    skyTop: '#ea580c',
    skyBottom: '#fef08a',
    fogColor: 0xfed7aa,
    fogNear: 50,
    fogFar: 170,
    sunColor: 0xfff7ed,
    sunIntensity: 2.0,
    hemiSky: 0xfef3c7,
    hemiGround: 0xb45309,
    roadTint: 0xfde68a,
    railColor: 0xb45309,
    groundColor: 0xd97706,
    ambientParticleColor: 0xfef08a,
    rewardMultiplier: 2.75,
    unlockStars: 42,
    boss: {
      name: 'Сфинкс-Шагоход Анубиса',
      title: 'Властелин Дюн',
      archetype: 'sphinx',
      primaryColor: 0xd97706,
      secondaryColor: 0x451a03,
      accentColor: 0x38bdf8,
      baseHp: 6100,
      baseDamage: 40,
      scale: 2.8,
      phasePatterns: ['volley', 'slam', 'enrage'],
    },
  },
  {
    id: 7,
    name: 'Джунгли',
    nameEn: 'Jungle',
    description: 'Храмы среди лиан, водные потоки и токсичные ловушки.',
    icon: '🌴',
    musicPreset: 0,
    roadTexture: 'jungle_ruin',
    sceneryStyle: 'palms',
    primaryHazard: 'water_current',
    secondaryHazard: 'crumbling_bridge',
    enemyFaction: 'Клан Ягуара',
    enemyPrimary: 0xbe123c,
    enemyAccent: 0x84cc16,
    skyTop: '#065f46',
    skyBottom: '#a7f3d0',
    fogColor: 0x6ee7b7,
    fogNear: 50,
    fogFar: 175,
    sunColor: 0xfef9c3,
    sunIntensity: 1.75,
    hemiSky: 0xa7f3d0,
    hemiGround: 0x14532d,
    roadTint: 0xd1fae5,
    railColor: 0x15803d,
    groundColor: 0x166534,
    ambientParticleColor: 0x86efac,
    rewardMultiplier: 3.25,
    unlockStars: 52,
    boss: {
      name: 'Меха-Гидра Храма',
      title: 'Хранительница Леса',
      archetype: 'hydra',
      primaryColor: 0x065f46,
      secondaryColor: 0xdc2626,
      accentColor: 0xfacc15,
      baseHp: 7900,
      baseDamage: 46,
      scale: 2.9,
      phasePatterns: ['volley', 'meteor', 'enrage'],
    },
  },
  {
    id: 8,
    name: 'Ледяная планета',
    nameEn: 'Ice Planet',
    description: 'Скользкие ледники, крио-барьеры и морозные колоссы.',
    icon: '❄️',
    musicPreset: 1,
    roadTexture: 'ice_glacier',
    sceneryStyle: 'icebergs',
    primaryHazard: 'ice_patch',
    secondaryHazard: 'moving_platform',
    enemyFaction: 'Легион Вьюги',
    enemyPrimary: 0x2563eb,
    enemyAccent: 0xec4899,
    skyTop: '#0284c7',
    skyBottom: '#e0f2fe',
    fogColor: 0xbae6fd,
    fogNear: 55,
    fogFar: 185,
    sunColor: 0xf0f9ff,
    sunIntensity: 1.9,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x0369a1,
    roadTint: 0xe0f2fe,
    railColor: 0x38bdf8,
    groundColor: 0x7dd3fc,
    ambientParticleColor: 0xffffff,
    rewardMultiplier: 3.85,
    unlockStars: 64,
    boss: {
      name: 'Крио-Бегемот',
      title: 'Сердце Вечной Зимы',
      archetype: 'frost_behemoth',
      primaryColor: 0x0284c7,
      secondaryColor: 0x1e3a8a,
      accentColor: 0x67e8f9,
      baseHp: 10200,
      baseDamage: 52,
      scale: 3.0,
      phasePatterns: ['slam', 'laser_sweep', 'enrage'],
    },
  },
  {
    id: 9,
    name: 'Вулканический мир',
    nameEn: 'Volcanic World',
    description: 'Лавовые реки, обсидиановые мосты и огненные големы.',
    icon: '🌋',
    musicPreset: 2,
    roadTexture: 'volcanic_basalt',
    sceneryStyle: 'volcanoes',
    primaryHazard: 'lava_zone',
    secondaryHazard: 'crumbling_bridge',
    enemyFaction: 'Пепельная Орда',
    enemyPrimary: 0xf97316,
    enemyAccent: 0xfef08a,
    skyTop: '#450a0a',
    skyBottom: '#ea580c',
    fogColor: 0x7c2d12,
    fogNear: 50,
    fogFar: 170,
    sunColor: 0xfdba74,
    sunIntensity: 1.9,
    hemiSky: 0xfb923c,
    hemiGround: 0x450a0a,
    roadTint: 0x57534e,
    railColor: 0xf97316,
    groundColor: 0x292524,
    ambientParticleColor: 0xf97316,
    rewardMultiplier: 4.5,
    unlockStars: 76,
    boss: {
      name: 'Магмовый Владыка Игнис',
      title: 'Князь Вулкана',
      archetype: 'magma_overlord',
      primaryColor: 0x292524,
      secondaryColor: 0xea580c,
      accentColor: 0xfef08a,
      baseHp: 13200,
      baseDamage: 60,
      scale: 3.0,
      phasePatterns: ['meteor', 'slam', 'enrage'],
    },
  },
  {
    id: 10,
    name: 'Постапокалипсис',
    nameEn: 'Post-Apocalypse',
    description: 'Разрушенные трассы, минные поля и бронированные рейдеры.',
    icon: '☢️',
    musicPreset: 2,
    roadTexture: 'wasteland_highway',
    sceneryStyle: 'ruins',
    primaryHazard: 'minefield',
    secondaryHazard: 'destructible_wall',
    enemyFaction: 'Стальные Рейдеры',
    enemyPrimary: 0xca8a04,
    enemyAccent: 0xef4444,
    skyTop: '#44403c',
    skyBottom: '#a8a29e',
    fogColor: 0x78716c,
    fogNear: 50,
    fogFar: 175,
    sunColor: 0xfef3c7,
    sunIntensity: 1.7,
    hemiSky: 0xd6d3d1,
    hemiGround: 0x44403c,
    roadTint: 0x78716c,
    railColor: 0xd97706,
    groundColor: 0x57534e,
    ambientParticleColor: 0xfde047,
    rewardMultiplier: 5.3,
    unlockStars: 88,
    boss: {
      name: 'Джаггернаут Пустоши',
      title: 'Бронепоезд Смерти',
      archetype: 'juggernaut',
      primaryColor: 0x44403c,
      secondaryColor: 0xb91c1c,
      accentColor: 0xfacc15,
      baseHp: 17000,
      baseDamage: 68,
      scale: 3.1,
      phasePatterns: ['volley', 'slam', 'enrage'],
    },
  },
  {
    id: 11,
    name: 'Подводный мир',
    nameEn: 'Underwater',
    description: 'Коралловые каньоны, сильные течения и бездонные стражи.',
    icon: '🌊',
    musicPreset: 1,
    roadTexture: 'underwater_coral',
    sceneryStyle: 'corals',
    primaryHazard: 'water_current',
    secondaryHazard: 'whirlpool',
    enemyFaction: 'Левиафаны Бездны',
    enemyPrimary: 0xbe185d,
    enemyAccent: 0x2dd4bf,
    skyTop: '#083344',
    skyBottom: '#0891b2',
    fogColor: 0x0e7490,
    fogNear: 48,
    fogFar: 165,
    sunColor: 0x99f6e4,
    sunIntensity: 1.65,
    hemiSky: 0x22d3ee,
    hemiGround: 0x083344,
    roadTint: 0x67e8f9,
    railColor: 0x14b8a6,
    groundColor: 0x0c4a6e,
    ambientParticleColor: 0x99f6e4,
    rewardMultiplier: 6.2,
    unlockStars: 100,
    boss: {
      name: 'Меха-Кракен',
      title: 'Ужас Марианской Впадины',
      archetype: 'kraken',
      primaryColor: 0x115e59,
      secondaryColor: 0xbe185d,
      accentColor: 0x2dd4bf,
      baseHp: 21500,
      baseDamage: 76,
      scale: 3.2,
      phasePatterns: ['volley', 'laser_sweep', 'enrage'],
    },
  },
  {
    id: 12,
    name: 'Мир гигантских роботов',
    nameEn: 'Giant Mechs',
    description: 'Сборочные арены титанов, лазерные барьеры и финальная битва.',
    icon: '🤖',
    musicPreset: 2,
    roadTexture: 'mech_steel',
    sceneryStyle: 'giant_mechs',
    primaryHazard: 'laser_gate',
    secondaryHazard: 'magnet',
    enemyFaction: 'Империя Омега',
    enemyPrimary: 0xe11d48,
    enemyAccent: 0xfbbf24,
    skyTop: '#111827',
    skyBottom: '#4b5563',
    fogColor: 0x1f2937,
    fogNear: 55,
    fogFar: 190,
    sunColor: 0xfef3c7,
    sunIntensity: 1.85,
    hemiSky: 0x93c5fd,
    hemiGround: 0x1f2937,
    roadTint: 0x9ca3af,
    railColor: 0xf59e0b,
    groundColor: 0x111827,
    ambientParticleColor: 0xf59e0b,
    rewardMultiplier: 7.5,
    unlockStars: 115,
    boss: {
      name: 'Омега-Титан Prime',
      title: 'Абсолютный Механизм',
      archetype: 'omega_titan',
      primaryColor: 0x1f2937,
      secondaryColor: 0xe11d48,
      accentColor: 0xfbbf24,
      baseHp: 28000,
      baseDamage: 88,
      scale: 3.4,
      phasePatterns: ['laser_sweep', 'meteor', 'enrage'],
    },
  },
];

export function getWorldById(id: number): WorldConfig {
  const clamped = Math.max(1, Math.min(WORLDS.length, Math.floor(id)));
  return WORLDS[clamped - 1];
}
