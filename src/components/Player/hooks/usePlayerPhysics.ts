import { useRef, useEffect } from "react";
import * as THREE from "three";
import {
  initTerrainSeed,
  getBottomStoneY,
  getBottomFloorY,
} from "../../../utils/terrain";
import { getGlobalBlock } from "../../../store/chunkStore";

import {
  BLOCK_SIZE,
  IS_MOBILE,
  BLOCK_STONE,
  isSlabBlock,
  isTopSlabBlock,
  isStairBlock,
  getStairFacing,
  isTorchBlock,
  isWaterBlock,
  isLavaBlock,
  getWaterSurfaceRatio,
  isPlantBlock,
  isFenceBlock,
  isFenceGateBlock,
  isOpenFenceGate,
  isChestBlock,
  isDoorBlock,
  getDoorBox,
  isPressurePlateBlock,
  isButtonBlock,
  isTrapdoorBlock,
  getTrapdoorState,
  getTrapdoorBox,
  isLadderBlock,
  isWallBlock,
  isCakeBlock,
  getCakeBites,
  isLeverBlock,
  isBedBlock,
  isFireBlock,
} from "../../../utils/constants";
import { soundManager } from "../../../utils/soundManager";
import { mobileControls } from "../../../utils/mobileControls";
import { healthStore } from "../../../store/healthStore";
import { gameEvents } from "../../../utils/gameEvents";
import { getWaterFlowDirFromReader } from "../../../utils/waterFlowDir";

const PLAYER_HEIGHT_BLOCKS = 1.8;
const PLAYER_RADIUS = 0.28;
const H = BLOCK_SIZE / 2;
const WATER_SWIM_SPEED = 5.0;
const WATER_WADE_SPEED = 6.0;
const WATER_CURRENT_SPEED = 2.8;

const getBlockY = (yCoord: number) => Math.floor(yCoord / BLOCK_SIZE) + 1;

const frontVector = new THREE.Vector3();
const direction = new THREE.Vector3();
const upVector = new THREE.Vector3(0, 1, 0);
const rightVector = new THREE.Vector3();

const GRID_SLOTS = 9;
const gridXs = new Int32Array(GRID_SLOTS);
const gridZs = new Int32Array(GRID_SLOTS);
let gridCount = 0;

interface UsePlayerPhysicsProps {
  posRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
  keysPressed: React.MutableRefObject<{ [key: string]: boolean }>;
  isPaused: boolean;
  mapSize: number;
  chunkSize: number;
  onChunkChange: (chunkX: number, chunkZ: number) => void;
  camera: THREE.Camera;
  worldId?: string | null;
  seed?: string;
}

