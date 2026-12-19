import { HeroClassConfig, HeroClassId, ItemDef, LaneId, Team, Vec2 } from './types';

export const MAP_HALF = 156; // Playable square is [-156, 156] x [-156, 156] (3x larger)
export const ARENA_GROUND_SIZE = 520; // Extended terrain for horizon blend

export const RADIANT_FOUNTAIN: Vec2 = { x: -129, z: 129 };
export const DIRE_FOUNTAIN: Vec2 = { x: 129, z: -129 };

export const RADIANT_ANCIENT_POS: Vec2 = { x: -102, z: 102 };
export const DIRE_ANCIENT_POS: Vec2 = { x: 102, z: -102 };

export const FOUNTAIN_HEAL_RADIUS = 12.5;
export const ANCIENT_RADIUS = 4.6;
export const ANCIENT_MAX_HP = 3600;
export const TOWER_RADIUS = 2.1;
export const TOWER_ATTACK_RANGE = 14.5;
export const TOWER_DAMAGE_T1 = 54;
export const TOWER_DAMAGE_T2 = 72;
export const TOWER_MAX_HP_T1 = 1550;
export const TOWER_MAX_HP_T2 = 1950;

export const HERO_RADIUS = 1.05;
export const CREEP_RADIUS = 0.65;
export const CREEP_WAVE_INTERVAL = 34;
export const RUNE_SPAWN_INTERVAL = 65;
export const PASSIVE_GOLD_PER_SEC = 1.6;

export interface TowerBlueprint {
  id: string;
  team: Team;
  lane: LaneId;
  tier: 1 | 2;
  pos: Vec2;
}

export const TOWER_BLUEPRINTS: TowerBlueprint[] = [
  // Radiant (bottom-left) — 2 towers per lane across the 3x arena
  { id: 'rad-mid-t1', team: 'radiant', lane: 'mid', tier: 1, pos: { x: -34, z: 34 } },
  { id: 'rad-mid-t2', team: 'radiant', lane: 'mid', tier: 2, pos: { x: -68, z: 68 } },
  { id: 'rad-top-t1', team: 'radiant', lane: 'top', tier: 1, pos: { x: -108, z: -12 } },
  { id: 'rad-top-t2', team: 'radiant', lane: 'top', tier: 2, pos: { x: -108, z: 48 } },
  { id: 'rad-bot-t1', team: 'radiant', lane: 'bot', tier: 1, pos: { x: 12, z: 108 } },
  { id: 'rad-bot-t2', team: 'radiant', lane: 'bot', tier: 2, pos: { x: -48, z: 108 } },
  // Dire (top-right)
  { id: 'dir-mid-t1', team: 'dire', lane: 'mid', tier: 1, pos: { x: 34, z: -34 } },
  { id: 'dir-mid-t2', team: 'dire', lane: 'mid', tier: 2, pos: { x: 68, z: -68 } },
  { id: 'dir-top-t1', team: 'dire', lane: 'top', tier: 1, pos: { x: -12, z: -108 } },
  { id: 'dir-top-t2', team: 'dire', lane: 'top', tier: 2, pos: { x: 48, z: -108 } },
  { id: 'dir-bot-t1', team: 'dire', lane: 'bot', tier: 1, pos: { x: 108, z: 12 } },
  { id: 'dir-bot-t2', team: 'dire', lane: 'bot', tier: 2, pos: { x: 108, z: -48 } },
];

export const BARRACKS_RADIUS = 3.1;
export const BARRACKS_MAX_HP_MELEE = 2150;
export const BARRACKS_MAX_HP_RANGED = 1550;

export interface BarracksBlueprint {
  id: string;
  team: Team;
  lane: LaneId;
  kind: 'melee' | 'ranged';
  pos: Vec2;
  rotation: number;
}

