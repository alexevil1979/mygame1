function assertEqual<T>(actual: T, expected: T, message?: string): void {
  if (actual !== expected) {
    throw new Error(`${message ?? 'Assertion failed'}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

function assertOk(value: unknown, message?: string): void {
  if (!value) {
    throw new Error(message ?? 'Expected truthy value');
  }
}

const assert = { equal: assertEqual, ok: assertOk };
import { WORLDS } from '../src/data/worlds';
import { UNITS, getUnitUpgradeCost } from '../src/data/units';
import { TOTAL_CAMPAIGN_LEVELS, getLevelConfig } from '../src/data/levels';
import { GAME_MODES, getDailyChallenge } from '../src/data/modes';
import { ACHIEVEMENTS, CHESTS, DAILY_REWARDS, UPGRADES, WEEKLY_QUESTS, getUpgradeCost } from '../src/data/economy';
import { saveSystem } from '../src/systems/SaveSystem';
import { economySystem } from '../src/systems/EconomySystem';
import { progressionSystem } from '../src/systems/ProgressionSystem';

console.log('Running Crowd Evolution automated verification...');

// 1. Worlds
assert.equal(WORLDS.length, 12, 'Must define 12 themed worlds');
for (const w of WORLDS) {
  assert.ok(w.name.length > 0, `World ${w.id} missing name`);
  assert.ok(w.boss.baseHp > 0 && Number.isFinite(w.boss.baseHp), `World ${w.id} invalid boss HP`);
}

// 2. Units
assert.equal(UNITS.length, 8, 'Must define 8 unit types');
for (const u of UNITS) {
  assert.ok(u.baseHp > 0 && u.baseDamage > 0 && u.fireRate > 0, `Unit ${u.id} invalid base stats`);
  const cost = getUnitUpgradeCost(u.id, 3);
  assert.ok(Number.isFinite(cost) && cost > 0, `Unit ${u.id} invalid upgrade cost`);
}

// 3. Levels (1..120 + procedural extension 135)
assert.equal(TOTAL_CAMPAIGN_LEVELS, 120);
for (let i = 1; i <= 135; i++) {
  const lvl = getLevelConfig(i);
  assert.equal(lvl.levelNumber, i);
  assert.ok(lvl.trackLength > 100 && lvl.segments.length >= 6, `Level ${i} missing segments`);
  assert.ok(lvl.rewardGold > 0 && Number.isFinite(lvl.rewardGold), `Level ${i} invalid reward`);
  if (i <= 120 && i % 10 === 0) {
    assert.equal(lvl.isWorldBoss, true, `Level ${i} must be world boss`);
    assert.equal(lvl.hasBoss, true, `Level ${i} must have boss`);
  }
}

// 4. Modes
assert.equal(GAME_MODES.length, 10, 'Must define 10 playable game modes');
const challenge = getDailyChallenge(new Date('2026-12-22T00:00:00Z'));
assert.ok(challenge.worldId >= 1 && challenge.worldId <= 12);

// 5. Economy, upgrades, chests, prestige, daily, weekly, achievements
assert.equal(UPGRADES.length, 9, 'Must define 9 upgradeable stats');
for (const up of UPGRADES) {
  const c = getUpgradeCost(up.id, 5);
  assert.ok(Number.isFinite(c) && c > 0);
}
assert.ok(CHESTS.length >= 4);
assert.equal(DAILY_REWARDS.length, 7);
assert.ok(WEEKLY_QUESTS.length >= 4);
assert.ok(ACHIEVEMENTS.length >= 24);

saveSystem.reset();
const startGold = saveSystem.data.currencies.gold;
assert.ok(economySystem.buyUpgrade('startArmy'), 'Should buy startArmy upgrade with starter gold');
assert.ok(saveSystem.data.currencies.gold < startGold);
assert.equal(economySystem.getComputedStats().startArmyCount, 5);

const daily = economySystem.claimDailyReward();
assert.ok(daily && daily.gold > 0, 'Should claim Day 1 daily reward');
assert.equal(economySystem.claimDailyReward(), null, 'Should not double-claim daily reward');

saveSystem.data.currencies.gold += 1000;
const chest = economySystem.openChest('common');
assert.ok(chest && chest.gold > 0, 'Should open common chest');

const json = saveSystem.exportJson();
saveSystem.reset();
assert.equal(saveSystem.data.upgrades.startArmy, 0);
assert.equal(saveSystem.importJson(json), true);
assert.equal(saveSystem.data.upgrades.startArmy, 1);

progressionSystem.recordLevelWin(1, 3);
assert.equal(saveSystem.data.levelStars[1], 3);
const newAch = progressionSystem.evaluateAchievements();
assert.ok(newAch.length >= 1, 'Winning level 1 should unlock first achievement');

console.log('✅ All verification checks passed!', {
  worlds: WORLDS.length,
  units: UNITS.length,
  levelsChecked: 135,
  modes: GAME_MODES.length,
  upgrades: UPGRADES.length,
  achievements: ACHIEVEMENTS.length,
});
