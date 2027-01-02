import {
  encodeButtonState,
  encodeDoorState,
  getButtonBaseId,
  getButtonFace,
  getButtonSupportOffset,
  getDoorPairOffset,
  getDoorState,
  isButtonBlock,
  isButtonPressed,
  isDoorBlock,
  isOakButton,
  isTrapdoorBlock,
  getTrapdoorState,
  encodeTrapdoorState,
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
import { leverStore } from "./leverStore";

const OAK_BUTTON_DURATION_S = 1.5;
const STONE_BUTTON_DURATION_S = 1.0;
const CARDINAL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

class ButtonStore {
  private activeTimers = new Map<number, number>();

  constructor() {
    pressurePlateStore.registerExternalDoorCheck((doorX, botY, doorZ, st) =>
      this.isAnyButtonPressedNearDoor(doorX, botY, doorZ, st),
    );
  }

  init() {
    this.activeTimers.clear();
  }

  press(x: number, y: number, z: number, blockType: number) {
    if (!isButtonBlock(blockType) || isButtonPressed(blockType)) return;
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = packBlockKey(gx, gy, gz);
    const face = getButtonFace(blockType);
    const baseId = getButtonBaseId(blockType);
    const duration = isOakButton(blockType)
      ? OAK_BUTTON_DURATION_S
      : STONE_BUTTON_DURATION_S;

    this.activeTimers.set(key, duration);
    const changes: { x: number; y: number; z: number; type: number }[] = [
      { x: gx, y: gy, z: gz, type: encodeButtonState(baseId, face, true) },
    ];
    this.applyDoorsAroundButton(gx, gy, gz, face, true, changes, new Set());
    blockStore.setBlocksBatch(changes);
  }

  removeButton(x: number, y: number, z: number, blockType: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = packBlockKey(gx, gy, gz);
    if (!this.activeTimers.delete(key)) return;

    const face = getButtonFace(blockType);
    const changes: { x: number; y: number; z: number; type: number }[] = [];
    this.applyDoorsAroundButton(gx, gy, gz, face, false, changes, new Set());
    if (changes.length > 0) blockStore.setBlocksBatch(changes);
  }

  private getButtonPowerOrigins(
    bx: number,
    by: number,
    bz: number,
    face: number,
  ): [number, number, number][] {
    const [sx, sy, sz] = getButtonSupportOffset(face);
    return [
      [bx, by, bz],
      [bx + sx, by + sy, bz + sz],
    ];
  }

  private isAnyButtonPressedNearDoor(
    doorX: number,
    botY: number,
    doorZ: number,
    st: DoorState,
  ): boolean {
    if (this.activeTimers.size === 0) return false;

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

    for (const bKey of this.activeTimers.keys()) {
      const bx = unpackBlockX(bKey);
      const by = unpackBlockY(bKey);
      const bz = unpackBlockZ(bKey);
      const bType = getGlobalBlock(bx, by, bz);
      if (!isButtonBlock(bType)) continue;
      for (const [ox, oy, oz] of this.getButtonPowerOrigins(
        bx,
        by,
        bz,
        getButtonFace(bType),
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

  private applyDoorsAroundButton(
    bx: number,
    by: number,
    bz: number,
    face: number,
    targetOpen: boolean,
    outChanges: { x: number; y: number; z: number; type: number }[],
    visitedDoors: Set<number>,
  ) {
    const origins = this.getButtonPowerOrigins(bx, by, bz, face);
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
            this.isAnyButtonPressedNearDoor(nx, botY, nz, st) ||
            leverStore.isAnyLeverPoweredNearDoor(nx, botY, nz, st))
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

  tick(dt: number) {
    if (this.activeTimers.size === 0 || dt <= 0) return;

    const changes: { x: number; y: number; z: number; type: number }[] = [];
    const released: { x: number; y: number; z: number; face: number }[] = [];

    for (const [key, timeLeft] of this.activeTimers.entries()) {
      const next = timeLeft - dt;
      if (next > 0) {
        this.activeTimers.set(key, next);
        continue;
      }

      this.activeTimers.delete(key);
      const bx = unpackBlockX(key);
      const by = unpackBlockY(key);
      const bz = unpackBlockZ(key);
      const curr = getGlobalBlock(bx, by, bz);
      if (!isButtonBlock(curr)) continue;

      const face = getButtonFace(curr);
      const baseId = getButtonBaseId(curr);
      changes.push({
        x: bx,
        y: by,
        z: bz,
        type: encodeButtonState(baseId, face, false),
      });
      released.push({ x: bx, y: by, z: bz, face });
    }

    if (released.length > 0) {
      const visitedDoors = new Set<number>();
      for (const r of released) {
        this.applyDoorsAroundButton(
          r.x,
          r.y,
          r.z,
          r.face,
          false,
          changes,
          visitedDoors,
        );
      }
    }

    if (changes.length > 0) {
      blockStore.setBlocksBatch(changes);
    }
  }
}

export const buttonStore = new ButtonStore();
