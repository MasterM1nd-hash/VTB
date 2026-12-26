export type GameMode =
  | 'title'
  | 'playing'
  | 'transition'
  | 'paused'
  | 'note'
  | 'keypad'
  | 'phone'
  | 'gameover';

export type ChapterId = 'luchesa' | 'tri_shtyka' | 'ratusha' | 'dvina';

export type WeaponId = 'pipe' | 'pistol';

export type EnemyKind = 'stalker' | 'crawler' | 'lantern';

export type EnemyPhase = 'idle' | 'chase' | 'windup' | 'attack' | 'stagger' | 'ko';

export type KeyId = 'luchesa_key' | 'bayonet_seal' | 'ratusha_key';

export interface SmsMessage {
  id: string;
  sender: string;
  time: string;
  text: string;
  chapter: ChapterId;
}

export interface Aabb2D {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height?: number;
  blocksSight?: boolean;
  isGate?: boolean;
  gateId?: string;
}

export interface PickupDef {
  id: string;
  kind: 'key' | 'ammo' | 'medkit' | 'battery' | 'pistol' | 'pipe';
  keyId?: KeyId;
  label: string;
  x: number;
  y: number;
  z: number;
  amount?: number;
  collected?: boolean;
}

export interface NoteDef {
  id: string;
  title: string;
  location: string;
  body: string[];
  x: number;
  y: number;
  z: number;
  read?: boolean;
}

export interface DoorDef {
  id: string;
  label: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  requiresKeys?: KeyId[];
  requiresCode?: string;
  unlocked: boolean;
  colliderId: string;
  /** If set, stepping into or unlocking & using this leads into the dark tunnel -> next chapter */
  leadsToChapter?: ChapterId;
}

export interface TunnelTriggerDef {
  id: string;
  label: string;
  x: number;
  z: number;
  radius: number;
  targetChapter: ChapterId;
  requiresGateUnlocked?: string;
}

export interface EnemySpawnDef {
  id: string;
  kind: EnemyKind;
  x: number;
  z: number;
  patrolYaw: number;
}

export interface ChapterDef {
  id: ChapterId;
  numberLabel: string;
  name: string;
  subtitle: string;
  fogHex: number;
  fogDensity: number;
  skyTopHex: number;
  skyHorizonHex: number;
  ambientIntensity: number;
  spawn: { x: number; z: number; yaw: number; pitch: number };
  colliders: Aabb2D[];
  doors: DoorDef[];
  pickups: PickupDef[];
  notes: NoteDef[];
  enemies: EnemySpawnDef[];
  tunnelTrigger?: TunnelTriggerDef;
  /** Coordinates of the enclosed olive-tiled transition underpass leading out of this chapter */
  tunnelMouth?: { x: number; z: number; dirZ: number; length: number };
  exitBeacon?: { x: number; z: number; radius: number };
}

export interface EnemyState {
  id: string;
  kind: EnemyKind;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackRange: number;
  detectRange: number;
  damage: number;
  phase: EnemyPhase;
  phaseTimer: number;
  hitFlash: number;
  koTimer: number;
  stride: number;
  twitch: number;
  hasToken: boolean;
  flankSign: number;
  cooldown: number;
  homeX: number;
  homeZ: number;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  stamina: number;
  maxStamina: number;
  battery: number;
  flashlightOn: boolean;
  phoneRaised: boolean;
  weapon: WeaponId;
  hasPipe: boolean;
  hasPistol: boolean;
  magAmmo: number;
  magSize: number;
  reserveAmmo: number;
  medkits: number;
  keys: KeyId[];
  readNotes: string[];
  unlockedDoors: string[];
  reloading: boolean;
  reloadTimer: number;
  attackCooldown: number;
  attackTimer: number;
  damageTaken: number;
  kills: number;
  isMoving: boolean;
  isSprinting: boolean;
  headBobPhase: number;
  pointerLocked: boolean;
}

export interface EndSnapshot {
  outcome: 'victory' | 'defeat';
  clearTimeSec: number;
  kills: number;
  keysFound: number;
  damageTaken: number;
  notesRead: number;
  chapterReached: string;
  bestTimeSec: number | null;
}

export interface HudPrompt {
  label: string;
  sublabel?: string;
}

export interface HudSnapshot {
  mode: GameMode;
  chapterId: ChapterId;
  chapterLabel: string;
  chapterName: string;
  chapterSubtitle: string;
  transitionTargetName: string;
  transitionTargetNumber: string;
  transitionProgress: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  stamina: number;
  battery: number;
  flashlightOn: boolean;
  weapon: WeaponId;
  hasPipe: boolean;
  hasPistol: boolean;
  magAmmo: number;
  magSize: number;
  reserveAmmo: number;
  medkits: number;
  keys: KeyId[];
  reloading: boolean;
  prompt: HudPrompt | null;
  toast: string | null;
  activeNote: NoteDef | null;
  activeDoorId: string | null;
  keypadInput: string;
  keypadError: string | null;
  objective: string;
  smsMessages: SmsMessage[];
  unreadSms: boolean;
  muted: boolean;
  pointerLocked: boolean;
  elapsedSec: number;
  kills: number;
  endSnapshot: EndSnapshot | null;
  damagePulse: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
}

export const KEY_LABELS: Record<KeyId, string> = {
  luchesa_key: 'Ключ дежурного Лучёсы',
  bayonet_seal: 'Печать Трёх штыков',
  ratusha_key: 'Ключ Ратуши',
};

export const WEAPON_STATS = {
  pipe: {
    damage: 32,
    range: 3.1,
    cooldown: 0.58,
    hitstop: 0.06,
    staminaCost: 14,
  },
  pistol: {
    damage: 45,
    range: 42,
    cooldown: 0.34,
    magSize: 8,
    reloadSec: 1.4,
    hitstop: 0.036,
  },
} as const;

export const ENEMY_SPECS: Record<
  EnemyKind,
  { hp: number; speed: number; attackRange: number; detectRange: number; damage: number; windup: number; attackDur: number; cooldown: number; radius: number }
> = {
  stalker: {
    hp: 95,
    speed: 2.55,
    attackRange: 2.05,
    detectRange: 24,
    damage: 20,
    windup: 0.52,
    attackDur: 0.25,
    cooldown: 1.15,
    radius: 0.52,
  },
  crawler: {
    hp: 62,
    speed: 4.5,
    attackRange: 1.85,
    detectRange: 25,
    damage: 15,
    windup: 0.36,
    attackDur: 0.22,
    cooldown: 0.9,
    radius: 0.48,
  },
  lantern: {
    hp: 118,
    speed: 1.68,
    attackRange: 13.0,
    detectRange: 28,
    damage: 17,
    windup: 0.78,
    attackDur: 0.22,
    cooldown: 2.25,
    radius: 0.56,
  },
};

export const CHAPTER_ORDER: ChapterId[] = ['luchesa', 'tri_shtyka', 'ratusha', 'dvina'];
export const PLAYER_RADIUS = 0.48;
export const EYE_HEIGHT = 1.66;
export const KEYPAD_CODE = '0314';
export const DVINA_EXIT_BEACON = { x: 0, z: -48, radius: 4.2 };
