import { getBlockDropId, getMaxStackSize } from "../registry/gameRegistry";
import { findCraftingRecipe } from "../utils/craftingRecipes";
export const MAX_STACK = 64;
export const HOTBAR_SIZE = 9;
export const BACKPACK_SIZE = 27;
export const TOTAL_INVENTORY_SIZE = HOTBAR_SIZE + BACKPACK_SIZE; // 36 слотов
export const TORCH_COOLDOWN_MS = 3000;

export interface InventorySlot {
  blockType: number;
  count: number;
}

type InventoryListener = () => void;

class InventoryStore {
  public slots: (InventorySlot | null)[] =
    Array(TOTAL_INVENTORY_SIZE).fill(null);
  public craftSize: 2 | 3 = 2;
  public craftSlots: (InventorySlot | null)[] = Array(4).fill(null);
  public cursorItem: InventorySlot | null = null;
  public activeSlotIndex: number = 0;
  public torchCooldownEnd: number = 0;
  public version = 0;
  private listeners = new Set<InventoryListener>();

  init(savedSlots?: (InventorySlot | null)[]) {
    this.slots = Array(TOTAL_INVENTORY_SIZE).fill(null);

    if (savedSlots && Array.isArray(savedSlots)) {
      const limit = Math.min(savedSlots.length, TOTAL_INVENTORY_SIZE);
      for (let i = 0; i < limit; i++) {
        const slot = savedSlots[i];
        this.slots[i] = slot ? { ...slot } : null;
      }
    }

    this.craftSize = 2;
    this.craftSlots = Array(4).fill(null);
    this.cursorItem = null;
    this.activeSlotIndex = 0;
    this.torchCooldownEnd = 0;
    this.notify();
  }

  setCraftSize(size: 2 | 3) {
    this.returnCraftingItems();
    this.craftSize = size;
    this.craftSlots = Array(size * size).fill(null);
    this.notify();
  }

  getCraftResult(): InventorySlot | null {
    const res = findCraftingRecipe(this.craftSlots, this.craftSize);
    return res ? { blockType: res.itemId, count: res.count } : null;
  }

  private canFitInSlots(itemId: number, count: number): boolean {
    const maxStack = getMaxStackSize(itemId);
    let free = 0;
    for (let i = 0; i < TOTAL_INVENTORY_SIZE; i++) {
      const s = this.slots[i];
      if (!s) {
        free += maxStack;
      } else if (s.blockType === itemId && s.count < maxStack) {
        free += maxStack - s.count;
      }
      if (free >= count) return true;
    }
    return false;
  }

  private consumeCraftIngredients() {
    for (let i = 0; i < this.craftSlots.length; i++) {
      const s = this.craftSlots[i];
      if (s) {
        s.count -= 1;
        if (s.count <= 0) {
          this.craftSlots[i] = null;
        }
      }
    }
  }

  takeCraftResult(craftAll = false) {
    let result = this.getCraftResult();
    if (!result) return;

    if (craftAll) {
      const targetId = result.blockType;
      let iterations = 0;
      while (
        result &&
        result.blockType === targetId &&
        iterations < 64 &&
        this.canFitInSlots(result.blockType, result.count)
      ) {
        this.addItem(result.blockType, result.count);
        this.consumeCraftIngredients();
        result = this.getCraftResult();
        iterations++;
      }
      this.notify();
      return;
    }

    const maxStack = getMaxStackSize(result.blockType);
    if (!this.cursorItem) {
      this.cursorItem = { ...result };
      this.consumeCraftIngredients();
      this.notify();
    } else if (
      this.cursorItem.blockType === result.blockType &&
      this.cursorItem.count + result.count <= maxStack
    ) {
      this.cursorItem.count += result.count;
      this.consumeCraftIngredients();
      this.notify();
    }
  }

  addItem(blockType: number, count: number = 1): number {
    if (blockType === 0) return count;
    const maxStack = getMaxStackSize(blockType);
    let remaining = count;

    for (let i = 0; i < TOTAL_INVENTORY_SIZE; i++) {
      const slot = this.slots[i];
      if (slot && slot.blockType === blockType && slot.count < maxStack) {
        const spaceLeft = maxStack - slot.count;
        if (remaining <= spaceLeft) {
          slot.count += remaining;
          this.notify();
          return 0;
        } else {
          slot.count = maxStack;
          remaining -= spaceLeft;
        }
      }
    }

    for (let i = 0; i < TOTAL_INVENTORY_SIZE; i++) {
      if (this.slots[i] === null) {
        if (remaining <= maxStack) {
          this.slots[i] = { blockType, count: remaining };
          this.notify();
          return 0;
        } else {
          this.slots[i] = { blockType, count: maxStack };
          remaining -= maxStack;
        }
      }
    }

    if (count !== remaining) this.notify();
    return remaining;
  }

