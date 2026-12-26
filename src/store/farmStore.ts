import {
  BLOCK_FARMLAND,
  BLOCK_FARMLAND_MOIST,
  BLOCK_WHEAT_7,
  isFarmlandBlock,
  isWaterBlock,
  isWheatBlock,
} from "../utils/constants";
import { blockStore } from "./blockStore";
import { getGlobalBlock } from "./chunkStore";

// 7 переходов стадий (0 -> 7) ровно за 60 секунд
export const WHEAT_TOTAL_GROW_SECONDS = 60;
export const WHEAT_STAGE_SECONDS = WHEAT_TOTAL_GROW_SECONDS / 7;
const HYDRATION_RADIUS = 4;
const HYDRATION_CHECK_INTERVAL = 1.0;

function toKey(x: number, y: number, z: number): string {
  return `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;
}

class FarmStore {
  private farmlands = new Set<string>();
  private crops = new Map<string, number>();
  private hydrationTimer = 0;

  // При загрузке мира восстанавливаем отслеживание грядок и пшеницы из blockStore
  init() {
    this.farmlands.clear();
    this.crops.clear();
    this.hydrationTimer = 0;

    const buf = blockStore.getBlocksBuffer();
    for (let i = 0; i < buf.length; i += 4) {
      const x = buf[i];
      const y = buf[i + 1];
      const z = buf[i + 2];
      const type = buf[i + 3];
      const key = toKey(x, y, z);

      if (isFarmlandBlock(type)) {
        this.farmlands.add(key);
      } else if (isWheatBlock(type) && type < BLOCK_WHEAT_7) {
        this.crops.set(key, 0);
      }
    }
  }

  addFarmland(x: number, y: number, z: number) {
    this.farmlands.add(toKey(x, y, z));
  }

  addCrop(x: number, y: number, z: number) {
    this.crops.set(toKey(x, y, z), 0);
  }

  removeBlock(x: number, y: number, z: number) {
    const key = toKey(x, y, z);
    this.farmlands.delete(key);
    this.crops.delete(key);
  }

  // Проверка воды в радиусе 4 блоков по горизонтали на том же уровне Y (не вглубь)
  isHydrated(x: number, y: number, z: number): boolean {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);

    for (let dx = -HYDRATION_RADIUS; dx <= HYDRATION_RADIUS; dx++) {
      for (let dz = -HYDRATION_RADIUS; dz <= HYDRATION_RADIUS; dz++) {
        if (dx === 0 && dz === 0) continue;
        const b = getGlobalBlock(gx + dx, gy, gz + dz);
        if (isWaterBlock(b)) return true;
      }
    }
    return false;
  }

  tick(dt: number) {
    if (dt <= 0) return;

    // 1. Проверка увлажнения / высыхания грядок раз в секунду
    if (this.farmlands.size > 0) {
      this.hydrationTimer += dt;
      if (this.hydrationTimer >= HYDRATION_CHECK_INTERVAL) {
        this.hydrationTimer = 0;

        for (const key of this.farmlands) {
          const [x, y, z] = key.split(",").map(Number);
          const curr = getGlobalBlock(x, y, z);
          if (curr === -1) continue;

          if (!isFarmlandBlock(curr)) {
            this.farmlands.delete(key);
            continue;
          }

          const desired = this.isHydrated(x, y, z)
            ? BLOCK_FARMLAND_MOIST
            : BLOCK_FARMLAND;

          if (desired !== curr) {
            blockStore.placeBlock(x, y, z, desired);
          }
        }
      }
    }

    // 2. Рост пшеницы только на влажной грядке (BLOCK_FARMLAND_MOIST)
    if (this.crops.size > 0) {
      for (const [key, elapsed] of this.crops.entries()) {
        const [x, y, z] = key.split(",").map(Number);
        const curr = getGlobalBlock(x, y, z);
        if (curr === -1) continue;

        if (!isWheatBlock(curr) || curr >= BLOCK_WHEAT_7) {
          this.crops.delete(key);
          continue;
        }

        const below = getGlobalBlock(x, y - 1, z);
        if (below !== BLOCK_FARMLAND_MOIST) continue;

        const nextElapsed = elapsed + dt;
        if (nextElapsed >= WHEAT_STAGE_SECONDS) {
          const nextStage = curr + 1;
          blockStore.placeBlock(x, y, z, nextStage);

          if (nextStage >= BLOCK_WHEAT_7) {
            this.crops.delete(key);
          } else {
            this.crops.set(key, nextElapsed - WHEAT_STAGE_SECONDS);
          }
        } else {
          this.crops.set(key, nextElapsed);
        }
      }
    }
  }
}

export const farmStore = new FarmStore();
