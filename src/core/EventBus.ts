export type EventMap = {
  'army:changed': { counts: Record<string, number>; total: number; power: number; split: boolean };
  'gate:passed': { label: string; kind: string; delta: number; risky?: boolean };
  'enemy:killed': { type: string; rewardGold: number; x: number; y: number; z: number; isBoss?: boolean };
  'boss:spawn': { name: string; worldId: number; maxHp: number; hp: number; phase: number; archetype: string };
  'boss:phase': { phase: number; name: string };
  'boss:damaged': { hp: number; maxHp: number; phase: number };
  'boss:killed': { name: string; rewardGold: number; rewardCrystals: number };
  'resource:collected': { currency: 'gold' | 'crystals' | 'rareCores' | 'tokens'; amount: number; x: number; y: number; z: number };
  'buff:applied': { id: string; label: string; duration: number; icon: string; color: string };
  'buff:tick': { buffs: Array<{ id: string; label: string; remaining: number; duration: number; icon: string; color: string }> };
  'achievement:unlocked': { id: string; title: string; rewardText: string };
  'level:complete': RunResult;
  'level:failed': RunResult;
  'mode:update': ModeHudState;
  'audio:play': { key: string; volume?: number; pitch?: number };
  'fx:text': { text: string; x: number; y: number; z: number; color?: string; size?: number };
  'save:updated': void;
  'td:state': {
    active: boolean;
    baseHp: number;
    maxBaseHp: number;
    wave: number;
    maxWaves: number;
    runGold: number;
    slots: Array<{ id: number; x: number; z: number; level: number; kind: string; cost: number }>;
  };
  'ability:state': { charge: number; ready: boolean; cooldown: number };
  'levelup:choose': { wave: number; options: Array<{ id: 'damage' | 'health' | 'speed'; title: string; subtitle: string; color: string; icon: string }> };
  'player:steered': void;
};

export interface RunResult {
  victory: boolean;
  mode: string;
  worldId: number;
  levelNumber: number;
  stars: number;
  score: number;
  enemiesKilled: number;
  peakArmy: number;
  remainingArmy: number;
  damageDealt: number;
  elapsedTime: number;
  goldEarned: number;
  crystalsEarned: number;
  rareCoresEarned: number;
  tokensEarned: number;
  bonusMultiplier: number;
  newlyUnlockedAchievements: string[];
  newRecord?: boolean;
  detailText?: string;
}

export interface ModeHudState {
  mode: string;
  worldId: number;
  worldName: string;
  levelNumber: number;
  title: string;
  subtitle: string;
  progress: number; // 0..1
  runGold: number;
  runCrystals: number;
  runCores: number;
  enemiesKilled: number;
  timer?: number;
  wave?: number;
  maxWaves?: number;
  baseHp?: number;
  maxBaseHp?: number;
  splitActive?: boolean;
  score: number;
  phaseText?: string;
  chestCount?: number;
}

type Listener<T> = (payload: T) => void;

export class EventBus {
  private listeners = new Map<string, Set<Listener<unknown>>>();

  on<K extends keyof EventMap>(event: K, listener: Listener<EventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => this.off(event, listener);
  }

  off<K extends keyof EventMap>(event: K, listener: Listener<EventMap[K]>): void {
    const set = this.listeners.get(event);
    if (set) {
      set.delete(listener as Listener<unknown>);
      if (set.size === 0) this.listeners.delete(event);
    }
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      fn(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const eventBus = new EventBus();
