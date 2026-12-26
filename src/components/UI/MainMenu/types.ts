// src/components/UI/MainMenu/types.ts

import type { InventorySlot } from "../../../store/inventoryStore";
import type { WorldSize } from "../../../utils/worldConfig";

export interface World {
  id: string;
  name: string;
  seed: string;
  world_size?: WorldSize;
  player_pos?: { x: number; y: number; z: number };
  time_of_day?: number;
  modified_blocks?: string[];
  inventory?: (InventorySlot | null)[];
}
