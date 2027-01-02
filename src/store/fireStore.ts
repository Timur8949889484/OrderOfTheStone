import {
  BLOCK_AIR,
  BLOCK_CRAFTING_TABLE,
  BLOCK_FIRE,
  BLOCK_FIRE_CEIL,
  BLOCK_FIRE_EAST,
  BLOCK_FIRE_NORTH,
  BLOCK_FIRE_SOUTH,
  BLOCK_FIRE_WEST,
  BLOCK_OAK_FENCE,
  BLOCK_OAK_LEAVES,
  BLOCK_OAK_LOG,
  BLOCK_OAK_PLANKS,
  BLOCK_OAK_PRESSURE_PLATE,
  BLOCK_OAK_PRESSURE_PLATE_PRESSED,
  BLOCK_OAK_SLAB,
  BLOCK_OAK_SLAB_TOP,
  BLOCK_OAK_STAIRS_SOUTH,
  BLOCK_WOOL_WHITE,
  getStairBaseId,
  isFenceGateBlock,
  isFireBlock,
  isLadderBlock,
  isOakButton,
  isOakDoor,
  isOakTrapdoor,
  isPlantBlock,
  isStairBlock,
} from "../utils/constants";
import {
  packBlockKey,
  unpackBlockX,
  unpackBlockY,
  unpackBlockZ,
} from "../utils/coordKey";
import { blockStore } from "./blockStore";
import { getGlobalBlock } from "./chunkStore";
import { farmStore } from "./farmStore";
import { getWorldConfig } from "../utils/worldConfig";

const MAX_ACTIVE_FIRES = 200;
const NON_FLAMMABLE_LIFETIME_S = 10;
const FAST_MIN_AGE_S = 0.5;
const SLOW_MIN_AGE_S = 2.5;
const SPREAD_CHANCE_FAST = 0.65;
const SPREAD_CHANCE_SLOW = 0.28;
const BURN_CHANCE_FAST = 0.35;
const BURN_CHANCE_SLOW = 0.12;

function isFastFlammable(b: number): boolean {
  return b === BLOCK_OAK_LEAVES || isPlantBlock(b);
}

const CARDINAL_6 = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

const FIRE_BY_SUPPORT_DIR: readonly [
  dx: number,
  dy: number,
  dz: number,
  fireType: number,
][] = [
  [0, -1, 0, BLOCK_FIRE],
  [-1, 0, 0, BLOCK_FIRE_EAST],
  [1, 0, 0, BLOCK_FIRE_WEST],
  [0, 0, -1, BLOCK_FIRE_SOUTH],
  [0, 0, 1, BLOCK_FIRE_NORTH],
  [0, 1, 0, BLOCK_FIRE_CEIL],
];

export function isFlammableBlock(b: number): boolean {
  if (b <= 0) return false;
  if (
    b === BLOCK_OAK_LOG ||
    b === BLOCK_OAK_PLANKS ||
    b === BLOCK_OAK_LEAVES ||
    b === BLOCK_OAK_SLAB ||
    b === BLOCK_OAK_SLAB_TOP ||
    b === BLOCK_OAK_FENCE ||
    b === BLOCK_CRAFTING_TABLE ||
    b === BLOCK_WOOL_WHITE ||
    b === BLOCK_OAK_PRESSURE_PLATE ||
    b === BLOCK_OAK_PRESSURE_PLATE_PRESSED
  ) {
    return true;
  }
  return (
    (isStairBlock(b) && getStairBaseId(b) === BLOCK_OAK_STAIRS_SOUTH) ||
    isFenceGateBlock(b) ||
    isOakDoor(b) ||
    isOakTrapdoor(b) ||
    isOakButton(b) ||
    isLadderBlock(b) ||
    isPlantBlock(b)
  );
}

class FireStore {
  private fires = new Map<number, number>();

  init() {
    this.fires.clear();
    const buf = blockStore.getBlocksBuffer();
    for (let i = 0; i < buf.length; i += 4) {
      if (isFireBlock(buf[i + 3])) {
        this.fires.set(packBlockKey(buf[i], buf[i + 1], buf[i + 2]), 0);
      }
    }
  }

  addFire(x: number, y: number, z: number) {
    if (this.fires.size >= MAX_ACTIVE_FIRES) return;
    this.fires.set(
      packBlockKey(Math.round(x), Math.round(y), Math.round(z)),
      0,
    );
  }

  removeFire(x: number, y: number, z: number) {
    this.fires.delete(
      packBlockKey(Math.round(x), Math.round(y), Math.round(z)),
    );
  }

