import {
  BLOCK_AIR,
  BLOCK_COBBLESTONE,
  BLOCK_LAVA,
  BLOCK_STONE,
  BLOCK_WATER,
  BLOCK_WATER_FLOW_1,
  BLOCK_WATER_FLOW_7,
  BLOCK_WATER_FALL,
  isWaterBlock,
  isLavaBlock,
  isTorchBlock,
  isFireBlock,
} from "./constants";
import { getWorldConfig } from "./worldConfig";
import { getGlobalBlock } from "../store/chunkStore";
import { blockStore } from "../store/blockStore";
import { packBlockKey } from "./coordKey";

const MAX_UPDATES_PER_TICK = 96;

const HORIZONTAL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

class WaterFlowManager {
  private queue: { x: number; y: number; z: number }[] = [];
  private queuedKeys = new Set<number>();

  private enqueue(x: number, y: number, z: number) {
    const { mapSize, minY, maxY } = getWorldConfig();
    if (
      x < 0 ||
      x >= mapSize ||
      z < 0 ||
      z >= mapSize ||
      y < minY ||
      y > maxY
    ) {
      return;
    }
    const key = packBlockKey(x, y, z);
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

    const { mapSize, minY, maxY } = getWorldConfig();
    const batchSize = Math.min(this.queue.length, MAX_UPDATES_PER_TICK);
    const currentBatch = this.queue.splice(0, batchSize);
    for (const pos of currentBatch) {
      this.queuedKeys.delete(packBlockKey(pos.x, pos.y, pos.z));
    }

    const changes: { x: number; y: number; z: number; type: number }[] = [];
    const nextToNotify: { x: number; y: number; z: number }[] = [];
    const deferredSpread: { x: number; y: number; z: number }[] = [];

    for (const { x, y, z } of currentBatch) {
      const curr = getGlobalBlock(x, y, z);
      if (curr === -1) continue;

      const above = y < maxY ? getGlobalBlock(x, y + 1, z) : BLOCK_AIR;
      const below = y > minY ? getGlobalBlock(x, y - 1, z) : -1;
      if (above === -1 || (y > minY && below === -1)) continue;

      let desired: number;

      if (curr === BLOCK_WATER) {
        desired = BLOCK_WATER;
      } else if (
        curr === BLOCK_AIR ||
        isFireBlock(curr) ||
        isWaterBlock(curr)
      ) {
        let minNeighbor = 99;
        let sourceNeighbors = 0;
        let unloadedNeighbor = false;

        for (const [dx, dz] of HORIZONTAL_DIRS) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx < 0 || nx >= mapSize || nz < 0 || nz >= mapSize) continue;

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
            const nbBelow = y > minY ? getGlobalBlock(nx, y - 1, nz) : 1;
            if (
              nbBelow === BLOCK_AIR ||
              isFireBlock(nbBelow) ||
              nbBelow === BLOCK_WATER_FALL ||
              (nbBelow >= BLOCK_WATER_FLOW_1 && nbBelow <= BLOCK_WATER_FLOW_7)
            ) {
              continue;
            }
          }

          if (nbSpread < minNeighbor) {
            minNeighbor = nbSpread;
          }
        }

        if (unloadedNeighbor) continue;

        const belowSupportsSource =
          y === minY ||
          below === BLOCK_WATER ||
          (below > 0 && !isWaterBlock(below) && !isTorchBlock(below));

        if (sourceNeighbors >= 2 && belowSupportsSource) {
          desired = BLOCK_WATER;
        } else if (isWaterBlock(above)) {
          desired = BLOCK_WATER_FALL;
        } else {
          const newLevel = minNeighbor + 1;
          desired = newLevel <= 7 ? BLOCK_WATER + newLevel : BLOCK_AIR;
        }

        if (isFireBlock(curr) && !isWaterBlock(desired)) {
          continue;
        }
      } else if (isLavaBlock(curr)) {
        const hasWaterAdjacent =
          isWaterBlock(above) ||
          HORIZONTAL_DIRS.some(([dx, dz]) =>
            isWaterBlock(getGlobalBlock(x + dx, y, z + dz)),
          );
        if (hasWaterAdjacent) {
          desired = curr === BLOCK_LAVA ? BLOCK_STONE : BLOCK_COBBLESTONE;
        } else {
          continue;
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
          y > minY &&
          (below === BLOCK_AIR ||
            isFireBlock(below) ||
            isLavaBlock(below) ||
            (below >= BLOCK_WATER_FLOW_1 && below <= BLOCK_WATER_FLOW_7))
        ) {
          this.enqueue(x, y - 1, z);
        }
        const canSpreadHorizontally =
          effectiveBlock === BLOCK_WATER ||
          (below !== BLOCK_AIR &&
            below !== BLOCK_WATER_FALL &&
            !(below >= BLOCK_WATER_FLOW_1 && below <= BLOCK_WATER_FLOW_7));

        if (canSpreadHorizontally && this.getSpreadLevel(effectiveBlock) < 7) {
          for (const [dx, dz] of HORIZONTAL_DIRS) {
            const nx = x + dx;
            const nz = z + dz;
            if (nx < 0 || nx >= mapSize || nz < 0 || nz >= mapSize) continue;
            const nb = getGlobalBlock(nx, y, nz);
            if (
              nb === BLOCK_AIR ||
              isFireBlock(nb) ||
              isLavaBlock(nb) ||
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
