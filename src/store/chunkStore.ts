import { CHUNK_SIZE } from "../utils/constants";
import { packChunkKey } from "../utils/coordKey";
import { blockStore } from "./blockStore";

export interface StoredChunkData {
  blocks: Uint16Array;
  maxY: number;
}

export const chunkDataStore = new Map<number, StoredChunkData>();

const SLICE = CHUNK_SIZE * CHUNK_SIZE;
let minY = -31;
let maxY = 128;

export function setChunkStoreBounds(nextMinY: number, nextMaxY: number) {
  minY = nextMinY;
  maxY = nextMaxY;
}

let lastChunkKey = -1;
let lastChunkX = -999999;
let lastChunkZ = -999999;

export function getGlobalBlock(
  worldX: number,
  worldY: number,
  worldZ: number,
): number {
  const wx = Math.round(worldX);
  const wy = Math.round(worldY);
  const wz = Math.round(worldZ);

  // ПРИОРИТЕТ: Читаем изменения игрока напрямую
  const modified = blockStore.getBlock(wx, wy, wz);
  if (modified !== undefined) return modified;

  const chunkX = Math.floor(wx / CHUNK_SIZE);
  const chunkZ = Math.floor(wz / CHUNK_SIZE);

  let chunkData: StoredChunkData | undefined;
  if (chunkX === lastChunkX && chunkZ === lastChunkZ) {
    chunkData = chunkDataStore.get(lastChunkKey);
  } else {
    lastChunkKey = packChunkKey(chunkX, chunkZ);
    lastChunkX = chunkX;
    lastChunkZ = chunkZ;
    chunkData = chunkDataStore.get(lastChunkKey);
  }

  if (!chunkData) return -1;

  const lx = wx - chunkX * CHUNK_SIZE;
  const lz = wz - chunkZ * CHUNK_SIZE;

  if (wy < minY || wy > maxY || wy > chunkData.maxY) return 0;

  const idx = lx + lz * CHUNK_SIZE + (wy - minY) * SLICE;
  return chunkData.blocks[idx] || 0;
}
