export type SoundCategory = "grass" | "dirt" | "stone" | "wood" | "leaves";
export type ToolCategory =
  | "pickaxe"
  | "axe"
  | "shovel"
  | "sword"
  | "hoe"
  | "none";

export type ArmorSlotType = "helmet" | "chestplate" | "leggings" | "boots";

export interface AtlasSlots {
  top: number;
  sideX: number;
  sideZ: number;
  bottom: number;
  frontFace?: 0 | 1 | 4 | 5;
  frontSlot?: number;
}
export interface BlockDef {
  id: number;
  solid: boolean;
  transparent: boolean;
  renderKind?: "cube" | "cross" | "crop" | "pane";
  placeable: boolean;
  breakTime: number;
  preferredTool: ToolCategory;
  requiresTool?: boolean;
  minToolTier?: number;
  sound: SoundCategory;
  dropId?: number;
  lightLevel?: number;
  atlasSlots?: AtlasSlots;
  tint?: readonly [number, number, number];
}

export interface ItemDef {
  id: number;
  maxStack: number;
  tool?: {
    category: Exclude<ToolCategory, "none">;
    speedMultiplier: number;
    tier: number;
  };
  armor?: {
    slot: ArmorSlotType;
    defensePercent: number;
    armorPoints: number;
  };
}

// --- ID БЛОКОВ ---
export const BLOCK_AIR = 0;
export const BLOCK_GRASS = 1;
export const BLOCK_DIRT = 2;
export const BLOCK_STONE = 3;
export const BLOCK_OAK_LOG = 4;
export const BLOCK_OAK_LEAVES = 5;
export const BLOCK_COBBLESTONE = 6;
export const BLOCK_COAL_ORE = 7;
export const BLOCK_IRON_ORE = 8;
export const BLOCK_OAK_PLANKS = 9;
export const BLOCK_SAND = 10;
export const BLOCK_TORCH = 11;
export const BLOCK_TORCH_EAST = 12;
export const BLOCK_TORCH_WEST = 13;
export const BLOCK_TORCH_SOUTH = 14;
export const BLOCK_TORCH_NORTH = 15;
export const BLOCK_CRAFTING_TABLE = 16;
export const BLOCK_WATER = 17;
export const BLOCK_WATER_FLOW_1 = 18;
export const BLOCK_WATER_FLOW_2 = 19;
export const BLOCK_WATER_FLOW_3 = 20;
export const BLOCK_WATER_FLOW_4 = 21;
export const BLOCK_WATER_FLOW_5 = 22;
export const BLOCK_WATER_FLOW_6 = 23;
export const BLOCK_WATER_FLOW_7 = 24;
export const BLOCK_WATER_FALL = 25;
export const BLOCK_FURNACE = 26;
export const BLOCK_FURNACE_NORTH = 27;
export const BLOCK_FURNACE_WEST = 28;
export const BLOCK_FURNACE_EAST = 29;
export const BLOCK_FURNACE_ON_SOUTH = 30;
export const BLOCK_FURNACE_ON_NORTH = 31;
export const BLOCK_FURNACE_ON_WEST = 32;
export const BLOCK_FURNACE_ON_EAST = 33;
export const BLOCK_GOLD_ORE = 34;
export const BLOCK_DIAMOND_ORE = 35;
export const BLOCK_IRON_BLOCK = 36;
export const BLOCK_GOLD_BLOCK = 37;
export const BLOCK_DIAMOND_BLOCK = 38;
export const BLOCK_FARMLAND = 39;
export const BLOCK_FARMLAND_MOIST = 40;
export const BLOCK_ROSE = 41;
export const BLOCK_SHORT_GRASS = 42;
export const BLOCK_TALL_GRASS = 43;
export const BLOCK_WHEAT_0 = 44;
export const BLOCK_WHEAT_1 = 45;
export const BLOCK_WHEAT_2 = 46;
export const BLOCK_WHEAT_3 = 47;
export const BLOCK_WHEAT_4 = 48;
export const BLOCK_WHEAT_5 = 49;
export const BLOCK_WHEAT_6 = 50;
export const BLOCK_WHEAT_7 = 51;
export const BLOCK_GLASS = 52;
export const BLOCK_GLASS_PANE = 53;
// --- ID ПРЕДМЕТОВ И ИНСТРУМЕНТОВ ---
export const ITEM_COAL = 100;
export const ITEM_STICK = 101;
export const ITEM_WOODEN_PICKAXE = 102;
export const ITEM_WOODEN_AXE = 103;
export const ITEM_WOODEN_SHOVEL = 104;
export const ITEM_WOODEN_SWORD = 105;
export const ITEM_WOODEN_HOE = 106;
export const ITEM_STONE_PICKAXE = 107;
export const ITEM_STONE_AXE = 108;
export const ITEM_STONE_SHOVEL = 109;
export const ITEM_STONE_SWORD = 110;
export const ITEM_STONE_HOE = 111;
export const ITEM_IRON_INGOT = 112;
export const ITEM_GOLD_INGOT = 113;
export const ITEM_DIAMOND = 114;

