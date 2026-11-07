import { BLOCK_GRASS, BLOCK_DIRT, BLOCK_OAK_LEAVES } from "../utils/constants";

export const MAX_STACK = 64;
export const HOTBAR_SIZE = 9;

export interface InventorySlot {
  blockType: number;
  count: number;
}

type InventoryListener = () => void;

class InventoryStore {
  public slots: (InventorySlot | null)[] = Array(HOTBAR_SIZE).fill(null);
  public activeSlotIndex: number = 0;
  private listeners = new Set<InventoryListener>();

  init(savedSlots?: (InventorySlot | null)[]) {
    if (savedSlots && savedSlots.length === HOTBAR_SIZE) {
      this.slots = savedSlots.map((slot) => (slot ? { ...slot } : null));
    } else {
      // ИНВЕНТАРЬ ТЕПЕРЬ ПУСТОЙ ПРИ СТАРТЕ!
      this.slots = Array(HOTBAR_SIZE).fill(null);
    }
    this.activeSlotIndex = 0;
    this.notify();
  }

  addItem(blockType: number, count: number = 1): number {
    if (blockType === 0) return count;
    let remaining = count;

    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const slot = this.slots[i];
      if (slot && slot.blockType === blockType && slot.count < MAX_STACK) {
        const spaceLeft = MAX_STACK - slot.count;
        if (remaining <= spaceLeft) {
          slot.count += remaining;
          this.notify();
          return 0;
        } else {
          slot.count = MAX_STACK;
          remaining -= spaceLeft;
        }
      }
    }

    for (let i = 0; i < HOTBAR_SIZE; i++) {
      if (this.slots[i] === null) {
        if (remaining <= MAX_STACK) {
          this.slots[i] = { blockType, count: remaining };
          this.notify();
          return 0;
        } else {
          this.slots[i] = { blockType, count: MAX_STACK };
          remaining -= MAX_STACK;
        }
      }
    }

    if (count !== remaining) this.notify();
    return remaining;
  }

  // НОВОЕ: Расходуем предмет при строительстве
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
  switch (brokenBlockType) {
    case BLOCK_GRASS:
      return BLOCK_DIRT;
    case BLOCK_OAK_LEAVES:
      return 0;
    default:
      return brokenBlockType;
  }
}
