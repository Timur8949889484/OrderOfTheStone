import { useState, useEffect, useCallback } from "react";
import { getDropType } from "../../store/inventoryStore";
import {
  BLOCK_SIZE,
  BLOCK_WHEAT_7,
  ITEM_WHEAT,
  ITEM_WHEAT_SEEDS,
  isGrassPlantBlock,
} from "../../utils/constants";
import { DroppedItem } from "./DroppedItem";
import type { WorldItem } from "./types";
import { gameEvents } from "../../utils/gameEvents";

interface ItemDropManagerProps {
  isPaused: boolean;
  playerPosRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
}

export function ItemDropManager({
  isPaused,
  playerPosRef,
}: ItemDropManagerProps) {
  const [items, setItems] = useState<WorldItem[]>([]);

  const handleDespawn = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const spawnDrop = (
      x: number,
      y: number,
      z: number,
      itemType: number,
      count = 1,
    ) => {
      if (!itemType || count <= 0) return;
      const newItem: WorldItem = {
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
      };
      setItems((prev) => [...prev, newItem]);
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

        const dropType = getDropType(blockType);
        if (dropType === 0) return;
        spawnDrop(x, y, z, dropType, 1);
      },
    );

    const unsubDrop = gameEvents.on(
      "drop-item",
      ({ blockType, count = 1, pickupDelay = 1.6, x, y, z, vx, vy, vz }) => {
        if (!blockType || count <= 0) return;

        const newItem: WorldItem = {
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
        };

        setItems((prev) => [...prev, newItem]);
      },
    );

    return () => {
      unsubBreak();
      unsubDrop();
    };
  }, []);

  return (
    <group>
      {items.map((item) => (
        <DroppedItem
          key={item.id}
          item={item}
          onDespawn={handleDespawn}
          isPaused={isPaused}
          playerPosRef={playerPosRef}
        />
      ))}
    </group>
  );
}