export const ITEM_GOLDEN_PICKAXE = 115;
export const ITEM_GOLDEN_AXE = 116;
export const ITEM_GOLDEN_SHOVEL = 117;
export const ITEM_GOLDEN_SWORD = 118;
export const ITEM_GOLDEN_HOE = 119;

export const ITEM_DIAMOND_PICKAXE = 120;
export const ITEM_DIAMOND_AXE = 121;
export const ITEM_DIAMOND_SHOVEL = 122;
export const ITEM_DIAMOND_SWORD = 123;
export const ITEM_DIAMOND_HOE = 124;

export const ITEM_IRON_PICKAXE = 125;
export const ITEM_IRON_AXE = 126;
export const ITEM_IRON_SHOVEL = 127;
export const ITEM_IRON_SWORD = 128;
export const ITEM_IRON_HOE = 129;
export const ITEM_BUCKET = 130;
export const ITEM_WATER_BUCKET = 131;

export const ITEM_IRON_HELMET = 132;
export const ITEM_IRON_CHESTPLATE = 133;
export const ITEM_IRON_LEGGINGS = 134;
export const ITEM_IRON_BOOTS = 135;

export const ITEM_GOLDEN_HELMET = 136;
export const ITEM_GOLDEN_CHESTPLATE = 137;
export const ITEM_GOLDEN_LEGGINGS = 138;
export const ITEM_GOLDEN_BOOTS = 139;

export const ITEM_DIAMOND_HELMET = 140;
export const ITEM_DIAMOND_CHESTPLATE = 141;
export const ITEM_DIAMOND_LEGGINGS = 142;
export const ITEM_DIAMOND_BOOTS = 143;
export const ITEM_WHEAT_SEEDS = 144;
export const ITEM_WHEAT = 145;
export const ITEM_BREAD = 146;
export const ITEM_BOW = 147;
export const ITEM_ARROW = 148;

const uniformSlots = (slot: number): AtlasSlots => ({
  top: slot,
  sideX: slot,
  sideZ: slot,
  bottom: slot,
});

const TORCH_IDS = [
  BLOCK_TORCH,
  BLOCK_TORCH_EAST,
  BLOCK_TORCH_WEST,
  BLOCK_TORCH_SOUTH,
  BLOCK_TORCH_NORTH,
] as const;

const WATER_IDS = [
  BLOCK_WATER,
  BLOCK_WATER_FLOW_1,
  BLOCK_WATER_FLOW_2,
  BLOCK_WATER_FLOW_3,
  BLOCK_WATER_FLOW_4,
  BLOCK_WATER_FLOW_5,
  BLOCK_WATER_FLOW_6,
  BLOCK_WATER_FLOW_7,
  BLOCK_WATER_FALL,
] as const;

