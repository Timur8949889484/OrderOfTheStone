import {
  BLOCK_AIR,
  BLOCK_SIZE,
  isBedBlock,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
  type DoorFacing,
} from "../utils/constants";
import { getGlobalBlock } from "./chunkStore";
import { chatStore } from "./chatStore";

export const DAY_DURATION_S = 180;
export const NIGHT_DURATION_S = 120;
export const CYCLE_DURATION_S = DAY_DURATION_S + NIGHT_DURATION_S;
export const DAY_RATIO = DAY_DURATION_S / CYCLE_DURATION_S;

export interface BedCoords {
  headX: number;
  headY: number;
  headZ: number;
  footX: number;
  footY: number;
  footZ: number;
  facing: DoorFacing;
}

export function isNightTime(timeSeconds: number): boolean {
  const mod =
    ((timeSeconds % CYCLE_DURATION_S) + CYCLE_DURATION_S) % CYCLE_DURATION_S;
  return mod / CYCLE_DURATION_S >= DAY_RATIO;
}

export function getNextMorningTime(timeSeconds: number): number {
  const cycleIndex = Math.floor(timeSeconds / CYCLE_DURATION_S);
  return (cycleIndex + 1) * CYCLE_DURATION_S + 12;
}

function isFreeSpace(b: number): boolean {
  return b === BLOCK_AIR || isPlantBlock(b) || isTorchBlock(b);
}

function isSolidFloor(b: number): boolean {
  return b > 0 && !isWaterBlock(b) && !isTorchBlock(b) && !isPlantBlock(b);
}

class BedStore {
  public spawnBed: BedCoords | null = null;
  public isSleeping = false;
  public sleepElapsed = 0;
  public skippedNight = false;
  public sleepBed: BedCoords | null = null;

  init() {
    this.spawnBed = null;
    this.isSleeping = false;
    this.sleepElapsed = 0;
    this.skippedNight = false;
    this.sleepBed = null;
  }

  setSpawnBed(bed: BedCoords) {
    this.spawnBed = { ...bed };
    chatStore.addMessage("Точка возрождения установлена");
  }

  clearIfMatches(x: number, y: number, z: number) {
    const s = this.spawnBed;
    if (!s) return;
    if (
      (s.headX === x && s.headY === y && s.headZ === z) ||
      (s.footX === x && s.footY === y && s.footZ === z)
    ) {
      this.spawnBed = null;
    }
  }

  getSafeStandPosNearBed(bed: BedCoords): { x: number; y: number; z: number } {
    const y = bed.headY;
    const candidates: [number, number][] = [
      [bed.headX + 1, bed.headZ],
      [bed.headX - 1, bed.headZ],
      [bed.headX, bed.headZ + 1],
      [bed.headX, bed.headZ - 1],
      [bed.footX + 1, bed.footZ],
      [bed.footX - 1, bed.footZ],
      [bed.footX, bed.footZ + 1],
      [bed.footX, bed.footZ - 1],
    ];

    for (const [cx, cz] of candidates) {
      if (
        (cx === bed.headX && cz === bed.headZ) ||
        (cx === bed.footX && cz === bed.footZ)
      ) {
        continue;
      }
      if (
        isSolidFloor(getGlobalBlock(cx, y - 1, cz)) &&
        isFreeSpace(getGlobalBlock(cx, y, cz)) &&
        isFreeSpace(getGlobalBlock(cx, y + 1, cz))
      ) {
        return {
          x: cx * BLOCK_SIZE,
          y: (y - 1) * BLOCK_SIZE,
          z: cz * BLOCK_SIZE,
        };
      }
    }

    // Если со всех сторон стены — ставим сверху на кровать
    return {
      x: bed.headX * BLOCK_SIZE,
      y: (y - 1) * BLOCK_SIZE + (9 * BLOCK_SIZE) / 16,
      z: bed.headZ * BLOCK_SIZE,
    };
  }

  getRespawnPos(): { x: number; y: number; z: number } | null {
    const s = this.spawnBed;
    if (!s) return null;
    if (
      !isBedBlock(getGlobalBlock(s.headX, s.headY, s.headZ)) ||
      !isBedBlock(getGlobalBlock(s.footX, s.footY, s.footZ))
    ) {
      this.spawnBed = null;
      return null;
    }
    return this.getSafeStandPosNearBed(s);
  }

  startSleep(bed: BedCoords) {
    this.isSleeping = true;
    this.sleepElapsed = 0;
    this.skippedNight = false;
    this.sleepBed = { ...bed };
  }

  finishSleep() {
    this.isSleeping = false;
    this.sleepElapsed = 0;
    this.skippedNight = false;
    this.sleepBed = null;
  }
}

export const bedStore = new BedStore();