function getBlockBoxesOverlap(
  gx: number,
  gy: number,
  gz: number,
  bType: number,
  pMinX: number,
  pMinY: number,
  pMinZ: number,
  pMaxX: number,
  pMaxY: number,
  pMaxZ: number,
): boolean {
  if (
    bType === 0 ||
    isTorchBlock(bType) ||
    isWaterBlock(bType) ||
    isPlantBlock(bType) ||
    isOpenFenceGate(bType) ||
    isPressurePlateBlock(bType) ||
    isButtonBlock(bType) ||
    isLadderBlock(bType) ||
    isLeverBlock(bType) ||
    isFireBlock(bType) ||
    isLavaBlock(bType)
  ) {
    return false;
  }

  const x0 = gx * BLOCK_SIZE - H;
  const x1 = x0 + BLOCK_SIZE;
  const z0 = gz * BLOCK_SIZE - H;
  const z1 = z0 + BLOCK_SIZE;
  if (pMaxX <= x0 || pMinX >= x1 || pMaxZ <= z0 || pMinZ >= z1) return false;

  const y0 = (gy - 1) * BLOCK_SIZE;
  const y1 = gy * BLOCK_SIZE;
  const yMid = y0 + H;

  if (isSlabBlock(bType)) {
    return isTopSlabBlock(bType)
      ? pMinY < y1 && pMaxY > yMid
      : pMinY < yMid && pMaxY > y0;
  }
  if (isCakeBlock(bType)) {
    const p = BLOCK_SIZE / 16;
    const cx0 = gx * BLOCK_SIZE - 7 * p + getCakeBites(bType) * 2 * p;
    const cx1 = gx * BLOCK_SIZE + 7 * p;
    const cz0 = gz * BLOCK_SIZE - 7 * p;
    const cz1 = gz * BLOCK_SIZE + 7 * p;
    return (
      pMaxX > cx0 &&
      pMinX < cx1 &&
      pMaxZ > cz0 &&
      pMinZ < cz1 &&
      pMinY < yMid &&
      pMaxY > y0
    );
  }
  if (isFenceBlock(bType) || isFenceGateBlock(bType) || isWallBlock(bType)) {
    // Точная высота 1.5 блока (нельзя перепрыгнуть, но на самом заборе можно прыгать!)
    return pMinY < y1 + H && pMaxY > y0;
  }
  if (isBedBlock(bType)) {
    const bedTop = y0 + (9 * BLOCK_SIZE) / 16;
    return pMinY < bedTop && pMaxY > y0;
  }
  if (isChestBlock(bType)) {
    const chestTop = y1 - (2 * BLOCK_SIZE) / 16;
    return pMinY < chestTop && pMaxY > y0;
  }
  if (isTrapdoorBlock(bType)) {
    const tSt = getTrapdoorState(bType);
    if (tSt?.open) return false;
    const tBox = getTrapdoorBox(bType, BLOCK_SIZE);
    const cy = (gy - 0.5) * BLOCK_SIZE;
    return (
      pMaxX > gx * BLOCK_SIZE + tBox.x0 &&
      pMinX < gx * BLOCK_SIZE + tBox.x1 &&
      pMaxZ > gz * BLOCK_SIZE + tBox.z0 &&
      pMinZ < gz * BLOCK_SIZE + tBox.z1 &&
      pMaxY > cy + tBox.y0 &&
      pMinY < cy + tBox.y1
    );
  }
  if (isDoorBlock(bType)) {
    const dBox = getDoorBox(bType, BLOCK_SIZE);
    return (
      pMaxX > gx * BLOCK_SIZE + dBox.x0 &&
      pMinX < gx * BLOCK_SIZE + dBox.x1 &&
      pMaxZ > gz * BLOCK_SIZE + dBox.z0 &&
      pMinZ < gz * BLOCK_SIZE + dBox.z1 &&
      pMinY < y1 &&
      pMaxY > y0
    );
  }
  if (isStairBlock(bType)) {
    if (pMinY < yMid && pMaxY > y0) return true;
    if (pMinY < y1 && pMaxY > yMid) {
      const cx = x0 + H;
      const cz = z0 + H;
      const sf = getStairFacing(bType);
      if (sf === 0) return pMinZ < cz && pMaxZ > z0;
      if (sf === 1) return pMinZ < z1 && pMaxZ > cz;
      if (sf === 2) return pMinX < x1 && pMaxX > cx;
      if (sf === 3) return pMinX < cx && pMaxX > x0;
    }
    return false;
  }

  return pMinY < y1 && pMaxY > y0;
}

