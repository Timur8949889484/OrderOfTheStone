import React, { useCallback, useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  getMobDef,
  pickMobKindForSpawn,
  type MobKind,
} from "../../registry/mobRegistry";
import { mobStore, type MobEntity } from "../../store/mobStore";
import { getGlobalBlock } from "../../store/chunkStore";
import { settingsStore } from "../../store/settingsStore";
import {
  customFogUniforms,
  createMobFireMaterial,
} from "../../utils/materials";
import { getWorldConfig } from "../../utils/worldConfig";
import { packChunkKey } from "../../utils/coordKey";
import { getBiome, getSurfaceHeight } from "../../utils/terrain";
import {
  BLOCK_AIR,
  BLOCK_GRASS,
  BLOCK_SIZE,
  CHUNK_SIZE,
  IS_MOBILE,
  ITEM_PORK,
  ITEM_COOKED_PORK,
  ITEM_LEATHER,
  ITEM_BEEF,
  ITEM_COOKED_BEEF,
  ITEM_FEATHER,
  ITEM_RAW_CHICKEN,
  ITEM_COOKED_CHICKEN,
  ITEM_EGG,
  BLOCK_WOOL_WHITE,
  getWaterSurfaceRatio,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
  isLavaBlock,
  isFenceBlock,
  isFenceGateBlock,
  isOpenFenceGate,
  isOpenDoor,
  isPressurePlateBlock,
  isButtonBlock,
  isOpenTrapdoor,
  isLadderBlock,
  isWallBlock,
  isLeverBlock,
  isFireBlock,
} from "../../utils/constants";
import { gameEvents } from "../../utils/gameEvents";
import { PigModel } from "./PigModel";
import { CowModel } from "./CowModel";
import { ChickenModel } from "./ChickenModel";
import { SheepModel } from "./SheepModel";
import {
  updateAllSharedMobMaterialColors,
  type MobVisualHandles,
} from "./mcModelUtils";

interface MobManagerProps {
  isPaused: boolean;
  isGenerating: boolean;
  playerPosRef: MutableRefObject<{ x: number; y: number; z: number }>;
}

interface RenderedMob {
  id: number;
  kind: MobKind;
}

const CHUNK_WORLD = CHUNK_SIZE * BLOCK_SIZE;
const SECTOR_SIZE_BLOCKS = CHUNK_SIZE * 12; // сектор 4x4 чанка (64x64 блока)
const AI_LOD_DIST_SQ = (CHUNK_WORLD * 3) ** 2;
const AI_LOD_INTERVAL = IS_MOBILE ? 0.25 : 0.16;
const HERD_COHESION_DIST_SQ = 12 * 12;
const MOB_GRAVITY = 42;
const MOB_JUMP_VEL = 13.0;
const HURT_TINT = new THREE.Color(1.0, 0.38, 0.38);
const tempCamDir = new THREE.Vector3();
const mobFireGeo = new THREE.PlaneGeometry(1, 1);
mobFireGeo.translate(0, 0.5, 0);
const mobFireMat = createMobFireMaterial();

function getGlobalMobCap(): number {
  const rd = settingsStore.renderDistance;
  return IS_MOBILE
    ? Math.min(10, Math.max(6, rd * 3))
    : Math.min(36, Math.max(16, rd * 5));
}

