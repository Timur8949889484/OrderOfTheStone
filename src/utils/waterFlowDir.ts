import {
  BLOCK_AIR,
  BLOCK_WATER,
  BLOCK_WATER_FALL,
  BLOCK_WATER_FLOW_1,
  BLOCK_WATER_FLOW_7,
  isWaterBlock,
} from "./constants";

const HORIZONTAL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export function getWaterFlowDirFromReader(
  gx: number,
  gy: number,
  gz: number,
  blockType: number,
  readBlock: (x: number, y: number, z: number) => number,
): { fx: number; fz: number } {
  let fx = 0;
  let fz = 0;

  if (blockType === BLOCK_WATER || blockType === BLOCK_WATER_FALL) {
    for (const [dx, dz] of HORIZONTAL_DIRS) {
      const nb = readBlock(gx + dx, gy, gz + dz);
      if (nb >= BLOCK_WATER_FLOW_1 && nb <= BLOCK_WATER_FLOW_7) {
        fx += dx;
        fz += dz;
      } else if (nb === BLOCK_WATER_FALL && blockType === BLOCK_WATER) {
        fx += dx;
        fz += dz;
      } else if (nb === BLOCK_AIR && blockType === BLOCK_WATER_FALL) {
        fx += dx * 0.5;
        fz += dz * 0.5;
      }
    }
  } else if (
    blockType >= BLOCK_WATER_FLOW_1 &&
    blockType <= BLOCK_WATER_FLOW_7
  ) {
    const myLevel = blockType - BLOCK_WATER;
    for (const [dx, dz] of HORIZONTAL_DIRS) {
      const nb = readBlock(gx + dx, gy, gz + dz);
      if (nb === BLOCK_WATER) {
        fx -= dx;
        fz -= dz;
      } else if (nb === BLOCK_WATER_FALL) {
        const nbBelow = readBlock(gx + dx, gy - 1, gz + dz);
        const isSpreadingOut =
          nbBelow > 0 && !isWaterBlock(nbBelow) && nbBelow !== -1;
        if (isSpreadingOut) {
          fx -= dx * 1.5;
          fz -= dz * 1.5;
        } else {
          fx += dx * 1.5;
          fz += dz * 1.5;
        }
      } else if (nb >= BLOCK_WATER_FLOW_1 && nb <= BLOCK_WATER_FLOW_7) {
        const nbLevel = nb - BLOCK_WATER;
        if (nbLevel > myLevel) {
          fx += dx * (nbLevel - myLevel);
          fz += dz * (nbLevel - myLevel);
        } else if (nbLevel < myLevel) {
          fx -= dx * (myLevel - nbLevel);
          fz -= dz * (myLevel - nbLevel);
        }
      } else if (nb === BLOCK_AIR) {
        const nbBelow = readBlock(gx + dx, gy - 1, gz + dz);
        if (nbBelow === BLOCK_AIR || isWaterBlock(nbBelow)) {
          fx += dx * 1.5;
          fz += dz * 1.5;
        }
      }
    }
  }

  const len = Math.hypot(fx, fz);
  if (len > 0.001) {
    fx /= len;
    fz /= len;
  }
  return { fx, fz };
}
