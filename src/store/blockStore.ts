import { CHUNK_SIZE, getBlockLightLevel } from "../utils/constants";
type Listener = (
  x: number,
  y: number,
  z: number,
  isLightUpdate?: boolean,
) => void;

class BlockStore {
  // Ключ: "x,y,z", Значение: тип блока (0 = разрушен, >0 = установлен игроком)
  private blocks = new Map<string, number>();
  private listeners = new Set<Listener>();
  private cachedBuffer: Int32Array | null = null;
  public version = 0;

  init(initialBlocks?: string[]) {
    this.blocks.clear();
    if (initialBlocks) {
      for (const item of initialBlocks) {
        const parts = item.split(",");
        if (parts.length === 4) {
          this.blocks.set(
            `${parts[0]},${parts[1]},${parts[2]}`,
            parseInt(parts[3], 10),
          );
        } else if (parts.length === 3) {
          this.blocks.set(item, 0);
        }
      }
    }
    this.cachedBuffer = null;
    this.version = 0;
  }

  breakBlock(x: number, y: number, z: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = `${gx},${gy},${gz}`;

    const prevType = this.blocks.get(key);
    if (prevType !== 0) {
      this.blocks.set(key, 0);
      this.cachedBuffer = null;
      this.version++;
      this.notify(gx, gy, gz, getBlockLightLevel(prevType ?? 0) > 0);
    }
  }

  placeBlock(x: number, y: number, z: number, blockType: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = `${gx},${gy},${gz}`;
    const prevType = this.blocks.get(key) ?? 0;
    if (this.blocks.get(key) !== blockType) {
      this.blocks.set(key, blockType);
      this.cachedBuffer = null;
      this.version++;
      const lightChanged =
        getBlockLightLevel(prevType) !== getBlockLightLevel(blockType);
      this.notify(gx, gy, gz, lightChanged);
    }
  }

  getBlock(gx: number, gy: number, gz: number): number | undefined {
    return this.blocks.get(`${gx},${gy},${gz}`);
  }

  isBlockBroken(gx: number, gy: number, gz: number): boolean {
    return this.blocks.get(`${gx},${gy},${gz}`) === 0;
  }

  getBlocksArray(): string[] {
    const arr: string[] = [];
    for (const [key, type] of this.blocks.entries()) {
      arr.push(`${key},${type}`);
    }
    return arr;
  }

  getBlocksBuffer(): Int32Array {
    if (this.cachedBuffer) return this.cachedBuffer;

    const arr = new Int32Array(this.blocks.size * 4);
    let i = 0;
    for (const [key, type] of this.blocks.entries()) {
      const comma1 = key.indexOf(",");
      const comma2 = key.indexOf(",", comma1 + 1);
      arr[i++] = parseInt(key.substring(0, comma1), 10);
      arr[i++] = parseInt(key.substring(comma1 + 1, comma2), 10);
      arr[i++] = parseInt(key.substring(comma2 + 1), 10);
      arr[i++] = type;
    }

    this.cachedBuffer = arr;
    return arr;
  }

  setBlocksBatch(changes: { x: number; y: number; z: number; type: number }[]) {
    if (changes.length === 0) return;

    const notifiedChunks = new Set<string>();
    const notifyList: { x: number; y: number; z: number }[] = [];
    let changed = false;

    for (const c of changes) {
      const gx = Math.round(c.x);
      const gy = Math.round(c.y);
      const gz = Math.round(c.z);
      const key = `${gx},${gy},${gz}`;

      if (this.blocks.get(key) !== c.type) {
        this.blocks.set(key, c.type);
        this.cachedBuffer = null;
        changed = true;

        const chunkKey = `${Math.floor(gx / CHUNK_SIZE)},${Math.floor(gz / CHUNK_SIZE)}`;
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
