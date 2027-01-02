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
  BLOCK_FURNACE,
  ITEM_GOLD_INGOT,
  ITEM_DIAMOND,
  ITEM_GOLDEN_PICKAXE,
  ITEM_GOLDEN_AXE,
  ITEM_GOLDEN_SHOVEL,
  ITEM_GOLDEN_SWORD,
  ITEM_GOLDEN_HOE,
  ITEM_DIAMOND_PICKAXE,
  ITEM_DIAMOND_AXE,
  ITEM_DIAMOND_SHOVEL,
  ITEM_DIAMOND_SWORD,
  ITEM_DIAMOND_HOE,
  ITEM_IRON_INGOT,
  ITEM_IRON_PICKAXE,
  ITEM_IRON_AXE,
  ITEM_IRON_HOE,
  ITEM_IRON_SHOVEL,
  ITEM_IRON_SWORD,
  BLOCK_IRON_BLOCK,
  BLOCK_GOLD_BLOCK,
  BLOCK_DIAMOND_BLOCK,
  ITEM_BUCKET,
  ITEM_LEATHER,
  ITEM_LEATHER_HELMET,
  ITEM_LEATHER_CHESTPLATE,
  ITEM_LEATHER_LEGGINGS,
  ITEM_LEATHER_BOOTS,
  ITEM_IRON_HELMET,
  ITEM_IRON_CHESTPLATE,
  ITEM_IRON_LEGGINGS,
  ITEM_IRON_BOOTS,
  ITEM_GOLDEN_HELMET,
  ITEM_GOLDEN_CHESTPLATE,
  ITEM_GOLDEN_LEGGINGS,
  ITEM_GOLDEN_BOOTS,
  ITEM_DIAMOND_HELMET,
  ITEM_DIAMOND_CHESTPLATE,
  ITEM_DIAMOND_LEGGINGS,
  ITEM_DIAMOND_BOOTS,
  ITEM_WHEAT,
  ITEM_BREAD,
  BLOCK_GLASS,
  BLOCK_GLASS_PANE,
  ITEM_FLINT,
  ITEM_FEATHER,
  ITEM_ARROW,
  BLOCK_OAK_SLAB,
  BLOCK_OAK_STAIRS_SOUTH,
  BLOCK_OAK_FENCE,
  BLOCK_OAK_FENCE_GATE_Z,
  BLOCK_CHEST_SOUTH,
  BLOCK_OAK_DOOR,
  BLOCK_IRON_DOOR,
  BLOCK_STONE,
  BLOCK_OAK_PRESSURE_PLATE,
  BLOCK_STONE_PRESSURE_PLATE,
  BLOCK_IRON_PRESSURE_PLATE,
  BLOCK_GOLD_PRESSURE_PLATE,
  BLOCK_STONE_SLAB,
  BLOCK_COBBLESTONE_SLAB,
  BLOCK_STONE_STAIRS_SOUTH,
  BLOCK_COBBLESTONE_STAIRS_SOUTH,
  BLOCK_OAK_BUTTON,
  BLOCK_STONE_BUTTON,
  BLOCK_OAK_TRAPDOOR,
  BLOCK_IRON_TRAPDOOR,
  BLOCK_IRON_BARS,
  BLOCK_LADDER_EAST,
  BLOCK_COBBLESTONE_WALL,
  BLOCK_STONE_WALL,
  BLOCK_SUGAR_CANE,
  ITEM_SUGAR,
  ITEM_MILK_BUCKET,
  ITEM_EGG,
  BLOCK_CAKE,
  BLOCK_LEVER,
  ITEM_SHEARS,
  BLOCK_WOOL_WHITE,
  BLOCK_BED,
  ITEM_CARROT,
  ITEM_GOLD_NUGGET,
  ITEM_GOLD_CARROT,
  ITEM_FLINT_AND_STEEL,
} from "./constants";

export interface CraftingResult {
  itemId: number;
  count: number;
}

export interface ShapedRecipe {
  kind: "shaped";
  pattern: string[];
  key: Record<string, number>;
  result: CraftingResult;
  allowMirror?: boolean;
}

export interface ShapelessRecipe {
  kind: "shapeless";
  ingredients: number[];
  result: CraftingResult;
}

export type CraftingRecipe = ShapedRecipe | ShapelessRecipe;

