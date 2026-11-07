// src/components/Items/DroppedItem.tsx
import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getDroppedItemMaterials } from "../../utils/materials";
import { getGlobalBlock } from "../../store/chunkStore";
import { blockStore } from "../../store/blockStore";
import { inventoryStore } from "../../store/inventoryStore";
import type { WorldItem } from "./types";

const BLOCK_SIZE = 1.5;
const HOVER_HEIGHT = 0.35;
const MAGNET_RADIUS = 3.5;
const PICKUP_RADIUS = 0.8;

interface DroppedItemProps {
  item: WorldItem;
  onDespawn: (id: number) => void;
  isPaused: boolean;
  playerPosRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
}

const checkSolid = (wx: number, wy: number, wz: number) => {
  const gx = Math.round(wx / BLOCK_SIZE);
  const gy = Math.round(wy / BLOCK_SIZE + 0.5);
  const gz = Math.round(wz / BLOCK_SIZE);

  const b = getGlobalBlock(gx, gy, gz);
  return b !== 0 && !blockStore.isBlockBroken(gx, gy, gz);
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
  const physics = useRef({ ...item });
  const tempVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    if (isPaused) return;

    const mesh = meshRef.current;
    if (!mesh) return;

    const current = physics.current;
    const dt = Math.min(delta, 0.05);
    const now = performance.now();

    const canBePickedUp = now - current.spawnTime > 500;

    // Вращение (когда летит к игроку - крутится в 3 раза быстрее для эффекта!)
    const isMagnetizedNow =
      canBePickedUp &&
      Math.pow(playerPosRef.current.x - current.x, 2) +
        Math.pow(playerPosRef.current.y + 0.75 - current.y, 2) +
        Math.pow(playerPosRef.current.z - current.z, 2) <
        MAGNET_RADIUS * MAGNET_RADIUS;

    current.rotationY += isMagnetizedNow ? 6.0 * dt : 2.0 * dt;

    let isMagnetized = false;

    if (canBePickedUp) {
      // ИСПРАВЛЕНИЕ 1: Притягиваем к ГРУДИ игрока (y + 1.2), чтобы предмет взмывал вверх!
      const playerY = playerPosRef.current.y + 1.2;

      const dx = playerPosRef.current.x - current.x;
      const dy = playerY - current.y;
      const dz = playerPosRef.current.z - current.z;

      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq < PICKUP_RADIUS * PICKUP_RADIUS) {
        const remaining = inventoryStore.addItem(current.blockType, 1);
        if (remaining === 0) {
          onDespawn(item.id);
          return;
        } else {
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

        // ИСПРАВЛЕНИЕ 2: Защита от вжимания в пол!
        // Если предмет летит к игроку, не позволяем ему лететь вниз сквозь землю.
        if (current.vy < 0) {
          const bottomY = current.y + current.vy * dt - 0.175;
          if (checkSolid(current.x, bottomY, current.z)) {
            current.vy = 0; // Скользим по полу, но не проваливаемся
          }
        }

        current.vx *= 0.92;
        current.vy *= 0.92;
        current.vz *= 0.92;
      }
    }

    if (!isMagnetized && !current.isGrounded) {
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
          const gy = Math.round(bottomY / BLOCK_SIZE + 0.5);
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

      if (current.y < -40) {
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

    if (now - current.spawnTime > 300000) {
      onDespawn(item.id);
      return;
    }

    // Если предмет втянут в магнит, отключаем парение синусоидой
    const elapsed = (now - current.spawnTime) / 1000;
    const bobOffset =
      current.isGrounded && !isMagnetized ? Math.sin(elapsed * 3.5) * 0.08 : 0;

    mesh.position.set(current.x, current.y + bobOffset, current.z);
    mesh.rotation.y = current.rotationY;
  });

  return (
    <mesh
      ref={meshRef}
      position={[item.x, item.y, item.z]}
      material={materials}
    >
      <boxGeometry args={[0.35, 0.35, 0.35]} />
    </mesh>
  );
}
