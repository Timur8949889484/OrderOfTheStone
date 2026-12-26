import React, { useCallback, useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getMobDef, type MobKind } from "../../registry/mobRegistry";
import { mobStore, type MobEntity } from "../../store/mobStore";
import { getGlobalBlock } from "../../store/chunkStore";
import { settingsStore } from "../../store/settingsStore";
import { customFogUniforms } from "../../utils/materials";
import { getWorldConfig } from "../../utils/worldConfig";
import {
  BLOCK_AIR,
  BLOCK_GRASS,
  BLOCK_SIZE,
  getWaterSurfaceRatio,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
} from "../../utils/constants";
import { PigModel } from "./PigModel";
import type { MobVisualHandles } from "./mcModelUtils";

interface MobManagerProps {
  isPaused: boolean;
  isGenerating: boolean;
  playerPosRef: MutableRefObject<{ x: number; y: number; z: number }>;
}

interface RenderedMob {
  id: number;
  kind: MobKind;
}

const MAX_MOBS = 12;
const MOB_GRAVITY = 42;
const MOB_JUMP_VEL = 13.0;
const HURT_TINT = new THREE.Color(1.0, 0.38, 0.38);

const GRID_SLOTS = 9;
const gridXs = new Int32Array(GRID_SLOTS);
const gridZs = new Int32Array(GRID_SLOTS);
let gridCount = 0;

function getBlockY(yCoord: number): number {
  return Math.floor(yCoord / BLOCK_SIZE) + 1;
}

function isSolidForMob(gx: number, gy: number, gz: number): boolean {
  const { mapSize, minY } = getWorldConfig();
  if (gx < 0 || gx >= mapSize || gz < 0 || gz >= mapSize || gy <= minY - 1) {
    return true;
  }
  const b = getGlobalBlock(gx, gy, gz);
  if (b === -1) return true;
  return (
    b !== BLOCK_AIR && !isTorchBlock(b) && !isWaterBlock(b) && !isPlantBlock(b)
  );
}

function fillMobGrids(posX: number, posZ: number, halfW: number) {
  gridCount = 0;
  const minX = Math.round((posX - halfW) / BLOCK_SIZE);
  const maxX = Math.round((posX + halfW) / BLOCK_SIZE);
  const minZ = Math.round((posZ - halfW) / BLOCK_SIZE);
  const maxZ = Math.round((posZ + halfW) / BLOCK_SIZE);

  for (let x = minX; x <= maxX; x++) {
    for (let z = minZ; z <= maxZ; z++) {
      if (gridCount < GRID_SLOTS) {
        gridXs[gridCount] = x;
        gridZs[gridCount] = z;
        gridCount++;
      }
    }
  }
}

function canFitMobAt(
  posX: number,
  posY: number,
  posZ: number,
  halfW: number,
  height: number,
): boolean {
  fillMobGrids(posX, posZ, halfW);
  const feetY = getBlockY(posY + 0.05);
  const headY = getBlockY(posY + height - 0.05);

  for (let gy = feetY; gy <= headY; gy++) {
    for (let i = 0; i < gridCount; i++) {
      if (isSolidForMob(gridXs[i], gy, gridZs[i])) {
        return false;
      }
    }
  }
  return true;
}

function getMobGroundY(
  posX: number,
  posZ: number,
  posY: number,
  halfW: number,
): number {
  fillMobGrids(posX, posZ, halfW);
  const startY = getBlockY(posY + 0.5);
  const { minY } = getWorldConfig();
  let maxGround = (minY - 1) * BLOCK_SIZE;

  for (let i = 0; i < gridCount; i++) {
    const gx = gridXs[i];
    const gz = gridZs[i];
    for (let gy = startY; gy >= minY; gy--) {
      if (isSolidForMob(gx, gy, gz)) {
        const gY = gy * BLOCK_SIZE;
        if (gY > maxGround) maxGround = gY;
        break;
      }
    }
  }
  return maxGround;
}

function getMobWaterState(
  posX: number,
  posY: number,
  posZ: number,
  halfW: number,
  height: number,
) {
  fillMobGrids(posX, posZ, halfW);
  const lowY = getBlockY(posY + 0.05);
  const highY = getBlockY(posY + height * 0.7);
  let inWater = false;
  let maxSurfaceY = -Infinity;

  for (let gy = lowY; gy <= highY; gy++) {
    for (let i = 0; i < gridCount; i++) {
      const b = getGlobalBlock(gridXs[i], gy, gridZs[i]);
      if (!isWaterBlock(b)) continue;

      const above = getGlobalBlock(gridXs[i], gy + 1, gridZs[i]);
      const surfaceY = isWaterBlock(above)
        ? gy * BLOCK_SIZE
        : (gy - 1 + getWaterSurfaceRatio(b)) * BLOCK_SIZE;

      if (posY < surfaceY - 0.05) {
        inWater = true;
        if (surfaceY > maxSurfaceY) maxSurfaceY = surfaceY;
      }
    }
  }
  return { inWater, maxSurfaceY };
}