  getActiveFireKeys(): IterableIterator<number> {
    return this.fires.keys();
  }

  private getFireTypeForCell(x: number, y: number, z: number): number | null {
    for (const [dx, dy, dz, fType] of FIRE_BY_SUPPORT_DIR) {
      if (isFlammableBlock(getGlobalBlock(x + dx, y + dy, z + dz))) {
        return fType;
      }
    }
    return null;
  }

  tick(dt: number) {
    if (this.fires.size === 0 || dt <= 0) return;

    const { mapSize, minY, maxY } = getWorldConfig();
    const changes: { x: number; y: number; z: number; type: number }[] = [];
    const added: number[] = [];
    const removed: number[] = [];

    for (const [key, age] of this.fires.entries()) {
      const x = unpackBlockX(key);
      const y = unpackBlockY(key);
      const z = unpackBlockZ(key);
      const curr = getGlobalBlock(x, y, z);

      if (curr === -1) continue;
      if (!isFireBlock(curr)) {
        removed.push(key);
        continue;
      }

      const nextAge = age + dt;
      this.fires.set(key, nextAge);

      // Ищем горючих соседей вплотную
      const flammableNeighbors: [number, number, number][] = [];
      for (const [dx, dy, dz] of CARDINAL_6) {
        const nx = x + dx;
        const ny = y + dy;
        const nz = z + dz;
        if (isFlammableBlock(getGlobalBlock(nx, ny, nz))) {
          flammableNeighbors.push([nx, ny, nz]);
        }
      }

      // На негорючем блоке огонь гаснет сам
      if (flammableNeighbors.length === 0) {
        if (nextAge >= NON_FLAMMABLE_LIFETIME_S) {
          changes.push({ x, y, z, type: BLOCK_AIR });
          removed.push(key);
        }
        continue;
      }

      const hasFastFuel = flammableNeighbors.some(([nx, ny, nz]) =>
        isFastFlammable(getGlobalBlock(nx, ny, nz)),
      );
      if (nextAge < (hasFastFuel ? FAST_MIN_AGE_S : SLOW_MIN_AGE_S)) continue;

      const spreadAttempts = hasFastFuel ? 3 : 1;
      const spreadChance = hasFastFuel
        ? SPREAD_CHANCE_FAST
        : SPREAD_CHANCE_SLOW;
      const burnChance = hasFastFuel ? BURN_CHANCE_FAST : BURN_CHANCE_SLOW;

      // Распространение огня на соседние клетки рядом с деревом/листвой
      for (let a = 0; a < spreadAttempts; a++) {
        if (this.fires.size + added.length >= MAX_ACTIVE_FIRES) break;
        if (Math.random() >= spreadChance) continue;

        const rx = x + Math.floor(Math.random() * 3) - 1;
        const ry = y + Math.floor(Math.random() * (hasFastFuel ? 4 : 3)) - 1;
        const rz = z + Math.floor(Math.random() * 3) - 1;
        if (
          rx >= 0 &&
          rx < mapSize &&
          rz >= 0 &&
          rz < mapSize &&
          ry >= minY &&
          ry <= maxY
        ) {
          const target = getGlobalBlock(rx, ry, rz);
          if (target === BLOCK_AIR || isPlantBlock(target)) {
            const fireType = this.getFireTypeForCell(rx, ry, rz);
            if (fireType !== null) {
              const rKey = packBlockKey(rx, ry, rz);
              if (!this.fires.has(rKey)) {
                if (isPlantBlock(target)) farmStore.removeBlock(rx, ry, rz);
                changes.push({ x: rx, y: ry, z: rz, type: fireType });
                added.push(rKey);
              }
            }
          }
        }
      }

      // Сгорание соседнего горючего блока
      if (Math.random() < burnChance) {
        const [bx, by, bz] =
          flammableNeighbors[
            Math.floor(Math.random() * flammableNeighbors.length)
          ];
        const bType = getGlobalBlock(bx, by, bz);
        if (isPlantBlock(bType)) farmStore.removeBlock(bx, by, bz);
        changes.push({ x: bx, y: by, z: bz, type: BLOCK_AIR });

        // Если после сгорания опора пропала — тушим сам огонь
        if (flammableNeighbors.length === 1) {
          changes.push({ x, y, z, type: BLOCK_AIR });
          removed.push(key);
        }
      }
    }

    for (const k of removed) this.fires.delete(k);
    for (const k of added) this.fires.set(k, 0);

    if (changes.length > 0) {
      blockStore.setBlocksBatch(changes);
    }
  }
}

export const fireStore = new FireStore();
