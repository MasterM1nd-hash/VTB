import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerDamage,
  applyReload,
  canUnlockDoor,
  checkKeypadCode,
  findMeleeTargets,
  getObjectiveForChapter,
  hasReachedChapterExit,
  isInsideTunnelTrigger,
  isPositionWalkable,
  moveWithCollisions,
  rayHitEnemy,
  useMedkit,
} from './rules';
import { createChapterMap } from './maps';
import type { EnemyState, PlayerState } from './types';
import { CHAPTER_ORDER, ENEMY_SPECS, KEYPAD_CODE } from './types';

function makePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0,
    hp: 100, maxHp: 100, ghostHp: 100, stamina: 100, maxStamina: 100,
    battery: 100, flashlightOn: true, phoneRaised: false,
    weapon: 'pipe', hasPipe: true, hasPistol: true,
    magAmmo: 3, magSize: 8, reserveAmmo: 6, medkits: 1,
    keys: [], readNotes: [], unlockedDoors: [],
    reloading: false, reloadTimer: 0, attackCooldown: 0, attackTimer: 0,
    damageTaken: 0, kills: 0, isMoving: false, isSprinting: false,
    headBobPhase: 0, pointerLocked: false,
    ...overrides,
  };
}

function makeEnemy(id: string, kind: EnemyState['kind'], x: number, z: number): EnemyState {
  const s = ENEMY_SPECS[kind];
  return {
    id, kind, x, z, yaw: 0, hp: s.hp, maxHp: s.hp, speed: s.speed,
    attackRange: s.attackRange, detectRange: s.detectRange, damage: s.damage,
    phase: 'chase', phaseTimer: 0, hitFlash: 0, koTimer: 0, stride: 0,
    twitch: 0, hasToken: false, flankSign: 1, cooldown: 0, homeX: x, homeZ: z,
  };
}

test('all 4 standalone Vitebsk chapters have walkable spawns, pickups, and tunnel exits', () => {
  for (const id of CHAPTER_ORDER) {
    const ch = createChapterMap(id);
    const unlocked = new Set(ch.doors.map((d) => d.id));
    assert.equal(isPositionWalkable(ch.spawn.x, ch.spawn.z, ch.colliders, new Set()), true, `${id} spawn blocked`);
    for (const pk of ch.pickups) {
      assert.equal(isPositionWalkable(pk.x, pk.z, ch.colliders, unlocked), true, `${id} pickup ${pk.id} blocked`);
    }
    if (ch.tunnelTrigger) {
      assert.equal(
        isPositionWalkable(ch.tunnelTrigger.x, ch.tunnelTrigger.z, ch.colliders, unlocked),
        true,
        `${id} tunnel trigger blocked`,
      );
    }
  }
});

test('underground tunnel transition triggers respect locked gates', () => {
  const luch = createChapterMap('luchesa');
  assert.equal(isInsideTunnelTrigger(luch, 0, -53, new Set()), false);
  assert.equal(isInsideTunnelTrigger(luch, 0, -53, new Set(['door_luchesa'])), true);

  const tri = createChapterMap('tri_shtyka');
  assert.equal(isInsideTunnelTrigger(tri, 0, -57, new Set()), true);
});

test('substepped collision blocks player from tunneling through locked tunnel gate', () => {
  const luch = createChapterMap('luchesa');
  const blocked = moveWithCollisions(0, -35.8, 0, -3.5, 0.48, luch.colliders, new Set());
  assert.equal(blocked.collided, true);
  assert.ok(blocked.z > -37.1);

  const open = moveWithCollisions(0, -35.8, 0, -3.5, 0.48, luch.colliders, new Set(['door_luchesa']));
  assert.equal(open.collided, false);
  assert.ok(open.z < -38.5);
});

test('ratusha keypad gate requires both keys and exact 0314 code', () => {
  const rat = createChapterMap('ratusha');
  const gate = rat.doors.find((d) => d.id === 'door_embankment')!;
  assert.equal(checkKeypadCode('0314'), true);
  assert.equal(checkKeypadCode('1234'), false);
  assert.equal(canUnlockDoor(gate, []).reason, 'missing_keys');
  assert.equal(canUnlockDoor(gate, ['bayonet_seal', 'ratusha_key'], '0000').reason, 'wrong_code');
  assert.equal(canUnlockDoor(gate, ['bayonet_seal', 'ratusha_key'], KEYPAD_CODE).ok, true);
});

test('combat helpers and dvina exit beacon behave properly', () => {
  const p = makePlayer();
  assert.equal(applyReload(p), true);
  assert.equal(p.magAmmo, 8);
  assert.equal(p.reserveAmmo, 1);
  assert.equal(applyPlayerDamage(p, 60), false);
  assert.equal(useMedkit(p), true);
  assert.equal(p.hp, 85);
  assert.equal(applyPlayerDamage(p, 100), true);

  const enemies = [makeEnemy('a', 'stalker', 0, -2.0), makeEnemy('b', 'crawler', 0, 2.0)];
  assert.equal(findMeleeTargets(0, 0, 0, 3.1, enemies).length, 1);
  const hit = rayHitEnemy(0, 0, 0, 30, enemies, [], new Set());
  assert.equal(hit?.enemy.id, 'a');

  const dvi = createChapterMap('dvina');
  assert.equal(hasReachedChapterExit(dvi, 0, -48), true);
  assert.equal(hasReachedChapterExit(dvi, 0, 0), false);
});

test('chapter objectives advance correctly', () => {
  const luch = createChapterMap('luchesa');
  assert.match(getObjectiveForChapter(luch, [], new Set()), /ЭЦ/);
  assert.match(getObjectiveForChapter(luch, ['luchesa_key'], new Set()), /решётку/);
  assert.match(getObjectiveForChapter(luch, ['luchesa_key'], new Set(['door_luchesa'])), /переходу/);
});
