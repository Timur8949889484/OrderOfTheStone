import { useRef, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  getDroppedItemMaterials,
  getDroppedItemGeometry,
} from "../../utils/materials";
import { getGlobalBlock } from "../../store/chunkStore";
import { blockStore } from "../../store/blockStore";
import { inventoryStore } from "../../store/inventoryStore";
import type { WorldItem } from "./types";
import {
  BLOCK_SIZE,
  BLOCK_AIR,
  BLOCK_WATER,
  BLOCK_WATER_FLOW_1,
  BLOCK_WATER_FLOW_7,
  BLOCK_WATER_FALL,
  isTorchBlock,
  isWaterBlock,
  getWaterSurfaceRatio,
  isPlantBlock,
} from "../../utils/constants";
import { getWorldConfig } from "../../utils/worldConfig";
import { soundManager } from "../../utils/soundManager";

const HOVER_HEIGHT = 0.35;
const MAGNET_RADIUS = 3.5;
const PICKUP_RADIUS = 0.8;
const ITEM_DESPAWN_SECONDS = 30;

interface DroppedItemProps {
  item: WorldItem;
  onDespawn: (id: number) => void;
  isPaused: boolean;
  playerPosRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
}

const checkSolid = (wx: number, wy: number, wz: number) => {
  const gx = Math.round(wx / BLOCK_SIZE);
  const gy = Math.floor(wy / BLOCK_SIZE) + 1;
  const gz = Math.round(wz / BLOCK_SIZE);

  const { mapSize, minY } = getWorldConfig();
  if (gx < 0 || gx >= mapSize || gz < 0 || gz >= mapSize || gy <= minY - 1) {
    return true;
  }

  const b = getGlobalBlock(gx, gy, gz);
  return (
    b !== 0 &&
    !isTorchBlock(b) &&
    !isWaterBlock(b) &&
    !isPlantBlock(b) &&
    !blockStore.isBlockBroken(gx, gy, gz)
  );
};

const getWaterCell = (wx: number, wy: number, wz: number) => {
  const gx = Math.round(wx / BLOCK_SIZE);
  const gy = Math.floor(wy / BLOCK_SIZE) + 1;
  const gz = Math.round(wz / BLOCK_SIZE);
  const b = getGlobalBlock(gx, gy, gz);
  return { gx, gy, gz, blockType: b };
};

const HORIZONTAL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const getWaterFlowDirection = (
  gx: number,
  gy: number,
  gz: number,
  blockType: number,
) => {
  let fx = 0;
  let fz = 0;

  if (blockType === BLOCK_WATER) {
    for (const [dx, dz] of HORIZONTAL_DIRS) {
      const nb = getGlobalBlock(gx + dx, gy, gz + dz);
      if (
        (nb >= BLOCK_WATER_FLOW_1 && nb <= BLOCK_WATER_FLOW_7) ||
        nb === BLOCK_WATER_FALL
      ) {
        fx += dx;
        fz += dz;
      }
    }
  } else if (blockType === BLOCK_WATER_FALL) {
    for (const [dx, dz] of HORIZONTAL_DIRS) {
      const nb = getGlobalBlock(gx + dx, gy, gz + dz);
      if (nb >= BLOCK_WATER_FLOW_1 && nb <= BLOCK_WATER_FLOW_7) {
        fx += dx;
        fz += dz;
      } else if (nb === BLOCK_AIR) {
        fx += dx * 0.5;
        fz += dz * 0.5;
      }
    }
  } else if (
    blockType >= BLOCK_WATER_FLOW_1 &&
    blockType <= BLOCK_WATER_FLOW_7
  ) {
    const myLevel = blockType - BLOCK_WATER;
    for (const [dx, dz] of HORIZONTAL_DIRS) {
      const nb = getGlobalBlock(gx + dx, gy, gz + dz);
      if (nb === BLOCK_WATER_FALL) {
        fx += dx * 1.5;
        fz += dz * 1.5;
      } else if (nb === BLOCK_WATER) {
        fx -= dx;
        fz -= dz;
      } else if (nb >= BLOCK_WATER_FLOW_1 && nb <= BLOCK_WATER_FLOW_7) {
        const nbLevel = nb - BLOCK_WATER;
        if (nbLevel > myLevel) {
          fx += dx;
          fz += dz;
        } else if (nbLevel < myLevel) {
          fx -= dx;
          fz -= dz;
        }
      } else if (nb === BLOCK_AIR) {
        const nbBelow = getGlobalBlock(gx + dx, gy - 1, gz + dz);
        if (nbBelow === BLOCK_AIR || isWaterBlock(nbBelow)) {
          fx += dx;
          fz += dz;
        }
      }
    }
  }

  const len = Math.hypot(fx, fz);
  if (len > 0.001) {
    fx /= len;
    fz /= len;
  }
  return { fx, fz };
};

