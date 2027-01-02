import type * as THREE from "three";
import { getMobDef, type MobKind } from "../registry/mobRegistry";

export interface MobEntity {
  id: number;
  kind: MobKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  targetYaw: number;
  headYaw: number;
  headPitch: number;
  targetHeadYaw: number;
  targetHeadPitch: number;
  lookingAtPlayer: boolean;
  hp: number;
  maxHp: number;
  hurtTimer: number;
  panicTimer: number;
  dyingTimer: number;
  walkPhase: number;
  moveState: "idle" | "wander";
  stateTimer: number;
  lookTimer: number;
  isGrounded: boolean;
  inWater: boolean;
  fallStartY: number | null;
  herdId: number;
  homeSectorKey: number;
  aiAccum: number;
  eggTimer: number;
  isSheared: boolean;
  woolRegrowTimer: number;
  fireTimer: number;
  fireDamageCooldown: number;
}

export interface MobRayHit {
  mob: MobEntity;
  distance: number;
}

function intersectRayAABB(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
): number | null {
  let tMin = 0;
  let tMax = Infinity;

  const checkAxis = (o: number, d: number, bMin: number, bMax: number) => {
    if (Math.abs(d) < 1e-8) return o >= bMin && o <= bMax;
    const inv = 1 / d;
    let t1 = (bMin - o) * inv;
    let t2 = (bMax - o) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    return tMin <= tMax;
  };

  if (
    !checkAxis(ox, dx, minX, maxX) ||
    !checkAxis(oy, dy, minY, maxY) ||
    !checkAxis(oz, dz, minZ, maxZ)
  ) {
    return null;
  }

  return tMin;
}

class MobStore {
  public mobs: MobEntity[] = [];
  private nextId = 1;
  private nextHerdId = 1;
  private sectorCooldowns = new Map<number, number>();

  clear() {
    this.mobs = [];
    this.sectorCooldowns.clear();
  }

  createHerdId(): number {
    return this.nextHerdId++;
  }

  markSectorCooldown(sectorKey: number, durationMs = 180_000) {
    this.sectorCooldowns.set(sectorKey, performance.now() + durationMs);
  }

  isSectorOnCooldown(sectorKey: number, now = performance.now()): boolean {
    const until = this.sectorCooldowns.get(sectorKey);
    if (until === undefined) return false;
    if (now >= until) {
      this.sectorCooldowns.delete(sectorKey);
      return false;
    }
    return true;
  }

  countInSector(sectorKey: number): number {
    let count = 0;
    for (const m of this.mobs) {
      if (m.homeSectorKey === sectorKey && m.dyingTimer === 0) count++;
    }
    return count;
  }

  countInRadius(x: number, z: number, radius: number): number {
    const rSq = radius * radius;
    let count = 0;
    for (const m of this.mobs) {
      if (m.dyingTimer > 0) continue;
      const dx = m.x - x;
      const dz = m.z - z;
      if (dx * dx + dz * dz < rSq) count++;
    }
    return count;
  }

  // Центр своего стада (без создания массивов) для удержания животных вместе
  getHerdCenter(
    herdId: number,
    excludeId: number,
  ): { x: number; z: number; count: number } | null {
    let sumX = 0;
    let sumZ = 0;
    let count = 0;
    for (const m of this.mobs) {
      if (m.id === excludeId || m.herdId !== herdId || m.dyingTimer > 0) {
        continue;
      }
      sumX += m.x;
      sumZ += m.z;
      count++;
    }
    if (count === 0) return null;
    return { x: sumX / count, z: sumZ / count, count };
  }

  triggerHerdPanic(
    herdId: number,
    sourceId: number,
    originX: number,
    originZ: number,
    knockDirX: number,
    knockDirZ: number,
    radius = 16,
  ) {
    if (herdId === 0) return;
    const rSq = radius * radius;
    const baseAngle =
      Math.hypot(knockDirX, knockDirZ) > 0.001
        ? Math.atan2(knockDirX, knockDirZ)
        : Math.random() * Math.PI * 2;

    for (const m of this.mobs) {
      if (m.id === sourceId || m.herdId !== herdId || m.dyingTimer > 0) {
        continue;
      }
      const dx = m.x - originX;
      const dz = m.z - originZ;
      if (dx * dx + dz * dz <= rSq) {
        m.panicTimer = 3.5 + Math.random() * 1.5;
        m.moveState = "wander";
        m.lookingAtPlayer = false;
        m.targetYaw = baseAngle + (Math.random() - 0.5) * 1.4;
        m.stateTimer = 0.6 + Math.random() * 0.7;
      }
    }
  }

