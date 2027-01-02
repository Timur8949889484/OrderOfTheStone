import { useEffect, useState } from "react";
import {
  chestStore,
  DOUBLE_CHEST_SIZE,
  SINGLE_CHEST_SIZE,
} from "../store/chestStore";
import type { InventorySlot } from "../store/inventoryStore";

export function useChest(
  chestKey: string | null,
  isDouble: boolean,
): (InventorySlot | null)[] {
  const [slots, setSlots] = useState<(InventorySlot | null)[]>(() =>
    chestKey
      ? chestStore.getChestByCoords(chestKey, isDouble).slots
      : Array(isDouble ? DOUBLE_CHEST_SIZE : SINGLE_CHEST_SIZE).fill(null),
  );

  useEffect(() => {
    if (!chestKey) return;

    const sync = () => {
      setSlots(chestStore.getChestByCoords(chestKey, isDouble).slots);
    };

    sync();
    return chestStore.subscribe(sync);
  }, [chestKey, isDouble]);

  return slots;
}
