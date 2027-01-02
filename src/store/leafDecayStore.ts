import {
  BLOCK_AIR,
  BLOCK_OAK_LEAVES,
  BLOCK_OAK_LOG,
  BLOCK_SIZE,
  ITEM_APPLE,
} from "../utils/constants";
import {
  packBlockKey,
  unpackBlockX,
  unpackBlockY,
  unpackBlockZ,
} from "../utils/coordKey";
import { blockStore } from "./blockStore";
import { getGlobalBlock } from "./chunkStore";
import { soundManager } from "../utils/soundManager";
import { gameEvents } from "../utils/gameEvents";

// Шанс выпадения яблока с естественной листвы дерева (5%)
export const APPLE_DROP_CHANCE = 0.05;
const DECAY_INTERVAL_S = 0.18;
const MAX_BFS_NODES = 1500;

export function spawnAppleDrop(x: number, y: number, z: number) {
  gameEvents.emit("drop-item", {
    blockType: ITEM_APPLE,
    count: 1,
    pickupDelay: 0.15,
    x: x * BLOCK_SIZE,
    y: (y - 0.5) * BLOCK_SIZE,
    z: z * BLOCK_SIZE,
    vx: (Math.random() - 0.5) * 2.2,
    vy: 2.8 + Math.random() * 1.2,
    vz: (Math.random() - 0.5) * 2.2,
  });
}

class LeafDecayStore {
  private decayQueue: number[] = [];
  private queuedKeys = new Set<number>();
  private accum = 0;

  clear() {
    this.decayQueue = [];
    this.queuedKeys.clear();
    this.accum = 0;
  }

  onLogBroken(bx: number, by: number, bz: number) {
    // 1. Быстрая проверка: если рядом (включая диагонали) ещё есть бревно — дерево не дорублено
    const seedLeaves: number[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          const nx = bx + dx;
          const ny = by + dy;
          const nz = bz + dz;
          const b = getGlobalBlock(nx, ny, nz);
          if (b === -1 || b === BLOCK_OAK_LOG) return;
          if (
            b === BLOCK_OAK_LEAVES &&
            blockStore.getBlock(nx, ny, nz) === undefined
          ) {
            seedLeaves.push(packBlockKey(nx, ny, nz));
          }
        }
      }
    }

    if (seedLeaves.length === 0) return;

    // 2. Обходим всю связанную природную листву — если найдётся хотя бы 1 бревно или непрогруженный чанк, отменяем
    const visited = new Set<number>([packBlockKey(bx, by, bz)]);
    const queue: number[] = [];
    const leavesToDecay: number[] = [];

    for (const k of seedLeaves) {
      visited.add(k);
      queue.push(k);
    }

    let head = 0;
    while (head < queue.length) {
      if (visited.size > MAX_BFS_NODES) return;

      const key = queue[head++];
      const x = unpackBlockX(key);
      const y = unpackBlockY(key);
      const z = unpackBlockZ(key);
      leavesToDecay.push(key);

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dy === 0 && dz === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            const nz = z + dz;
            const nKey = packBlockKey(nx, ny, nz);
            if (visited.has(nKey)) continue;

            const nb = getGlobalBlock(nx, ny, nz);
            if (nb === -1 || nb === BLOCK_OAK_LOG) {
              // Нашли оставшееся бревно (или край загруженных чанков) — дерево ещё стоит
              return;
            }
            if (
              nb === BLOCK_OAK_LEAVES &&
              blockStore.getBlock(nx, ny, nz) === undefined
            ) {
              visited.add(nKey);
              queue.push(nKey);
            }
          }
        }
      }
    }

    // 3. Перемешиваем листву (Fisher–Yates), чтобы опадала естественно по всему дереву
    for (let i = leavesToDecay.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = leavesToDecay[i];
      leavesToDecay[i] = leavesToDecay[j];
      leavesToDecay[j] = tmp;
    }

    for (const key of leavesToDecay) {
      if (this.queuedKeys.has(key)) continue;
      this.queuedKeys.add(key);
      this.decayQueue.push(key);
    }
  }

  tick(dt: number) {
    if (this.decayQueue.length === 0 || dt <= 0) return;

    this.accum += dt;
    while (this.accum >= DECAY_INTERVAL_S && this.decayQueue.length > 0) {
      this.accum -= DECAY_INTERVAL_S;

      const key = this.decayQueue.shift()!;
      this.queuedKeys.delete(key);

      const x = unpackBlockX(key);
      const y = unpackBlockY(key);
      const z = unpackBlockZ(key);

      // Повторная защита: удаляем только нетронутую природную листву
      if (
        blockStore.getBlock(x, y, z) !== undefined ||
        getGlobalBlock(x, y, z) !== BLOCK_OAK_LEAVES
      ) {
        continue;
      }

      blockStore.placeBlock(x, y, z, BLOCK_AIR);
      soundManager.playBreak(BLOCK_OAK_LEAVES);
      gameEvents.emit("spawn-break-particles", {
        x,
        y,
        z,
        blockType: BLOCK_OAK_LEAVES,
      });

      if (Math.random() < APPLE_DROP_CHANCE) {
        spawnAppleDrop(x, y, z);
      }
    }

    if (this.decayQueue.length === 0) {
      this.accum = 0;
    }
  }
}

export const leafDecayStore = new LeafDecayStore();