function findSurfaceGrassY(
  gx: number,
  gz: number,
  _playerY: number,
  cfg: ReturnType<typeof getWorldConfig>,
): number | null {
  if (gx < 2 || gx >= cfg.mapSize - 2 || gz < 2 || gz >= cfg.mapSize - 2) {
    return null;
  }

  const gy = getSurfaceHeight(gx, gz);
  if (gy < cfg.waterLevel || gy > cfg.maxY - 4) return null;
  if (getGlobalBlock(gx, gy, gz) !== BLOCK_GRASS) return null;

  const below = getGlobalBlock(gx, gy - 1, gz);
  if (below <= 0 || isWaterBlock(below) || isPlantBlock(below)) return null;

  const isSpaceFree = (t: number) => t === BLOCK_AIR || isPlantBlock(t);
  if (
    !isSpaceFree(getGlobalBlock(gx, gy + 1, gz)) ||
    !isSpaceFree(getGlobalBlock(gx, gy + 2, gz)) ||
    !isSpaceFree(getGlobalBlock(gx, gy + 3, gz))
  ) {
    return null;
  }

  return gy;
}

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
  if (
    b === BLOCK_AIR ||
    isTorchBlock(b) ||
    isWaterBlock(b) ||
    isPlantBlock(b) ||
    isOpenFenceGate(b) ||
    isOpenDoor(b) ||
    isPressurePlateBlock(b) ||
    isButtonBlock(b) ||
    isLeverBlock(b) ||
    isOpenTrapdoor(b) ||
    isLadderBlock(b) ||
    isFireBlock(b) ||
    isLavaBlock(b)
  ) {
    const below = getGlobalBlock(gx, gy - 1, gz);
    return (
      isFenceBlock(below) ||
      isWallBlock(below) ||
      (isFenceGateBlock(below) && !isOpenFenceGate(below))
    );
  }
  return true;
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
function isSupportedAtY(
  posX: number,
  posZ: number,
  posY: number,
  halfW: number,
): boolean {
  const gy = getBlockY(posY - 0.05);
  fillMobGrids(posX, posZ, halfW);
  for (let i = 0; i < gridCount; i++) {
    if (isSolidForMob(gridXs[i], gy, gridZs[i])) return true;
  }
  return false;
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

function isMobInFire(
  posX: number,
  posY: number,
  posZ: number,
  halfW: number,
  height: number,
): boolean {
  fillMobGrids(posX, posZ, halfW);
  const lowY = getBlockY(posY + 0.05);
  const highY = getBlockY(posY + height * 0.8);
  for (let gy = lowY; gy <= highY; gy++) {
    for (let i = 0; i < gridCount; i++) {
      if (isFireBlock(getGlobalBlock(gridXs[i], gy, gridZs[i]))) return true;
    }
  }
  return false;
}

function isMobInLava(
  posX: number,
  posY: number,
  posZ: number,
  halfW: number,
  height: number,
): boolean {
  fillMobGrids(posX, posZ, halfW);
  const lowY = getBlockY(posY + 0.05);
  const highY = getBlockY(posY + height * 0.8);
  for (let gy = lowY; gy <= highY; gy++) {
    for (let i = 0; i < gridCount; i++) {
      if (isLavaBlock(getGlobalBlock(gridXs[i], gy, gridZs[i]))) return true;
    }
  }
  return false;
}

function hasSafeFloorAhead(wx: number, wy: number, wz: number): boolean {
  const gx = Math.round(wx / BLOCK_SIZE);
  const gz = Math.round(wz / BLOCK_SIZE);
  const feetBlockY = getBlockY(wy);

  for (let dy = 0; dy >= -2; dy--) {
    const checkY = feetBlockY + dy;
    const b = getGlobalBlock(gx, checkY, gz);
    if (b === -1 || isWaterBlock(b) || isLavaBlock(b)) return false;
    if (
      b !== BLOCK_AIR &&
      !isTorchBlock(b) &&
      !isPlantBlock(b) &&
      !isFireBlock(b)
    ) {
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
  onBindFire,
}: {
  id: number;
  kind: MobKind;
  onBind: (id: number, handles: MobVisualHandles | null) => void;
  onBindFire: (id: number, group: THREE.Group | null) => void;
}) {
  const fireRef = useRef<THREE.Group>(null);
  const handleBind = useCallback(
    (handles: MobVisualHandles | null) => {
      onBind(id, handles);
    },
    [id, onBind],
  );

  useEffect(() => {
    onBindFire(id, fireRef.current);
    return () => {
      onBindFire(id, null);
    };
  }, [id, onBindFire]);

  let model = null;
  if (kind === "pig") model = <PigModel onBindHandles={handleBind} />;
  else if (kind === "cow") model = <CowModel onBindHandles={handleBind} />;
  else if (kind === "chicken")
    model = <ChickenModel onBindHandles={handleBind} />;
  else if (kind === "sheep") model = <SheepModel onBindHandles={handleBind} />;
  if (!model) return null;

  return (
    <>
      {model}
      <group ref={fireRef} visible={false}>
        <mesh
          geometry={mobFireGeo}
          material={mobFireMat}
          position={[0, 0, 0.45]}
        />
        <mesh
          geometry={mobFireGeo}
          material={mobFireMat}
          position={[0, 0, -0.45]}
        />
        <mesh
          geometry={mobFireGeo}
          material={mobFireMat}
          position={[0.45, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <mesh
          geometry={mobFireGeo}
          material={mobFireMat}
          position={[-0.45, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
      </group>
    </>
  );
});

export function MobManager({
  isPaused,
  isGenerating,
  playerPosRef,
}: MobManagerProps) {
  const [renderedMobs, setRenderedMobs] = useState<RenderedMob[]>([]);
  const [prevGenerating, setPrevGenerating] = useState(isGenerating);
  const handlesMapRef = useRef<Map<number, MobVisualHandles>>(new Map());
  const fireGroupsRef = useRef<Map<number, THREE.Group>>(new Map());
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

  const handleBindFire = useCallback(
    (id: number, group: THREE.Group | null) => {
      if (group) {
        fireGroupsRef.current.set(id, group);
      } else {
        fireGroupsRef.current.delete(id);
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
      fireGroupsRef.current.clear();
      spawnTimerRef.current = 0;
    }
  }, [isGenerating]);

  const trySpawnNearPlayer = useCallback(
    (camera: THREE.Camera): boolean => {
      const globalCap = getGlobalMobCap();
      const kind = pickMobKindForSpawn();
      const spawnCfg = getMobDef(kind).spawn;

      // Не спавним «огрызки» группы: ждём места минимум на целое стадо (4+)
      const roomLeft = globalCap - mobStore.mobs.length;
      if (roomLeft < spawnCfg.minPack) return false;

      const cfg = getWorldConfig();
      const maxChunks = Math.min(
        10,
        Math.max(2, settingsStore.renderDistance - 1),
      );
      const minChunks = Math.min(2.0, maxChunks * 0.55);
      const minDist = minChunks * CHUNK_WORLD;
      const maxDist = Math.max(
        minDist + CHUNK_WORLD * 0.5,
        Math.min(maxChunks * CHUNK_WORLD, settingsStore.getFogEnd() - 4),
      );

      const px = playerPosRef.current.x;
      const py = playerPosRef.current.y;
      const pz = playerPosRef.current.z;

      camera.getWorldDirection(tempCamDir);
      const lookLen = Math.hypot(tempCamDir.x, tempCamDir.z);
      const lookX = lookLen > 0.001 ? tempCamDir.x / lookLen : 0;
      const lookZ = lookLen > 0.001 ? tempCamDir.z / lookLen : 0;

      for (let attempt = 0; attempt < 16; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = minDist + Math.random() * (maxDist - minDist);
        const dirX = Math.cos(angle);
        const dirZ = Math.sin(angle);

        // В первых 12 попытках стараемся спавнить сбоку или за спиной камеры
        if (attempt < 12 && lookLen > 0.001) {
          const dot = dirX * lookX + dirZ * lookZ;
          if (dot > 0.35) continue;
        }

        const anchorGx = Math.round((px + dirX * dist) / BLOCK_SIZE);
        const anchorGz = Math.round((pz + dirZ * dist) / BLOCK_SIZE);
        const anchorGy = findSurfaceGrassY(anchorGx, anchorGz, py, cfg);
        if (anchorGy === null) continue;

        const anchorWorldX = anchorGx * BLOCK_SIZE;
        const anchorWorldZ = anchorGz * BLOCK_SIZE;

        // Проверка сектора 4x4 чанка: кулдаун и лимит (1 стадо на сектор)
        const sectorKey = packChunkKey(
          Math.floor(anchorGx / SECTOR_SIZE_BLOCKS),
          Math.floor(anchorGz / SECTOR_SIZE_BLOCKS),
        );
        if (mobStore.isSectorOnCooldown(sectorKey)) continue;
        if (mobStore.countInSector(sectorKey) > 0) continue;
        if (mobStore.countInRadius(anchorWorldX, anchorWorldZ, 114) > 0) {
          continue;
        }

        // Целевой размер стада зависит от биома
        const biome = getBiome(anchorGx, anchorGz);
        const [rangeMin, rangeMax] = spawnCfg.biomePackRange[biome] ?? [
          spawnCfg.minPack,
          spawnCfg.maxPack,
        ];
        const minRequired = Math.max(spawnCfg.minPack, rangeMin);
        const desiredCount = Math.min(
          roomLeft,
          minRequired +
            Math.floor(Math.random() * (rangeMax - minRequired + 1)),
        );
        if (desiredCount < spawnCfg.minPack) continue;

        // Собираем свободные точки травы вокруг якоря
        const candidates: { x: number; y: number; z: number }[] = [
          {
            x: anchorWorldX,
            y: anchorGy * BLOCK_SIZE,
            z: anchorWorldZ,
          },
        ];

        const packR = spawnCfg.packRadiusBlocks;
        const maxChecks = desiredCount * 6;
        for (
          let c = 0;
          c < maxChecks && candidates.length < desiredCount;
          c++
        ) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.5 + Math.random() * packR;
          const cgx = Math.round(anchorGx + Math.cos(a) * r);
          const cgz = Math.round(anchorGz + Math.sin(a) * r);
          const cgy = findSurfaceGrassY(cgx, cgz, py, cfg);
          if (cgy === null) continue;

          const wx = cgx * BLOCK_SIZE;
          const wz = cgz * BLOCK_SIZE;
          if (mobStore.hasMobNear(wx, wz, 2.0)) continue;

          let overlaps = false;
          for (const prev of candidates) {
            const dx = prev.x - wx;
            const dz = prev.z - wz;
            if (dx * dx + dz * dz < 2.0 * 2.0) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) continue;

          candidates.push({ x: wx, y: cgy * BLOCK_SIZE, z: wz });
        }

        // Жёсткое правило: если на этой поляне не помещается минимальное стадо — пропускаем точку целиком
        if (candidates.length < spawnCfg.minPack) continue;

        const herdId = mobStore.createHerdId();
        for (const pos of candidates) {
          mobStore.spawn(kind, pos.x, pos.y, pos.z, herdId, sectorKey);
        }
        return true;
      }

      return false;
    },
    [playerPosRef],
  );

  useFrame((state, delta) => {
    if (isPaused || !isGenerating) return;

    const dt = Math.min(delta, 0.05);
    const cfg = getWorldConfig();
    const despawnDist = Math.max(
      CHUNK_WORLD * 5,
      settingsStore.getFogEnd() + CHUNK_WORLD * 1.5,
    );
    const despawnDistSq = despawnDist * despawnDist;

    state.camera.getWorldDirection(tempCamDir);
    const camLookLen = Math.hypot(tempCamDir.x, tempCamDir.z);
    const camLookX = camLookLen > 0.001 ? tempCamDir.x / camLookLen : 0;
    const camLookZ = camLookLen > 0.001 ? tempCamDir.z / camLookLen : 0;
    const fogLodDist = Math.max(
      CHUNK_WORLD * 5,
      settingsStore.getFogEnd() * 0.9,
    );
    const fogLodDistSq = fogLodDist * fogLodDist;

    let listChanged = false;

    // 1. Спавн новых стад (группами 4–10) вокруг игрока
    spawnTimerRef.current += dt;
    const spawnInterval = mobStore.mobs.length === 0 ? 1.0 : 3.0;
    if (spawnTimerRef.current >= spawnInterval) {
      spawnTimerRef.current = 0;
      if (trySpawnNearPlayer(state.camera)) {
        listChanged = true;
      }
    }

    // 2. Обновление общих материалов 1 раз за кадр + AI, физика и анимации мобов
    if (mobStore.mobs.length > 0) {
      updateAllSharedMobMaterialColors(
        customFogUniforms.skyLightColor.value,
        HURT_TINT,
      );
    }
    for (let i = mobStore.mobs.length - 1; i >= 0; i--) {
      const mob: MobEntity = mobStore.mobs[i];
      const def = getMobDef(mob.kind);
      const halfW = def.width * 0.45;

      const dxPlayer = mob.x - playerPosRef.current.x;
      const dzPlayer = mob.z - playerPosRef.current.z;
      const playerDistSq = dxPlayer * dxPlayer + dzPlayer * dzPlayer;
      if (playerDistSq > despawnDistSq || mob.y < cfg.voidDespawnY) {
        mobStore.mobs.splice(i, 1);
        listChanged = true;
        continue;
      } // Отрастание шерсти у постриженной овцы через 2 минуты (120 сек)
      if (mob.kind === "sheep" && mob.isSheared && mob.dyingTimer === 0) {
        mob.woolRegrowTimer -= dt;
        if (mob.woolRegrowTimer <= 0) {
          mob.isSheared = false;
          mob.woolRegrowTimer = 0;
        }
      }
      // Курицы откладывают яйца раз в 5–10 минут (300–600 сек)
      if (mob.kind === "chicken" && mob.dyingTimer === 0) {
        mob.eggTimer -= dt;
        if (mob.eggTimer <= 0) {
          mob.eggTimer = 300 + Math.random() * 300;
          gameEvents.emit("drop-item", {
            blockType: ITEM_EGG,
            count: 1,
            pickupDelay: 0.25,
            x: mob.x,
            y: mob.y + 0.35,
            z: mob.z,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 2.2 + Math.random() * 0.8,
            vz: (Math.random() - 0.5) * 1.4,
          });
        }
      }
      // AI LOD: только для мобов за спиной камеры (дальше 3 чанков) или у самого края тумана
      const isOffscreenFar =
        playerDistSq > AI_LOD_DIST_SQ &&
        camLookLen > 0.001 &&
        (dxPlayer * camLookX + dzPlayer * camLookZ) / Math.sqrt(playerDistSq) <
          -0.1;

      if (
        (playerDistSq > fogLodDistSq || isOffscreenFar) &&
        mob.hurtTimer === 0 &&
        mob.panicTimer === 0 &&
        mob.dyingTimer === 0 &&
        mob.fireTimer === 0
      ) {
        mob.aiAccum += dt;
        if (mob.aiAccum < AI_LOD_INTERVAL) {
          continue;
        }

        mob.aiAccum = 0;
      }

      if (mob.hurtTimer > 0) {
        mob.hurtTimer = Math.max(0, mob.hurtTimer - dt);
      }

      if (mob.dyingTimer > 0) {
        mob.dyingTimer += dt;
        if (mob.dyingTimer >= 0.85) {
          const dropStack = (itemType: number, amount: number) => {
            for (let p = 0; p < amount; p++) {
              gameEvents.emit("drop-item", {
                blockType: itemType,
                count: 1,
                pickupDelay: 0.05,
                x: mob.x,
                y: mob.y + 0.5,
                z: mob.z,
                vx: (Math.random() - 0.5) * 2.5,
                vy: 3.2 + Math.random() * 1.3,
                vz: (Math.random() - 0.5) * 2.5,
              });
            }
          };

          const diedOnFire = mob.fireTimer > 0;
          if (mob.kind === "pig") {
            dropStack(
              diedOnFire ? ITEM_COOKED_PORK : ITEM_PORK,
              1 + Math.floor(Math.random() * 3),
            );
          } else if (mob.kind === "cow") {
            dropStack(ITEM_LEATHER, 1 + Math.floor(Math.random() * 3));
            dropStack(
              diedOnFire ? ITEM_COOKED_BEEF : ITEM_BEEF,
              1 + Math.floor(Math.random() * 3),
            );
          } else if (mob.kind === "chicken") {
            dropStack(ITEM_FEATHER, 1 + Math.floor(Math.random() * 2));
            dropStack(diedOnFire ? ITEM_COOKED_CHICKEN : ITEM_RAW_CHICKEN, 1);
          } else if (mob.kind === "sheep" && !mob.isSheared) {
            dropStack(BLOCK_WOOL_WHITE, 1);
          }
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

              const herdCenter =
                mob.herdId > 0
                  ? mobStore.getHerdCenter(mob.herdId, mob.id)
                  : null;
              if (herdCenter) {
                const hdx = herdCenter.x - mob.x;
                const hdz = herdCenter.z - mob.z;
                if (hdx * hdx + hdz * hdz > HERD_COHESION_DIST_SQ) {
                  mob.targetYaw =
                    Math.atan2(hdx, hdz) + (Math.random() - 0.5) * 0.9;
                } else {
                  mob.targetYaw = Math.random() * Math.PI * 2;
                }
              } else {
                mob.targetYaw = Math.random() * Math.PI * 2;
              }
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

      const mobInLava = isMobInLava(
        mob.x,
        mob.y,
        mob.z,
        halfW + 0.12,
        def.height,
      );
      if (mob.dyingTimer === 0) {
        if (mob.inWater && !mobInLava) {
          mob.fireTimer = 0;
          mob.fireDamageCooldown = 0;
        } else if (
          mobInLava ||
          isMobInFire(mob.x, mob.y, mob.z, halfW + 0.18, def.height)
        ) {
          mob.fireTimer = mobInLava ? 5.0 : 4.0;
        } else if (mob.fireTimer > 0) {
          mob.fireTimer = Math.max(0, mob.fireTimer - dt);
        }

        if (mob.fireTimer > 0) {
          mob.fireDamageCooldown -= dt;
          if (mobInLava && mob.fireDamageCooldown > 0.5) {
            mob.fireDamageCooldown = 0.5;
          }
          if (mob.fireDamageCooldown <= 0) {
            mob.fireDamageCooldown = mobInLava ? 0.5 : 0.75;
            mobStore.damageMob(mob.id, mobInLava ? 4 : 1, 0, 0, 0, true);
          }
        }
      } else if (
        mob.fireTimer === 0 &&
        (mobInLava ||
          isMobInFire(mob.x, mob.y, mob.z, halfW + 0.18, def.height))
      ) {
        mob.fireTimer = 1;
      }

      const isPanicking = mob.panicTimer > 0 && mob.dyingTimer === 0;
      const isWalking = mob.dyingTimer === 0 && mob.moveState === "wander";
      const walkSpeed = isWalking
        ? (isPanicking ? def.panicSpeed : def.walkSpeed) *
          (mobInLava ? 0.4 : mob.inWater ? 0.55 : 1)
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
        const maxFall = mob.kind === "chicken" ? -4.5 : -45;
        if (mob.vy < maxFall) mob.vy = maxFall;
      }

      const movedHoriz = mob.x !== prevX || mob.z !== prevZ;
      if (
        mob.isGrounded &&
        mob.vy === 0 &&
        !mob.inWater &&
        !movedHoriz &&
        isSupportedAtY(mob.x, mob.z, mob.y, halfW)
      ) {
        mob.fallStartY = mob.y;
      } else {
        const groundY = getMobGroundY(mob.x, mob.z, mob.y, halfW);
        let nextY = mob.y + mob.vy * dt;
        const landed = mob.vy <= 0 && nextY <= groundY + 0.03;

        if (landed) {
          nextY = groundY;
          mob.vy = 0;

          if (!mob.isGrounded && !mob.inWater && mob.fallStartY !== null) {
            const fallenBlocks = (mob.fallStartY - groundY) / BLOCK_SIZE;
            const fallDmg = Math.floor(fallenBlocks - 3);
            if (fallDmg > 0 && mob.kind !== "chicken") {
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
      }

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

        const hurtNow = mob.hurtTimer > 0 || mob.dyingTimer > 0;
        if (hurtNow !== Boolean(handles.isHurt)) {
          handles.isHurt = hurtNow;
          const targetBodyMat = hurtNow
            ? handles.bodyMats.hurt
            : handles.bodyMats.normal;
          for (let m = 0; m < handles.bodyMeshes.length; m++) {
            handles.bodyMeshes[m].material = targetBodyMat;
          }
          if (handles.furObjects && handles.furMats) {
            const targetFurMat = hurtNow
              ? handles.furMats.hurt
              : handles.furMats.normal;
            for (let f = 0; f < handles.furObjects.length; f++) {
              const obj = handles.furObjects[f];
              if (obj) obj.material = targetFurMat;
            }
          }
        }

        if (handles.furObjects) {
          const showFur = !mob.isSheared;
          for (let f = 0; f < handles.furObjects.length; f++) {
            const obj = handles.furObjects[f];
            if (obj) obj.visible = showFur;
          }
        }
      }

      const fireGroup = fireGroupsRef.current.get(mob.id);
      if (fireGroup) {
        const showFire = mob.fireTimer > 0 && mob.dyingTimer === 0;
        fireGroup.visible = showFire;
        if (showFire) {
          fireGroup.position.set(mob.x, mob.y, mob.z);
          fireGroup.scale.set(
            def.width * 1.1,
            def.height * 1.15,
            def.width * 1.1,
          );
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
          onBindFire={handleBindFire}
        />
      ))}
    </group>
  );
}
