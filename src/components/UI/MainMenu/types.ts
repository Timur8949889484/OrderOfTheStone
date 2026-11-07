// src/components/UI/MainMenu/types.ts

import type { InventorySlot } from "../../../store/inventoryStore";

export interface World {
  id: string;
  name: string;
  seed: string;
  player_pos?: { x: number; y: number; z: number };
  time_of_day?: number;
  // ИСПРАВЛЕНИЕ: Вместо any указываем правильный тип — массив строк
  modified_blocks?: string[];
  inventory?: (InventorySlot | null)[];
}