  private interactWithSlotArray(
    targetArray: (InventorySlot | null)[],
    index: number,
    isRightClick: boolean,
  ) {
    if (index < 0 || index >= targetArray.length) return;

    const slot = targetArray[index];
    const cursor = this.cursorItem;

    if (!isRightClick) {
      if (!cursor && !slot) return;

      if (!cursor && slot) {
        this.cursorItem = { ...slot };
        targetArray[index] = null;
      } else if (cursor && !slot) {
        targetArray[index] = { ...cursor };
        this.cursorItem = null;
      } else if (cursor && slot) {
        if (cursor.blockType === slot.blockType) {
          const maxStack = getMaxStackSize(slot.blockType);
          const space = maxStack - slot.count;
          if (space > 0) {
            const move = Math.min(space, cursor.count);
            slot.count += move;
            cursor.count -= move;
            if (cursor.count <= 0) this.cursorItem = null;
          }
        } else {
          targetArray[index] = { ...cursor };
          this.cursorItem = { ...slot };
        }
      }
    } else {
      if (!cursor && slot) {
        const half = Math.ceil(slot.count / 2);
        this.cursorItem = { blockType: slot.blockType, count: half };
        slot.count -= half;
        if (slot.count <= 0) targetArray[index] = null;
      } else if (cursor && !slot) {
        targetArray[index] = { blockType: cursor.blockType, count: 1 };
        cursor.count -= 1;
        if (cursor.count <= 0) this.cursorItem = null;
      } else if (
        cursor &&
        slot &&
        cursor.blockType === slot.blockType &&
        slot.count < getMaxStackSize(slot.blockType)
      ) {
        slot.count += 1;
        cursor.count -= 1;
        if (cursor.count <= 0) this.cursorItem = null;
      }
    }

    this.notify();
  }

  clickSlot(index: number, isRightClick = false) {
    this.interactWithSlotArray(this.slots, index, isRightClick);
  }

  clickCraftSlot(index: number, isRightClick = false) {
    this.interactWithSlotArray(this.craftSlots, index, isRightClick);
  }

  returnCursorItem() {
    if (!this.cursorItem) return;
    const leftover = this.addItem(
      this.cursorItem.blockType,
      this.cursorItem.count,
    );
    if (leftover === 0) {
      this.cursorItem = null;
    } else {
      this.cursorItem.count = leftover;
    }
    this.notify();
  }

  returnCraftingItems() {
    let changed = false;
    for (let i = 0; i < this.craftSlots.length; i++) {
      const s = this.craftSlots[i];
      if (s) {
        const leftover = this.addItem(s.blockType, s.count);
        this.craftSlots[i] =
          leftover > 0 ? { blockType: s.blockType, count: leftover } : null;
        changed = true;
      }
    }
    if (changed) this.notify();
  }

  returnAllTempItems() {
    this.returnCursorItem();
    this.returnCraftingItems();
  }

  consumeActiveItem(): boolean {
    const slot = this.slots[this.activeSlotIndex];
    if (slot && slot.count > 0) {
      slot.count -= 1;
      if (slot.count <= 0) {
        this.slots[this.activeSlotIndex] = null;
      }
      this.notify();
      return true;
    }
    return false;
  }

  consumeSlot(index: number, amount: number = 1): InventorySlot | null {
    if (index < 0 || index >= TOTAL_INVENTORY_SIZE || amount <= 0) return null;
    const slot = this.slots[index];
    if (!slot || slot.count <= 0) return null;

    const takenCount = Math.min(amount, slot.count);
    const takenItem: InventorySlot = {
      blockType: slot.blockType,
      count: takenCount,
    };

    slot.count -= takenCount;
    if (slot.count <= 0) {
      this.slots[index] = null;
    }

    this.notify();
    return takenItem;
  }

  takeCursorItem(): InventorySlot | null {
    if (!this.cursorItem) return null;
    const item = { ...this.cursorItem };
    this.cursorItem = null;
    this.notify();
    return item;
  }

  canPlaceTorch(): boolean {
    return performance.now() >= this.torchCooldownEnd;
  }

  startTorchCooldown() {
    this.torchCooldownEnd = performance.now() + TORCH_COOLDOWN_MS;
    this.notify();
  }

  setActiveSlot(index: number) {
    if (index >= 0 && index < HOTBAR_SIZE) {
      this.activeSlotIndex = index;
      this.notify();
    }
  }

  getActiveItem(): InventorySlot | null {
    return this.slots[this.activeSlotIndex];
  }

  subscribe(listener: InventoryListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const inventoryStore = new InventoryStore();

export function getDropType(brokenBlockType: number): number {
  return getBlockDropId(brokenBlockType);
}