export const BLOCK_REGISTRY: Record<number, BlockDef> = {
  [BLOCK_GRASS]: {
    id: BLOCK_GRASS,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 0.9,
    preferredTool: "shovel",
    sound: "grass",
    dropId: BLOCK_DIRT,
    atlasSlots: { top: 0, sideX: 1, sideZ: 1, bottom: 2 },
  },
  [BLOCK_DIRT]: {
    id: BLOCK_DIRT,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 0.75,
    preferredTool: "shovel",
    sound: "dirt",
    atlasSlots: uniformSlots(2),
  },
  [BLOCK_STONE]: {
    id: BLOCK_STONE,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 7.5,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 1,
    sound: "stone",
    dropId: BLOCK_COBBLESTONE,
    atlasSlots: uniformSlots(3),
  },
  [BLOCK_OAK_LOG]: {
    id: BLOCK_OAK_LOG,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    atlasSlots: { top: 5, sideX: 4, sideZ: 4, bottom: 5 },
  },
  [BLOCK_OAK_LEAVES]: {
    id: BLOCK_OAK_LEAVES,
    solid: true,
    transparent: true,
    placeable: true,
    breakTime: 0.3,
    preferredTool: "sword",
    sound: "leaves",
    dropId: 0,
    atlasSlots: uniformSlots(6),
    tint: [0.45, 0.65, 0.45],
  },
  [BLOCK_COBBLESTONE]: {
    id: BLOCK_COBBLESTONE,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 10.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 1,
    sound: "stone",
    atlasSlots: uniformSlots(10),
  },
  [BLOCK_COAL_ORE]: {
    id: BLOCK_COAL_ORE,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 15.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 1,
    sound: "stone",
    dropId: ITEM_COAL,
    atlasSlots: uniformSlots(8),
  },
  [BLOCK_IRON_ORE]: {
    id: BLOCK_IRON_ORE,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 15.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 2,
    sound: "stone",
    atlasSlots: uniformSlots(9),
  },
  [BLOCK_GOLD_ORE]: {
    id: BLOCK_GOLD_ORE,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 15.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 3,
    sound: "stone",
    atlasSlots: uniformSlots(23),
  },
  [BLOCK_DIAMOND_ORE]: {
    id: BLOCK_DIAMOND_ORE,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 15.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 3,
    sound: "stone",
    dropId: ITEM_DIAMOND,
    atlasSlots: uniformSlots(24),
  },
  [BLOCK_IRON_BLOCK]: {
    id: BLOCK_IRON_BLOCK,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 15.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 2,
    sound: "stone",
    atlasSlots: uniformSlots(25),
  },
  [BLOCK_GOLD_BLOCK]: {
    id: BLOCK_GOLD_BLOCK,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 15.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 3,
    sound: "stone",
    atlasSlots: uniformSlots(26),
  },
  [BLOCK_DIAMOND_BLOCK]: {
    id: BLOCK_DIAMOND_BLOCK,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 15.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 3,
    sound: "stone",
    atlasSlots: uniformSlots(27),
  },
  [BLOCK_FARMLAND]: {
    id: BLOCK_FARMLAND,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 0.75,
    preferredTool: "shovel",
    sound: "dirt",
    dropId: BLOCK_DIRT,
    atlasSlots: { top: 28, sideX: 2, sideZ: 2, bottom: 2 },
  },
  [BLOCK_FARMLAND_MOIST]: {
    id: BLOCK_FARMLAND_MOIST,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 0.75,
    preferredTool: "shovel",
    sound: "dirt",
    dropId: BLOCK_DIRT,
    atlasSlots: { top: 29, sideX: 2, sideZ: 2, bottom: 2 },
  },
  [BLOCK_ROSE]: {
    id: BLOCK_ROSE,
    solid: false,
    transparent: true,
    placeable: true,
    renderKind: "cross",
    breakTime: 0,
    preferredTool: "none",
    sound: "grass",
    atlasSlots: uniformSlots(30),
  },
  [BLOCK_SHORT_GRASS]: {
    id: BLOCK_SHORT_GRASS,
    solid: false,
    transparent: true,
    placeable: true,
    renderKind: "cross",
    breakTime: 0,
    preferredTool: "none",
    sound: "grass",
    dropId: 0,
    atlasSlots: uniformSlots(31),
    tint: [1.32, 1.42, 0.92],
  },
  [BLOCK_TALL_GRASS]: {
    id: BLOCK_TALL_GRASS,
    solid: false,
    transparent: true,
    placeable: true,
    renderKind: "cross",
    breakTime: 0,
    preferredTool: "none",
    sound: "grass",
    dropId: 0,
    atlasSlots: uniformSlots(32),
    tint: [1.32, 1.42, 0.92],
  },
  [BLOCK_GLASS]: {
    id: BLOCK_GLASS,
    solid: true,
    transparent: true,
    placeable: true,
    breakTime: 0.45,
    preferredTool: "none",
    sound: "stone",
    atlasSlots: uniformSlots(41),
  },
  [BLOCK_GLASS_PANE]: {
    id: BLOCK_GLASS_PANE,
    solid: true,
    transparent: true,
    placeable: true,
    renderKind: "pane",
    breakTime: 0.45,
    preferredTool: "none",
    sound: "stone",
    atlasSlots: uniformSlots(41),
  },
  [BLOCK_OAK_PLANKS]: {
    id: BLOCK_OAK_PLANKS,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_SAND]: {
    id: BLOCK_SAND,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 0.75,
    preferredTool: "shovel",
    sound: "dirt",
    atlasSlots: uniformSlots(12),
  },
  [BLOCK_CRAFTING_TABLE]: {
    id: BLOCK_CRAFTING_TABLE,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 3.75,
    preferredTool: "axe",
    sound: "wood",
    atlasSlots: { top: 7, sideX: 16, sideZ: 17, bottom: 18 },
  },
};

