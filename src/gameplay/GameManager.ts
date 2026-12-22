import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { Engine } from '../core/Engine';
import { eventBus, type RunResult } from '../core/EventBus';
import { GameLoop } from '../core/GameLoop';
import { getLevelConfig, type LevelConfig } from '../data/levels';
import { getDailyChallenge, MODE_MAP, type GameModeId } from '../data/modes';
import type { UnitId } from '../data/units';
import { getWorldById, WORLDS, type WorldConfig } from '../data/worlds';
import { EffectsManager } from '../effects/EffectsManager';
import { buildWorldEnvironment, type WorldEnvironmentRefs } from '../rendering/WorldEnvironment';
import { economySystem } from '../systems/EconomySystem';
import { progressionSystem } from '../systems/ProgressionSystem';
import { saveSystem } from '../systems/SaveSystem';
import { ArmySystem } from './ArmySystem';
import { BossSystem } from './BossSystem';
import { CombatSystem } from './CombatSystem';
import { PlayerController } from './PlayerController';
import { TrackWorld } from './TrackBuilder';

export interface StartRunOptions {
  mode: GameModeId;
  levelNumber?: number;
  worldId?: number;
  armyPreset?: Record<UnitId, number>;
  builderEnemy?: 'squad' | 'horde' | 'boss';
}

interface TurretSlot {
  id: number;
  x: number;
  z: number;
  level: number;
  kind: 'empty' | 'gatling' | 'cannon' | 'laser';
  fireTimer: number;
  cost: number;
  mesh: THREE.Group;
}

export class GameManager {
  engine: Engine;
  loop: GameLoop;
  audio: AudioManager;
  fx: EffectsManager;
  controller: PlayerController;
  army: ArmySystem;
  combat: CombatSystem;
  track: TrackWorld | null = null;
  boss: BossSystem | null = null;
  env: WorldEnvironmentRefs | null = null;

  state: 'menu' | 'playing' | 'paused' | 'ended' = 'menu';
  activeMode: GameModeId = 'campaign';
  activeLevel: LevelConfig = getLevelConfig(1);
  activeWorld: WorldConfig = getWorldById(1);
  activeOptions: StartRunOptions = { mode: 'campaign', levelNumber: 1 };

  private playerZ = 0;
  private elapsedTime = 0;
  private runGold = 0;
  private runCrystals = 0;
  private runCores = 0;
  private gatesPassed = 0;
  private prisonersRescued = 0;
  private bossesDefeatedThisRun = 0;
  private score = 0;
  private enemySpeedBoost = 1.0;
  private timeSlowRemaining = 0;
  private bossArenaEntered = false;
  private hudEmitTimer = 0;
  private wave = 1;
  private maxWaves = 8;
  private waveSpawnTimer = 0;
  private baseHp = 100;
  private maxBaseHp = 100;
  private timeRemaining = 60;
  private endlessChunkZ = 0;
  private chestsCollected = 0;
  private levelUpTriggered = false;
  private turretSlots: TurretSlot[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, saveSystem.data.settings.graphicsQuality);
    this.audio = new AudioManager();
    this.fx = new EffectsManager(this.engine.scene, saveSystem.data.settings.graphicsQuality === 'low' ? 140 : 320);
    this.army = new ArmySystem(this.engine.getMaxVisualUnits());
    this.combat = new CombatSystem(this.engine.scene);
    this.controller = new PlayerController(canvas, {
      onSpecial: () => this.triggerSpecial(),
      onPause: () => this.togglePause(),
      onSplitToggle: () => {
        this.army.splitActive = this.controller.splitActive;
        this.army.emitChanged();
      },
      onFirstSteer: () => {
        eventBus.emit('player:steered', undefined);
      },
    });

    this.loop = new GameLoop(
      (dt) => this.update(dt),
      () => this.engine.render()
    );

    this.showMenuDiorama(saveSystem.data.currentLevel);
    this.loop.start();

