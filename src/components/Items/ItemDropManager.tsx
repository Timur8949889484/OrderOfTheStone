// src/components/Items/ItemDropManager.tsx
import { useState, useEffect, useCallback } from "react";
import { getDropType } from "../../store/inventoryStore";
import { DroppedItem } from "./DroppedItem";
import type { WorldItem } from "./types";

const BLOCK_SIZE = 1.5;

interface BlockBrokenDetail {
  x: number;
  y: number;
  z: number;
  blockType: number;
}

// ДОБАВИЛИ ПРОПС ПАУЗЫ
interface ItemDropManagerProps {
  isPaused: boolean;
  playerPosRef: React.MutableRefObject<{ x: number; y: number; z: number }>; // <-- НОВОЕ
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
    const handleBlockBroken = (e: Event) => {
      const customEvent = e as CustomEvent<BlockBrokenDetail>;
      const { x, y, z, blockType } = customEvent.detail;
      const dropType = getDropType(blockType);

      if (dropType === 0) return;

      const worldX = x * BLOCK_SIZE;
      const worldY = (y - 0.5) * BLOCK_SIZE;
      const worldZ = z * BLOCK_SIZE;

      // В src/components/Items/ItemDropManager.tsx найди этот кусок:

      const newItem: WorldItem = {
        id: performance.now() + Math.random(),
        blockType: dropType,
        x: worldX,
        y: worldY, // ИСПРАВЛЕНО: Убрали + 0.3, спавним ровно в центре!
        z: worldZ,
        vx: (Math.random() - 0.5) * 2.5, // Чуть усилили разлет по бокам
        vy: 3.5 + Math.random() * 1.5, // Идеальная сила прыжка
        vz: (Math.random() - 0.5) * 2.5,
        rotationY: Math.random() * Math.PI * 2,
        isGrounded: false,
        spawnTime: performance.now(),
      };

      setItems((prev) => [...prev, newItem]);
    };

    window.addEventListener("block-broken", handleBlockBroken);
    return () => window.removeEventListener("block-broken", handleBlockBroken);
  }, []);

  return (
    <group>
      {items.map((item) => (
        <DroppedItem
          key={item.id}
          item={item}
          onDespawn={handleDespawn}
          isPaused={isPaused}
          playerPosRef={playerPosRef} // <-- ПЕРЕДАЕМ ПРОПС ДАЛЬШЕ
        />
      ))}
    </group>
  );
}
