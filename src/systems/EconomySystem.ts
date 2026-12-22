import {
  CHEST_LOOT_UNITS,
  CHESTS,
  DAILY_REWARDS,
  PRESTIGE_REQUIREMENT_LEVELS,
  UPGRADE_MAP,
  WEEKLY_QUESTS,
  getPrestigeMultiplier,
  getUpgradeCost,
  type CurrencyId,
  type UpgradeId,
} from '../data/economy';
import { UNIT_MAP, getUnitLevelMultiplier, getUnitUpgradeCost, type Rarity, type UnitId } from '../data/units';
import { getTodayKey, saveSystem } from './SaveSystem';

export interface ComputedArmyStats {
  startArmyCount: number;
  moveSpeedMultiplier: number;
  damageMultiplier: number;
  fireRateMultiplier: number;
  damageReduction: number; // 0..0.72
  healthMultiplier: number;
  incomeMultiplier: number;
  bonusEfficiency: number;
  abilityPowerMultiplier: number;
  prestigeMultiplier: number;
}

export interface ChestOpenResult {
  rarity: Rarity;
  gold: number;
  crystals: number;
  rareCores: number;
  tokens: number;
  unlockedUnit?: UnitId;
  upgradedUnit?: UnitId;
}

function randInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

export class EconomySystem {
  getComputedStats(): ComputedArmyStats {
    const d = saveSystem.data;
    const prestigeMult = getPrestigeMultiplier(d.prestigeLevel);
    return {
      startArmyCount: 4 + d.upgrades.startArmy,
      moveSpeedMultiplier: 1 + d.upgrades.moveSpeed * 0.06,
      damageMultiplier: (1 + d.upgrades.damage * 0.14) * prestigeMult,
      fireRateMultiplier: 1 + d.upgrades.fireRate * 0.08,
      damageReduction: Math.min(0.72, d.upgrades.defense * 0.03),
      healthMultiplier: (1 + d.upgrades.health * 0.16) * prestigeMult,
      incomeMultiplier: (1 + d.upgrades.income * 0.12) * prestigeMult,
      bonusEfficiency: 1 + d.upgrades.bonusEfficiency * 0.08,
      abilityPowerMultiplier: (1 + d.upgrades.abilityPower * 0.18) * prestigeMult,
      prestigeMultiplier: prestigeMult,
    };
  }

  getUnitEffectiveStats(unitId: UnitId) {
    const base = UNIT_MAP[unitId];
    const lvl = saveSystem.data.unitLevels[unitId] ?? 1;
    const unitMult = getUnitLevelMultiplier(lvl);
    const global = this.getComputedStats();
    return {
      ...base,
      level: lvl,
      hp: base.baseHp * unitMult * global.healthMultiplier,
      damage: base.baseDamage * unitMult * global.damageMultiplier,
      fireRate: base.fireRate * global.fireRateMultiplier,
    };
  }

  addCurrency(currency: CurrencyId, amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const rounded = Math.round(amount);
    saveSystem.data.currencies[currency] += rounded;
    if (currency === 'gold') {
      saveSystem.data.stats.totalGoldEarned += rounded;
    } else if (currency === 'crystals') {
      saveSystem.data.weekly.crystalsEarned += rounded;
    }
    saveSystem.save();
  }

  spendCurrency(currency: CurrencyId, amount: number): boolean {
    if (!Number.isFinite(amount) || amount < 0) return false;
    if (saveSystem.data.currencies[currency] < amount) return false;
    saveSystem.data.currencies[currency] -= Math.round(amount);
    saveSystem.save();
    return true;
  }

  buyUpgrade(id: UpgradeId): boolean {
    const cfg = UPGRADE_MAP[id];
    const current = saveSystem.data.upgrades[id] ?? 0;
    if (current >= cfg.maxLevel) return false;
    const cost = getUpgradeCost(id, current);
    if (!this.spendCurrency('gold', cost)) return false;
    saveSystem.data.upgrades[id] = current + 1;
    saveSystem.data.stats.totalUpgradesBought += 1;
    saveSystem.save();
    return true;
  }

  unlockUnit(unitId: UnitId): boolean {
    const d = saveSystem.data;
    if (d.unlockedUnits.includes(unitId)) return false;
    const cfg = UNIT_MAP[unitId];
    if (!this.spendCurrency(cfg.unlockCostCurrency, cfg.unlockCost)) return false;
    d.unlockedUnits.push(unitId);
    if (!d.deployedUnits.includes(unitId)) d.deployedUnits.push(unitId);
    saveSystem.save();
    return true;
  }

  upgradeUnit(unitId: UnitId): boolean {
    const d = saveSystem.data;
    if (!d.unlockedUnits.includes(unitId)) return false;
    const lvl = d.unitLevels[unitId] ?? 1;
    const cost = getUnitUpgradeCost(unitId, lvl);
    if (!this.spendCurrency('gold', cost)) return false;
    d.unitLevels[unitId] = lvl + 1;
    saveSystem.data.stats.totalUpgradesBought += 1;
    saveSystem.save();
    return true;
  }