// Compute exact flanking barracks coordinates aligned with the 3 high-ground lane gateways
function makeLaneBarracks(
  team: Team,
  lane: LaneId,
  gateX: number,
  gateZ: number,
  dirX: number,
  dirZ: number,
): BarracksBlueprint[] {
  const perpX = -dirZ;
  const perpZ = dirX;
  const rot = Math.atan2(-dirX, -dirZ);
  const pfx = team === 'radiant' ? 'rad' : 'dir';
  return [
    {
      id: `${pfx}-${lane}-rax-melee`,
      team,
      lane,
      kind: 'melee',
      pos: { x: gateX - dirX * 6.8 - perpX * 9.6, z: gateZ - dirZ * 6.8 - perpZ * 9.6 },
      rotation: rot,
    },
    {
      id: `${pfx}-${lane}-rax-ranged`,
      team,
      lane,
      kind: 'ranged',
      pos: { x: gateX - dirX * 6.8 + perpX * 9.6, z: gateZ - dirZ * 6.8 + perpZ * 9.6 },
      rotation: rot,
    },
  ];
}

export const BARRACKS_BLUEPRINTS: BarracksBlueprint[] = [
  // Radiant (6 barracks: Top, Mid, Bot × Melee/Ranged)
  ...makeLaneBarracks('radiant', 'top', -108, 72, 0, -1),
  ...makeLaneBarracks('radiant', 'mid', -81, 81, 0.7071, -0.7071),
  ...makeLaneBarracks('radiant', 'bot', -72, 108, 1, 0),
  // Dire (6 barracks: Top, Mid, Bot × Melee/Ranged)
  ...makeLaneBarracks('dire', 'top', 72, -108, -1, 0),
  ...makeLaneBarracks('dire', 'mid', 81, -81, -0.7071, 0.7071),
  ...makeLaneBarracks('dire', 'bot', 108, -72, 0, 1),
];

export const RUNE_SPOTS: Vec2[] = [
  { x: -57, z: -57 },
  { x: 57, z: 57 },
];

export type NeutralCampTier = 'small' | 'medium' | 'large' | 'ancient';

export interface NeutralCampBlueprint {
  id: string;
  side: Team;
  tier: NeutralCampTier;
  name: string;
  pos: Vec2;
  count: number;
  clearingRadius: number;
  aggroRadius: number;
  leashRadius: number;
  color: string;
  hex: number;
}

export const CAMP_RESPAWN_INTERVAL = 75;

export const NEUTRAL_CAMPS: NeutralCampBlueprint[] = [
  // Radiant jungle (safe-lane small/medium + triangle large/ancient)
  {
    id: 'rad-small',
    side: 'radiant',
    tier: 'small',
    name: 'Лагерь кобольдов',
    pos: { x: -18, z: 78 },
    count: 3,
    clearingRadius: 10.5,
    aggroRadius: 6.0,
    leashRadius: 17,
    color: '#fbbf24',
    hex: 0xfbbf24,
  },
  {
    id: 'rad-med',
    side: 'radiant',
    tier: 'medium',
    name: 'Стая волков',
    pos: { x: -48, z: 84 },
    count: 3,
    clearingRadius: 11.2,
    aggroRadius: 6.4,
    leashRadius: 18,
    color: '#f59e0b',
    hex: 0xf59e0b,
  },
  {
    id: 'rad-large',
    side: 'radiant',
    tier: 'large',
    name: 'Кентавры',
    pos: { x: -78, z: 32 },
    count: 2,
    clearingRadius: 12.0,
    aggroRadius: 6.8,
    leashRadius: 19,
    color: '#ea580c',
    hex: 0xea580c,
  },
  {
    id: 'rad-ancient',
    side: 'radiant',
    tier: 'ancient',
    name: 'Древние големы',
    pos: { x: -78, z: -22 },
    count: 2,
    clearingRadius: 13.8,
    aggroRadius: 7.2,
    leashRadius: 20,
    color: '#f97316',
    hex: 0xf97316,
  },
  // Dire jungle (symmetric mirror)
  {
    id: 'dir-small',
    side: 'dire',
    tier: 'small',
    name: 'Лагерь кобольдов',
    pos: { x: 18, z: -78 },
    count: 3,
    clearingRadius: 10.5,
    aggroRadius: 6.0,
    leashRadius: 17,
    color: '#fbbf24',
    hex: 0xfbbf24,
  },
  {
    id: 'dir-med',
    side: 'dire',
    tier: 'medium',
    name: 'Стая волков',
    pos: { x: 48, z: -84 },
    count: 3,
    clearingRadius: 11.2,
    aggroRadius: 6.4,
    leashRadius: 18,
    color: '#f59e0b',
    hex: 0xf59e0b,
  },
  {
    id: 'dir-large',
    side: 'dire',
    tier: 'large',
    name: 'Кентавры',
    pos: { x: 78, z: -32 },
    count: 2,
    clearingRadius: 12.0,
    aggroRadius: 6.8,
    leashRadius: 19,
    color: '#ea580c',
    hex: 0xea580c,
  },
  {
    id: 'dir-ancient',
    side: 'dire',
    tier: 'ancient',
    name: 'Древние големы',
    pos: { x: 78, z: 22 },
    count: 2,
    clearingRadius: 13.8,
    aggroRadius: 7.2,
    leashRadius: 20,
    color: '#f97316',
    hex: 0xf97316,
  },
];