for (const id of TORCH_IDS) {
  BLOCK_REGISTRY[id] = {
    id,
    solid: false,
    transparent: true,
    placeable: true,
    breakTime: 0, // <-- моментальная поломка
    preferredTool: "none",
    sound: "wood",
    dropId: BLOCK_TORCH,
    lightLevel: 14,
  };
}

for (const id of WATER_IDS) {
  BLOCK_REGISTRY[id] = {
    id,
    solid: false,
    transparent: true,
    placeable: false,
    breakTime: 1.0,
    preferredTool: "none",
    sound: "stone",
  };
}

const FURNACE_VARIANTS: readonly [
  id: number,
  frontFace: 0 | 1 | 4 | 5,
  lit: boolean,
][] = [
  [BLOCK_FURNACE, 4, false],
  [BLOCK_FURNACE_NORTH, 5, false],
  [BLOCK_FURNACE_WEST, 1, false],
  [BLOCK_FURNACE_EAST, 0, false],
  [BLOCK_FURNACE_ON_SOUTH, 4, true],
  [BLOCK_FURNACE_ON_NORTH, 5, true],
  [BLOCK_FURNACE_ON_WEST, 1, true],
  [BLOCK_FURNACE_ON_EAST, 0, true],
];

for (const [id, frontFace, lit] of FURNACE_VARIANTS) {
  BLOCK_REGISTRY[id] = {
    id,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 12.0,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 1,
    sound: "stone",
    dropId: BLOCK_FURNACE,
    lightLevel: lit ? 13 : undefined,
    atlasSlots: {
      top: 19,
      bottom: 19,
      sideX: 20,
      sideZ: 20,
      frontFace,
      frontSlot: lit ? 22 : 21,
    },
  };
}

for (let stage = 0; stage <= 7; stage++) {
  const id = BLOCK_WHEAT_0 + stage;
  BLOCK_REGISTRY[id] = {
    id,
    solid: false,
    transparent: true,
    placeable: false,
    renderKind: "crop",
    breakTime: 0,
    preferredTool: "none",
    sound: "grass",
    dropId: stage === 7 ? ITEM_WHEAT : ITEM_WHEAT_SEEDS,
    atlasSlots: uniformSlots(33 + stage),
  };
}

