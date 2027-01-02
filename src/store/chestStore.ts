import {
  BLOCK_CHEST_NORTH,
  BLOCK_CHEST_SOUTH,
  getChestOpenVariant,
  getMaxStackSize,
  isChestBlock,
} from "../utils/constants";
import { getGlobalBlock } from "./chunkStore";
import { inventoryStore, type InventorySlot } from "./inventoryStore";

export const SINGLE_CHEST_SIZE = 27;
export const DOUBLE_CHEST_SIZE = 54;

export interface ChestSnapshot {
  slots: (InventorySlot | null)[];
  isDouble: boolean;
}

export interface ChestGroupInfo {
  key: string;
  isDouble: boolean;
  primary: { x: number; y: number; z: number };
  secondary: { x: number; y: number; z: number } | null;
}

type ChestListener = () => void;

export function getChestKey(x: number, y: number, z: number): string {
  return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;
}

// Ось, вдоль которой два сундука того же поворота соединяются в двойной сундук
export function getChestPairAxis(bType: number): [number, number] {
  return bType === BLOCK_CHEST_SOUTH || bType === BLOCK_CHEST_NORTH
    ? [1, 0]
    : [0, 1];
}

// Проверяем, соединяется ли сундук (gx, gy, gz) с соседом (без тройных сундуков!)
export function resolveChestGroup(
  x: number,
  y: number,
  z: number,
  overrideType?: number,
): ChestGroupInfo {
  const gx = Math.round(x);
  const gy = Math.round(y);
  const gz = Math.round(z);
  const rawType = overrideType ?? getGlobalBlock(gx, gy, gz);
  const bType = getChestOpenVariant(rawType, false);

  if (!isChestBlock(bType)) {
    return {
      key: getChestKey(gx, gy, gz),
      isDouble: false,
      primary: { x: gx, y: gy, z: gz },
      secondary: null,
    };
  }

  const [dx, dz] = getChestPairAxis(bType);
  const matchesBase = (wx: number, wy: number, wz: number) =>
    getChestOpenVariant(getGlobalBlock(wx, wy, wz), false) === bType;

  const negMatches = matchesBase(gx - dx, gy, gz - dz);
  const posMatches = matchesBase(gx + dx, gy, gz + dz);

  // Проверяем, не занят ли сосед уже парой с другой стороны
  const isNegPairedAway = matchesBase(gx - 2 * dx, gy, gz - 2 * dz);
  const isPosPairedAway = matchesBase(gx + 2 * dx, gy, gz + 2 * dz);

  if (negMatches && !isNegPairedAway) {
    return {
      key: getChestKey(gx - dx, gy, gz - dz),
      isDouble: true,
      primary: { x: gx - dx, y: gy, z: gz - dz },
      secondary: { x: gx, y: gy, z: gz },
    };
  }

  if (posMatches && !isPosPairedAway) {
    return {
      key: getChestKey(gx, gy, gz),
      isDouble: true,
      primary: { x: gx, y: gy, z: gz },
      secondary: { x: gx + dx, y: gy, z: gz + dz },
    };
  }

  return {
    key: getChestKey(gx, gy, gz),
    isDouble: false,
    primary: { x: gx, y: gy, z: gz },
    secondary: null,
  };
}

function createSlots(size: number): (InventorySlot | null)[] {
  return Array(size).fill(null);
}

class ChestStore {
  private chests = new Map<string, (InventorySlot | null)[]>();
  private listeners = new Set<ChestListener>();
  public version = 0;

  init(savedChests?: Record<string, (InventorySlot | null)[]> | null) {
    this.chests.clear();
    if (savedChests && typeof savedChests === "object") {
      for (const [key, slots] of Object.entries(savedChests)) {
        if (!Array.isArray(slots)) continue;
        this.chests.set(
          key,
          slots.map((s) => (s ? { ...s } : null)),
        );
      }
    }
    this.version = 0;
    this.notify();
  }

  getAllChests(): Record<string, (InventorySlot | null)[]> {
    const out: Record<string, (InventorySlot | null)[]> = {};
    for (const [key, slots] of this.chests.entries()) {
      if (slots.some(Boolean)) {
        out[key] = slots.map((s) => (s ? { ...s } : null));
      }
    }
    return out;
  }