function createToolSet(
  materialId: number,
  tools: {
    pickaxe: number;
    axe: number;
    shovel: number;
    sword: number;
    hoe: number;
  },
): CraftingRecipe[] {
  return [
    {
      kind: "shaped",
      pattern: ["MMM", " S ", " S "],
      key: { M: materialId, S: ITEM_STICK },
      result: { itemId: tools.pickaxe, count: 1 },
    },
    {
      kind: "shaped",
      pattern: ["MM", "MS", " S"],
      key: { M: materialId, S: ITEM_STICK },
      result: { itemId: tools.axe, count: 1 },
      allowMirror: true,
    },
    {
      kind: "shaped",
      pattern: ["M", "S", "S"],
      key: { M: materialId, S: ITEM_STICK },
      result: { itemId: tools.shovel, count: 1 },
    },
    {
      kind: "shaped",
      pattern: ["M", "M", "S"],
      key: { M: materialId, S: ITEM_STICK },
      result: { itemId: tools.sword, count: 1 },
    },
    {
      kind: "shaped",
      pattern: ["MM", " S", " S"],
      key: { M: materialId, S: ITEM_STICK },
      result: { itemId: tools.hoe, count: 1 },
      allowMirror: true,
    },
  ];
}
function createArmorSet(
  materialId: number,
  armor: {
    helmet: number;
    chestplate: number;
    leggings: number;
    boots: number;
  },
): CraftingRecipe[] {
  return [
    {
      kind: "shaped",
      pattern: ["MMM", "M M"],
      key: { M: materialId },
      result: { itemId: armor.helmet, count: 1 },
    },
    {
      kind: "shaped",
      pattern: ["M M", "MMM", "MMM"],
      key: { M: materialId },
      result: { itemId: armor.chestplate, count: 1 },
    },
    {
      kind: "shaped",
      pattern: ["MMM", "M M", "M M"],
      key: { M: materialId },
      result: { itemId: armor.leggings, count: 1 },
    },
    {
      kind: "shaped",
      pattern: ["M M", "M M"],
      key: { M: materialId },
      result: { itemId: armor.boots, count: 1 },
    },
  ];
}
function createCompressionRecipes(
  itemId: number,
  blockId: number,
): CraftingRecipe[] {
  return [
    {
      kind: "shaped",
      pattern: ["MMM", "MMM", "MMM"],
      key: { M: itemId },
      result: { itemId: blockId, count: 1 },
    },
    {
      kind: "shapeless",
      ingredients: [blockId],
      result: { itemId, count: 9 },
    },
  ];
}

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
  {
    kind: "shaped",
    pattern: ["CCC", "C C", "CCC"],
    key: { C: BLOCK_COBBLESTONE },
    result: { itemId: BLOCK_FURNACE, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["PPP", "P P", "PPP"],
    key: { P: BLOCK_OAK_PLANKS },
    result: { itemId: BLOCK_CHEST_SOUTH, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["I I", " I "],
    key: { I: ITEM_IRON_INGOT },
    result: { itemId: ITEM_BUCKET, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["WWW"],
    key: { W: ITEM_WHEAT },
    result: { itemId: ITEM_BREAD, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["GGG", "GGG"],
    key: { G: BLOCK_GLASS },
    result: { itemId: BLOCK_GLASS_PANE, count: 16 },
  },
  {
    kind: "shaped",
    pattern: ["F", "S", "P"],
    key: { F: ITEM_FLINT, S: ITEM_STICK, P: ITEM_FEATHER },
    result: { itemId: ITEM_ARROW, count: 4 },
  },
  {
    kind: "shaped",
    pattern: ["PPP"],
    key: { P: BLOCK_OAK_PLANKS },
    result: { itemId: BLOCK_OAK_SLAB, count: 6 },
  },
  {
    kind: "shaped",
    pattern: ["P  ", "PP ", "PPP"],
    key: { P: BLOCK_OAK_PLANKS },
    result: { itemId: BLOCK_OAK_STAIRS_SOUTH, count: 4 },
    allowMirror: true,
  },
  {
    kind: "shaped",
    pattern: ["PSP", "PSP"],
    key: { P: BLOCK_OAK_PLANKS, S: ITEM_STICK },
    result: { itemId: BLOCK_OAK_FENCE, count: 3 },
  },
  {
    kind: "shaped",
    pattern: ["SPS", "SPS"],
    key: { P: BLOCK_OAK_PLANKS, S: ITEM_STICK },
    result: { itemId: BLOCK_OAK_FENCE_GATE_Z, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["PP", "PP", "PP"],
    key: { P: BLOCK_OAK_PLANKS },
    result: { itemId: BLOCK_OAK_DOOR, count: 3 },
  },
  {
    kind: "shaped",
    pattern: ["II", "II", "II"],
    key: { I: ITEM_IRON_INGOT },
    result: { itemId: BLOCK_IRON_DOOR, count: 3 },
  },
  {
    kind: "shaped",
    pattern: ["SS"],
    key: { S: BLOCK_STONE },
    result: { itemId: BLOCK_STONE_PRESSURE_PLATE, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["PP"],
    key: { P: BLOCK_OAK_PLANKS },
    result: { itemId: BLOCK_OAK_PRESSURE_PLATE, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["II"],
    key: { I: ITEM_IRON_INGOT },
    result: { itemId: BLOCK_IRON_PRESSURE_PLATE, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["GG"],
    key: { G: ITEM_GOLD_INGOT },
    result: { itemId: BLOCK_GOLD_PRESSURE_PLATE, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["SSS"],
    key: { S: BLOCK_STONE },
    result: { itemId: BLOCK_STONE_SLAB, count: 6 },
  },
  {
    kind: "shaped",
    pattern: ["CCC"],
    key: { C: BLOCK_COBBLESTONE },
    result: { itemId: BLOCK_COBBLESTONE_SLAB, count: 6 },
  },
  {
    kind: "shaped",
    pattern: ["S  ", "SS ", "SSS"],
    key: { S: BLOCK_STONE },
    result: { itemId: BLOCK_STONE_STAIRS_SOUTH, count: 4 },
    allowMirror: true,
  },
  {
    kind: "shaped",
    pattern: ["C  ", "CC ", "CCC"],
    key: { C: BLOCK_COBBLESTONE },
    result: { itemId: BLOCK_COBBLESTONE_STAIRS_SOUTH, count: 4 },
    allowMirror: true,
  },
  {
    kind: "shapeless",
    ingredients: [BLOCK_OAK_PLANKS],
    result: { itemId: BLOCK_OAK_BUTTON, count: 1 },
  },
  {
    kind: "shapeless",
    ingredients: [BLOCK_STONE],
    result: { itemId: BLOCK_STONE_BUTTON, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["PPP", "PPP"],
    key: { P: BLOCK_OAK_PLANKS },
    result: { itemId: BLOCK_OAK_TRAPDOOR, count: 2 },
  },
  {
    kind: "shaped",
    pattern: ["II", "II"],
    key: { I: ITEM_IRON_INGOT },
    result: { itemId: BLOCK_IRON_TRAPDOOR, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["III", "III"],
    key: { I: ITEM_IRON_INGOT },
    result: { itemId: BLOCK_IRON_BARS, count: 16 },
  },
  {
    kind: "shaped",
    pattern: ["S S", "SSS", "S S"],
    key: { S: ITEM_STICK },
    result: { itemId: BLOCK_LADDER_EAST, count: 3 },
  },
  {
    kind: "shaped",
    pattern: ["CCC", "CCC"],
    key: { C: BLOCK_COBBLESTONE },
    result: { itemId: BLOCK_COBBLESTONE_WALL, count: 6 },
  },
  {
    kind: "shaped",
    pattern: ["SSS", "SSS"],
    key: { S: BLOCK_STONE },
    result: { itemId: BLOCK_STONE_WALL, count: 6 },
  },
  {
    kind: "shapeless",
    ingredients: [BLOCK_SUGAR_CANE],
    result: { itemId: ITEM_SUGAR, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["MMM", "SES", "WWW"],
    key: {
      M: ITEM_MILK_BUCKET,
      S: ITEM_SUGAR,
      E: ITEM_EGG,
      W: ITEM_WHEAT,
    },
    result: { itemId: BLOCK_CAKE, count: 1 },
  },
  {
    kind: "shaped",
    pattern: ["S", "C"],
    key: { S: ITEM_STICK, C: BLOCK_COBBLESTONE },
    result: { itemId: BLOCK_LEVER, count: 1 },
  },
  {
    kind: "shaped",
    pattern: [" I", "I "],
    key: { I: ITEM_IRON_INGOT },
    result: { itemId: ITEM_SHEARS, count: 1 },
    allowMirror: true,
  },
  {
    kind: "shaped",
    pattern: ["WWW", "PPP"],
    key: { W: BLOCK_WOOL_WHITE, P: BLOCK_OAK_PLANKS },
    result: { itemId: BLOCK_BED, count: 1 },
  },
  {
    kind: "shapeless",
    ingredients: [ITEM_IRON_INGOT, ITEM_FLINT],
    result: { itemId: ITEM_FLINT_AND_STEEL, count: 1 },
  },
  ...createToolSet(BLOCK_OAK_PLANKS, {
    pickaxe: ITEM_WOODEN_PICKAXE,
    axe: ITEM_WOODEN_AXE,
    shovel: ITEM_WOODEN_SHOVEL,
    sword: ITEM_WOODEN_SWORD,
    hoe: ITEM_WOODEN_HOE,
  }),
  ...createToolSet(BLOCK_COBBLESTONE, {
    pickaxe: ITEM_STONE_PICKAXE,
    axe: ITEM_STONE_AXE,
    shovel: ITEM_STONE_SHOVEL,
    sword: ITEM_STONE_SWORD,
    hoe: ITEM_STONE_HOE,
  }),
  ...createToolSet(ITEM_GOLD_INGOT, {
    pickaxe: ITEM_GOLDEN_PICKAXE,
    axe: ITEM_GOLDEN_AXE,
    shovel: ITEM_GOLDEN_SHOVEL,
    sword: ITEM_GOLDEN_SWORD,
    hoe: ITEM_GOLDEN_HOE,
  }),
  ...createToolSet(ITEM_DIAMOND, {
    pickaxe: ITEM_DIAMOND_PICKAXE,
    axe: ITEM_DIAMOND_AXE,
    shovel: ITEM_DIAMOND_SHOVEL,
    sword: ITEM_DIAMOND_SWORD,
    hoe: ITEM_DIAMOND_HOE,
  }),
  ...createToolSet(ITEM_IRON_INGOT, {
    pickaxe: ITEM_IRON_PICKAXE,
    axe: ITEM_IRON_AXE,
    shovel: ITEM_IRON_SHOVEL,
    sword: ITEM_IRON_SWORD,
    hoe: ITEM_IRON_HOE,
  }),
  ...createCompressionRecipes(ITEM_IRON_INGOT, BLOCK_IRON_BLOCK),
  ...createCompressionRecipes(ITEM_GOLD_INGOT, BLOCK_GOLD_BLOCK),
  ...createCompressionRecipes(ITEM_GOLD_NUGGET, ITEM_GOLD_INGOT),
  {
    kind: "shaped",
    pattern: ["NNN", "NCN", "NNN"],
    key: { N: ITEM_GOLD_NUGGET, C: ITEM_CARROT },
    result: { itemId: ITEM_GOLD_CARROT, count: 1 },
  },
  ...createCompressionRecipes(ITEM_DIAMOND, BLOCK_DIAMOND_BLOCK),
  ...createArmorSet(ITEM_LEATHER, {
    helmet: ITEM_LEATHER_HELMET,
    chestplate: ITEM_LEATHER_CHESTPLATE,
    leggings: ITEM_LEATHER_LEGGINGS,
    boots: ITEM_LEATHER_BOOTS,
  }),
  ...createArmorSet(ITEM_IRON_INGOT, {
    helmet: ITEM_IRON_HELMET,
    chestplate: ITEM_IRON_CHESTPLATE,
    leggings: ITEM_IRON_LEGGINGS,
    boots: ITEM_IRON_BOOTS,
  }),
  ...createArmorSet(ITEM_GOLD_INGOT, {
    helmet: ITEM_GOLDEN_HELMET,
    chestplate: ITEM_GOLDEN_CHESTPLATE,
    leggings: ITEM_GOLDEN_LEGGINGS,
    boots: ITEM_GOLDEN_BOOTS,
  }),
  ...createArmorSet(ITEM_DIAMOND, {
    helmet: ITEM_DIAMOND_HELMET,
    chestplate: ITEM_DIAMOND_CHESTPLATE,
    leggings: ITEM_DIAMOND_LEGGINGS,
    boots: ITEM_DIAMOND_BOOTS,
  }),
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

export function getRecipeGridPattern(
  recipe: CraftingRecipe,
  gridSize: number,
): (number | null)[] | null {
  const grid = Array<number | null>(gridSize * gridSize).fill(null);

  if (recipe.kind === "shapeless") {
    if (recipe.ingredients.length > grid.length) return null;
    for (let i = 0; i < recipe.ingredients.length; i++) {
      grid[i] = recipe.ingredients[i];
    }
    return grid;
  }

  const patH = recipe.pattern.length;
  const patW = recipe.pattern[0]?.length ?? 0;
  if (patH > gridSize || patW > gridSize) return null;

  for (let r = 0; r < patH; r++) {
    for (let c = 0; c < patW; c++) {
      const ch = recipe.pattern[r][c];
      grid[r * gridSize + c] = ch === " " ? null : (recipe.key[ch] ?? null);
    }
  }

  return grid;
}

export function getRecipeRequirements(
  recipe: CraftingRecipe,
): Map<number, number> {
  const reqs = new Map<number, number>();

  if (recipe.kind === "shapeless") {
    for (const id of recipe.ingredients) {
      reqs.set(id, (reqs.get(id) ?? 0) + 1);
    }
    return reqs;
  }

  for (const row of recipe.pattern) {
    for (const ch of row) {
      if (ch === " ") continue;
      const id = recipe.key[ch];
      if (id) {
        reqs.set(id, (reqs.get(id) ?? 0) + 1);
      }
    }
  }

  return reqs;
}