// Waypoints ordered Radiant -> Dire
export const LANE_WAYPOINTS: Record<LaneId, Vec2[]> = {
  mid: [
    { x: -90, z: 90 },
    { x: -64, z: 64 },
    { x: -34, z: 34 },
    { x: 0, z: 0 },
    { x: 34, z: -34 },
    { x: 64, z: -64 },
    { x: 90, z: -90 },
  ],
  top: [
    { x: -108, z: 76 },
    { x: -108, z: 36 },
    { x: -108, z: -12 },
    { x: -108, z: -62 },
    { x: -104, z: -104 },
    { x: -62, z: -108 },
    { x: -12, z: -108 },
    { x: 36, z: -108 },
    { x: 76, z: -108 },
  ],
  bot: [
    { x: -76, z: 108 },
    { x: -36, z: 108 },
    { x: 12, z: 108 },
    { x: 62, z: 108 },
    { x: 104, z: 104 },
    { x: 108, z: 62 },
    { x: 108, z: 12 },
    { x: 108, z: -36 },
    { x: 108, z: -76 },
  ],
};

// XP needed to reach level L+1 from level L (index = current level)
export const XP_TABLE = [0, 180, 280, 410, 560, 740, 940, 1170, 1420, 1700, 2000, 2320, 99999];
export const MAX_LEVEL = 12;

