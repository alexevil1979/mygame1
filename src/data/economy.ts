import type { Rarity, UnitId } from './units';

export type CurrencyId = 'gold' | 'crystals' | 'rareCores' | 'tokens';

export type UpgradeId =
  | 'startArmy'
  | 'moveSpeed'
  | 'damage'
  | 'fireRate'
  | 'defense'
  | 'health'
  | 'income'
  | 'bonusEfficiency'
  | 'abilityPower';

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  icon: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  formatValue: (level: number) => string;
}

export const UPGRADES: UpgradeConfig[] = [
  {
    id: 'startArmy',
    name: 'Стартовый отряд',
    icon: '👥',
    description: 'Дополнительные бойцы в начале каждого уровня.',
    baseCost: 90,
    costGrowth: 1.52,
    maxLevel: 30,
    formatValue: (lvl) => `${4 + lvl} бойц.`,
  },
  {
    id: 'moveSpeed',
    name: 'Скорость манёвра',
    icon: '⚡',
    description: 'Скорость перемещения армии влево и вправо.',
    baseCost: 75,
    costGrowth: 1.44,
    maxLevel: 25,
    formatValue: (lvl) => `${(100 + lvl * 6).toFixed(0)}%`,
  },
  {
    id: 'damage',
    name: 'Огневая мощь',
    icon: '🔫',
    description: 'Увеличивает урон всех подразделений армии.',
    baseCost: 110,
    costGrowth: 1.5,
    maxLevel: 40,
    formatValue: (lvl) => `+${lvl * 14}%`,
  },
  {
    id: 'fireRate',
    name: 'Скорострельность',
    icon: '🔥',
    description: 'Повышает частоту выстрелов и залпов.',
    baseCost: 120,
    costGrowth: 1.52,
    maxLevel: 30,
    formatValue: (lvl) => `+${lvl * 8}%`,
  },
  {
    id: 'defense',
    name: 'Броня и защита',
    icon: '🛡️',
    description: 'Снижает входящий урон от врагов и ловушек.',
    baseCost: 100,
    costGrowth: 1.48,
    maxLevel: 30,
    formatValue: (lvl) => `-${Math.min(72, lvl * 3)}%`,
  },
  {
    id: 'health',
    name: 'Здоровье бойцов',
    icon: '❤️',
    description: 'Повышает запас здоровья каждого юнита.',
    baseCost: 100,
    costGrowth: 1.48,
    maxLevel: 35,
    formatValue: (lvl) => `+${lvl * 16}%`,
  },
  {
    id: 'income',
    name: 'Доход с уровней',
    icon: '💰',
    description: 'Увеличивает награды золотом за прохождение.',
    baseCost: 130,
    costGrowth: 1.54,
    maxLevel: 30,
    formatValue: (lvl) => `+${lvl * 12}%`,
  },
  {
    id: 'bonusEfficiency',
    name: 'Эффективность бонусов',
    icon: '✨',
    description: 'Усиливает положительные ворота и длительность баффов.',
    baseCost: 150,
    costGrowth: 1.56,
    maxLevel: 25,
    formatValue: (lvl) => `+${lvl * 8}%`,
  },
  {
    id: 'abilityPower',
    name: 'Сила спецспособности',
    icon: '☄️',
    description: 'Увеличивает урон и щит орбитального удара.',
    baseCost: 160,
    costGrowth: 1.55,
    maxLevel: 25,
    formatValue: (lvl) => `+${lvl * 18}%`,
  },
];

export const UPGRADE_MAP: Record<UpgradeId, UpgradeConfig> = UPGRADES.reduce((acc, u) => {
  acc[u.id] = u;
  return acc;
}, {} as Record<UpgradeId, UpgradeConfig>);

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const cfg = UPGRADE_MAP[id];
  return Math.round(cfg.baseCost * Math.pow(cfg.costGrowth, currentLevel));
}

export interface ChestConfig {
  id: Rarity;
  name: string;
  icon: string;
  costCurrency: CurrencyId;
  cost: number;
  goldRange: [number, number];
  crystalsRange: [number, number];
  rareCoresRange: [number, number];
  tokensRange: [number, number];
  unitChance: number;
  guaranteedRarity?: Rarity;
}

