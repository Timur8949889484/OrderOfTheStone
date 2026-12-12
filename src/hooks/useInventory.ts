import { useState, useEffect } from "react";
import {
  inventoryStore,
  type InventorySlot,
  type GhostCraftCell,
  HOTBAR_SIZE,
} from "../store/inventoryStore";
import { IS_MOBILE } from "../utils/constants";

export function useInventory() {
  const [slots, setSlots] = useState<(InventorySlot | null)[]>(
    inventoryStore.slots,
  );
  const [craftSlots, setCraftSlots] = useState<(InventorySlot | null)[]>(
    inventoryStore.craftSlots,
  );
  const [ghostCraftSlots, setGhostCraftSlots] = useState<
    (GhostCraftCell | null)[]
  >(inventoryStore.ghostCraftSlots);
  const [craftSize, setCraftSize] = useState<2 | 3>(inventoryStore.craftSize);
  const [craftResult, setCraftResult] = useState<InventorySlot | null>(
    inventoryStore.getCraftResult(),
  );
  const [cursorItem, setCursorItem] = useState<InventorySlot | null>(
    inventoryStore.cursorItem,
  );
  const [activeIndex, setActiveIndex] = useState<number>(
    inventoryStore.activeSlotIndex,
  );
  const [torchCooldownEnd, setTorchCooldownEnd] = useState<number>(
    inventoryStore.torchCooldownEnd,
  );

  useEffect(() => {
    const handleUpdate = () => {
      setSlots([...inventoryStore.slots]);
      setCraftSlots([...inventoryStore.craftSlots]);
      setGhostCraftSlots([...inventoryStore.ghostCraftSlots]); // <-- добавить
      setCraftSize(inventoryStore.craftSize);
      setCraftResult(inventoryStore.getCraftResult());
      setCursorItem(
        inventoryStore.cursorItem ? { ...inventoryStore.cursorItem } : null,
      );
      setActiveIndex(inventoryStore.activeSlotIndex);
      setTorchCooldownEnd(inventoryStore.torchCooldownEnd);
    };

    const unsubscribe = inventoryStore.subscribe(handleUpdate);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.pointerLockElement === null && !IS_MOBILE) return;
      const num = parseInt(e.key);
      if (num >= 1 && num <= 9) {
        inventoryStore.setActiveSlot(num - 1);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (document.pointerLockElement !== null) {
        let newIndex = inventoryStore.activeSlotIndex + Math.sign(e.deltaY);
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

  return {
    slots,
    hotbarSlots: slots.slice(0, HOTBAR_SIZE),
    craftSlots,
    ghostCraftSlots, // <-- добавить
    craftSize,
    craftResult,
    cursorItem,
    activeIndex,
    torchCooldownEnd,
  };
}
