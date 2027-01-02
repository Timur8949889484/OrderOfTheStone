import {
  encodeDoorState,
  encodeLeverState,
  encodeTrapdoorState,
  getDoorPairOffset,
  getDoorState,
  getLeverFace,
  getLeverSupportOffset,
  getTrapdoorState,
  isDoorBlock,
  isLeverBlock,
  isLeverPowered,
  isTrapdoorBlock,
  type DoorState,
} from "../utils/constants";
import {
  packBlockKey,
  unpackBlockX,
  unpackBlockY,
  unpackBlockZ,
} from "../utils/coordKey";
import { blockStore } from "./blockStore";
import { getGlobalBlock } from "./chunkStore";
import { pressurePlateStore } from "./pressurePlateStore";

const CARDINAL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

class LeverStore {
  private poweredLevers = new Set<number>();

  constructor() {
    pressurePlateStore.registerExternalDoorCheck((doorX, botY, doorZ, st) =>
      this.isAnyLeverPoweredNearDoor(doorX, botY, doorZ, st),
    );
  }

  init() {
    this.poweredLevers.clear();
    const buf = blockStore.getBlocksBuffer();
    for (let i = 0; i < buf.length; i += 4) {
      const x = buf[i];
      const y = buf[i + 1];
      const z = buf[i + 2];
      const type = buf[i + 3];
      if (isLeverBlock(type) && isLeverPowered(type)) {
        this.poweredLevers.add(packBlockKey(x, y, z));
      }
    }
  }

  toggle(x: number, y: number, z: number, blockType: number) {
    if (!isLeverBlock(blockType)) return;
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = packBlockKey(gx, gy, gz);
    const face = getLeverFace(blockType);
    const nextPowered = !isLeverPowered(blockType);

    if (nextPowered) {
      this.poweredLevers.add(key);
    } else {
      this.poweredLevers.delete(key);
    }

    const changes: { x: number; y: number; z: number; type: number }[] = [
      { x: gx, y: gy, z: gz, type: encodeLeverState(face, nextPowered) },
    ];
    this.applyDoorsAroundLever(
      gx,
      gy,
      gz,
      face,
      nextPowered,
      changes,
      new Set(),
    );
    blockStore.setBlocksBatch(changes);
  }

  removeLever(x: number, y: number, z: number, blockType: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = packBlockKey(gx, gy, gz);
    if (!this.poweredLevers.delete(key)) return;

    const face = getLeverFace(blockType);
    const changes: { x: number; y: number; z: number; type: number }[] = [];
    this.applyDoorsAroundLever(gx, gy, gz, face, false, changes, new Set());
    if (changes.length > 0) blockStore.setBlocksBatch(changes);
  }

  private getLeverPowerOrigins(
    lx: number,
    ly: number,
    lz: number,
    face: number,
  ): [number, number, number][] {
    const [sx, sy, sz] = getLeverSupportOffset(face);
    return [
      [lx, ly, lz],
      [lx + sx, ly + sy, lz + sz],
    ];
  }

  isAnyLeverPoweredNearDoor(
    doorX: number,
    botY: number,
    doorZ: number,
    st: DoorState,
  ): boolean {
    if (this.poweredLevers.size === 0) return false;

    const doorCells = new Set<number>([
      packBlockKey(doorX, botY, doorZ),
      packBlockKey(doorX, botY + 1, doorZ),
    ]);
    const [px, pz] = getDoorPairOffset(st);
    const pairSt = getDoorState(getGlobalBlock(doorX + px, botY, doorZ + pz));
    if (
      pairSt &&
      pairSt.isIron === st.isIron &&
      !pairSt.isTop &&
      pairSt.facing === st.facing &&
      pairSt.hingeRight !== st.hingeRight
    ) {
      doorCells.add(packBlockKey(doorX + px, botY, doorZ + pz));
      doorCells.add(packBlockKey(doorX + px, botY + 1, doorZ + pz));
    }

    for (const lKey of this.poweredLevers) {
      const lx = unpackBlockX(lKey);
      const ly = unpackBlockY(lKey);
      const lz = unpackBlockZ(lKey);
      const lType = getGlobalBlock(lx, ly, lz);
      if (!isLeverBlock(lType) || !isLeverPowered(lType)) continue;

      for (const [ox, oy, oz] of this.getLeverPowerOrigins(
        lx,
        ly,
        lz,
        getLeverFace(lType),
      )) {
        for (const [dx, dz] of CARDINAL_DIRS) {
          if (doorCells.has(packBlockKey(ox + dx, oy, oz + dz))) return true;
        }
        if (doorCells.has(packBlockKey(ox, oy + 1, oz))) return true;
        if (doorCells.has(packBlockKey(ox, oy - 1, oz))) return true;
      }
    }
    return false;
  }