export const CHESTS: ChestConfig[] = [
  {
    id: 'common',
    name: 'Обычный сундук',
    icon: '📦',
    costCurrency: 'gold',
    cost: 450,
    goldRange: [180, 420],
    crystalsRange: [5, 16],
    rareCoresRange: [0, 1],
    tokensRange: [0, 2],
    unitChance: 0.2,
  },
  {
    id: 'rare',
    name: 'Редкий сундук',
    icon: '🧰',
    costCurrency: 'crystals',
    cost: 35,
    goldRange: [450, 950],
    crystalsRange: [12, 30],
    rareCoresRange: [1, 4],
    tokensRange: [1, 4],
    unitChance: 0.45,
    guaranteedRarity: 'rare',
  },
  {
    id: 'epic',
    name: 'Эпический сундук',
    icon: '🔮',
    costCurrency: 'crystals',
    cost: 95,
    goldRange: [1200, 2600],
    crystalsRange: [25, 65],
    rareCoresRange: [4, 10],
    tokensRange: [3, 8],
    unitChance: 0.72,
    guaranteedRarity: 'epic',
  },
  {
    id: 'legendary',
    name: 'Легендарный сундук',
    icon: '👑',
    costCurrency: 'tokens',
    cost: 15,
    goldRange: [3200, 6800],
    crystalsRange: [60, 150],
    rareCoresRange: [10, 24],
    tokensRange: [5, 12],
    unitChance: 1.0,
    guaranteedRarity: 'legendary',
  },
];

export interface DailyReward {
  day: number;
  label: string;
  gold: number;
  crystals: number;
  rareCores: number;
  tokens: number;
  icon: string;
}

export const DAILY_REWARDS: DailyReward[] = [
  { day: 1, label: 'День 1', gold: 250, crystals: 10, rareCores: 0, tokens: 1, icon: '💰' },
  { day: 2, label: 'День 2', gold: 450, crystals: 15, rareCores: 1, tokens: 1, icon: '💎' },
  { day: 3, label: 'День 3', gold: 700, crystals: 20, rareCores: 2, tokens: 2, icon: '📦' },
  { day: 4, label: 'День 4', gold: 1000, crystals: 30, rareCores: 3, tokens: 2, icon: '⚡' },
  { day: 5, label: 'День 5', gold: 1400, crystals: 45, rareCores: 4, tokens: 3, icon: '🔮' },
  { day: 6, label: 'День 6', gold: 2000, crystals: 65, rareCores: 6, tokens: 4, icon: '🛡️' },
  { day: 7, label: 'День 7', gold: 3500, crystals: 120, rareCores: 12, tokens: 10, icon: '👑' },
];

export interface WeeklyQuestConfig {
  id: string;
  title: string;
  target: number;
  statKey: 'levelsWon' | 'enemiesKilled' | 'bossesKilled' | 'gatesPassed' | 'crystalsEarned';
  rewardGold: number;
  rewardCrystals: number;
  rewardTokens: number;
}

export const WEEKLY_QUESTS: WeeklyQuestConfig[] = [
  {
    id: 'wq_levels',
    title: 'Пройти 10 уровней',
    target: 10,
    statKey: 'levelsWon',
    rewardGold: 1200,
    rewardCrystals: 40,
    rewardTokens: 5,
  },
  {
    id: 'wq_enemies',
    title: 'Уничтожить 250 врагов',
    target: 250,
    statKey: 'enemiesKilled',
    rewardGold: 1000,
    rewardCrystals: 30,
    rewardTokens: 4,
  },
  {
    id: 'wq_bosses',
    title: 'Победить 5 боссов',
    target: 5,
    statKey: 'bossesKilled',
    rewardGold: 1800,
    rewardCrystals: 55,
    rewardTokens: 8,
  },
  {
    id: 'wq_gates',
    title: 'Пройти 60 ворот',
    target: 60,
    statKey: 'gatesPassed',
    rewardGold: 800,
    rewardCrystals: 25,
    rewardTokens: 3,
  },
];

