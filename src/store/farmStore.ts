import {
  BLOCK_AIR,
  BLOCK_DIRT,
  BLOCK_FARMLAND,
  BLOCK_FARMLAND_MOIST,
  BLOCK_GRASS,
  BLOCK_SAND,
  BLOCK_SUGAR_CANE,
  BLOCK_WHEAT_7,
  BLOCK_CARROT_3,
  isFarmlandBlock,
  isSugarCaneBlock,
  isWaterBlock,
  isWheatBlock,
  isCarrotBlock,
} from "../utils/constants";
import {
  packBlockKey,
  unpackBlockX,
  unpackBlockY,
  unpackBlockZ,
} from "../utils/coordKey";
import { blockStore } from "./blockStore";
import { getGlobalBlock } from "./chunkStore";
import { getWorldConfig } from "../utils/worldConfig";

// 7 переходов стадий (0 -> 7) ровно за 60 секунд
export const WHEAT_TOTAL_GROW_SECONDS = 60;
export const WHEAT_STAGE_SECONDS = WHEAT_TOTAL_GROW_SECONDS / 7;
export const CARROT_TOTAL_GROW_SECONDS = 60;
export const CARROT_STAGE_SECONDS = CARROT_TOTAL_GROW_SECONDS / 3;
export const SUGAR_CANE_GROW_SECONDS = 15;
export const SUGAR_CANE_MAX_HEIGHT = 8;
const HYDRATION_RADIUS = 4;
const HYDRATION_CHECK_INTERVAL = 1.0;

class FarmStore {
  private farmlands = new Set<number>();
  private crops = new Map<number, number>();
  private sugarCanes = new Map<number, number>();
  private hydrationTimer = 0;

  // При загрузке мира восстанавливаем отслеживание грядок, пшеницы и посаженного тростника из blockStore
  init() {
    this.farmlands.clear();
    this.crops.clear();
    this.sugarCanes.clear();
    this.hydrationTimer = 0;

    const buf = blockStore.getBlocksBuffer();
    for (let i = 0; i < buf.length; i += 4) {
      const x = buf[i];
      const y = buf[i + 1];
      const z = buf[i + 2];
      const type = buf[i + 3];
      const key = packBlockKey(x, y, z);

      if (isFarmlandBlock(type)) {
        this.farmlands.add(key);
      } else if (isWheatBlock(type) && type < BLOCK_WHEAT_7) {
        this.crops.set(key, 0);
      } else if (isCarrotBlock(type) && type < BLOCK_CARROT_3) {
        this.crops.set(key, 0);
      } else if (isSugarCaneBlock(type)) {
        if (blockStore.getBlock(x, y - 1, z) !== BLOCK_SUGAR_CANE) {
          this.sugarCanes.set(key, 0);
        }
      }
    }
  }

  addFarmland(x: number, y: number, z: number) {
    this.farmlands.add(
      packBlockKey(Math.round(x), Math.round(y), Math.round(z)),
    );
  }

  addCrop(x: number, y: number, z: number) {
    this.crops.set(
      packBlockKey(Math.round(x), Math.round(y), Math.round(z)),
      0,
    );
  }

  addSugarCane(x: number, y: number, z: number) {
    this.sugarCanes.set(
      packBlockKey(Math.round(x), Math.round(y), Math.round(z)),
      0,
    );
  }

  isValidSugarCaneGround(blockType: number): boolean {
    return (
      blockType === BLOCK_GRASS ||
      blockType === BLOCK_DIRT ||
      blockType === BLOCK_SAND
    );
  }

  hasAdjacentWater(x: number, y: number, z: number): boolean {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    return (
      isWaterBlock(getGlobalBlock(gx + 1, gy, gz)) ||
      isWaterBlock(getGlobalBlock(gx - 1, gy, gz)) ||
      isWaterBlock(getGlobalBlock(gx, gy, gz + 1)) ||
      isWaterBlock(getGlobalBlock(gx, gy, gz - 1))
    );
  }

