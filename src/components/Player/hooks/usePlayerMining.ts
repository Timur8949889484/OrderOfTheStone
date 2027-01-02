import { useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { crackMaterials } from "../../../utils/materials";
import { getGlobalBlock } from "../../../store/chunkStore";
import { blockStore } from "../../../store/blockStore";
import { pressurePlateStore } from "../../../store/pressurePlateStore";
import { buttonStore } from "../../../store/buttonStore";
import { leverStore } from "../../../store/leverStore";
import { inventoryStore } from "../../../store/inventoryStore";
import {
  BLOCK_SIZE,
  IS_MOBILE,
  getBlockBreakTime,
  BLOCK_AIR,
  BLOCK_TORCH,
  BLOCK_TORCH_EAST,
  BLOCK_TORCH_WEST,
  BLOCK_TORCH_SOUTH,
  BLOCK_TORCH_NORTH,
  BLOCK_CRAFTING_TABLE,
  BLOCK_FURNACE,
  BLOCK_FURNACE_NORTH,
  BLOCK_FURNACE_WEST,
  BLOCK_FURNACE_EAST,
  BLOCK_CHEST_SOUTH,
  BLOCK_CHEST_NORTH,
  BLOCK_CHEST_WEST,
  BLOCK_CHEST_EAST,
  isChestBlock,
  isOpenChestBlock,
  getChestOpenVariant,
  isDoorBlock,
  isOakDoor,
  isIronDoor,
  getDoorState,
  encodeDoorState,
  getDoorRightVec,
  getDoorPairOffset,
  getDoorBox,
  type DoorFacing,
  isPressurePlateBlock,
  isPressedPressurePlate,
  isButtonBlock,
  getButtonBaseId,
  encodeButtonState,
  getButtonBox,
  isTrapdoorBlock,
  isOakTrapdoor,
  isIronTrapdoor,
  getTrapdoorState,
  encodeTrapdoorState,
  getTrapdoorBox,
  BLOCK_IRON_BARS,
  BLOCK_LADDER_EAST,
  BLOCK_LADDER_WEST,
  BLOCK_LADDER_SOUTH,
  BLOCK_LADDER_NORTH,
  isLadderBlock,
  getLadderBox,
  isWallBlock,
  BLOCK_SUGAR_CANE,
  ITEM_EGG,
  ITEM_MILK_BUCKET,
  BLOCK_WOOL_WHITE,
  ITEM_SHEARS,
  BLOCK_BED,
  isBedBlock,
  getBedState,
  encodeBedState,
  getBedOtherHalfOffset,
  BLOCK_CAKE,
  isCakeBlock,
  getCakeBites,
  isLeverBlock,
  getLeverBox,
  getLeverFace,
  encodeLeverState,
  isSugarCaneBlock,
  BLOCK_WATER,
  ITEM_BUCKET,
  ITEM_WATER_BUCKET,
  BLOCK_LAVA,
  ITEM_LAVA_BUCKET,
  isLavaBlock,
  isFurnaceBlock,
  isTorchBlock,
  isPlaceableItem,
  getMiningSpeedMultiplier,
  isWaterBlock,
  isPlantBlock,
  BLOCK_GRASS,
  BLOCK_DIRT,
  BLOCK_FARMLAND,
  BLOCK_FARMLAND_MOIST,
  BLOCK_WHEAT_0,
  ITEM_WHEAT_SEEDS,
  ITEM_CARROT,
  BLOCK_CARROT_0,
  ITEM_GOLD_CARROT,
  ITEM_APPLE,
  isFarmlandBlock,
  ITEM_BREAD,
  ITEM_PORK,
  ITEM_COOKED_PORK,
  ITEM_BEEF,
  ITEM_COOKED_BEEF,
  ITEM_RAW_CHICKEN,
  ITEM_COOKED_CHICKEN,
  BLOCK_ROSE,
  BLOCK_SHORT_GRASS,
  BLOCK_TALL_GRASS,
  isGlassBlock,
  BLOCK_OAK_PLANKS,
  BLOCK_OAK_SLAB,
  BLOCK_OAK_FENCE,
  BLOCK_GLASS_PANE,
  isFenceBlock,
  isSlabBlock,
  isTopSlabBlock,
  getSlabBaseId,
  getSlabFullBlockId,
  isStairBlock,
  getStairBaseId,
  getStairFacing,
  BLOCK_STONE_SLAB,
  BLOCK_STONE_SLAB_TOP,
  BLOCK_COBBLESTONE_SLAB,
  BLOCK_COBBLESTONE_SLAB_TOP,
  BLOCK_OAK_FENCE_GATE_Z,
  BLOCK_OAK_FENCE_GATE_X,
  BLOCK_OAK_FENCE_GATE_Z_OPEN,
  BLOCK_OAK_FENCE_GATE_X_OPEN,
  isFenceGateBlock,
  isWoodDecoBlock,
  toggleFenceGate,
  ITEM_BOW,
  ITEM_ARROW,
  ITEM_WOODEN_SWORD,
  ITEM_STONE_SWORD,
  ITEM_IRON_SWORD,
  ITEM_GOLDEN_SWORD,
  ITEM_DIAMOND_SWORD,
  ITEM_WOODEN_AXE,
  ITEM_STONE_AXE,
  ITEM_IRON_AXE,
  ITEM_GOLDEN_AXE,
  ITEM_DIAMOND_AXE,
  BLOCK_FIRE,
  BLOCK_FIRE_EAST,
  BLOCK_FIRE_WEST,
  BLOCK_FIRE_SOUTH,
  BLOCK_FIRE_NORTH,
  BLOCK_FIRE_CEIL,
  ITEM_FLINT_AND_STEEL,
  isFireBlock,
} from "../../../utils/constants";
import { mobStore } from "../../../store/mobStore";
import { bowState, setCameraFov } from "../../../utils/bowState";
import { healthStore } from "../../../store/healthStore";
import { getFurnaceKey } from "../../../store/furnaceStore";
import { resolveChestGroup } from "../../../store/chestStore";
import { mobileControls } from "../../../utils/mobileControls";
import { getWorldConfig } from "../../../utils/worldConfig";
import { soundManager } from "../../../utils/soundManager";
import { gameEvents } from "../../../utils/gameEvents";
import { getItemDef } from "../../../registry/gameRegistry";
import { farmStore } from "../../../store/farmStore";
import { bedStore, isNightTime } from "../../../store/bedStore";
import { chatStore } from "../../../store/chatStore";

const MAX_MINING_DISTANCE = 7.5;
const MAX_ATTACK_DISTANCE = 5.2;

const FOOD_HEAL: Record<number, number> = {
  [ITEM_APPLE]: 4,
  [ITEM_CARROT]: 3,
  [ITEM_GOLD_CARROT]: 10,
  [ITEM_BREAD]: 6,
  [ITEM_PORK]: 4,
  [ITEM_COOKED_PORK]: 8,
  [ITEM_BEEF]: 4,
  [ITEM_COOKED_BEEF]: 8,
  [ITEM_RAW_CHICKEN]: 2,
  [ITEM_COOKED_CHICKEN]: 6,
};

const MELEE_DAMAGE: Record<number, number> = {
  [ITEM_WOODEN_SWORD]: 4,
  [ITEM_GOLDEN_SWORD]: 4,
  [ITEM_STONE_SWORD]: 5,
  [ITEM_IRON_SWORD]: 6,
  [ITEM_DIAMOND_SWORD]: 7,
  [ITEM_WOODEN_AXE]: 3,
  [ITEM_GOLDEN_AXE]: 3,
  [ITEM_STONE_AXE]: 4,
  [ITEM_IRON_AXE]: 5,
  [ITEM_DIAMOND_AXE]: 6,
};

const tempVisualTarget = new THREE.Vector3();
const tempRaycaster = new THREE.Raycaster();
const tempNdc = new THREE.Vector2();
const tempRayDir = new THREE.Vector3();
const tempHitNormal = new THREE.Vector3();
const tempBowRight = new THREE.Vector3();
const tempBowUp = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const TORCH_BY_NORMAL: Record<string, number> = {
  "0,1,0": BLOCK_TORCH,
  "1,0,0": BLOCK_TORCH_EAST,
  "-1,0,0": BLOCK_TORCH_WEST,
  "0,0,1": BLOCK_TORCH_SOUTH,
  "0,0,-1": BLOCK_TORCH_NORTH,
};

const FIRE_BY_NORMAL: Record<string, number> = {
  "0,1,0": BLOCK_FIRE,
  "1,0,0": BLOCK_FIRE_EAST,
  "-1,0,0": BLOCK_FIRE_WEST,
  "0,0,1": BLOCK_FIRE_SOUTH,
  "0,0,-1": BLOCK_FIRE_NORTH,
  "0,-1,0": BLOCK_FIRE_CEIL,
};

const H = BLOCK_SIZE / 2;
const P_SIZE = BLOCK_SIZE / 16;

interface LocalHitbox {
  min: readonly [number, number, number];
  max: readonly [number, number, number];
}

const CUSTOM_HITBOXES: Record<number, LocalHitbox> = {
  [BLOCK_TORCH]: { min: [-0.21, -H, -0.21], max: [0.21, -H + 0.98, 0.21] },
  [BLOCK_TORCH_EAST]: { min: [-H, -0.36, -0.21], max: [-H + 0.46, 0.6, 0.21] },
  [BLOCK_TORCH_WEST]: { min: [H - 0.46, -0.36, -0.21], max: [H, 0.6, 0.21] },
  [BLOCK_TORCH_SOUTH]: { min: [-0.21, -0.36, -H], max: [0.21, 0.6, -H + 0.46] },
  [BLOCK_TORCH_NORTH]: { min: [-0.21, -0.36, H - 0.46], max: [0.21, 0.6, H] },
  [BLOCK_ROSE]: {
    min: [-0.28, -H, -0.28],
    max: [0.28, -H + BLOCK_SIZE * 0.65, 0.28],
  },
  [BLOCK_SHORT_GRASS]: {
    min: [-0.52, -H, -0.52],
    max: [0.52, -H + BLOCK_SIZE * 0.72, 0.52],
  },
  [BLOCK_TALL_GRASS]: {
    min: [-0.55, -H, -0.55],
    max: [0.55, -H + BLOCK_SIZE * 0.95, 0.55],
  },
  [BLOCK_SUGAR_CANE]: {
    min: [-0.46, -H, -0.46],
    max: [0.46, H, 0.46],
  },
  [BLOCK_OAK_SLAB]: { min: [-H, -H, -H], max: [H, 0, H] },
  [BLOCK_STONE_SLAB]: { min: [-H, -H, -H], max: [H, 0, H] },
  [BLOCK_STONE_SLAB_TOP]: { min: [-H, 0, -H], max: [H, H, H] },
  [BLOCK_COBBLESTONE_SLAB]: { min: [-H, -H, -H], max: [H, 0, H] },
  [BLOCK_COBBLESTONE_SLAB_TOP]: { min: [-H, 0, -H], max: [H, H, H] },
  [BLOCK_OAK_FENCE]: {
    min: [-4 * P_SIZE, -H, -4 * P_SIZE],
    max: [4 * P_SIZE, H, 4 * P_SIZE],
  },
  [BLOCK_OAK_FENCE_GATE_Z]: {
    min: [-H, -3 * P_SIZE, -2 * P_SIZE],
    max: [H, H, 2 * P_SIZE],
  },
  [BLOCK_OAK_FENCE_GATE_Z_OPEN]: {
    min: [-H, -3 * P_SIZE, -2 * P_SIZE],
    max: [H, H, 2 * P_SIZE],
  },
  [BLOCK_OAK_FENCE_GATE_X]: {
    min: [-2 * P_SIZE, -3 * P_SIZE, -H],
    max: [2 * P_SIZE, H, H],
  },
  [BLOCK_OAK_FENCE_GATE_X_OPEN]: {
    min: [-2 * P_SIZE, -3 * P_SIZE, -H],
    max: [2 * P_SIZE, H, H],
  },
  [BLOCK_CHEST_SOUTH]: {
    min: [-7 * P_SIZE, -H, -7 * P_SIZE],
    max: [7 * P_SIZE, H - 2 * P_SIZE, 7 * P_SIZE],
  },
  [BLOCK_CHEST_NORTH]: {
    min: [-7 * P_SIZE, -H, -7 * P_SIZE],
    max: [7 * P_SIZE, H - 2 * P_SIZE, 7 * P_SIZE],
  },
  [BLOCK_CHEST_WEST]: {
    min: [-7 * P_SIZE, -H, -7 * P_SIZE],
    max: [7 * P_SIZE, H - 2 * P_SIZE, 7 * P_SIZE],
  },
  [BLOCK_CHEST_EAST]: {
    min: [-7 * P_SIZE, -H, -7 * P_SIZE],
    max: [7 * P_SIZE, H - 2 * P_SIZE, 7 * P_SIZE],
  },
};

const WHEAT_HALF_XZ = BLOCK_SIZE * 0.4;
for (let stage = 0; stage <= 7; stage++) {
  const heightRatio = 0.2 + (stage / 7) * 0.65;
  CUSTOM_HITBOXES[BLOCK_WHEAT_0 + stage] = {
    min: [-WHEAT_HALF_XZ, -H, -WHEAT_HALF_XZ],
    max: [WHEAT_HALF_XZ, -H + BLOCK_SIZE * heightRatio, WHEAT_HALF_XZ],
  };
}
for (let stage = 0; stage <= 3; stage++) {
  const heightRatio = 0.2 + (stage / 3) * 0.55;
  CUSTOM_HITBOXES[BLOCK_CARROT_0 + stage] = {
    min: [-WHEAT_HALF_XZ, -H, -WHEAT_HALF_XZ],
    max: [WHEAT_HALF_XZ, -H + BLOCK_SIZE * heightRatio, WHEAT_HALF_XZ],
  };
}

function intersectRayAABB(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  outNormal: THREE.Vector3,
): number | null {
  let tMin = 0,
    tMax = Infinity,
    hitAxis = -1,
    hitSign = 0;
  const checkAxis = (
    o: number,
    d: number,
    bMin: number,
    bMax: number,
    axis: number,
  ) => {
    if (Math.abs(d) < 1e-8) return o >= bMin && o <= bMax;
    const inv = 1 / d;
    let t1 = (bMin - o) * inv,
      t2 = (bMax - o) * inv,
      s = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      s = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitAxis = axis;
      hitSign = s;
    }
    if (t2 < tMax) tMax = t2;
    return tMin <= tMax;
  };
  if (
    !checkAxis(origin.x, dir.x, minX, maxX, 0) ||
    !checkAxis(origin.y, dir.y, minY, maxY, 1) ||
    !checkAxis(origin.z, dir.z, minZ, maxZ, 2)
  )
    return null;
  if (hitAxis === 0) outNormal.set(hitSign, 0, 0);
  else if (hitAxis === 1) outNormal.set(0, hitSign, 0);
  else if (hitAxis === 2) outNormal.set(0, 0, hitSign);
  return tMin;
}