    // Unlock Web Audio on first user gesture
    const unlock = () => {
      this.audio.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  showMenuDiorama(levelNumber = 1): void {
    this.state = 'menu';
    this.controller.enabled = false;
    this.loop.setPaused(false);
    this.loop.timeScale = 1.0;

    const lvl = getLevelConfig(levelNumber);
    const world = getWorldById(lvl.worldId);
    this.activeWorld = world;
    this.activeLevel = lvl;
    this.audio.setMusicContext('menu', world.musicPreset);

    this.rebuildSceneBase(world, 120, 10.5, false);
    this.track!.buildArena(10.5, 110);
    this.army.resetCounts(Math.max(12, economySystem.getComputedStats().startArmyCount + 6));
    this.playerZ = 0;
    this.controller.reset(4.2);
    this.army.update(0.016, 0, 0, true);
    this.engine.snapCamera(new THREE.Vector3(6.5, 9.2, 13.5), new THREE.Vector3(0, 1.4, -3));
    eventBus.emit('td:state', { active: false, baseHp: 0, maxBaseHp: 0, wave: 0, maxWaves: 0, runGold: 0, slots: [] });
  }

  startRun(options: StartRunOptions): void {
    this.audio.unlock();
    this.activeOptions = { ...options };
    this.activeMode = options.mode;
    progressionSystem.recordModePlayed(options.mode);

    this.state = 'playing';
    this.loop.setPaused(false);
    this.loop.timeScale = 1.0;
    this.elapsedTime = 0;
    this.runGold = 0;
    this.runCrystals = 0;
    this.runCores = 0;
    this.gatesPassed = 0;
    this.prisonersRescued = 0;
    this.bossesDefeatedThisRun = 0;
    this.score = 0;
    this.enemySpeedBoost = 1.0;
    this.timeSlowRemaining = 0;
    this.bossArenaEntered = false;
    this.playerZ = 0;
    this.wave = 1;
    this.maxWaves = options.mode === 'tower_defense' ? 7 : options.mode === 'boss_rush' ? 5 : 999;
    this.waveSpawnTimer = 1.2;
    this.baseHp = 100;
    this.maxBaseHp = 100;
    this.timeRemaining = 48;
    this.chestsCollected = 0;
    this.levelUpTriggered = false;
    this.turretSlots = [];
    this.combat.reset();
    this.fx.clear();

    const stats = economySystem.getComputedStats();
    let world: WorldConfig;
    let levelCfg: LevelConfig;

    if (options.mode === 'challenge') {
      const ch = getDailyChallenge();
      world = getWorldById(ch.worldId);
      levelCfg = { ...getLevelConfig((ch.worldId - 1) * 10 + 5), worldId: ch.worldId, title: `Испытание: ${ch.title}` };
      levelCfg.forwardSpeed *= ch.speedMult;
      levelCfg.bossHpMult *= ch.enemyHpMult;
    } else if (options.mode === 'treasure_hunt') {
      const wId = options.worldId ?? Math.min(12, Math.max(1, Math.ceil(saveSystem.data.highestUnlockedLevel / 10)));
      world = getWorldById(wId);
      levelCfg = { ...getLevelConfig((wId - 1) * 10 + 3), worldId: wId, title: 'Охота за сокровищами', hasBoss: false };
    } else if (options.mode === 'time_attack') {
      const wId = options.worldId ?? 1;
      world = getWorldById(wId);
      levelCfg = { ...getLevelConfig((wId - 1) * 10 + 4), worldId: wId, title: 'Скоростной прорыв', hasBoss: false };
      levelCfg.forwardSpeed *= 1.32;
      this.timeRemaining = 36 + wId * 2;
    } else {
      const lvlNum = options.levelNumber ?? saveSystem.data.currentLevel;
      levelCfg = getLevelConfig(lvlNum);
      world = getWorldById(options.worldId ?? levelCfg.worldId);
      levelCfg = { ...levelCfg, worldId: world.id };
    }

    this.activeWorld = world;
    this.activeLevel = levelCfg;
    this.audio.setMusicContext(options.mode === 'boss_rush' ? 'boss' : 'world', world.musicPreset);

    const isArena =
      options.mode === 'survival' ||
      options.mode === 'tower_defense' ||
      options.mode === 'boss_rush' ||
      options.mode === 'army_builder' ||
      options.mode === 'endless_battle';

    const trackLen = options.mode === 'endless' ? 600 : isArena ? 105 : levelCfg.trackLength;
    this.rebuildSceneBase(world, trackLen, levelCfg.trackWidth, this.engine.quality !== 'low');

    this.controller.reset(levelCfg.trackWidth * 0.5 - 1.15);
    this.controller.enabled = true;

    // Initial army composition
    if (options.mode === 'army_builder') {
      this.army.resetCounts(12, options.armyPreset ?? saveSystem.data.armyBuilderPreset);
    } else if (options.mode === 'endless_battle') {
      this.army.resetCounts(Math.max(24, stats.startArmyCount + 18));
      this.army.addUnits('tank', 2);
      this.army.addUnits('marksman', 6);
    } else if (options.mode === 'boss_rush') {
      this.army.resetCounts(Math.max(20, stats.startArmyCount + 14));
      this.army.addUnits('vanguard', 4);
      this.army.addUnits('marksman', 5);
    } else if (options.mode === 'challenge') {
      const ch = getDailyChallenge();
      this.army.resetCounts(stats.startArmyCount + ch.startBonus);
    } else if (options.mode === 'tower_defense') {
      this.runGold = 240;
      this.army.resetCounts(Math.max(10, stats.startArmyCount + 6));
    } else {
      this.army.resetCounts(stats.startArmyCount);
    }

    // Build geometry & mode-specific entities
    if (options.mode === 'endless') {
      this.track!.buildArena(levelCfg.trackWidth, 900);
      this.endlessChunkZ = -24;
      for (let i = 0; i < 8; i++) this.spawnEndlessChunk();
    } else if (options.mode === 'boss_rush') {
      this.track!.buildArena(levelCfg.trackWidth, 120);
      this.spawnBossForWave(1);
    } else if (options.mode === 'survival') {
      this.track!.buildArena(levelCfg.trackWidth, 120);
      this.spawnSurvivalWave(1);
    } else if (options.mode === 'tower_defense') {
      this.track!.buildArena(levelCfg.trackWidth, 125);
      this.setupTowerDefenseArena(levelCfg.trackWidth);
      this.spawnTowerDefenseWave(1);
    } else if (options.mode === 'army_builder') {
      this.track!.buildArena(levelCfg.trackWidth, 120);
      const foe = options.builderEnemy ?? 'horde';
      if (foe === 'boss') {
        this.boss!.spawn(world.boss, world.id, -32, 0.9, 0.85);
      } else if (foe === 'horde') {
        this.track!.spawnEnemySquad(-2.5, -28, 22, 34, 'grunt', 2.6);
        this.track!.spawnEnemySquad(2.5, -34, 14, 48, 'brute', 2.2);
        this.track!.spawnEnemySquad(0, -40, 2, 180, 'tank', 1.6);
      } else {
        this.track!.spawnEnemySquad(0, -30, 14, 28, 'grunt', 2.5);
      }
    } else if (options.mode === 'endless_battle') {
      this.track!.buildArena(levelCfg.trackWidth, 125);
      this.spawnMassiveBattleWave(1);
    } else {
      // campaign, challenge, treasure_hunt, time_attack
      this.track!.buildFromLevel(levelCfg);
      if (options.mode === 'treasure_hunt') {
        for (let z = -30; z >= -levelCfg.trackLength + 30; z -= 36) {
          this.track!.spawnSegment({ z, type: 'secret_room', lane: Math.random() > 0.5 ? 0.72 : -0.72, amount: 14 });
          this.track!.spawnSegment({ z: z - 12, type: 'pickup_buff', lane: 0, buffKind: 'crystal_chest' });
        }
      }
      if (levelCfg.hasBoss) {
        this.boss!.spawn(world.boss, world.id, -levelCfg.trackLength - 8, levelCfg.bossHpMult, 0.8 + world.id * 0.08);
      }
    }

    this.engine.snapCamera(new THREE.Vector3(0, 12.8, 14.5), new THREE.Vector3(0, 1.3, -12));
    this.emitHud();
    this.emitTdState();
  }

  private rebuildSceneBase(world: WorldConfig, trackLen: number, trackWidth: number, shadows: boolean): void {
    this.boss?.clear();
    this.engine.clearWorldRoot();

    // Ensure army stays mounted inside worldRoot
    if (this.army.group.parent !== this.engine.worldRoot) {
      this.engine.worldRoot.add(this.army.group);
    }
    this.env = buildWorldEnvironment(this.engine.scene, this.engine.worldRoot, world, trackLen, trackWidth, shadows);
    this.track = new TrackWorld(world, trackWidth);
    this.engine.worldRoot.add(this.track.root);
    this.boss = new BossSystem(this.engine.worldRoot);
  }

  private spawnEndlessChunk(): void {
    if (!this.track) return;
    const z = this.endlessChunkZ;
    const dist = Math.abs(z);
    const diff = 1 + dist / 140;
    const r = Math.random();

    if (r < 0.36) {
      const addVal = Math.round(6 + diff * 3 + Math.random() * 8);
      const multVal = Math.random() > 0.65 ? 3 : 2;
      this.track.spawnSegment({
        z,
        type: 'gate_pair',
        leftGate: { op: 'add', value: addVal, label: `+${addVal}`, shootable: Math.random() > 0.5 },
        rightGate: Math.random() > 0.35 ? { op: 'mul', value: multVal, label: `×${multVal}` } : { op: 'sub', value: Math.round(4 + diff * 2), label: `-${Math.round(4 + diff * 2)}` },
      });
    } else if (r < 0.62) {
      this.track.spawnSegment({
        z,
        type: 'enemy_squad',
        lane: (Math.random() - 0.5) * 0.7,
        amount: Math.round(6 + diff * 4.5),
        hp: Math.round(24 * diff),
      });
    } else if (r < 0.78) {
      const hazards: Array<'rotating_saw' | 'lava_zone' | 'ice_patch' | 'water_current' | 'magnet'> = ['rotating_saw', 'lava_zone', 'ice_patch', 'water_current', 'magnet'];
      this.track.spawnSegment({ z, type: hazards[Math.floor(Math.random() * hazards.length)], lane: (Math.random() - 0.5) * 0.5, width: 3.8 });
    } else {
      this.track.spawnSegment({ z, type: 'prisoner_cage', lane: (Math.random() - 0.5) * 0.6, amount: Math.round(5 + diff * 2), hp: Math.round(65 * diff) });
      this.track.spawnSegment({ z: z - 5, type: 'pickup_buff', lane: 0.45, buffKind: Math.random() > 0.5 ? 'overdrive' : 'shield' });
    }
    this.endlessChunkZ -= 22;
  }

  private spawnBossForWave(wave: number): void {
    const world = WORLDS[(wave - 1) % WORLDS.length];
    this.activeWorld = world;
    this.boss!.spawn(world.boss, world.id, -32, 0.72 + (wave - 1) * 0.38, 0.8 + (wave - 1) * 0.14);
    if (wave > 1) {
      this.army.addSmartReinforcements(10 + wave * 3);
      this.army.addBuff('shield', 'ЩИТ ВОЛНЫ', '🛡️', '#38bdf8', 5);
    }
  }

  private spawnSurvivalWave(wave: number): void {
    if (!this.track) return;
    const count = 6 + wave * 4;
    const hp = 24 + wave * 9;
    this.track.spawnEnemySquad(-2.6, -38, Math.ceil(count * 0.55), hp, 'grunt', 2.8 + wave * 0.12, 60);
    this.track.spawnEnemySquad(2.6, -42, Math.ceil(count * 0.45), hp, wave % 2 === 0 ? 'shooter' : 'grunt', 2.6 + wave * 0.12, 60);
    if (wave >= 3) {
      this.track.spawnEnemySquad(0, -48, Math.max(1, Math.floor(wave / 2)), hp * 2.2, wave % 3 === 0 ? 'tank' : 'brute', 2.1, 60);
    }
    if (wave > 1) {
      this.army.addSmartReinforcements(5 + Math.floor(wave * 1.4));
      eventBus.emit('fx:text', { text: `ВОЛНА ${wave}! +ПОДКРЕПЛЕНИЕ`, x: 0, y: 3.4, z: this.playerZ, color: '#38bdf8', size: 22 });
    }
  }

  private setupTowerDefenseArena(trackWidth: number): void {
    if (!this.track) return;
    // Rear citadel line
    const citadel = new THREE.Mesh(
      new THREE.BoxGeometry(trackWidth + 2, 2.2, 2.4),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.6, roughness: 0.35 })
    );
    citadel.position.set(0, 1.1, 8.2);
    this.track.root.add(citadel);