  removeBlock(x: number, y: number, z: number) {
    const key = packBlockKey(Math.round(x), Math.round(y), Math.round(z));
    this.farmlands.delete(key);
    this.crops.delete(key);
    this.sugarCanes.delete(key);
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
          const x = unpackBlockX(key);
          const y = unpackBlockY(key);
          const z = unpackBlockZ(key);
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

    // 2. Рост пшеницы и моркови только на влажной грядке (BLOCK_FARMLAND_MOIST)
    if (this.crops.size > 0) {
      for (const [key, elapsed] of this.crops.entries()) {
        const x = unpackBlockX(key);
        const y = unpackBlockY(key);
        const z = unpackBlockZ(key);
        const curr = getGlobalBlock(x, y, z);
        if (curr === -1) continue;

        const isWheat = isWheatBlock(curr);
        const isCarrot = isCarrotBlock(curr);
        if (
          (!isWheat && !isCarrot) ||
          (isWheat && curr >= BLOCK_WHEAT_7) ||
          (isCarrot && curr >= BLOCK_CARROT_3)
        ) {
          this.crops.delete(key);
          continue;
        }

        const below = getGlobalBlock(x, y - 1, z);
        if (below !== BLOCK_FARMLAND_MOIST) continue;

        const stageSeconds = isCarrot
          ? CARROT_STAGE_SECONDS
          : WHEAT_STAGE_SECONDS;
        const maxStage = isCarrot ? BLOCK_CARROT_3 : BLOCK_WHEAT_7;
        const nextElapsed = elapsed + dt;
        if (nextElapsed >= stageSeconds) {
          const nextStage = curr + 1;
          blockStore.placeBlock(x, y, z, nextStage);

          if (nextStage >= maxStage) {
            this.crops.delete(key);
          } else {
            this.crops.set(key, nextElapsed - stageSeconds);
          }
        } else {
          this.crops.set(key, nextElapsed);
        }
      }
    }

    // 3. Рост посаженного игроком тростника (+1 блок каждые 15 сек, макс. 8 в высоту, вода в упор)
    if (this.sugarCanes.size > 0) {
      const { maxY } = getWorldConfig();
      for (const [key, elapsed] of this.sugarCanes.entries()) {
        const x = unpackBlockX(key);
        const y = unpackBlockY(key);
        const z = unpackBlockZ(key);
        const curr = getGlobalBlock(x, y, z);
        if (curr === -1) continue;

        if (!isSugarCaneBlock(curr)) {
          this.sugarCanes.delete(key);
          continue;
        }

        // Находим землю/песок под колонкой
        let groundY = y - 1;
        let steps = 0;
        while (
          steps < SUGAR_CANE_MAX_HEIGHT + 4 &&
          getGlobalBlock(x, groundY, z) === BLOCK_SUGAR_CANE
        ) {
          groundY--;
          steps++;
        }

        const groundBlock = getGlobalBlock(x, groundY, z);
        if (groundBlock === -1) continue;
        if (
          !this.isValidSugarCaneGround(groundBlock) ||
          !this.hasAdjacentWater(x, groundY, z)
        ) {
          continue;
        }

        // Находим верхнюю точку колонки
        let topY = y;
        while (
          topY < maxY &&
          getGlobalBlock(x, topY + 1, z) === BLOCK_SUGAR_CANE
        ) {
          topY++;
        }

        const totalHeight = topY - groundY;
        if (totalHeight >= SUGAR_CANE_MAX_HEIGHT) {
          this.sugarCanes.delete(key);
          continue;
        }

        if (topY >= maxY || getGlobalBlock(x, topY + 1, z) !== BLOCK_AIR) {
          continue;
        }

        const nextElapsed = elapsed + dt;
        if (nextElapsed >= SUGAR_CANE_GROW_SECONDS) {
          blockStore.placeBlock(x, topY + 1, z, BLOCK_SUGAR_CANE);
          if (totalHeight + 1 >= SUGAR_CANE_MAX_HEIGHT) {
            this.sugarCanes.delete(key);
          } else {
            this.sugarCanes.set(key, nextElapsed - SUGAR_CANE_GROW_SECONDS);
          }
        } else {
          this.sugarCanes.set(key, nextElapsed);
        }
      }
    }
  }
}

export const farmStore = new FarmStore();
