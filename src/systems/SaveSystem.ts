import type { CurrencyId, UpgradeId } from '../data/economy';
import type { GameModeId } from '../data/modes';
import type { UnitId } from '../data/units';
import { eventBus } from '../core/EventBus';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  sensitivity: number; // 0.5..2.0
  vibration: boolean;
}

export interface WeeklyQuestProgress {
  weekKey: string;
  levelsWon: number;
  enemiesKilled: number;
  bossesKilled: number;
  gatesPassed: number;
  crystalsEarned: number;
  claimedIds: string[];
}

export interface GameRecords {
  endlessBestDistance: number;
  endlessBestScore: number;
  bossRushBestStage: number;
  survivalBestWave: number;
  timeAttackBestTime: number;
  towerDefenseBestWave: number;
  endlessBattleBestWave: number;
  treasureBestGold: number;
  challengeBestScore: number;
}

export interface SaveStats {
  totalLevelsCompleted: number;
  totalEnemiesKilled: number;
  totalBossesKilled: number;
  maxArmyEver: number;
  totalGatesPassed: number;
  totalPrisonersRescued: number;
  totalUpgradesBought: number;
  totalGoldEarned: number;
  totalChestsOpened: number;
  modesPlayed: GameModeId[];
}

export interface SaveData {
  version: number;
  currencies: Record<CurrencyId, number>;
  upgrades: Record<UpgradeId, number>;
  unlockedUnits: UnitId[];
  unitLevels: Record<UnitId, number>;
  deployedUnits: UnitId[];
  levelStars: Record<number, number>; // levelNumber -> 1..3
  highestUnlockedLevel: number;
  currentLevel: number;
  unlockedAchievements: string[];
  claimedAchievements: string[];
  prestigeLevel: number;
  dailyStreak: number;
  lastDailyClaimDate: string; // YYYY-MM-DD
  weekly: WeeklyQuestProgress;
  records: GameRecords;
  stats: SaveStats;
  settings: GameSettings;
  armyBuilderPreset: Record<UnitId, number>;
}

const SAVE_KEY = 'crowd_evolution_save_v1';

export function getCurrentWeekKey(date = new Date()): string {
  const jan1 = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const days = Math.floor((date.getTime() - jan1.getTime()) / 86400000);
  const week = Math.ceil((days + jan1.getUTCDay() + 1) / 7);
  return `${date.getUTCFullYear()}-W${week}`;
}

export function getTodayKey(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    currencies: {
      gold: 300,
      crystals: 30,
      rareCores: 2,
      tokens: 3,
    },
    upgrades: {
      startArmy: 0,
      moveSpeed: 0,
      damage: 0,
      fireRate: 0,
      defense: 0,
      health: 0,
      income: 0,
      bonusEfficiency: 0,
      abilityPower: 0,
    },
    unlockedUnits: ['infantry'],
    unitLevels: {
      infantry: 1,
      marksman: 1,
      vanguard: 1,
      tank: 1,
      artillery: 1,
      rocketeer: 1,
      mech: 1,
      airsupport: 1,
    },
    deployedUnits: ['infantry'],
    levelStars: {},
    highestUnlockedLevel: 1,
    currentLevel: 1,
    unlockedAchievements: [],
    claimedAchievements: [],
    prestigeLevel: 0,
    dailyStreak: 0,
    lastDailyClaimDate: '',
    weekly: {
      weekKey: getCurrentWeekKey(),
      levelsWon: 0,
      enemiesKilled: 0,
      bossesKilled: 0,
      gatesPassed: 0,
      crystalsEarned: 0,
      claimedIds: [],
    },
    records: {
      endlessBestDistance: 0,
      endlessBestScore: 0,
      bossRushBestStage: 0,
      survivalBestWave: 0,
      timeAttackBestTime: 0,
      towerDefenseBestWave: 0,
      endlessBattleBestWave: 0,
      treasureBestGold: 0,
      challengeBestScore: 0,
    },
    stats: {
      totalLevelsCompleted: 0,
      totalEnemiesKilled: 0,
      totalBossesKilled: 0,
      maxArmyEver: 4,
      totalGatesPassed: 0,
      totalPrisonersRescued: 0,
      totalUpgradesBought: 0,
      totalGoldEarned: 300,
      totalChestsOpened: 0,
      modesPlayed: ['campaign'],
    },
    settings: {
      masterVolume: 0.75,
      musicVolume: 0.4,
      sfxVolume: 0.75,
      muted: false,
      graphicsQuality: 'high',
      sensitivity: 1.0,
      vibration: true,
    },
    armyBuilderPreset: {
      infantry: 12,
      marksman: 6,
      vanguard: 4,
      tank: 2,
      artillery: 1,
      rocketeer: 1,
      mech: 1,
      airsupport: 1,
    },
  };
}

