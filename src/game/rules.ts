import type { Aabb2D, ChapterDef, DoorDef, EnemyState, KeyId, PlayerState } from './types';
import { ENEMY_SPECS, KEYPAD_CODE, PLAYER_RADIUS } from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function resolveCircleAabb(
  x: number,
  z: number,
  radius: number,
  box: Aabb2D,
): { x: number; z: number; hit: boolean } {
  const closestX = clamp(x, box.minX, box.maxX);
  const closestZ = clamp(z, box.minZ, box.maxZ);
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return { x, z, hit: false };

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: x + (dx / dist) * push, z: z + (dz / dist) * push, hit: true };
  }

  const left = x - box.minX;
  const right = box.maxX - x;
  const top = z - box.minZ;
  const bottom = box.maxZ - z;
  const minEdge = Math.min(left, right, top, bottom);

  if (minEdge === left) return { x: box.minX - radius, z, hit: true };
  if (minEdge === right) return { x: box.maxX + radius, z, hit: true };
  if (minEdge === top) return { x, z: box.minZ - radius, hit: true };
  return { x, z: box.maxZ + radius, hit: true };
}

/** Substepped circle-vs-AABB collision sliding prevents tunneling through thin gates */
export function moveWithCollisions(
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
  colliders: Aabb2D[],
  unlockedGateIds: Set<string>,
): { x: number; z: number; collided: boolean } {
  const totalDist = Math.hypot(dx, dz);
  const maxStep = Math.max(0.15, radius * 0.55);
  const steps = Math.max(1, Math.ceil(totalDist / maxStep));
  const stepX = dx / steps;
  const stepZ = dz / steps;

  let nx = x;
  let nz = z;
  let collided = false;

  for (let s = 0; s < steps; s++) {
    nx += stepX;
    nz += stepZ;
    for (let pass = 0; pass < 2; pass++) {
      for (const box of colliders) {
        if (box.isGate && box.gateId && unlockedGateIds.has(box.gateId)) continue;
        const res = resolveCircleAabb(nx, nz, radius, box);
        if (res.hit) {
          nx = res.x;
          nz = res.z;
          collided = true;
        }
      }
    }
  }
  return { x: nx, z: nz, collided };
}