  private resizeArray(
    existing: (InventorySlot | null)[] | undefined,
    targetSize: number,
  ): (InventorySlot | null)[] {
    const next = createSlots(targetSize);
    if (existing) {
      const limit = Math.min(existing.length, targetSize);
      for (let i = 0; i < limit; i++) {
        next[i] = existing[i] ? { ...existing[i]! } : null;
      }
    }
    return next;
  }

  private getOrCreateSlots(
    key: string,
    isDouble: boolean,
  ): (InventorySlot | null)[] {
    const targetSize = isDouble ? DOUBLE_CHEST_SIZE : SINGLE_CHEST_SIZE;
    let slots = this.chests.get(key);
    if (!slots) {
      slots = createSlots(targetSize);
      this.chests.set(key, slots);
    } else if (slots.length !== targetSize) {
      slots = this.resizeArray(slots, targetSize);
      this.chests.set(key, slots);
    }
    return slots;
  }

  getChestByCoords(key: string, isDouble: boolean): ChestSnapshot {
    const targetSize = isDouble ? DOUBLE_CHEST_SIZE : SINGLE_CHEST_SIZE;
    const existing = this.chests.get(key);
    const slots = this.resizeArray(existing, targetSize);
    return { slots, isDouble };
  }

  // Вызывается после установки сундука: если он объединился с соседом, расширяем/переносим слоты
  onChestPlaced(x: number, y: number, z: number, bType: number) {
    const group = resolveChestGroup(x, y, z, bType);
    if (!group.isDouble || !group.secondary) return;

    const pKey = getChestKey(group.primary.x, group.primary.y, group.primary.z);
    const sKey = getChestKey(
      group.secondary.x,
      group.secondary.y,
      group.secondary.z,
    );

    const pSlots = this.chests.get(pKey);
    const sSlots = this.chests.get(sKey);

    if (pSlots || sSlots) {
      const merged = createSlots(DOUBLE_CHEST_SIZE);
      if (pSlots) {
        for (let i = 0; i < Math.min(SINGLE_CHEST_SIZE, pSlots.length); i++) {
          merged[i] = pSlots[i] ? { ...pSlots[i]! } : null;
        }
      }
      if (sSlots) {
        for (let i = 0; i < Math.min(SINGLE_CHEST_SIZE, sSlots.length); i++) {
          merged[SINGLE_CHEST_SIZE + i] = sSlots[i] ? { ...sSlots[i]! } : null;
        }
        this.chests.delete(sKey);
      }
      this.chests.set(pKey, merged);
      this.version++;
      this.notify();
    }
  }

  // Вызывается при поломке сундука: возвращает предметы, которые должны выпасть
  removeChest(x: number, y: number, z: number, bType: number): InventorySlot[] {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const group = resolveChestGroup(gx, gy, gz, bType);
    const existing = this.chests.get(group.key);
    if (!existing) return [];

    const drops: InventorySlot[] = [];

    if (!group.isDouble || !group.secondary) {
      for (const s of existing) {
        if (s && s.count > 0) drops.push({ ...s });
      }
      this.chests.delete(group.key);
      this.version++;
      this.notify();
      return drops;
    }

    // Двойной сундук: выжившая половинка остаётся одиночной (слоты 0..26), слоты 27..53 выпадают
    const brokenIsPrimary =
      group.primary.x === gx &&
      group.primary.y === gy &&
      group.primary.z === gz;

    const survivor = createSlots(SINGLE_CHEST_SIZE);
    for (let i = 0; i < SINGLE_CHEST_SIZE; i++) {
      survivor[i] = existing[i] ? { ...existing[i]! } : null;
    }
    for (let i = SINGLE_CHEST_SIZE; i < existing.length; i++) {
      const s = existing[i];
      if (s && s.count > 0) drops.push({ ...s });
    }

    if (brokenIsPrimary) {
      const survivorKey = getChestKey(
        group.secondary.x,
        group.secondary.y,
        group.secondary.z,
      );
      this.chests.delete(group.key);
      this.chests.set(survivorKey, survivor);
    } else {
      this.chests.set(group.key, survivor);
    }

    this.version++;
    this.notify();
    return drops;
  }