export const HERO_CLASSES: Record<HeroClassId, HeroClassConfig> = {
  paladin: {
    id: 'paladin',
    name: 'Паладин Света',
    role: 'Танк · Инициатор',
    attribute: 'Сила',
    attackRange: 3.1,
    isRanged: false,
    projectileSpeed: 0,
    moveSpeed: 4.5,
    maxHp: 920,
    hpPerLevel: 108,
    maxMana: 280,
    manaPerLevel: 32,
    damage: 58,
    damagePerLevel: 6.5,
    armor: 5.5,
    armorPerLevel: 0.7,
    attackCooldown: 1.38,
    hpRegen: 3.4,
    manaRegen: 2.0,
    accentColor: '#f5b942',
    abilities: [
      {
        id: 'hammer',
        key: 'Q',
        name: 'Молот Света',
        description: 'Бросок золотого молота: урон по области и оглушение на 1.2 сек.',
        cooldown: 9.5,
        manaCost: 65,
        range: 16,
        radius: 3.2,
        baseDamage: 110,
        damagePerLevel: 42,
        targetType: 'point',
        maxLevel: 4,
        color: '#f5c542',
      },
      {
        id: 'aegis',
        key: 'W',
        name: 'Щит Веры',
        description: 'Барьер на 220+ прочности, урон вокруг и ускорение бега.',
        cooldown: 14,
        manaCost: 55,
        range: 0,
        radius: 6.2,
        baseDamage: 68,
        damagePerLevel: 28,
        targetType: 'self',
        maxLevel: 4,
        color: '#60efff',
      },
      {
        id: 'charge',
        key: 'E',
        name: 'Рывок Правосудия',
        description: 'Стремительный рывок к цели с ударом по приземлении.',
        cooldown: 12,
        manaCost: 50,
        range: 12,
        radius: 3.6,
        baseDamage: 88,
        damagePerLevel: 34,
        targetType: 'point',
        maxLevel: 4,
        color: '#fbbf24',
      },
      {
        id: 'wrath',
        key: 'R',
        name: 'Кара Небес',
        description: 'Столп солнечного огня: огромный урон и оглушение в радиусе.',
        cooldown: 44,
        manaCost: 130,
        range: 19,
        radius: 6.5,
        baseDamage: 270,
        damagePerLevel: 110,
        targetType: 'point',
        maxLevel: 3,
        color: '#fef08a',
      },
    ],
  },
  mage: {
    id: 'mage',
    name: 'Маг Грозы',
    role: 'Урон · Контроль',
    attribute: 'Интеллект',
    attackRange: 13.5,
    isRanged: true,
    projectileSpeed: 28,
    moveSpeed: 4.3,
    maxHp: 660,
    hpPerLevel: 76,
    maxMana: 430,
    manaPerLevel: 54,
    damage: 50,
    damagePerLevel: 5.5,
    armor: 3.0,
    armorPerLevel: 0.45,
    attackCooldown: 1.42,
    hpRegen: 2.0,
    manaRegen: 3.5,
    accentColor: '#38bdf8',
    abilities: [
      {
        id: 'frost',
        key: 'Q',
        name: 'Ледяная Комета',
        description: 'Взрывной шар холода: урон и замедление на 40% (2.8 сек).',
        cooldown: 8.5,
        manaCost: 70,
        range: 19,
        radius: 4.5,
        baseDamage: 112,
        damagePerLevel: 40,
        targetType: 'point',
        maxLevel: 4,
        color: '#38bdf8',
      },
      {
        id: 'chain',
        key: 'W',
        name: 'Эфирная Цепь',
        description: 'Молния поражает до 4 врагов в указанной области.',
        cooldown: 11.5,
        manaCost: 85,
        range: 18,
        radius: 6.5,
        baseDamage: 105,
        damagePerLevel: 36,
        targetType: 'point',
        maxLevel: 4,
        color: '#818cf8',
      },
      {
        id: 'blink',
        key: 'E',
        name: 'Телепорт',
        description: 'Мгновенный скачок в указанную точку сквозь пространство.',
        cooldown: 13.5,
        manaCost: 45,
        range: 15,
        radius: 2.0,
        baseDamage: 0,
        damagePerLevel: 0,
        targetType: 'point',
        maxLevel: 4,
        color: '#a78bfa',
      },
      {
        id: 'meteor',
        key: 'R',
        name: 'Метеоритный Шторм',
        description: 'Серия из 5 падающих метеоров, испепеляющих врагов.',
        cooldown: 48,
        manaCost: 150,
        range: 20,
        radius: 7.5,
        baseDamage: 108,
        damagePerLevel: 42,
        targetType: 'point',
        maxLevel: 3,
        color: '#fb923c',
      },
    ],
  },
  ranger: {
    id: 'ranger',
    name: 'Охотник Тени',
    role: 'Керри · Дальний бой',
    attribute: 'Ловкость',
    attackRange: 14.5,
    isRanged: true,
    projectileSpeed: 36,
    moveSpeed: 4.8,
    maxHp: 720,
    hpPerLevel: 84,
    maxMana: 310,
    manaPerLevel: 35,
    damage: 54,
    damagePerLevel: 7.0,
    armor: 3.8,
    armorPerLevel: 0.6,
    attackCooldown: 1.16,
    hpRegen: 2.4,
    manaRegen: 2.2,
    accentColor: '#34d399',
    abilities: [
      {
        id: 'volley',
        key: 'Q',
        name: 'Залп Стрел',
        description: 'Веер из 5 стрел, пробивающих всех врагов на линии.',
        cooldown: 9.0,
        manaCost: 60,
        range: 17,
        radius: 2.2,
        baseDamage: 95,
        damagePerLevel: 36,
        targetType: 'cone',
        maxLevel: 4,
        color: '#34d399',
      },
      {
        id: 'snare',
        key: 'W',
        name: 'Рунный Капкан',
        description: 'Обездвиживает врагов в круге на 1.8 сек и наносит урон.',
        cooldown: 13.0,
        manaCost: 60,
        range: 17,
        radius: 4.0,
        baseDamage: 78,
        damagePerLevel: 26,
        targetType: 'point',
        maxLevel: 4,
        color: '#2dd4bf',
      },
      {
        id: 'evade',
        key: 'E',
        name: 'Уклонение',
        description: 'Перекат в сторону и +65% скорости атаки на 4 секунды.',
        cooldown: 12.5,
        manaCost: 45,
        range: 10,
        radius: 1.5,
        baseDamage: 0,
        damagePerLevel: 0,
        targetType: 'point',
        maxLevel: 4,
        color: '#6ee7b7',
      },
      {
        id: 'storm',
        key: 'R',
        name: 'Град Клинков',
        description: 'Вихрь клинков на огромной площади наносит частый урон 3.5 сек.',
        cooldown: 42,
        manaCost: 120,
        range: 19,
        radius: 7.2,
        baseDamage: 65,
        damagePerLevel: 26,
        targetType: 'point',
        maxLevel: 3,
        color: '#a7f3d0',
      },
    ],
  },
  berserker: {
    id: 'berserker',
    name: 'Берсерк Крови',
    role: 'Воин · Ближний бой',
    attribute: 'Сила',
    attackRange: 3.2,
    isRanged: false,
    projectileSpeed: 0,
    moveSpeed: 4.6,
    maxHp: 990,
    hpPerLevel: 118,
    maxMana: 240,
    manaPerLevel: 26,
    damage: 62,
    damagePerLevel: 7.2,
    armor: 5.0,
    armorPerLevel: 0.65,
    attackCooldown: 1.28,
    hpRegen: 3.8,
    manaRegen: 1.8,
    accentColor: '#f87171',
    abilities: [
      {
        id: 'whirlwind',
        key: 'Q',
        name: 'Вихрь Топоров',
        description: 'Мощный удар топорами вокруг себя: урон и замедление врагов.',
        cooldown: 8.8,
        manaCost: 50,
        range: 0,
        radius: 5.8,
        baseDamage: 112,
        damagePerLevel: 40,
        targetType: 'self',
        maxLevel: 4,
        color: '#ef4444',
      },
      {
        id: 'bloodroar',
        key: 'W',
        name: 'Кровавый Рёв',
        description: 'Боевой клич: барьер, ускорение бега и +65% скорости атаки.',
        cooldown: 14.5,
        manaCost: 55,
        range: 0,
        radius: 5.5,
        baseDamage: 54,
        damagePerLevel: 24,
        targetType: 'self',
        maxLevel: 4,
        color: '#fb7185',
      },
      {
        id: 'leap',
        key: 'E',
        name: 'Прыжок Палача',
        description: 'Прыжок в точку с сокрушительным ударом и оглушением на 1.1 сек.',
        cooldown: 12.5,
        manaCost: 55,
        range: 13,
        radius: 4.2,
        baseDamage: 100,
        damagePerLevel: 35,
        targetType: 'point',
        maxLevel: 4,
        color: '#f97316',
      },
      {
        id: 'earthquake',
        key: 'R',
        name: 'Раскол Земли',
        description: 'Огромный разлом земли: колоссальный урон и оглушение в радиусе.',
        cooldown: 45,
        manaCost: 125,
        range: 17,
        radius: 7.4,
        baseDamage: 285,
        damagePerLevel: 112,
        targetType: 'point',
        maxLevel: 3,
        color: '#fca5a5',
      },
    ],
  },
  assassin: {
    id: 'assassin',
    name: 'Убийца Ночи',
    role: 'Ассасин · Урон',
    attribute: 'Ловкость',
    attackRange: 3.1,
    isRanged: false,
    projectileSpeed: 0,
    moveSpeed: 5.0,
    maxHp: 710,
    hpPerLevel: 82,
    maxMana: 280,
    manaPerLevel: 32,
    damage: 60,
    damagePerLevel: 7.6,
    armor: 3.6,
    armorPerLevel: 0.55,
    attackCooldown: 1.1,
    hpRegen: 2.5,
    manaRegen: 2.1,
    accentColor: '#c084fc',
    abilities: [
      {
        id: 'shuriken',
        key: 'Q',
        name: 'Теневой Веер',
        description: 'Веер из 3 пробивающих теневых клинков по линии.',
        cooldown: 8.2,
        manaCost: 52,
        range: 16,
        radius: 2.2,
        baseDamage: 105,
        damagePerLevel: 38,
        targetType: 'cone',
        maxLevel: 4,
        color: '#c084fc',
      },
      {
        id: 'shadowstep',
        key: 'W',
        name: 'Дымовой Шаг',
        description: 'Мгновенный скачок в тень с взрывом урона при появлении.',
        cooldown: 11.5,
        manaCost: 50,
        range: 15,
        radius: 3.8,
        baseDamage: 95,
        damagePerLevel: 32,
        targetType: 'point',
        maxLevel: 4,
        color: '#a855f7',
      },
      {
        id: 'mark',
        key: 'E',
        name: 'Метка Смерти',
        description: 'Покров тени: ускорение, +65% скорости атаки и барьер.',
        cooldown: 13.5,
        manaCost: 48,
        range: 0,
        radius: 4.5,
        baseDamage: 46,
        damagePerLevel: 20,
        targetType: 'self',
        maxLevel: 4,
        color: '#e879f9',
      },
      {
        id: 'bladestorm',
        key: 'R',
        name: 'Танец Клинков',
        description: 'Вихрь смертельных клинков, рассекающий всех врагов в области.',
        cooldown: 42,
        manaCost: 115,
        range: 18,
        radius: 7.0,
        baseDamage: 72,
        damagePerLevel: 28,
        targetType: 'point',
        maxLevel: 3,
        color: '#f0abfc',
      },
    ],
  },
  warlock: {
    id: 'warlock',
    name: 'Некромант Бездны',
    role: 'Маг · Поддержка',
    attribute: 'Интеллект',
    attackRange: 13.8,
    isRanged: true,
    projectileSpeed: 26,
    moveSpeed: 4.4,
    maxHp: 730,
    hpPerLevel: 84,
    maxMana: 460,
    manaPerLevel: 58,
    damage: 48,
    damagePerLevel: 5.5,
    armor: 3.4,
    armorPerLevel: 0.5,
    attackCooldown: 1.42,
    hpRegen: 2.5,
    manaRegen: 3.8,
    accentColor: '#2dd4bf',
    abilities: [
      {
        id: 'soulbolt',
        key: 'Q',
        name: 'Копьё Душ',
        description: 'Сгусток энергии Бездны: урон по области и замедление.',
        cooldown: 8.5,
        manaCost: 68,
        range: 19,
        radius: 4.2,
        baseDamage: 110,
        damagePerLevel: 40,
        targetType: 'point',
        maxLevel: 4,
        color: '#2dd4bf',
      },
      {
        id: 'curse',
        key: 'W',
        name: 'Оковы Тлена',
        description: 'Обездвиживает врагов в круге на 1.8 сек и наносит урон.',
        cooldown: 12.8,
        manaCost: 72,
        range: 18,
        radius: 4.6,
        baseDamage: 92,
        damagePerLevel: 32,
        targetType: 'point',
        maxLevel: 4,
        color: '#14b8a6',
      },
      {
        id: 'veil',
        key: 'E',
        name: 'Покров Тьмы',
        description: 'Призрачный щит на 240+ прочности и волна урона вокруг.',
        cooldown: 14,
        manaCost: 60,
        range: 0,
        radius: 6.0,
        baseDamage: 78,
        damagePerLevel: 30,
        targetType: 'self',
        maxLevel: 4,
        color: '#5eead4',
      },
      {
        id: 'doom',
        key: 'R',
        name: 'Огонь Бездны',
        description: 'Огненный дождь из 5 метеоритов Бездны, испепеляющий область.',
        cooldown: 46,
        manaCost: 145,
        range: 20,
        radius: 7.6,
        baseDamage: 115,
        damagePerLevel: 44,
        targetType: 'point',
        maxLevel: 3,
        color: '#a78bfa',
      },
    ],
  },
};

