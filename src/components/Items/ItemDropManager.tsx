import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getDropType, inventoryStore } from "../../store/inventoryStore";
import { getGlobalBlock } from "../../store/chunkStore";
import { blockStore } from "../../store/blockStore";
import { pressurePlateStore } from "../../store/pressurePlateStore";
import { packBlockKey } from "../../utils/coordKey";
import {
  getDroppedItemGeometry,
  getDroppedItemMaterials,
  createMobFireMaterial,
} from "../../utils/materials";
import {
  BLOCK_GRAVEL,
  BLOCK_SIZE,
  ITEM_FLINT,
  ITEM_EGG,
  BLOCK_WATER,
  BLOCK_WATER_FALL,
  BLOCK_WHEAT_7,
  ITEM_WHEAT,
  ITEM_WHEAT_SEEDS,
  BLOCK_CARROT_3,
  ITEM_CARROT,
  getWaterSurfaceRatio,
  isGrassPlantBlock,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
  isPressurePlateBlock,
  isButtonBlock,
  isLadderBlock,
  isFireBlock,
  isLavaBlock,
} from "../../utils/constants";
import { getWorldConfig } from "../../utils/worldConfig";
import { soundManager } from "../../utils/soundManager";
import { gameEvents } from "../../utils/gameEvents";
import { getWaterFlowDirFromReader } from "../../utils/waterFlowDir";
import type { WorldItem } from "./types";

interface ItemDropManagerProps {
  isPaused: boolean;
  playerPosRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
}

interface ActiveDroppedItem extends WorldItem {
  age: number;
  alive: boolean;
  mesh: THREE.Mesh;
  burnTimer: number;
  fireSprite?: THREE.Mesh;
}

const itemFireGeo = new THREE.PlaneGeometry(0.55, 0.65);
const itemFireMat = createMobFireMaterial();

const HOVER_HEIGHT = 0.35;
const MAGNET_RADIUS = 4.5;
const MAGNET_RADIUS_SQ = MAGNET_RADIUS * MAGNET_RADIUS;
const PICKUP_RADIUS = 1.45;
const PICKUP_RADIUS_SQ = PICKUP_RADIUS * PICKUP_RADIUS;
const ITEM_DESPAWN_SECONDS = 30;
const MAX_DROPPED_ITEMS = 128;

const tempVec = new THREE.Vector3();

function checkSolid(wx: number, wy: number, wz: number): boolean {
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
    !isPressurePlateBlock(b) &&
    !isButtonBlock(b) &&
    !isLadderBlock(b) &&
    !isFireBlock(b) &&
    !isLavaBlock(b) &&
    !blockStore.isBlockBroken(gx, gy, gz)
  );
}

