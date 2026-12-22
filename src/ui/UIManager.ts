import { eventBus, type ModeHudState, type RunResult } from '../core/EventBus';
import {
  ACHIEVEMENTS,
  CHESTS,
  DAILY_REWARDS,
  PRESTIGE_REQUIREMENT_LEVELS,
  UPGRADES,
  WEEKLY_QUESTS,
  getPrestigeMultiplier,
  getUpgradeCost,
} from '../data/economy';
import { getLevelConfig, getLevelsForWorld } from '../data/levels';
import { GAME_MODES, getDailyChallenge, type GameModeId } from '../data/modes';
import { RARITY_COLORS, RARITY_LABELS, UNITS, UNIT_MAP, getUnitUpgradeCost, type UnitId } from '../data/units';
import { WORLDS, getWorldById } from '../data/worlds';
import type { GameManager } from '../gameplay/GameManager';
import { economySystem, type ChestOpenResult } from '../systems/EconomySystem';
import { progressionSystem } from '../systems/ProgressionSystem';
import { saveSystem, type GraphicsQuality } from '../systems/SaveSystem';

type ModalId =
  | null
  | 'worlds'
  | 'levels'
  | 'modes'
  | 'army_builder'
  | 'army'
  | 'upgrades'
  | 'shop'
  | 'achievements'
  | 'settings'
  | 'pause'
  | 'result'
  | 'chest_result';

export class UIManager {
  private root: HTMLElement;
  private gm: GameManager;
  private activeModal: ModalId = null;
  private selectedWorldId = 1;
  private shopTab: 'chests' | 'daily' | 'weekly' | 'prestige' = 'chests';
  private lastResult: RunResult | null = null;
  private lastChest: ChestOpenResult | null = null;
  private levelUpOptions: Array<{ id: 'damage' | 'health' | 'speed'; title: string; subtitle: string; color: string; icon: string }> = [];
  private showSwipeHint = true;
  private builderEnemy: 'squad' | 'horde' | 'boss' = 'horde';
  private builderWorldId = 1;

  // Live HUD state
  private armyTotal = 4;
  private armyPower = 4;
  private armyCounts: Record<string, number> = {};
  private splitActive = false;
  private hudMode: ModeHudState | null = null;
  private activeBuffs: Array<{ id: string; label: string; remaining: number; duration: number; icon: string; color: string }> = [];
  private bossHud: { visible: boolean; name: string; hp: number; maxHp: number; phase: number } = {
    visible: false,
    name: '',
    hp: 0,
    maxHp: 1,
    phase: 1,
  };
  private abilityState = { charge: 100, ready: true, cooldown: 0 };
  private tdState: {
    active: boolean;
    baseHp: number;
    maxBaseHp: number;
    wave: number;
    maxWaves: number;
    runGold: number;
    slots: Array<{ id: number; x: number; z: number; level: number; kind: string; cost: number }>;
  } = { active: false, baseHp: 100, maxBaseHp: 100, wave: 1, maxWaves: 7, runGold: 0, slots: [] };

  private toasts: Array<{ id: number; text: string }> = [];
  private nextToastId = 1;
  private hudContainer: HTMLElement | null = null;
  private toastContainer: HTMLElement;

  constructor(root: HTMLElement, gm: GameManager) {
    this.root = root;
    this.gm = gm;
    this.selectedWorldId = getLevelConfig(saveSystem.data.currentLevel).worldId;

    this.toastContainer = document.createElement('div');
    this.toastContainer.className = 'toast-container';
    document.body.appendChild(this.toastContainer);

    this.bindEvents();
    this.render();
  }

