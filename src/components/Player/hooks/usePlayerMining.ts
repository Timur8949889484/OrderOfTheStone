import { useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { crackMaterials } from "../../../utils/materials";
import { getGlobalBlock } from "../../../store/chunkStore";
import { inventoryStore } from "../../../store/inventoryStore";
import {
  BLOCK_SIZE,
  IS_MOBILE,
  getBlockBreakTime,
  BLOCK_AIR,
  BLOCK_TORCH,
  BLOCK_TORCH_EAST,
  BLOCK_TORCH_WEST,
  BLOCK_TORCH_SOUTH,
  BLOCK_TORCH_NORTH,
  BLOCK_CRAFTING_TABLE,
  BLOCK_FURNACE,
  BLOCK_FURNACE_NORTH,
  BLOCK_FURNACE_WEST,
  BLOCK_FURNACE_EAST,
  BLOCK_WATER,
  ITEM_BUCKET,
  ITEM_WATER_BUCKET,
  isFurnaceBlock,
  isTorchBlock,
  isPlaceableItem,
  getMiningSpeedMultiplier,
  isWaterBlock,
  isPlantBlock,
  BLOCK_GRASS,
  BLOCK_DIRT,
  BLOCK_FARMLAND,
  BLOCK_FARMLAND_MOIST,
  BLOCK_WHEAT_0,
  ITEM_WHEAT_SEEDS,
  isFarmlandBlock,
  ITEM_BREAD,
  BLOCK_ROSE,
  BLOCK_SHORT_GRASS,
  BLOCK_TALL_GRASS,
  isGlassBlock,
  ITEM_BOW,
  ITEM_ARROW,
} from "../../../utils/constants";
import { bowState, setCameraFov } from "../../../utils/bowState";
import { healthStore } from "../../../store/healthStore";
import { getFurnaceKey } from "../../../store/furnaceStore";
import { mobileControls } from "../../../utils/mobileControls";
import { getWorldConfig } from "../../../utils/worldConfig";
import { soundManager } from "../../../utils/soundManager";
import { gameEvents } from "../../../utils/gameEvents";
import { getItemDef } from "../../../registry/gameRegistry";
import { farmStore } from "../../../store/farmStore";

const MAX_MINING_DISTANCE = 7.5;

const tempVisualTarget = new THREE.Vector3();
const tempRaycaster = new THREE.Raycaster();
const tempNdc = new THREE.Vector2();
const tempRayDir = new THREE.Vector3();
const tempHitNormal = new THREE.Vector3();
const tempBowRight = new THREE.Vector3();
const tempBowUp = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const TORCH_BY_NORMAL: Record<string, number> = {
  "0,1,0": BLOCK_TORCH,
  "1,0,0": BLOCK_TORCH_EAST,
  "-1,0,0": BLOCK_TORCH_WEST,
  "0,0,1": BLOCK_TORCH_SOUTH,
  "0,0,-1": BLOCK_TORCH_NORTH,
};

const H = BLOCK_SIZE / 2;

interface LocalHitbox {
  min: readonly [number, number, number];
  max: readonly [number, number, number];
}

const CUSTOM_HITBOXES: Record<number, LocalHitbox> = {
  [BLOCK_TORCH]: {
    min: [-0.21, -H, -0.21],
    max: [0.21, -H + 0.98, 0.21],
  },
  [BLOCK_TORCH_EAST]: {
    min: [-H, -0.36, -0.21],
    max: [-H + 0.46, 0.6, 0.21],
  },
  [BLOCK_TORCH_WEST]: {
    min: [H - 0.46, -0.36, -0.21],
    max: [H, 0.6, 0.21],
  },
  [BLOCK_TORCH_SOUTH]: {
    min: [-0.21, -0.36, -H],
    max: [0.21, 0.6, -H + 0.46],
  },
  [BLOCK_TORCH_NORTH]: {
    min: [-0.21, -0.36, H - 0.46],
    max: [0.21, 0.6, H],
  },
  [BLOCK_ROSE]: {
    min: [-0.28, -H, -0.28],
    max: [0.28, -H + BLOCK_SIZE * 0.65, 0.28],
  },
  [BLOCK_SHORT_GRASS]: {
    min: [-0.52, -H, -0.52],
    max: [0.52, -H + BLOCK_SIZE * 0.72, 0.52],
  },
  [BLOCK_TALL_GRASS]: {
    min: [-0.55, -H, -0.55],
    max: [0.55, -H + BLOCK_SIZE * 0.95, 0.55],
  },
};

function intersectRayAABB(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  outNormal: THREE.Vector3,
): number | null {
  let tMin = 0;
  let tMax = Infinity;
  let hitAxis = -1;
  let hitSign = 0;

  const checkAxis = (
    o: number,
    d: number,
    bMin: number,
    bMax: number,
    axis: number,
  ): boolean => {
    if (Math.abs(d) < 1e-8) {
      return o >= bMin && o <= bMax;
    }
    const inv = 1 / d;
    let t1 = (bMin - o) * inv;
    let t2 = (bMax - o) * inv;
    let s = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      s = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitAxis = axis;
      hitSign = s;
    }
    if (t2 < tMax) tMax = t2;
    return tMin <= tMax;
  };

  if (
    !checkAxis(origin.x, dir.x, minX, maxX, 0) ||
    !checkAxis(origin.y, dir.y, minY, maxY, 1) ||
    !checkAxis(origin.z, dir.z, minZ, maxZ, 2)
  ) {
    return null;
  }

  if (hitAxis === 0) outNormal.set(hitSign, 0, 0);
  else if (hitAxis === 1) outNormal.set(0, hitSign, 0);
  else if (hitAxis === 2) outNormal.set(0, 0, hitSign);

  return tMin;
}