export function ItemDropManager({
  isPaused,
  playerPosRef,
}: ItemDropManagerProps) {
  const groupRef = useRef<THREE.Group>(null);
  const itemsRef = useRef<ActiveDroppedItem[]>([]);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    const addWorldItem = (item: WorldItem) => {
      const items = itemsRef.current;
      if (items.length >= MAX_DROPPED_ITEMS) {
        const oldest = items.shift()!;
        oldest.alive = false;
        group.remove(oldest.mesh);
      }

      const entry = {
        ...item,
        age: 0,
        alive: true,
        mesh: null as unknown as THREE.Mesh,
        burnTimer: 0,
      } as ActiveDroppedItem;

      const geo = getDroppedItemGeometry(item.blockType, () => {
        if (entry.alive && entry.mesh) {
          entry.mesh.geometry = getDroppedItemGeometry(entry.blockType);
        }
      });
      const mat = getDroppedItemMaterials(item.blockType);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(item.x, item.y, item.z);
      mesh.rotation.y = item.rotationY;

      entry.mesh = mesh;
      group.add(mesh);
      items.push(entry);
    };

    const spawnDrop = (
      x: number,
      y: number,
      z: number,
      itemType: number,
      count = 1,
    ) => {
      if (!itemType || count <= 0) return;
      addWorldItem({
        id: performance.now() + Math.random(),
        blockType: itemType,
        count,
        x: x * BLOCK_SIZE,
        y: (y - 0.5) * BLOCK_SIZE,
        z: z * BLOCK_SIZE,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 3.5 + Math.random() * 1.5,
        vz: (Math.random() - 0.5) * 2.5,
        rotationY: Math.random() * Math.PI * 2,
        isGrounded: false,
        spawnTime: performance.now(),
      });
    };

    const unsubBreak = gameEvents.on(
      "block-broken",
      ({ x, y, z, blockType }) => {
        if (isGrassPlantBlock(blockType)) {
          if (Math.random() < 0.2) {
            spawnDrop(x, y, z, ITEM_WHEAT_SEEDS, 1);
          }
          return;
        }

        if (blockType === BLOCK_WHEAT_7) {
          spawnDrop(x, y, z, ITEM_WHEAT, 1);
          spawnDrop(x, y, z, ITEM_WHEAT_SEEDS, Math.random() < 0.5 ? 1 : 2);
          return;
        }

        if (blockType === BLOCK_CARROT_3) {
          const count = 2 + Math.floor(Math.random() * 3); // 2–4 морковки
          spawnDrop(x, y, z, ITEM_CARROT, count);
          return;
        }

        if (blockType === BLOCK_GRAVEL) {
          spawnDrop(
            x,
            y,
            z,
            Math.random() < 0.1 ? ITEM_FLINT : BLOCK_GRAVEL,
            1,
          );
          return;
        }

        const dropType = getDropType(blockType);
        if (dropType === 0) return;
        spawnDrop(x, y, z, dropType, 1);
      },
    );

    const unsubDrop = gameEvents.on(
      "drop-item",
      ({ blockType, count = 1, pickupDelay = 1.6, x, y, z, vx, vy, vz }) => {
        if (!blockType || count <= 0) return;
        addWorldItem({
          id: performance.now() + Math.random(),
          blockType,
          count,
          pickupDelay,
          x,
          y,
          z,
          vx,
          vy,
          vz,
          rotationY: Math.random() * Math.PI * 2,
          isGrounded: false,
          spawnTime: performance.now(),
        });
      },
    );

    return () => {
      unsubBreak();
      unsubDrop();
      for (const entry of itemsRef.current) {
        entry.alive = false;
        group.remove(entry.mesh);
      }
      itemsRef.current = [];
      pressurePlateStore.clearItemCells();
    };
  }, []);

  useFrame(({ camera }, delta) => {
    if (isPaused) return;
    const group = groupRef.current;
    const items = itemsRef.current;
    if (!group || items.length === 0) {
      pressurePlateStore.clearItemCells();
      return;
    }

    const dt = Math.min(delta, 0.05);
    const voidDespawnY = getWorldConfig().voidDespawnY;
    const px = playerPosRef.current.x;
    const py = playerPosRef.current.y;
    const pz = playerPosRef.current.z;

    const removeAt = (index: number) => {
      const entry = items[index];
      entry.alive = false;
      group.remove(entry.mesh);
      const last = items.length - 1;
      if (index !== last) {
        items[index] = items[last];
      }
      items.pop();
    };

    for (let i = items.length - 1; i >= 0; i--) {
      const current = items[i];
      current.age += dt;

      const maxAge =
        current.blockType === ITEM_EGG ? 300 : ITEM_DESPAWN_SECONDS;
      if (current.age >= maxAge) {
        removeAt(i);
        continue;
      }

      const pickupDelay = current.pickupDelay ?? 0.1;
      const canBePickedUp = current.age > pickupDelay;

      const dmx = px - current.x;
      const dmy = py + 0.85 - current.y;
      const dmz = pz - current.z;
      const isMagnetizedNow =
        canBePickedUp && dmx * dmx + dmy * dmy + dmz * dmz < MAGNET_RADIUS_SQ;

      current.rotationY += isMagnetizedNow ? 6.0 * dt : 2.0 * dt;

      let isMagnetized = false;

      if (canBePickedUp) {
        const dx = px - current.x;
        const dy = py + 0.85 - current.y;
        const dz = pz - current.z;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < PICKUP_RADIUS_SQ) {
          const dropCount = current.count ?? 1;
          const remaining = inventoryStore.addItem(
            current.blockType,
            dropCount,
          );
          if (remaining === 0) {
            soundManager.playPickup();
            removeAt(i);
            continue;
          } else {
            current.count = remaining;
            current.isGrounded = false;
            current.vy = 2.0;
            current.vx = (Math.random() - 0.5) * 2;
            current.vz = (Math.random() - 0.5) * 2;
          }
        } else if (distSq < MAGNET_RADIUS_SQ) {
          isMagnetized = true;
          current.isGrounded = false;

          tempVec
            .set(dx, dy, dz)
            .normalize()
            .multiplyScalar(95.0 * dt);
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

      const wGx = Math.round(current.x / BLOCK_SIZE);
      const wGy = Math.floor(current.y / BLOCK_SIZE) + 1;
      const wGz = Math.round(current.z / BLOCK_SIZE);
      const wBlock = getGlobalBlock(wGx, wGy, wGz);
      const inWater = isWaterBlock(wBlock);
      const minFx = Math.round((current.x - 0.28) / BLOCK_SIZE);
      const maxFx = Math.round((current.x + 0.28) / BLOCK_SIZE);
      const minFz = Math.round((current.z - 0.28) / BLOCK_SIZE);
      const maxFz = Math.round((current.z + 0.28) / BLOCK_SIZE);
      const lowFy = Math.floor((current.y - 0.25) / BLOCK_SIZE) + 1;
      const highFy = Math.floor((current.y + 0.2) / BLOCK_SIZE) + 1;
      let inFire = false;
      let inLava = false;
      for (let fy = lowFy; fy <= highFy; fy++) {
        for (let fx = minFx; fx <= maxFx; fx++) {
          for (let fz = minFz; fz <= maxFz; fz++) {
            const b = getGlobalBlock(fx, fy, fz);
            if (isFireBlock(b)) inFire = true;
            if (isLavaBlock(b)) inLava = true;
          }
        }
      }

      if ((inFire || inLava) && !inWater) {
        current.burnTimer += dt;
        if (!current.fireSprite) {
          const flame = new THREE.Mesh(itemFireGeo, itemFireMat);
          flame.position.set(0, 0.08, 0);
          current.mesh.add(flame);
          current.fireSprite = flame;
        }
        current.fireSprite.visible = true;
        current.fireSprite.quaternion
          .copy(current.mesh.quaternion)
          .invert()
          .multiply(camera.quaternion);

        if (current.burnTimer >= (inLava ? 0.3 : 0.85)) {
          gameEvents.emit("spawn-smoke-burst", {
            x: current.x,
            y: current.y + 0.1,
            z: current.z,
            count: 6,
          });
          removeAt(i);
          continue;
        }
      } else if (current.burnTimer > 0) {
        current.burnTimer = 0;
        if (current.fireSprite) current.fireSprite.visible = false;
      }

      if (!isMagnetized && inWater) {
        current.isGrounded = false;
        const waterDrag = Math.max(0, 1 - 4.5 * dt);
        current.vx *= waterDrag;
        current.vz *= waterDrag;

        const { fx, fz } = getWaterFlowDirFromReader(
          wGx,
          wGy,
          wGz,
          wBlock,
          getGlobalBlock,
        );

        if (fx !== 0 || fz !== 0) {
          const flowAccel = wBlock === BLOCK_WATER ? 7.5 : 15.0;
          current.vx += fx * flowAccel * dt;
          current.vz += fz * flowAccel * dt;
        }

        if (wBlock === BLOCK_WATER_FALL) {
          current.vy = Math.max(-6.5, current.vy * waterDrag - 20.0 * dt);
        } else {
          const aboveType = getGlobalBlock(wGx, wGy + 1, wGz);
          if (isWaterBlock(aboveType)) {
            current.vy = Math.min(2.2, current.vy * waterDrag + 10.0 * dt);
          } else {
            const surfaceY =
              (wGy - 1 + getWaterSurfaceRatio(wBlock)) * BLOCK_SIZE;
            const targetFloatY = Math.max(
              (wGy - 1) * BLOCK_SIZE + 0.18,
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
          if (checkSolid(current.x, nextY + 0.175, current.z)) {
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

        if (current.y < voidDespawnY) {
          removeAt(i);
          continue;
        }
      } else if (!isMagnetized && current.isGrounded) {
        if (!checkSolid(current.x, current.y - HOVER_HEIGHT - 0.1, current.z)) {
          current.isGrounded = false;
        }
      } else if (isMagnetized) {
        current.x += current.vx * dt;
        current.y += current.vy * dt;
        current.z += current.vz * dt;
      }

      const bobOffset =
        current.isGrounded && !isMagnetized
          ? Math.sin(current.age * 3.5) * 0.08
          : 0;

      current.mesh.position.set(current.x, current.y + bobOffset, current.z);
      current.mesh.rotation.y = current.rotationY;
    }

    const plateCells = new Set<number>();
    const plateHalf = (7 * BLOCK_SIZE) / 16 + 0.175;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const gx = Math.round(it.x / BLOCK_SIZE);
      const gy = Math.floor(it.y / BLOCK_SIZE) + 1;
      const gz = Math.round(it.z / BLOCK_SIZE);
      if (
        isPressurePlateBlock(getGlobalBlock(gx, gy, gz)) &&
        Math.abs(it.x - gx * BLOCK_SIZE) < plateHalf &&
        Math.abs(it.z - gz * BLOCK_SIZE) < plateHalf &&
        it.y - (gy - 1) * BLOCK_SIZE < 0.85
      ) {
        plateCells.add(packBlockKey(gx, gy, gz));
      }
    }
    pressurePlateStore.setItemCells(plateCells);
  });

  return <group ref={groupRef} />;
}