export const HERO_CLASS_ORDER: HeroClassId[] = [
  'paladin',
  'berserker',
  'assassin',
  'ranger',
  'mage',
  'warlock',
];

export const ITEMS: ItemDef[] = [
  {
    id: 'boots',
    name: 'Сапоги скорости',
    cost: 450,
    shortDesc: '+1.4 скорость · +15% ск. атаки',
    bonuses: { moveSpeed: 1.4, attackSpeed: 0.15 },
    color: '#38bdf8',
  },
  {
    id: 'blade',
    name: 'Клинок войны',
    cost: 600,
    shortDesc: '+26 урон · +15% ск. атаки',
    bonuses: { damage: 26, attackSpeed: 0.15 },
    color: '#f59e0b',
  },
  {
    id: 'shield',
    name: 'Щит титана',
    cost: 650,
    shortDesc: '+320 HP · +4 брони · +4 реген',
    bonuses: { maxHp: 320, armor: 4, hpRegen: 4 },
    color: '#94a3b8',
  },
  {
    id: 'orb',
    name: 'Сфера мудрости',
    cost: 700,
    shortDesc: '+220 MP · +4 реген MP · +18 урон',
    bonuses: { maxMana: 220, manaRegen: 4, damage: 18 },
    color: '#818cf8',
  },
  {
    id: 'crit',
    name: 'Меч критов',
    cost: 1150,
    shortDesc: '+45 урон · 25% крит ×2.0',
    bonuses: { damage: 45, critChance: 0.25 },
    color: '#ef4444',
  },
  {
    id: 'vamp',
    name: 'Клык вампира',
    cost: 1050,
    shortDesc: '+28 урон · 22% вампиризм · +180 HP',
    bonuses: { damage: 28, lifesteal: 0.22, maxHp: 180 },
    color: '#ec4899',
  },
];

