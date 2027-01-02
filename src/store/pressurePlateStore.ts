import {
  BLOCK_SIZE,
  encodeDoorState,
  getDoorPairOffset,
  getDoorState,
  getPressurePlateVariant,
  isDoorBlock,
  isPressurePlateBlock,
  isPressedPressurePlate,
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

const P = BLOCK_SIZE / 16;
const PLATE_HALF_XZ = 7 * P;
const PLAYER_RADIUS = 0.28;
const RELEASE_DELAY_S = 0.4;
const CARDINAL_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

class PressurePlateStore {
  private plates = new Set<number>();
  private pressedKeys = new Set<number>();
  private releaseTimers = new Map<number, number>();
  private itemCells = new Set<number>();
  private arrowCells = new Set<number>();
  private externalDoorChecks: ((
    doorX: number,
    botY: number,
    doorZ: number,
    st: DoorState,
  ) => boolean)[] = [];

  registerExternalDoorCheck(
    fn: (doorX: number, botY: number, doorZ: number, st: DoorState) => boolean,
  ) {
    this.externalDoorChecks.push(fn);
  }

  public isAnyPlateNearDoor(
    doorX: number,
    botY: number,
    doorZ: number,
    st: DoorState,
  ): boolean {
    const cells: [number, number][] = [[doorX, doorZ]];
    const [px, pz] = getDoorPairOffset(st);
    const pairSt = getDoorState(getGlobalBlock(doorX + px, botY, doorZ + pz));
    if (
      pairSt &&
      pairSt.isIron === st.isIron &&
      !pairSt.isTop &&
      pairSt.facing === st.facing &&
      pairSt.hingeRight !== st.hingeRight
    ) {
      cells.push([doorX + px, doorZ + pz]);
    }

    for (const [cx, cz] of cells) {
      for (const [dx, dz] of CARDINAL_DIRS) {
        if (this.pressedKeys.has(packBlockKey(cx + dx, botY, cz + dz)))
          return true;
        if (this.pressedKeys.has(packBlockKey(cx + dx, botY + 1, cz + dz)))
          return true;
      }
    }
    return false;
  }
  init() {
    this.plates.clear();
    this.pressedKeys.clear();
    this.releaseTimers.clear();
    this.itemCells.clear();
    this.arrowCells.clear();
    const buf = blockStore.getBlocksBuffer();
    for (let i = 0; i < buf.length; i += 4) {
      const x = buf[i];
      const y = buf[i + 1];
      const z = buf[i + 2];
      const type = buf[i + 3];
      if (!isPressurePlateBlock(type)) continue;
      const key = packBlockKey(x, y, z);
      this.plates.add(key);
      if (isPressedPressurePlate(type)) {
        this.pressedKeys.add(key);
      }
    }
  }

  addPlate(x: number, y: number, z: number) {
    this.plates.add(packBlockKey(Math.round(x), Math.round(y), Math.round(z)));
  }

  removePlate(x: number, y: number, z: number) {
    const gx = Math.round(x);
    const gy = Math.round(y);
    const gz = Math.round(z);
    const key = packBlockKey(gx, gy, gz);
    this.plates.delete(key);
    this.releaseTimers.delete(key);

    if (this.pressedKeys.delete(key)) {
      const changes: { x: number; y: number; z: number; type: number }[] = [];
      this.applyNeighborDoors(gx, gy, gz, false, changes, new Set());
      if (changes.length > 0) {
        blockStore.setBlocksBatch(changes);
      }
    }
  }

  setItemCells(cells: Set<number>) {
    this.itemCells = cells;
  }

  clearItemCells() {
    if (this.itemCells.size > 0) {
      this.itemCells.clear();
    }
  }
  setArrowCells(cells: Set<number>) {
    this.arrowCells = cells;
  }

  clearArrowCells() {
    if (this.arrowCells.size > 0) {
      this.arrowCells.clear();
    }
  }
  private hasActivePlateNearDoor(
    doorX: number,
    botY: number,
    doorZ: number,
    st: DoorState,
  ): boolean {
    const cells: [number, number][] = [[doorX, doorZ]];
    const [px, pz] = getDoorPairOffset(st);
    const pairSt = getDoorState(getGlobalBlock(doorX + px, botY, doorZ + pz));
    if (
      pairSt &&
      pairSt.isIron === st.isIron &&
      !pairSt.isTop &&
      pairSt.facing === st.facing &&
      pairSt.hingeRight !== st.hingeRight
    ) {
      cells.push([doorX + px, doorZ + pz]);
    }

    if (this.isAnyPlateNearDoor(doorX, botY, doorZ, st)) return true;
    if (this.externalDoorChecks.some((fn) => fn(doorX, botY, doorZ, st))) {
      return true;
    }
    return false;
  }

  private applyNeighborDoors(
    px: number,
    py: number,
    pz: number,
    targetOpen: boolean,
    outChanges: { x: number; y: number; z: number; type: number }[],
    visitedDoors: Set<number>,
  ) {
    for (const [dx, dz] of CARDINAL_DIRS) {
      const nx = px + dx;
      const nz = pz + dz;
      for (const dy of [0, -1] as const) {
        const ny = py + dy;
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

        if (!targetOpen && this.hasActivePlateNearDoor(nx, botY, nz, st)) {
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

        // Если это двойная дверь — открываем/закрываем сразу обе створки
        const [ox, oz] = getDoorPairOffset(st);
        const pairX = nx + ox;
        const pairZ = nz + oz;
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

  tick(playerPos: { x: number; y: number; z: number }, dt: number) {
    if (this.plates.size === 0) return;

    const changes: { x: number; y: number; z: number; type: number }[] = [];
    const toggled: { x: number; y: number; z: number; pressed: boolean }[] = [];

    for (const key of this.plates) {
      const px = unpackBlockX(key);
      const py = unpackBlockY(key);
      const pz = unpackBlockZ(key);
      const curr = getGlobalBlock(px, py, pz);
      if (curr === -1) continue;
      if (!isPressurePlateBlock(curr)) {
        this.plates.delete(key);
        this.pressedKeys.delete(key);
        this.releaseTimers.delete(key);
        continue;
      }

      const cx = px * BLOCK_SIZE;
      const cz = pz * BLOCK_SIZE;
      const floorY = (py - 1) * BLOCK_SIZE;

      const playerOn =
        playerPos.x + PLAYER_RADIUS > cx - PLATE_HALF_XZ &&
        playerPos.x - PLAYER_RADIUS < cx + PLATE_HALF_XZ &&
        playerPos.z + PLAYER_RADIUS > cz - PLATE_HALF_XZ &&
        playerPos.z - PLAYER_RADIUS < cz + PLATE_HALF_XZ &&
        playerPos.y >= floorY - 0.15 &&
        playerPos.y <= floorY + 0.45;

      const itemOn = this.itemCells.has(key) || this.arrowCells.has(key);
      const occupied = playerOn || itemOn;
      const wasPressed = this.pressedKeys.has(key);

      if (occupied) {
        this.releaseTimers.delete(key);
        if (!wasPressed) {
          this.pressedKeys.add(key);
          changes.push({
            x: px,
            y: py,
            z: pz,
            type: getPressurePlateVariant(curr, true),
          });
          toggled.push({ x: px, y: py, z: pz, pressed: true });
        }
      } else if (wasPressed) {
        const nextTimer = (this.releaseTimers.get(key) ?? RELEASE_DELAY_S) - dt;
        if (nextTimer <= 0) {
          this.releaseTimers.delete(key);
          this.pressedKeys.delete(key);
          changes.push({
            x: px,
            y: py,
            z: pz,
            type: getPressurePlateVariant(curr, false),
          });
          toggled.push({ x: px, y: py, z: pz, pressed: false });
        } else {
          this.releaseTimers.set(key, nextTimer);
        }
      }
    }

    if (toggled.length > 0) {
      const visitedDoors = new Set<number>();
      for (const t of toggled) {
        this.applyNeighborDoors(
          t.x,
          t.y,
          t.z,
          t.pressed,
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

export const pressurePlateStore = new PressurePlateStore();