  private bindEvents(): void {
    eventBus.on('save:updated', () => {
      if (this.gm.state === 'menu' || this.activeModal) {
        this.render();
      }
    });

    eventBus.on('army:changed', ({ counts, total, power, split }) => {
      this.armyCounts = counts;
      this.armyTotal = total;
      this.armyPower = power;
      this.splitActive = split;
      if (this.gm.state === 'playing') this.updateHudDom();
    });

    eventBus.on('mode:update', (state) => {
      this.hudMode = state;
      if (this.gm.state === 'playing') this.updateHudDom();
    });

    eventBus.on('buff:tick', ({ buffs }) => {
      this.activeBuffs = buffs;
      if (this.gm.state === 'playing') this.updateHudDom();
    });

    eventBus.on('boss:spawn', ({ name, hp, maxHp, phase }) => {
      this.bossHud = { visible: true, name, hp, maxHp, phase };
      if (this.gm.state === 'playing') this.updateHudDom();
    });

    eventBus.on('boss:damaged', ({ hp, maxHp, phase }) => {
      this.bossHud.hp = hp;
      this.bossHud.maxHp = maxHp;
      this.bossHud.phase = phase;
      if (this.gm.state === 'playing') this.updateHudDom();
    });

    eventBus.on('boss:phase', ({ phase, name }) => {
      this.showToast(`⚠️ ${name}: ФАЗА ${phase}!`);
    });

    eventBus.on('boss:killed', () => {
      this.bossHud.visible = false;
      if (this.gm.state === 'playing') this.updateHudDom();
    });

    eventBus.on('ability:state', (st) => {
      this.abilityState = st;
      if (this.gm.state === 'playing') this.updateHudDom();
    });

    eventBus.on('td:state', (st) => {
      this.tdState = st;
      if (this.gm.state === 'playing') this.updateHudDom();
    });

    eventBus.on('achievement:unlocked', ({ title, rewardText }) => {
      this.showToast(`🏆 Достижение: ${title} (${rewardText})`);
    });

    eventBus.on('level:complete', (res) => {
      this.lastResult = res;
      this.bossHud.visible = false;
      this.activeModal = 'result';
      this.render();
    });

    eventBus.on('level:failed', (res) => {
      this.lastResult = res;
      this.bossHud.visible = false;
      this.activeModal = 'result';
      this.render();
    });

    eventBus.on('levelup:choose', ({ options }) => {
      this.levelUpOptions = options;
      this.render();
    });

    eventBus.on('player:steered', () => {
      this.showSwipeHint = false;
      const hint = this.root.querySelector('#swipe-hint');
      hint?.classList.add('hidden');
    });

    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && (this.gm.state === 'playing' || this.gm.state === 'paused')) {
        this.activeModal = this.gm.state === 'paused' ? 'pause' : null;
        this.render();
      }
    });
  }

  private clickSfx(): void {
    eventBus.emit('audio:play', { key: 'click', volume: 0.7 });
  }

  private showToast(text: string): void {
    const id = this.nextToastId++;
    this.toasts.push({ id, text });
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.toastContainer.appendChild(el);
    window.setTimeout(() => {
      el.remove();
      this.toasts = this.toasts.filter((t) => t.id !== id);
    }, 3200);
  }

  private openModal(id: ModalId): void {
    this.clickSfx();
    this.activeModal = id;
    this.render();
  }

  private fmt(n: number): string {
    return Math.round(n).toLocaleString('ru-RU');
  }

  private render(): void {
    this.hudContainer = null;
    if (this.gm.state === 'menu') {
      this.root.innerHTML = this.renderTopBar() + this.renderMainMenu() + (this.activeModal ? this.renderModal() : '');
      this.bindMenuHandlers();
      if (this.activeModal) this.bindModalHandlers();
    } else if (this.gm.state === 'playing' || this.gm.state === 'paused') {
      this.root.innerHTML = this.renderHudShell() + (this.activeModal ? this.renderModal() : '');
      this.hudContainer = this.root.querySelector('#hud-live-root');
      this.bindHudHandlers();
      this.updateHudDom();
      if (this.activeModal) this.bindModalHandlers();
    } else {
      this.root.innerHTML = this.renderTopBar() + (this.activeModal ? this.renderModal() : '');
      if (this.activeModal) this.bindModalHandlers();
    }
  }

  private renderTopBar(): string {
    const d = saveSystem.data;
    const muted = d.settings.muted;
    return `
      <div class="top-bar">
        <div class="currency-strip">
          <div class="pill gold">💰 <span>${this.fmt(d.currencies.gold)}</span></div>
          <div class="pill crystal">💎 <span>${this.fmt(d.currencies.crystals)}</span></div>
          <div class="pill core">🟣 <span>${this.fmt(d.currencies.rareCores)}</span></div>
          <div class="pill token">🎟️ <span>${this.fmt(d.currencies.tokens)}</span></div>
          ${d.prestigeLevel > 0 ? `<div class="pill prestige">♻️ P${d.prestigeLevel} (×${getPrestigeMultiplier(d.prestigeLevel).toFixed(2)})</div>` : ''}
        </div>
        <div class="row-flex ui-interactive">
          <button class="btn" data-action="toggle-mute" title="Звук">${muted ? '🔇' : '🔊'}</button>
          <button class="btn" data-modal="settings" title="Настройки">⚙️</button>
        </div>
      </div>
    `;
  }

  private renderMainMenu(): string {
    const d = saveSystem.data;
    const nextLvl = getLevelConfig(d.currentLevel);
    const world = getWorldById(nextLvl.worldId);
    const unclaimedAch = progressionSystem.getUnclaimedRewardsCount();
    const dailyReady = economySystem.canClaimDailyReward() ? 1 : 0;

    return `
      <div class="menu-shell">
        <div class="hero-brand">
          <span class="kicker">Crowd Evolution · 3D Strategy Runner</span>
          <h1>ETERNAL LEGION</h1>
          <p>${world.icon} ${world.name} · ⭐ ${saveSystem.getTotalStars()} · Рекорд армии: ${d.stats.maxArmyEver}</p>
        </div>

        <div class="menu-bottom">
          <button class="btn-play-main" data-action="play-continue">
            ▶ ИГРАТЬ
            <span class="sub">Уровень ${nextLvl.levelNumber} · ${nextLvl.title}</span>
          </button>

          <div class="nav-grid">
            <button class="nav-tile" data-modal="worlds"><span class="ico">🌍</span>Миры (12)</button>
            <button class="nav-tile" data-modal="levels"><span class="ico">🗺️</span>Уровни</button>
            <button class="nav-tile" data-modal="modes"><span class="ico">🎮</span>Режимы (10)</button>
            <button class="nav-tile" data-modal="army"><span class="ico">👥</span>Армия</button>
            <button class="nav-tile" data-modal="upgrades"><span class="ico">⬆️</span>Прокачка</button>
            <button class="nav-tile" data-modal="shop">
              <span class="ico">🛒</span>Магазин
              ${dailyReady ? `<span class="badge-dot">!</span>` : ''}
            </button>
            <button class="nav-tile" data-modal="achievements">
              <span class="ico">🏆</span>Награды
              ${unclaimedAch > 0 ? `<span class="badge-dot">${unclaimedAch}</span>` : ''}
            </button>
            <button class="nav-tile" data-modal="settings"><span class="ico">⚙️</span>Настройки</button>
          </div>
        </div>
      </div>
    `;
  }

  private renderHudShell(): string {
    return `
      <div id="hud-live-root" class="hud-layer">
        <div>
          <div class="hud-top">
            <div class="row-flex ui-interactive">
              <button class="hud-circle-btn" data-action="hud-pause" title="Пауза">⚙️</button>
              <button class="hud-circle-btn" data-action="hud-mute" title="Звук" style="width:40px;height:40px;font-size:16px">${saveSystem.data.settings.muted ? '🔇' : '🔊'}</button>
            </div>

            <div class="hud-center">
              <div id="hud-title" class="hud-level-badge">Загрузка...</div>
              <div class="progress-track"><div id="hud-progress" class="progress-fill" style="width:0%"></div></div>
              <div id="hud-extra" class="row-flex" style="font-size:12px;font-weight:800;text-shadow:0 1px 4px #000"></div>
            </div>

            <div class="hud-coin-pill">
              <span id="hud-coin-val">0</span>
              <span class="hud-coin-icon">$</span>
            </div>
          </div>

          <div id="hud-boss-wrap" class="boss-bar-wrap" style="display:none">
            <div class="boss-skull-badge">💀</div>
            <div class="boss-bar-outer">
              <div id="hud-boss-fill" class="boss-bar-fill" style="width:100%"></div>
              <div id="hud-boss-hp" class="boss-bar-text">0</div>
            </div>
          </div>

          <div id="hud-buffs" class="hud-buffs"></div>
        </div>

        <div id="swipe-hint" class="swipe-hint ${this.showSwipeHint ? '' : 'hidden'}">
          <span class="swipe-arrow">⬅</span>
          <span class="swipe-hand">👆</span>
          <span class="swipe-arrow">➡</span>
        </div>

        <div>
          <div id="hud-td-dock" class="td-dock" style="display:none"></div>
          <div class="hud-bottom">
            <div id="hud-unit-strip" class="unit-strip"></div>
            <div class="action-dock">
              <button id="hud-split-btn" class="btn btn-primary" data-action="hud-split">⇄ Разделить</button>
              <button id="hud-ability-btn" class="ability-btn ready" data-action="hud-ability">☄️ УДАР</button>
            </div>
          </div>
        </div>
      </div>
      ${this.levelUpOptions.length > 0 ? this.renderLevelUpOverlay() : ''}
    `;
  }

  private renderLevelUpOverlay(): string {
    return `
      <div class="levelup-overlay">
        <div class="levelup-title">LEVEL UP!</div>
        <div>
          <div class="levelup-sub" style="text-align:center">Выберите усиление армии:</div>
          <div class="upgrade-cards-row">
            ${this.levelUpOptions
              .map(
                (o) => `
              <button class="upgrade-pick-card ${o.id}" data-levelup-pick="${o.id}">
                <span class="u-ico">${o.icon}</span>
                <span class="u-title">${o.title}</span>
                <span class="u-sub">${o.subtitle}</span>
              </button>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  private updateHudDom(): void {
    if (!this.hudContainer) return;
    const totalEl = this.hudContainer.querySelector('#hud-army-total');
    const powerEl = this.hudContainer.querySelector('#hud-army-power');
    if (totalEl) totalEl.textContent = `${this.armyTotal}`;
    if (powerEl) powerEl.textContent = `Мощь ${this.fmt(this.armyPower)}`;

    const coinEl = this.hudContainer.querySelector('#hud-coin-val');
    if (coinEl) coinEl.textContent = this.fmt(saveSystem.data.currencies.gold + (this.hudMode?.runGold ?? 0));

    const titleEl = this.hudContainer.querySelector('#hud-title');
    const progEl = this.hudContainer.querySelector('#hud-progress') as HTMLElement | null;
    const extraEl = this.hudContainer.querySelector('#hud-extra');

    if (this.hudMode) {
      if (titleEl) {
        const w = getWorldById(this.hudMode.worldId);
        titleEl.textContent = `${w.icon} ${this.hudMode.title} · ${this.hudMode.subtitle}`;
      }
      if (progEl) progEl.style.width = `${Math.round(this.hudMode.progress * 100)}%`;
      if (extraEl) {
        const parts = [`👥 ${this.armyTotal}`, `💀 ${this.hudMode.enemiesKilled}`];
        if (this.hudMode.runCrystals > 0) parts.push(`💎 ${this.hudMode.runCrystals}`);
        if (this.hudMode.timer !== undefined) parts.push(`⏱️ ${this.hudMode.timer.toFixed(1)}с`);
        if (this.hudMode.wave !== undefined) {
          parts.push(`🌊 ${this.hudMode.wave}${this.hudMode.maxWaves ? '/' + this.hudMode.maxWaves : ''}`);
        }
        if (this.hudMode.baseHp !== undefined) parts.push(`🏰 ${this.hudMode.baseHp}%`);
        if (this.hudMode.chestCount !== undefined) parts.push(`🧰 ${this.hudMode.chestCount}`);
        extraEl.textContent = parts.join('  ·  ');
      }
    }

    const bossWrap = this.hudContainer.querySelector('#hud-boss-wrap') as HTMLElement | null;
    if (bossWrap) {
      bossWrap.style.display = this.bossHud.visible ? 'flex' : 'none';
      if (this.bossHud.visible) {
        const bh = this.hudContainer.querySelector('#hud-boss-hp');
        const bf = this.hudContainer.querySelector('#hud-boss-fill') as HTMLElement | null;
        if (bh) bh.textContent = `${this.fmt(this.bossHud.hp)}`;
        if (bf) bf.style.width = `${Math.max(0, Math.min(100, (this.bossHud.hp / this.bossHud.maxHp) * 100))}%`;
      }
    }

    const buffsEl = this.hudContainer.querySelector('#hud-buffs');
    if (buffsEl) {
      buffsEl.innerHTML = this.activeBuffs
        .map((b) => `<div class="buff-chip" style="border-color:${b.color}">${b.icon} ${b.label} ${b.remaining.toFixed(1)}с</div>`)
        .join('');
    }

    const stripEl = this.hudContainer.querySelector('#hud-unit-strip');
    if (stripEl) {
      stripEl.innerHTML = UNITS.filter((u) => (this.armyCounts[u.id] ?? 0) > 0)
        .map((u) => `<div class="unit-chip">${u.icon} ${this.armyCounts[u.id]}</div>`)
        .join('');
    }

    const splitBtn = this.hudContainer.querySelector('#hud-split-btn');
    if (splitBtn) {
      splitBtn.textContent = this.splitActive ? '⇆ Объединить' : '⇄ Разделить';
    }

    const abBtn = this.hudContainer.querySelector('#hud-ability-btn') as HTMLButtonElement | null;
    if (abBtn) {
      abBtn.classList.toggle('ready', this.abilityState.ready);
      abBtn.disabled = !this.abilityState.ready;
      abBtn.textContent = this.abilityState.ready ? '☄️ УДАР [Space]' : `☄️ ${Math.round(this.abilityState.charge)}%`;
    }

    const tdDock = this.hudContainer.querySelector('#hud-td-dock') as HTMLElement | null;
    if (tdDock) {
      if (this.tdState.active) {
        tdDock.style.display = 'flex';
        tdDock.innerHTML = this.tdState.slots
          .map(
            (s) => `
            <button class="btn ${this.tdState.runGold >= s.cost ? 'btn-gold' : ''}" data-td-slot="${s.id}" ${this.tdState.runGold < s.cost ? 'disabled' : ''}>
              🗼 Турель #${s.id} ${s.level === 0 ? 'Построить' : `Ур.${s.level}→${s.level + 1}`} (${s.cost}💰)
            </button>`
          )
          .join('');
        tdDock.querySelectorAll('[data-td-slot]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = Number((btn as HTMLElement).dataset.tdSlot);
            const kinds: Array<'gatling' | 'cannon' | 'laser'> = ['gatling', 'cannon', 'laser'];
            this.gm.upgradeTurretSlot(id, kinds[(id - 1) % kinds.length]);
          });
        });
      } else {
        tdDock.style.display = 'none';
      }
    }
  }

  private renderModal(): string {
    switch (this.activeModal) {
      case 'worlds': return this.wrapModal('🌍 Выбор миров (12)', this.renderWorldsBody());
      case 'levels': return this.wrapModal(`🗺️ Уровни — ${getWorldById(this.selectedWorldId).name}`, this.renderLevelsBody());
      case 'modes': return this.wrapModal('🎮 Игровые режимы (10)', this.renderModesBody());
      case 'army_builder': return this.wrapModal('🧩 Army Builder — Конструктор армии', this.renderArmyBuilderBody());
      case 'army': return this.wrapModal('👥 Коллекция и состав армии', this.renderArmyBody());
      case 'upgrades': return this.wrapModal('⬆️ Улучшения легиона', this.renderUpgradesBody());
      case 'shop': return this.wrapModal('🛒 Магазин, задания и Престиж', this.renderShopBody());
      case 'achievements': return this.wrapModal('🏆 Достижения и награды', this.renderAchievementsBody());
      case 'settings': return this.wrapModal('⚙️ Настройки', this.renderSettingsBody());
      case 'pause': return this.wrapModal('⏸️ Пауза', this.renderPauseBody(), true);
      case 'result': return this.renderVictoryScreen();
      case 'chest_result': return this.wrapModal('🎁 Открытие сундука!', this.renderChestResultBody());
      default: return '';
    }
  }

  private wrapModal(title: string, body: string, hideClose = false): string {
    return `
      <div class="modal-backdrop" data-action="${hideClose ? '' : 'close-backdrop'}">
        <div class="modal-panel">
          <div class="modal-header">
            <h2>${title}</h2>
            ${hideClose ? '' : `<button class="btn" data-action="close-modal">✕</button>`}
          </div>
          <div class="modal-body">${body}</div>
        </div>
      </div>
    `;
  }

  private renderWorldsBody(): string {
    const stars = saveSystem.getTotalStars();
    return `
      <div class="card-grid">
        ${WORLDS.map((w) => {
          const unlocked = progressionSystem.isWorldUnlocked(w.id);
          const worldLevels = getLevelsForWorld(w.id);
          const earnedStars = worldLevels.reduce((s, l) => s + (saveSystem.data.levelStars[l.levelNumber] ?? 0), 0);
          return `
            <div class="card ${unlocked ? '' : 'locked'}">
              <div class="card-top">
                <div class="card-title">${w.icon} ${w.id}. ${w.name}</div>
                <span class="tag">⭐ ${earnedStars}/30</span>
              </div>
              <div class="card-desc">${w.description}</div>
              <div class="card-desc" style="color:#fde047">Босс: ${w.boss.name} · Награда ×${w.rewardMultiplier.toFixed(2)}</div>
              <button class="btn ${unlocked ? 'btn-primary' : ''}" data-select-world="${w.id}" ${unlocked ? '' : 'disabled'}>
                ${unlocked ? 'Открыть уровни' : `Нужно ⭐ ${w.unlockStars} (${stars}/${w.unlockStars})`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderLevelsBody(): string {
    const d = saveSystem.data;
    const worldTabs = WORLDS.map(
      (w) => `<button class="btn ${w.id === this.selectedWorldId ? 'btn-primary' : ''}" data-level-world-tab="${w.id}">${w.icon} ${w.id}</button>`
    ).join('');
    const levels = getLevelsForWorld(this.selectedWorldId);
    const unlockedWorld = progressionSystem.isWorldUnlocked(this.selectedWorldId);

    return `
      <div class="tabs">${worldTabs}</div>
      <div class="level-grid">
        ${levels
          .map((l) => {
            const unlocked = unlockedWorld && l.levelNumber <= Math.max(d.highestUnlockedLevel, (this.selectedWorldId - 1) * 10 + 1);
            const stars = d.levelStars[l.levelNumber] ?? 0;
            const starsStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
            return `
              <button class="level-btn ${l.hasBoss ? 'boss' : ''} ${unlocked ? '' : 'locked'}" data-start-level="${l.levelNumber}" ${unlocked ? '' : 'disabled'}>
                <span>${l.hasBoss ? '👑 ' : ''}${l.levelNumber}</span>
                <span class="stars">${starsStr}</span>
              </button>
            `;
          })
          .join('')}
      </div>
      <div style="margin-top:14px" class="row-flex">
        <button class="btn btn-purple" data-start-level="${Math.max(121, d.highestUnlockedLevel)}">
          ∞ Бесконечное расширение (Ур. ${Math.max(121, d.highestUnlockedLevel)})
        </button>
      </div>
    `;
  }

  private renderModesBody(): string {
    const ch = getDailyChallenge();
    const rec = saveSystem.data.records;
    const recMap: Record<GameModeId, string> = {
      campaign: `Уровень ${saveSystem.data.highestUnlockedLevel}`,
      endless: `Рекорд: ${rec.endlessBestDistance} м`,
      boss_rush: `Лучшая серия: ${rec.bossRushBestStage}`,
      survival: `Лучшая волна: ${rec.survivalBestWave}`,
      challenge: `Сегодня: ${ch.title} (×${ch.rewardMult})`,
      treasure_hunt: `Рекорд золота: ${this.fmt(rec.treasureBestGold)}`,
      army_builder: 'Песочница из 8 классов',
      time_attack: 'Прорыв на время',
      tower_defense: `Лучшая волна: ${rec.towerDefenseBestWave}`,
      endless_battle: `Лучшая битва: ${rec.endlessBattleBestWave}`,
    };

    return `
      <div class="card-grid">
        ${GAME_MODES.map(
          (m) => `
          <div class="card" style="border-color:${m.accent}88">
            <div class="card-top">
              <div class="card-title">${m.icon} ${m.name}</div>
              <span class="tag" style="color:${m.accent}">${m.badge}</span>
            </div>
            <div class="card-desc">${m.description}</div>
            <div class="card-desc" style="color:#fde047">${recMap[m.id]}</div>
            <button class="btn btn-primary" data-start-mode="${m.id}">
              ${m.id === 'army_builder' ? 'Открыть конструктор' : 'Начать'}
            </button>
          </div>
        `
        ).join('')}
      </div>
    `;
  }

  private renderArmyBuilderBody(): string {
    const preset = saveSystem.data.armyBuilderPreset;
    let totalCost = 0;
    let totalCount = 0;
    for (const u of UNITS) {
      const c = preset[u.id] ?? 0;
      totalCost += c * u.builderCost;
      totalCount += c;
    }

    return `
      <div class="card-desc" style="margin-bottom:10px">
        Сформируйте собственную армию из любых подразделений и проверьте её в реальном бою! Всего бойцов: <b>${totalCount}</b> · Бюджет: <b>${totalCost}</b>
      </div>
      ${UNITS.map(
        (u) => `
        <div class="builder-row">
          <div>
            <b>${u.icon} ${u.name}</b>
            <div class="card-desc">${u.role} · Мощь ${u.powerWeight}</div>
          </div>
          <div class="row-flex">
            <button class="btn" data-builder-adj="${u.id}:-5">-5</button>
            <button class="btn" data-builder-adj="${u.id}:-1">-1</button>
            <span style="min-width:34px;text-align:center;font-weight:900">${preset[u.id] ?? 0}</span>
            <button class="btn" data-builder-adj="${u.id}:1">+1</button>
            <button class="btn" data-builder-adj="${u.id}:5">+5</button>
          </div>
        </div>
      `
      ).join('')}
      <div class="setting-row">
        <span>Противник</span>
        <div class="row-flex">
          <button class="btn ${this.builderEnemy === 'squad' ? 'btn-primary' : ''}" data-builder-foe="squad">Отряд</button>
          <button class="btn ${this.builderEnemy === 'horde' ? 'btn-primary' : ''}" data-builder-foe="horde">Армия + Танки</button>
          <button class="btn ${this.builderEnemy === 'boss' ? 'btn-danger' : ''}" data-builder-foe="boss">Босс мира</button>
        </div>
      </div>
      <div class="setting-row">
        <span>Арена мира</span>
        <select id="builder-world-select" class="btn">
          ${WORLDS.map((w) => `<option value="${w.id}" ${w.id === this.builderWorldId ? 'selected' : ''}>${w.icon} ${w.name}</option>`).join('')}
        </select>
      </div>
      <div class="row-flex" style="margin-top:12px;justify-content:flex-end">
        <button class="btn btn-success" data-action="launch-builder">⚔️ Запустить битву!</button>
      </div>
    `;
  }

  private renderArmyBody(): string {
    const d = saveSystem.data;
    return `
      <div class="card-desc" style="margin-bottom:12px">Открыто подразделений: <b>${d.unlockedUnits.length}/8</b>. Включите классы в активный состав, чтобы они появлялись в бою и из ворот.</div>
      <div class="card-grid">
        ${UNITS.map((u) => {
          const unlocked = d.unlockedUnits.includes(u.id);
          const deployed = d.deployedUnits.includes(u.id);
          const lvl = d.unitLevels[u.id] ?? 1;
          const upgCost = getUnitUpgradeCost(u.id, lvl);
          const eff = economySystem.getUnitEffectiveStats(u.id);
          const curIcon = u.unlockCostCurrency === 'gold' ? '💰' : u.unlockCostCurrency === 'crystals' ? '💎' : '🟣';
          const canUnlock = !unlocked && d.currencies[u.unlockCostCurrency] >= u.unlockCost;
          const canUpg = unlocked && d.currencies.gold >= upgCost;

          return `
            <div class="card" style="border-color:${RARITY_COLORS[u.rarity]}88">
              <div class="card-top">
                <div class="card-title">${u.icon} ${u.name}</div>
                <span class="tag" style="color:${RARITY_COLORS[u.rarity]}">${RARITY_LABELS[u.rarity]}</span>
              </div>
              <div class="card-desc">${u.description}</div>
              <div class="card-desc">Ур. <b>${lvl}</b> · ❤️ ${Math.round(eff.hp)} · 🔫 ${Math.round(eff.damage)} · ⚡ ${eff.fireRate.toFixed(1)}/с</div>
              <div class="row-flex">
                ${
                  unlocked
                    ? `
                    <button class="btn btn-gold" data-upgrade-unit="${u.id}" ${canUpg ? '' : 'disabled'}>Улучшить (${this.fmt(upgCost)}💰)</button>
                    <button class="btn ${deployed ? 'btn-success' : ''}" data-deploy-unit="${u.id}">${deployed ? '✓ В строю' : 'В строй'}</button>
                  `
                    : `<button class="btn btn-primary" data-unlock-unit="${u.id}" ${canUnlock ? '' : 'disabled'}>Открыть (${u.unlockCost}${curIcon})</button>`
                }
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderUpgradesBody(): string {
    const d = saveSystem.data;
    return `
      <div class="card-grid">
        ${UPGRADES.map((u) => {
          const lvl = d.upgrades[u.id] ?? 0;
          const max = lvl >= u.maxLevel;
          const cost = getUpgradeCost(u.id, lvl);
          const canBuy = !max && d.currencies.gold >= cost;
          return `
            <div class="card">
              <div class="card-top">
                <div class="card-title">${u.icon} ${u.name}</div>
                <span class="tag">Ур. ${lvl}/${u.maxLevel}</span>
              </div>
              <div class="card-desc">${u.description}</div>
              <div class="card-desc" style="color:#4ade80;font-weight:800">
                ${u.formatValue(lvl)} ${max ? '(МАКС)' : `→ ${u.formatValue(lvl + 1)}`}
              </div>
              <button class="btn btn-gold" data-buy-upgrade="${u.id}" ${canBuy ? '' : 'disabled'}>
                ${max ? 'Максимум' : `Улучшить (${this.fmt(cost)}💰)`}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderShopBody(): string {
    const d = saveSystem.data;
    const tabs = `
      <div class="tabs">
        <button class="btn ${this.shopTab === 'chests' ? 'btn-primary' : ''}" data-shop-tab="chests">📦 Сундуки</button>
        <button class="btn ${this.shopTab === 'daily' ? 'btn-primary' : ''}" data-shop-tab="daily">🎁 Ежедневные</button>
        <button class="btn ${this.shopTab === 'weekly' ? 'btn-primary' : ''}" data-shop-tab="weekly">📋 Недельные</button>
        <button class="btn ${this.shopTab === 'prestige' ? 'btn-purple' : ''}" data-shop-tab="prestige">♻️ Престиж</button>
      </div>
    `;

    if (this.shopTab === 'chests') {
      return `${tabs}
        <div class="card-grid">
          ${CHESTS.map((c) => {
            const curIcon = c.costCurrency === 'gold' ? '💰' : c.costCurrency === 'crystals' ? '💎' : '🎟️';
            const can = d.currencies[c.costCurrency] >= c.cost;
            return `
              <div class="card" style="border-color:${RARITY_COLORS[c.id]}">
                <div class="card-title">${c.icon} ${c.name}</div>
                <div class="card-desc">Золото: ${c.goldRange[0]}–${c.goldRange[1]} · Кристаллы: ${c.crystalsRange[0]}–${c.crystalsRange[1]}</div>
                <div class="card-desc">Шанс юнита (${RARITY_LABELS[c.id]}): <b>${Math.round(c.unitChance * 100)}%</b></div>
                <button class="btn btn-gold" data-open-chest="${c.id}" ${can ? '' : 'disabled'}>Открыть (${c.cost}${curIcon})</button>
              </div>
            `;
          }).join('')}
          <div class="card">
            <div class="card-title">💰 Обмен золота</div>
            <div class="card-desc">Получите ${this.fmt(650 * economySystem.getComputedStats().incomeMultiplier)} золота за 20 кристаллов.</div>
            <button class="btn btn-primary" data-action="exchange-gold" ${d.currencies.crystals >= 20 ? '' : 'disabled'}>Обменять (20💎)</button>
          </div>
        </div>
      `;
    }

    if (this.shopTab === 'daily') {
      const canClaim = economySystem.canClaimDailyReward();
      const nextDay = (d.dailyStreak % DAILY_REWARDS.length) + 1;
      return `${tabs}
        <div class="card-grid">
          ${DAILY_REWARDS.map((r) => `
            <div class="card" style="border-color:${r.day === nextDay && canClaim ? '#facc15' : 'rgba(148,163,184,0.22)'}">
              <div class="card-title">${r.icon} ${r.label}</div>
              <div class="card-desc">+${r.gold}💰 · +${r.crystals}💎 · +${r.rareCores}🟣 · +${r.tokens}🎟️</div>
            </div>
          `).join('')}
        </div>
        <div style="margin-top:14px;text-align:center">
          <button class="btn btn-success" data-action="claim-daily" ${canClaim ? '' : 'disabled'}>
            ${canClaim ? `Забрать награду (День ${nextDay})` : 'Награда за сегодня уже получена'}
          </button>
        </div>
      `;
    }

    if (this.shopTab === 'weekly') {
      return `${tabs}
        <div class="card-grid">
          ${WEEKLY_QUESTS.map((q) => {
            const val = d.weekly[q.statKey] ?? 0;
            const claimed = d.weekly.claimedIds.includes(q.id);
            const done = val >= q.target;
            return `
              <div class="card">
                <div class="card-title">${q.title}</div>
                <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (val / q.target) * 100)}%"></div></div>
                <div class="card-desc">${val} / ${q.target} · Награда: ${q.rewardGold}💰 ${q.rewardCrystals}💎 ${q.rewardTokens}🎟️</div>
                <button class="btn ${done && !claimed ? 'btn-success' : ''}" data-claim-weekly="${q.id}" ${done && !claimed ? '' : 'disabled'}>
                  ${claimed ? 'Получено ✓' : done ? 'Забрать!' : 'В процессе'}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    const canPrestige = economySystem.canPrestige();
    return `${tabs}
      <div class="card">
        <div class="card-title">♻️ Система Престижа — Уровень ${d.prestigeLevel}</div>
        <div class="card-desc">
          Текущий постоянный множитель урона, здоровья и дохода: <b>×${getPrestigeMultiplier(d.prestigeLevel).toFixed(2)}</b><br/>
          После Престижа станет: <b>×${getPrestigeMultiplier(d.prestigeLevel + 1).toFixed(2)}</b> (+120💎 × новый уровень, +12🟣, +15🎟️).<br/>
          Кампания и улучшения за золото сбрасываются, а открытые юниты, кристаллы, достижения и рекорды сохраняются!
        </div>
        <div class="card-desc" style="color:#fde047">Требуется пройти до уровня ${PRESTIGE_REQUIREMENT_LEVELS} (сейчас: ${d.highestUnlockedLevel})</div>
        <button class="btn btn-purple" data-action="do-prestige" ${canPrestige ? '' : 'disabled'}>
          ${canPrestige ? 'Совершить Престиж!' : 'Ещё рано'}
        </button>
      </div>
    `;
  }

  private renderAchievementsBody(): string {
    const d = saveSystem.data;
    return `
      <div class="card-grid">
        ${ACHIEVEMENTS.map((a) => {
          const val = progressionSystem.getAchievementValue(a);
          const unlocked = d.unlockedAchievements.includes(a.id);
          const claimed = d.claimedAchievements.includes(a.id);
          return `
            <div class="card" style="border-color:${unlocked ? '#facc15' : 'rgba(148,163,184,0.22)'}">
              <div class="card-title">${a.icon} ${a.title}</div>
              <div class="card-desc">${a.description}</div>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (val / a.target) * 100)}%"></div></div>
              <div class="card-desc">${Math.min(val, a.target)} / ${a.target} · +${a.rewardGold}💰 +${a.rewardCrystals}💎 +${a.rewardTokens}🎟️</div>
              <button class="btn ${unlocked && !claimed ? 'btn-success' : ''}" data-claim-ach="${a.id}" ${unlocked && !claimed ? '' : 'disabled'}>
                ${claimed ? 'Получено ✓' : unlocked ? 'Забрать награду' : 'Не выполнено'}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderSettingsBody(): string {
    const s = saveSystem.data.settings;
    return `
      <div class="setting-row">
        <span>Звук (вкл/выкл)</span>
        <button class="btn ${s.muted ? 'btn-danger' : 'btn-success'}" data-action="toggle-mute">${s.muted ? 'Выключен' : 'Включён'}</button>
      </div>
      <div class="setting-row">
        <span>Общая громкость (${Math.round(s.masterVolume * 100)}%)</span>
        <input type="range" min="0" max="1" step="0.05" value="${s.masterVolume}" data-setting="masterVolume" />
      </div>
      <div class="setting-row">
        <span>Музыка (${Math.round(s.musicVolume * 100)}%)</span>
        <input type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" data-setting="musicVolume" />
      </div>
      <div class="setting-row">
        <span>Эффекты (${Math.round(s.sfxVolume * 100)}%)</span>
        <input type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" data-setting="sfxVolume" />
      </div>
      <div class="setting-row">
        <span>Чувствительность (${s.sensitivity.toFixed(1)}×)</span>
        <input type="range" min="0.5" max="2.0" step="0.1" value="${s.sensitivity}" data-setting="sensitivity" />
      </div>
      <div class="setting-row">
        <span>Качество 3D-графики</span>
        <div class="row-flex">
          ${(['low', 'medium', 'high'] as GraphicsQuality[]).map(
            (q) => `<button class="btn ${s.graphicsQuality === q ? 'btn-primary' : ''}" data-quality="${q}">${q === 'low' ? 'Низкое' : q === 'medium' ? 'Среднее' : 'Высокое'}</button>`
          ).join('')}
        </div>
      </div>
      <div class="setting-row">
        <span>Управление сохранением</span>
        <div class="row-flex">
          <button class="btn btn-primary" data-action="export-save">Экспорт</button>
          <button class="btn btn-danger" data-action="reset-save">Сбросить прогресс</button>
        </div>
      </div>
    `;
  }

  private renderPauseBody(): string {
    return `
      <div style="display:flex;flex-direction:column;gap:10px;max-width:300px;margin:0 auto">
        <button class="btn btn-success" data-action="resume-game">▶ Продолжить</button>
        <button class="btn btn-primary" data-action="retry-level">🔄 Начать заново</button>
        <button class="btn" data-action="return-menu">🏠 Главное меню</button>
      </div>
    `;
  }

  private renderResultBody(): string {
    const r = this.lastResult;
    if (!r) return '';
    const starsStr = r.victory ? '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) : '☆☆☆';
    return `
      <div class="result-stars" style="color:${r.victory ? '#facc15' : '#64748b'}">${starsStr}</div>
      ${r.newRecord ? `<div style="text-align:center;color:#4ade80;font-weight:900;margin-bottom:6px">🔥 НОВЫЙ РЕКОРД!</div>` : ''}
      ${r.detailText ? `<div style="text-align:center;color:#cbd5e1;font-weight:700;margin-bottom:8px">${r.detailText}</div>` : ''}
      <div class="stat-grid">
        <div class="stat-box"><div class="val">${this.fmt(r.score)}</div><div class="lbl">Очки</div></div>
        <div class="stat-box"><div class="val">${r.enemiesKilled}</div><div class="lbl">Врагов уничтожено</div></div>
        <div class="stat-box"><div class="val">${r.peakArmy}</div><div class="lbl">Макс. армия</div></div>
        <div class="stat-box"><div class="val">×${r.bonusMultiplier.toFixed(2)}</div><div class="lbl">Бонус-множитель</div></div>
        <div class="stat-box"><div class="val">+${this.fmt(r.goldEarned)} 💰</div><div class="lbl">Золото</div></div>
        <div class="stat-box"><div class="val">+${r.crystalsEarned} 💎 ${r.rareCoresEarned > 0 ? `+${r.rareCoresEarned} 🟣` : ''}</div><div class="lbl">Кристаллы / Ядра</div></div>
      </div>
      ${
        r.newlyUnlockedAchievements.length > 0
          ? `<div class="card" style="border-color:#facc15;margin-bottom:12px"><b>🏆 Новые достижения:</b> ${r.newlyUnlockedAchievements.join(', ')}</div>`
          : ''
      }
      <div class="row-flex" style="justify-content:center;margin-top:14px">
        ${
          r.victory && r.mode === 'campaign'
            ? `<button class="btn btn-success" data-action="next-level">▶ Следующий уровень (${r.levelNumber + 1})</button>`
            : ''
        }
        <button class="btn btn-primary" data-action="retry-level">🔄 Повторить</button>
        <button class="btn btn-gold" data-modal="upgrades">⬆️ Прокачка</button>
        <button class="btn" data-action="return-menu">🏠 В меню</button>
      </div>
    `;
  }

  private renderChestResultBody(): string {
    const c = this.lastChest;
    if (!c) return '';
    return `
      <div style="text-align:center">
        <div style="font-size:48px;margin-bottom:8px">🎁</div>
        <div class="stat-grid">
          <div class="stat-box"><div class="val">+${c.gold} 💰</div><div class="lbl">Золото</div></div>
          <div class="stat-box"><div class="val">+${c.crystals} 💎</div><div class="lbl">Кристаллы</div></div>
          <div class="stat-box"><div class="val">+${c.rareCores} 🟣</div><div class="lbl">Редкие ядра</div></div>
          <div class="stat-box"><div class="val">+${c.tokens} 🎟️</div><div class="lbl">Жетоны</div></div>
        </div>
        ${c.unlockedUnit ? `<div class="card" style="border-color:#facc15;margin:10px 0"><b>НОВЫЙ ЮНИТ: ${UNIT_MAP[c.unlockedUnit].icon} ${UNIT_MAP[c.unlockedUnit].name}!</b></div>` : ''}
        ${c.upgradedUnit ? `<div class="card" style="border-color:#38bdf8;margin:10px 0"><b>ПОВЫШЕН УРОВЕНЬ: ${UNIT_MAP[c.upgradedUnit].icon} ${UNIT_MAP[c.upgradedUnit].name}!</b></div>` : ''}
        <button class="btn btn-success" data-modal="shop">Отлично!</button>
      </div>
    `;
  }

  private bindMenuHandlers(): void {
    this.root.querySelectorAll('[data-modal]').forEach((el) => {
      el.addEventListener('click', () => {
        this.openModal((el as HTMLElement).dataset.modal as ModalId);
      });
    });

    this.root.querySelector('[data-action="play-continue"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.activeModal = null;
      this.showSwipeHint = true;
      this.levelUpOptions = [];
      this.gm.startRun({ mode: 'campaign', levelNumber: saveSystem.data.currentLevel });
      this.render();
    });

    this.root.querySelector('[data-action="toggle-mute"]')?.addEventListener('click', () => {
      saveSystem.data.settings.muted = !saveSystem.data.settings.muted;
      this.gm.audio.applyVolumes();
      saveSystem.save();
    });
  }

  private renderVictoryScreen(): string {
    const r = this.lastResult;
    if (!r) return '';
    const starsStr = r.victory ? '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) : '☆☆☆';
    return `
      <div class="modal-backdrop">
        <div class="victory-shell">
          ${r.victory ? `<div class="victory-crown">👑</div>` : `<div class="victory-crown">💥</div>`}
          <div class="victory-ribbon ${r.victory ? '' : 'defeat'}">${r.victory ? 'VICTORY!' : 'DEFEAT'}</div>
          <div class="result-stars" style="color:${r.victory ? '#facc15' : '#64748b'};font-size:32px;margin:2px 0">${starsStr}</div>
          ${r.newRecord ? `<div style="color:#4ade80;font-weight:900">🔥 НОВЫЙ РЕКОРД!</div>` : ''}
          ${r.detailText ? `<div style="color:#cbd5e1;font-size:13px;font-weight:700">${r.detailText}</div>` : ''}
          <div class="reward-tiles">
            <div class="reward-tile">
              <div class="r-ico">💰</div>
              <div class="r-val">+${this.fmt(r.goldEarned)}</div>
            </div>
            <div class="reward-tile">
              <div class="r-ico">💎</div>
              <div class="r-val">+${r.crystalsEarned}</div>
            </div>
          </div>
          <div style="font-size:12px;color:#cbd5e1;font-weight:700;text-align:center">
            💀 Врагов: ${r.enemiesKilled} · 👥 Макс. армия: ${r.peakArmy} · ×${r.bonusMultiplier.toFixed(2)}
          </div>
          ${
            r.victory && r.mode === 'campaign'
              ? `<button class="btn-next-gold" data-action="next-level">Next Level ▶</button>`
              : `<button class="btn-next-gold" data-action="retry-level">Повторить ▶</button>`
          }
          <div class="row-flex" style="justify-content:center">
            <button class="btn btn-primary" data-action="retry-level">🔄 Заново</button>
            <button class="btn btn-gold" data-modal="upgrades">⬆️ Прокачка</button>
            <button class="btn" data-action="return-menu">🏠 В меню</button>
          </div>
        </div>
      </div>
    `;
  }

  private bindHudHandlers(): void {
    this.root.querySelector('[data-action="hud-pause"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.gm.togglePause();
      this.activeModal = this.gm.state === 'paused' ? 'pause' : null;
      this.render();
    });

    this.root.querySelector('[data-action="hud-mute"]')?.addEventListener('click', () => {
      saveSystem.data.settings.muted = !saveSystem.data.settings.muted;
      this.gm.audio.applyVolumes();
      saveSystem.save();
      this.render();
    });

    this.root.querySelector('[data-action="hud-split"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.gm.controller.toggleSplit();
    });

    this.root.querySelector('[data-action="hud-ability"]')?.addEventListener('click', () => {
      this.gm.triggerSpecial();
    });

    this.root.querySelectorAll('[data-levelup-pick]').forEach((el) => {
      el.addEventListener('click', () => {
        const pick = (el as HTMLElement).dataset.levelupPick as 'damage' | 'health' | 'speed';
        this.levelUpOptions = [];
        this.gm.applyLevelUpChoice(pick);
        this.render();
      });
    });
  }

  private bindModalHandlers(): void {
    this.root.querySelector('[data-action="close-modal"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.activeModal = null;
      this.render();
    });

    this.root.querySelector('[data-action="close-backdrop"]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.activeModal = null;
        this.render();
      }
    });

    this.root.querySelectorAll('[data-modal]').forEach((el) => {
      el.addEventListener('click', () => {
        const m = (el as HTMLElement).dataset.modal as ModalId;
        this.activeModal = m;
        if (this.gm.state === 'ended') {
          this.gm.showMenuDiorama(saveSystem.data.currentLevel);
        }
        this.render();
      });
    });

    this.root.querySelectorAll('[data-select-world]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedWorldId = Number((el as HTMLElement).dataset.selectWorld);
        this.openModal('levels');
      });
    });

    this.root.querySelectorAll('[data-level-world-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.selectedWorldId = Number((el as HTMLElement).dataset.levelWorldTab);
        this.render();
      });
    });

    this.root.querySelectorAll('[data-start-level]').forEach((el) => {
      el.addEventListener('click', () => {
        const lvl = Number((el as HTMLElement).dataset.startLevel);
        this.clickSfx();
        this.activeModal = null;
        this.gm.startRun({ mode: 'campaign', levelNumber: lvl });
        this.render();
      });
    });

    this.root.querySelectorAll('[data-start-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        const mode = (el as HTMLElement).dataset.startMode as GameModeId;
        this.clickSfx();
        if (mode === 'army_builder') {
          this.openModal('army_builder');
          return;
        }
        this.activeModal = null;
        this.gm.startRun({ mode });
        this.render();
      });
    });

    // Army Builder controls
    this.root.querySelectorAll('[data-builder-adj]').forEach((el) => {
      el.addEventListener('click', () => {
        const [uid, deltaStr] = ((el as HTMLElement).dataset.builderAdj ?? '').split(':');
        const id = uid as UnitId;
        const delta = Number(deltaStr);
        const cur = saveSystem.data.armyBuilderPreset[id] ?? 0;
        saveSystem.data.armyBuilderPreset[id] = Math.max(0, Math.min(80, cur + delta));
        saveSystem.save();
        this.render();
      });
    });

    this.root.querySelectorAll('[data-builder-foe]').forEach((el) => {
      el.addEventListener('click', () => {
        this.builderEnemy = (el as HTMLElement).dataset.builderFoe as 'squad' | 'horde' | 'boss';
        this.render();
      });
    });

    const bwSelect = this.root.querySelector('#builder-world-select') as HTMLSelectElement | null;
    bwSelect?.addEventListener('change', () => {
      this.builderWorldId = Number(bwSelect.value);
    });

    this.root.querySelector('[data-action="launch-builder"]')?.addEventListener('click', () => {
      this.clickSfx();
      this.activeModal = null;
      this.gm.startRun({
        mode: 'army_builder',
        worldId: this.builderWorldId,
        armyPreset: { ...saveSystem.data.armyBuilderPreset },
        builderEnemy: this.builderEnemy,
      });
      this.render();
    });

    // Army management
    this.root.querySelectorAll('[data-unlock-unit]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = (el as HTMLElement).dataset.unlockUnit as UnitId;
        if (economySystem.unlockUnit(id)) {
          progressionSystem.evaluateAchievements();
          this.showToast(`Открыто: ${UNIT_MAP[id].name}!`);
          this.render();
        }
      });
    });

    this.root.querySelectorAll('[data-upgrade-unit]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = (el as HTMLElement).dataset.upgradeUnit as UnitId;
        if (economySystem.upgradeUnit(id)) {
          progressionSystem.evaluateAchievements();
          this.clickSfx();
          this.render();
        }
      });
    });

    this.root.querySelectorAll('[data-deploy-unit]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = (el as HTMLElement).dataset.deployUnit as UnitId;
        economySystem.toggleDeployUnit(id);
        this.clickSfx();
        this.render();
      });
    });

    // Global upgrades
    this.root.querySelectorAll('[data-buy-upgrade]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = (el as HTMLElement).dataset.buyUpgrade as Parameters<typeof economySystem.buyUpgrade>[0];
        if (economySystem.buyUpgrade(id)) {
          progressionSystem.evaluateAchievements();
          eventBus.emit('audio:play', { key: 'coin', volume: 0.8 });
          this.render();
        }
      });
    });

    // Shop
    this.root.querySelectorAll('[data-shop-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.shopTab = (el as HTMLElement).dataset.shopTab as typeof this.shopTab;
        this.render();
      });
    });

    this.root.querySelectorAll('[data-open-chest]').forEach((el) => {
      el.addEventListener('click', () => {
        const rarity = (el as HTMLElement).dataset.openChest as Parameters<typeof economySystem.openChest>[0];
        const res = economySystem.openChest(rarity);
        if (res) {
          this.lastChest = res;
          progressionSystem.evaluateAchievements();
          eventBus.emit('audio:play', { key: 'buff', volume: 1 });
          this.activeModal = 'chest_result';
          this.render();
        }
      });
    });

    this.root.querySelector('[data-action="exchange-gold"]')?.addEventListener('click', () => {
      if (economySystem.exchangeCrystalsForGold(20)) {
        this.showToast('Золото пополнено!');
        this.render();
      }
    });

    this.root.querySelector('[data-action="claim-daily"]')?.addEventListener('click', () => {
      const r = economySystem.claimDailyReward();
      if (r) {
        this.showToast(`🎁 День ${r.day}: +${r.gold}💰 +${r.crystals}💎`);
        this.render();
      }
    });

    this.root.querySelectorAll('[data-claim-weekly]').forEach((el) => {
      el.addEventListener('click', () => {
        if (economySystem.claimWeeklyQuest((el as HTMLElement).dataset.claimWeekly!)) {
          this.showToast('✅ Задание выполнено!');
          this.render();
        }
      });
    });

    this.root.querySelector('[data-action="do-prestige"]')?.addEventListener('click', () => {
      if (economySystem.performPrestige()) {
        progressionSystem.evaluateAchievements();
        this.showToast(`♻️ Престиж ${saveSystem.data.prestigeLevel} активирован!`);
        this.render();
      }
    });

    // Achievements
    this.root.querySelectorAll('[data-claim-ach]').forEach((el) => {
      el.addEventListener('click', () => {
        if (progressionSystem.claimAchievement((el as HTMLElement).dataset.claimAch!)) {
          eventBus.emit('audio:play', { key: 'buff', volume: 0.9 });
          this.render();
        }
      });
    });

    // Settings
    this.root.querySelector('[data-action="toggle-mute"]')?.addEventListener('click', () => {
      saveSystem.data.settings.muted = !saveSystem.data.settings.muted;
      this.gm.audio.applyVolumes();
      saveSystem.save();
    });

    this.root.querySelectorAll('[data-setting]').forEach((el) => {
      el.addEventListener('input', () => {
        const key = (el as HTMLInputElement).dataset.setting as 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'sensitivity';
        saveSystem.data.settings[key] = Number((el as HTMLInputElement).value);
        this.gm.audio.applyVolumes();
        saveSystem.save();
      });
    });

    this.root.querySelectorAll('[data-quality]').forEach((el) => {
      el.addEventListener('click', () => {
        const q = (el as HTMLElement).dataset.quality as GraphicsQuality;
        saveSystem.data.settings.graphicsQuality = q;
        this.gm.engine.applyQuality(q);
        saveSystem.save();
        this.render();
      });
    });

    this.root.querySelector('[data-action="export-save"]')?.addEventListener('click', () => {
      const json = saveSystem.exportJson();
      navigator.clipboard?.writeText(json).catch(() => {});
      this.showToast('Сохранение скопировано в буфер обмена');
    });

    this.root.querySelector('[data-action="reset-save"]')?.addEventListener('click', () => {
      if (window.confirm('Сбросить весь прогресс игры?')) {
        saveSystem.reset();
        this.gm.showMenuDiorama(1);
        this.activeModal = null;
        this.render();
      }
    });

    // Pause / Result actions
    this.root.querySelector('[data-action="resume-game"]')?.addEventListener('click', () => {
      this.gm.togglePause();
      this.activeModal = null;
      this.render();
    });

    this.root.querySelector('[data-action="retry-level"]')?.addEventListener('click', () => {
      this.activeModal = null;
      this.gm.startRun(this.gm.activeOptions);
      this.render();
    });

    this.root.querySelector('[data-action="next-level"]')?.addEventListener('click', () => {
      const next = (this.lastResult?.levelNumber ?? saveSystem.data.currentLevel) + 1;
      this.activeModal = null;
      this.showSwipeHint = true;
      this.levelUpOptions = [];
      this.gm.startRun({ mode: 'campaign', levelNumber: next });
      this.render();
    });

    this.root.querySelector('[data-action="return-menu"]')?.addEventListener('click', () => {
      this.activeModal = null;
      this.levelUpOptions = [];
      this.gm.showMenuDiorama(saveSystem.data.currentLevel);
      this.render();
    });
  }
}