export interface AchievementConfig {
  id: string;
  title: string;
  description: string;
  icon: string;
  stat:
    | 'totalLevelsCompleted'
    | 'totalEnemiesKilled'
    | 'totalBossesKilled'
    | 'maxArmyEver'
    | 'totalGatesPassed'
    | 'totalPrisonersRescued'
    | 'totalUpgradesBought'
    | 'unlockedUnitsCount'
    | 'unlockedWorldsCount'
    | 'totalGoldEarned'
    | 'totalStars'
    | 'prestigeLevel'
    | 'modesPlayedCount'
    | 'totalChestsOpened'
    | 'endlessBestDistance'
    | 'survivalBestWave';
  target: number;
  rewardGold: number;
  rewardCrystals: number;
  rewardTokens: number;
}

export const ACHIEVEMENTS: AchievementConfig[] = [
  { id: 'first_win', title: 'Первая победа', description: 'Пройдите 1 уровень кампании', icon: '🏁', stat: 'totalLevelsCompleted', target: 1, rewardGold: 150, rewardCrystals: 10, rewardTokens: 1 },
  { id: 'campaign_10', title: 'Командир авангарда', description: 'Пройдите 10 уровней', icon: '⚔️', stat: 'totalLevelsCompleted', target: 10, rewardGold: 600, rewardCrystals: 25, rewardTokens: 3 },
  { id: 'campaign_30', title: 'Маршал легиона', description: 'Пройдите 30 уровней', icon: '🎖️', stat: 'totalLevelsCompleted', target: 30, rewardGold: 1800, rewardCrystals: 60, rewardTokens: 6 },
  { id: 'campaign_60', title: 'Покоритель эпох', description: 'Пройдите 60 уровней', icon: '🌟', stat: 'totalLevelsCompleted', target: 60, rewardGold: 4200, rewardCrystals: 120, rewardTokens: 12 },
  { id: 'campaign_100', title: 'Легенда веков', description: 'Пройдите 100 уровней', icon: '👑', stat: 'totalLevelsCompleted', target: 100, rewardGold: 9000, rewardCrystals: 250, rewardTokens: 25 },
  { id: 'slayer_50', title: 'Натиск', description: 'Уничтожьте 50 врагов', icon: '💥', stat: 'totalEnemiesKilled', target: 50, rewardGold: 200, rewardCrystals: 10, rewardTokens: 1 },
  { id: 'slayer_500', title: 'Истребитель', description: 'Уничтожьте 500 врагов', icon: '🔥', stat: 'totalEnemiesKilled', target: 500, rewardGold: 900, rewardCrystals: 35, rewardTokens: 3 },
  { id: 'slayer_2500', title: 'Гроза армий', description: 'Уничтожьте 2 500 врагов', icon: '☄️', stat: 'totalEnemiesKilled', target: 2500, rewardGold: 3200, rewardCrystals: 100, rewardTokens: 8 },
  { id: 'boss_1', title: 'Охотник на титанов', description: 'Победите первого босса', icon: '🗡️', stat: 'totalBossesKilled', target: 1, rewardGold: 350, rewardCrystals: 18, rewardTokens: 2 },
  { id: 'boss_10', title: 'Убийца боссов', description: 'Победите 10 боссов', icon: '💀', stat: 'totalBossesKilled', target: 10, rewardGold: 1600, rewardCrystals: 60, rewardTokens: 6 },
  { id: 'boss_30', title: 'Повелитель титанов', description: 'Победите 30 боссов', icon: '🏆', stat: 'totalBossesKilled', target: 30, rewardGold: 4500, rewardCrystals: 150, rewardTokens: 15 },
  { id: 'army_50', title: 'Рота бойцов', description: 'Соберите армию из 50 бойцов', icon: '👥', stat: 'maxArmyEver', target: 50, rewardGold: 250, rewardCrystals: 12, rewardTokens: 1 },
  { id: 'army_150', title: 'Батальон', description: 'Соберите армию из 150 бойцов', icon: '👥', stat: 'maxArmyEver', target: 150, rewardGold: 900, rewardCrystals: 35, rewardTokens: 3 },
  { id: 'army_400', title: 'Неудержимый легион', description: 'Соберите армию из 400 бойцов', icon: '🚀', stat: 'maxArmyEver', target: 400, rewardGold: 2800, rewardCrystals: 90, rewardTokens: 8 },
  { id: 'gates_25', title: 'Тактик ворот', description: 'Пройдите 25 ворот', icon: '🚪', stat: 'totalGatesPassed', target: 25, rewardGold: 220, rewardCrystals: 10, rewardTokens: 1 },
  { id: 'gates_200', title: 'Мастер множителей', description: 'Пройдите 200 ворот', icon: '✖️', stat: 'totalGatesPassed', target: 200, rewardGold: 1100, rewardCrystals: 40, rewardTokens: 4 },
  { id: 'rescue_15', title: 'Освободитель', description: 'Спасите 15 заключённых бойцов', icon: '🔓', stat: 'totalPrisonersRescued', target: 15, rewardGold: 300, rewardCrystals: 15, rewardTokens: 2 },
  { id: 'upgrade_5', title: 'Инженер штаба', description: 'Купите 5 улучшений', icon: '🔧', stat: 'totalUpgradesBought', target: 5, rewardGold: 250, rewardCrystals: 12, rewardTokens: 1 },
  { id: 'upgrade_30', title: 'Генерал снабжения', description: 'Купите 30 улучшений', icon: '⚙️', stat: 'totalUpgradesBought', target: 30, rewardGold: 1500, rewardCrystals: 55, rewardTokens: 5 },
  { id: 'units_4', title: 'Разнородная армия', description: 'Откройте 4 типа подразделений', icon: '🧩', stat: 'unlockedUnitsCount', target: 4, rewardGold: 800, rewardCrystals: 30, rewardTokens: 3 },
  { id: 'units_8', title: 'Полный арсенал', description: 'Откройте все 8 типов подразделений', icon: '🛸', stat: 'unlockedUnitsCount', target: 8, rewardGold: 4500, rewardCrystals: 160, rewardTokens: 15 },
  { id: 'worlds_3', title: 'Путешественник', description: 'Откройте 3 мира', icon: '🌍', stat: 'unlockedWorldsCount', target: 3, rewardGold: 700, rewardCrystals: 30, rewardTokens: 3 },
  { id: 'worlds_12', title: 'Властитель вселенной', description: 'Откройте все 12 миров', icon: '🌌', stat: 'unlockedWorldsCount', target: 12, rewardGold: 6000, rewardCrystals: 200, rewardTokens: 20 },
  { id: 'gold_25k', title: 'Казначей', description: 'Заработайте 25 000 золота', icon: '💰', stat: 'totalGoldEarned', target: 25000, rewardGold: 1500, rewardCrystals: 50, rewardTokens: 5 },
  { id: 'stars_50', title: 'Звёздный стратег', description: 'Соберите 50 звёзд', icon: '⭐', stat: 'totalStars', target: 50, rewardGold: 1400, rewardCrystals: 50, rewardTokens: 5 },
  { id: 'chests_5', title: 'Искатель удачи', description: 'Откройте 5 сундуков', icon: '🧰', stat: 'totalChestsOpened', target: 5, rewardGold: 500, rewardCrystals: 25, rewardTokens: 2 },
  { id: 'modes_5', title: 'Мастер режимов', description: 'Сыграйте в 5 разных режимов', icon: '🎮', stat: 'modesPlayedCount', target: 5, rewardGold: 900, rewardCrystals: 40, rewardTokens: 4 },
  { id: 'endless_500', title: 'Марафонец', description: 'Пробегите 500 м в бесконечном режиме', icon: '♾️', stat: 'endlessBestDistance', target: 500, rewardGold: 900, rewardCrystals: 35, rewardTokens: 4 },
  { id: 'survival_5', title: 'Несокрушимый', description: 'Переживите 5 волн в Survival', icon: '🛡️', stat: 'survivalBestWave', target: 5, rewardGold: 1000, rewardCrystals: 40, rewardTokens: 4 },
  { id: 'prestige_1', title: 'Перерождение', description: 'Совершите первый Престиж', icon: '♻️', stat: 'prestigeLevel', target: 1, rewardGold: 2500, rewardCrystals: 100, rewardTokens: 10 },
];

export const PRESTIGE_REQUIREMENT_LEVELS = 20;

export function getPrestigeMultiplier(prestigeLevel: number): number {
  return 1 + prestigeLevel * 0.35;
}

export const CHEST_LOOT_UNITS: Record<Rarity, UnitId[]> = {
  common: ['infantry', 'marksman'],
  rare: ['vanguard', 'tank'],
  epic: ['artillery', 'rocketeer'],
  legendary: ['mech', 'airsupport'],
};