interface UsePlayerMiningProps {
  camera: THREE.Camera;
  isMiningRef: React.MutableRefObject<boolean>;
  isBuildingRef: React.MutableRefObject<boolean>;
  mineReleaseTimeRef: React.MutableRefObject<number>;
  onBlockBreak?: (x: number, y: number, z: number, blockType?: number) => void;
  onBlockPlace?: (x: number, y: number, z: number, blockType: number) => void;
  onMiningHit?: (
    x: number,
    y: number,
    z: number,
    blockType?: number,
    nx?: number,
    ny?: number,
    nz?: number,
  ) => void;
  posRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
  outlineMeshRef: React.RefObject<THREE.LineSegments | null>;
  onOpenCraftingTable?: () => void;
  onOpenFurnace?: (furnaceKey: string) => void;
}

export function usePlayerMining({
  camera,
  isMiningRef,
  isBuildingRef,
  mineReleaseTimeRef,
  onBlockBreak,
  onBlockPlace,
  onMiningHit,
  posRef,
  outlineMeshRef,
  onOpenCraftingTable,
  onOpenFurnace,
}: UsePlayerMiningProps) {
  const mineProgress = useRef(0);
  const mineTarget = useRef<THREE.Vector3 | null>(null);
  const particleTimer = useRef(0);
  const placeCooldownRef = useRef(0);
  const mineCooldownUntilRef = useRef(0);
  const blockInteractUntilReleaseRef = useRef(false);
  const craftingCooldownUntilRef = useRef(0);
  const recentlyBrokenRef = useRef<Set<string>>(new Set());
  const bowChargeTimeRef = useRef(0);
  const wasDrawingBowRef = useRef(false);

  const getVoxelHit = (
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist: number,
  ) => {
    const { mapSize, minY } = getWorldConfig();
    const bottomFloorY = minY - 1;

    let x = Math.floor(rayOrigin.x / BLOCK_SIZE + 0.5);
    let y = Math.floor(rayOrigin.y / BLOCK_SIZE + 1.0);
    let z = Math.floor(rayOrigin.z / BLOCK_SIZE + 0.5);

    const stepX = Math.sign(rayDir.x),
      stepY = Math.sign(rayDir.y),
      stepZ = Math.sign(rayDir.z);

    const voxelEdgeX =
      stepX > 0 ? (x + 0.5) * BLOCK_SIZE : (x - 0.5) * BLOCK_SIZE;
    const voxelEdgeY = stepY > 0 ? y * BLOCK_SIZE : (y - 1) * BLOCK_SIZE;
    const voxelEdgeZ =
      stepZ > 0 ? (z + 0.5) * BLOCK_SIZE : (z - 0.5) * BLOCK_SIZE;

    let tMaxX = stepX !== 0 ? (voxelEdgeX - rayOrigin.x) / rayDir.x : Infinity;
    let tMaxY = stepY !== 0 ? (voxelEdgeY - rayOrigin.y) / rayDir.y : Infinity;
    let tMaxZ = stepZ !== 0 ? (voxelEdgeZ - rayOrigin.z) / rayDir.z : Infinity;

    const tDeltaX = stepX !== 0 ? BLOCK_SIZE / Math.abs(rayDir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? BLOCK_SIZE / Math.abs(rayDir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? BLOCK_SIZE / Math.abs(rayDir.z) : Infinity;

    let hitDistance = 0;
    const normal = tempHitNormal.set(0, 0, 0);

    for (let i = 0; i < 20; i++) {
      if (hitDistance > maxDist) break;

      if (x < 0 || x >= mapSize || z < 0 || z >= mapSize) {
        return null;
      }

      if (y <= bottomFloorY) {
        return {
          x,
          y,
          z,
          normal,
          distance: hitDistance,
          blockType: 0,
          isUnbreakable: true,
        };
      }

      const bType = getGlobalBlock(x, y, z);
      const isRecentlyBroken = recentlyBrokenRef.current.has(`${x},${y},${z}`);

      if (bType > 0 && !isWaterBlock(bType) && !isRecentlyBroken) {
        const hb = CUSTOM_HITBOXES[bType];
        if (hb) {
          const cx = x * BLOCK_SIZE;
          const cy = (y - 0.5) * BLOCK_SIZE;
          const cz = z * BLOCK_SIZE;
          const customT = intersectRayAABB(
            rayOrigin,
            rayDir,
            cx + hb.min[0],
            cy + hb.min[1],
            cz + hb.min[2],
            cx + hb.max[0],
            cy + hb.max[1],
            cz + hb.max[2],
            normal,
          );
          if (customT !== null && customT <= maxDist) {
            return {
              x,
              y,
              z,
              normal,
              distance: customT,
              blockType: bType,
              isUnbreakable: false,
              hitbox: hb,
            };
          }
        } else {
          return {
            x,
            y,
            z,
            normal,
            distance: hitDistance,
            blockType: bType,
            isUnbreakable: false,
            hitbox: undefined,
          };
        }
      }

      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        hitDistance = tMaxX;
        x += stepX;
        tMaxX += tDeltaX;
        normal.set(-stepX, 0, 0);
      } else if (tMaxY < tMaxZ) {
        hitDistance = tMaxY;
        y += stepY;
        tMaxY += tDeltaY;
        normal.set(0, -stepY, 0);
      } else {
        hitDistance = tMaxZ;
        z += stepZ;
        tMaxZ += tDeltaZ;
        normal.set(0, 0, -stepZ);
      }
    }
    return null;
  };

  const getWaterSourceHit = (
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist: number,
  ) => {
    const { mapSize, minY } = getWorldConfig();
    const bottomFloorY = minY - 1;

    let x = Math.floor(rayOrigin.x / BLOCK_SIZE + 0.5);
    let y = Math.floor(rayOrigin.y / BLOCK_SIZE + 1.0);
    let z = Math.floor(rayOrigin.z / BLOCK_SIZE + 0.5);

    const stepX = Math.sign(rayDir.x),
      stepY = Math.sign(rayDir.y),
      stepZ = Math.sign(rayDir.z);

    const voxelEdgeX =
      stepX > 0 ? (x + 0.5) * BLOCK_SIZE : (x - 0.5) * BLOCK_SIZE;
    const voxelEdgeY = stepY > 0 ? y * BLOCK_SIZE : (y - 1) * BLOCK_SIZE;
    const voxelEdgeZ =
      stepZ > 0 ? (z + 0.5) * BLOCK_SIZE : (z - 0.5) * BLOCK_SIZE;

    let tMaxX = stepX !== 0 ? (voxelEdgeX - rayOrigin.x) / rayDir.x : Infinity;
    let tMaxY = stepY !== 0 ? (voxelEdgeY - rayOrigin.y) / rayDir.y : Infinity;
    let tMaxZ = stepZ !== 0 ? (voxelEdgeZ - rayOrigin.z) / rayDir.z : Infinity;

    const tDeltaX = stepX !== 0 ? BLOCK_SIZE / Math.abs(rayDir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? BLOCK_SIZE / Math.abs(rayDir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? BLOCK_SIZE / Math.abs(rayDir.z) : Infinity;

    let hitDistance = 0;

    for (let i = 0; i < 20; i++) {
      if (hitDistance > maxDist) break;
      if (x < 0 || x >= mapSize || z < 0 || z >= mapSize || y <= bottomFloorY) {
        return null;
      }

      const bType = getGlobalBlock(x, y, z);
      if (bType === BLOCK_WATER) {
        return { x, y, z };
      }
      if (
        bType > 0 &&
        !isWaterBlock(bType) &&
        !isTorchBlock(bType) &&
        !isPlantBlock(bType)
      ) {
        return null;
      }

      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        hitDistance = tMaxX;
        x += stepX;
        tMaxX += tDeltaX;
      } else if (tMaxY < tMaxZ) {
        hitDistance = tMaxY;
        y += stepY;
        tMaxY += tDeltaY;
      } else {
        hitDistance = tMaxZ;
        z += stepZ;
        tMaxZ += tDeltaZ;
      }
    }
    return null;
  };

  const tryScoopWater = (rayDir: THREE.Vector3) => {
    if (blockInteractUntilReleaseRef.current) return false;
    const waterHit = getWaterSourceHit(
      camera.position,
      rayDir,
      MAX_MINING_DISTANCE,
    );
    if (!waterHit || !onBlockPlace) return false;

    onBlockPlace(waterHit.x, waterHit.y, waterHit.z, BLOCK_AIR);
    soundManager.playSplash(0.7);
    const added = inventoryStore.consumeAndReplaceActive(ITEM_WATER_BUCKET);
    if (!added) {
      gameEvents.emit("drop-item", {
        blockType: ITEM_WATER_BUCKET,
        count: 1,
        pickupDelay: 0.3,
        x: posRef.current.x + rayDir.x * 0.25,
        y: posRef.current.y + 1.75,
        z: posRef.current.z + rayDir.z * 0.25,
        vx: rayDir.x * 4.5,
        vy: 2.0,
        vz: rayDir.z * 4.5,
      });
    }
    blockInteractUntilReleaseRef.current = true;
    if (!IS_MOBILE) placeCooldownRef.current = 0.25;
    return true;
  };

  const tryEatBread = () => {
    if (blockInteractUntilReleaseRef.current) return false;
    if (healthStore.isDead || healthStore.hp >= healthStore.maxHp) {
      return false;
    }

    healthStore.heal(6); // +3 сердца
    inventoryStore.consumeActiveItem();
    soundManager.playEat();
    blockInteractUntilReleaseRef.current = true;
    if (!IS_MOBILE) placeCooldownRef.current = 0.25;
    return true;
  };

  const updateMining = (
    dt: number,
    now: number,
    crackGroupRef: RefObject<THREE.Group>,
  ) => {
    if (placeCooldownRef.current > 0) {
      placeCooldownRef.current = Math.max(0, placeCooldownRef.current - dt);
    }

    const rayDir = tempRayDir;
    let shouldCastRay = true;

    const isMiningNow = IS_MOBILE
      ? mobileControls.isMining
      : isMiningRef.current;
    const isBuildingNow = IS_MOBILE
      ? mobileControls.isBuilding
      : isBuildingRef.current;

    if (!isBuildingNow) {
      placeCooldownRef.current = 0;
      blockInteractUntilReleaseRef.current = false;
    }

    const releaseTimeNow = IS_MOBILE
      ? mobileControls.mineReleaseTime
      : mineReleaseTimeRef.current;

    if (IS_MOBILE) {
      if (mobileControls.mineCoords) {
        tempNdc.set(
          (mobileControls.mineCoords.x / window.innerWidth) * 2 - 1,
          -(mobileControls.mineCoords.y / window.innerHeight) * 2 + 1,
        );
        camera.updateMatrixWorld();
        tempRaycaster.setFromCamera(tempNdc, camera);
        rayDir.copy(tempRaycaster.ray.direction);
      } else {
        shouldCastRay = false;
      }
    } else {
      camera.getWorldDirection(rayDir);
    }

    rayDir.normalize();

    const hit = shouldCastRay
      ? getVoxelHit(camera.position, rayDir, MAX_MINING_DISTANCE)
      : null;

    const activeItem = inventoryStore.getActiveItem();
    const isHoldingBow = activeItem?.blockType === ITEM_BOW;
    const isInteractHit = Boolean(
      hit &&
      (hit.blockType === BLOCK_CRAFTING_TABLE || isFurnaceBlock(hit.blockType)),
    );

    if (!isHoldingBow) {
      if (wasDrawingBowRef.current || bowState.isPulling) {
        bowChargeTimeRef.current = 0;
        wasDrawingBowRef.current = false;
        bowState.isPulling = false;
        bowState.pullProgress = 0;
        bowState.pullStage = 0;
      }
      if (camera instanceof THREE.PerspectiveCamera && camera.fov !== 60) {
        const nextFov = THREE.MathUtils.lerp(
          camera.fov,
          60,
          Math.min(1, dt * 16),
        );
        setCameraFov(camera, Math.abs(nextFov - 60) < 0.05 ? 60 : nextFov);
      }
    } else if (!isInteractHit) {
      const drawHeld = IS_MOBILE ? isMiningNow : isBuildingNow;

      if (IS_MOBILE && isBuildingNow) {
        mobileControls.isBuilding = false;
      }

      if (drawHeld && inventoryStore.hasItem(ITEM_ARROW)) {
        bowChargeTimeRef.current = Math.min(1.0, bowChargeTimeRef.current + dt);
        wasDrawingBowRef.current = true;
        bowState.isPulling = true;
        bowState.pullProgress = bowChargeTimeRef.current;
        bowState.pullStage =
          bowChargeTimeRef.current >= 0.72
            ? 3
            : bowChargeTimeRef.current >= 0.35
              ? 2
              : 1;
      } else if (!drawHeld && wasDrawingBowRef.current) {
        const t = bowChargeTimeRef.current;
        const power = Math.min(1, (t * t + t * 2) / 3);
        const isCritical = t >= 0.95;

        if (t >= 0.1 && inventoryStore.consumeItem(ITEM_ARROW, 1)) {
          const speed = (0.18 + Math.pow(power, 1.25) * 0.82) * 84;
          tempBowRight.crossVectors(rayDir, WORLD_UP);
          if (tempBowRight.lengthSq() < 1e-6) {
            tempBowRight.set(1, 0, 0);
          } else {
            tempBowRight.normalize();
          }
          tempBowUp.crossVectors(tempBowRight, rayDir).normalize();

          gameEvents.emit("shoot-arrow", {
            x:
              camera.position.x +
              rayDir.x * 0.18 +
              tempBowRight.x * 0.08 -
              tempBowUp.x * 0.05,
            y:
              camera.position.y +
              rayDir.y * 0.18 +
              tempBowRight.y * 0.08 -
              tempBowUp.y * 0.05,
            z:
              camera.position.z +
              rayDir.z * 0.18 +
              tempBowRight.z * 0.08 -
              tempBowUp.z * 0.05,
            vx: rayDir.x * speed,
            vy: rayDir.y * speed,
            vz: rayDir.z * speed,
            isCritical,
          });

          soundManager.playBowShoot(power);
        }

        bowChargeTimeRef.current = 0;
        wasDrawingBowRef.current = false;
        bowState.isPulling = false;
        bowState.pullProgress = 0;
        bowState.pullStage = 0;
      }

      if (camera instanceof THREE.PerspectiveCamera) {
        const targetFov = bowState.isPulling
          ? 60 - bowState.pullProgress * 9
          : 60;
        const nextFov =
          Math.abs(camera.fov - targetFov) > 0.05
            ? THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 14))
            : targetFov;
        setCameraFov(camera, nextFov);
      }
    }

    if (hit) {
      tempVisualTarget.set(
        hit.x * BLOCK_SIZE,
        (hit.y - 0.5) * BLOCK_SIZE,
        hit.z * BLOCK_SIZE,
      );

      if (outlineMeshRef?.current) {
        outlineMeshRef.current.visible = true;
        if (hit.hitbox) {
          const cx = (hit.hitbox.min[0] + hit.hitbox.max[0]) * 0.5;
          const cy = (hit.hitbox.min[1] + hit.hitbox.max[1]) * 0.5;
          const cz = (hit.hitbox.min[2] + hit.hitbox.max[2]) * 0.5;
          outlineMeshRef.current.position.set(
            tempVisualTarget.x + cx,
            tempVisualTarget.y + cy,
            tempVisualTarget.z + cz,
          );
          outlineMeshRef.current.scale.set(
            (hit.hitbox.max[0] - hit.hitbox.min[0]) / BLOCK_SIZE,
            (hit.hitbox.max[1] - hit.hitbox.min[1]) / BLOCK_SIZE,
            (hit.hitbox.max[2] - hit.hitbox.min[2]) / BLOCK_SIZE,
          );
        } else {
          outlineMeshRef.current.position.copy(tempVisualTarget);
          outlineMeshRef.current.scale.set(1, 1, 1);
        }
      }

      if (isBuildingNow) {
        const canTriggerPlace = IS_MOBILE || placeCooldownRef.current <= 0;

        if (IS_MOBILE) {
          mobileControls.isBuilding = false;
        }

        if (canTriggerPlace) {
          if (hit.blockType === BLOCK_CRAFTING_TABLE) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              blockInteractUntilReleaseRef.current = true;
              if (!IS_MOBILE) isBuildingRef.current = false;
              onOpenCraftingTable?.();
            }
          } else if (isFurnaceBlock(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              blockInteractUntilReleaseRef.current = true;
              if (!IS_MOBILE) isBuildingRef.current = false;
              onOpenFurnace?.(getFurnaceKey(hit.x, hit.y, hit.z));
            }
          } else if (!isHoldingBow) {
            if (activeItem?.blockType === ITEM_BREAD) {
              tryEatBread();
            } else if (activeItem?.blockType === ITEM_BUCKET) {
              tryScoopWater(rayDir);
            } else if (
              activeItem &&
              getItemDef(activeItem.blockType)?.tool?.category === "hoe" &&
              (hit.blockType === BLOCK_GRASS || hit.blockType === BLOCK_DIRT) &&
              !blockInteractUntilReleaseRef.current &&
              onBlockPlace
            ) {
              const aboveHit = getGlobalBlock(hit.x, hit.y + 1, hit.z);
              if (aboveHit === BLOCK_AIR) {
                const tilledType = farmStore.isHydrated(hit.x, hit.y, hit.z)
                  ? BLOCK_FARMLAND_MOIST
                  : BLOCK_FARMLAND;
                onBlockPlace(hit.x, hit.y, hit.z, tilledType);
                farmStore.addFarmland(hit.x, hit.y, hit.z);
                soundManager.playPlace(BLOCK_DIRT);
                blockInteractUntilReleaseRef.current = true;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            } else if (
              activeItem?.blockType === ITEM_WHEAT_SEEDS &&
              isFarmlandBlock(hit.blockType) &&
              hit.normal.y === 1 &&
              !blockInteractUntilReleaseRef.current &&
              onBlockPlace
            ) {
              const aboveHit = getGlobalBlock(hit.x, hit.y + 1, hit.z);
              if (aboveHit === BLOCK_AIR) {
                onBlockPlace(hit.x, hit.y + 1, hit.z, BLOCK_WHEAT_0);
                farmStore.addCrop(hit.x, hit.y + 1, hit.z);
                inventoryStore.consumeActiveItem();
                soundManager.playPlace(BLOCK_GRASS);
                blockInteractUntilReleaseRef.current = true;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            } else {
              const placeX = hit.x + hit.normal.x;
              const placeY = hit.y + hit.normal.y;
              const placeZ = hit.z + hit.normal.z;

              const { mapSize, minY, maxY } = getWorldConfig();
              const canPlaceInsideWorld =
                placeX >= 0 &&
                placeX < mapSize &&
                placeZ >= 0 &&
                placeZ < mapSize &&
                placeY >= minY &&
                placeY <= maxY;

              if (canPlaceInsideWorld) {
                if (
                  activeItem?.blockType === ITEM_WATER_BUCKET &&
                  !blockInteractUntilReleaseRef.current &&
                  onBlockPlace
                ) {
                  const targetBlock = getGlobalBlock(placeX, placeY, placeZ);
                  if (
                    targetBlock === BLOCK_AIR ||
                    isWaterBlock(targetBlock) ||
                    isTorchBlock(targetBlock)
                  ) {
                    if (isTorchBlock(targetBlock)) {
                      gameEvents.emit("block-broken", {
                        x: placeX,
                        y: placeY,
                        z: placeZ,
                        blockType: BLOCK_TORCH,
                      });
                    }
                    onBlockPlace(placeX, placeY, placeZ, BLOCK_WATER);
                    soundManager.playSplash(0.85);
                    inventoryStore.consumeAndReplaceActive(ITEM_BUCKET);
                    blockInteractUntilReleaseRef.current = true;
                    if (!IS_MOBILE) placeCooldownRef.current = 0.25;
                  }
                } else {
                  const pX = posRef.current.x,
                    pY = posRef.current.y,
                    pZ = posRef.current.z;
                  const pxMin = pX - 0.28,
                    pxMax = pX + 0.28;
                  const pyMin = pY,
                    pyMax = pY + 2.7;
                  const pzMin = pZ - 0.28,
                    pzMax = pZ + 0.28;

                  const bx = placeX * BLOCK_SIZE,
                    by = (placeY - 0.5) * BLOCK_SIZE,
                    bz = placeZ * BLOCK_SIZE;
                  const bxMin = bx - 0.75,
                    bxMax = bx + 0.75;
                  const byMin = by - 0.75,
                    byMax = by + 0.75;
                  const bzMin = bz - 0.75,
                    bzMax = bz + 0.75;

                  const isIntersecting =
                    pxMin < bxMax &&
                    pxMax > bxMin &&
                    pyMin < byMax &&
                    pyMax > byMin &&
                    pzMin < bzMax &&
                    pzMax > bzMin;

                  if (
                    activeItem &&
                    activeItem.count > 0 &&
                    isPlaceableItem(activeItem.blockType) &&
                    onBlockPlace
                  ) {
                    if (isTorchBlock(activeItem.blockType)) {
                      const blockToPlace =
                        TORCH_BY_NORMAL[
                          `${hit.normal.x},${hit.normal.y},${hit.normal.z}`
                        ];

                      if (
                        blockToPlace !== undefined &&
                        inventoryStore.canPlaceTorch() &&
                        !isTorchBlock(hit.blockType) &&
                        !isPlantBlock(hit.blockType) &&
                        getGlobalBlock(placeX, placeY, placeZ) === 0
                      ) {
                        onBlockPlace(placeX, placeY, placeZ, blockToPlace);
                        inventoryStore.consumeActiveItem();
                        inventoryStore.startTorchCooldown();
                        blockInteractUntilReleaseRef.current = true;
                      }
                    } else if (!isIntersecting) {
                      let blockToPlace = activeItem.blockType;

                      if (activeItem.blockType === BLOCK_FURNACE) {
                        if (Math.abs(rayDir.x) > Math.abs(rayDir.z)) {
                          blockToPlace =
                            rayDir.x > 0
                              ? BLOCK_FURNACE_WEST
                              : BLOCK_FURNACE_EAST;
                        } else {
                          blockToPlace =
                            rayDir.z > 0 ? BLOCK_FURNACE_NORTH : BLOCK_FURNACE;
                        }
                        craftingCooldownUntilRef.current = now + 350;
                      } else if (
                        activeItem.blockType === BLOCK_CRAFTING_TABLE
                      ) {
                        craftingCooldownUntilRef.current = now + 350;
                      }

                      onBlockPlace(placeX, placeY, placeZ, blockToPlace);
                      blockInteractUntilReleaseRef.current = true;
                      inventoryStore.consumeActiveItem();
                      if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (isMiningNow && !(IS_MOBILE && isHoldingBow)) {
        if (now < mineCooldownUntilRef.current) {
          mineProgress.current = 0;
        } else if (hit.isUnbreakable) {
          mineTarget.current = null;
          mineProgress.current = 0;
          particleTimer.current = 0;
        } else {
          if (
            !mineTarget.current ||
            !mineTarget.current.equals(tempVisualTarget)
          ) {
            mineTarget.current = tempVisualTarget.clone();
            mineProgress.current = 0;
            particleTimer.current = 0.15;
          }

          const heldItemId = inventoryStore.getActiveItem()?.blockType;
          const breakTime = getBlockBreakTime(hit.blockType);
          const speedMult = getMiningSpeedMultiplier(heldItemId, hit.blockType);

          if (breakTime <= 0) {
            mineProgress.current = 1;
          } else {
            mineProgress.current += (dt * speedMult) / breakTime;
            particleTimer.current += dt;

            if (particleTimer.current >= 0.15) {
              if (onMiningHit) {
                onMiningHit(
                  hit.x,
                  hit.y,
                  hit.z,
                  hit.blockType,
                  hit.normal.x,
                  hit.normal.y,
                  hit.normal.z,
                );
              }
              particleTimer.current = 0;
            }
          }

          if (mineProgress.current >= 1) {
            const key = `${hit.x},${hit.y},${hit.z}`;
            recentlyBrokenRef.current.add(key);
            setTimeout(() => recentlyBrokenRef.current.delete(key), 600);

            if (onBlockBreak) onBlockBreak(hit.x, hit.y, hit.z, hit.blockType);

            mineProgress.current = 0;
            particleTimer.current = 0;
            mineTarget.current = null;
            mineCooldownUntilRef.current = now + 140;
          }
        }
      }
    } else {
      if (outlineMeshRef?.current) {
        outlineMeshRef.current.visible = false;
      }
      if (isMiningNow && !(IS_MOBILE && isHoldingBow)) {
        mineTarget.current = null;
        mineProgress.current = 0;
        particleTimer.current = 0;
      }
      if (isBuildingNow && !isHoldingBow) {
        if (shouldCastRay && (IS_MOBILE || placeCooldownRef.current <= 0)) {
          if (activeItem?.blockType === ITEM_BUCKET) {
            tryScoopWater(rayDir);
          } else if (activeItem?.blockType === ITEM_BREAD) {
            tryEatBread();
          }
        }
        if (IS_MOBILE) {
          mobileControls.isBuilding = false;
        }
      }
    }

    if (!isMiningNow) {
      mineCooldownUntilRef.current = 0;
      if (mineProgress.current > 0 && now - releaseTimeNow > 500) {
        mineProgress.current = 0;
        mineTarget.current = null;
      }
    }

    if (crackGroupRef.current) {
      if (
        mineProgress.current > 0 &&
        mineTarget.current &&
        hit &&
        !hit.isUnbreakable &&
        !isTorchBlock(hit.blockType) &&
        !isPlantBlock(hit.blockType)
      ) {
        crackGroupRef.current.visible = true;
        crackGroupRef.current.position.copy(mineTarget.current);

        const stage = Math.min(9, Math.floor(mineProgress.current * 10));
        const activeMaterial = crackMaterials[stage];

        const checkSolid = (x: number, y: number, z: number) => {
          const b = getGlobalBlock(x, y, z);
          return (
            b > 0 &&
            !isWaterBlock(b) &&
            !isTorchBlock(b) &&
            !isPlantBlock(b) &&
            !isGlassBlock(b)
          );
        };

        const neighbors = [
          checkSolid(hit.x + 1, hit.y, hit.z),
          checkSolid(hit.x - 1, hit.y, hit.z),
          checkSolid(hit.x, hit.y + 1, hit.z),
          checkSolid(hit.x, hit.y - 1, hit.z),
          checkSolid(hit.x, hit.y, hit.z + 1),
          checkSolid(hit.x, hit.y, hit.z - 1),
        ];

        crackGroupRef.current.children.forEach((child, idx) => {
          const mesh = child as THREE.Mesh;
          mesh.material = activeMaterial;
          mesh.visible = !neighbors[idx];
        });
      } else {
        crackGroupRef.current.visible = false;
      }
    }
  };

  return { updateMining };
}