function buildShapedCrackGeometry(
  gx: number,
  gy: number,
  gz: number,
  bType: number,
): THREE.BufferGeometry {
  const e = 0.009;
  const boxes: [number, number, number, number, number, number][] = [];
  const push = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
  ) => boxes.push([x0, x1, y0, y1, z0, z1]);

  if (isSlabBlock(bType)) {
    if (isTopSlabBlock(bType)) push(-H, H, 0, H, -H, H);
    else push(-H, H, -H, 0, -H, H);
  } else if (isStairBlock(bType)) {
    push(-H, H, -H, 0, -H, H);
    const stairMask = (st: number) => {
      const sf = getStairFacing(st);
      return sf === 0
        ? 0b0011
        : sf === 1
          ? 0b1100
          : sf === 2
            ? 0b1010
            : sf === 3
              ? 0b0101
              : 0;
    };
    const fDir = getStairFacing(bType);
    let mask = stairMask(bType);
    const isZ = fDir === 0 || fDir === 1;
    const bx = fDir === 2 ? 1 : fDir === 3 ? -1 : 0;
    const bz = fDir === 0 ? -1 : fDir === 1 ? 1 : 0;
    const isPerp = (st: number) => {
      const sf = getStairFacing(st);
      return sf !== -1 && (isZ ? sf >= 2 : sf < 2);
    };
    const backNb = getGlobalBlock(gx + bx, gy, gz + bz);
    const frontNb = getGlobalBlock(gx - bx, gy, gz - bz);
    if (isPerp(backNb)) mask &= stairMask(backNb);
    else if (isPerp(frontNb)) mask |= stairMask(frontNb);
    if ((mask & 0b0011) === 0b0011) {
      push(-H, H, 0, H, -H, 0);
      mask &= ~0b0011;
    }
    if ((mask & 0b1100) === 0b1100) {
      push(-H, H, 0, H, 0, H);
      mask &= ~0b1100;
    }
    if ((mask & 0b1010) === 0b1010) {
      push(0, H, 0, H, -H, H);
      mask &= ~0b1010;
    }
    if ((mask & 0b0101) === 0b0101) {
      push(-H, 0, 0, H, -H, H);
      mask &= ~0b0101;
    }
    if (mask & 1) push(-H, 0, 0, H, -H, 0);
    if (mask & 2) push(0, H, 0, H, -H, 0);
    if (mask & 4) push(-H, 0, 0, H, 0, H);
    if (mask & 8) push(0, H, 0, H, 0, H);
  } else if (isFenceBlock(bType)) {
    const connects = (nb: number) =>
      isFenceBlock(nb) ||
      isFenceGateBlock(nb) ||
      (nb > 0 &&
        !isWaterBlock(nb) &&
        !isTorchBlock(nb) &&
        !isPlantBlock(nb) &&
        !isSlabBlock(nb) &&
        !isStairBlock(nb) &&
        !isLeverBlock(nb) &&
        nb !== BLOCK_GLASS_PANE &&
        nb !== BLOCK_IRON_BARS);
    push(-2 * P_SIZE, 2 * P_SIZE, -H, H, -2 * P_SIZE, 2 * P_SIZE);
    if (connects(getGlobalBlock(gx + 1, gy, gz))) {
      push(2 * P_SIZE, H, 4 * P_SIZE, 7 * P_SIZE, -P_SIZE, P_SIZE);
      push(2 * P_SIZE, H, -2 * P_SIZE, P_SIZE, -P_SIZE, P_SIZE);
    }
    if (connects(getGlobalBlock(gx - 1, gy, gz))) {
      push(-H, -2 * P_SIZE, 4 * P_SIZE, 7 * P_SIZE, -P_SIZE, P_SIZE);
      push(-H, -2 * P_SIZE, -2 * P_SIZE, P_SIZE, -P_SIZE, P_SIZE);
    }
    if (connects(getGlobalBlock(gx, gy, gz + 1))) {
      push(-P_SIZE, P_SIZE, 4 * P_SIZE, 7 * P_SIZE, 2 * P_SIZE, H);
      push(-P_SIZE, P_SIZE, -2 * P_SIZE, P_SIZE, 2 * P_SIZE, H);
    }
    if (connects(getGlobalBlock(gx, gy, gz - 1))) {
      push(-P_SIZE, P_SIZE, 4 * P_SIZE, 7 * P_SIZE, -H, -2 * P_SIZE);
      push(-P_SIZE, P_SIZE, -2 * P_SIZE, P_SIZE, -H, -2 * P_SIZE);
    }
  } else if (isWallBlock(bType)) {
    const connects = (nb: number) =>
      isWallBlock(nb) ||
      isFenceBlock(nb) ||
      isFenceGateBlock(nb) ||
      nb === BLOCK_IRON_BARS ||
      (nb > 0 &&
        !isWaterBlock(nb) &&
        !isTorchBlock(nb) &&
        !isPlantBlock(nb) &&
        !isSlabBlock(nb) &&
        !isStairBlock(nb) &&
        !isPressurePlateBlock(nb) &&
        !isButtonBlock(nb) &&
        !isLeverBlock(nb) &&
        !isTrapdoorBlock(nb) &&
        !isLadderBlock(nb) &&
        !isDoorBlock(nb) &&
        !isCakeBlock(nb) &&
        nb !== BLOCK_GLASS_PANE);
    const nE = getGlobalBlock(gx + 1, gy, gz);
    const nW = getGlobalBlock(gx - 1, gy, gz);
    const nS = getGlobalBlock(gx, gy, gz + 1);
    const nN = getGlobalBlock(gx, gy, gz - 1);
    const cE = connects(nE);
    const cW = connects(nW);
    const cS = connects(nS);
    const cN = connects(nN);
    const above = getGlobalBlock(gx, gy + 1, gz);
    const hasAbove =
      above !== BLOCK_AIR && !isWaterBlock(above) && !isPlantBlock(above);
    const isStraightX =
      isWallBlock(nE) && isWallBlock(nW) && !cN && !cS && !hasAbove;
    const isStraightZ =
      isWallBlock(nN) && isWallBlock(nS) && !cE && !cW && !hasAbove;
    const wallTop = 6 * P_SIZE;
    if (isStraightX) {
      push(-H, H, -H, wallTop, -3 * P_SIZE, 3 * P_SIZE);
    } else if (isStraightZ) {
      push(-3 * P_SIZE, 3 * P_SIZE, -H, wallTop, -H, H);
    } else {
      push(-4 * P_SIZE, 4 * P_SIZE, -H, H, -4 * P_SIZE, 4 * P_SIZE);
      if (cE) push(4 * P_SIZE, H, -H, wallTop, -3 * P_SIZE, 3 * P_SIZE);
      if (cW) push(-H, -4 * P_SIZE, -H, wallTop, -3 * P_SIZE, 3 * P_SIZE);
      if (cS) push(-3 * P_SIZE, 3 * P_SIZE, -H, wallTop, 4 * P_SIZE, H);
      if (cN) push(-3 * P_SIZE, 3 * P_SIZE, -H, wallTop, -H, -4 * P_SIZE);
    }
  } else if (isBedBlock(bType)) {
    const bSt = getBedState(bType);
    if (bSt) {
      const [ox, oz] = getBedOtherHalfOffset(bSt);
      const x0 = Math.min(-H, ox * BLOCK_SIZE - H);
      const x1 = Math.max(H, ox * BLOCK_SIZE + H);
      const z0 = Math.min(-H, oz * BLOCK_SIZE - H);
      const z1 = Math.max(H, oz * BLOCK_SIZE + H);
      push(x0, x1, -H, -H + 9 * P_SIZE, z0, z1);
    } else {
      push(-H, H, -H, -H + 9 * P_SIZE, -H, H);
    }
  } else if (isCakeBlock(bType)) {
    const bites = getCakeBites(bType);
    push(
      -7 * P_SIZE + bites * 2 * P_SIZE,
      7 * P_SIZE,
      -H,
      0,
      -7 * P_SIZE,
      7 * P_SIZE,
    );
  } else if (isFenceGateBlock(bType)) {
    const swap =
      bType === BLOCK_OAK_FENCE_GATE_X || bType === BLOCK_OAK_FENCE_GATE_X_OPEN;
    const isOpen =
      bType === BLOCK_OAK_FENCE_GATE_Z_OPEN ||
      bType === BLOCK_OAK_FENCE_GATE_X_OPEN;
    const gPush = (
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number,
    ) => (swap ? push(z0, z1, y0, y1, x0, x1) : push(x0, x1, y0, y1, z0, z1));
    gPush(-H, -6 * P_SIZE, -3 * P_SIZE, H, -P_SIZE, P_SIZE);
    gPush(6 * P_SIZE, H, -3 * P_SIZE, H, -P_SIZE, P_SIZE);
    if (!isOpen) {
      gPush(-6 * P_SIZE, 6 * P_SIZE, 4 * P_SIZE, 7 * P_SIZE, -P_SIZE, P_SIZE);
      gPush(-6 * P_SIZE, 6 * P_SIZE, -2 * P_SIZE, P_SIZE, -P_SIZE, P_SIZE);
      gPush(-P_SIZE, P_SIZE, P_SIZE, 4 * P_SIZE, -P_SIZE, P_SIZE);
    } else {
      gPush(-H, -6 * P_SIZE, 4 * P_SIZE, 7 * P_SIZE, P_SIZE, 7 * P_SIZE);
      gPush(-H, -6 * P_SIZE, -2 * P_SIZE, P_SIZE, P_SIZE, 7 * P_SIZE);
      gPush(-H, -6 * P_SIZE, P_SIZE, 4 * P_SIZE, 5 * P_SIZE, 7 * P_SIZE);
      gPush(6 * P_SIZE, H, 4 * P_SIZE, 7 * P_SIZE, P_SIZE, 7 * P_SIZE);
      gPush(6 * P_SIZE, H, -2 * P_SIZE, P_SIZE, P_SIZE, 7 * P_SIZE);
      gPush(6 * P_SIZE, H, P_SIZE, 4 * P_SIZE, 5 * P_SIZE, 7 * P_SIZE);
    }
  } else if (isChestBlock(bType)) {
    const isOpen = isOpenChestBlock(bType);
    const baseType = getChestOpenVariant(bType, false);
    const group = resolveChestGroup(gx, gy, gz, baseType);
    const isZ =
      baseType === BLOCK_CHEST_SOUTH || baseType === BLOCK_CHEST_NORTH;
    const isPrimary =
      group.primary.x === gx &&
      group.primary.y === gy &&
      group.primary.z === gz;
    let x0 = -7 * P_SIZE,
      x1 = 7 * P_SIZE,
      z0 = -7 * P_SIZE,
      z1 = 7 * P_SIZE;
    if (group.isDouble) {
      if (isZ) {
        if (isPrimary) x1 = H;
        else x0 = -H;
      } else {
        if (isPrimary) z1 = H;
        else z0 = -H;
      }
    }
    push(x0, x1, -H, isOpen ? -H + 9 * P_SIZE : H - 2 * P_SIZE, z0, z1);
  } else if (isDoorBlock(bType)) {
    const st = getDoorState(bType);
    if (st) {
      const box = getDoorBox(bType, BLOCK_SIZE);
      const y0 = st.isTop ? -H - BLOCK_SIZE : -H;
      const y1 = st.isTop ? H : H + BLOCK_SIZE;
      push(box.x0, box.x1, y0, y1, box.z0, box.z1);
    }
  } else if (isPressurePlateBlock(bType)) {
    const pH = isPressedPressurePlate(bType) ? 0.5 * P_SIZE : P_SIZE;
    push(-7 * P_SIZE, 7 * P_SIZE, -H, -H + pH, -7 * P_SIZE, 7 * P_SIZE);
  } else if (isButtonBlock(bType)) {
    const bBox = getButtonBox(bType, BLOCK_SIZE);
    push(bBox.x0, bBox.x1, bBox.y0, bBox.y1, bBox.z0, bBox.z1);
  } else if (isLeverBlock(bType)) {
    const face = getLeverFace(bType);
    if (face === 0)
      push(
        -H,
        -H + 3 * P_SIZE,
        -4 * P_SIZE,
        4 * P_SIZE,
        -3 * P_SIZE,
        3 * P_SIZE,
      );
    else if (face === 1)
      push(H - 3 * P_SIZE, H, -4 * P_SIZE, 4 * P_SIZE, -3 * P_SIZE, 3 * P_SIZE);
    else if (face === 2)
      push(
        -3 * P_SIZE,
        3 * P_SIZE,
        -H,
        -H + 3 * P_SIZE,
        -4 * P_SIZE,
        4 * P_SIZE,
      );
    else if (face === 3)
      push(-3 * P_SIZE, 3 * P_SIZE, H - 3 * P_SIZE, H, -4 * P_SIZE, 4 * P_SIZE);
    else if (face === 4)
      push(
        -3 * P_SIZE,
        3 * P_SIZE,
        -4 * P_SIZE,
        4 * P_SIZE,
        -H,
        -H + 3 * P_SIZE,
      );
    else if (face === 5)
      push(-3 * P_SIZE, 3 * P_SIZE, -4 * P_SIZE, 4 * P_SIZE, H - 3 * P_SIZE, H);
    else if (face === 6)
      push(
        -4 * P_SIZE,
        4 * P_SIZE,
        -H,
        -H + 3 * P_SIZE,
        -3 * P_SIZE,
        3 * P_SIZE,
      );
    else
      push(-4 * P_SIZE, 4 * P_SIZE, H - 3 * P_SIZE, H, -3 * P_SIZE, 3 * P_SIZE);
  } else if (isTrapdoorBlock(bType)) {
    const tBox = getTrapdoorBox(bType, BLOCK_SIZE);
    push(tBox.x0, tBox.x1, tBox.y0, tBox.y1, tBox.z0, tBox.z1);
  } else if (isLadderBlock(bType)) {
    const lBox = getLadderBox(bType, BLOCK_SIZE);
    push(lBox.x0, lBox.x1, lBox.y0, lBox.y1, lBox.z0, lBox.z1);
  } else if (bType === BLOCK_IRON_BARS) {
    const connects = (nb: number) =>
      nb !== BLOCK_AIR &&
      !isWaterBlock(nb) &&
      !isTorchBlock(nb) &&
      !isPlantBlock(nb) &&
      !isPressurePlateBlock(nb) &&
      !isButtonBlock(nb) &&
      !isLeverBlock(nb) &&
      !isLadderBlock(nb) &&
      !isFenceBlock(nb) &&
      !isFenceGateBlock(nb) &&
      !isCakeBlock(nb) &&
      nb !== BLOCK_GLASS_PANE;
    let cE = connects(getGlobalBlock(gx + 1, gy, gz));
    let cW = connects(getGlobalBlock(gx - 1, gy, gz));
    let cS = connects(getGlobalBlock(gx, gy, gz + 1));
    let cN = connects(getGlobalBlock(gx, gy, gz - 1));
    if (!cE && !cW && !cS && !cN) {
      cE = true;
      cW = true;
      cS = true;
      cN = true;
    }
    const T = P_SIZE / 1.5;
    push(-T, T, -H, H, -T, T);
    if (cE) push(T, H, -H, H, -T, T);
    if (cW) push(-H, -T, -H, H, -T, T);
    if (cS) push(-T, T, -H, H, T, H);
    if (cN) push(-T, T, -H, H, -H, -T);
  }

  let vTotal = 0,
    iTotal = 0;
  const isDoor = isDoorBlock(bType);
  const parts = boxes.map(([x0, x1, y0, y1, z0, z1]) => {
    const g = new THREE.BoxGeometry(
      x1 - x0 + e * 2,
      y1 - y0 + e * 2,
      z1 - z0 + e * 2,
    );
    g.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const ySpan = Math.max(0.001, y1 - y0);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i),
        py = pos.getY(i),
        pz = pos.getZ(i);
      const nx = Math.abs(norm.getX(i)),
        ny = Math.abs(norm.getY(i));
      const vCoord = isDoor ? (py - y0) / ySpan : (py + H) / BLOCK_SIZE;
      if (nx > 0.5) uv.setXY(i, (pz + H) / BLOCK_SIZE, vCoord);
      else if (ny > 0.5)
        uv.setXY(i, (px + H) / BLOCK_SIZE, (pz + H) / BLOCK_SIZE);
      else uv.setXY(i, (px + H) / BLOCK_SIZE, vCoord);
    }
    uv.needsUpdate = true;
    vTotal += pos.count;
    iTotal += g.index!.count;
    return g;
  });

  const posOut = new Float32Array(vTotal * 3);
  const uvOut = new Float32Array(vTotal * 2);
  const indOut = new Uint16Array(iTotal);
  let vo = 0,
    io = 0;
  for (const g of parts) {
    posOut.set((g.attributes.position as THREE.BufferAttribute).array, vo * 3);
    uvOut.set((g.attributes.uv as THREE.BufferAttribute).array, vo * 2);
    const src = g.index!.array;
    for (let i = 0; i < src.length; i++) indOut[io + i] = src[i] + vo;
    vo += g.attributes.position.count;
    io += src.length;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(posOut, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvOut, 2));
  merged.setIndex(new THREE.BufferAttribute(indOut, 1));
  return merged;
}

