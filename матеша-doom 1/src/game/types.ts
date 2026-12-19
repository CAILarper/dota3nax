export type Team = 'radiant' | 'dire';
export type HeroClassId = 'paladin' | 'mage' | 'ranger' | 'berserker' | 'assassin' | 'warlock';
export type LaneId = 'top' | 'mid' | 'bot';
export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';
export type RuneType = 'haste' | 'damage' | 'regen';

export interface Vec2 {
  x: number;
  z: number;
}

export interface AbilityDef {
  id: string;
  key: 'Q' | 'W' | 'E' | 'R';
  name: string;
  description: string;
  cooldown: number;
  manaCost: number;
  range: number;
  radius: number;
  baseDamage: number;
  damagePerLevel: number;
  targetType: 'point' | 'self' | 'cone';
  maxLevel: number;
  color: string;
}

export interface HeroClassConfig {
  id: HeroClassId;
  name: string;
  role: string;
  attribute: 'Сила' | 'Интеллект' | 'Ловкость';
  attackRange: number;
  isRanged: boolean;
  projectileSpeed: number;
  moveSpeed: number;
  maxHp: number;
  hpPerLevel: number;
  maxMana: number;
  manaPerLevel: number;
  damage: number;
  damagePerLevel: number;
  armor: number;
  armorPerLevel: number;
  attackCooldown: number;
  hpRegen: number;
  manaRegen: number;
  accentColor: string;
  abilities: [AbilityDef, AbilityDef, AbilityDef, AbilityDef];
}

export interface ItemDef {
  id: string;
  name: string;
  cost: number;
  shortDesc: string;
  bonuses: {
    damage?: number;
    maxHp?: number;
    maxMana?: number;
    armor?: number;
    moveSpeed?: number;
    attackSpeed?: number; // multiplier bonus e.g. 0.25 = +25%
    critChance?: number;  // 0..1
    lifesteal?: number;   // 0..1
    manaRegen?: number;
    hpRegen?: number;
  };
  color: string;
}

export interface HeroHudSummary {
  id: string;
  classId: HeroClassId;
  team: Team;
  name: string;
  isPlayer: boolean;
  level: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  gold: number;
  alive: boolean;
  respawnTimer: number;
}

export interface AbilityHudState {
  key: 'Q' | 'W' | 'E' | 'R';
  id: string;
  name: string;
  description: string;
  level: number;
  maxLevel: number;
  cooldownLeft: number;
  cooldownTotal: number;
  manaCost: number;
  canLevelUp: boolean;
  canCast: boolean;
  color: string;
}

export interface KillAnnouncement {
  id: number;
  text: string;
  subtext?: string;
  team: Team | 'neutral';
  ttl: number;
}

export type BarracksKind = 'melee' | 'ranged';
export type CreepRole = 'melee' | 'ranged' | 'siege';
export type CreepTier = 'normal' | 'super' | 'mega';

export interface VoiceSubtitle {
  id: number;
  speaker: string;
  text: string;
  classId?: HeroClassId;
  team: Team | 'neutral';
  isAnnouncer?: boolean;
  ttl: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  matchTime: number;
  radiantKills: number;
  direKills: number;
  radiantTowersLeft: number;
  direTowersLeft: number;
  radiantBarracksLeft: number;
  direBarracksLeft: number;
  player: {
    id: string;
    classId: HeroClassId;
    name: string;
    level: number;
    xp: number;
    xpNext: number;
    skillPoints: number;
    hp: number;
    maxHp: number;
    hpRegen: number;
    mana: number;
    maxMana: number;
    manaRegen: number;
    shield: number;
    damage: number;
    armor: number;
    moveSpeed: number;
    attackSpeedPct: number;
    gold: number;
    kills: number;
    deaths: number;
    assists: number;
    cs: number;
    alive: boolean;
    respawnTimer: number;
    items: (string | null)[];
    abilities: AbilityHudState[];
    activeBuffs: { label: string; color: string; timeLeft: number }[];
    tangoCooldownLeft: number;
    tangoCooldownTotal: number;
    tangoPending: boolean;
  };
  heroes: HeroHudSummary[];
  announcement: KillAnnouncement | null;
  voiceSubtitle: VoiceSubtitle | null;
  cameraLocked: boolean;
  muted: boolean;
  webglError: string | null;
}