  private applyDoorsAroundLever(
    lx: number,
    ly: number,
    lz: number,
    face: number,
    targetOpen: boolean,
    outChanges: { x: number; y: number; z: number; type: number }[],
    visitedDoors: Set<number>,
  ) {
    const origins = this.getLeverPowerOrigins(lx, ly, lz, face);
    for (const [ox, oy, oz] of origins) {
      const neighbors: [number, number, number][] = [
        [ox + 1, oy, oz],
        [ox - 1, oy, oz],
        [ox, oy, oz + 1],
        [ox, oy, oz - 1],
        [ox, oy + 1, oz],
        [ox, oy - 1, oz],
      ];
      for (const [nx, ny, nz] of neighbors) {
        const b = getGlobalBlock(nx, ny, nz);
        if (isTrapdoorBlock(b)) {
          const tSt = getTrapdoorState(b);
          if (tSt && tSt.open !== targetOpen) {
            outChanges.push({
              x: nx,
              y: ny,
              z: nz,
              type: encodeTrapdoorState({ ...tSt, open: targetOpen }),
            });
          }
          continue;
        }
        if (!isDoorBlock(b)) continue;
        const st = getDoorState(b);
        if (!st) continue;

        const botY = st.isTop ? ny - 1 : ny;
        const topY = botY + 1;
        const doorKey = packBlockKey(nx, botY, nz);
        if (visitedDoors.has(doorKey)) continue;
        visitedDoors.add(doorKey);

        if (
          !targetOpen &&
          (pressurePlateStore.isAnyPlateNearDoor(nx, botY, nz, st) ||
            this.isAnyLeverPoweredNearDoor(nx, botY, nz, st))
        ) {
          continue;
        }

        const botType = encodeDoorState({
          ...st,
          isTop: false,
          open: targetOpen,
        });
        const topType = encodeDoorState({
          ...st,
          isTop: true,
          open: targetOpen,
        });
        if (getGlobalBlock(nx, botY, nz) !== botType) {
          outChanges.push({ x: nx, y: botY, z: nz, type: botType });
        }
        if (getGlobalBlock(nx, topY, nz) !== topType) {
          outChanges.push({ x: nx, y: topY, z: nz, type: topType });
        }

        const [px, pz] = getDoorPairOffset(st);
        const pairX = nx + px;
        const pairZ = nz + pz;
        const pairSt = getDoorState(getGlobalBlock(pairX, botY, pairZ));
        if (
          pairSt &&
          pairSt.isIron === st.isIron &&
          !pairSt.isTop &&
          pairSt.facing === st.facing &&
          pairSt.hingeRight !== st.hingeRight
        ) {
          visitedDoors.add(packBlockKey(pairX, botY, pairZ));
          const pBot = encodeDoorState({
            ...pairSt,
            isTop: false,
            open: targetOpen,
          });
          const pTop = encodeDoorState({
            ...pairSt,
            isTop: true,
            open: targetOpen,
          });
          if (getGlobalBlock(pairX, botY, pairZ) !== pBot) {
            outChanges.push({ x: pairX, y: botY, z: pairZ, type: pBot });
          }
          if (getGlobalBlock(pairX, topY, pairZ) !== pTop) {
            outChanges.push({ x: pairX, y: topY, z: pairZ, type: pTop });
          }
        }
      }
    }
  }
}

export const leverStore = new LeverStore();
