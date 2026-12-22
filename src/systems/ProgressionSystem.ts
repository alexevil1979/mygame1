import { ACHIEVEMENTS, type AchievementConfig } from '../data/economy';
import type { GameModeId } from '../data/modes';
import { WORLDS } from '../data/worlds';
import { eventBus } from '../core/EventBus';
import { saveSystem } from './SaveSystem';

export class ProgressionSystem {
  getUnlockedWorldsCount(): number {
    const stars = saveSystem.getTotalStars();
    const maxWorldFromLevel = Math.min(WORLDS.length, Math.floor((saveSystem.data.highestUnlockedLevel - 1) / 10) + 1);
    let count = 0;
    for (const w of WORLDS) {
      if (stars >= w.unlockStars || w.id <= maxWorldFromLevel) count++;
    }
    return Math.max(1, count);
  }

  isWorldUnlocked(worldId: number): boolean {
    const world = WORLDS[worldId - 1];
    if (!world) return false;
    if (worldId === 1) return true;
    const stars = saveSystem.getTotalStars();
    const maxWorldFromLevel = Math.min(WORLDS.length, Math.floor((saveSystem.data.highestUnlockedLevel - 1) / 10) + 1);
    return stars >= world.unlockStars || worldId <= maxWorldFromLevel;
  }

  getAchievementValue(cfg: AchievementConfig): number {
    const d = saveSystem.data;
    switch (cfg.stat) {
      case 'totalLevelsCompleted': return d.stats.totalLevelsCompleted;
      case 'totalEnemiesKilled': return d.stats.totalEnemiesKilled;
      case 'totalBossesKilled': return d.stats.totalBossesKilled;
      case 'maxArmyEver': return d.stats.maxArmyEver;
      case 'totalGatesPassed': return d.stats.totalGatesPassed;
      case 'totalPrisonersRescued': return d.stats.totalPrisonersRescued;
      case 'totalUpgradesBought': return d.stats.totalUpgradesBought;
      case 'unlockedUnitsCount': return d.unlockedUnits.length;
      case 'unlockedWorldsCount': return this.getUnlockedWorldsCount();
      case 'totalGoldEarned': return d.stats.totalGoldEarned;
      case 'totalStars': return saveSystem.getTotalStars();
      case 'prestigeLevel': return d.prestigeLevel;
      case 'modesPlayedCount': return d.stats.modesPlayed.length;
      case 'totalChestsOpened': return d.stats.totalChestsOpened;
      case 'endlessBestDistance': return d.records.endlessBestDistance;
      case 'survivalBestWave': return d.records.survivalBestWave;
      default: return 0;
    }
  }

  evaluateAchievements(): string[] {
    const d = saveSystem.data;
    const newly: string[] = [];
    for (const ach of ACHIEVEMENTS) {
      if (d.unlockedAchievements.includes(ach.id)) continue;
      if (this.getAchievementValue(ach) >= ach.target) {
        d.unlockedAchievements.push(ach.id);
        newly.push(ach.title);
        eventBus.emit('achievement:unlocked', {
          id: ach.id,
          title: ach.title,
          rewardText: `+${ach.rewardGold}💰 +${ach.rewardCrystals}💎`,
        });
      }
    }
    if (newly.length > 0) saveSystem.save();
    return newly;
  }

  claimAchievement(id: string): boolean {
    const d = saveSystem.data;
    const cfg = ACHIEVEMENTS.find((a) => a.id === id);
    if (!cfg) return false;
    if (!d.unlockedAchievements.includes(id)) return false;
    if (d.claimedAchievements.includes(id)) return false;
    d.claimedAchievements.push(id);
    d.currencies.gold += cfg.rewardGold;
    d.currencies.crystals += cfg.rewardCrystals;
    d.currencies.tokens += cfg.rewardTokens;
    d.stats.totalGoldEarned += cfg.rewardGold;
    saveSystem.save();
    return true;
  }

  recordModePlayed(mode: GameModeId): void {
    if (!saveSystem.data.stats.modesPlayed.includes(mode)) {
      saveSystem.data.stats.modesPlayed.push(mode);
      saveSystem.save();
    }
  }

  recordLevelWin(levelNumber: number, stars: number): void {
    const d = saveSystem.data;
    const prev = d.levelStars[levelNumber] ?? 0;
    d.levelStars[levelNumber] = Math.max(prev, Math.max(1, Math.min(3, stars)));
    d.stats.totalLevelsCompleted += 1;
    d.weekly.levelsWon += 1;
    if (levelNumber >= d.highestUnlockedLevel) {
      d.highestUnlockedLevel = levelNumber + 1;
    }
    d.currentLevel = Math.max(1, levelNumber + 1);
    saveSystem.save();
  }

  getUnclaimedRewardsCount(): number {
    const d = saveSystem.data;
    let count = 0;
    for (const achId of d.unlockedAchievements) {
      if (!d.claimedAchievements.includes(achId)) count++;
    }
    return count;
  }
}

export const progressionSystem = new ProgressionSystem();