function getBlockTopAtXZ(
  gx: number,
  gy: number,
  gz: number,
  bType: number,
  pMinX: number,
  pMaxX: number,
  pMinZ: number,
  pMaxZ: number,
  maxAllowedTop: number,
): number | null {
  if (
    bType === 0 ||
    isTorchBlock(bType) ||
    isWaterBlock(bType) ||
    isPlantBlock(bType) ||
    isOpenFenceGate(bType) ||
    isPressurePlateBlock(bType) ||
    isButtonBlock(bType) ||
    isLeverBlock(bType) ||
    isFireBlock(bType) ||
    isLavaBlock(bType)
  ) {
    return null;
  }

  const x0 = gx * BLOCK_SIZE - H;
  const x1 = x0 + BLOCK_SIZE;
  const z0 = gz * BLOCK_SIZE - H;
  const z1 = z0 + BLOCK_SIZE;
  if (pMaxX <= x0 || pMinX >= x1 || pMaxZ <= z0 || pMinZ >= z1) return null;

  const y0 = (gy - 1) * BLOCK_SIZE;
  const y1 = gy * BLOCK_SIZE;
  const yMid = y0 + H;

  if (isSlabBlock(bType)) {
    const sTop = isTopSlabBlock(bType) ? y1 : yMid;
    return sTop <= maxAllowedTop ? sTop : null;
  }
  if (isCakeBlock(bType)) {
    const p = BLOCK_SIZE / 16;
    const cx0 = gx * BLOCK_SIZE - 7 * p + getCakeBites(bType) * 2 * p;
    const cx1 = gx * BLOCK_SIZE + 7 * p;
    const cz0 = gz * BLOCK_SIZE - 7 * p;
    const cz1 = gz * BLOCK_SIZE + 7 * p;
    if (pMaxX <= cx0 || pMinX >= cx1 || pMaxZ <= cz0 || pMinZ >= cz1) {
      return null;
    }
    return yMid <= maxAllowedTop ? yMid : null;
  }
  if (isFenceBlock(bType) || isFenceGateBlock(bType) || isWallBlock(bType)) {
    const fTop = y1 + H;
    return fTop <= maxAllowedTop ? fTop : null;
  }
  if (isBedBlock(bType)) {
    const bedTop = y0 + (9 * BLOCK_SIZE) / 16;
    return bedTop <= maxAllowedTop ? bedTop : null;
  }
  if (isChestBlock(bType)) {
    const chestTop = y1 - (2 * BLOCK_SIZE) / 16;
    return chestTop <= maxAllowedTop ? chestTop : null;
  }
  if (isTrapdoorBlock(bType)) {
    const tSt = getTrapdoorState(bType);
    if (tSt?.open) return null;
    const tBox = getTrapdoorBox(bType, BLOCK_SIZE);
    if (
      pMaxX <= gx * BLOCK_SIZE + tBox.x0 ||
      pMinX >= gx * BLOCK_SIZE + tBox.x1 ||
      pMaxZ <= gz * BLOCK_SIZE + tBox.z0 ||
      pMinZ >= gz * BLOCK_SIZE + tBox.z1
    ) {
      return null;
    }
    const topY = (gy - 0.5) * BLOCK_SIZE + tBox.y1;
    return topY <= maxAllowedTop ? topY : null;
  }
  if (isDoorBlock(bType)) {
    const dBox = getDoorBox(bType, BLOCK_SIZE);
    if (
      pMaxX <= gx * BLOCK_SIZE + dBox.x0 ||
      pMinX >= gx * BLOCK_SIZE + dBox.x1 ||
      pMaxZ <= gz * BLOCK_SIZE + dBox.z0 ||
      pMinZ >= gz * BLOCK_SIZE + dBox.z1
    ) {
      return null;
    }
    return y1 <= maxAllowedTop ? y1 : null;
  }
  if (isStairBlock(bType)) {
    const cx = x0 + H;
    const cz = z0 + H;
    const sf = getStairFacing(bType);
    const hitsUpper =
      (sf === 0 && pMinZ < cz && pMaxZ > z0) ||
      (sf === 1 && pMinZ < z1 && pMaxZ > cz) ||
      (sf === 2 && pMinX < x1 && pMaxX > cx) ||
      (sf === 3 && pMinX < cx && pMaxX > x0);
    if (hitsUpper && y1 <= maxAllowedTop) return y1;
    if (yMid <= maxAllowedTop) return yMid;
    return null;
  }

  return y1 <= maxAllowedTop ? y1 : y0 > maxAllowedTop ? null : null;
}

