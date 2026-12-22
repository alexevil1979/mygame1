export type UnitId =
  | 'infantry'
  | 'marksman'
  | 'vanguard'
  | 'tank'
  | 'artillery'
  | 'rocketeer'
  | 'mech'
  | 'airsupport';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export type ProjectileStyle =
  | 'bullet'
  | 'sniper'
  | 'shield_pulse'
  | 'cannon'
  | 'mortar'
  | 'missile'
  | 'plasma'
  | 'laser';

export interface UnitConfig {
  id: UnitId;
  name: string;
  role: string;
  icon: string;
  rarity: Rarity;
  color: number;
  accentColor: number;
  baseHp: number;
  baseDamage: number;
  fireRate: number; // shots per second
  range: number;
  projectileSpeed: number;
  projectileStyle: ProjectileStyle;
  splashRadius: number;
  powerWeight: number;
  squadScale: number; // visual scale multiplier
  fieldCost: number; // run gold cost on buy pad
  builderCost: number; // Army Builder budget cost
  unlockCostCurrency: 'gold' | 'crystals' | 'rareCores';
  unlockCost: number;
  baseUpgradeGold: number;
  formationRow: 'front' | 'mid' | 'rear' | 'air';
  visualCap: number;
  description: string;
}

export const UNITS: UnitConfig[] = [
  {
    id: 'infantry',
    name: 'Пехота',
    role: 'Автоматический огонь',
    icon: '👥',
    rarity: 'common',
    color: 0x2563eb,
    accentColor: 0x60a5fa,
    baseHp: 28,
    baseDamage: 7,
    fireRate: 2.0,
    range: 28,
    projectileSpeed: 54,
    projectileStyle: 'bullet',
    splashRadius: 0,
    powerWeight: 1,
    squadScale: 1.0,
    fieldCost: 35,
    builderCost: 10,
    unlockCostCurrency: 'gold',
    unlockCost: 0,
    baseUpgradeGold: 80,
    formationRow: 'mid',
    visualCap: 110,
    description: 'Надёжные штурмовики с быстрым автоматическим огнём.',
  },
  {
    id: 'marksman',
    name: 'Стрелки',
    role: 'Дальний пробивающий выстрел',
    icon: '🎯',
    rarity: 'common',
    color: 0x0284c7,
    accentColor: 0x38bdf8,
    baseHp: 20,
    baseDamage: 16,
    fireRate: 1.05,
    range: 42,
    projectileSpeed: 80,
    projectileStyle: 'sniper',
    splashRadius: 0,
    powerWeight: 1.6,
    squadScale: 1.0,
    fieldCost: 55,
    builderCost: 16,
    unlockCostCurrency: 'gold',
    unlockCost: 350,
    baseUpgradeGold: 130,
    formationRow: 'rear',
    visualCap: 55,
    description: 'Дальнобойные снайперы, эффективно поражающие ворота и башни.',
  },
  {
    id: 'vanguard',
    name: 'Щитоносцы',
    role: 'Энергощит и авангард',
    icon: '🛡️',
    rarity: 'rare',
    color: 0x0891b2,
    accentColor: 0x22d3ee,
    baseHp: 78,
    baseDamage: 9,
    fireRate: 1.35,
    range: 22,
    projectileSpeed: 42,
    projectileStyle: 'shield_pulse',
    splashRadius: 0,
    powerWeight: 2.2,
    squadScale: 1.12,
    fieldCost: 75,
    builderCost: 24,
    unlockCostCurrency: 'gold',
    unlockCost: 900,
    baseUpgradeGold: 220,
    formationRow: 'front',
    visualCap: 45,
    description: 'Бронированные защитники первой линии с энергетическими щитами.',
  },
  {
    id: 'tank',
    name: 'Танки',
    role: 'Броня и взрывные снаряды',
    icon: '🚜',
    rarity: 'rare',
    color: 0x1d4ed8,
    accentColor: 0xfacc15,
    baseHp: 190,
    baseDamage: 46,
    fireRate: 0.72,
    range: 34,
    projectileSpeed: 46,
    projectileStyle: 'cannon',
    splashRadius: 2.8,
    powerWeight: 6.5,
    squadScale: 1.35,
    fieldCost: 180,
    builderCost: 55,
    unlockCostCurrency: 'crystals',
    unlockCost: 45,
    baseUpgradeGold: 420,
    formationRow: 'mid',
    visualCap: 18,
    description: 'Тяжёлая бронетехника, разносящая вражеские отряды по площади.',
  },
  {
    id: 'artillery',
    name: 'Артиллерия',
    role: 'Навесной фугасный огонь',
    icon: '💣',
    rarity: 'epic',
    color: 0x4f46e5,
    accentColor: 0xf97316,
    baseHp: 85,
    baseDamage: 88,
    fireRate: 0.5,
    range: 48,
    projectileSpeed: 32,
    projectileStyle: 'mortar',
    splashRadius: 4.2,
    powerWeight: 8.5,
    squadScale: 1.25,
    fieldCost: 240,
    builderCost: 75,
    unlockCostCurrency: 'crystals',
    unlockCost: 90,
    baseUpgradeGold: 620,
    formationRow: 'rear',
    visualCap: 14,
    description: 'Дальнобойные гаубицы, обрушивающие навесные взрывы на толпы и боссов.',
  },
  {
    id: 'rocketeer',
    name: 'Ракетные установки',
    role: 'Самонаводящийся залп',
    icon: '🚀',
    rarity: 'epic',
    color: 0x7c3aed,
    accentColor: 0xf43f5e,
    baseHp: 110,
    baseDamage: 62,
    fireRate: 0.85,
    range: 46,
    projectileSpeed: 40,
    projectileStyle: 'missile',
    splashRadius: 3.1,
    powerWeight: 9.5,
    squadScale: 1.25,
    fieldCost: 280,
    builderCost: 85,
    unlockCostCurrency: 'crystals',
    unlockCost: 140,
    baseUpgradeGold: 780,
    formationRow: 'rear',
    visualCap: 14,
    description: 'Мобильные РСЗО с ракетами, преследующими приоритетные цели.',
  },
  {
    id: 'mech',
    name: 'Боевые роботы',
    role: 'Двойная плазма и мощь',
    icon: '🤖',
    rarity: 'legendary',
    color: 0x0f766e,
    accentColor: 0x5eead4,
    baseHp: 340,
    baseDamage: 110,
    fireRate: 1.25,
    range: 36,
    projectileSpeed: 58,
    projectileStyle: 'plasma',
    splashRadius: 2.2,
    powerWeight: 16,
    squadScale: 1.55,
    fieldCost: 420,
    builderCost: 130,
    unlockCostCurrency: 'rareCores',
    unlockCost: 18,
    baseUpgradeGold: 1200,
    formationRow: 'front',
    visualCap: 12,
    description: 'Легендарные шагающие экзо-роботы с разрушительными плазменными пушками.',
  },
  {
    id: 'airsupport',
    name: 'Воздушная поддержка',
    role: 'Штурмовой дрон сверху',
    icon: '🛸',
    rarity: 'legendary',
    color: 0x0ea5e9,
    accentColor: 0xfef08a,
    baseHp: 220,
    baseDamage: 92,
    fireRate: 2.1,
    range: 44,
    projectileSpeed: 76,
    projectileStyle: 'laser',
    splashRadius: 1.8,
    powerWeight: 18,
    squadScale: 1.35,
    fieldCost: 480,
    builderCost: 150,
    unlockCostCurrency: 'rareCores',
    unlockCost: 28,
    baseUpgradeGold: 1500,
    formationRow: 'air',
    visualCap: 10,
    description: 'Неуязвимые к наземным ловушкам штурмовые дроны с лазерным огнём.',
  },
];

export const UNIT_MAP: Record<UnitId, UnitConfig> = UNITS.reduce((acc, u) => {
  acc[u.id] = u;
  return acc;
}, {} as Record<UnitId, UnitConfig>);

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#94a3b8',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#fbbf24',
};

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Обычный',
  rare: 'Редкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
};

export function getUnitUpgradeCost(unitId: UnitId, currentLevel: number): number {
  const cfg = UNIT_MAP[unitId];
  return Math.round(cfg.baseUpgradeGold * Math.pow(1.48, Math.max(0, currentLevel - 1)));
}

export function getUnitLevelMultiplier(level: number): number {
  return 1 + Math.max(0, level - 1) * 0.22;
}
