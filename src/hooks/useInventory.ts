// src/hooks/useInventory.ts
import { useState, useEffect } from "react";

import {
  inventoryStore,
  type InventorySlot,
  HOTBAR_SIZE,
} from "../store/inventoryStore";

export function useInventory() {
  // Локальный стейт для перерисовки React-а
  const [slots, setSlots] = useState<(InventorySlot | null)[]>(
    inventoryStore.slots,
  );
  const [activeIndex, setActiveIndex] = useState<number>(
    inventoryStore.activeSlotIndex,
  );

  useEffect(() => {
    // Функция, которая синхронизирует локальный стейт с глобальным Store
    const handleUpdate = () => {
      setSlots([...inventoryStore.slots]);
      setActiveIndex(inventoryStore.activeSlotIndex);
    };

    // Подписываемся при монтировании
    const unsubscribe = inventoryStore.subscribe(handleUpdate);

    // Управление с клавиатуры (Цифры 1-9)
    const handleKeyDown = (e: KeyboardEvent) => {
      // Игнорируем, если открыто меню паузы
      if (
        document.pointerLockElement === null &&
        !/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent,
        )
      )
        return;

      const num = parseInt(e.key);
      if (num >= 1 && num <= 9) {
        inventoryStore.setActiveSlot(num - 1);
      }
    };

    // Управление колесиком мыши
    const handleWheel = (e: WheelEvent) => {
      if (document.pointerLockElement !== null) {
        let newIndex = inventoryStore.activeSlotIndex + Math.sign(e.deltaY);

        // Цикличность: 0 -> 8, 8 -> 0
        if (newIndex < 0) newIndex = HOTBAR_SIZE - 1;
        if (newIndex >= HOTBAR_SIZE) newIndex = 0;

        inventoryStore.setActiveSlot(newIndex);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("wheel", handleWheel, { passive: true });

    return () => {
      unsubscribe();
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("wheel", handleWheel);
    };
  }, []);

  return { slots, activeIndex };
}
