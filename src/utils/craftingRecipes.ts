import type { InventorySlot } from "../store/inventoryStore";
import {
  BLOCK_OAK_LOG,
  BLOCK_OAK_PLANKS,
  BLOCK_COBBLESTONE,
  BLOCK_TORCH,
  BLOCK_CRAFTING_TABLE,
  ITEM_COAL,
  ITEM_STICK,
  ITEM_WOODEN_PICKAXE,
  ITEM_WOODEN_AXE,
  ITEM_WOODEN_SHOVEL,
  ITEM_WOODEN_SWORD,
  ITEM_WOODEN_HOE,
  ITEM_STONE_PICKAXE,
  ITEM_STONE_AXE,
  ITEM_STONE_SHOVEL,
  ITEM_STONE_SWORD,
  ITEM_STONE_HOE,
} from "./constants";

export interface CraftingResult {
  itemId: number;
  count: number;
}

interface ShapedRecipe {
  kind: "shaped";
  pattern: string[];
  key: Record<string, number>;
  result: CraftingResult;
  allowMirror?: boolean;
}

interface ShapelessRecipe {
  kind: "shapeless";
  ingredients: number[];
  result: CraftingResult;
}

type CraftingRecipe = ShapedRecipe | ShapelessRecipe;

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  // 1. Базовые рецепты (работают и в 2x2, и в 3x3)
  {
    kind: "shapeless",
    ingredients: [BLOCK_OAK_LOG],
    result: { itemId: BLOCK_OAK_PLANKS, count: 4 },
  },
  {
    kind: "shaped",
    pattern: ["P", "P"],
    key: { P: BLOCK_OAK_PLANKS },
    result: { itemId: ITEM_STICK, count: 4 },
  },
  {
    kind: "shaped",
    pattern: ["C", "S"],
    key: { C: ITEM_COAL, S: ITEM_STICK },
    result: { itemId: BLOCK_TORCH, count: 4 },
  },
  {
    kind: "shaped",
    pattern: ["PP", "PP"],
    key: { P: BLOCK_OAK_PLANKS },
    result: { itemId: BLOCK_CRAFTING_TABLE, count: 1 },
  },

  // 2. Деревянные инструменты (для верстака 3x3)
  {
    kind: "shaped",
    pattern: ["PPP", " S ", " S "],
    key: { P: BLOCK_OAK_PLANKS, S: ITEM_STICK },
    result: { itemId: ITEM_WOODEN_PICKAXE, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["PP", "PS", " S"],
    key: { P: BLOCK_OAK_PLANKS, S: ITEM_STICK },
    result: { itemId: ITEM_WOODEN_AXE, count: 1 },
    allowMirror: true,
  },
  {
    kind: "shaped",
    pattern: ["P", "S", "S"],
    key: { P: BLOCK_OAK_PLANKS, S: ITEM_STICK },
    result: { itemId: ITEM_WOODEN_SHOVEL, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["P", "P", "S"],
    key: { P: BLOCK_OAK_PLANKS, S: ITEM_STICK },
    result: { itemId: ITEM_WOODEN_SWORD, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["PP", " S", " S"],
    key: { P: BLOCK_OAK_PLANKS, S: ITEM_STICK },
    result: { itemId: ITEM_WOODEN_HOE, count: 1 },
    allowMirror: true,
  },

  // 3. Каменные инструменты (для верстака 3x3)
  {
    kind: "shaped",
    pattern: ["CCC", " S ", " S "],
    key: { C: BLOCK_COBBLESTONE, S: ITEM_STICK },
    result: { itemId: ITEM_STONE_PICKAXE, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["CC", "CS", " S"],
    key: { C: BLOCK_COBBLESTONE, S: ITEM_STICK },
    result: { itemId: ITEM_STONE_AXE, count: 1 },
    allowMirror: true,
  },
  {
    kind: "shaped",
    pattern: ["C", "S", "S"],
    key: { C: BLOCK_COBBLESTONE, S: ITEM_STICK },
    result: { itemId: ITEM_STONE_SHOVEL, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["C", "C", "S"],
    key: { C: BLOCK_COBBLESTONE, S: ITEM_STICK },
    result: { itemId: ITEM_STONE_SWORD, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["CC", " S", " S"],
    key: { C: BLOCK_COBBLESTONE, S: ITEM_STICK },
    result: { itemId: ITEM_STONE_HOE, count: 1 },
    allowMirror: true,
  },
];

function matchShapeless(
  grid: (InventorySlot | null)[],
  recipe: ShapelessRecipe,
): boolean {
  const presentItems: number[] = [];
  for (const slot of grid) {
    if (slot && slot.count > 0) presentItems.push(slot.blockType);
  }
  if (presentItems.length !== recipe.ingredients.length) return false;

  const remaining = [...recipe.ingredients];
  for (const id of presentItems) {
    const idx = remaining.indexOf(id);
    if (idx === -1) return false;
    remaining.splice(idx, 1);
  }
  return true;
}

function matchShaped(
  grid: (InventorySlot | null)[],
  gridSize: number,
  recipe: ShapedRecipe,
): boolean {
  let minR = gridSize,
    maxR = -1,
    minC = gridSize,
    maxC = -1;

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const slot = grid[r * gridSize + c];
      if (slot && slot.count > 0) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }

  if (maxR < minR) return false;

  const boxH = maxR - minR + 1;
  const boxW = maxC - minC + 1;
  const patH = recipe.pattern.length;
  const patW = recipe.pattern[0].length;

  if (boxH !== patH || boxW !== patW) return false;

  const checkPattern = (mirrored: boolean) => {
    for (let r = 0; r < patH; r++) {
      for (let c = 0; c < patW; c++) {
        const ch = recipe.pattern[r][mirrored ? patW - 1 - c : c];
        const expectedId = ch === " " ? 0 : recipe.key[ch];
        const slot = grid[(minR + r) * gridSize + (minC + c)];
        const actualId = slot && slot.count > 0 ? slot.blockType : 0;
        if (actualId !== expectedId) return false;
      }
    }
    return true;
  };

  if (checkPattern(false)) return true;
  if (recipe.allowMirror && checkPattern(true)) return true;
  return false;
}

export function findCraftingRecipe(
  grid: (InventorySlot | null)[],
  gridSize: number,
): CraftingResult | null {
  for (const recipe of CRAFTING_RECIPES) {
    if (recipe.kind === "shapeless") {
      if (matchShapeless(grid, recipe)) return { ...recipe.result };
    } else {
      if (matchShaped(grid, gridSize, recipe)) return { ...recipe.result };
    }
  }
  return null;
}