export const ITEM_REGISTRY: Record<number, ItemDef> = {
  [ITEM_COAL]: { id: ITEM_COAL, maxStack: 64 },
  [ITEM_STICK]: { id: ITEM_STICK, maxStack: 64 },
  [ITEM_WOODEN_PICKAXE]: {
    id: ITEM_WOODEN_PICKAXE,
    maxStack: 1,
    tool: { category: "pickaxe", speedMultiplier: 2.0, tier: 1 },
  },
  [ITEM_WOODEN_AXE]: {
    id: ITEM_WOODEN_AXE,
    maxStack: 1,
    tool: { category: "axe", speedMultiplier: 2.0, tier: 1 },
  },
  [ITEM_WOODEN_SHOVEL]: {
    id: ITEM_WOODEN_SHOVEL,
    maxStack: 1,
    tool: { category: "shovel", speedMultiplier: 2.0, tier: 1 },
  },
  [ITEM_WOODEN_SWORD]: {
    id: ITEM_WOODEN_SWORD,
    maxStack: 1,
    tool: { category: "sword", speedMultiplier: 1.5, tier: 1 },
  },
  [ITEM_WOODEN_HOE]: {
    id: ITEM_WOODEN_HOE,
    maxStack: 1,
    tool: { category: "hoe", speedMultiplier: 1.0, tier: 1 },
  },
  [ITEM_STONE_PICKAXE]: {
    id: ITEM_STONE_PICKAXE,
    maxStack: 1,
    tool: { category: "pickaxe", speedMultiplier: 4.0, tier: 2 },
  },
  [ITEM_STONE_AXE]: {
    id: ITEM_STONE_AXE,
    maxStack: 1,
    tool: { category: "axe", speedMultiplier: 4.0, tier: 2 },
  },
  [ITEM_STONE_SHOVEL]: {
    id: ITEM_STONE_SHOVEL,
    maxStack: 1,
    tool: { category: "shovel", speedMultiplier: 4.0, tier: 2 },
  },
  [ITEM_STONE_SWORD]: {
    id: ITEM_STONE_SWORD,
    maxStack: 1,
    tool: { category: "sword", speedMultiplier: 1.5, tier: 2 },
  },
  [ITEM_STONE_HOE]: {
    id: ITEM_STONE_HOE,
    maxStack: 1,
    tool: { category: "hoe", speedMultiplier: 1.0, tier: 2 },
  },
  [ITEM_IRON_PICKAXE]: {
    id: ITEM_IRON_PICKAXE,
    maxStack: 1,
    tool: { category: "pickaxe", speedMultiplier: 6.0, tier: 3 },
  },
  [ITEM_IRON_AXE]: {
    id: ITEM_IRON_AXE,
    maxStack: 1,
    tool: { category: "axe", speedMultiplier: 6.0, tier: 3 },
  },
  [ITEM_IRON_SHOVEL]: {
    id: ITEM_IRON_SHOVEL,
    maxStack: 1,
    tool: { category: "shovel", speedMultiplier: 6.0, tier: 3 },
  },
  [ITEM_IRON_SWORD]: {
    id: ITEM_IRON_SWORD,
    maxStack: 1,
    tool: { category: "sword", speedMultiplier: 1.5, tier: 3 },
  },
  [ITEM_IRON_HOE]: {
    id: ITEM_IRON_HOE,
    maxStack: 1,
    tool: { category: "hoe", speedMultiplier: 1.0, tier: 3 },
  },
  [ITEM_BUCKET]: { id: ITEM_BUCKET, maxStack: 16 },
  [ITEM_WATER_BUCKET]: { id: ITEM_WATER_BUCKET, maxStack: 1 },
  [ITEM_IRON_HELMET]: {
    id: ITEM_IRON_HELMET,
    maxStack: 1,
    armor: { slot: "helmet", defensePercent: 8, armorPoints: 2 },
  },
  [ITEM_IRON_CHESTPLATE]: {
    id: ITEM_IRON_CHESTPLATE,
    maxStack: 1,
    armor: { slot: "chestplate", defensePercent: 15, armorPoints: 6 },
  },
  [ITEM_IRON_LEGGINGS]: {
    id: ITEM_IRON_LEGGINGS,
    maxStack: 1,
    armor: { slot: "leggings", defensePercent: 11, armorPoints: 5 },
  },
  [ITEM_IRON_BOOTS]: {
    id: ITEM_IRON_BOOTS,
    maxStack: 1,
    armor: { slot: "boots", defensePercent: 6, armorPoints: 2 },
  },

  [ITEM_GOLDEN_HELMET]: {
    id: ITEM_GOLDEN_HELMET,
    maxStack: 1,
    armor: { slot: "helmet", defensePercent: 6, armorPoints: 2 },
  },
  [ITEM_GOLDEN_CHESTPLATE]: {
    id: ITEM_GOLDEN_CHESTPLATE,
    maxStack: 1,
    armor: { slot: "chestplate", defensePercent: 11, armorPoints: 5 },
  },
  [ITEM_GOLDEN_LEGGINGS]: {
    id: ITEM_GOLDEN_LEGGINGS,
    maxStack: 1,
    armor: { slot: "leggings", defensePercent: 8, armorPoints: 3 },
  },
  [ITEM_GOLDEN_BOOTS]: {
    id: ITEM_GOLDEN_BOOTS,
    maxStack: 1,
    armor: { slot: "boots", defensePercent: 5, armorPoints: 1 },
  },

  [ITEM_DIAMOND_HELMET]: {
    id: ITEM_DIAMOND_HELMET,
    maxStack: 1,
    armor: { slot: "helmet", defensePercent: 12, armorPoints: 3 },
  },
  [ITEM_DIAMOND_CHESTPLATE]: {
    id: ITEM_DIAMOND_CHESTPLATE,
    maxStack: 1,
    armor: { slot: "chestplate", defensePercent: 22, armorPoints: 8 },
  },
  [ITEM_DIAMOND_LEGGINGS]: {
    id: ITEM_DIAMOND_LEGGINGS,
    maxStack: 1,
    armor: { slot: "leggings", defensePercent: 16, armorPoints: 6 },
  },
  [ITEM_DIAMOND_BOOTS]: {
    id: ITEM_DIAMOND_BOOTS,
    maxStack: 1,
    armor: { slot: "boots", defensePercent: 10, armorPoints: 3 },
  },
  [ITEM_WHEAT_SEEDS]: { id: ITEM_WHEAT_SEEDS, maxStack: 64 },
  [ITEM_WHEAT]: { id: ITEM_WHEAT, maxStack: 64 },
  [ITEM_BREAD]: { id: ITEM_BREAD, maxStack: 16 },
  [ITEM_BOW]: { id: ITEM_BOW, maxStack: 1 },
  [ITEM_ARROW]: { id: ITEM_ARROW, maxStack: 64 },
  [ITEM_DIAMOND_PICKAXE]: {
    id: ITEM_DIAMOND_PICKAXE,
    maxStack: 1,
    tool: { category: "pickaxe", speedMultiplier: 8.0, tier: 4 },
  },
  [ITEM_DIAMOND_AXE]: {
    id: ITEM_DIAMOND_AXE,
    maxStack: 1,
    tool: { category: "axe", speedMultiplier: 8.0, tier: 4 },
  },
  [ITEM_DIAMOND_SHOVEL]: {
    id: ITEM_DIAMOND_SHOVEL,
    maxStack: 1,
    tool: { category: "shovel", speedMultiplier: 8.0, tier: 4 },
  },
  [ITEM_DIAMOND_SWORD]: {
    id: ITEM_DIAMOND_SWORD,
    maxStack: 1,
    tool: { category: "sword", speedMultiplier: 1.5, tier: 4 },
  },
  [ITEM_DIAMOND_HOE]: {
    id: ITEM_DIAMOND_HOE,
    maxStack: 1,
    tool: { category: "hoe", speedMultiplier: 1.0, tier: 4 },
  },
  [ITEM_GOLDEN_PICKAXE]: {
    id: ITEM_GOLDEN_PICKAXE,
    maxStack: 1,
    tool: { category: "pickaxe", speedMultiplier: 12.0, tier: 1 },
  },
  [ITEM_GOLDEN_AXE]: {
    id: ITEM_GOLDEN_AXE,
    maxStack: 1,
    tool: { category: "axe", speedMultiplier: 12.0, tier: 1 },
  },
  [ITEM_GOLDEN_SHOVEL]: {
    id: ITEM_GOLDEN_SHOVEL,
    maxStack: 1,
    tool: { category: "shovel", speedMultiplier: 12.0, tier: 1 },
  },
  [ITEM_GOLDEN_SWORD]: {
    id: ITEM_GOLDEN_SWORD,
    maxStack: 1,
    tool: { category: "sword", speedMultiplier: 1.5, tier: 1 },
  },
  [ITEM_GOLDEN_HOE]: {
    id: ITEM_GOLDEN_HOE,
    maxStack: 1,
    tool: { category: "hoe", speedMultiplier: 1.0, tier: 1 },
  },
};