export const ITEMS_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((it) => [it.id, it]));

export const TEAM_COLORS = {
  radiant: {
    primary: '#34d399',
    bright: '#6ee7b7',
    accent: '#f5b942',
    dark: '#0f3d2e',
    hex: 0x34d399,
    glow: 0x5ef2be,
  },
  dire: {
    primary: '#ef4444',
    bright: '#fb7185',
    accent: '#fb923c',
    dark: '#450a0a',
    hex: 0xef4444,
    glow: 0xff5a3d,
  },
};

export const RUNE_META: Record<string, { label: string; color: string; hex: number }> = {
  haste: { label: 'Ускорение', color: '#f87171', hex: 0xff4d4d },
  damage: { label: 'Двойной урон', color: '#60a5fa', hex: 0x3b82f6 },
  regen: { label: 'Регенерация', color: '#4ade80', hex: 0x22c55e },
};

export interface HighGroundPlateau {
  id: string;
  side: Team;
  x: number;
  z: number;
  radius: number;
  height: number;
}

export const HIGH_GROUND_PLATEAUS: HighGroundPlateau[] = [
  // Radiant side overlooks
  { id: 'rad-cliff-bot', side: 'radiant', x: -34, z: 62, radius: 11.5, height: 3.6 },
  { id: 'rad-cliff-top', side: 'radiant', x: -62, z: 6, radius: 11.5, height: 3.6 },
  { id: 'rad-cliff-river-bot', side: 'radiant', x: 24, z: 72, radius: 10.5, height: 3.2 },
  { id: 'rad-cliff-rune', side: 'radiant', x: -74, z: -50, radius: 8.8, height: 3.0 },
  // Dire side symmetric overlooks
  { id: 'dir-cliff-top', side: 'dire', x: 34, z: -62, radius: 11.5, height: 3.6 },
  { id: 'dir-cliff-bot', side: 'dire', x: 62, z: -6, radius: 11.5, height: 3.6 },
  { id: 'dir-cliff-river-top', side: 'dire', x: -24, z: -72, radius: 10.5, height: 3.2 },
  { id: 'dir-cliff-rune', side: 'dire', x: 74, z: 50, radius: 8.8, height: 3.0 },
];

