import { useState, useEffect } from "react";
import {
  inventoryStore,
  type InventorySlot,
  type GhostCraftCell,
  type ArmorSlots,
  HOTBAR_SIZE,
} from "../store/inventoryStore";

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
  const [armorSlots, setArmorSlots] = useState<ArmorSlots>(() => ({
    ...inventoryStore.armorSlots,
  }));

  useEffect(() => {
    const handleUpdate = () => {
      setSlots([...inventoryStore.slots]);
      setArmorSlots({ ...inventoryStore.armorSlots });
      setCraftSlots([...inventoryStore.craftSlots]);
      setGhostCraftSlots([...inventoryStore.ghostCraftSlots]);
      setCraftSize(inventoryStore.craftSize);
      setCraftResult(inventoryStore.getCraftResult());
      setCursorItem(
        inventoryStore.cursorItem ? { ...inventoryStore.cursorItem } : null,
      );
      setActiveIndex(inventoryStore.activeSlotIndex);
      setTorchCooldownEnd(inventoryStore.torchCooldownEnd);
    };

    const unsubscribe = inventoryStore.subscribe(handleUpdate);
    return () => {
      unsubscribe();
    };
  }, []);

  return {
    slots,
    armorSlots,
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