export function rayIntersectAabb2D(
  ox: number,
  oz: number,
  dirX: number,
  dirZ: number,
  box: Aabb2D,
  maxDist: number,
): number | null {
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dirX) < 1e-8) {
    if (ox < box.minX || ox > box.maxX) return null;
  } else {
    const inv = 1 / dirX;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dirZ) < 1e-8) {
    if (oz < box.minZ || oz > box.maxZ) return null;
  } else {
    const inv = 1 / dirZ;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

export function hasLineOfSight(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  colliders: Aabb2D[],
  unlockedGateIds: Set<string>,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return true;
  const nx = dx / len;
  const nz = dz / len;

  for (const box of colliders) {
    if (!box.blocksSight) continue;
    if (box.isGate && box.gateId && unlockedGateIds.has(box.gateId)) continue;
    const hit = rayIntersectAabb2D(ax, az, nx, nz, box, len);
    if (hit !== null && hit < len - 0.1) return false;
  }
  return true;
}

export function rayHitEnemy(
  ox: number,
  oz: number,
  yaw: number,
  maxRange: number,
  enemies: EnemyState[],
  colliders: Aabb2D[],
  unlockedGateIds: Set<string>,
): { enemy: EnemyState; distance: number } | null {
  const dirX = -Math.sin(yaw);
  const dirZ = -Math.cos(yaw);

  let wallDist = maxRange;
  for (const box of colliders) {
    if (!box.blocksSight) continue;
    if (box.isGate && box.gateId && unlockedGateIds.has(box.gateId)) continue;
    const hit = rayIntersectAabb2D(ox, oz, dirX, dirZ, box, wallDist);
    if (hit !== null && hit < wallDist) wallDist = hit;
  }

  let best: { enemy: EnemyState; distance: number } | null = null;
  for (const enemy of enemies) {
    if (enemy.phase === 'ko') continue;
    const toX = enemy.x - ox;
    const toZ = enemy.z - oz;
    const proj = toX * dirX + toZ * dirZ;
    if (proj <= 0 || proj > wallDist) continue;
    const perpSq = toX * toX + toZ * toZ - proj * proj;
    const hitRadius = ENEMY_SPECS[enemy.kind].radius + 0.36;
    if (perpSq <= hitRadius * hitRadius && (!best || proj < best.distance)) {
      best = { enemy, distance: proj };
    }
  }
  return best;
}

export function findMeleeTargets(
  ox: number,
  oz: number,
  yaw: number,
  range: number,
  enemies: EnemyState[],
): EnemyState[] {
  const dirX = -Math.sin(yaw);
  const dirZ = -Math.cos(yaw);
  const hits: EnemyState[] = [];
  for (const enemy of enemies) {
    if (enemy.phase === 'ko') continue;
    const toX = enemy.x - ox;
    const toZ = enemy.z - oz;
    const d = Math.hypot(toX, toZ);
    if (d > range + ENEMY_SPECS[enemy.kind].radius) continue;
    if (d > 0.01 && (toX * dirX + toZ * dirZ) / d < 0.42) continue;
    hits.push(enemy);
  }
  return hits;
}

export function applyReload(player: PlayerState): boolean {
  if (player.reloading || player.magAmmo >= player.magSize || player.reserveAmmo <= 0) return false;
  const take = Math.min(player.magSize - player.magAmmo, player.reserveAmmo);
  player.magAmmo += take;
  player.reserveAmmo -= take;
  player.reloading = false;
  player.reloadTimer = 0;
  return true;
}

export function useMedkit(player: PlayerState): boolean {
  if (player.medkits <= 0 || player.hp >= player.maxHp) return false;
  player.medkits -= 1;
  player.hp = Math.min(player.maxHp, player.hp + 45);
  return true;
}

export function applyPlayerDamage(player: PlayerState, amount: number): boolean {
  if (amount <= 0) return false;
  player.hp = Math.max(0, player.hp - amount);
  player.damageTaken += amount;
  return player.hp <= 0;
}

export function canUnlockDoor(
  door: DoorDef,
  keys: KeyId[],
  codeAttempt?: string,
): { ok: boolean; reason?: string } {
  if (door.unlocked) return { ok: true };
  if (door.requiresKeys && door.requiresKeys.length > 0) {
    const missing = door.requiresKeys.filter((k) => !keys.includes(k));
    if (missing.length > 0) return { ok: false, reason: 'missing_keys' };
  }
  if (door.requiresCode) {
    if (codeAttempt === undefined) return { ok: false, reason: 'needs_code' };
    if (codeAttempt !== door.requiresCode) return { ok: false, reason: 'wrong_code' };
  }
  return { ok: true };
}

export function checkKeypadCode(input: string, expected: string = KEYPAD_CODE): boolean {
  return input.trim() === expected;
}

export function hasReachedChapterExit(chapter: ChapterDef, x: number, z: number): boolean {
  if (!chapter.exitBeacon) return false;
  return dist2D(x, z, chapter.exitBeacon.x, chapter.exitBeacon.z) <= chapter.exitBeacon.radius;
}

export function isInsideTunnelTrigger(
  chapter: ChapterDef,
  x: number,
  z: number,
  unlockedGateIds: Set<string>,
): boolean {
  const tr = chapter.tunnelTrigger;
  if (!tr) return false;
  if (tr.requiresGateUnlocked && !unlockedGateIds.has(tr.requiresGateUnlocked)) return false;
  return dist2D(x, z, tr.x, tr.z) <= tr.radius;
}

export function getObjectiveForChapter(
  chapter: ChapterDef,
  keys: KeyId[],
  unlockedGateIds: Set<string>,
): string {
  if (chapter.id === 'luchesa') {
    if (!keys.includes('luchesa_key')) return 'Найдите ключ дежурного у поста ЭЦ на восточной стороне путей';
    if (!unlockedGateIds.has('door_luchesa')) return 'Откройте решётку и спуститесь в подземный переход';
    return 'Идите по переходу в сторону площади Победы';
  }
  if (chapter.id === 'tri_shtyka') {
    if (!keys.includes('bayonet_seal')) return 'Найдите Печать Трёх штыков за постаментом';
    return 'Пройдите через подземный переход к Ратуше';
  }
  if (chapter.id === 'ratusha') {
    if (!keys.includes('ratusha_key')) return 'Найдите Ключ Ратуши в старом дворе';
    if (!unlockedGateIds.has('door_embankment')) return 'Введите код на воротах перехода к Двине';
    return 'Спуститесь в переход к набережной';
  }
  return 'Идите сквозь туман к свету на берегу Двины';
}

export function isPositionWalkable(
  x: number,
  z: number,
  colliders: Aabb2D[],
  unlockedGateIds: Set<string>,
): boolean {
  for (const box of colliders) {
    if (box.isGate && box.gateId && unlockedGateIds.has(box.gateId)) continue;
    if (resolveCircleAabb(x, z, PLAYER_RADIUS, box).hit) return false;
  }
  return true;
}

export const MAX_ATTACK_TOKENS = 2;

export function countActiveTokens(enemies: EnemyState[]): number {
  let n = 0;
  for (const e of enemies) {
    if (e.hasToken && e.phase !== 'ko') n += 1;
  }
  return n;
}