  toggleDeployUnit(unitId: UnitId): boolean {
    const d = saveSystem.data;
    if (!d.unlockedUnits.includes(unitId)) return false;
    const idx = d.deployedUnits.indexOf(unitId);
    if (idx >= 0) {
      if (d.deployedUnits.length <= 1) return false; // Always keep at least 1 unit class deployed
      d.deployedUnits.splice(idx, 1);
    } else {
      d.deployedUnits.push(unitId);
    }
    saveSystem.save();
    return true;
  }

  openChest(rarity: Rarity): ChestOpenResult | null {
    const cfg = CHESTS.find((c) => c.id === rarity);
    if (!cfg) return null;
    if (!this.spendCurrency(cfg.costCurrency, cfg.cost)) return null;

    const gold = randInt(cfg.goldRange[0], cfg.goldRange[1]);
    const crystals = randInt(cfg.crystalsRange[0], cfg.crystalsRange[1]);
    const rareCores = randInt(cfg.rareCoresRange[0], cfg.rareCoresRange[1]);
    const tokens = randInt(cfg.tokensRange[0], cfg.tokensRange[1]);

    saveSystem.data.currencies.gold += gold;
    saveSystem.data.currencies.crystals += crystals;
    saveSystem.data.currencies.rareCores += rareCores;
    saveSystem.data.currencies.tokens += tokens;
    saveSystem.data.stats.totalGoldEarned += gold;
    saveSystem.data.stats.totalChestsOpened += 1;

    const result: ChestOpenResult = { rarity, gold, crystals, rareCores, tokens };

    if (Math.random() <= cfg.unitChance) {
      const targetRarity = cfg.guaranteedRarity ?? rarity;
      const pool = CHEST_LOOT_UNITS[targetRarity];
      const locked = pool.filter((u) => !saveSystem.data.unlockedUnits.includes(u));
      if (locked.length > 0) {
        const picked = locked[Math.floor(Math.random() * locked.length)];
        saveSystem.data.unlockedUnits.push(picked);
        if (!saveSystem.data.deployedUnits.includes(picked)) {
          saveSystem.data.deployedUnits.push(picked);
        }
        result.unlockedUnit = picked;
      } else {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        saveSystem.data.unitLevels[picked] = (saveSystem.data.unitLevels[picked] ?? 1) + 1;
        result.upgradedUnit = picked;
      }
    }

    saveSystem.save();
    return result;
  }

  canClaimDailyReward(): boolean {
    return saveSystem.data.lastDailyClaimDate !== getTodayKey();
  }

  claimDailyReward(): { day: number; gold: number; crystals: number; rareCores: number; tokens: number } | null {
    if (!this.canClaimDailyReward()) return null;
    const d = saveSystem.data;
    const nextDay = (d.dailyStreak % DAILY_REWARDS.length) + 1;
    const reward = DAILY_REWARDS[nextDay - 1];
    d.dailyStreak = nextDay;
    d.lastDailyClaimDate = getTodayKey();
    d.currencies.gold += reward.gold;
    d.currencies.crystals += reward.crystals;
    d.currencies.rareCores += reward.rareCores;
    d.currencies.tokens += reward.tokens;
    d.stats.totalGoldEarned += reward.gold;
    saveSystem.save();
    return {
      day: nextDay,
      gold: reward.gold,
      crystals: reward.crystals,
      rareCores: reward.rareCores,
      tokens: reward.tokens,
    };
  }

  claimWeeklyQuest(questId: string): boolean {
    const q = WEEKLY_QUESTS.find((w) => w.id === questId);
    if (!q) return false;
    const w = saveSystem.data.weekly;
    if (w.claimedIds.includes(questId)) return false;
    if ((w[q.statKey] ?? 0) < q.target) return false;
    w.claimedIds.push(questId);
    saveSystem.data.currencies.gold += q.rewardGold;
    saveSystem.data.currencies.crystals += q.rewardCrystals;
    saveSystem.data.currencies.tokens += q.rewardTokens;
    saveSystem.data.stats.totalGoldEarned += q.rewardGold;
    saveSystem.save();
    return true;
  }

  canPrestige(): boolean {
    return saveSystem.data.highestUnlockedLevel >= PRESTIGE_REQUIREMENT_LEVELS;
  }

  performPrestige(): boolean {
    if (!this.canPrestige()) return false;
    const d = saveSystem.data;
    d.prestigeLevel += 1;
    d.currencies.crystals += 120 * d.prestigeLevel;
    d.currencies.rareCores += 12;
    d.currencies.tokens += 15;
    // Reset campaign progression & gold upgrades for fresh boosted run, keep units/crystals/achievements/records
    d.currentLevel = 1;
    d.highestUnlockedLevel = 1;
    d.levelStars = {};
    for (const k of Object.keys(d.upgrades) as UpgradeId[]) {
      d.upgrades[k] = 0;
    }
    d.currencies.gold = 500 + d.prestigeLevel * 300;
    saveSystem.save();
    return true;
  }

  exchangeCrystalsForGold(crystalCost = 20): boolean {
    if (!this.spendCurrency('crystals', crystalCost)) return false;
    const goldGain = Math.round(650 * this.getComputedStats().incomeMultiplier);
    this.addCurrency('gold', goldGain);
    return true;
  }
}

export const economySystem = new EconomySystem();