export function usePlayerPhysics({
  posRef,
  keysPressed,
  isPaused,
  mapSize,
  chunkSize,
  onChunkChange,
  camera,
  worldId,
  seed,
}: UsePlayerPhysicsProps) {
  const velocityY = useRef(0);
  const lastChunk = useRef<{ x: number; z: number } | null>(null);
  const stepDistanceRef = useRef(0);
  const wasGroundedRef = useRef(true);
  const wasInWaterRef = useRef(false);
  const swimDistanceRef = useRef(0);
  const fallStartYRef = useRef<number | null>(null);
  const isFirstLandingRef = useRef(true);
  const stepSmoothOffset = useRef(0);
  const fireBurnTimerRef = useRef(0);
  const fireDamageCooldownRef = useRef(0);
  const lavaDamageCooldownRef = useRef(0);
  const wasBurningRef = useRef(false);

  useEffect(() => {
    if (seed) {
      initTerrainSeed(seed);
    }
  }, [seed]);

  useEffect(() => {
    if (worldId) {
      velocityY.current = 0;
      const startChunkX = Math.floor(
        posRef.current.x / (chunkSize * BLOCK_SIZE),
      );
      const startChunkZ = Math.floor(
        posRef.current.z / (chunkSize * BLOCK_SIZE),
      );
      lastChunk.current = { x: startChunkX, z: startChunkZ };
      wasInWaterRef.current = false;
      swimDistanceRef.current = 0;
      fallStartYRef.current = null;
      isFirstLandingRef.current = true;
      stepSmoothOffset.current = 0;
      fireBurnTimerRef.current = 0;
      fireDamageCooldownRef.current = 0;
      lavaDamageCooldownRef.current = 0;
      if (wasBurningRef.current) {
        wasBurningRef.current = false;
        gameEvents.emit("player-burning-change", { burning: false });
      }
    }
  }, [worldId, chunkSize, posRef]);

  useEffect(() => {
    const handleRespawn = () => {
      velocityY.current = 0;
      fallStartYRef.current = null;
      isFirstLandingRef.current = true;
      wasGroundedRef.current = true;
      wasInWaterRef.current = false;
      swimDistanceRef.current = 0;
      stepSmoothOffset.current = 0;
      fireBurnTimerRef.current = 0;
      fireDamageCooldownRef.current = 0;
      lavaDamageCooldownRef.current = 0;
      if (wasBurningRef.current) {
        wasBurningRef.current = false;
        gameEvents.emit("player-burning-change", { burning: false });
      }
    };

    window.addEventListener("player-respawn", handleRespawn);
    return () => window.removeEventListener("player-respawn", handleRespawn);
  }, []);

  const fillPlayerGrids = (posX: number, posZ: number) => {
    gridCount = 0;
    const r = PLAYER_RADIUS;
    const minX = Math.round((posX - r) / BLOCK_SIZE);
    const maxX = Math.round((posX + r) / BLOCK_SIZE);
    const minZ = Math.round((posZ - r) / BLOCK_SIZE);
    const maxZ = Math.round((posZ + r) / BLOCK_SIZE);

    for (let x = minX; x <= maxX; x++) {
      for (let z = minZ; z <= maxZ; z++) {
        if (gridCount < GRID_SLOTS) {
          gridXs[gridCount] = x;
          gridZs[gridCount] = z;
          gridCount++;
        }
      }
    }
  };

  const getGroundYAt = (posX: number, posZ: number, playerY: number) => {
    fillPlayerGrids(posX, posZ);
    const r = PLAYER_RADIUS;
    const pMinX = posX - r;
    const pMaxX = posX + r;
    const pMinZ = posZ - r;
    const pMaxZ = posZ + r;

    const maxAllowedTop = playerY + 0.25;
    const startBlockY = getBlockY(maxAllowedTop) + 1;
    let maxGround = getBottomFloorY() * BLOCK_SIZE;
    const minStoneY = getBottomStoneY();

    for (let i = 0; i < gridCount; i++) {
      const gx = gridXs[i];
      const gz = gridZs[i];
      if (gx < 0 || gx >= mapSize || gz < 0 || gz >= mapSize) continue;

      for (let y = startBlockY; y >= minStoneY; y--) {
        const bType = getGlobalBlock(gx, y, gz);
        if (bType === -1) {
          const wallTop = y * BLOCK_SIZE;
          if (wallTop <= maxAllowedTop && wallTop > maxGround) {
            maxGround = wallTop;
          }
          break;
        }
        const top = getBlockTopAtXZ(
          gx,
          y,
          gz,
          bType,
          pMinX,
          pMaxX,
          pMinZ,
          pMaxZ,
          maxAllowedTop,
        );
        if (top !== null) {
          if (top > maxGround) maxGround = top;
          break;
        }
      }
    }
    return maxGround;
  };

  const canFitAt = (posX: number, posY: number, posZ: number) => {
    fillPlayerGrids(posX, posZ);
    const r = PLAYER_RADIUS;
    const pMinX = posX - r;
    const pMaxX = posX + r;
    const pMinZ = posZ - r;
    const pMaxZ = posZ + r;
    const pMinY = posY + 0.01;
    const pMaxY = posY + PLAYER_HEIGHT_BLOCKS * BLOCK_SIZE - 0.01;

    const bottomFloorY = getBottomFloorY();
    const feetYBlock = getBlockY(pMinY) - 1;
    const headYBlock = getBlockY(pMaxY);

    for (let bY = feetYBlock; bY <= headYBlock; bY++) {
      if (bY <= bottomFloorY) return false;
      for (let i = 0; i < gridCount; i++) {
        const gx = gridXs[i];
        const gz = gridZs[i];
        if (gx < 0 || gx >= mapSize || gz < 0 || gz >= mapSize) return false;

        const bType = getGlobalBlock(gx, bY, gz);
        if (bType === -1) return false;
        if (
          getBlockBoxesOverlap(
            gx,
            bY,
            gz,
            bType,
            pMinX,
            pMinY,
            pMinZ,
            pMaxX,
            pMaxY,
            pMaxZ,
          )
        ) {
          return false;
        }
      }
    }
    return true;
  };

  const getWaterSubmersion = (posX: number, posY: number, posZ: number) => {
    fillPlayerGrids(posX, posZ);
    const lowY = getBlockY(posY + 0.05);
    const highY = getBlockY(posY + PLAYER_HEIGHT_BLOCKS * BLOCK_SIZE - 0.15);

    let inWater = false;
    let maxSurfaceY = -Infinity;
    let flowSumX = 0;
    let flowSumZ = 0;

    for (let bY = lowY; bY <= highY; bY++) {
      for (let i = 0; i < gridCount; i++) {
        const gx = gridXs[i];
        const gz = gridZs[i];
        const b = getGlobalBlock(gx, bY, gz);
        if (!isWaterBlock(b)) continue;

        const above = getGlobalBlock(gx, bY + 1, gz);
        const surfaceY = isWaterBlock(above)
          ? bY * BLOCK_SIZE
          : (bY - 1 + getWaterSurfaceRatio(b)) * BLOCK_SIZE;

        if (posY < surfaceY - 0.04) {
          inWater = true;
          if (surfaceY > maxSurfaceY) maxSurfaceY = surfaceY;
          const { fx, fz } = getWaterFlowDirFromReader(
            gx,
            bY,
            gz,
            b,
            getGlobalBlock,
          );
          flowSumX += fx;
          flowSumZ += fz;
        }
      }
    }

    const flowLen = Math.hypot(flowSumX, flowSumZ);
    const flowX = flowLen > 0.001 ? flowSumX / flowLen : 0;
    const flowZ = flowLen > 0.001 ? flowSumZ / flowLen : 0;

    return { inWater, maxSurfaceY, flowX, flowZ };
  };

  const getBlockUnderFeet = () => {
    const gy = getBlockY(posRef.current.y - 0.1);
    const centerGx = Math.round(posRef.current.x / BLOCK_SIZE);
    const centerGz = Math.round(posRef.current.z / BLOCK_SIZE);
    const centerBlock = getGlobalBlock(centerGx, gy, centerGz);
    if (centerBlock > 0) return centerBlock;

    for (let i = 0; i < gridCount; i++) {
      const b = getGlobalBlock(gridXs[i], gy, gridZs[i]);
      if (b > 0) return b;
    }
    return BLOCK_STONE;
  };

  const updatePhysics = (dt: number) => {
    if (isPaused) return;
    healthStore.tickRegen();
    const keys = keysPressed.current;
    const { inWater, maxSurfaceY, flowX, flowZ } = getWaterSubmersion(
      posRef.current.x,
      posRef.current.y,
      posRef.current.z,
    );

    if (!wasInWaterRef.current && inWater) {
      const splashStrength = Math.max(0.55, Math.abs(velocityY.current) / 14);
      soundManager.playSplash(splashStrength);
      swimDistanceRef.current = 0;
    }
    wasInWaterRef.current = inWater;

    fillPlayerGrids(posRef.current.x, posRef.current.z);
    const burnLowY = getBlockY(posRef.current.y + 0.05);
    const burnHighY = getBlockY(
      posRef.current.y + PLAYER_HEIGHT_BLOCKS * BLOCK_SIZE - 0.15,
    );
    let inFire = false;
    let inLava = false;
    for (let bY = burnLowY; bY <= burnHighY; bY++) {
      for (let i = 0; i < gridCount; i++) {
        const b = getGlobalBlock(gridXs[i], bY, gridZs[i]);
        if (isFireBlock(b)) inFire = true;
        if (isLavaBlock(b)) inLava = true;
      }
    }

    if (inWater && !inLava) {
      fireBurnTimerRef.current = 0;
      fireDamageCooldownRef.current = 0;
      lavaDamageCooldownRef.current = 0;
    } else {
      if (inLava) {
        fireBurnTimerRef.current = 4.0;
        lavaDamageCooldownRef.current -= dt;
        if (lavaDamageCooldownRef.current <= 0) {
          lavaDamageCooldownRef.current = 0.5;
          healthStore.takeDamage(4);
        }
      } else {
        lavaDamageCooldownRef.current = 0;
        if (inFire) {
          fireBurnTimerRef.current = 2.5;
        } else if (fireBurnTimerRef.current > 0) {
          fireBurnTimerRef.current = Math.max(0, fireBurnTimerRef.current - dt);
        }
      }

      if (!inLava && fireBurnTimerRef.current > 0) {
        fireDamageCooldownRef.current -= dt;
        if (fireDamageCooldownRef.current <= 0) {
          fireDamageCooldownRef.current = 0.7;
          healthStore.takeDamage(1);
        }
      }
    }

    const isBurningNow = fireBurnTimerRef.current > 0;
    if (isBurningNow !== wasBurningRef.current) {
      wasBurningRef.current = isBurningNow;
      gameEvents.emit("player-burning-change", { burning: isBurningNow });
    }

    const isJumpPressed = Boolean(keys["Space"] || mobileControls.jump);

    camera.getWorldDirection(frontVector);
    frontVector.y = 0;
    frontVector.normalize();

    rightVector.crossVectors(frontVector, upVector).normalize();

    const groundBeforeMove = getGroundYAt(
      posRef.current.x,
      posRef.current.z,
      posRef.current.y,
    );
    const isGrounded =
      posRef.current.y <= groundBeforeMove + 0.08 && velocityY.current <= 0;
    const isWadingNow =
      inWater &&
      posRef.current.y <= groundBeforeMove + 0.1 &&
      maxSurfaceY - posRef.current.y < 1.1;
    const speed =
      (inLava
        ? 4.2
        : inWater
          ? isWadingNow
            ? WATER_WADE_SPEED
            : WATER_SWIM_SPEED
          : 11) * dt;

    let forward = 0;
    let right = 0;

    if (IS_MOBILE) {
      forward = mobileControls.forward;
      right = mobileControls.right;
    } else {
      if (keys["KeyW"]) forward += 1;
      if (keys["KeyS"]) forward -= 1;
      if (keys["KeyA"]) right -= 1;
      if (keys["KeyD"]) right += 1;
    }

    const prevX = posRef.current.x;
    const prevZ = posRef.current.z;
    let hitClimbableLedge = false;

    const isMoving = forward !== 0 || right !== 0;
    let moveX = 0;
    let moveZ = 0;

    if (isMoving) {
      direction.set(0, 0, 0);
      if (forward !== 0) direction.addScaledVector(frontVector, forward);
      if (right !== 0) direction.addScaledVector(rightVector, right);
      direction.normalize().multiplyScalar(speed);
      moveX += direction.x;
      moveZ += direction.z;
    }

    if (inWater && (flowX !== 0 || flowZ !== 0)) {
      moveX += flowX * WATER_CURRENT_SPEED * dt;
      moveZ += flowZ * WATER_CURRENT_SPEED * dt;
    }

    if (moveX !== 0 || moveZ !== 0) {
      const maxStepHeight = 0.78;

      const tryAxis = (nextX: number, nextZ: number) => {
        if (canFitAt(nextX, posRef.current.y, nextZ)) {
          return { ok: true, stepY: 0 };
        }
        if (
          isMoving &&
          isGrounded &&
          canFitAt(nextX, posRef.current.y + maxStepHeight, nextZ)
        ) {
          const targetTop = getGroundYAt(
            nextX,
            nextZ,
            posRef.current.y + maxStepHeight - 0.25,
          );
          const exactStep = targetTop - posRef.current.y;
          const stepY =
            exactStep > 0.02 && exactStep <= maxStepHeight
              ? exactStep
              : maxStepHeight;
          return { ok: true, stepY };
        }
        if (
          isMoving &&
          inWater &&
          isJumpPressed &&
          canFitAt(nextX, posRef.current.y + BLOCK_SIZE + 0.05, nextZ)
        ) {
          hitClimbableLedge = true;
        }
        return { ok: false, stepY: 0 };
      };

      if (moveX !== 0) {
        const resX = tryAxis(posRef.current.x + moveX, posRef.current.z);
        if (resX.ok) {
          posRef.current.x += moveX;
          if (resX.stepY > 0) {
            posRef.current.y += resX.stepY;
            stepSmoothOffset.current -= resX.stepY;
          }
        }
      }

      if (moveZ !== 0) {
        const resZ = tryAxis(posRef.current.x, posRef.current.z + moveZ);
        if (resZ.ok) {
          posRef.current.z += moveZ;
          if (resZ.stepY > 0) {
            posRef.current.y += resZ.stepY;
            stepSmoothOffset.current -= resZ.stepY;
          }
        }
      }
    }
    const minBoundary = -0.75 + PLAYER_RADIUS;
    const maxBoundary = mapSize * BLOCK_SIZE - 0.75 - PLAYER_RADIUS;

    if (posRef.current.x < minBoundary) posRef.current.x = minBoundary;
    if (posRef.current.x > maxBoundary) posRef.current.x = maxBoundary;
    if (posRef.current.z < minBoundary) posRef.current.z = minBoundary;
    if (posRef.current.z > maxBoundary) posRef.current.z = maxBoundary;

    if (isGrounded && !inWater) {
      const movedDist = Math.hypot(
        posRef.current.x - prevX,
        posRef.current.z - prevZ,
      );
      if (movedDist > 0.001) {
        stepDistanceRef.current += movedDist;
        if (stepDistanceRef.current >= 3.0) {
          stepDistanceRef.current = 0;
          soundManager.playStep(getBlockUnderFeet());
        }
      }
    }

    const groundAfterMove = getGroundYAt(
      posRef.current.x,
      posRef.current.z,
      posRef.current.y,
    );
    const isShallowWading =
      inWater &&
      posRef.current.y <= groundAfterMove + 0.1 &&
      maxSurfaceY - posRef.current.y < 1.1;

    const ladGx = Math.round(posRef.current.x / BLOCK_SIZE);
    const ladGz = Math.round(posRef.current.z / BLOCK_SIZE);
    const isOnLadder =
      isLadderBlock(
        getGlobalBlock(ladGx, getBlockY(posRef.current.y + 0.15), ladGz),
      ) ||
      isLadderBlock(
        getGlobalBlock(ladGx, getBlockY(posRef.current.y + 1.2), ladGz),
      );

    let nextVelocityY = velocityY.current;

    if (isOnLadder) {
      fallStartYRef.current = posRef.current.y;
      if (isJumpPressed || forward > 0) {
        nextVelocityY = 6.5;
      } else if (keys["ShiftLeft"] || keys["ShiftRight"]) {
        nextVelocityY = 0;
      } else {
        nextVelocityY = -4.0;
      }
    } else if (inLava) {
      const lavaDrag = Math.max(0, 1 - 8.5 * dt);
      nextVelocityY *= lavaDrag;
      if (isJumpPressed) {
        nextVelocityY = Math.min(3.8, nextVelocityY + 18 * dt);
      } else if (nextVelocityY > -2.5) {
        nextVelocityY -= 10 * dt;
      }
      fallStartYRef.current = posRef.current.y;
    } else if (inWater && !isShallowWading) {
      if (hitClimbableLedge) {
        nextVelocityY = Math.max(nextVelocityY, 15.0);
      } else if (nextVelocityY > 6.5) {
        // Не гасим уже запущенный прыжок из мелкой/текущей воды
        nextVelocityY -= 65 * dt;
      } else {
        const waterDrag = Math.max(0, 1 - 6.0 * dt);
        nextVelocityY *= waterDrag;

        if (isJumpPressed && posRef.current.y < maxSurfaceY - 0.25) {
          nextVelocityY = Math.min(5.4, nextVelocityY + 24 * dt);
        } else if (nextVelocityY > -4.5) {
          nextVelocityY -= 14 * dt;
        }
      }
    } else {
      nextVelocityY -= 65 * dt;
      if (nextVelocityY < -50) nextVelocityY = -50;
    }

    let nextY = posRef.current.y + nextVelocityY * dt;

    const impactVelocity = nextVelocityY;
    const landedOnGround =
      nextVelocityY <= 0 && nextY <= groundAfterMove + 0.05;
    let jumpedThisFrame = false;

    if (landedOnGround) {
      nextY = groundAfterMove;
      nextVelocityY = 0;

      if (!inWater) {
        if (!wasGroundedRef.current) {
          let tookFallDamage = false;

          if (isFirstLandingRef.current) {
            isFirstLandingRef.current = false;
          } else if (fallStartYRef.current !== null) {
            const fallenBlocks =
              (fallStartYRef.current - groundAfterMove) / BLOCK_SIZE;
            const damage = Math.floor(fallenBlocks - 3);
            if (damage > 0 && healthStore.takeDamage(damage)) {
              soundManager.playHurt();
              tookFallDamage = true;
            }
          }

          if (!tookFallDamage && impactVelocity < -6) {
            soundManager.playLand(getBlockUnderFeet());
          }
          stepDistanceRef.current = 0;
        }
        fallStartYRef.current = groundAfterMove;
      }

      if ((!inWater || isShallowWading) && isJumpPressed) {
        soundManager.playJump(getBlockUnderFeet());
        nextVelocityY = 15;
        nextY += 0.05;
        jumpedThisFrame = true;
      }
    } else if (
      nextVelocityY > 0 &&
      !canFitAt(posRef.current.x, nextY, posRef.current.z)
    ) {
      nextY = posRef.current.y;
      nextVelocityY = 0;
    }

    const minWorldY = getBottomFloorY() * BLOCK_SIZE;
    if (nextY < minWorldY) {
      nextY = minWorldY;
      if (nextVelocityY < 0) nextVelocityY = 0;
    }

    velocityY.current = nextVelocityY;
    posRef.current.y = nextY;

    if (inWater) {
      fallStartYRef.current = posRef.current.y;
      isFirstLandingRef.current = false;

      const movedInWater = Math.hypot(
        posRef.current.x - prevX,
        posRef.current.z - prevZ,
      );
      if (movedInWater > 0.001) {
        swimDistanceRef.current += movedInWater;
        if (swimDistanceRef.current >= 3.6) {
          swimDistanceRef.current = 0;
          soundManager.playSwim();
        }
      }
    } else if (!landedOnGround) {
      if (
        fallStartYRef.current === null ||
        posRef.current.y > fallStartYRef.current
      ) {
        fallStartYRef.current = posRef.current.y;
      }
    }

    if (Math.abs(stepSmoothOffset.current) > 0.001) {
      stepSmoothOffset.current = THREE.MathUtils.lerp(
        stepSmoothOffset.current,
        0,
        Math.min(1, dt * 22),
      );
    } else {
      stepSmoothOffset.current = 0;
    }

    wasGroundedRef.current = landedOnGround && !jumpedThisFrame;

    const currentChunkX = Math.floor(
      posRef.current.x / (chunkSize * BLOCK_SIZE),
    );
    const currentChunkZ = Math.floor(
      posRef.current.z / (chunkSize * BLOCK_SIZE),
    );

    if (!lastChunk.current) {
      lastChunk.current = { x: currentChunkX, z: currentChunkZ };
    } else if (
      currentChunkX !== lastChunk.current.x ||
      currentChunkZ !== lastChunk.current.z
    ) {
      lastChunk.current = { x: currentChunkX, z: currentChunkZ };
      onChunkChange(currentChunkX, currentChunkZ);
    }
  };
  return { updatePhysics, stepSmoothOffset };
}