function mergeWithDefault(raw: Partial<SaveData> | null | undefined): SaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;

  const data: SaveData = {
    ...def,
    ...raw,
    currencies: { ...def.currencies, ...(raw.currencies ?? {}) },
    upgrades: { ...def.upgrades, ...(raw.upgrades ?? {}) },
    unitLevels: { ...def.unitLevels, ...(raw.unitLevels ?? {}) },
    levelStars: { ...(raw.levelStars ?? {}) },
    unlockedUnits: Array.isArray(raw.unlockedUnits) && raw.unlockedUnits.length > 0 ? [...new Set(raw.unlockedUnits)] : def.unlockedUnits,
    deployedUnits: Array.isArray(raw.deployedUnits) && raw.deployedUnits.length > 0 ? [...new Set(raw.deployedUnits)] : def.deployedUnits,
    unlockedAchievements: Array.isArray(raw.unlockedAchievements) ? [...new Set(raw.unlockedAchievements)] : [],
    claimedAchievements: Array.isArray(raw.claimedAchievements) ? [...new Set(raw.claimedAchievements)] : [],
    weekly: { ...def.weekly, ...(raw.weekly ?? {}) },
    records: { ...def.records, ...(raw.records ?? {}) },
    stats: {
      ...def.stats,
      ...(raw.stats ?? {}),
      modesPlayed: Array.isArray(raw.stats?.modesPlayed) ? [...new Set(raw.stats.modesPlayed)] : def.stats.modesPlayed,
    },
    settings: { ...def.settings, ...(raw.settings ?? {}) },
    armyBuilderPreset: { ...def.armyBuilderPreset, ...(raw.armyBuilderPreset ?? {}) },
  };

  // Ensure infantry is always unlocked
  if (!data.unlockedUnits.includes('infantry')) {
    data.unlockedUnits.unshift('infantry');
  }
  if (!data.deployedUnits.some((u) => data.unlockedUnits.includes(u))) {
    data.deployedUnits = ['infantry'];
  }

  // Rotate weekly quests if new week
  const weekKey = getCurrentWeekKey();
  if (data.weekly.weekKey !== weekKey) {
    data.weekly = {
      weekKey,
      levelsWon: 0,
      enemiesKilled: 0,
      bossesKilled: 0,
      gatesPassed: 0,
      crystalsEarned: 0,
      claimedIds: [],
    };
  }

  // Sanitize numbers against NaN
  for (const k of Object.keys(data.currencies) as CurrencyId[]) {
    if (!Number.isFinite(data.currencies[k]) || data.currencies[k] < 0) data.currencies[k] = def.currencies[k];
  }
  for (const k of Object.keys(data.upgrades) as UpgradeId[]) {
    if (!Number.isFinite(data.upgrades[k]) || data.upgrades[k] < 0) data.upgrades[k] = 0;
  }

  return data;
}

export class SaveSystem {
  data: SaveData;
  private storageAvailable: boolean;

  constructor() {
    this.storageAvailable = this.checkStorage();
    this.data = this.load();
  }

  private checkStorage(): boolean {
    try {
      const k = '__ce_test__';
      globalThis.localStorage?.setItem(k, '1');
      globalThis.localStorage?.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }

  load(): SaveData {
    if (!this.storageAvailable) return createDefaultSave();
    try {
      const raw = globalThis.localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      return mergeWithDefault(JSON.parse(raw) as Partial<SaveData>);
    } catch {
      return createDefaultSave();
    }
  }

  save(): void {
    if (this.storageAvailable) {
      try {
        globalThis.localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      } catch {
        // Ignore quota errors gracefully
      }
    }
    eventBus.emit('save:updated', undefined);
  }

  exportJson(): string {
    return JSON.stringify(this.data, null, 2);
  }

  importJson(json: string): boolean {
    try {
      const parsed = JSON.parse(json) as Partial<SaveData>;
      if (!parsed || typeof parsed !== 'object') return false;
      this.data = mergeWithDefault(parsed);
      this.save();
      return true;
    } catch {
      return false;
    }
  }

  reset(): void {
    this.data = createDefaultSave();
    this.save();
  }

  getTotalStars(): number {
    let sum = 0;
    for (const v of Object.values(this.data.levelStars)) {
      sum += v;
    }
    return sum;
  }
}

export const saveSystem = new SaveSystem();