interface UsePlayerMiningProps {
  camera: THREE.Camera;
  isMiningRef: React.MutableRefObject<boolean>;
  isBuildingRef: React.MutableRefObject<boolean>;
  mineReleaseTimeRef: React.MutableRefObject<number>;
  onBlockBreak?: (x: number, y: number, z: number, blockType?: number) => void;
  onBlockPlace?: (x: number, y: number, z: number, blockType: number) => void;
  onMiningHit?: (
    x: number,
    y: number,
    z: number,
    blockType?: number,
    nx?: number,
    ny?: number,
    nz?: number,
  ) => void;
  posRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
  timeRef: React.MutableRefObject<number>;
  outlineMeshRef: React.RefObject<THREE.LineSegments | null>;
  onOpenCraftingTable?: () => void;
  onOpenFurnace?: (furnaceKey: string) => void;
  onOpenChest?: (
    chestKey: string,
    isDouble: boolean,
    x: number,
    y: number,
    z: number,
  ) => void;
}

export function usePlayerMining({
  camera,
  isMiningRef,
  isBuildingRef,
  mineReleaseTimeRef,
  onBlockBreak,
  onBlockPlace,
  onMiningHit,
  posRef,
  timeRef,
  outlineMeshRef,
  onOpenCraftingTable,
  onOpenFurnace,
  onOpenChest,
}: UsePlayerMiningProps) {
  const mineProgress = useRef(0);
  const mineTarget = useRef<THREE.Vector3 | null>(null);
  const particleTimer = useRef(0);
  const placeCooldownRef = useRef(0);
  const mineCooldownUntilRef = useRef(0);
  const blockInteractUntilReleaseRef = useRef(false);
  const craftingCooldownUntilRef = useRef(0);
  const recentlyBrokenRef = useRef<Set<string>>(new Set());
  const bowChargeTimeRef = useRef(0);
  const wasDrawingBowRef = useRef(false);
  const attackCooldownUntilRef = useRef(0);
  const shapedCrackKeyRef = useRef("");
  const shapedCrackGeoRef = useRef<THREE.BufferGeometry | null>(null);

  const getVoxelHit = (
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist: number,
  ) => {
    const { mapSize, minY } = getWorldConfig();
    const bottomFloorY = minY - 1;
    let x = Math.floor(rayOrigin.x / BLOCK_SIZE + 0.5);
    let y = Math.floor(rayOrigin.y / BLOCK_SIZE + 1.0);
    let z = Math.floor(rayOrigin.z / BLOCK_SIZE + 0.5);
    const stepX = Math.sign(rayDir.x),
      stepY = Math.sign(rayDir.y),
      stepZ = Math.sign(rayDir.z);
    const voxelEdgeX =
      stepX > 0 ? (x + 0.5) * BLOCK_SIZE : (x - 0.5) * BLOCK_SIZE;
    const voxelEdgeY = stepY > 0 ? y * BLOCK_SIZE : (y - 1) * BLOCK_SIZE;
    const voxelEdgeZ =
      stepZ > 0 ? (z + 0.5) * BLOCK_SIZE : (z - 0.5) * BLOCK_SIZE;
    let tMaxX = stepX !== 0 ? (voxelEdgeX - rayOrigin.x) / rayDir.x : Infinity;
    let tMaxY = stepY !== 0 ? (voxelEdgeY - rayOrigin.y) / rayDir.y : Infinity;
    let tMaxZ = stepZ !== 0 ? (voxelEdgeZ - rayOrigin.z) / rayDir.z : Infinity;
    const tDeltaX = stepX !== 0 ? BLOCK_SIZE / Math.abs(rayDir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? BLOCK_SIZE / Math.abs(rayDir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? BLOCK_SIZE / Math.abs(rayDir.z) : Infinity;
    let hitDistance = 0;
    const normal = tempHitNormal.set(0, 0, 0);

    for (let i = 0; i < 20; i++) {
      if (hitDistance > maxDist) break;
      if (x < 0 || x >= mapSize || z < 0 || z >= mapSize) return null;
      if (y <= bottomFloorY) {
        return {
          x,
          y,
          z,
          normal,
          distance: hitDistance,
          blockType: 0,
          isUnbreakable: true,
        };
      }

      const bType = getGlobalBlock(x, y, z);
      const isRecentlyBroken = recentlyBrokenRef.current.has(`${x},${y},${z}`);

      if (
        bType > 0 &&
        !isWaterBlock(bType) &&
        !isLavaBlock(bType) &&
        !isRecentlyBroken
      ) {
        let hb = CUSTOM_HITBOXES[bType];
        if (isDoorBlock(bType)) {
          const dBox = getDoorBox(bType, BLOCK_SIZE);
          hb = {
            min: [dBox.x0, dBox.y0, dBox.z0],
            max: [dBox.x1, dBox.y1, dBox.z1],
          };
        } else if (isPressurePlateBlock(bType)) {
          const pH = isPressedPressurePlate(bType) ? 0.5 * P_SIZE : P_SIZE;
          hb = {
            min: [-7 * P_SIZE, -H, -7 * P_SIZE],
            max: [7 * P_SIZE, -H + pH, 7 * P_SIZE],
          };
        } else if (isButtonBlock(bType)) {
          const bBox = getButtonBox(bType, BLOCK_SIZE);
          hb = {
            min: [bBox.x0, bBox.y0, bBox.z0],
            max: [bBox.x1, bBox.y1, bBox.z1],
          };
        } else if (isLeverBlock(bType)) {
          const lBox = getLeverBox(bType, BLOCK_SIZE);
          hb = {
            min: [lBox.x0, lBox.y0, lBox.z0],
            max: [lBox.x1, lBox.y1, lBox.z1],
          };
        } else if (isTrapdoorBlock(bType)) {
          const tBox = getTrapdoorBox(bType, BLOCK_SIZE);
          hb = {
            min: [tBox.x0, tBox.y0, tBox.z0],
            max: [tBox.x1, tBox.y1, tBox.z1],
          };
        } else if (isLadderBlock(bType)) {
          const lBox = getLadderBox(bType, BLOCK_SIZE);
          hb = {
            min: [lBox.x0, lBox.y0, lBox.z0],
            max: [lBox.x1, lBox.y1, lBox.z1],
          };
        } else if (isFireBlock(bType)) {
          const t = 2 * P_SIZE;
          if (bType === BLOCK_FIRE) {
            hb = { min: [-H, -H, -H], max: [H, -H + BLOCK_SIZE * 0.85, H] };
          } else if (bType === BLOCK_FIRE_EAST) {
            hb = { min: [-H, -H, -H], max: [-H + t, H, H] };
          } else if (bType === BLOCK_FIRE_WEST) {
            hb = { min: [H - t, -H, -H], max: [H, H, H] };
          } else if (bType === BLOCK_FIRE_SOUTH) {
            hb = { min: [-H, -H, -H], max: [H, H, -H + t] };
          } else if (bType === BLOCK_FIRE_NORTH) {
            hb = { min: [-H, -H, H - t], max: [H, H, H] };
          } else {
            hb = { min: [-H, H - t, -H], max: [H, H, H] };
          }
        } else if (bType === BLOCK_IRON_BARS) {
          const connects = (nb: number) =>
            nb !== BLOCK_AIR &&
            !isWaterBlock(nb) &&
            !isTorchBlock(nb) &&
            !isPlantBlock(nb) &&
            !isPressurePlateBlock(nb) &&
            !isButtonBlock(nb) &&
            !isLeverBlock(nb) &&
            !isLadderBlock(nb) &&
            !isFenceBlock(nb) &&
            !isFenceGateBlock(nb) &&
            !isCakeBlock(nb) &&
            nb !== BLOCK_GLASS_PANE;
          let cE = connects(getGlobalBlock(x + 1, y, z));
          let cW = connects(getGlobalBlock(x - 1, y, z));
          let cS = connects(getGlobalBlock(x, y, z + 1));
          let cN = connects(getGlobalBlock(x, y, z - 1));
          if (!cE && !cW && !cS && !cN) {
            cE = true;
            cW = true;
            cS = true;
            cN = true;
          }
          const T = P_SIZE / 1.5;
          hb = {
            min: [cW ? -H : -T, -H, cN ? -H : -T],
            max: [cE ? H : T, H, cS ? H : T],
          };
        } else if (bType === BLOCK_OAK_FENCE) {
          const connects = (nb: number) =>
            isFenceBlock(nb) ||
            isFenceGateBlock(nb) ||
            (nb > 0 &&
              !isWaterBlock(nb) &&
              !isTorchBlock(nb) &&
              !isPlantBlock(nb) &&
              !isSlabBlock(nb) &&
              !isStairBlock(nb) &&
              !isLeverBlock(nb) &&
              !isCakeBlock(nb) &&
              nb !== BLOCK_GLASS_PANE &&
              nb !== BLOCK_IRON_BARS);
          const cE = connects(getGlobalBlock(x + 1, y, z));
          const cW = connects(getGlobalBlock(x - 1, y, z));
          const cS = connects(getGlobalBlock(x, y, z + 1));
          const cN = connects(getGlobalBlock(x, y, z - 1));
          hb = {
            min: [cW ? -H : -2 * P_SIZE, -H, cN ? -H : -2 * P_SIZE],
            max: [cE ? H : 2 * P_SIZE, H, cS ? H : 2 * P_SIZE],
          };
        } else if (isWallBlock(bType)) {
          const connects = (nb: number) =>
            isWallBlock(nb) ||
            isFenceBlock(nb) ||
            isFenceGateBlock(nb) ||
            nb === BLOCK_IRON_BARS ||
            (nb > 0 &&
              !isWaterBlock(nb) &&
              !isTorchBlock(nb) &&
              !isPlantBlock(nb) &&
              !isSlabBlock(nb) &&
              !isStairBlock(nb) &&
              !isPressurePlateBlock(nb) &&
              !isButtonBlock(nb) &&
              !isLeverBlock(nb) &&
              !isTrapdoorBlock(nb) &&
              !isLadderBlock(nb) &&
              !isDoorBlock(nb) &&
              !isCakeBlock(nb) &&
              nb !== BLOCK_GLASS_PANE);
          const nE = getGlobalBlock(x + 1, y, z);
          const nW = getGlobalBlock(x - 1, y, z);
          const nS = getGlobalBlock(x, y, z + 1);
          const nN = getGlobalBlock(x, y, z - 1);
          const cE = connects(nE);
          const cW = connects(nW);
          const cS = connects(nS);
          const cN = connects(nN);
          const above = getGlobalBlock(x, y + 1, z);
          const hasAbove =
            above !== BLOCK_AIR && !isWaterBlock(above) && !isPlantBlock(above);
          const isStraightX =
            isWallBlock(nE) && isWallBlock(nW) && !cN && !cS && !hasAbove;
          const isStraightZ =
            isWallBlock(nN) && isWallBlock(nS) && !cE && !cW && !hasAbove;
          const wallTop = isStraightX || isStraightZ ? 6 * P_SIZE : H;
          hb = {
            min: [
              cW ? -H : isStraightZ ? -3 * P_SIZE : -4 * P_SIZE,
              -H,
              cN ? -H : isStraightX ? -3 * P_SIZE : -4 * P_SIZE,
            ],
            max: [
              cE ? H : isStraightZ ? 3 * P_SIZE : 4 * P_SIZE,
              wallTop,
              cS ? H : isStraightX ? 3 * P_SIZE : 4 * P_SIZE,
            ],
          };
        } else if (isBedBlock(bType)) {
          hb = {
            min: [-H, -H, -H],
            max: [H, -H + 9 * P_SIZE, H],
          };
        } else if (isCakeBlock(bType)) {
          const bites = getCakeBites(bType);
          hb = {
            min: [-7 * P_SIZE + bites * 2 * P_SIZE, -H, -7 * P_SIZE],
            max: [7 * P_SIZE, 0, 7 * P_SIZE],
          };
        }
        if (hb) {
          const cx = x * BLOCK_SIZE,
            cy = (y - 0.5) * BLOCK_SIZE,
            cz = z * BLOCK_SIZE;
          const customT = intersectRayAABB(
            rayOrigin,
            rayDir,
            cx + hb.min[0],
            cy + hb.min[1],
            cz + hb.min[2],
            cx + hb.max[0],
            cy + hb.max[1],
            cz + hb.max[2],
            normal,
          );
          if (customT !== null && customT <= maxDist) {
            return {
              x,
              y,
              z,
              normal,
              distance: customT,
              blockType: bType,
              isUnbreakable: false,
              hitbox: hb,
            };
          }
        } else {
          return {
            x,
            y,
            z,
            normal,
            distance: hitDistance,
            blockType: bType,
            isUnbreakable: false,
            hitbox: undefined,
          };
        }
      }

      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        hitDistance = tMaxX;
        x += stepX;
        tMaxX += tDeltaX;
        normal.set(-stepX, 0, 0);
      } else if (tMaxY < tMaxZ) {
        hitDistance = tMaxY;
        y += stepY;
        tMaxY += tDeltaY;
        normal.set(0, -stepY, 0);
      } else {
        hitDistance = tMaxZ;
        z += stepZ;
        tMaxZ += tDeltaZ;
        normal.set(0, 0, -stepZ);
      }
    }
    return null;
  };

  const getWaterSourceHit = (
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist: number,
  ) => {
    const { mapSize, minY } = getWorldConfig();
    const bottomFloorY = minY - 1;
    let x = Math.floor(rayOrigin.x / BLOCK_SIZE + 0.5);
    let y = Math.floor(rayOrigin.y / BLOCK_SIZE + 1.0);
    let z = Math.floor(rayOrigin.z / BLOCK_SIZE + 0.5);
    const stepX = Math.sign(rayDir.x),
      stepY = Math.sign(rayDir.y),
      stepZ = Math.sign(rayDir.z);
    const voxelEdgeX =
      stepX > 0 ? (x + 0.5) * BLOCK_SIZE : (x - 0.5) * BLOCK_SIZE;
    const voxelEdgeY = stepY > 0 ? y * BLOCK_SIZE : (y - 1) * BLOCK_SIZE;
    const voxelEdgeZ =
      stepZ > 0 ? (z + 0.5) * BLOCK_SIZE : (z - 0.5) * BLOCK_SIZE;
    let tMaxX = stepX !== 0 ? (voxelEdgeX - rayOrigin.x) / rayDir.x : Infinity;
    let tMaxY = stepY !== 0 ? (voxelEdgeY - rayOrigin.y) / rayDir.y : Infinity;
    let tMaxZ = stepZ !== 0 ? (voxelEdgeZ - rayOrigin.z) / rayDir.z : Infinity;
    const tDeltaX = stepX !== 0 ? BLOCK_SIZE / Math.abs(rayDir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? BLOCK_SIZE / Math.abs(rayDir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? BLOCK_SIZE / Math.abs(rayDir.z) : Infinity;
    let hitDistance = 0;

    for (let i = 0; i < 20; i++) {
      if (hitDistance > maxDist) break;
      if (x < 0 || x >= mapSize || z < 0 || z >= mapSize || y <= bottomFloorY)
        return null;
      const bType = getGlobalBlock(x, y, z);
      if (bType === BLOCK_WATER || bType === BLOCK_LAVA) {
        return { x, y, z, blockType: bType };
      }
      if (
        bType > 0 &&
        !isWaterBlock(bType) &&
        !isLavaBlock(bType) &&
        !isTorchBlock(bType) &&
        !isPlantBlock(bType)
      )
        return null;
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        hitDistance = tMaxX;
        x += stepX;
        tMaxX += tDeltaX;
      } else if (tMaxY < tMaxZ) {
        hitDistance = tMaxY;
        y += stepY;
        tMaxY += tDeltaY;
      } else {
        hitDistance = tMaxZ;
        z += stepZ;
        tMaxZ += tDeltaZ;
      }
    }
    return null;
  };

  const tryScoopWater = (rayDir: THREE.Vector3) => {
    if (blockInteractUntilReleaseRef.current) return false;
    const liquidHit = getWaterSourceHit(
      camera.position,
      rayDir,
      MAX_MINING_DISTANCE,
    );
    if (!liquidHit || !onBlockPlace) return false;
    const isLava = liquidHit.blockType === BLOCK_LAVA;
    const resultItem = isLava ? ITEM_LAVA_BUCKET : ITEM_WATER_BUCKET;
    onBlockPlace(liquidHit.x, liquidHit.y, liquidHit.z, BLOCK_AIR);
    if (!isLava) soundManager.playSplash(0.7);
    const added = inventoryStore.consumeAndReplaceActive(resultItem);
    if (!added) {
      gameEvents.emit("drop-item", {
        blockType: resultItem,
        count: 1,
        pickupDelay: 0.3,
        x: posRef.current.x + rayDir.x * 0.25,
        y: posRef.current.y + 1.75,
        z: posRef.current.z + rayDir.z * 0.25,
        vx: rayDir.x * 4.5,
        vy: 2.0,
        vz: rayDir.z * 4.5,
      });
    }
    blockInteractUntilReleaseRef.current = true;
    if (!IS_MOBILE) placeCooldownRef.current = 0.25;
    return true;
  };

  const tryEatFood = (healAmount: number) => {
    if (blockInteractUntilReleaseRef.current) return false;
    if (healthStore.isDead || healthStore.hp >= healthStore.maxHp) return false;
    healthStore.heal(healAmount);
    inventoryStore.consumeActiveItem();
    soundManager.playEat();
    gameEvents.emit("player-swing");
    blockInteractUntilReleaseRef.current = true;
    if (!IS_MOBILE) placeCooldownRef.current = 0.25;
    return true;
  };

  const tryThrowEgg = (rayDir: THREE.Vector3) => {
    if (blockInteractUntilReleaseRef.current) return false;
    if (!inventoryStore.consumeActiveItem()) return false;
    const speed = 34;
    tempBowRight.crossVectors(rayDir, WORLD_UP);
    if (tempBowRight.lengthSq() < 1e-6) tempBowRight.set(1, 0, 0);
    else tempBowRight.normalize();
    tempBowUp.crossVectors(tempBowRight, rayDir).normalize();
    gameEvents.emit("throw-egg", {
      x:
        camera.position.x +
        rayDir.x * 0.25 +
        tempBowRight.x * 0.1 -
        tempBowUp.x * 0.08,
      y:
        camera.position.y +
        rayDir.y * 0.25 +
        tempBowRight.y * 0.1 -
        tempBowUp.y * 0.08,
      z:
        camera.position.z +
        rayDir.z * 0.25 +
        tempBowRight.z * 0.1 -
        tempBowUp.z * 0.08,
      vx: rayDir.x * speed,
      vy: rayDir.y * speed + 2.5,
      vz: rayDir.z * speed,
    });
    gameEvents.emit("player-swing");
    blockInteractUntilReleaseRef.current = true;
    if (!IS_MOBILE) placeCooldownRef.current = 0.25;
    return true;
  };

  const updateMining = (
    dt: number,
    now: number,
    crackGroupRef: RefObject<THREE.Group>,
  ) => {
    if (placeCooldownRef.current > 0)
      placeCooldownRef.current = Math.max(0, placeCooldownRef.current - dt);

    const rayDir = tempRayDir;
    let shouldCastRay = true;
    const isMiningNow = IS_MOBILE
      ? mobileControls.isMining
      : isMiningRef.current;
    const isBuildingNow = IS_MOBILE
      ? mobileControls.isBuilding
      : isBuildingRef.current;

    if (!isBuildingNow) {
      placeCooldownRef.current = 0;
      blockInteractUntilReleaseRef.current = false;
    }

    const releaseTimeNow = IS_MOBILE
      ? mobileControls.mineReleaseTime
      : mineReleaseTimeRef.current;

    if (IS_MOBILE) {
      if (mobileControls.mineCoords) {
        tempNdc.set(
          (mobileControls.mineCoords.x / window.innerWidth) * 2 - 1,
          -(mobileControls.mineCoords.y / window.innerHeight) * 2 + 1,
        );
        camera.updateMatrixWorld();
        tempRaycaster.setFromCamera(tempNdc, camera);
        rayDir.copy(tempRaycaster.ray.direction);
      } else {
        shouldCastRay = false;
      }
    } else {
      camera.getWorldDirection(rayDir);
    }
    rayDir.normalize();

    const hit = shouldCastRay
      ? getVoxelHit(camera.position, rayDir, MAX_MINING_DISTANCE)
      : null;
    const activeItem = inventoryStore.getActiveItem();
    const isHoldingBow = activeItem?.blockType === ITEM_BOW;
    const isInteractHit = Boolean(
      hit &&
      (hit.blockType === BLOCK_CRAFTING_TABLE ||
        isChestBlock(hit.blockType) ||
        isFurnaceBlock(hit.blockType) ||
        isFenceGateBlock(hit.blockType) ||
        isOakDoor(hit.blockType) ||
        isButtonBlock(hit.blockType) ||
        isLeverBlock(hit.blockType) ||
        isOakTrapdoor(hit.blockType) ||
        isCakeBlock(hit.blockType) ||
        isBedBlock(hit.blockType)),
    );

    if (!isHoldingBow) {
      if (wasDrawingBowRef.current || bowState.isPulling) {
        bowChargeTimeRef.current = 0;
        wasDrawingBowRef.current = false;
        bowState.isPulling = false;
        bowState.pullProgress = 0;
        bowState.pullStage = 0;
      }
      if (camera instanceof THREE.PerspectiveCamera && camera.fov !== 60) {
        const nextFov = THREE.MathUtils.lerp(
          camera.fov,
          60,
          Math.min(1, dt * 16),
        );
        setCameraFov(camera, Math.abs(nextFov - 60) < 0.05 ? 60 : nextFov);
      }
    } else if (!isInteractHit || wasDrawingBowRef.current) {
      const drawHeld = IS_MOBILE ? isMiningNow : isBuildingNow;
      if (IS_MOBILE && isBuildingNow) mobileControls.isBuilding = false;
      if (drawHeld && inventoryStore.hasItem(ITEM_ARROW)) {
        bowChargeTimeRef.current = Math.min(1.0, bowChargeTimeRef.current + dt);
        wasDrawingBowRef.current = true;
        bowState.isPulling = true;
        bowState.pullProgress = bowChargeTimeRef.current;
        bowState.pullStage =
          bowChargeTimeRef.current >= 0.72
            ? 3
            : bowChargeTimeRef.current >= 0.35
              ? 2
              : 1;
      } else if (!drawHeld && wasDrawingBowRef.current) {
        const t = bowChargeTimeRef.current;
        const power = Math.min(1, (t * t + t * 2) / 3);
        const isCritical = t >= 0.95;
        if (t >= 0.1 && inventoryStore.consumeItem(ITEM_ARROW, 1)) {
          const speed = (0.18 + Math.pow(power, 1.25) * 0.82) * 84;
          tempBowRight.crossVectors(rayDir, WORLD_UP);
          if (tempBowRight.lengthSq() < 1e-6) tempBowRight.set(1, 0, 0);
          else tempBowRight.normalize();
          tempBowUp.crossVectors(tempBowRight, rayDir).normalize();
          gameEvents.emit("shoot-arrow", {
            x:
              camera.position.x +
              rayDir.x * 0.18 +
              tempBowRight.x * 0.08 -
              tempBowUp.x * 0.05,
            y:
              camera.position.y +
              rayDir.y * 0.18 +
              tempBowRight.y * 0.08 -
              tempBowUp.y * 0.05,
            z:
              camera.position.z +
              rayDir.z * 0.18 +
              tempBowRight.z * 0.08 -
              tempBowUp.z * 0.05,
            vx: rayDir.x * speed,
            vy: rayDir.y * speed,
            vz: rayDir.z * speed,
            isCritical,
          });
          soundManager.playBowShoot(power);
        }
        bowChargeTimeRef.current = 0;
        wasDrawingBowRef.current = false;
        bowState.isPulling = false;
        bowState.pullProgress = 0;
        bowState.pullStage = 0;
      }
      if (camera instanceof THREE.PerspectiveCamera) {
        const targetFov = bowState.isPulling
          ? 60 - bowState.pullProgress * 9
          : 60;
        const nextFov =
          Math.abs(camera.fov - targetFov) > 0.05
            ? THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 14))
            : targetFov;
        setCameraFov(camera, nextFov);
      }
    }

    const mobHit =
      shouldCastRay && !isHoldingBow
        ? mobStore.raycastMobs(camera.position, rayDir, MAX_ATTACK_DISTANCE)
        : null;
    const isAimingAtMob = Boolean(
      mobHit && (!hit || mobHit.distance <= hit.distance),
    );
    const wantsAttack = IS_MOBILE ? isMiningNow || isBuildingNow : isMiningNow;
    if (
      isAimingAtMob &&
      mobHit &&
      mobHit.mob.kind === "cow" &&
      activeItem?.blockType === ITEM_BUCKET &&
      isBuildingNow
    ) {
      if (IS_MOBILE) mobileControls.isBuilding = false;
      if (!blockInteractUntilReleaseRef.current) {
        const added = inventoryStore.consumeAndReplaceActive(ITEM_MILK_BUCKET);
        if (!added) {
          gameEvents.emit("drop-item", {
            blockType: ITEM_MILK_BUCKET,
            count: 1,
            pickupDelay: 0.3,
            x: posRef.current.x + rayDir.x * 0.25,
            y: posRef.current.y + 1.75,
            z: posRef.current.z + rayDir.z * 0.25,
            vx: rayDir.x * 4.5,
            vy: 2.0,
            vz: rayDir.z * 4.5,
          });
        }
        gameEvents.emit("player-swing");
        blockInteractUntilReleaseRef.current = true;
        if (!IS_MOBILE) placeCooldownRef.current = 0.25;
      }
      if (outlineMeshRef?.current) outlineMeshRef.current.visible = false;
      if (crackGroupRef.current) crackGroupRef.current.visible = false;
      return;
    }
    if (
      isAimingAtMob &&
      mobHit &&
      mobHit.mob.kind === "sheep" &&
      !mobHit.mob.isSheared &&
      activeItem?.blockType === ITEM_SHEARS &&
      isBuildingNow
    ) {
      if (IS_MOBILE) mobileControls.isBuilding = false;
      if (!blockInteractUntilReleaseRef.current) {
        mobHit.mob.isSheared = true;
        mobHit.mob.woolRegrowTimer = 120; // 2 минуты

        const woolCount = 2 + Math.floor(Math.random() * 2); // 2–3 шерсти
        for (let w = 0; w < woolCount; w++) {
          gameEvents.emit("drop-item", {
            blockType: BLOCK_WOOL_WHITE,
            count: 1,
            pickupDelay: 0.2,
            x: mobHit.mob.x,
            y: mobHit.mob.y + 0.8,
            z: mobHit.mob.z,
            vx: (Math.random() - 0.5) * 2.8,
            vy: 3.0 + Math.random() * 1.4,
            vz: (Math.random() - 0.5) * 2.8,
          });
        }

        soundManager.playBreak(BLOCK_WOOL_WHITE);
        gameEvents.emit("player-swing");
        blockInteractUntilReleaseRef.current = true;
        if (!IS_MOBILE) placeCooldownRef.current = 0.25;
      }
      if (outlineMeshRef?.current) outlineMeshRef.current.visible = false;
      if (crackGroupRef.current) crackGroupRef.current.visible = false;
      return;
    }
    if (isAimingAtMob && mobHit && wantsAttack) {
      if (IS_MOBILE && isBuildingNow) mobileControls.isBuilding = false;
      if (now >= attackCooldownUntilRef.current) {
        const dmg = activeItem ? (MELEE_DAMAGE[activeItem.blockType] ?? 1) : 1;
        if (
          mobStore.damageMob(mobHit.mob.id, dmg, rayDir.x, rayDir.z, 7.0, true)
        ) {
          attackCooldownUntilRef.current = now + 350;
          gameEvents.emit("player-swing");
          soundManager.playMobHurt();
          if (mobHit.mob.kind === "pig")
            soundManager.playPigOink(mobHit.mob.hp <= 0 ? 0.72 : 1.25);
          mineProgress.current = 0;
          mineTarget.current = null;
        }
      }
      if (outlineMeshRef?.current) outlineMeshRef.current.visible = false;
      if (crackGroupRef.current) crackGroupRef.current.visible = false;
      return;
    }

    if (hit) {
      tempVisualTarget.set(
        hit.x * BLOCK_SIZE,
        (hit.y - 0.5) * BLOCK_SIZE,
        hit.z * BLOCK_SIZE,
      );

      if (outlineMeshRef?.current) {
        outlineMeshRef.current.visible = true;
        if (isBedBlock(hit.blockType)) {
          const bSt = getBedState(hit.blockType);
          if (bSt) {
            const [ox, oz] = getBedOtherHalfOffset(bSt);
            const minGx = Math.min(hit.x, hit.x + ox);
            const maxGx = Math.max(hit.x, hit.x + ox);
            const minGz = Math.min(hit.z, hit.z + oz);
            const maxGz = Math.max(hit.z, hit.z + oz);
            outlineMeshRef.current.position.set(
              (minGx + maxGx) * 0.5 * BLOCK_SIZE,
              tempVisualTarget.y - H + 4.5 * P_SIZE,
              (minGz + maxGz) * 0.5 * BLOCK_SIZE,
            );
            outlineMeshRef.current.scale.set(
              maxGx - minGx + 1,
              9 / 16,
              maxGz - minGz + 1,
            );
          }
        } else if (isDoorBlock(hit.blockType)) {
          const dSt = getDoorState(hit.blockType);
          const box = getDoorBox(hit.blockType, BLOCK_SIZE);
          const y0 = dSt?.isTop ? -H - BLOCK_SIZE : -H;
          const y1 = dSt?.isTop ? H : H + BLOCK_SIZE;
          outlineMeshRef.current.position.set(
            tempVisualTarget.x + (box.x0 + box.x1) * 0.5,
            tempVisualTarget.y + (y0 + y1) * 0.5,
            tempVisualTarget.z + (box.z0 + box.z1) * 0.5,
          );
          outlineMeshRef.current.scale.set(
            (box.x1 - box.x0) / BLOCK_SIZE,
            (y1 - y0) / BLOCK_SIZE,
            (box.z1 - box.z0) / BLOCK_SIZE,
          );
        } else if (hit.hitbox) {
          const cx = (hit.hitbox.min[0] + hit.hitbox.max[0]) * 0.5;
          const cy = (hit.hitbox.min[1] + hit.hitbox.max[1]) * 0.5;
          const cz = (hit.hitbox.min[2] + hit.hitbox.max[2]) * 0.5;
          outlineMeshRef.current.position.set(
            tempVisualTarget.x + cx,
            tempVisualTarget.y + cy,
            tempVisualTarget.z + cz,
          );
          outlineMeshRef.current.scale.set(
            (hit.hitbox.max[0] - hit.hitbox.min[0]) / BLOCK_SIZE,
            (hit.hitbox.max[1] - hit.hitbox.min[1]) / BLOCK_SIZE,
            (hit.hitbox.max[2] - hit.hitbox.min[2]) / BLOCK_SIZE,
          );
        } else {
          outlineMeshRef.current.position.copy(tempVisualTarget);
          outlineMeshRef.current.scale.set(1, 1, 1);
        }
      }

      if (isBuildingNow) {
        const canTriggerPlace = IS_MOBILE || placeCooldownRef.current <= 0;
        if (IS_MOBILE) mobileControls.isBuilding = false;

        if (canTriggerPlace && !wasDrawingBowRef.current) {
          if (hit.blockType === BLOCK_CRAFTING_TABLE) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              blockInteractUntilReleaseRef.current = true;
              if (!IS_MOBILE) isBuildingRef.current = false;
              onOpenCraftingTable?.();
            }
          } else if (isFurnaceBlock(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              blockInteractUntilReleaseRef.current = true;
              if (!IS_MOBILE) isBuildingRef.current = false;
              onOpenFurnace?.(getFurnaceKey(hit.x, hit.y, hit.z));
            }
          } else if (isChestBlock(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              blockInteractUntilReleaseRef.current = true;
              if (!IS_MOBILE) isBuildingRef.current = false;
              const group = resolveChestGroup(
                hit.x,
                hit.y,
                hit.z,
                hit.blockType,
              );
              onOpenChest?.(group.key, group.isDouble, hit.x, hit.y, hit.z);
            }
          } else if (isFenceGateBlock(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current &&
              onBlockPlace
            ) {
              onBlockPlace(hit.x, hit.y, hit.z, toggleFenceGate(hit.blockType));
              soundManager.playPlace(BLOCK_OAK_PLANKS);
              blockInteractUntilReleaseRef.current = true;
              craftingCooldownUntilRef.current = now + 200;
              if (!IS_MOBILE) placeCooldownRef.current = 0.2;
            }
          } else if (isBedBlock(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              const st = getBedState(hit.blockType);
              if (st) {
                const [ox, oz] = getBedOtherHalfOffset(st);
                const headX = st.isHead ? hit.x : hit.x + ox;
                const headZ = st.isHead ? hit.z : hit.z + oz;
                const footX = st.isHead ? hit.x + ox : hit.x;
                const footZ = st.isHead ? hit.z + oz : hit.z;
                const bedCoords = {
                  headX,
                  headY: hit.y,
                  headZ,
                  footX,
                  footY: hit.y,
                  footZ,
                  facing: st.facing,
                };

                bedStore.setSpawnBed(bedCoords);
                if (isNightTime(timeRef.current)) {
                  bedStore.startSleep(bedCoords);
                } else {
                  chatStore.addMessage("Спать можно только ночью");
                }
              }
              blockInteractUntilReleaseRef.current = true;
              craftingCooldownUntilRef.current = now + 250;
              if (!IS_MOBILE) placeCooldownRef.current = 0.25;
            }
          } else if (isCakeBlock(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current &&
              onBlockPlace
            ) {
              if (!healthStore.isDead && healthStore.hp < healthStore.maxHp) {
                healthStore.heal(2);
                soundManager.playEat();
                gameEvents.emit("player-swing");
                const bites = getCakeBites(hit.blockType);
                onBlockPlace(
                  hit.x,
                  hit.y,
                  hit.z,
                  bites < 6 ? BLOCK_CAKE + bites + 1 : BLOCK_AIR,
                );
                blockInteractUntilReleaseRef.current = true;
                craftingCooldownUntilRef.current = now + 180;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            }
          } else if (isButtonBlock(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              buttonStore.press(hit.x, hit.y, hit.z, hit.blockType);
              blockInteractUntilReleaseRef.current = true;
              craftingCooldownUntilRef.current = now + 150;
              if (!IS_MOBILE) placeCooldownRef.current = 0.2;
            }
          } else if (isLeverBlock(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              leverStore.toggle(hit.x, hit.y, hit.z, hit.blockType);
              gameEvents.emit("player-swing");
              blockInteractUntilReleaseRef.current = true;
              craftingCooldownUntilRef.current = now + 150;
              if (!IS_MOBILE) placeCooldownRef.current = 0.2;
            }
          } else if (isIronTrapdoor(hit.blockType)) {
            blockInteractUntilReleaseRef.current = true;
            if (!IS_MOBILE) placeCooldownRef.current = 0.2;
          } else if (isOakTrapdoor(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current &&
              onBlockPlace
            ) {
              const st = getTrapdoorState(hit.blockType);
              if (st) {
                onBlockPlace(
                  hit.x,
                  hit.y,
                  hit.z,
                  encodeTrapdoorState({ ...st, open: !st.open }),
                );
                blockInteractUntilReleaseRef.current = true;
                craftingCooldownUntilRef.current = now + 180;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            }
          } else if (isIronDoor(hit.blockType)) {
            blockInteractUntilReleaseRef.current = true;
            if (!IS_MOBILE) placeCooldownRef.current = 0.2;
          } else if (isOakDoor(hit.blockType)) {
            if (
              !blockInteractUntilReleaseRef.current &&
              now >= craftingCooldownUntilRef.current
            ) {
              const st = getDoorState(hit.blockType);
              if (st) {
                const botY = st.isTop ? hit.y - 1 : hit.y;
                const topY = botY + 1;
                const nextOpen = !st.open;
                const changes: {
                  x: number;
                  y: number;
                  z: number;
                  type: number;
                }[] = [
                  {
                    x: hit.x,
                    y: botY,
                    z: hit.z,
                    type: encodeDoorState({
                      ...st,
                      isTop: false,
                      open: nextOpen,
                    }),
                  },
                  {
                    x: hit.x,
                    y: topY,
                    z: hit.z,
                    type: encodeDoorState({
                      ...st,
                      isTop: true,
                      open: nextOpen,
                    }),
                  },
                ];

                const [px, pz] = getDoorPairOffset(st);
                const pairX = hit.x + px;
                const pairZ = hit.z + pz;
                const pairSt = getDoorState(getGlobalBlock(pairX, botY, pairZ));
                if (
                  pairSt &&
                  !pairSt.isIron &&
                  !pairSt.isTop &&
                  pairSt.facing === st.facing &&
                  pairSt.hingeRight !== st.hingeRight
                ) {
                  changes.push(
                    {
                      x: pairX,
                      y: botY,
                      z: pairZ,
                      type: encodeDoorState({
                        ...pairSt,
                        isTop: false,
                        open: nextOpen,
                      }),
                    },
                    {
                      x: pairX,
                      y: topY,
                      z: pairZ,
                      type: encodeDoorState({
                        ...pairSt,
                        isTop: true,
                        open: nextOpen,
                      }),
                    },
                  );
                }

                blockStore.setBlocksBatch(changes);
                blockInteractUntilReleaseRef.current = true;
                craftingCooldownUntilRef.current = now + 200;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            }
          } else if (!isHoldingBow) {
            const isPlantingCarrot =
              activeItem?.blockType === ITEM_CARROT &&
              isFarmlandBlock(hit.blockType) &&
              hit.normal.y === 1;
            const foodHeal = activeItem ? FOOD_HEAL[activeItem.blockType] : 0;
            if (isPlantingCarrot) {
              if (
                !blockInteractUntilReleaseRef.current &&
                onBlockPlace &&
                getGlobalBlock(hit.x, hit.y + 1, hit.z) === BLOCK_AIR
              ) {
                onBlockPlace(hit.x, hit.y + 1, hit.z, BLOCK_CARROT_0);
                farmStore.addCrop(hit.x, hit.y + 1, hit.z);
                inventoryStore.consumeActiveItem();
                soundManager.playPlace(BLOCK_GRASS);
                blockInteractUntilReleaseRef.current = true;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            } else if (foodHeal > 0) {
              tryEatFood(foodHeal);
            } else if (activeItem?.blockType === ITEM_EGG) {
              tryThrowEgg(rayDir);
            } else if (activeItem?.blockType === ITEM_BUCKET) {
              tryScoopWater(rayDir);
            } else if (
              activeItem &&
              getItemDef(activeItem.blockType)?.tool?.category === "hoe" &&
              (hit.blockType === BLOCK_GRASS || hit.blockType === BLOCK_DIRT) &&
              !blockInteractUntilReleaseRef.current &&
              onBlockPlace
            ) {
              if (getGlobalBlock(hit.x, hit.y + 1, hit.z) === BLOCK_AIR) {
                const tilledType = farmStore.isHydrated(hit.x, hit.y, hit.z)
                  ? BLOCK_FARMLAND_MOIST
                  : BLOCK_FARMLAND;
                onBlockPlace(hit.x, hit.y, hit.z, tilledType);
                farmStore.addFarmland(hit.x, hit.y, hit.z);
                soundManager.playPlace(BLOCK_DIRT);
                blockInteractUntilReleaseRef.current = true;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            } else if (
              activeItem &&
              isSlabBlock(activeItem.blockType) &&
              isSlabBlock(hit.blockType) &&
              getSlabBaseId(activeItem.blockType) ===
                getSlabBaseId(hit.blockType) &&
              ((!isTopSlabBlock(hit.blockType) && hit.normal.y === 1) ||
                (isTopSlabBlock(hit.blockType) && hit.normal.y === -1)) &&
              !blockInteractUntilReleaseRef.current &&
              onBlockPlace
            ) {
              const fullBlock = getSlabFullBlockId(hit.blockType);
              onBlockPlace(hit.x, hit.y, hit.z, fullBlock);
              inventoryStore.consumeActiveItem();
              blockInteractUntilReleaseRef.current = true;
              if (!IS_MOBILE) placeCooldownRef.current = 0.2;
            } else if (
              activeItem?.blockType === ITEM_WHEAT_SEEDS &&
              isFarmlandBlock(hit.blockType) &&
              hit.normal.y === 1 &&
              !blockInteractUntilReleaseRef.current &&
              onBlockPlace
            ) {
              if (getGlobalBlock(hit.x, hit.y + 1, hit.z) === BLOCK_AIR) {
                onBlockPlace(hit.x, hit.y + 1, hit.z, BLOCK_WHEAT_0);
                farmStore.addCrop(hit.x, hit.y + 1, hit.z);
                inventoryStore.consumeActiveItem();
                soundManager.playPlace(BLOCK_GRASS);
                blockInteractUntilReleaseRef.current = true;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            } else if (
              activeItem &&
              isSugarCaneBlock(activeItem.blockType) &&
              hit.blockType === BLOCK_SUGAR_CANE &&
              !blockInteractUntilReleaseRef.current &&
              onBlockPlace
            ) {
              const { maxY } = getWorldConfig();
              let topY = hit.y;
              while (
                topY < maxY &&
                getGlobalBlock(hit.x, topY + 1, hit.z) === BLOCK_SUGAR_CANE
              ) {
                topY++;
              }
              const targetY = topY + 1;
              const above =
                targetY <= maxY ? getGlobalBlock(hit.x, targetY, hit.z) : -1;
              if (
                above === BLOCK_AIR ||
                above === BLOCK_SHORT_GRASS ||
                above === BLOCK_TALL_GRASS ||
                above === BLOCK_ROSE
              ) {
                onBlockPlace(hit.x, targetY, hit.z, BLOCK_SUGAR_CANE);
                inventoryStore.consumeActiveItem();
                soundManager.playPlace(BLOCK_SUGAR_CANE);
                blockInteractUntilReleaseRef.current = true;
                if (!IS_MOBILE) placeCooldownRef.current = 0.2;
              }
            } else {
              const placeX = hit.x + hit.normal.x;
              const placeY = hit.y + hit.normal.y;
              const placeZ = hit.z + hit.normal.z;
              const { mapSize, minY, maxY } = getWorldConfig();
              const canPlaceInsideWorld =
                placeX >= 0 &&
                placeX < mapSize &&
                placeZ >= 0 &&
                placeZ < mapSize &&
                placeY >= minY &&
                placeY <= maxY;

              if (canPlaceInsideWorld) {
                if (
                  (activeItem?.blockType === ITEM_WATER_BUCKET ||
                    activeItem?.blockType === ITEM_LAVA_BUCKET) &&
                  !blockInteractUntilReleaseRef.current &&
                  onBlockPlace
                ) {
                  const isLava = activeItem.blockType === ITEM_LAVA_BUCKET;
                  const targetBlock = getGlobalBlock(placeX, placeY, placeZ);
                  if (
                    targetBlock === BLOCK_AIR ||
                    isWaterBlock(targetBlock) ||
                    isLavaBlock(targetBlock) ||
                    isTorchBlock(targetBlock) ||
                    isFireBlock(targetBlock)
                  ) {
                    if (isTorchBlock(targetBlock)) {
                      gameEvents.emit("block-broken", {
                        x: placeX,
                        y: placeY,
                        z: placeZ,
                        blockType: BLOCK_TORCH,
                      });
                    }
                    onBlockPlace(
                      placeX,
                      placeY,
                      placeZ,
                      isLava ? BLOCK_LAVA : BLOCK_WATER,
                    );
                    if (!isLava) soundManager.playSplash(0.85);
                    inventoryStore.consumeAndReplaceActive(ITEM_BUCKET);
                    blockInteractUntilReleaseRef.current = true;
                    if (!IS_MOBILE) placeCooldownRef.current = 0.25;
                  }
                } else if (
                  activeItem?.blockType === ITEM_FLINT_AND_STEEL &&
                  !blockInteractUntilReleaseRef.current &&
                  onBlockPlace
                ) {
                  const targetBlock = getGlobalBlock(placeX, placeY, placeZ);
                  const canSupportFire =
                    hit.blockType > 0 &&
                    !isWaterBlock(hit.blockType) &&
                    !isTorchBlock(hit.blockType) &&
                    !isPlantBlock(hit.blockType) &&
                    !isFireBlock(hit.blockType);
                  if (
                    canSupportFire &&
                    (targetBlock === BLOCK_AIR || isPlantBlock(targetBlock))
                  ) {
                    if (isPlantBlock(targetBlock)) {
                      farmStore.removeBlock(placeX, placeY, placeZ);
                    }
                    const fireToPlace =
                      FIRE_BY_NORMAL[
                        `${hit.normal.x},${hit.normal.y},${hit.normal.z}`
                      ];
                    if (fireToPlace !== undefined) {
                      onBlockPlace(placeX, placeY, placeZ, fireToPlace);
                    }
                    blockInteractUntilReleaseRef.current = true;
                    if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                  }
                } else {
                  const pX = posRef.current.x,
                    pY = posRef.current.y,
                    pZ = posRef.current.z;
                  const pxMin = pX - 0.28,
                    pxMax = pX + 0.28;
                  const pyMin = pY,
                    pyMax = pY + 2.7;
                  const pzMin = pZ - 0.28,
                    pzMax = pZ + 0.28;
                  const bx = placeX * BLOCK_SIZE,
                    by = (placeY - 0.5) * BLOCK_SIZE,
                    bz = placeZ * BLOCK_SIZE;
                  const bxMin = bx - 0.75,
                    bxMax = bx + 0.75;
                  const byMin = by - 0.75,
                    byMax = by + 0.75;
                  const bzMin = bz - 0.75,
                    bzMax = bz + 0.75;
                  const isIntersecting =
                    pxMin < bxMax &&
                    pxMax > bxMin &&
                    pyMin < byMax &&
                    pyMax > byMin &&
                    pzMin < bzMax &&
                    pzMax > bzMin;

                  if (
                    activeItem &&
                    activeItem.count > 0 &&
                    isPlaceableItem(activeItem.blockType) &&
                    onBlockPlace
                  ) {
                    if (isTorchBlock(activeItem.blockType)) {
                      const blockToPlace =
                        TORCH_BY_NORMAL[
                          `${hit.normal.x},${hit.normal.y},${hit.normal.z}`
                        ];
                      if (
                        blockToPlace !== undefined &&
                        inventoryStore.canPlaceTorch() &&
                        !isTorchBlock(hit.blockType) &&
                        !isPlantBlock(hit.blockType) &&
                        getGlobalBlock(placeX, placeY, placeZ) === 0
                      ) {
                        onBlockPlace(placeX, placeY, placeZ, blockToPlace);
                        inventoryStore.consumeActiveItem();
                        inventoryStore.startTorchCooldown();
                        blockInteractUntilReleaseRef.current = true;
                      }
                    } else if (isSugarCaneBlock(activeItem.blockType)) {
                      const curBlock = getGlobalBlock(placeX, placeY, placeZ);
                      const belowBlock = getGlobalBlock(
                        placeX,
                        placeY - 1,
                        placeZ,
                      );
                      const canStack = belowBlock === BLOCK_SUGAR_CANE;
                      const canPlantOnGround =
                        farmStore.isValidSugarCaneGround(belowBlock) &&
                        farmStore.hasAdjacentWater(placeX, placeY - 1, placeZ);
                      if (
                        (curBlock === BLOCK_AIR ||
                          curBlock === BLOCK_SHORT_GRASS ||
                          curBlock === BLOCK_TALL_GRASS ||
                          curBlock === BLOCK_ROSE) &&
                        (canStack || canPlantOnGround)
                      ) {
                        onBlockPlace(placeX, placeY, placeZ, BLOCK_SUGAR_CANE);
                        if (canPlantOnGround) {
                          farmStore.addSugarCane(placeX, placeY, placeZ);
                        }
                        inventoryStore.consumeActiveItem();
                        soundManager.playPlace(BLOCK_SUGAR_CANE);
                        blockInteractUntilReleaseRef.current = true;
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (isLadderBlock(activeItem.blockType)) {
                      const curBlock = getGlobalBlock(placeX, placeY, placeZ);
                      const canAttachTo =
                        hit.normal.y === 0 &&
                        hit.blockType > 0 &&
                        !isWaterBlock(hit.blockType) &&
                        !isTorchBlock(hit.blockType) &&
                        !isPlantBlock(hit.blockType) &&
                        !isDoorBlock(hit.blockType) &&
                        !isPressurePlateBlock(hit.blockType) &&
                        !isButtonBlock(hit.blockType) &&
                        !isLeverBlock(hit.blockType) &&
                        !isLadderBlock(hit.blockType) &&
                        !isFenceBlock(hit.blockType) &&
                        !isFenceGateBlock(hit.blockType) &&
                        !isWallBlock(hit.blockType) &&
                        !isChestBlock(hit.blockType) &&
                        !isCakeBlock(hit.blockType) &&
                        !isTrapdoorBlock(hit.blockType);

                      if (
                        canAttachTo &&
                        (curBlock === BLOCK_AIR || isPlantBlock(curBlock))
                      ) {
                        const ladderType =
                          hit.normal.x === 1
                            ? BLOCK_LADDER_EAST
                            : hit.normal.x === -1
                              ? BLOCK_LADDER_WEST
                              : hit.normal.z === 1
                                ? BLOCK_LADDER_SOUTH
                                : BLOCK_LADDER_NORTH;
                        onBlockPlace(placeX, placeY, placeZ, ladderType);
                        blockInteractUntilReleaseRef.current = true;
                        inventoryStore.consumeActiveItem();
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (isButtonBlock(activeItem.blockType)) {
                      const curBlock = getGlobalBlock(placeX, placeY, placeZ);
                      const canAttachTo =
                        hit.blockType > 0 &&
                        !isWaterBlock(hit.blockType) &&
                        !isTorchBlock(hit.blockType) &&
                        !isPlantBlock(hit.blockType) &&
                        !isDoorBlock(hit.blockType) &&
                        !isPressurePlateBlock(hit.blockType) &&
                        !isButtonBlock(hit.blockType) &&
                        !isLeverBlock(hit.blockType) &&
                        !isFenceBlock(hit.blockType) &&
                        !isFenceGateBlock(hit.blockType) &&
                        !isWallBlock(hit.blockType) &&
                        !isCakeBlock(hit.blockType) &&
                        !isChestBlock(hit.blockType);

                      if (
                        canAttachTo &&
                        (curBlock === BLOCK_AIR || isPlantBlock(curBlock))
                      ) {
                        const alongX = Math.abs(rayDir.x) > Math.abs(rayDir.z);
                        const face =
                          hit.normal.x === 1
                            ? 0
                            : hit.normal.x === -1
                              ? 1
                              : hit.normal.y === 1
                                ? alongX
                                  ? 6
                                  : 2
                                : hit.normal.y === -1
                                  ? alongX
                                    ? 7
                                    : 3
                                  : hit.normal.z === 1
                                    ? 4
                                    : 5;
                        onBlockPlace(
                          placeX,
                          placeY,
                          placeZ,
                          encodeButtonState(
                            getButtonBaseId(activeItem.blockType),
                            face,
                            false,
                          ),
                        );
                        blockInteractUntilReleaseRef.current = true;
                        inventoryStore.consumeActiveItem();
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (isLeverBlock(activeItem.blockType)) {
                      const curBlock = getGlobalBlock(placeX, placeY, placeZ);
                      const canAttachTo =
                        hit.blockType > 0 &&
                        !isWaterBlock(hit.blockType) &&
                        !isTorchBlock(hit.blockType) &&
                        !isPlantBlock(hit.blockType) &&
                        !isDoorBlock(hit.blockType) &&
                        !isPressurePlateBlock(hit.blockType) &&
                        !isButtonBlock(hit.blockType) &&
                        !isLeverBlock(hit.blockType) &&
                        !isFenceBlock(hit.blockType) &&
                        !isFenceGateBlock(hit.blockType) &&
                        !isWallBlock(hit.blockType) &&
                        !isCakeBlock(hit.blockType) &&
                        !isChestBlock(hit.blockType);

                      if (
                        canAttachTo &&
                        (curBlock === BLOCK_AIR || isPlantBlock(curBlock))
                      ) {
                        const face =
                          hit.normal.x === 1
                            ? 0
                            : hit.normal.x === -1
                              ? 1
                              : hit.normal.y === 1
                                ? 2
                                : hit.normal.y === -1
                                  ? 3
                                  : hit.normal.z === 1
                                    ? 4
                                    : 5;
                        onBlockPlace(
                          placeX,
                          placeY,
                          placeZ,
                          encodeLeverState(face, false),
                        );
                        blockInteractUntilReleaseRef.current = true;
                        inventoryStore.consumeActiveItem();
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (isBedBlock(activeItem.blockType)) {
                      const facing: DoorFacing =
                        Math.abs(rayDir.x) > Math.abs(rayDir.z)
                          ? rayDir.x > 0
                            ? 3
                            : 2
                          : rayDir.z > 0
                            ? 0
                            : 1;
                      const [hdx, hdz] = getBedOtherHalfOffset({
                        facing,
                        isHead: false,
                      });
                      const headX = placeX + hdx;
                      const headZ = placeZ + hdz;
                      const insideHead =
                        headX >= 0 &&
                        headX < mapSize &&
                        headZ >= 0 &&
                        headZ < mapSize;
                      const isSpaceFree = (b: number) =>
                        b === BLOCK_AIR || isPlantBlock(b);
                      const headWorldX = headX * BLOCK_SIZE;
                      const headWorldZ = headZ * BLOCK_SIZE;
                      const intersectsFoot =
                        pxMin < bxMax &&
                        pxMax > bxMin &&
                        pyMin < byMin + 9 * P_SIZE &&
                        pyMax > byMin &&
                        pzMin < bzMax &&
                        pzMax > bzMin;
                      const intersectsHead =
                        pxMin < headWorldX + H &&
                        pxMax > headWorldX - H &&
                        pyMin < byMin + 9 * P_SIZE &&
                        pyMax > byMin &&
                        pzMin < headWorldZ + H &&
                        pzMax > headWorldZ - H;

                      if (
                        insideHead &&
                        isSpaceFree(getGlobalBlock(placeX, placeY, placeZ)) &&
                        isSpaceFree(getGlobalBlock(headX, placeY, headZ)) &&
                        !intersectsFoot &&
                        !intersectsHead
                      ) {
                        blockStore.setBlocksBatch([
                          {
                            x: placeX,
                            y: placeY,
                            z: placeZ,
                            type: encodeBedState({ facing, isHead: false }),
                          },
                          {
                            x: headX,
                            y: placeY,
                            z: headZ,
                            type: encodeBedState({ facing, isHead: true }),
                          },
                        ]);
                        soundManager.playPlace(BLOCK_BED);
                        blockInteractUntilReleaseRef.current = true;
                        craftingCooldownUntilRef.current = now + 200;
                        inventoryStore.consumeActiveItem();
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (isDoorBlock(activeItem.blockType)) {
                      const canPlaceTop = placeY + 1 <= maxY;
                      const botCur = getGlobalBlock(placeX, placeY, placeZ);
                      const topCur = canPlaceTop
                        ? getGlobalBlock(placeX, placeY + 1, placeZ)
                        : -1;
                      const isSpaceFree = (b: number) =>
                        b === BLOCK_AIR || isPlantBlock(b);
                      const intersectsDoor =
                        pxMin < bxMax &&
                        pxMax > bxMin &&
                        pyMin < byMax + BLOCK_SIZE &&
                        pyMax > byMin &&
                        pzMin < bzMax &&
                        pzMax > bzMin;

                      if (
                        canPlaceTop &&
                        isSpaceFree(botCur) &&
                        isSpaceFree(topCur) &&
                        !intersectsDoor
                      ) {
                        const facing: DoorFacing =
                          Math.abs(rayDir.x) > Math.abs(rayDir.z)
                            ? rayDir.x > 0
                              ? 2
                              : 3
                            : rayDir.z > 0
                              ? 1
                              : 0;

                        const isIron = isIronDoor(activeItem.blockType);
                        const [rx, rz] = getDoorRightVec(facing);
                        const leftBlock = getGlobalBlock(
                          placeX - rx,
                          placeY,
                          placeZ - rz,
                        );
                        const rightBlock = getGlobalBlock(
                          placeX + rx,
                          placeY,
                          placeZ + rz,
                        );
                        const leftSt = getDoorState(leftBlock);
                        const rightSt = getDoorState(rightBlock);

                        let hingeRight = false;
                        if (
                          leftSt &&
                          leftSt.isIron === isIron &&
                          !leftSt.isTop &&
                          leftSt.facing === facing &&
                          !leftSt.hingeRight
                        ) {
                          hingeRight = true;
                        } else if (
                          rightSt &&
                          rightSt.isIron === isIron &&
                          !rightSt.isTop &&
                          rightSt.facing === facing &&
                          rightSt.hingeRight
                        ) {
                          hingeRight = false;
                        } else {
                          const isSolidWall = (b: number) =>
                            b > 0 &&
                            !isWaterBlock(b) &&
                            !isTorchBlock(b) &&
                            !isPlantBlock(b) &&
                            !isDoorBlock(b);
                          const leftSolid =
                            isSolidWall(leftBlock) ||
                            isSolidWall(
                              getGlobalBlock(
                                placeX - rx,
                                placeY + 1,
                                placeZ - rz,
                              ),
                            );
                          const rightSolid =
                            isSolidWall(rightBlock) ||
                            isSolidWall(
                              getGlobalBlock(
                                placeX + rx,
                                placeY + 1,
                                placeZ + rz,
                              ),
                            );
                          if (rightSolid && !leftSolid) hingeRight = true;
                        }

                        blockStore.setBlocksBatch([
                          {
                            x: placeX,
                            y: placeY,
                            z: placeZ,
                            type: encodeDoorState({
                              isIron,
                              facing,
                              hingeRight,
                              open: false,
                              isTop: false,
                            }),
                          },
                          {
                            x: placeX,
                            y: placeY + 1,
                            z: placeZ,
                            type: encodeDoorState({
                              isIron,
                              facing,
                              hingeRight,
                              open: false,
                              isTop: true,
                            }),
                          },
                        ]);
                        blockInteractUntilReleaseRef.current = true;
                        craftingCooldownUntilRef.current = now + 200;
                        inventoryStore.consumeActiveItem();
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (isTrapdoorBlock(activeItem.blockType)) {
                      const curBlock = getGlobalBlock(placeX, placeY, placeZ);
                      if (curBlock === BLOCK_AIR || isPlantBlock(curBlock)) {
                        const hitWorldY =
                          camera.position.y + rayDir.y * hit.distance;
                        const isTop =
                          hit.normal.y === -1
                            ? true
                            : hit.normal.y === 1
                              ? false
                              : hitWorldY > (hit.y - 0.5) * BLOCK_SIZE;

                        const facing: DoorFacing =
                          hit.normal.x === 1
                            ? 2
                            : hit.normal.x === -1
                              ? 3
                              : hit.normal.z === 1
                                ? 1
                                : hit.normal.z === -1
                                  ? 0
                                  : Math.abs(rayDir.x) > Math.abs(rayDir.z)
                                    ? rayDir.x > 0
                                      ? 2
                                      : 3
                                    : rayDir.z > 0
                                      ? 1
                                      : 0;

                        onBlockPlace(
                          placeX,
                          placeY,
                          placeZ,
                          encodeTrapdoorState({
                            isIron: isIronTrapdoor(activeItem.blockType),
                            facing,
                            isTop,
                            open: false,
                          }),
                        );
                        blockInteractUntilReleaseRef.current = true;
                        craftingCooldownUntilRef.current = now + 180;
                        inventoryStore.consumeActiveItem();
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (isPressurePlateBlock(activeItem.blockType)) {
                      const curBlock = getGlobalBlock(placeX, placeY, placeZ);
                      const belowBlock = getGlobalBlock(
                        placeX,
                        placeY - 1,
                        placeZ,
                      );
                      const belowSolid =
                        belowBlock > 0 &&
                        !isWaterBlock(belowBlock) &&
                        !isTorchBlock(belowBlock) &&
                        !isPlantBlock(belowBlock) &&
                        !isDoorBlock(belowBlock) &&
                        !isPressurePlateBlock(belowBlock);
                      if (
                        (curBlock === BLOCK_AIR || isPlantBlock(curBlock)) &&
                        belowSolid
                      ) {
                        onBlockPlace(
                          placeX,
                          placeY,
                          placeZ,
                          activeItem.blockType,
                        );
                        pressurePlateStore.addPlate(placeX, placeY, placeZ);
                        blockInteractUntilReleaseRef.current = true;
                        inventoryStore.consumeActiveItem();
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (isCakeBlock(activeItem.blockType)) {
                      const curBlock = getGlobalBlock(placeX, placeY, placeZ);
                      const belowBlock = getGlobalBlock(
                        placeX,
                        placeY - 1,
                        placeZ,
                      );
                      const belowSolid =
                        belowBlock > 0 &&
                        !isWaterBlock(belowBlock) &&
                        !isTorchBlock(belowBlock) &&
                        !isPlantBlock(belowBlock) &&
                        !isDoorBlock(belowBlock) &&
                        !isPressurePlateBlock(belowBlock) &&
                        !isCakeBlock(belowBlock);
                      if (
                        (curBlock === BLOCK_AIR || isPlantBlock(curBlock)) &&
                        belowSolid &&
                        !isIntersecting
                      ) {
                        onBlockPlace(placeX, placeY, placeZ, BLOCK_CAKE);
                        blockInteractUntilReleaseRef.current = true;
                        inventoryStore.consumeActiveItem();
                        if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                      }
                    } else if (!isIntersecting) {
                      let blockToPlace = activeItem.blockType;

                      if (activeItem.blockType === BLOCK_FURNACE) {
                        blockToPlace =
                          Math.abs(rayDir.x) > Math.abs(rayDir.z)
                            ? rayDir.x > 0
                              ? BLOCK_FURNACE_WEST
                              : BLOCK_FURNACE_EAST
                            : rayDir.z > 0
                              ? BLOCK_FURNACE_NORTH
                              : BLOCK_FURNACE;
                        craftingCooldownUntilRef.current = now + 350;
                      } else if (
                        activeItem.blockType === BLOCK_CRAFTING_TABLE
                      ) {
                        craftingCooldownUntilRef.current = now + 350;
                      } else if (activeItem.blockType === BLOCK_CHEST_SOUTH) {
                        blockToPlace =
                          Math.abs(rayDir.x) > Math.abs(rayDir.z)
                            ? rayDir.x > 0
                              ? BLOCK_CHEST_WEST
                              : BLOCK_CHEST_EAST
                            : rayDir.z > 0
                              ? BLOCK_CHEST_NORTH
                              : BLOCK_CHEST_SOUTH;
                        craftingCooldownUntilRef.current = now + 250;
                      } else if (isSlabBlock(activeItem.blockType)) {
                        const baseSlab = getSlabBaseId(activeItem.blockType);
                        if (hit.normal.y === -1) {
                          blockToPlace = baseSlab + 1;
                        } else if (hit.normal.y === 0) {
                          const hitWorldY =
                            camera.position.y + rayDir.y * hit.distance;
                          blockToPlace =
                            hitWorldY > (hit.y - 0.5) * BLOCK_SIZE
                              ? baseSlab + 1
                              : baseSlab;
                        }
                      } else if (isStairBlock(activeItem.blockType)) {
                        const baseStair = getStairBaseId(activeItem.blockType);
                        const offset =
                          Math.abs(rayDir.x) > Math.abs(rayDir.z)
                            ? rayDir.x > 0
                              ? 2
                              : 3
                            : rayDir.z > 0
                              ? 1
                              : 0;
                        blockToPlace = baseStair + offset;
                      } else if (
                        activeItem.blockType === BLOCK_OAK_FENCE_GATE_Z
                      ) {
                        blockToPlace =
                          Math.abs(rayDir.x) > Math.abs(rayDir.z)
                            ? BLOCK_OAK_FENCE_GATE_X
                            : BLOCK_OAK_FENCE_GATE_Z;
                        craftingCooldownUntilRef.current = now + 200;
                      }

                      onBlockPlace(placeX, placeY, placeZ, blockToPlace);
                      blockInteractUntilReleaseRef.current = true;
                      inventoryStore.consumeActiveItem();
                      if (!IS_MOBILE) placeCooldownRef.current = 0.2;
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (isMiningNow && !(IS_MOBILE && isHoldingBow)) {
        if (now < mineCooldownUntilRef.current) {
          mineProgress.current = 0;
        } else if (hit.isUnbreakable) {
          mineTarget.current = null;
          mineProgress.current = 0;
          particleTimer.current = 0;
        } else {
          if (
            !mineTarget.current ||
            !mineTarget.current.equals(tempVisualTarget)
          ) {
            mineTarget.current = tempVisualTarget.clone();
            mineProgress.current = 0;
            particleTimer.current = 0.15;
          }
          const heldItemId = inventoryStore.getActiveItem()?.blockType;
          const breakTime = getBlockBreakTime(hit.blockType);
          const speedMult = getMiningSpeedMultiplier(heldItemId, hit.blockType);
          if (breakTime <= 0) {
            mineProgress.current = 1;
          } else {
            mineProgress.current += (dt * speedMult) / breakTime;
            particleTimer.current += dt;
            if (particleTimer.current >= 0.15) {
              if (onMiningHit)
                onMiningHit(
                  hit.x,
                  hit.y,
                  hit.z,
                  hit.blockType,
                  hit.normal.x,
                  hit.normal.y,
                  hit.normal.z,
                );
              particleTimer.current = 0;
            }
          }
          if (mineProgress.current >= 1) {
            const key = `${hit.x},${hit.y},${hit.z}`;
            recentlyBrokenRef.current.add(key);
            setTimeout(() => recentlyBrokenRef.current.delete(key), 600);
            if (onBlockBreak) onBlockBreak(hit.x, hit.y, hit.z, hit.blockType);
            mineProgress.current = 0;
            particleTimer.current = 0;
            mineTarget.current = null;
            mineCooldownUntilRef.current = now + 140;
          }
        }
      }
    } else {
      if (outlineMeshRef?.current) outlineMeshRef.current.visible = false;
      if (isMiningNow && !(IS_MOBILE && isHoldingBow)) {
        mineTarget.current = null;
        mineProgress.current = 0;
        particleTimer.current = 0;
      }
      if (isBuildingNow && !isHoldingBow) {
        if (shouldCastRay && (IS_MOBILE || placeCooldownRef.current <= 0)) {
          const foodHeal = activeItem ? FOOD_HEAL[activeItem.blockType] : 0;
          if (activeItem?.blockType === ITEM_BUCKET) tryScoopWater(rayDir);
          else if (activeItem?.blockType === ITEM_EGG) tryThrowEgg(rayDir);
          else if (foodHeal > 0) tryEatFood(foodHeal);
        }
        if (IS_MOBILE) mobileControls.isBuilding = false;
      }
    }

    if (!isMiningNow) {
      mineCooldownUntilRef.current = 0;
      if (mineProgress.current > 0 && now - releaseTimeNow > 500) {
        mineProgress.current = 0;
        mineTarget.current = null;
      }
    }

    if (crackGroupRef.current) {
      const shapedMesh = crackGroupRef.current.children[6] as
        | THREE.Mesh
        | undefined;
      if (
        mineProgress.current > 0 &&
        mineTarget.current &&
        hit &&
        !hit.isUnbreakable &&
        !isTorchBlock(hit.blockType) &&
        !isPlantBlock(hit.blockType) &&
        !isFireBlock(hit.blockType)
      ) {
        crackGroupRef.current.visible = true;
        crackGroupRef.current.position.copy(mineTarget.current);
        crackGroupRef.current.scale.set(1, 1, 1);
        const activeMaterial =
          crackMaterials[Math.min(9, Math.floor(mineProgress.current * 10))];

        if (
          (isWoodDecoBlock(hit.blockType) ||
            isChestBlock(hit.blockType) ||
            isDoorBlock(hit.blockType) ||
            isPressurePlateBlock(hit.blockType) ||
            isButtonBlock(hit.blockType) ||
            isTrapdoorBlock(hit.blockType) ||
            isLadderBlock(hit.blockType) ||
            isWallBlock(hit.blockType) ||
            isCakeBlock(hit.blockType) ||
            isBedBlock(hit.blockType) ||
            isLeverBlock(hit.blockType) ||
            hit.blockType === BLOCK_IRON_BARS) &&
          shapedMesh
        ) {
          for (let idx = 0; idx < 6; idx++)
            crackGroupRef.current.children[idx].visible = false;
          const key = `${hit.x},${hit.y},${hit.z},${hit.blockType}`;
          if (key !== shapedCrackKeyRef.current) {
            shapedCrackGeoRef.current?.dispose();
            const nextGeo = buildShapedCrackGeometry(
              hit.x,
              hit.y,
              hit.z,
              hit.blockType,
            );
            shapedCrackGeoRef.current = nextGeo;
            shapedCrackKeyRef.current = key;
            shapedMesh.geometry = nextGeo;
          }
          shapedMesh.material = activeMaterial;
          shapedMesh.visible = true;
        } else {
          if (shapedMesh) shapedMesh.visible = false;
          const checkSolid = (x: number, y: number, z: number) => {
            const b = getGlobalBlock(x, y, z);
            return (
              b > 0 &&
              !isWaterBlock(b) &&
              !isTorchBlock(b) &&
              !isPlantBlock(b) &&
              !isGlassBlock(b) &&
              !isWoodDecoBlock(b) &&
              !isWallBlock(b) &&
              !isCakeBlock(b) &&
              !isLeverBlock(b)
            );
          };
          const neighbors = [
            checkSolid(hit.x + 1, hit.y, hit.z),
            checkSolid(hit.x - 1, hit.y, hit.z),
            checkSolid(hit.x, hit.y + 1, hit.z),
            checkSolid(hit.x, hit.y - 1, hit.z),
            checkSolid(hit.x, hit.y, hit.z + 1),
            checkSolid(hit.x, hit.y, hit.z - 1),
          ];
          for (let idx = 0; idx < 6; idx++) {
            const mesh = crackGroupRef.current.children[idx] as THREE.Mesh;
            mesh.material = activeMaterial;
            mesh.visible = !neighbors[idx];
          }
        }
      } else {
        crackGroupRef.current.visible = false;
        if (shapedMesh) shapedMesh.visible = false;
      }
    }
  };

  return { updateMining };
}