export function DroppedItem({
  item,
  onDespawn,
  isPaused,
  playerPosRef,
}: DroppedItemProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materials = useMemo(
    () => getDroppedItemMaterials(item.blockType),
    [item.blockType],
  );
  const [geoVersion, setGeoVersion] = useState(0);
  const geometry = useMemo(() => {
    void geoVersion;
    return getDroppedItemGeometry(item.blockType, () =>
      setGeoVersion((v) => v + 1),
    );
  }, [item.blockType, geoVersion]);
  const physics = useRef({ ...item });
  const ageRef = useRef(0);
  const isDespawningRef = useRef(false);
  const tempVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    if (isPaused || isDespawningRef.current) return;

    const mesh = meshRef.current;
    if (!mesh) return;

    const current = physics.current;
    const dt = Math.min(delta, 0.05);
    ageRef.current += dt;

    if (ageRef.current >= ITEM_DESPAWN_SECONDS) {
      isDespawningRef.current = true;
      onDespawn(item.id);
      return;
    }

    const pickupDelay = current.pickupDelay ?? 0.5;
    const canBePickedUp = ageRef.current > pickupDelay;

    const isMagnetizedNow =
      canBePickedUp &&
      Math.pow(playerPosRef.current.x - current.x, 2) +
        Math.pow(playerPosRef.current.y + 0.75 - current.y, 2) +
        Math.pow(playerPosRef.current.z - current.z, 2) <
        MAGNET_RADIUS * MAGNET_RADIUS;

    current.rotationY += isMagnetizedNow ? 6.0 * dt : 2.0 * dt;

    let isMagnetized = false;

    if (canBePickedUp) {
      const playerY = playerPosRef.current.y + 1.2;

      const dx = playerPosRef.current.x - current.x;
      const dy = playerY - current.y;
      const dz = playerPosRef.current.z - current.z;

      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq < PICKUP_RADIUS * PICKUP_RADIUS) {
        const dropCount = current.count ?? 1;
        const remaining = inventoryStore.addItem(current.blockType, dropCount);
        if (remaining === 0) {
          isDespawningRef.current = true;
          soundManager.playPickup();
          onDespawn(item.id);
          return;
        } else {
          current.count = remaining;
          current.isGrounded = false;
          current.vy = 2.0;
          current.vx = (Math.random() - 0.5) * 2;
          current.vz = (Math.random() - 0.5) * 2;
        }
      } else if (distSq < MAGNET_RADIUS * MAGNET_RADIUS) {
        isMagnetized = true;
        current.isGrounded = false;

        tempVec
          .set(dx, dy, dz)
          .normalize()
          .multiplyScalar(55.0 * dt);
        current.vx += tempVec.x;
        current.vy += tempVec.y;
        current.vz += tempVec.z;

        if (current.vy < 0) {
          const bottomY = current.y + current.vy * dt - 0.175;
          if (checkSolid(current.x, bottomY, current.z)) {
            current.vy = 0;
          }
        }

        current.vx *= 0.92;
        current.vy *= 0.92;
        current.vz *= 0.92;
      }
    }

    const waterCell = getWaterCell(current.x, current.y, current.z);
    const inWater = isWaterBlock(waterCell.blockType);

    if (!isMagnetized && inWater) {
      current.isGrounded = false;
      const waterDrag = Math.max(0, 1 - 4.5 * dt);
      current.vx *= waterDrag;
      current.vz *= waterDrag;

      const { fx, fz } = getWaterFlowDirection(
        waterCell.gx,
        waterCell.gy,
        waterCell.gz,
        waterCell.blockType,
      );

      if (fx !== 0 || fz !== 0) {
        const flowAccel = waterCell.blockType === BLOCK_WATER ? 7.5 : 15.0;
        current.vx += fx * flowAccel * dt;
        current.vz += fz * flowAccel * dt;
      }

      if (waterCell.blockType === BLOCK_WATER_FALL) {
        current.vy = Math.max(-6.5, current.vy * waterDrag - 20.0 * dt);
      } else {
        const aboveType = getGlobalBlock(
          waterCell.gx,
          waterCell.gy + 1,
          waterCell.gz,
        );
        if (isWaterBlock(aboveType)) {
          current.vy = Math.min(2.2, current.vy * waterDrag + 10.0 * dt);
        } else {
          const surfaceY =
            (waterCell.gy - 1 + getWaterSurfaceRatio(waterCell.blockType)) *
            BLOCK_SIZE;
          const targetFloatY = Math.max(
            (waterCell.gy - 1) * BLOCK_SIZE + 0.18,
            surfaceY - 0.1,
          );
          if (current.y < targetFloatY) {
            current.vy = Math.min(2.0, current.vy * waterDrag + 12.0 * dt);
          } else {
            current.vy = current.vy * Math.max(0, 1 - 8.0 * dt) - 6.0 * dt;
          }
        }
      }

      let nextX = current.x + current.vx * dt;
      if (checkSolid(nextX, current.y, current.z)) {
        current.vx *= -0.2;
        nextX = current.x;
      }
      current.x = nextX;

      let nextZ = current.z + current.vz * dt;
      if (checkSolid(current.x, current.y, nextZ)) {
        current.vz *= -0.2;
        nextZ = current.z;
      }
      current.z = nextZ;

      const nextY = current.y + current.vy * dt;
      if (current.vy > 0 && checkSolid(current.x, nextY + 0.175, current.z)) {
        current.vy = 0;
      } else if (
        current.vy < 0 &&
        checkSolid(current.x, nextY - 0.175, current.z)
      ) {
        current.vy = 0;
      } else {
        current.y = nextY;
      }
    } else if (!isMagnetized && !current.isGrounded) {
      current.vy -= 18.0 * dt;

      let nextX = current.x + current.vx * dt;
      if (checkSolid(nextX, current.y, current.z)) {
        current.vx *= -0.5;
        nextX = current.x;
      }
      current.x = nextX;

      let nextZ = current.z + current.vz * dt;
      if (checkSolid(current.x, current.y, nextZ)) {
        current.vz *= -0.5;
        nextZ = current.z;
      }
      current.z = nextZ;

      const nextY = current.y + current.vy * dt;

      if (current.vy > 0) {
        const topY = nextY + 0.175;
        if (checkSolid(current.x, topY, current.z)) {
          current.vy = -2.0;
        } else {
          current.y = nextY;
        }
      } else if (current.vy < 0) {
        const bottomY = nextY - 0.175;
        if (checkSolid(current.x, bottomY, current.z)) {
          const gy = Math.floor(bottomY / BLOCK_SIZE) + 1;
          const surfaceY = gy * BLOCK_SIZE;

          current.y = surfaceY + HOVER_HEIGHT;
          current.vy = 0;
          current.vx *= 0.3;
          current.vz *= 0.3;
          current.isGrounded = true;
        } else {
          current.y = nextY;
        }
      }

      if (current.y < getWorldConfig().voidDespawnY) {
        isDespawningRef.current = true;
        onDespawn(item.id);
        return;
      }
    } else if (!isMagnetized && current.isGrounded) {
      const checkFloorY = current.y - HOVER_HEIGHT - 0.1;
      if (!checkSolid(current.x, checkFloorY, current.z)) {
        current.isGrounded = false;
      }
    } else if (isMagnetized) {
      current.x += current.vx * dt;
      current.y += current.vy * dt;
      current.z += current.vz * dt;
    }

    const bobOffset =
      current.isGrounded && !isMagnetized
        ? Math.sin(ageRef.current * 3.5) * 0.08
        : 0;

    mesh.position.set(current.x, current.y + bobOffset, current.z);
    mesh.rotation.y = current.rotationY;
  });

  return (
    <mesh
      ref={meshRef}
      position={[item.x, item.y, item.z]}
      geometry={geometry}
      material={materials}
    />
  );
}