export function getBlockDef(id: number): BlockDef | undefined {
  return BLOCK_REGISTRY[id];
}

export function getItemDef(id: number): ItemDef | undefined {
  return ITEM_REGISTRY[id];
}

export function isTorchBlock(blockType: number): boolean {
  return blockType >= BLOCK_TORCH && blockType <= BLOCK_TORCH_NORTH;
}

export function isWaterBlock(blockType: number): boolean {
  return (
    blockType === BLOCK_WATER ||
    (blockType >= BLOCK_WATER_FLOW_1 && blockType <= BLOCK_WATER_FALL)
  );
}

export function getWaterSurfaceRatio(blockType: number): number {
  if (blockType === BLOCK_WATER) return 0.875;
  if (blockType === BLOCK_WATER_FALL) return 1.0;
  if (blockType >= BLOCK_WATER_FLOW_1 && blockType <= BLOCK_WATER_FLOW_7) {
    const level = blockType - BLOCK_WATER;
    return Math.max(0.12, 0.875 - level * 0.105);
  }
  return 0.875;
}

export function isPlaceableItem(itemId: number): boolean {
  return Boolean(BLOCK_REGISTRY[itemId]?.placeable);
}

export function isToolItem(itemId: number): boolean {
  return Boolean(ITEM_REGISTRY[itemId]?.tool);
}

