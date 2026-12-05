import { useState, useEffect, useCallback } from "react";
import { getDropType } from "../../store/inventoryStore";
import { BLOCK_SIZE } from "../../utils/constants";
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
    const unsubBreak = gameEvents.on(
      "block-broken",
      ({ x, y, z, blockType }) => {
        const dropType = getDropType(blockType);
        if (dropType === 0) return;

        const worldX = x * BLOCK_SIZE;
        const worldY = (y - 0.5) * BLOCK_SIZE;
        const worldZ = z * BLOCK_SIZE;

        const newItem: WorldItem = {
          id: performance.now() + Math.random(),
          blockType: dropType,
          x: worldX,
          y: worldY,
          z: worldZ,
          vx: (Math.random() - 0.5) * 2.5,
          vy: 3.5 + Math.random() * 1.5,
          vz: (Math.random() - 0.5) * 2.5,
          rotationY: Math.random() * Math.PI * 2,
          isGrounded: false,
          spawnTime: performance.now(),
        };

        setItems((prev) => [...prev, newItem]);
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