// Distance to river line (x - z = 0)
export function isInRiver(x: number, z: number): boolean {
  const dist = Math.abs(x - z) / Math.SQRT2;
  return dist < 9.5;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Compute terrain height at (x, z) so every unit/tree/tower sits flush!
export function groundHeightAt(x: number, z: number): number {
  const dRiver = Math.abs(x - z) / Math.SQRT2;
  const distFromCenter = Math.hypot(x, z);
  const midLaneDist = Math.abs(x + z) / Math.SQRT2;
  const topBotBridge =
    (Math.abs(x + 106) < 11.5 && Math.abs(z + 106) < 12.5) ||
    (Math.abs(x - 106) < 11.5 && Math.abs(z - 106) < 12.5);

  let h = 0;

  // Mid bridge stays level across the river canyon
  if (midLaneDist < 9.6 && dRiver < 13.8) {
    return 0.14;
  }
  if (topBotBridge) {
    return 0.14;
  }

  // Dramatic sunken river canyon
  if (dRiver < 14.5 && distFromCenter < 178) {
    const s = smoothstep(6.2, 14.5, dRiver);
    h = -1.95 * (1 - s);
  }

  // Raised Radiant & Dire high-ground fortress terraces with smooth lane ramps
  const radBaseDist = Math.hypot(x - RADIANT_ANCIENT_POS.x, z - RADIANT_ANCIENT_POS.z);
  const direBaseDist = Math.hypot(x - DIRE_ANCIENT_POS.x, z - DIRE_ANCIENT_POS.z);
  if (radBaseDist < 48) {
    const s = 1 - smoothstep(26, 48, radBaseDist);
    h = Math.max(h, 2.55 * s);
  }
  if (direBaseDist < 48) {
    const s = 1 - smoothstep(26, 48, direBaseDist);
    h = Math.max(h, 2.55 * s);
  }

  // Sculpted high-ground cliff plateaus / ward overlooks in both jungles
  const onLane =
    midLaneDist < 11.5 ||
    Math.abs(x + 108) < 11.5 ||
    Math.abs(z + 108) < 11.5 ||
    Math.abs(x - 108) < 11.5 ||
    Math.abs(z - 108) < 11.5;

  if (!onLane) {
    for (let i = 0; i < HIGH_GROUND_PLATEAUS.length; i++) {
      const p = HIGH_GROUND_PLATEAUS[i];
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.radius + 5.5) {
        const s = 1 - smoothstep(p.radius * 0.56, p.radius + 4.8, d);
        const crest = Math.sin(x * 0.25 + z * 0.18) * 0.18;
        h = Math.max(h, (p.height + crest) * s);
      }
    }

    // Gentle organic rolling jungle relief away from lanes, river & camp centers
    if (dRiver > 15.5 && radBaseDist > 46 && direBaseDist > 46) {
      let campMask = 1;
      for (let i = 0; i < NEUTRAL_CAMPS.length; i++) {
        const c = NEUTRAL_CAMPS[i];
        const dc = Math.hypot(x - c.pos.x, z - c.pos.z);
        if (dc < c.clearingRadius + 5) {
          campMask = Math.min(campMask, smoothstep(c.clearingRadius * 0.72, c.clearingRadius + 5, dc));
        }
      }
      const wave =
        Math.sin(x * 0.045) * Math.cos(z * 0.042) * 0.75 +
        Math.sin(x * 0.09 - z * 0.07) * 0.35;
      h += Math.max(0, wave + 0.35) * 0.72 * campMask;
    }
  }

  // Towering alpine / volcanic mountain perimeter surrounding the arena
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge > MAP_HALF + 1) {
    const t = edge - (MAP_HALF + 1);
    const slope = t * 0.58;
    const peaks =
      Math.abs(Math.sin(x * 0.042 + z * 0.025)) * 8.5 +
      Math.sin(x * 0.085) * Math.cos(z * 0.078) * 4.8 +
      Math.cos(x * 0.022 - z * 0.031) * 5.2;
    const ramp = smoothstep(0, 14, t);
    h = Math.max(h, Math.min(44, slope + Math.max(0, peaks) * ramp));
  }

  return h;
}