  spawn(
    kind: MobKind,
    x: number,
    y: number,
    z: number,
    herdId = 0,
    homeSectorKey = 0,
  ): MobEntity {
    const def = getMobDef(kind);
    const yaw = Math.random() * Math.PI * 2;
    const mob: MobEntity = {
      id: this.nextId++,
      kind,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      targetYaw: yaw,
      headYaw: 0,
      headPitch: 0,
      targetHeadYaw: 0,
      targetHeadPitch: 0,
      lookingAtPlayer: false,
      hp: def.maxHp,
      maxHp: def.maxHp,
      hurtTimer: 0,
      panicTimer: 0,
      dyingTimer: 0,
      walkPhase: 0,
      moveState: Math.random() < 0.5 ? "idle" : "wander",
      stateTimer: 1.5 + Math.random() * 3,
      lookTimer: 1 + Math.random() * 2,
      isGrounded: false,
      inWater: false,
      fallStartY: null,
      herdId,
      homeSectorKey,
      aiAccum: 0,
      eggTimer: kind === "chicken" ? 300 + Math.random() * 300 : 0,
      isSheared: false,
      woolRegrowTimer: 0,
      fireTimer: 0,
      fireDamageCooldown: 0,
    };
    this.mobs.push(mob);
    return mob;
  }

  removeById(id: number) {
    const idx = this.mobs.findIndex((m) => m.id === id);
    if (idx !== -1) this.mobs.splice(idx, 1);
  }

  hasMobNear(x: number, z: number, radius: number): boolean {
    const rSq = radius * radius;
    for (const m of this.mobs) {
      const dx = m.x - x;
      const dz = m.z - z;
      if (dx * dx + dz * dz < rSq) return true;
    }
    return false;
  }

  damageMob(
    mobId: number,
    amount: number,
    knockDirX = 0,
    knockDirZ = 0,
    knockStrength = 6.5,
    triggerPanic = true,
  ): boolean {
    const mob = this.mobs.find((m) => m.id === mobId);
    if (!mob || mob.hp <= 0 || mob.dyingTimer > 0 || amount < 0) return false;

    mob.hp = Math.max(0, mob.hp - amount);
    mob.hurtTimer = 0.35;

    const kLen = Math.hypot(knockDirX, knockDirZ);
    if (kLen > 0.001 && knockStrength > 0) {
      mob.vx += (knockDirX / kLen) * knockStrength;
      mob.vz += (knockDirZ / kLen) * knockStrength;
      mob.vy = Math.max(mob.vy, 5.8);
      mob.isGrounded = false;
    }

    if (mob.hp <= 0) {
      mob.dyingTimer = 0.001;
      mob.panicTimer = 0;
      if (triggerPanic) {
        this.triggerHerdPanic(
          mob.herdId,
          mob.id,
          mob.x,
          mob.z,
          knockDirX,
          knockDirZ,
        );
      }
      if (
        mob.homeSectorKey !== 0 &&
        this.countInSector(mob.homeSectorKey) === 0
      ) {
        this.markSectorCooldown(mob.homeSectorKey);
      }
    } else if (triggerPanic) {
      mob.panicTimer = 4.0;
      mob.moveState = "wander";
      mob.lookingAtPlayer = false;
      mob.targetYaw =
        kLen > 0.001
          ? Math.atan2(knockDirX, knockDirZ) + (Math.random() - 0.5) * 0.7
          : Math.random() * Math.PI * 2;
      mob.stateTimer = 0.8 + Math.random() * 0.7;
      this.triggerHerdPanic(
        mob.herdId,
        mob.id,
        mob.x,
        mob.z,
        knockDirX,
        knockDirZ,
      );
    }

    return true;
  }

  raycastMobs(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxDist: number,
  ): MobRayHit | null {
    let closest: MobRayHit | null = null;

    for (const mob of this.mobs) {
      if (mob.hp <= 0 || mob.dyingTimer > 0) continue;

      const def = getMobDef(mob.kind);
      const halfW = def.width * 0.5;
      const dist = intersectRayAABB(
        origin.x,
        origin.y,
        origin.z,
        dir.x,
        dir.y,
        dir.z,
        mob.x - halfW,
        mob.y,
        mob.z - halfW,
        mob.x + halfW,
        mob.y + def.height,
        mob.z + halfW,
      );

      if (
        dist !== null &&
        dist <= maxDist &&
        (!closest || dist < closest.distance)
      ) {
        closest = { mob, distance: dist };
      }
    }

    return closest;
  }

  findMobAtPoint(
    px: number,
    py: number,
    pz: number,
    padding = 0.15,
  ): MobEntity | null {
    for (const mob of this.mobs) {
      if (mob.hp <= 0 || mob.dyingTimer > 0) continue;
      const def = getMobDef(mob.kind);
      const halfW = def.width * 0.5 + padding;
      if (
        px >= mob.x - halfW &&
        px <= mob.x + halfW &&
        pz >= mob.z - halfW &&
        pz <= mob.z + halfW &&
        py >= mob.y - padding &&
        py <= mob.y + def.height + padding
      ) {
        return mob;
      }
    }
    return null;
  }
}

export const mobStore = new MobStore();
