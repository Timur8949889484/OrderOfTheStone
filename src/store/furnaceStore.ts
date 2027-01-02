import {
  ITEM_BUCKET,
  ITEM_LAVA_BUCKET,
  getFurnaceLitVariant,
  getMaxStackSize,
  isFurnaceBlock,
} from "../utils/constants";
import {
  SMELT_TIME_SECONDS,
  getFuelBurnTime,
  getSmeltResult,
  isFuel,
  isSmeltable,
} from "../utils/smeltingRecipes";
import { blockStore } from "./blockStore";
import { inventoryStore, type InventorySlot } from "./inventoryStore";

export interface FurnaceState {
  input: InventorySlot | null;
  fuel: InventorySlot | null;
  output: InventorySlot | null;
  burnTimeRemaining: number;
  burnTimeTotal: number;
  smeltProgress: number;
}

type FurnaceListener = () => void;

const createEmptyFurnace = (): FurnaceState => ({
  input: null,
  fuel: null,
  output: null,
  burnTimeRemaining: 0,
  burnTimeTotal: 0,
  smeltProgress: 0,
});

export function getFurnaceKey(x: number, y: number, z: number): string {
  return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;
}

class FurnaceStore {
  private furnaces = new Map<string, FurnaceState>();
  private listeners = new Set<FurnaceListener>();
  public version = 0;

  init(savedFurnaces?: Record<string, FurnaceState> | null) {
    this.furnaces.clear();
    if (savedFurnaces && typeof savedFurnaces === "object") {
      for (const [key, state] of Object.entries(savedFurnaces)) {
        if (!state) continue;
        this.furnaces.set(key, {
          input: state.input ? { ...state.input } : null,
          fuel: state.fuel ? { ...state.fuel } : null,
          output: state.output ? { ...state.output } : null,
          burnTimeRemaining: Number(state.burnTimeRemaining) || 0,
          burnTimeTotal: Number(state.burnTimeTotal) || 0,
          smeltProgress: Number(state.smeltProgress) || 0,
        });
      }
    }
    this.version = 0;
    this.notify();
  }

  getFurnace(key: string): FurnaceState {
    const existing = this.furnaces.get(key);
    if (existing) return existing;
    return createEmptyFurnace();
  }

  private getOrCreateFurnace(key: string): FurnaceState {
    let f = this.furnaces.get(key);
    if (!f) {
      f = createEmptyFurnace();
      this.furnaces.set(key, f);
    }
    return f;
  }

  getAllFurnaces(): Record<string, FurnaceState> {
    const out: Record<string, FurnaceState> = {};
    for (const [key, f] of this.furnaces.entries()) {
      if (f.input || f.fuel || f.output || f.burnTimeRemaining > 0) {
        out[key] = {
          input: f.input ? { ...f.input } : null,
          fuel: f.fuel ? { ...f.fuel } : null,
          output: f.output ? { ...f.output } : null,
          burnTimeRemaining: f.burnTimeRemaining,
          burnTimeTotal: f.burnTimeTotal,
          smeltProgress: f.smeltProgress,
        };
      }
    }
    return out;
  }

  removeFurnace(x: number, y: number, z: number): InventorySlot[] {
    const key = getFurnaceKey(x, y, z);
    const f = this.furnaces.get(key);
    if (!f) return [];

    const drops: InventorySlot[] = [];
    if (f.input && f.input.count > 0) drops.push({ ...f.input });
    if (f.fuel && f.fuel.count > 0) drops.push({ ...f.fuel });
    if (f.output && f.output.count > 0) drops.push({ ...f.output });

    this.furnaces.delete(key);
    this.version++;
    this.notify();
    return drops;
  }

  clickSlot(
    key: string,
    slotName: "input" | "fuel",
    isRightClick = false,
  ): void {
    const f = this.getOrCreateFurnace(key);
    const slot = f[slotName];
    const cursor = inventoryStore.cursorItem;

    if (slotName === "fuel" && cursor && !isFuel(cursor.blockType)) {
      return;
    }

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

    f[slotName] = nextSlot;
    inventoryStore.setCursorItem(nextCursor);
    this.version++;
    this.notify();
  }

  clickOutputSlot(key: string, takeAll = false): void {
    const f = this.furnaces.get(key);
    if (!f || !f.output || f.output.count <= 0) return;

    if (takeAll) {
      const leftover = inventoryStore.addItem(
        f.output.blockType,
        f.output.count,
      );
      f.output =
        leftover > 0
          ? { blockType: f.output.blockType, count: leftover }
          : null;
      this.version++;
      this.notify();
      return;
    }

    const cursor = inventoryStore.cursorItem;
    if (!cursor) {
      inventoryStore.setCursorItem({ ...f.output });
      f.output = null;
      this.version++;
      this.notify();
    } else if (cursor.blockType === f.output.blockType) {
      const maxStack = getMaxStackSize(cursor.blockType);
      const space = maxStack - cursor.count;
      if (space > 0) {
        const move = Math.min(space, f.output.count);
        inventoryStore.setCursorItem({
          blockType: cursor.blockType,
          count: cursor.count + move,
        });
        f.output.count -= move;
        if (f.output.count <= 0) f.output = null;
        this.version++;
        this.notify();
      }
    }
  }