function hasSafeFloorAhead(wx: number, wy: number, wz: number): boolean {
  const gx = Math.round(wx / BLOCK_SIZE);
  const gz = Math.round(wz / BLOCK_SIZE);
  const feetBlockY = getBlockY(wy);

  for (let dy = 0; dy >= -2; dy--) {
    const checkY = feetBlockY + dy;
    const b = getGlobalBlock(gx, checkY, gz);
    if (b === -1 || isWaterBlock(b)) return false;
    if (b !== BLOCK_AIR && !isTorchBlock(b) && !isPlantBlock(b)) {
      return true;
    }
  }
  return false;
}

function angleDiff(current: number, target: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function lerpAngle(current: number, target: number, t: number): number {
  return current + angleDiff(current, target) * t;
}

const MobView = React.memo(function MobView({
  id,
  kind,
  onBind,
}: {
  id: number;
  kind: MobKind;
  onBind: (id: number, handles: MobVisualHandles | null) => void;
}) {
  const handleBind = useCallback(
    (handles: MobVisualHandles | null) => {
      onBind(id, handles);
    },
    [id, onBind],
  );

  if (kind === "pig") {
    return <PigModel onBindHandles={handleBind} />;
  }
  return null;
});

export function MobManager({
  isPaused,
  isGenerating,
  playerPosRef,
}: MobManagerProps) {
  const [renderedMobs, setRenderedMobs] = useState<RenderedMob[]>([]);
  const [prevGenerating, setPrevGenerating] = useState(isGenerating);
  const handlesMapRef = useRef<Map<number, MobVisualHandles>>(new Map());
  const spawnTimerRef = useRef(0);

  if (isGenerating !== prevGenerating) {
    setPrevGenerating(isGenerating);
    if (!isGenerating) {
      setRenderedMobs([]);
    }
  }

  const handleBindHandles = useCallback(
    (id: number, handles: MobVisualHandles | null) => {
      if (handles) {
        handlesMapRef.current.set(id, handles);
      } else {
        handlesMapRef.current.delete(id);
      }
    },
    [],
  );

  const syncRenderedList = useCallback(() => {
    setRenderedMobs(mobStore.mobs.map((m) => ({ id: m.id, kind: m.kind })));
  }, []);

  useEffect(() => {
    if (!isGenerating) {
      mobStore.clear();
      handlesMapRef.current.clear();
      spawnTimerRef.current = 0;
    }
  }, [isGenerating]);

  const trySpawnNearPlayer = useCallback((): boolean => {
    if (mobStore.mobs.length >= MAX_MOBS) return false;

    const cfg = getWorldConfig();
    const maxAllowedDist = Math.max(
      18,
      Math.min(48, settingsStore.getFogEnd() - 12),
    );
    const minDist = Math.min(12, maxAllowedDist * 0.45);
    const px = playerPosRef.current.x;
    const py = playerPosRef.current.y;
    const pz = playerPosRef.current.z;

    for (let attempt = 0; attempt < 8; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxAllowedDist - minDist);
      const sx = px + Math.cos(angle) * dist;
      const sz = pz + Math.sin(angle) * dist;

      const gx = Math.round(sx / BLOCK_SIZE);
      const gz = Math.round(sz / BLOCK_SIZE);
      if (gx < 2 || gx >= cfg.mapSize - 2 || gz < 2 || gz >= cfg.mapSize - 2) {
        continue;
      }

      const startScanY = Math.min(
        cfg.maxY - 3,
        Math.max(cfg.waterLevel + 20, getBlockY(py) + 22),
      );

      for (let gy = startScanY; gy >= cfg.waterLevel; gy--) {
        const b = getGlobalBlock(gx, gy, gz);
        if (b === -1) break;
        if (b === BLOCK_AIR || isPlantBlock(b) || isTorchBlock(b)) continue;

        if (b !== BLOCK_GRASS) break;

        const above1 = getGlobalBlock(gx, gy + 1, gz);
        const above2 = getGlobalBlock(gx, gy + 2, gz);
        const isSpaceFree = (t: number) => t === BLOCK_AIR || isPlantBlock(t);

        if (!isSpaceFree(above1) || !isSpaceFree(above2)) break;

        const worldX = gx * BLOCK_SIZE;
        const worldY = gy * BLOCK_SIZE;
        const worldZ = gz * BLOCK_SIZE;

        if (mobStore.hasMobNear(worldX, worldZ, 2.5)) break;

        mobStore.spawn("pig", worldX, worldY, worldZ);
        return true;
      }
    }
    return false;
  }, [playerPosRef]);

  useFrame((state, delta) => {
    if (isPaused || !isGenerating) return;

    const dt = Math.min(delta, 0.05);
    const cfg = getWorldConfig();
    const despawnDist = Math.max(72, settingsStore.getFogEnd() + 12);
    const despawnDistSq = despawnDist * despawnDist;

    let listChanged = false;

    // 1. Спавн новых животных вокруг игрока
    spawnTimerRef.current += dt;
    const spawnInterval = mobStore.mobs.length < 5 ? 0.35 : 2.0;
    if (spawnTimerRef.current >= spawnInterval) {
      spawnTimerRef.current = 0;
      if (trySpawnNearPlayer()) {
        listChanged = true;
      }
    }

    // 2. Обновление AI, физики и анимаций каждого моба
    for (let i = mobStore.mobs.length - 1; i >= 0; i--) {
      const mob: MobEntity = mobStore.mobs[i];
      const def = getMobDef(mob.kind);
      const halfW = def.width * 0.45;

      const dxPlayer = mob.x - playerPosRef.current.x;
      const dzPlayer = mob.z - playerPosRef.current.z;
      if (
        dxPlayer * dxPlayer + dzPlayer * dzPlayer > despawnDistSq ||
        mob.y < cfg.voidDespawnY
      ) {
        mobStore.mobs.splice(i, 1);
        listChanged = true;
        continue;
      }

      if (mob.hurtTimer > 0) {
        mob.hurtTimer = Math.max(0, mob.hurtTimer - dt);
      }

      if (mob.dyingTimer > 0) {
        mob.dyingTimer += dt;
        if (mob.dyingTimer >= 0.85) {
          mobStore.mobs.splice(i, 1);
          listChanged = true;
          continue;
        }
      } else {
        // AI-поведение
        if (mob.panicTimer > 0) {
          mob.panicTimer = Math.max(0, mob.panicTimer - dt);
          mob.moveState = "wander";
          mob.stateTimer -= dt;
          if (mob.stateTimer <= 0) {
            mob.stateTimer = 0.6 + Math.random() * 0.9;
            mob.targetYaw += (Math.random() - 0.5) * 1.6;
          }
        } else {
          mob.stateTimer -= dt;
          if (mob.stateTimer <= 0) {
            if (mob.moveState === "idle") {
              mob.moveState = "wander";
              mob.stateTimer = 2.0 + Math.random() * 3.0;
              mob.targetYaw = Math.random() * Math.PI * 2;
            } else {
              mob.moveState = "idle";
              mob.stateTimer = 2.0 + Math.random() * 3.5;
            }
          }
        }

        // Плавные повороты головы (свободно и без резких скачков)
        mob.lookTimer -= dt;
        if (mob.lookTimer <= 0) {
          mob.lookTimer = 2.2 + Math.random() * 3.0;

          if (mob.panicTimer > 0) {
            mob.lookingAtPlayer = false;
            mob.targetHeadYaw = 0;
            mob.targetHeadPitch = -0.05;
          } else if (mob.moveState === "wander") {
            mob.lookingAtPlayer = false;
            mob.targetHeadYaw = (Math.random() - 0.5) * 0.4;
            mob.targetHeadPitch = -0.1 + Math.random() * 0.25;
          } else {
            const pDx = playerPosRef.current.x - mob.x;
            const pDz = playerPosRef.current.z - mob.z;
            const pDistSq = pDx * pDx + pDz * pDz;
            const relYaw = Math.abs(angleDiff(mob.yaw, Math.atan2(pDx, pDz)));

            if (pDistSq < 8 * 8 && relYaw < 1.1 && Math.random() < 0.6) {
              mob.lookingAtPlayer = true;
            } else {
              mob.lookingAtPlayer = false;
              mob.targetHeadYaw = (Math.random() - 0.5) * 0.9;
              mob.targetHeadPitch = -0.28 + Math.random() * 0.5;
            }
          }
        }

        if (
          mob.lookingAtPlayer &&
          mob.panicTimer === 0 &&
          mob.moveState === "idle"
        ) {
          const pDx = playerPosRef.current.x - mob.x;
          const pDz = playerPosRef.current.z - mob.z;
          const pDistSq = pDx * pDx + pDz * pDz;
          const relYaw = angleDiff(mob.yaw, Math.atan2(pDx, pDz));

          if (pDistSq > 9 * 9 || Math.abs(relYaw) > 1.25) {
            mob.lookingAtPlayer = false;
            mob.targetHeadYaw = 0;
            mob.targetHeadPitch = 0;
          } else {
            mob.targetHeadYaw = Math.max(-0.52, Math.min(0.52, relYaw));
            const pDy = playerPosRef.current.y + 2.0 - (mob.y + def.eyeHeight);
            const rawPitch = -Math.atan2(pDy, Math.sqrt(pDistSq));
            mob.targetHeadPitch = Math.max(-0.32, Math.min(0.25, rawPitch));
          }
        }

        const headAlpha = 1 - Math.exp(-3.5 * dt);
        mob.headYaw += (mob.targetHeadYaw - mob.headYaw) * headAlpha;
        mob.headPitch += (mob.targetHeadPitch - mob.headPitch) * headAlpha;

        mob.yaw = lerpAngle(mob.yaw, mob.targetYaw, 1 - Math.exp(-4.5 * dt));
      }

      // Физика воды и гравитация
      const waterState = getMobWaterState(
        mob.x,
        mob.y,
        mob.z,
        halfW,
        def.height,
      );
      mob.inWater = waterState.inWater;

      const isPanicking = mob.panicTimer > 0 && mob.dyingTimer === 0;
      const isWalking = mob.dyingTimer === 0 && mob.moveState === "wander";
      const walkSpeed = isWalking
        ? (isPanicking ? def.panicSpeed : def.walkSpeed) *
          (mob.inWater ? 0.55 : 1)
        : 0;

      const dirX = Math.sin(mob.yaw);
      const dirZ = Math.cos(mob.yaw);

      // Проверка обрыва или воды впереди при спокойном шаге
      if (isWalking && !isPanicking && !mob.inWater && mob.isGrounded) {
        if (
          !hasSafeFloorAhead(mob.x + dirX * 1.15, mob.y, mob.z + dirZ * 1.15)
        ) {
          mob.targetYaw += Math.PI * (0.65 + Math.random() * 0.7);
          mob.moveState = "idle";
          mob.stateTimer = 1.0 + Math.random() * 1.5;
        }
      }

      const moveX = (dirX * walkSpeed + mob.vx) * dt;
      const moveZ = (dirZ * walkSpeed + mob.vz) * dt;

      // Затухание импульса от удара
      const knockDecay = Math.exp(-8 * dt);
      mob.vx *= knockDecay;
      mob.vz *= knockDecay;
      if (Math.abs(mob.vx) < 0.02) mob.vx = 0;
      if (Math.abs(mob.vz) < 0.02) mob.vz = 0;

      const prevX = mob.x;
      const prevZ = mob.z;
      let hitWall = false;

      const nextX = mob.x + moveX;
      if (canFitMobAt(nextX, mob.y, mob.z, halfW, def.height)) {
        mob.x = nextX;
      } else if (
        (mob.isGrounded || mob.inWater) &&
        mob.dyingTimer === 0 &&
        canFitMobAt(nextX, mob.y + BLOCK_SIZE + 0.05, mob.z, halfW, def.height)
      ) {
        mob.vy = Math.max(mob.vy, MOB_JUMP_VEL);
        mob.isGrounded = false;
      } else {
        hitWall = true;
      }

      const nextZ = mob.z + moveZ;
      if (canFitMobAt(mob.x, mob.y, nextZ, halfW, def.height)) {
        mob.z = nextZ;
      } else if (
        (mob.isGrounded || mob.inWater) &&
        mob.dyingTimer === 0 &&
        canFitMobAt(mob.x, mob.y + BLOCK_SIZE + 0.05, nextZ, halfW, def.height)
      ) {
        mob.vy = Math.max(mob.vy, MOB_JUMP_VEL);
        mob.isGrounded = false;
      } else {
        hitWall = true;
      }

      if (hitWall && mob.dyingTimer === 0) {
        if (Math.abs(angleDiff(mob.yaw, mob.targetYaw)) < 0.35) {
          mob.targetYaw += Math.PI * (0.6 + Math.random() * 0.8);
        }
      }

      const minBoundary = -0.75 + halfW;
      const maxBoundary = cfg.mapSize * BLOCK_SIZE - 0.75 - halfW;
      if (mob.x < minBoundary) mob.x = minBoundary;
      if (mob.x > maxBoundary) mob.x = maxBoundary;
      if (mob.z < minBoundary) mob.z = minBoundary;
      if (mob.z > maxBoundary) mob.z = maxBoundary;

      // Вертикальная физика
      if (mob.inWater) {
        mob.vy *= Math.max(0, 1 - 6 * dt);
        if (mob.y < waterState.maxSurfaceY - 0.35 && mob.dyingTimer === 0) {
          mob.vy = Math.min(5.0, mob.vy + 22 * dt);
        } else {
          mob.vy -= 12 * dt;
        }
        mob.fallStartY = mob.y;
      } else {
        mob.vy -= MOB_GRAVITY * dt;
        if (mob.vy < -45) mob.vy = -45;
      }

      const groundY = getMobGroundY(mob.x, mob.z, mob.y, halfW);
      let nextY = mob.y + mob.vy * dt;
      const landed = mob.vy <= 0 && nextY <= groundY + 0.03;

      if (landed) {
        nextY = groundY;
        mob.vy = 0;

        if (!mob.isGrounded && !mob.inWater && mob.fallStartY !== null) {
          const fallenBlocks = (mob.fallStartY - groundY) / BLOCK_SIZE;
          const fallDmg = Math.floor(fallenBlocks - 3);
          if (fallDmg > 0) {
            mobStore.damageMob(mob.id, fallDmg, 0, 0, 0, true);
          }
        }
        mob.fallStartY = groundY;
        mob.isGrounded = true;
      } else {
        if (
          mob.vy > 0 &&
          !canFitMobAt(mob.x, nextY, mob.z, halfW, def.height)
        ) {
          nextY = mob.y;
          mob.vy = 0;
        }
        mob.isGrounded = false;
        if (mob.fallStartY === null || nextY > mob.fallStartY) {
          mob.fallStartY = nextY;
        }
      }

      mob.y = nextY;

      // Анимация шага ног пропорциональна пройденной дистанции
      const movedDist = Math.hypot(mob.x - prevX, mob.z - prevZ);
      if (movedDist > 0.002 && mob.dyingTimer === 0) {
        mob.walkPhase += movedDist * 3.2;
      }

      // Применяем трансформации напрямую к Three.js refs (0 ререндеров!)
      const handles = handlesMapRef.current.get(mob.id);
      if (handles) {
        if (handles.root) {
          handles.root.position.set(mob.x, mob.y, mob.z);
          handles.root.rotation.y = mob.yaw;
        }

        if (handles.bodyPivot) {
          if (mob.dyingTimer > 0) {
            const deathT = Math.min(1, mob.dyingTimer / 0.45);
            handles.bodyPivot.rotation.z = deathT * (Math.PI / 2);
            handles.bodyPivot.position.set(deathT * 0.4, deathT * 0.28, 0);
          } else {
            handles.bodyPivot.rotation.z = 0;
            handles.bodyPivot.position.set(0, 0, 0);
          }
        }

        if (handles.head) {
          const idleNod =
            mob.dyingTimer === 0
              ? Math.sin(state.clock.elapsedTime * 1.9 + mob.id * 1.7) * 0.025
              : 0;
          handles.head.rotation.y = mob.headYaw;
          handles.head.rotation.x = mob.headPitch + idleNod;
        }

        const legSwing =
          movedDist > 0.002 && mob.dyingTimer === 0
            ? Math.sin(mob.walkPhase) * 0.65
            : 0;
        const [leg0, leg1, leg2, leg3] = handles.legs;
        if (leg0) leg0.rotation.x = legSwing;
        if (leg1) leg1.rotation.x = -legSwing;
        if (leg2) leg2.rotation.x = -legSwing;
        if (leg3) leg3.rotation.x = legSwing;

        handles.material.color.copy(customFogUniforms.skyLightColor.value);
        if (mob.hurtTimer > 0 || mob.dyingTimer > 0) {
          handles.material.color.multiply(HURT_TINT);
        }
      }
    }

    if (listChanged) {
      syncRenderedList();
    }
  });

  return (
    <group>
      {renderedMobs.map((m) => (
        <MobView
          key={m.id}
          id={m.id}
          kind={m.kind}
          onBind={handleBindHandles}
        />
      ))}
    </group>
  );
}
