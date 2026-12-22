export type GameModeId =
  | 'campaign'
  | 'endless'
  | 'boss_rush'
  | 'survival'
  | 'challenge'
  | 'treasure_hunt'
  | 'army_builder'
  | 'time_attack'
  | 'tower_defense'
  | 'endless_battle';

export interface GameModeConfig {
  id: GameModeId;
  name: string;
  subtitle: string;
  description: string;
  icon: string;
  accent: string;
  badge: string;
  unlockLevel: number;
  rules: string[];
}

export const GAME_MODES: GameModeConfig[] = [
  {
    id: 'campaign',
    name: 'Классическая кампания',
    subtitle: '12 миров · 120+ уровней',
    description: 'Последовательно открывайте миры, улучшайте легион и побеждайте уникальных боссов.',
    icon: '⚔️',
    accent: '#3b82f6',
    badge: 'ОСНОВНОЙ',
    unlockLevel: 1,
    rules: ['Ворота, ловушки, секретные маршруты', 'Боссы в конце этапов', 'Награды до 3 звёзд'],
  },
  {
    id: 'endless',
    name: 'Бесконечный режим',
    subtitle: 'Процедурный забег на рекорд',
    description: 'Бесконечная трасса с меняющимися мирами и нарастающей сложностью препятствий.',
    icon: '♾️',
    accent: '#10b981',
    badge: 'РЕКОРД',
    unlockLevel: 1,
    rules: ['Смена биома каждые 180 м', 'Усиливающиеся враги и ворота', 'Монеты и кристаллы за дистанцию'],
  },
  {
    id: 'boss_rush',
    name: 'Boss Rush',
    subtitle: 'Серия многоступенчатых боссов',
    description: 'Сразитесь подряд с титанами разных миров, собирая усиления между дуэлями.',
    icon: '👑',
    accent: '#ef4444',
    badge: 'ХАРДКОР',
    unlockLevel: 1,
    rules: ['Бой с боссом без долгой трассы', 'Бонусные ворота перед каждым боссом', 'Редкие ядра за каждого титана'],
  },
  {
    id: 'survival',
    name: 'Survival',
    subtitle: 'Волны противников на арене',
    description: 'Удерживайте строй против бесконечно усиливающихся волн врагов и элитных отрядов.',
    icon: '🔥',
    accent: '#f97316',
    badge: 'ВОЛНЫ',
    unlockLevel: 1,
    rules: ['Постоянное наступление волн', 'Сбросы подкреплений между волнами', 'Прогрессирующий множитель золота'],
  },
  {
    id: 'challenge',
    name: 'Challenge Mode',
    subtitle: 'Ежедневные и еженедельные испытания',
    description: 'Специальные модификаторы дня и недели с повышенными наградами жетонами.',
    icon: '⚡',
    accent: '#eab308',
    badge: 'ОСОБОЕ',
    unlockLevel: 1,
    rules: ['Уникальный набор модификаторов по дате', 'Повышенный урон/скорость или риск', 'Жетоны испытания за победу'],
  },
  {
    id: 'treasure_hunt',
    name: 'Treasure Hunt',
    subtitle: 'Сокровища и секретные маршруты',
    description: 'Охота за золотыми хранилищами, тайными проходами и редкими кристальными сундуками.',
    icon: '💎',
    accent: '#06b6d4',
    badge: 'ЛУТ',
    unlockLevel: 1,
    rules: ['Увеличенное число секретных комнат', 'Сундуки с кристаллами и ядрами', 'Финальное хранилище с множителем'],
  },
  {
    id: 'army_builder',
    name: 'Army Builder',
    subtitle: 'Конструктор и тест собственной армии',
    description: 'Соберите армию мечты из любых подразделений и проверьте её против волн или боссов.',
    icon: '🧩',
    accent: '#8b5cf6',
    badge: 'ПЕСОЧНИЦА',
    unlockLevel: 1,
    rules: ['Любые сочетания из 8 классов', 'Выбор противника и мира', 'Мгновенная симуляция битвы'],
  },
  {
    id: 'time_attack',
    name: 'Time Attack',
    subtitle: 'Скоростной прорыв на время',
    description: 'Прорвитесь к финишу до истечения таймера, используя ускорители и замедление времени.',
    icon: '⏱️',
    accent: '#ec4899',
    badge: 'СКОРОСТЬ',
    unlockLevel: 1,
    rules: ['Жёсткий лимит времени', 'Ускоряющие полосы и сферы времени', 'Бонус кристаллов за остаток секунд'],
  },
  {
    id: 'tower_defense',
    name: 'Tower Defense',
    subtitle: 'Оборона базы и турели',
    description: 'Защищайте цитадель от волн захватчиков, строя турели на позициях и управляя мобильной армией.',
    icon: '🗼',
    accent: '#14b8a6',
    badge: 'СТРАТЕГИЯ',
    unlockLevel: 1,
    rules: ['4 слота улучшения турелей', 'Управляемый мобильный отряд', 'Прочность цитадели и волны врагов'],
  },
  {
    id: 'endless_battle',
    name: 'Endless Army Battle',
    subtitle: 'Масштабные битвы армий',
    description: 'Гигантские столкновения «армия на армию» с подкреплениями, танками и артиллерией.',
    icon: '💥',
    accent: '#f43f5e',
    badge: 'ЭПИК',
    unlockLevel: 1,
    rules: ['Крупные формации с обеих сторон', 'Подкрепления после каждой схватки', 'Эскалация до титанических битв'],
  },
];

export const MODE_MAP: Record<GameModeId, GameModeConfig> = GAME_MODES.reduce((acc, m) => {
  acc[m.id] = m;
  return acc;
}, {} as Record<GameModeId, GameModeConfig>);

export interface ChallengeModifier {
  id: string;
  title: string;
  description: string;
  speedMult: number;
  damageMult: number;
  enemyHpMult: number;
  startBonus: number;
  rewardMult: number;
  worldId: number;
}

export function getDailyChallenge(date = new Date()): ChallengeModifier {
  const seed = date.getUTCFullYear() * 10000 + (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
  const presets: Array<Omit<ChallengeModifier, 'worldId'>> = [
    {
      id: 'hyper_blitz',
      title: 'Гипер-блиц',
      description: 'Скорость +35%, урон +40%, враги крепче на 25%',
      speedMult: 1.35,
      damageMult: 1.4,
      enemyHpMult: 1.25,
      startBonus: 6,
      rewardMult: 1.8,
    },
    {
      id: 'iron_legion',
      title: 'Железный легион',
      description: 'Стартовый отряд +12, враги +45% HP',
      speedMult: 1.05,
      damageMult: 1.15,
      enemyHpMult: 1.45,
      startBonus: 12,
      rewardMult: 1.9,
    },
    {
      id: 'glass_cannon',
      title: 'Стеклянная пушка',
      description: 'Урон x2.0, повышенный темп боя',
      speedMult: 1.2,
      damageMult: 2.0,
      enemyHpMult: 1.35,
      startBonus: 4,
      rewardMult: 2.1,
    },
    {
      id: 'double_trouble',
      title: 'Двойной натиск',
      description: 'Стартовый отряд +8, мощные боссы (+60% HP)',
      speedMult: 1.15,
      damageMult: 1.25,
      enemyHpMult: 1.6,
      startBonus: 8,
      rewardMult: 2.2,
    },
  ];
  const chosen = presets[seed % presets.length];
  return {
    ...chosen,
    worldId: (seed % 12) + 1,
  };
}