  quickMoveFromInventory(key: string, invIndex: number): boolean {
    const invSlot = inventoryStore.slots[invIndex];
    if (!invSlot || invSlot.count <= 0) return false;

    const itemId = invSlot.blockType;
    const f = this.getOrCreateFurnace(key);

    let targetSlot: "input" | "fuel" | null = null;
    if (isSmeltable(itemId)) {
      if (
        !f.input ||
        (f.input.blockType === itemId &&
          f.input.count < getMaxStackSize(itemId))
      ) {
        targetSlot = "input";
      }
    }
    if (!targetSlot && isFuel(itemId)) {
      if (
        !f.fuel ||
        (f.fuel.blockType === itemId && f.fuel.count < getMaxStackSize(itemId))
      ) {
        targetSlot = "fuel";
      }
    }

    if (!targetSlot) return false;

    const current = f[targetSlot];
    const maxStack = getMaxStackSize(itemId);
    const space = current ? maxStack - current.count : maxStack;
    if (space <= 0) return false;

    const taken = inventoryStore.consumeSlot(invIndex, space);
    if (!taken) return false;

    f[targetSlot] = {
      blockType: itemId,
      count: (current?.count ?? 0) + taken.count,
    };
    this.version++;
    this.notify();
    return true;
  }

  tick(dt: number): void {
    if (this.furnaces.size === 0 || dt <= 0) return;

    let shouldNotifyUI = false;
    let shouldSave = false;

    for (const [key, f] of this.furnaces.entries()) {
      const wasBurning = f.burnTimeRemaining > 0;

      if (f.burnTimeRemaining > 0) {
        f.burnTimeRemaining = Math.max(0, f.burnTimeRemaining - dt);
        shouldNotifyUI = true;
      }

      const resultId =
        f.input && f.input.count > 0 ? getSmeltResult(f.input.blockType) : null;
      const canOutput =
        resultId !== null &&
        (!f.output ||
          (f.output.blockType === resultId &&
            f.output.count < getMaxStackSize(resultId)));

      if (f.burnTimeRemaining <= 0 && canOutput && f.fuel && f.fuel.count > 0) {
        const fuelTime = getFuelBurnTime(f.fuel.blockType);
        if (fuelTime > 0) {
          if (f.fuel.blockType === ITEM_LAVA_BUCKET) {
            f.fuel = { blockType: ITEM_BUCKET, count: 1 };
          } else {
            f.fuel.count -= 1;
            if (f.fuel.count <= 0) f.fuel = null;
          }
          f.burnTimeRemaining = fuelTime;
          f.burnTimeTotal = fuelTime;
          shouldNotifyUI = true;
          shouldSave = true;
        }
      }

      if (f.burnTimeRemaining > 0 && canOutput && resultId !== null) {
        f.smeltProgress += dt;
        shouldNotifyUI = true;

        while (
          f.smeltProgress >= SMELT_TIME_SECONDS &&
          f.input &&
          f.input.count > 0 &&
          (!f.output ||
            (f.output.blockType === resultId &&
              f.output.count < getMaxStackSize(resultId)))
        ) {
          f.smeltProgress -= SMELT_TIME_SECONDS;
          f.input.count -= 1;
          if (f.input.count <= 0) f.input = null;

          if (!f.output) {
            f.output = { blockType: resultId, count: 1 };
          } else {
            f.output.count += 1;
          }
          shouldSave = true;
        }

        if (
          !f.input ||
          (f.output && f.output.count >= getMaxStackSize(resultId))
        ) {
          f.smeltProgress = 0;
        }
      } else if (f.smeltProgress > 0) {
        f.smeltProgress = Math.max(0, f.smeltProgress - dt * 2);
        shouldNotifyUI = true;
      }

      const isBurningNow = f.burnTimeRemaining > 0;
      if (wasBurning !== isBurningNow) {
        const [gx, gy, gz] = key.split(",").map(Number);
        const currBlock = blockStore.getBlock(gx, gy, gz);
        if (currBlock !== undefined && isFurnaceBlock(currBlock)) {
          const nextBlock = getFurnaceLitVariant(currBlock, isBurningNow);
          if (nextBlock !== currBlock) {
            blockStore.placeBlock(gx, gy, gz, nextBlock);
          }
        }
        shouldNotifyUI = true;
      }
    }

    if (shouldSave) {
      this.version++;
    }
    if (shouldNotifyUI && this.listeners.size > 0) {
      this.notify();
    }
  }

  subscribe(listener: FurnaceListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const furnaceStore = new FurnaceStore();