    // 4 interactive turret slots along the flanks
    const positions: Array<[number, number]> = [
      [-trackWidth * 0.46, -4],
      [trackWidth * 0.46, -4],
      [-trackWidth * 0.46, -16],
      [trackWidth * 0.46, -16],
    ];
    this.turretSlots = positions.map(([x, z], i) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.3, 0.45, 8),
        new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 })
      );
      base.position.y = 0.22;
      g.add(base);
      g.position.set(x, 0, z);
      this.track!.root.add(g);
      return { id: i + 1, x, z, level: 0, kind: 'empty', fireTimer: 0, cost: 80, mesh: g };
    });
  }

  upgradeTurretSlot(slotId: number, kind: 'gatling' | 'cannon' | 'laser' = 'gatling'): boolean {
    if (this.activeMode !== 'tower_defense') return false;
    const slot = this.turretSlots.find((s) => s.id === slotId);
    if (!slot) return false;
    if (this.runGold < slot.cost) return false;
    this.runGold -= slot.cost;
    slot.level += 1;
    slot.kind = slot.level === 1 ? kind : slot.kind;
    slot.cost = Math.round(80 * Math.pow(1.65, slot.level));

    // Visual tower upgrade
    const color = slot.kind === 'cannon' ? 0xf97316 : slot.kind === 'laser' ? 0x22d3ee : 0xfacc15;
    const turret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.72, 0.9 + slot.level * 0.35, 8),
      new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.25 })
    );
    turret.position.y = 0.65 + slot.level * 0.18;
    if (slot.mesh.children.length > 1) {
      slot.mesh.remove(slot.mesh.children[1]);
    }
    slot.mesh.add(turret);
    eventBus.emit('audio:play', { key: 'buff', volume: 0.8 });
    this.emitTdState();
    return true;
  }

  private spawnTowerDefenseWave(wave: number): void {
    if (!this.track) return;
    const count = 5 + wave * 3;
    const hp = 26 + wave * 11;
    this.track.spawnEnemySquad(-2.5, -42, Math.ceil(count * 0.5), hp, 'grunt', 2.4 + wave * 0.14, 70);
    this.track.spawnEnemySquad(2.5, -46, Math.ceil(count * 0.5), hp, wave >= 3 ? 'brute' : 'grunt', 2.2 + wave * 0.12, 70);
    if (wave >= 4) this.track.spawnEnemySquad(0, -52, Math.floor(wave / 2), hp * 2.5, 'tank', 1.6, 70);
  }

  private spawnMassiveBattleWave(wave: number): void {
    if (!this.track) return;
    const c = 14 + wave * 8;
    const hp = 26 + wave * 8;
    this.track.spawnEnemySquad(-3.0, -34, Math.ceil(c * 0.45), hp, 'grunt', 2.8, 60);
    this.track.spawnEnemySquad(3.0, -36, Math.ceil(c * 0.4), hp, 'shooter', 2.4, 60);
    this.track.spawnEnemySquad(0, -42, Math.max(2, wave), hp * 2.8, wave % 2 === 0 ? 'tank' : 'brute', 2.0, 60);
    if (wave > 1) {
      this.army.addSmartReinforcements(12 + wave * 4);
      if (wave % 2 === 0) this.army.addUnits('tank', 1);
      eventBus.emit('fx:text', { text: `БИТВА #${wave}! +ЛЕГИОН`, x: 0, y: 3.8, z: this.playerZ, color: '#facc15', size: 22 });
    }
  }

  private emitTdState(): void {
    eventBus.emit('td:state', {
      active: this.activeMode === 'tower_defense' && this.state === 'playing',
      baseHp: Math.round(this.baseHp),
      maxBaseHp: this.maxBaseHp,
      wave: this.wave,
      maxWaves: this.maxWaves,
      runGold: Math.round(this.runGold),
      slots: this.turretSlots.map((s) => ({
        id: s.id,
        x: s.x,
        z: s.z,
        level: s.level,
        kind: s.kind,
        cost: s.cost,
      })),
    });
  }

  triggerSpecial(): void {
    if (this.state !== 'playing' || !this.track || !this.boss) return;
    const fired = this.combat.triggerSpecialAbility(this.army, this.track, this.boss, this.fx);
    if (fired) {
      this.engine.addShake(0.65);
    }
  }

  applyLevelUpChoice(choice: 'damage' | 'health' | 'speed'): void {
    if (choice === 'damage') {
      this.army.addBuff('overdrive', 'УРОН ×1.8', '⚔️', '#22c55e', 14);
      eventBus.emit('fx:text', { text: 'УРОН ×1.8!', x: this.army.anchorX, y: 3.4, z: this.playerZ, color: '#4ade80', size: 24 });
    } else if (choice === 'health') {
      this.army.addBuff('shield', 'ЩИТ + БРОНЯ', '🛡️', '#3b82f6', 14);
      this.army.addSmartReinforcements(6);
      eventBus.emit('fx:text', { text: 'ЩИТ + 6 БОЙЦОВ!', x: this.army.anchorX, y: 3.4, z: this.playerZ, color: '#60a5fa', size: 24 });
    } else {
      this.army.addBuff('speed', 'СКОРОСТЬ+', '⚡', '#a855f7', 12);
      this.army.addSmartReinforcements(4);
      eventBus.emit('fx:text', { text: 'СКОРОСТЬ+!', x: this.army.anchorX, y: 3.4, z: this.playerZ, color: '#c084fc', size: 24 });
    }
    this.fx.spawnConfetti(this.army.anchorX, 2, this.playerZ, 26);
    eventBus.emit('audio:play', { key: 'victory', volume: 0.75 });
    this.state = 'playing';
    this.loop.setPaused(false);
  }

  togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.loop.setPaused(true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.loop.setPaused(false);
    }
  }

  private update(dt: number): void {
    if (this.state === 'menu') {
      const t = performance.now() * 0.00035;
      this.army.update(dt, 0, 0, true);
      this.env?.update(dt, 0);
      this.engine.setCameraTarget(
        new THREE.Vector3(Math.sin(t) * 11.5, 7.6 + Math.sin(t * 1.4) * 0.8, Math.cos(t) * 12.5),
        new THREE.Vector3(0, 2.0, -3.5)
      );
      this.engine.updateCamera(dt);
      this.fx.update(dt, this.engine.camera);
      return;
    }

    if (this.state !== 'playing' || !this.track || !this.boss) return;

    this.elapsedTime += dt;
    if (this.timeSlowRemaining > 0) {
      this.timeSlowRemaining -= dt;
      this.loop.timeScale = 0.62;
    } else {
      this.loop.timeScale = 1.0;
    }

    const stats = economySystem.getComputedStats();
    const isRunner =
      this.activeMode === 'campaign' ||
      this.activeMode === 'endless' ||
      this.activeMode === 'challenge' ||
      this.activeMode === 'treasure_hunt' ||
      this.activeMode === 'time_attack';

    // Forward movement for runner modes
    if (isRunner && !this.bossArenaEntered) {
      const forwardSpeed = this.activeLevel.forwardSpeed * this.army.getSpeedBuffMult();
      this.playerZ -= forwardSpeed * dt;

      if (this.activeMode === 'endless') {
        if (this.playerZ - 150 < this.endlessChunkZ) {
          this.spawnEndlessChunk();
        }
        const dist = Math.round(Math.abs(this.playerZ));
        this.score = dist * 2 + this.combat.enemiesKilled * 8;
        this.runGold += dt * 6;
      } else if (this.playerZ <= this.track.getFinishZ() + (this.activeLevel.hasBoss ? 14 : 0)) {
        if (this.activeLevel.hasBoss && this.boss.alive) {
          this.bossArenaEntered = true;
          this.audio.setMusicContext('boss', this.activeWorld.musicPreset);
        } else {
          this.finishRun(true);
          return;
        }
      }

      // Mid-run Level Up! 3-card upgrade choice (Panel 5!)
      if (
        this.activeMode === 'campaign' &&
        !this.levelUpTriggered &&
        !this.bossArenaEntered &&
        Math.abs(this.playerZ) >= this.activeLevel.trackLength * 0.48
      ) {
        this.levelUpTriggered = true;
        this.state = 'paused';
        this.loop.setPaused(true);
        eventBus.emit('audio:play', { key: 'buff', volume: 1.0 });
        eventBus.emit('levelup:choose', {
          wave: 1,
          options: [
            { id: 'damage', title: '+Урон', subtitle: 'Огонь ×1.8 на 14с', color: '#22c55e', icon: '⚔️' },
            { id: 'health', title: '+Здоровье', subtitle: 'Щит + +6 бойцов', color: '#3b82f6', icon: '🛡️' },
            { id: 'speed', title: '+Скорость', subtitle: 'Рывок + +4 бойца', color: '#a855f7', icon: '⚡' },
          ],
        });
        return;
      }
    }

    // Time Attack timer
    if (this.activeMode === 'time_attack') {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.finishRun(false, 'Время вышло!');
        return;
      }
    }

    this.controller.update(dt, stats.moveSpeedMultiplier);
    this.army.update(dt, this.controller.currentX, this.playerZ, isRunner && !this.bossArenaEntered);

    // Check collisions with gates, hazards, structures, enemy crowds
    this.resolveInteractions(dt);

    // Enemy movement & melee clashes
    this.updateEnemies(dt);

    // Tower Defense turret auto-fire
    if (this.activeMode === 'tower_defense') {
      this.updateTurrets(dt);
    }

    // Combat projectiles
    this.combat.update(
      dt,
      this.army,
      this.track,
      this.boss,
      this.fx,
      () => this.onBossKilled(),
      (g) => {
        this.runGold += g;
      }
    );

    // Boss AI
    this.boss.update(
      dt,
      this.army.anchorX,
      this.army.anchorZ,
      (dmg) => {
        this.army.applyDamage(dmg);
        this.engine.addShake(0.45);
      },
      (x, z, count) => {
        this.track!.spawnEnemySquad(x, z, count, 28 + this.activeWorld.id * 8, 'grunt', 3.0, 50);
      },
      (x, y, z, r, col) => this.fx.spawnExplosion(x, y, z, r, col)
    );

    // Arena mode wave progression
    this.updateArenaWaves(dt);

    // Track visual updates & environment
    this.track.updateVisuals(dt, this.army.anchorX, this.army.anchorZ);
    this.env?.update(dt, this.playerZ);
    this.fx.update(dt, this.engine.camera);

    // Camera follow (zoom slightly during boss arena)
    const camZOffset = this.bossArenaEntered || this.activeMode === 'boss_rush' ? 13.5 : 15.8;
    const camY = this.bossArenaEntered || this.activeMode === 'boss_rush' ? 11.4 : 13.4;
    this.engine.setCameraTarget(
      new THREE.Vector3(this.army.anchorX * 0.45, camY, this.playerZ + camZOffset),
      new THREE.Vector3(this.army.anchorX * 0.3, 1.5, this.playerZ - 11)
    );
    this.engine.updateCamera(dt);

    // Defeat check
    if (this.army.getTotalCount() <= 0) {
      this.finishRun(false, 'Вся армия повержена');
      return;
    }

    // Track peak army & score
    saveSystem.data.stats.maxArmyEver = Math.max(saveSystem.data.stats.maxArmyEver, this.army.peakArmy);
    if (this.activeMode !== 'endless') {
      this.score = Math.round(this.combat.enemiesKilled * 12 + this.army.peakArmy * 5 + this.runGold * 0.5 + this.bossesDefeatedThisRun * 350);
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
      if (this.activeMode === 'tower_defense') this.emitTdState();
    }
  }

  private resolveInteractions(dt: number): void {
    if (!this.track) return;
    const ax = this.army.anchorX;
    const az = this.army.anchorZ;
    const ar = this.army.getFormationRadius() * 0.72;

    // Gates (trigger once per pair)
    const triggeredPairs = new Set<number>();
    for (const g of this.track.gates) {
      if (g.triggered) {
        triggeredPairs.add(g.pairId);
        continue;
      }
      if (Math.abs(az - g.z) < 1.25 && Math.abs(ax - g.x) <= g.halfW + 0.55) {
        if (triggeredPairs.has(g.pairId)) continue;
        // Mark whole pair triggered
        for (const other of this.track.gates) {
          if (other.pairId === g.pairId) {
            other.triggered = true;
            other.frame.visible = false;
          }
        }
        this.applyGate(g.spec.op, g.spec.value, g.spec.label, !!g.spec.risky, g.x, g.z);
      }
    }

    // Structures (secret vaults, converters, generators)
    for (const st of this.track.structures) {
      if (!st.alive) continue;
      if (Math.abs(ax - st.x) < st.halfW + ar * 0.7 && Math.abs(az - st.z) < st.halfD + 1.0) {
        if (st.kind === 'secret_vault' && !st.triggered) {
          st.triggered = true;
          st.alive = false;
          this.chestsCollected += 1;
          this.runCrystals += st.rewardAmount;
          this.runGold += 120;
          this.army.addSmartReinforcements(5);
          this.fx.spawnConfetti(st.x, 1.5, st.z, 18);
          eventBus.emit('audio:play', { key: 'buff', volume: 0.9 });
          eventBus.emit('fx:text', { text: `СЕКРЕТ +${st.rewardAmount}💎`, x: st.x, y: 2.8, z: st.z, color: '#e879f9', size: 22 });
        } else if (st.kind === 'converter' && !st.triggered) {
          st.triggered = true;
          st.alive = false;
          const bonus = Math.min(20, Math.max(st.rewardAmount, Math.floor(this.runGold / 25)));
          this.army.addSmartReinforcements(bonus);
          eventBus.emit('audio:play', { key: 'gate_pos', volume: 0.85 });
          eventBus.emit('fx:text', { text: `КОНВЕРСИЯ +${bonus}`, x: st.x, y: 2.6, z: st.z, color: '#4ade80', size: 20 });
        } else if (st.kind === 'generator' && !st.triggered) {
          st.triggered = true;
          st.alive = false;
          this.army.addSmartReinforcements(st.rewardAmount);
          eventBus.emit('audio:play', { key: 'rescue', volume: 0.85 });
          eventBus.emit('fx:text', { text: `+${st.rewardAmount} ГЕНЕРАТОР`, x: st.x, y: 2.8, z: st.z, color: '#38bdf8', size: 20 });
        } else if (st.kind === 'wall' && Math.abs(az - st.z) < 1.1) {
          this.army.applyDamage(120 * dt);
          st.hp -= this.army.getArmyPower() * 2.5 * dt;
          if (st.hp <= 0) st.alive = false;
        }
      }
    }

    // Hazards & pickups
    for (const h of this.track.hazards) {
      if (h.triggered && (h.kind === 'coin' || h.kind === 'buff' || h.kind === 'merge_allies' || h.kind === 'buy_pad' || h.kind === 'teleporter')) {
        continue;
      }
      const inside = Math.abs(ax - h.x) < h.halfW + ar * 0.5 && Math.abs(az - h.z) < h.halfD + 0.8;
      if (!inside) continue;

      switch (h.kind) {
        case 'coin':
          h.triggered = true;
          this.runGold += h.amount ?? 10;
          eventBus.emit('audio:play', { key: 'coin', volume: 0.55, pitch: 0.95 + Math.random() * 0.2 });
          this.fx.spawnBurst(h.x, 1.0, h.z, 0xfacc15, 4, 4, 0.7);
          break;
        case 'merge_allies':
          h.triggered = true;
          this.army.addSmartReinforcements(h.amount ?? 6);
          eventBus.emit('audio:play', { key: 'rescue', volume: 0.85 });
          eventBus.emit('fx:text', { text: `+${h.amount ?? 6} СОЮЗНИКИ`, x: h.x, y: 2.6, z: h.z, color: '#60a5fa', size: 20 });
          break;
        case 'buy_pad': {
          const cost = h.cost ?? 50;
          if (this.runGold >= cost) {
            h.triggered = true;
            this.runGold -= cost;
            const unit = h.unitReward ?? 'tank';
            this.army.addUnits(unit, h.amount ?? 1);
            eventBus.emit('audio:play', { key: 'buff', volume: 0.95 });
            eventBus.emit('fx:text', { text: `КУПЛЕНО +${h.amount ?? 1}`, x: h.x, y: 2.6, z: h.z, color: '#facc15', size: 20 });
          }
          break;
        }
        case 'buff':
          h.triggered = true;
          this.applyBuffPickup(h.buffKind ?? 'shield', h.x, h.z);
          break;
        case 'saw':
          h.activeTimer += dt;
          if (h.activeTimer > 0.22) {
            h.activeTimer = 0;
            this.army.applyDamage(34);
            this.fx.spawnBurst(ax, 1.0, az, 0xef4444, 6, 7, 0.9);
            this.engine.addShake(0.28);
          }
          break;
        case 'lava':
          this.army.applyDamage(48 * dt);
          break;
        case 'crumbling_bridge':
          h.triggered = true;
          this.army.applyDamage(18 * dt);
          break;
        case 'ice':
          this.controller.onIce = true;
          break;
        case 'water':
          this.controller.externalPushX += Math.sin(this.elapsedTime * 2.5) * 6.5;
          break;
        case 'magnet':
          this.controller.externalPushX += Math.sign(h.x - ax) * 7.2;
          break;
        case 'teleporter':
          if (h.pairedZ !== undefined) {
            h.triggered = true;
            this.playerZ = h.pairedZ;
            this.fx.spawnRing(ax, 0.5, this.playerZ, 4.0, 0xe879f9, 0.45);
            eventBus.emit('audio:play', { key: 'buff', volume: 0.85, pitch: 1.3 });
            eventBus.emit('fx:text', { text: 'ТЕЛЕПОРТ!', x: ax, y: 2.6, z: this.playerZ, color: '#e879f9', size: 21 });
          }
          break;
      }
    }
  }

  private applyGate(op: 'add' | 'sub' | 'mul' | 'div', value: number, label: string, risky: boolean, x: number, z: number): void {
    const before = this.army.getTotalCount();
    if (op === 'add') this.army.addSmartReinforcements(value);
    else if (op === 'mul') this.army.multiplyArmy(value);
    else if (op === 'sub') this.army.removeFlatUnits(value);
    else if (op === 'div') this.army.divideArmy(value);

    if (risky) {
      this.enemySpeedBoost = Math.min(1.6, this.enemySpeedBoost + 0.16);
      this.runGold += 85;
    }

    const delta = this.army.getTotalCount() - before;
    this.gatesPassed++;
    saveSystem.data.stats.totalGatesPassed += 1;
    saveSystem.data.weekly.gatesPassed += 1;

    const positive = op === 'add' || op === 'mul';
    eventBus.emit('gate:passed', { label, kind: op, delta, risky });
    eventBus.emit('audio:play', { key: positive ? 'gate_pos' : 'gate_neg', volume: 0.9 });
    eventBus.emit('fx:text', {
      text: `${delta >= 0 ? '+' : ''}${delta}${risky ? ' ⚡РИСК' : ''}`,
      x,
      y: 3.1,
      z,
      color: positive ? '#4ade80' : '#f87171',
      size: 24,
    });
    this.fx.spawnBurst(x, 1.5, z, positive ? 0x38bdf8 : 0xef4444, 14, 7, 1.0);
  }

  private applyBuffPickup(kind: string, x: number, z: number): void {
    eventBus.emit('audio:play', { key: 'buff', volume: 0.9 });
    switch (kind) {
      case 'speed':
        this.army.addBuff('speed', 'УСКОРЕНИЕ', '⚡', '#22c55e', 6.5);
        eventBus.emit('fx:text', { text: 'УСКОРЕНИЕ!', x, y: 2.5, z, color: '#4ade80', size: 20 });
        break;
      case 'time_slow':
        this.timeSlowRemaining = 5.0;
        this.army.addBuff('time_slow', 'ЗАМЕДЛЕНИЕ', '⏱️', '#38bdf8', 5.0);
        if (this.activeMode === 'time_attack') this.timeRemaining += 5;
        eventBus.emit('fx:text', { text: 'ЗАМЕДЛЕНИЕ!', x, y: 2.5, z, color: '#38bdf8', size: 20 });
        break;
      case 'shield':
        this.army.addBuff('shield', 'ЩИТ', '🛡️', '#06b6d4', 7.0);
        eventBus.emit('fx:text', { text: 'ЩИТ АКТИВЕН!', x, y: 2.5, z, color: '#22d3ee', size: 20 });
        break;
      case 'clone_surge':
        this.army.addSmartReinforcements(8);
        eventBus.emit('fx:text', { text: '+8 КЛОНОВ!', x, y: 2.5, z, color: '#c084fc', size: 22 });
        break;
      case 'overdrive':
        this.army.addBuff('overdrive', 'ОГОНЬ ×1.8', '🔥', '#f97316', 7.5);
        eventBus.emit('fx:text', { text: 'ОГОНЬ ×1.8!', x, y: 2.5, z, color: '#fb923c', size: 20 });
        break;
      case 'crystal_chest':
        this.chestsCollected += 1;
        this.runCrystals += 8;
        this.runGold += 100;
        eventBus.emit('fx:text', { text: '+8💎 +100💰', x, y: 2.5, z, color: '#facc15', size: 21 });
        break;
    }
  }

  private updateEnemies(dt: number): void {
    if (!this.track) return;
    const ax = this.army.anchorX;
    const az = this.army.anchorZ;

    for (const sq of this.track.enemies) {
      if (!sq.alive || sq.count <= 0) continue;

      if (this.activeMode === 'tower_defense') {
        sq.z += sq.speed * this.enemySpeedBoost * dt;
        if (sq.z >= 7.5) {
          this.baseHp = Math.max(0, this.baseHp - sq.count * 4);
          sq.alive = false;
          this.engine.addShake(0.5);
          if (this.baseHp <= 0) {
            this.finishRun(false, 'Цитадель разрушена!');
            return;
          }
          continue;
        }
      } else {
        const dz = az - sq.z;
        if (dz > -4 && dz < sq.aggroRange) {
          const dx = ax - sq.x;
          const dist = Math.max(0.1, Math.hypot(dx, dz));
          sq.x += (dx / dist) * sq.speed * this.enemySpeedBoost * dt;
          sq.z += (dz / dist) * sq.speed * this.enemySpeedBoost * dt;
        }
      }

      // Melee clash with player army
      const clashRad = this.army.getFormationRadius() * 0.8 + Math.min(2.8, 1.0 + Math.sqrt(sq.count) * 0.3);
      if ((ax - sq.x) ** 2 + (az - sq.z) ** 2 <= clashRad * clashRad) {
        const armyDps = Math.max(20, this.army.getArmyPower() * 9.5);
        sq.hpBuffer += armyDps * dt;
        while (sq.hpBuffer >= sq.unitHp && sq.count > 0) {
          sq.hpBuffer -= sq.unitHp;
          sq.count -= 1;
          this.combat.enemiesKilled += 1;
          this.runGold += 7;
        }
        this.army.applyDamage((14 + sq.count * 3.8) * dt * 2.2);
        this.engine.addShake(0.08);
        if (sq.count <= 0) {
          sq.alive = false;
          this.fx.spawnExplosion(sq.x, 0.6, sq.z, 2.2, 0xef4444);
          this.runGold += sq.rewardGold;
        }
      }
    }
  }

  private updateTurrets(dt: number): void {
    if (!this.track) return;
    for (const slot of this.turretSlots) {
      if (slot.level <= 0) continue;
      slot.fireTimer -= dt;
      if (slot.fireTimer > 0) continue;
      let target = null as (typeof this.track.enemies)[number] | null;
      let best = 36;
      for (const sq of this.track.enemies) {
        if (!sq.alive) continue;
        const d = Math.hypot(sq.x - slot.x, sq.z - slot.z);
        if (d < best) {
          best = d;
          target = sq;
        }
      }
      if (!target) continue;
      slot.fireTimer = slot.kind === 'gatling' ? 0.42 : slot.kind === 'laser' ? 0.55 : 0.95;
      const dmg = (slot.kind === 'cannon' ? 42 : slot.kind === 'laser' ? 30 : 18) * (1 + (slot.level - 1) * 0.55);
      target.hpBuffer += dmg;
      this.combat.damageDealt += dmg;
      while (target.hpBuffer >= target.unitHp && target.count > 0) {
        target.hpBuffer -= target.unitHp;
        target.count -= 1;
        this.combat.enemiesKilled += 1;
        this.runGold += 12;
      }
      if (target.count <= 0) {
        target.alive = false;
        this.fx.spawnExplosion(target.x, 0.5, target.z, 2.2, 0xfacc15);
      } else {
        this.fx.spawnBurst(target.x, 1.0, target.z, 0x22d3ee, 3, 4, 0.6);
      }
    }
  }

  private onBossKilled(): void {
    this.bossesDefeatedThisRun += 1;
    this.combat.enemiesKilled += 1;
    saveSystem.data.stats.totalBossesKilled += 1;
    saveSystem.data.weekly.bossesKilled += 1;
    this.runGold += 350 * this.activeWorld.rewardMultiplier;
    this.runCrystals += 12 + this.activeWorld.id * 2;
    this.runCores += 2;
    this.fx.spawnExplosion(this.boss?.x ?? 0, 2.2, this.boss?.z ?? -32, 8.5, 0xfbbf24);
    this.fx.spawnConfetti(this.boss?.x ?? 0, 2.5, this.boss?.z ?? -32, 50);
    eventBus.emit('audio:play', { key: 'victory', volume: 1 });
    eventBus.emit('boss:killed', {
      name: this.boss?.name ?? 'Boss',
      rewardGold: Math.round(350 * this.activeWorld.rewardMultiplier),
      rewardCrystals: 12 + this.activeWorld.id * 2,
    });

    if (this.activeMode === 'boss_rush') {
      if (this.wave >= this.maxWaves) {
        this.finishRun(true, 'Все титаны Boss Rush повержены!');
      } else {
        this.wave += 1;
        this.spawnBossForWave(this.wave);
      }
    } else if (this.activeMode === 'campaign' || this.activeMode === 'challenge' || this.activeMode === 'army_builder') {
      this.finishRun(true);
    }
  }

  private updateArenaWaves(dt: number): void {
    if (!this.track) return;
    const anyAlive = this.track.enemies.some((e) => e.alive && e.count > 0);
    if (this.activeMode === 'army_builder') {
      if (!anyAlive && !(this.boss?.active && this.boss.alive)) {
        this.finishRun(true, 'Ваша армия одержала победу в симуляции!');
      }
      return;
    }
    if (this.activeMode === 'survival' || this.activeMode === 'tower_defense' || this.activeMode === 'endless_battle') {
      if (!anyAlive) {
        this.waveSpawnTimer -= dt;
        if (this.waveSpawnTimer <= 0) {
          this.waveSpawnTimer = 1.6;
          if (this.activeMode === 'tower_defense' && this.wave >= this.maxWaves) {
            this.finishRun(true, 'Цитадель успешно защищена!');
            return;
          }
          this.wave += 1;
          if (this.activeMode === 'survival') this.spawnSurvivalWave(this.wave);
          else if (this.activeMode === 'tower_defense') this.spawnTowerDefenseWave(this.wave);
          else this.spawnMassiveBattleWave(this.wave);
        }
      }
    }
  }

  private finishRun(victory: boolean, detailText?: string): void {
    if (this.state === 'ended') return;
    this.state = 'ended';
    this.controller.enabled = false;
    this.loop.timeScale = 1.0;

    const stats = economySystem.getComputedStats();
    const bonusMult = Math.min(3.5, 1 + Math.floor(this.army.getTotalCount() / 20) * 0.25);
    const ch = this.activeMode === 'challenge' ? getDailyChallenge() : null;

    let goldEarned = Math.round(
      ((victory ? this.activeLevel.rewardGold : this.activeLevel.rewardGold * 0.35) + this.runGold) *
        stats.incomeMultiplier *
        (ch ? ch.rewardMult : 1) *
        (victory ? bonusMult : 1)
    );
    let crystalsEarned = Math.round((victory ? this.activeLevel.rewardCrystals : Math.floor(this.activeLevel.rewardCrystals * 0.25)) + this.runCrystals);
    let rareCoresEarned = (victory ? this.activeLevel.rewardRareCores : 0) + this.runCores;
    let tokensEarned = victory ? this.activeLevel.rewardTokens + (ch ? 5 : 0) : 0;

    if (this.activeMode === 'army_builder') {
      // Sandbox simulation grants a small test reward only
      goldEarned = Math.min(120, Math.round(this.combat.enemiesKilled * 2));
      crystalsEarned = 0;
      rareCoresEarned = 0;
      tokensEarned = 0;
    } else if (this.activeMode === 'time_attack' && victory) {
      crystalsEarned += Math.max(5, Math.round(this.timeRemaining * 0.6));
    }

    // Update records & stats
    const d = saveSystem.data;
    d.stats.totalEnemiesKilled += this.combat.enemiesKilled;
    d.weekly.enemiesKilled += this.combat.enemiesKilled;
    d.stats.maxArmyEver = Math.max(d.stats.maxArmyEver, this.army.peakArmy);
    d.stats.totalPrisonersRescued += this.prisonersRescued;

    let newRecord = false;
    if (this.activeMode === 'endless') {
      const dist = Math.round(Math.abs(this.playerZ));
      if (dist > d.records.endlessBestDistance) {
        d.records.endlessBestDistance = dist;
        newRecord = true;
      }
      if (this.score > d.records.endlessBestScore) d.records.endlessBestScore = this.score;
    } else if (this.activeMode === 'boss_rush' && this.bossesDefeatedThisRun > d.records.bossRushBestStage) {
      d.records.bossRushBestStage = this.bossesDefeatedThisRun;
      newRecord = true;
    } else if (this.activeMode === 'survival' && this.wave > d.records.survivalBestWave) {
      d.records.survivalBestWave = this.wave;
      newRecord = true;
    } else if (this.activeMode === 'tower_defense' && this.wave > d.records.towerDefenseBestWave) {
      d.records.towerDefenseBestWave = this.wave;
      newRecord = true;
    } else if (this.activeMode === 'endless_battle' && this.wave > d.records.endlessBattleBestWave) {
      d.records.endlessBattleBestWave = this.wave;
      newRecord = true;
    } else if (this.activeMode === 'treasure_hunt' && goldEarned > d.records.treasureBestGold) {
      d.records.treasureBestGold = goldEarned;
      newRecord = true;
    } else if (this.activeMode === 'challenge' && this.score > d.records.challengeBestScore) {
      d.records.challengeBestScore = this.score;
      newRecord = true;
    }

    const stars = !victory
      ? 0
      : this.score >= this.activeLevel.starTargets[2]
        ? 3
        : this.score >= this.activeLevel.starTargets[1]
          ? 2
          : 1;

    if (this.activeMode === 'campaign' && victory) {
      progressionSystem.recordLevelWin(this.activeLevel.levelNumber, stars);
    }

    economySystem.addCurrency('gold', goldEarned);
    economySystem.addCurrency('crystals', crystalsEarned);
    economySystem.addCurrency('rareCores', rareCoresEarned);
    economySystem.addCurrency('tokens', tokensEarned);

    const newlyUnlocked = progressionSystem.evaluateAchievements();

    if (victory) {
      this.fx.spawnConfetti(this.army.anchorX, 2, this.army.anchorZ, 48);
      eventBus.emit('audio:play', { key: 'victory', volume: 1 });
    } else {
      eventBus.emit('audio:play', { key: 'defeat', volume: 1 });
    }

    const result: RunResult = {
      victory,
      mode: this.activeMode,
      worldId: this.activeWorld.id,
      levelNumber: this.activeLevel.levelNumber,
      stars,
      score: this.score,
      enemiesKilled: this.combat.enemiesKilled,
      peakArmy: this.army.peakArmy,
      remainingArmy: this.army.getTotalCount(),
      damageDealt: Math.round(this.combat.damageDealt),
      elapsedTime: this.elapsedTime,
      goldEarned,
      crystalsEarned,
      rareCoresEarned,
      tokensEarned,
      bonusMultiplier: bonusMult,
      newlyUnlockedAchievements: newlyUnlocked,
      newRecord,
      detailText,
    };

    eventBus.emit(victory ? 'level:complete' : 'level:failed', result);
    eventBus.emit('td:state', { active: false, baseHp: 0, maxBaseHp: 0, wave: 0, maxWaves: 0, runGold: 0, slots: [] });
  }

  private emitHud(): void {
    const modeCfg = MODE_MAP[this.activeMode];
    const subtitleMap: Partial<Record<GameModeId, string>> = {
      endless: `Дистанция: ${Math.round(Math.abs(this.playerZ))} м`,
      boss_rush: `Титан #${this.wave}/${this.maxWaves}`,
      survival: `Волна ${this.wave}`,
      army_builder: `Симуляция · ${this.activeWorld.name}`,
      tower_defense: `Оборона базы · Волна ${this.wave}/${this.maxWaves}`,
      endless_battle: `Битва армий #${this.wave}`,
    };
    const progress =
      this.activeMode === 'endless'
        ? Math.min(1, (Math.abs(this.playerZ) % 200) / 200)
        : this.activeMode === 'boss_rush'
          ? Math.min(1, (this.wave - 1) / this.maxWaves)
          : this.activeMode === 'tower_defense'
            ? Math.min(1, (this.wave - 1) / this.maxWaves)
            : this.activeMode === 'survival' || this.activeMode === 'endless_battle'
              ? Math.min(1, (this.wave % 10) / 10)
              : Math.max(0, Math.min(1, Math.abs(this.playerZ) / Math.max(1, this.activeLevel.trackLength)));

    eventBus.emit('mode:update', {
      mode: this.activeMode,
      worldId: this.activeWorld.id,
      worldName: this.activeWorld.name,
      levelNumber: this.activeLevel.levelNumber,
      title: this.activeMode === 'campaign' ? `Уровень ${this.activeLevel.levelNumber}` : modeCfg.name,
      subtitle: subtitleMap[this.activeMode] ?? this.activeLevel.title,
      progress,
      runGold: Math.round(this.runGold),
      runCrystals: Math.round(this.runCrystals),
      runCores: this.runCores,
      enemiesKilled: this.combat.enemiesKilled,
      timer: this.activeMode === 'time_attack' ? Math.max(0, this.timeRemaining) : undefined,
      wave: this.activeMode === 'survival' || this.activeMode === 'tower_defense' || this.activeMode === 'endless_battle' || this.activeMode === 'boss_rush' ? this.wave : undefined,
      maxWaves: this.activeMode === 'tower_defense' || this.activeMode === 'boss_rush' ? this.maxWaves : undefined,
      baseHp: this.activeMode === 'tower_defense' ? Math.round(this.baseHp) : undefined,
      maxBaseHp: this.activeMode === 'tower_defense' ? this.maxBaseHp : undefined,
      splitActive: this.controller.splitActive,
      score: this.score,
      chestCount: this.activeMode === 'treasure_hunt' ? this.chestsCollected : undefined,
    });
  }

  dispose(): void {
    this.loop.stop();
    this.controller.dispose();
    this.combat.dispose();
    this.army.dispose();
    this.fx.dispose();
    this.audio.dispose();
    this.engine.dispose();
  }
}
