import {
  MAP_SIZE,
  BLOCK_AIR,
  BLOCK_WATER,
  BLOCK_WATER_FLOW_1,
  BLOCK_WATER_FLOW_7,
  BLOCK_WATER_FALL,
  isWaterBlock,
  isTorchBlock,
} from "./constants";
import { BOTTOM_STONE_Y } from "./terrain";
import { getGlobalBlock } from "../store/chunkStore";
import { blockStore } from "../store/blockStore";

const MAX_BUILD_Y = 128;
const MAX_UPDATES_PER_TICK = 96;

const HORIZONTAL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

class WaterFlowManager {
  private queue: { x: number; y: number; z: number }[] = [];
  private queuedKeys = new Set<string>();

  private enqueue(x: number, y: number, z: number) {
    if (
      x < 0 ||
      x >= MAP_SIZE ||
      z < 0 ||
      z >= MAP_SIZE ||
      y < BOTTOM_STONE_Y ||
      y > MAX_BUILD_Y
    ) {
      return;
    }
    const key = `${x},${y},${z}`;
    if (this.queuedKeys.has(key)) return;
    this.queuedKeys.add(key);
    this.queue.push({ x, y, z });
  }

  public notifyNeighbors(x: number, y: number, z: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);

    this.enqueue(gx, gy, gz);
    this.enqueue(gx + 1, gy, gz);
    this.enqueue(gx - 1, gy, gz);
    this.enqueue(gx, gy + 1, gz);
    this.enqueue(gx, gy - 1, gz);
    this.enqueue(gx, gy, gz + 1);
    this.enqueue(gx, gy, gz - 1);
  }

  public reset() {
    this.queue = [];
    this.queuedKeys.clear();
  }

  private getSpreadLevel(b: number): number {
    if (b === BLOCK_WATER || b === BLOCK_WATER_FALL) return 0;
    if (b >= BLOCK_WATER_FLOW_1 && b <= BLOCK_WATER_FLOW_7) {
      return b - BLOCK_WATER;
    }
    return 99;
  }

  public tick(allowSpread = true) {
    if (this.queue.length === 0) return;

    const batchSize = Math.min(this.queue.length, MAX_UPDATES_PER_TICK);
    const currentBatch = this.queue.splice(0, batchSize);
    for (const pos of currentBatch) {
      this.queuedKeys.delete(`${pos.x},${pos.y},${pos.z}`);
    }

    const changes: { x: number; y: number; z: number; type: number }[] = [];
    const nextToNotify: { x: number; y: number; z: number }[] = [];
    const deferredSpread: { x: number; y: number; z: number }[] = [];

    for (const { x, y, z } of currentBatch) {
      const curr = getGlobalBlock(x, y, z);
      if (curr === -1) continue;

      const above = y < MAX_BUILD_Y ? getGlobalBlock(x, y + 1, z) : BLOCK_AIR;
      const below = y > BOTTOM_STONE_Y ? getGlobalBlock(x, y - 1, z) : -1;
      if (above === -1 || (y > BOTTOM_STONE_Y && below === -1)) continue;

      let desired: number;

      if (curr === BLOCK_WATER) {
        desired = BLOCK_WATER;
      } else if (curr === BLOCK_AIR || isWaterBlock(curr)) {
        let minNeighbor = 99;
        let sourceNeighbors = 0;
        let unloadedNeighbor = false;

        for (const [dx, dz] of HORIZONTAL_DIRS) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx < 0 || nx >= MAP_SIZE || nz < 0 || nz >= MAP_SIZE) continue;

          const nb = getGlobalBlock(nx, y, nz);
          if (nb === -1) {
            unloadedNeighbor = true;
            break;
          }
          if (!isWaterBlock(nb)) continue;

          if (nb === BLOCK_WATER) {
            sourceNeighbors++;
          }

          const nbSpread = this.getSpreadLevel(nb);
          if (nbSpread > 0) {
            const nbBelow =
              y > BOTTOM_STONE_Y ? getGlobalBlock(nx, y - 1, nz) : 1;
            if (nbBelow === BLOCK_AIR || isWaterBlock(nbBelow)) {
              continue;
            }
          }

          if (nbSpread < minNeighbor) {
            minNeighbor = nbSpread;
          }
        }

        if (unloadedNeighbor) continue;

        const belowSupportsSource =
          y === BOTTOM_STONE_Y ||
          below === BLOCK_WATER ||
          (below > 0 && !isWaterBlock(below) && !isTorchBlock(below));

        if (sourceNeighbors >= 2 && belowSupportsSource) {
          desired = BLOCK_WATER;
        } else if (isWaterBlock(above)) {
          desired = BLOCK_WATER_FALL;
        } else {
          // Плавный шаг +1 (без перескоков и торчащих кубиков)
          const newLevel = minNeighbor + 1;
          desired = newLevel <= 7 ? BLOCK_WATER + newLevel : BLOCK_AIR;
        }
      } else {
        continue;
      }

      const isSpreadingChange =
        isWaterBlock(desired) &&
        (!isWaterBlock(curr) ||
          this.getSpreadLevel(desired) < this.getSpreadLevel(curr));

      if (isSpreadingChange && !allowSpread) {
        deferredSpread.push({ x, y, z });
        continue;
      }

      if (desired !== curr) {
        changes.push({ x, y, z, type: desired });
        nextToNotify.push({ x, y, z });
      }

      const effectiveBlock = desired;
      if (isWaterBlock(effectiveBlock)) {
        if (
          y > BOTTOM_STONE_Y &&
          (below === BLOCK_AIR ||
            (below >= BLOCK_WATER_FLOW_1 && below <= BLOCK_WATER_FLOW_7))
        ) {
          this.enqueue(x, y - 1, z);
        }

        const canSpreadHorizontally =
          effectiveBlock === BLOCK_WATER ||
          (below !== BLOCK_AIR && !isWaterBlock(below));

        if (canSpreadHorizontally && this.getSpreadLevel(effectiveBlock) < 7) {
          for (const [dx, dz] of HORIZONTAL_DIRS) {
            const nx = x + dx;
            const nz = z + dz;
            if (nx < 0 || nx >= MAP_SIZE || nz < 0 || nz >= MAP_SIZE) continue;
            const nb = getGlobalBlock(nx, y, nz);
            if (
              nb === BLOCK_AIR ||
              (isWaterBlock(nb) &&
                this.getSpreadLevel(nb) >
                  this.getSpreadLevel(effectiveBlock) + 1)
            ) {
              this.enqueue(nx, y, nz);
            }
          }
        }
      }
    }

    for (const pos of deferredSpread) {
      this.enqueue(pos.x, pos.y, pos.z);
    }

    if (changes.length > 0) {
      blockStore.setBlocksBatch(changes);
      for (const pos of nextToNotify) {
        this.notifyNeighbors(pos.x, pos.y, pos.z);
      }
    }
  }
}

export const waterFlow = new WaterFlowManager();
