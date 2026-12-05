import { useRef, useEffect } from "react";
import * as THREE from "three";
import {
  initTerrainSeed,
  BOTTOM_STONE_Y,
  BOTTOM_FLOOR_Y,
} from "../../../utils/terrain";
import { getGlobalBlock } from "../../../store/chunkStore";

import {
  BLOCK_SIZE, // <-- добавить
  IS_MOBILE,
  BLOCK_STONE,
  isTorchBlock,
  isWaterBlock,
  getWaterSurfaceRatio,
} from "../../../utils/constants";
import { soundManager } from "../../../utils/soundManager";
import { mobileControls } from "../../../utils/mobileControls";
import { healthStore } from "../../../store/healthStore";

const PLAYER_HEIGHT_BLOCKS = 1.8;
const PLAYER_RADIUS = 0.28;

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
    };

    window.addEventListener("player-respawn", handleRespawn);
    return () => window.removeEventListener("player-respawn", handleRespawn);
  }, []);

  const isSolidBlockOptimized = (
    worldX: number,
    blockYIndex: number,
    worldZ: number,
  ) => {
    // Невидимые стены по краям мира и снизу
    if (
      worldX < 0 ||
      worldX >= mapSize ||
      worldZ < 0 ||
      worldZ >= mapSize ||
      blockYIndex <= BOTTOM_FLOOR_Y
    ) {
      return true;
    }

    const bType = getGlobalBlock(worldX, blockYIndex, worldZ);
    if (bType === -1) return true;

    return bType !== 0 && !isTorchBlock(bType) && !isWaterBlock(bType);
  };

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
    const startBlockY = getBlockY(playerY + 0.5);
    // Минимальный пол — верхняя грань невидимого дна (BOTTOM_FLOOR_Y = -32 => -48.0)
    let maxGround = BOTTOM_FLOOR_Y * BLOCK_SIZE;

    for (let i = 0; i < gridCount; i++) {
      const gx = gridXs[i];
      const gz = gridZs[i];

      for (let y = startBlockY; y >= BOTTOM_STONE_Y; y--) {
        if (isSolidBlockOptimized(gx, y, gz)) {
          const groundY = y * BLOCK_SIZE;
          if (groundY > maxGround) maxGround = groundY;
          break;
        }
      }
    }
    return maxGround;
  };

  const canFitAt = (posX: number, posY: number, posZ: number) => {
    fillPlayerGrids(posX, posZ);
    const feetYBlock = getBlockY(posY + 0.05);
    const headYBlock = getBlockY(
      posY + PLAYER_HEIGHT_BLOCKS * BLOCK_SIZE - 0.05,
    );

    for (let bY = feetYBlock; bY <= headYBlock; bY++) {
      for (let i = 0; i < gridCount; i++) {
        const gx = gridXs[i];
        const gz = gridZs[i];
        if (isSolidBlockOptimized(gx, bY, gz)) {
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

    for (let bY = lowY; bY <= highY; bY++) {
      for (let i = 0; i < gridCount; i++) {
        const b = getGlobalBlock(gridXs[i], bY, gridZs[i]);
        if (!isWaterBlock(b)) continue;

        const above = getGlobalBlock(gridXs[i], bY + 1, gridZs[i]);
        const surfaceY = isWaterBlock(above)
          ? bY * BLOCK_SIZE
          : (bY - 1 + getWaterSurfaceRatio(b)) * BLOCK_SIZE;

        if (posY < surfaceY - 0.04) {
          inWater = true;
          if (surfaceY > maxSurfaceY) maxSurfaceY = surfaceY;
        }
      }
    }

    return { inWater, maxSurfaceY };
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
    const { inWater, maxSurfaceY } = getWaterSubmersion(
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

    const isJumpPressed = Boolean(keys["Space"] || mobileControls.jump);
    const speed = (inWater ? 6.2 : 11) * dt;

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
      posRef.current.y <= groundBeforeMove + 0.1 && velocityY.current <= 0;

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

    if (forward !== 0 || right !== 0) {
      direction.set(0, 0, 0);
      if (forward !== 0) direction.addScaledVector(frontVector, forward);
      if (right !== 0) direction.addScaledVector(rightVector, right);

      direction.normalize().multiplyScalar(speed);
      const maxStepHeight = 0.5;

      const nextX = posRef.current.x + direction.x;
      if (canFitAt(nextX, posRef.current.y, posRef.current.z)) {
        posRef.current.x = nextX;
      } else if (
        isGrounded &&
        canFitAt(nextX, posRef.current.y + maxStepHeight, posRef.current.z)
      ) {
        posRef.current.x = nextX;
        posRef.current.y += maxStepHeight;
      } else if (
        inWater &&
        isJumpPressed &&
        canFitAt(nextX, posRef.current.y + 0.95, posRef.current.z)
      ) {
        hitClimbableLedge = true;
      }

      const nextZ = posRef.current.z + direction.z;
      if (canFitAt(posRef.current.x, posRef.current.y, nextZ)) {
        posRef.current.z = nextZ;
      } else if (
        isGrounded &&
        canFitAt(posRef.current.x, posRef.current.y + maxStepHeight, nextZ)
      ) {
        posRef.current.z = nextZ;
        posRef.current.y += maxStepHeight;
      } else if (
        inWater &&
        isJumpPressed &&
        canFitAt(posRef.current.x, posRef.current.y + 0.95, nextZ)
      ) {
        hitClimbableLedge = true;
      }
    }

    // Невидимые стены по краям мира (X/Z)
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
      maxSurfaceY - posRef.current.y < 0.75;

    let nextVelocityY = velocityY.current;

    if (inWater && !isShallowWading) {
      // Сопротивление воды гасит скорость падения и вертикальный разгон
      const waterDrag = Math.max(0, 1 - 6.0 * dt);
      nextVelocityY *= waterDrag;

      if (hitClimbableLedge) {
        nextVelocityY = Math.max(nextVelocityY, 9.6);
      } else if (isJumpPressed && posRef.current.y < maxSurfaceY - 0.25) {
        nextVelocityY = Math.min(5.4, nextVelocityY + 24 * dt);
      } else if (nextVelocityY > -4.5) {
        nextVelocityY -= 14 * dt;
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

    // Страховка: не даём упасть ниже невидимого дна мира
    const minWorldY = BOTTOM_FLOOR_Y * BLOCK_SIZE;
    if (nextY < minWorldY) {
      nextY = minWorldY;
      if (nextVelocityY < 0) nextVelocityY = 0;
    }

    velocityY.current = nextVelocityY;
    posRef.current.y = nextY;

    if (inWater) {
      // Вода полностью сбрасывает высоту падения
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

  return { updatePhysics };
}