export function getMaxStackSize(itemId: number): number {
  return ITEM_REGISTRY[itemId]?.maxStack ?? 64;
}

export function getBlockBreakTime(blockType: number): number {
  return BLOCK_REGISTRY[blockType]?.breakTime ?? 1.0;
}

export function canHarvestBlock(
  heldItemId: number | undefined,
  blockType: number,
): boolean {
  const block = BLOCK_REGISTRY[blockType];
  if (!block || !block.requiresTool) return true;

  const tool = heldItemId ? ITEM_REGISTRY[heldItemId]?.tool : undefined;
  if (!tool) return false;

  return (
    tool.category === block.preferredTool &&
    tool.tier >= (block.minToolTier ?? 1)
  );
}

export function getMiningSpeedMultiplier(
  heldItemId: number | undefined,
  blockType: number,
): number {
  const block = BLOCK_REGISTRY[blockType];
  const tool = heldItemId ? ITEM_REGISTRY[heldItemId]?.tool : undefined;
  if (!block || !tool || tool.category !== block.preferredTool) return 1;

  if (block.requiresTool) {
    return tool.tier >= (block.minToolTier ?? 1)
      ? tool.speedMultiplier * (10 / 3)
      : 1;
  }

  return tool.speedMultiplier;
}

export function getBlockDropId(blockType: number): number {
  const def = BLOCK_REGISTRY[blockType];
  if (!def) return blockType;
  return def.dropId !== undefined ? def.dropId : blockType;
}

export function getBlockSoundCategory(blockType: number): SoundCategory {
  return BLOCK_REGISTRY[blockType]?.sound ?? "stone";
}

export function isFurnaceBlock(blockType: number): boolean {
  return blockType >= BLOCK_FURNACE && blockType <= BLOCK_FURNACE_ON_EAST;
}

export function isFurnaceLit(blockType: number): boolean {
  return (
    blockType >= BLOCK_FURNACE_ON_SOUTH && blockType <= BLOCK_FURNACE_ON_EAST
  );
}

export function getFurnaceLitVariant(blockType: number, lit: boolean): number {
  if (blockType >= BLOCK_FURNACE && blockType <= BLOCK_FURNACE_EAST) {
    return lit ? blockType + 4 : blockType;
  }
  if (
    blockType >= BLOCK_FURNACE_ON_SOUTH &&
    blockType <= BLOCK_FURNACE_ON_EAST
  ) {
    return lit ? blockType : blockType - 4;
  }
  return blockType;
}

export function getBlockLightLevel(blockType: number): number {
  return BLOCK_REGISTRY[blockType]?.lightLevel ?? 0;
}

export function isArmorItem(itemId: number): boolean {
  return Boolean(ITEM_REGISTRY[itemId]?.armor);
}

export function getArmorDef(itemId: number) {
  return ITEM_REGISTRY[itemId]?.armor;
}
export function isPlantBlock(blockType: number): boolean {
  return blockType >= BLOCK_ROSE && blockType <= BLOCK_WHEAT_7;
}

export function isGrassPlantBlock(blockType: number): boolean {
  return blockType === BLOCK_SHORT_GRASS || blockType === BLOCK_TALL_GRASS;
}

export function isWheatBlock(blockType: number): boolean {
  return blockType >= BLOCK_WHEAT_0 && blockType <= BLOCK_WHEAT_7;
}

export function getWheatStage(blockType: number): number {
  return isWheatBlock(blockType) ? blockType - BLOCK_WHEAT_0 : -1;
}

export function isFarmlandBlock(blockType: number): boolean {
  return blockType === BLOCK_FARMLAND || blockType === BLOCK_FARMLAND_MOIST;
}

export function isGlassBlock(blockType: number): boolean {
  return blockType === BLOCK_GLASS || blockType === BLOCK_GLASS_PANE;
}
