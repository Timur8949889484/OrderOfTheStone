import {
  CHUNK_SIZE,
  getBlockLightLevel,
  getChestOpenVariant,
  isOpenChestBlock,
} from "../utils/constants";
import {
  packBlockKey,
  packChunkKey,
  unpackBlockX,
  unpackBlockY,
  unpackBlockZ,
} from "../utils/coordKey";

type Listener = (
  x: number,
  y: number,
  z: number,
  isLightUpdate?: boolean,
) => void;

const EMPTY_BLOCKS_BUFFER = new Int32Array(0);

class BlockStore {
  // Ключ: число из packBlockKey(x, y, z), Значение: тип блока (0 = разрушен, >0 = установлен игроком)
  private blocks = new Map<number, number>();
  private listeners = new Set<Listener>();
  private cachedBuffer: Int32Array | null = null;
  private cachedBuckets: Map<number, number[]> | null = null;
  public version = 0;

  init(initialBlocks?: string[]) {
    this.blocks.clear();
    if (initialBlocks) {
      for (const item of initialBlocks) {
        const parts = item.split(",");
        if (parts.length === 4) {
          const x = parseInt(parts[0], 10);
          const y = parseInt(parts[1], 10);
          const z = parseInt(parts[2], 10);
          this.blocks.set(packBlockKey(x, y, z), parseInt(parts[3], 10));
        } else if (parts.length === 3) {
          const x = parseInt(parts[0], 10);
          const y = parseInt(parts[1], 10);
          const z = parseInt(parts[2], 10);
          this.blocks.set(packBlockKey(x, y, z), 0);
        }
      }
    }
    this.cachedBuffer = null;
    this.cachedBuckets = null;
    this.version = 0;
  }

  breakBlock(x: number, y: number, z: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = packBlockKey(gx, gy, gz);

    const prevType = this.blocks.get(key);
    if (prevType !== 0) {
      this.blocks.set(key, 0);
      this.cachedBuffer = null;
      this.cachedBuckets = null;
      this.version++;
      this.notify(gx, gy, gz, getBlockLightLevel(prevType ?? 0) > 0);
    }
  }

  placeBlock(x: number, y: number, z: number, blockType: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = packBlockKey(gx, gy, gz);
    const prevType = this.blocks.get(key) ?? 0;
    if (this.blocks.get(key) !== blockType) {
      this.blocks.set(key, blockType);
      this.cachedBuffer = null;
      this.cachedBuckets = null;
      this.version++;
      const lightChanged =
        getBlockLightLevel(prevType) !== getBlockLightLevel(blockType);
      this.notify(gx, gy, gz, lightChanged);
    }
  }

  getBlock(gx: number, gy: number, gz: number): number | undefined {
    return this.blocks.get(packBlockKey(gx, gy, gz));
  }

  isBlockBroken(gx: number, gy: number, gz: number): boolean {
    return this.blocks.get(packBlockKey(gx, gy, gz)) === 0;
  }

  getBlocksArray(): string[] {
    const arr: string[] = [];
    for (const [key, type] of this.blocks.entries()) {
      const x = unpackBlockX(key);
      const y = unpackBlockY(key);
      const z = unpackBlockZ(key);
      const savedType = isOpenChestBlock(type)
        ? getChestOpenVariant(type, false)
        : type;
      arr.push(`${x},${y},${z},${savedType}`);
    }
    return arr;
  }

  getBlocksBuffer(): Int32Array {
    if (this.cachedBuffer) return this.cachedBuffer;

    const arr = new Int32Array(this.blocks.size * 4);
    let i = 0;
    for (const [key, type] of this.blocks.entries()) {
      arr[i++] = unpackBlockX(key);
      arr[i++] = unpackBlockY(key);
      arr[i++] = unpackBlockZ(key);
      arr[i++] = type;
    }

    this.cachedBuffer = arr;
    return arr;
  }

  private ensureBuckets(): Map<number, number[]> {
    if (this.cachedBuckets) return this.cachedBuckets;
    const buckets = new Map<number, number[]>();
    for (const [key, type] of this.blocks.entries()) {
      const bx = unpackBlockX(key);
      const by = unpackBlockY(key);
      const bz = unpackBlockZ(key);
      const bKey = packChunkKey(
        Math.floor(bx / CHUNK_SIZE),
        Math.floor(bz / CHUNK_SIZE),
      );
      let arr = buckets.get(bKey);
      if (!arr) {
        arr = [];
        buckets.set(bKey, arr);
      }
      arr.push(bx, by, bz, type);
    }
    this.cachedBuckets = buckets;
    return buckets;
  }

  getBlocksBufferForChunk(cx: number, cz: number): Int32Array {
    if (this.blocks.size === 0) return EMPTY_BLOCKS_BUFFER;
    const buckets = this.ensureBuckets();
    let totalLen = 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const arr = buckets.get(packChunkKey(cx + dx, cz + dz));
        if (arr) totalLen += arr.length;
      }
    }
    if (totalLen === 0) return EMPTY_BLOCKS_BUFFER;
    const out = new Int32Array(totalLen);
    let offset = 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const arr = buckets.get(packChunkKey(cx + dx, cz + dz));
        if (arr) {
          out.set(arr, offset);
          offset += arr.length;
        }
      }
    }
    return out;
  }

  setBlocksBatch(changes: { x: number; y: number; z: number; type: number }[]) {
    if (changes.length === 0) return;

    const notifiedChunks = new Set<number>();
    const notifyList: { x: number; y: number; z: number }[] = [];
    let changed = false;

    for (const c of changes) {
      const gx = Math.round(c.x);
      const gy = Math.round(c.y);
      const gz = Math.round(c.z);
      const key = packBlockKey(gx, gy, gz);

      if (this.blocks.get(key) !== c.type) {
        this.blocks.set(key, c.type);
        this.cachedBuffer = null;
        this.cachedBuckets = null;
        changed = true;

        const chunkKey = packChunkKey(
          Math.floor(gx / CHUNK_SIZE),
          Math.floor(gz / CHUNK_SIZE),
        );
        if (!notifiedChunks.has(chunkKey)) {
          notifiedChunks.add(chunkKey);
          notifyList.push({ x: gx, y: gy, z: gz });
        }
      }
    }

    if (changed) {
      this.version++;
    }

    for (const item of notifyList) {
      this.notify(item.x, item.y, item.z, false);
    }
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(x: number, y: number, z: number, isLightUpdate = false) {
    this.listeners.forEach((l) => l(x, y, z, isLightUpdate));
  }
}

export const blockStore = new BlockStore();