  clickSlot(
    key: string,
    isDouble: boolean,
    index: number,
    isRightClick = false,
  ) {
    const slots = this.getOrCreateSlots(key, isDouble);
    if (index < 0 || index >= slots.length) return;

    const slot = slots[index];
    const cursor = inventoryStore.cursorItem;
    let nextCursor = cursor ? { ...cursor } : null;
    let nextSlot = slot ? { ...slot } : null;

    if (!isRightClick) {
      if (!nextCursor && !nextSlot) return;

      if (!nextCursor && nextSlot) {
        nextCursor = nextSlot;
        nextSlot = null;
      } else if (nextCursor && !nextSlot) {
        nextSlot = nextCursor;
        nextCursor = null;
      } else if (nextCursor && nextSlot) {
        if (nextCursor.blockType === nextSlot.blockType) {
          const maxStack = getMaxStackSize(nextSlot.blockType);
          const space = maxStack - nextSlot.count;
          if (space > 0) {
            const move = Math.min(space, nextCursor.count);
            nextSlot.count += move;
            nextCursor.count -= move;
            if (nextCursor.count <= 0) nextCursor = null;
          }
        } else {
          const tmp = nextSlot;
          nextSlot = nextCursor;
          nextCursor = tmp;
        }
      }
    } else {
      if (!nextCursor && nextSlot) {
        const half = Math.ceil(nextSlot.count / 2);
        nextCursor = { blockType: nextSlot.blockType, count: half };
        nextSlot.count -= half;
        if (nextSlot.count <= 0) nextSlot = null;
      } else if (nextCursor && !nextSlot) {
        nextSlot = { blockType: nextCursor.blockType, count: 1 };
        nextCursor.count -= 1;
        if (nextCursor.count <= 0) nextCursor = null;
      } else if (
        nextCursor &&
        nextSlot &&
        nextCursor.blockType === nextSlot.blockType &&
        nextSlot.count < getMaxStackSize(nextSlot.blockType)
      ) {
        nextSlot.count += 1;
        nextCursor.count -= 1;
        if (nextCursor.count <= 0) nextCursor = null;
      }
    }

    slots[index] = nextSlot;
    inventoryStore.setCursorItem(nextCursor);
    this.version++;
    this.notify();
  }

  quickMoveToInventory(key: string, isDouble: boolean, index: number): boolean {
    const slots = this.getOrCreateSlots(key, isDouble);
    const slot = slots[index];
    if (!slot || slot.count <= 0) return false;

    const leftover = inventoryStore.addItem(slot.blockType, slot.count);
    if (leftover === slot.count) return false;

    slots[index] =
      leftover > 0 ? { blockType: slot.blockType, count: leftover } : null;
    this.version++;
    this.notify();
    return true;
  }

  quickMoveFromInventory(
    key: string,
    isDouble: boolean,
    invIndex: number,
  ): boolean {
    const invSlot = inventoryStore.slots[invIndex];
    if (!invSlot || invSlot.count <= 0) return false;

    const slots = this.getOrCreateSlots(key, isDouble);
    const itemId = invSlot.blockType;
    const maxStack = getMaxStackSize(itemId);
    let remaining = invSlot.count;

    // 1. Сначала досыпаем в существующие неполные стаки
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      const s = slots[i];
      if (s && s.blockType === itemId && s.count < maxStack) {
        const move = Math.min(maxStack - s.count, remaining);
        s.count += move;
        remaining -= move;
      }
    }

    // 2. Затем кладём в пустые слоты
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      if (!slots[i]) {
        const move = Math.min(maxStack, remaining);
        slots[i] = { blockType: itemId, count: move };
        remaining -= move;
      }
    }

    const moved = invSlot.count - remaining;
    if (moved <= 0) return false;

    inventoryStore.consumeSlot(invIndex, moved);
    this.version++;
    this.notify();
    return true;
  }

  subscribe(listener: ChestListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const chestStore = new ChestStore();
