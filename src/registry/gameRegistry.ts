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
  renderKind?:
    | "cube"
    | "cross"
    | "crop"
    | "pane"
    | "slab"
    | "stair"
    | "fence"
    | "gate"
    | "chest"
    | "door"
    | "plate"
    | "button"
    | "trapdoor"
    | "ladder"
    | "wall"
    | "cake"
    | "lever"
    | "bed";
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
export const BLOCK_GRAVEL = 54;
export const BLOCK_OAK_SLAB = 55;
export const BLOCK_OAK_SLAB_TOP = 56;
export const BLOCK_OAK_STAIRS_SOUTH = 57;
export const BLOCK_OAK_STAIRS_NORTH = 58;
export const BLOCK_OAK_STAIRS_WEST = 59;
export const BLOCK_OAK_STAIRS_EAST = 60;
export const BLOCK_OAK_FENCE = 61;
export const BLOCK_OAK_FENCE_GATE_Z = 62;
export const BLOCK_OAK_FENCE_GATE_X = 63;
export const BLOCK_OAK_FENCE_GATE_Z_OPEN = 64;
export const BLOCK_OAK_FENCE_GATE_X_OPEN = 65;
export const BLOCK_CHEST_SOUTH = 66;
export const BLOCK_CHEST_NORTH = 67;
export const BLOCK_CHEST_WEST = 68;
export const BLOCK_CHEST_EAST = 69;
export const BLOCK_CHEST_SOUTH_OPEN = 70;
export const BLOCK_CHEST_NORTH_OPEN = 71;
export const BLOCK_CHEST_WEST_OPEN = 72;
export const BLOCK_CHEST_EAST_OPEN = 73;
export const BLOCK_OAK_PRESSURE_PLATE = 74;
export const BLOCK_OAK_PRESSURE_PLATE_PRESSED = 75;
export const BLOCK_STONE_PRESSURE_PLATE = 76;
export const BLOCK_STONE_PRESSURE_PLATE_PRESSED = 77;
export const BLOCK_IRON_PRESSURE_PLATE = 78;
export const BLOCK_IRON_PRESSURE_PLATE_PRESSED = 79;
export const BLOCK_GOLD_PRESSURE_PLATE = 80;
export const BLOCK_GOLD_PRESSURE_PLATE_PRESSED = 81;
export const BLOCK_STONE_SLAB = 82;
export const BLOCK_STONE_SLAB_TOP = 83;
export const BLOCK_COBBLESTONE_SLAB = 84;
export const BLOCK_COBBLESTONE_SLAB_TOP = 85;
export const BLOCK_STONE_STAIRS_SOUTH = 86;
export const BLOCK_STONE_STAIRS_NORTH = 87;
export const BLOCK_STONE_STAIRS_WEST = 88;
export const BLOCK_STONE_STAIRS_EAST = 89;
export const BLOCK_COBBLESTONE_STAIRS_SOUTH = 90;
export const BLOCK_COBBLESTONE_STAIRS_NORTH = 91;
export const BLOCK_COBBLESTONE_STAIRS_WEST = 92;
export const BLOCK_COBBLESTONE_STAIRS_EAST = 93;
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
export const ITEM_PORK = 149;
export const ITEM_COOKED_PORK = 150;
export const ITEM_LEATHER = 151;
export const ITEM_BEEF = 152;
export const ITEM_COOKED_BEEF = 153;

export const ITEM_LEATHER_HELMET = 154;
export const ITEM_LEATHER_CHESTPLATE = 155;
export const ITEM_LEATHER_LEGGINGS = 156;
export const ITEM_LEATHER_BOOTS = 157;

export const ITEM_FEATHER = 158;
export const ITEM_RAW_CHICKEN = 159;
export const ITEM_COOKED_CHICKEN = 160;
export const ITEM_FLINT = 161;

export const BLOCK_OAK_DOOR = 162;
export const BLOCK_IRON_DOOR = 194;

export const BLOCK_OAK_BUTTON = 226;
export const BLOCK_STONE_BUTTON = 238;

export const BLOCK_OAK_TRAPDOOR = 256;
export const BLOCK_IRON_TRAPDOOR = 272;
// --- ЖЕЛЕЗНЫЕ РЕШЁТКИ И ЛЕСТНИЦА ---
export const BLOCK_IRON_BARS = 288;
export const BLOCK_LADDER_EAST = 289; // висит на стене -X, смотрит на +X
export const BLOCK_LADDER_WEST = 290; // висит на стене +X, смотрит на -X
export const BLOCK_LADDER_SOUTH = 291; // висит на стене -Z, смотрит на +Z
export const BLOCK_LADDER_NORTH = 292; // висит на стене +Z, смотрит на -Z
export const BLOCK_COBBLESTONE_WALL = 293;
export const BLOCK_STONE_WALL = 294;
export const BLOCK_SUGAR_CANE = 295;
export const ITEM_EGG = 296;
export const ITEM_SUGAR = 297;
export const ITEM_MILK_BUCKET = 298;
export const BLOCK_CAKE = 299;
export const BLOCK_CAKE_1 = 300;
export const BLOCK_CAKE_2 = 301;
export const BLOCK_CAKE_3 = 302;
export const BLOCK_CAKE_4 = 303;
export const BLOCK_CAKE_5 = 304;
export const BLOCK_CAKE_6 = 305;
export const BLOCK_LEVER = 306;
export const BLOCK_WOOL_WHITE = 322;
export const ITEM_SHEARS = 323;
export const BLOCK_BED = 324;
export const ITEM_CARROT = 332;
export const BLOCK_CARROT_0 = 333;
export const BLOCK_CARROT_1 = 334;
export const BLOCK_CARROT_2 = 335;
export const BLOCK_CARROT_3 = 336;
export const ITEM_GOLD_NUGGET = 337;
export const ITEM_GOLD_CARROT = 338;
export const ITEM_APPLE = 339;
export const BLOCK_FIRE = 340;
export const ITEM_FLINT_AND_STEEL = 341;
export const BLOCK_FIRE_EAST = 342;
export const BLOCK_FIRE_WEST = 343;
export const BLOCK_FIRE_SOUTH = 344;
export const BLOCK_FIRE_NORTH = 345;
export const BLOCK_FIRE_CEIL = 346;
export const BLOCK_LAVA = 347;
export const BLOCK_LAVA_FLOW_1 = 348;
export const BLOCK_LAVA_FLOW_2 = 349;
export const BLOCK_LAVA_FLOW_3 = 350;
export const BLOCK_LAVA_FLOW_4 = 351;
export const BLOCK_LAVA_FLOW_5 = 352;
export const BLOCK_LAVA_FLOW_6 = 353;
export const BLOCK_LAVA_FLOW_7 = 354;
export const BLOCK_LAVA_FALL = 355;
export const ITEM_LAVA_BUCKET = 356;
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

const LAVA_IDS = [
  BLOCK_LAVA,
  BLOCK_LAVA_FLOW_1,
  BLOCK_LAVA_FLOW_2,
  BLOCK_LAVA_FLOW_3,
  BLOCK_LAVA_FLOW_4,
  BLOCK_LAVA_FLOW_5,
  BLOCK_LAVA_FLOW_6,
  BLOCK_LAVA_FLOW_7,
  BLOCK_LAVA_FALL,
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
  [BLOCK_OAK_SLAB]: {
    id: BLOCK_OAK_SLAB,
    solid: true,
    transparent: true,
    placeable: true,
    renderKind: "slab",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_SLAB_TOP]: {
    id: BLOCK_OAK_SLAB_TOP,
    solid: true,
    transparent: true,
    placeable: false,
    renderKind: "slab",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_OAK_SLAB,
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_STAIRS_SOUTH]: {
    id: BLOCK_OAK_STAIRS_SOUTH,
    solid: true,
    transparent: true,
    placeable: true,
    renderKind: "stair",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_STAIRS_NORTH]: {
    id: BLOCK_OAK_STAIRS_NORTH,
    solid: true,
    transparent: true,
    placeable: false,
    renderKind: "stair",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_OAK_STAIRS_SOUTH,
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_STAIRS_WEST]: {
    id: BLOCK_OAK_STAIRS_WEST,
    solid: true,
    transparent: true,
    placeable: false,
    renderKind: "stair",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_OAK_STAIRS_SOUTH,
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_STAIRS_EAST]: {
    id: BLOCK_OAK_STAIRS_EAST,
    solid: true,
    transparent: true,
    placeable: false,
    renderKind: "stair",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_OAK_STAIRS_SOUTH,
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_FENCE]: {
    id: BLOCK_OAK_FENCE,
    solid: true,
    transparent: true,
    placeable: true,
    renderKind: "fence",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_FENCE_GATE_Z]: {
    id: BLOCK_OAK_FENCE_GATE_Z,
    solid: true,
    transparent: true,
    placeable: true,
    renderKind: "gate",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_FENCE_GATE_X]: {
    id: BLOCK_OAK_FENCE_GATE_X,
    solid: true,
    transparent: true,
    placeable: false,
    renderKind: "gate",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_OAK_FENCE_GATE_Z,
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_FENCE_GATE_Z_OPEN]: {
    id: BLOCK_OAK_FENCE_GATE_Z_OPEN,
    solid: false,
    transparent: true,
    placeable: false,
    renderKind: "gate",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_OAK_FENCE_GATE_Z,
    atlasSlots: uniformSlots(11),
  },
  [BLOCK_OAK_FENCE_GATE_X_OPEN]: {
    id: BLOCK_OAK_FENCE_GATE_X_OPEN,
    solid: false,
    transparent: true,
    placeable: false,
    renderKind: "gate",
    breakTime: 3.0,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_OAK_FENCE_GATE_Z,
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
  [BLOCK_GRAVEL]: {
    id: BLOCK_GRAVEL,
    solid: true,
    transparent: false,
    placeable: true,
    breakTime: 0.9,
    preferredTool: "shovel",
    sound: "dirt",
    atlasSlots: uniformSlots(42),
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

for (const id of LAVA_IDS) {
  BLOCK_REGISTRY[id] = {
    id,
    solid: false,
    transparent: true,
    placeable: false,
    breakTime: 1.0,
    preferredTool: "none",
    sound: "stone",
    lightLevel: 12,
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

const CHEST_VARIANTS: readonly [id: number, frontFace: 0 | 1 | 4 | 5][] = [
  [BLOCK_CHEST_SOUTH, 4],
  [BLOCK_CHEST_NORTH, 5],
  [BLOCK_CHEST_WEST, 1],
  [BLOCK_CHEST_EAST, 0],
  [BLOCK_CHEST_SOUTH_OPEN, 4],
  [BLOCK_CHEST_NORTH_OPEN, 5],
  [BLOCK_CHEST_WEST_OPEN, 1],
  [BLOCK_CHEST_EAST_OPEN, 0],
];

for (const [id, frontFace] of CHEST_VARIANTS) {
  BLOCK_REGISTRY[id] = {
    id,
    solid: true,
    transparent: true,
    placeable: id === BLOCK_CHEST_SOUTH,
    renderKind: "chest",
    breakTime: 3.75,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_CHEST_SOUTH,
    atlasSlots: {
      top: 45,
      bottom: 44,
      sideX: 44,
      sideZ: 44,
      frontFace,
      frontSlot: 43,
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
for (const [baseId, isIron, botSlot, topSlot] of [
  [BLOCK_OAK_DOOR, false, 52, 53],
  [BLOCK_IRON_DOOR, true, 54, 55],
] as const) {
  for (let state = 0; state < 32; state++) {
    const id = baseId + state;
    const isTop = (state & 16) !== 0;
    const isOpen = (state & 8) !== 0;
    const texSlot = isTop ? topSlot : botSlot;
    BLOCK_REGISTRY[id] = {
      id,
      solid: !isOpen,
      transparent: true,
      placeable: state === 0,
      renderKind: "door",
      breakTime: isIron ? 7.5 : 4.5,
      preferredTool: isIron ? "pickaxe" : "axe",
      requiresTool: isIron,
      minToolTier: isIron ? 1 : undefined,
      sound: isIron ? "stone" : "wood",
      dropId: baseId,
      atlasSlots: uniformSlots(texSlot),
    };
  }
}

for (const [baseId, pressedId, texSlot, preferredTool, requiresTool, sound] of [
  [
    BLOCK_OAK_PRESSURE_PLATE,
    BLOCK_OAK_PRESSURE_PLATE_PRESSED,
    11,
    "axe",
    false,
    "wood",
  ],
  [
    BLOCK_STONE_PRESSURE_PLATE,
    BLOCK_STONE_PRESSURE_PLATE_PRESSED,
    3,
    "pickaxe",
    true,
    "stone",
  ],
  [
    BLOCK_IRON_PRESSURE_PLATE,
    BLOCK_IRON_PRESSURE_PLATE_PRESSED,
    25,
    "pickaxe",
    true,
    "stone",
  ],
  [
    BLOCK_GOLD_PRESSURE_PLATE,
    BLOCK_GOLD_PRESSURE_PLATE_PRESSED,
    26,
    "pickaxe",
    true,
    "stone",
  ],
] as const) {
  for (const [id, isPressed] of [
    [baseId, false],
    [pressedId, true],
  ] as const) {
    BLOCK_REGISTRY[id] = {
      id,
      solid: false,
      transparent: true,
      renderKind: "plate",
      placeable: !isPressed,
      breakTime: 0.75,
      preferredTool,
      requiresTool,
      minToolTier: requiresTool ? 1 : undefined,
      sound,
      dropId: baseId,
      atlasSlots: uniformSlots(texSlot),
    };
  }
}

for (const [baseId, texSlot, breakTime] of [
  [BLOCK_STONE_SLAB, 3, 7.5],
  [BLOCK_COBBLESTONE_SLAB, 10, 10.0],
] as const) {
  for (const offset of [0, 1] as const) {
    BLOCK_REGISTRY[baseId + offset] = {
      id: baseId + offset,
      solid: true,
      transparent: true,
      placeable: offset === 0,
      renderKind: "slab",
      breakTime,
      preferredTool: "pickaxe",
      requiresTool: true,
      minToolTier: 1,
      sound: "stone",
      dropId: baseId,
      atlasSlots: uniformSlots(texSlot),
    };
  }
}

for (const [baseId, texSlot, breakTime] of [
  [BLOCK_STONE_STAIRS_SOUTH, 3, 7.5],
  [BLOCK_COBBLESTONE_STAIRS_SOUTH, 10, 10.0],
] as const) {
  for (const offset of [0, 1, 2, 3] as const) {
    BLOCK_REGISTRY[baseId + offset] = {
      id: baseId + offset,
      solid: true,
      transparent: true,
      placeable: offset === 0,
      renderKind: "stair",
      breakTime,
      preferredTool: "pickaxe",
      requiresTool: true,
      minToolTier: 1,
      sound: "stone",
      dropId: baseId,
      atlasSlots: uniformSlots(texSlot),
    };
  }
}
for (const [baseId, texSlot, preferredTool, requiresTool, sound] of [
  [BLOCK_OAK_BUTTON, 11, "axe", false, "wood"],
  [BLOCK_STONE_BUTTON, 3, "pickaxe", true, "stone"],
] as const) {
  for (let state = 0; state < 12; state++) {
    const id = baseId + state;
    BLOCK_REGISTRY[id] = {
      id,
      solid: false,
      transparent: true,
      renderKind: "button",
      placeable: state === 0,
      breakTime: 0.5,
      preferredTool,
      requiresTool,
      minToolTier: requiresTool ? 1 : undefined,
      sound,
      dropId: baseId,
      atlasSlots: uniformSlots(texSlot),
    };
  }
}
for (const [baseId, isIron, texSlot] of [
  [BLOCK_OAK_TRAPDOOR, false, 56],
  [BLOCK_IRON_TRAPDOOR, true, 57],
] as const) {
  for (let state = 0; state < 16; state++) {
    BLOCK_REGISTRY[baseId + state] = {
      id: baseId + state,
      solid: true,
      transparent: true,
      renderKind: "trapdoor",
      placeable: state === 0,
      breakTime: isIron ? 7.5 : 4.5,
      preferredTool: isIron ? "pickaxe" : "axe",
      requiresTool: isIron,
      minToolTier: isIron ? 1 : undefined,
      sound: isIron ? "stone" : "wood",
      dropId: baseId,
      atlasSlots: uniformSlots(texSlot),
    };
  }
}
BLOCK_REGISTRY[BLOCK_IRON_BARS] = {
  id: BLOCK_IRON_BARS,
  solid: true,
  transparent: true,
  placeable: true,
  renderKind: "pane",
  breakTime: 7.5,
  preferredTool: "pickaxe",
  requiresTool: true,
  minToolTier: 1,
  sound: "stone",
  dropId: BLOCK_IRON_BARS,
  atlasSlots: uniformSlots(59),
};

for (const id of [
  BLOCK_LADDER_EAST,
  BLOCK_LADDER_WEST,
  BLOCK_LADDER_SOUTH,
  BLOCK_LADDER_NORTH,
] as const) {
  BLOCK_REGISTRY[id] = {
    id,
    solid: false,
    transparent: true,
    placeable: id === BLOCK_LADDER_EAST,
    renderKind: "ladder",
    breakTime: 0.6,
    preferredTool: "axe",
    sound: "wood",
    dropId: BLOCK_LADDER_EAST,
    atlasSlots: uniformSlots(58),
  };
}
for (const [id, texSlot, breakTime] of [
  [BLOCK_COBBLESTONE_WALL, 10, 10.0],
  [BLOCK_STONE_WALL, 3, 7.5],
] as const) {
  BLOCK_REGISTRY[id] = {
    id,
    solid: true,
    transparent: true,
    placeable: true,
    renderKind: "wall",
    breakTime,
    preferredTool: "pickaxe",
    requiresTool: true,
    minToolTier: 1,
    sound: "stone",
    dropId: id,
    atlasSlots: uniformSlots(texSlot),
  };
}
BLOCK_REGISTRY[BLOCK_SUGAR_CANE] = {
  id: BLOCK_SUGAR_CANE,
  solid: false,
  transparent: true,
  placeable: true,
  renderKind: "cross",
  breakTime: 0,
  preferredTool: "none",
  sound: "grass",
  dropId: BLOCK_SUGAR_CANE,
  atlasSlots: uniformSlots(60),
};
for (let bites = 0; bites <= 6; bites++) {
  const id = BLOCK_CAKE + bites;
  BLOCK_REGISTRY[id] = {
    id,
    solid: true,
    transparent: true,
    placeable: bites === 0,
    renderKind: "cake",
    breakTime: 0.5,
    preferredTool: "none",
    sound: "grass",
    dropId: 0,
    atlasSlots: {
      top: 61,
      bottom: 62,
      sideX: 63,
      sideZ: 63,
      frontFace: 1,
      frontSlot: bites > 0 ? 64 : 63,
    },
  };
}
for (let state = 0; state < 16; state++) {
  const id = BLOCK_LEVER + state;
  BLOCK_REGISTRY[id] = {
    id,
    solid: false,
    transparent: true,
    renderKind: "lever",
    placeable: state === 0,
    breakTime: 0.5,
    preferredTool: "none",
    sound: "stone",
    dropId: BLOCK_LEVER,
    atlasSlots: { top: 65, sideX: 14, sideZ: 14, bottom: 15 },
  };
}
BLOCK_REGISTRY[BLOCK_WOOL_WHITE] = {
  id: BLOCK_WOOL_WHITE,
  solid: true,
  transparent: false,
  placeable: true,
  breakTime: 1.2,
  preferredTool: "none",
  sound: "grass",
  dropId: BLOCK_WOOL_WHITE,
  atlasSlots: uniformSlots(66),
};
for (let state = 0; state < 8; state++) {
  BLOCK_REGISTRY[BLOCK_BED + state] = {
    id: BLOCK_BED + state,
    solid: true,
    transparent: true,
    renderKind: "bed",
    placeable: state === 0,
    breakTime: 0.3,
    preferredTool: "none",
    sound: "wood",
    dropId: BLOCK_BED,
    atlasSlots: uniformSlots(66),
  };
}
for (let stage = 0; stage <= 3; stage++) {
  const id = BLOCK_CARROT_0 + stage;
  BLOCK_REGISTRY[id] = {
    id,
    solid: false,
    transparent: true,
    placeable: false,
    renderKind: "crop",
    breakTime: 0,
    preferredTool: "none",
    sound: "grass",
    dropId: ITEM_CARROT,
    atlasSlots: uniformSlots(67 + stage),
  };
}
for (const id of [
  BLOCK_FIRE,
  BLOCK_FIRE_EAST,
  BLOCK_FIRE_WEST,
  BLOCK_FIRE_SOUTH,
  BLOCK_FIRE_NORTH,
  BLOCK_FIRE_CEIL,
] as const) {
  BLOCK_REGISTRY[id] = {
    id,
    solid: false,
    transparent: true,
    placeable: false,
    breakTime: 0,
    preferredTool: "none",
    sound: "grass",
    dropId: 0,
    lightLevel: 15,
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
  [ITEM_LAVA_BUCKET]: { id: ITEM_LAVA_BUCKET, maxStack: 1 },
  [ITEM_LEATHER_HELMET]: {
    id: ITEM_LEATHER_HELMET,
    maxStack: 1,
    armor: { slot: "helmet", defensePercent: 3, armorPoints: 1 },
  },
  [ITEM_LEATHER_CHESTPLATE]: {
    id: ITEM_LEATHER_CHESTPLATE,
    maxStack: 1,
    armor: { slot: "chestplate", defensePercent: 7, armorPoints: 3 },
  },
  [ITEM_LEATHER_LEGGINGS]: {
    id: ITEM_LEATHER_LEGGINGS,
    maxStack: 1,
    armor: { slot: "leggings", defensePercent: 5, armorPoints: 2 },
  },
  [ITEM_LEATHER_BOOTS]: {
    id: ITEM_LEATHER_BOOTS,
    maxStack: 1,
    armor: { slot: "boots", defensePercent: 3, armorPoints: 1 },
  },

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
  [ITEM_PORK]: { id: ITEM_PORK, maxStack: 16 },
  [ITEM_COOKED_PORK]: { id: ITEM_COOKED_PORK, maxStack: 16 },
  [ITEM_LEATHER]: { id: ITEM_LEATHER, maxStack: 64 },
  [ITEM_BEEF]: { id: ITEM_BEEF, maxStack: 16 },
  [ITEM_COOKED_BEEF]: { id: ITEM_COOKED_BEEF, maxStack: 16 },
  [ITEM_FEATHER]: { id: ITEM_FEATHER, maxStack: 64 },
  [ITEM_RAW_CHICKEN]: { id: ITEM_RAW_CHICKEN, maxStack: 16 },
  [ITEM_COOKED_CHICKEN]: { id: ITEM_COOKED_CHICKEN, maxStack: 16 },
  [ITEM_FLINT]: { id: ITEM_FLINT, maxStack: 64 },
  [ITEM_EGG]: { id: ITEM_EGG, maxStack: 16 },
  [ITEM_SUGAR]: { id: ITEM_SUGAR, maxStack: 64 },
  [ITEM_MILK_BUCKET]: { id: ITEM_MILK_BUCKET, maxStack: 1 },
  [ITEM_BOW]: { id: ITEM_BOW, maxStack: 1 },
  [ITEM_ARROW]: { id: ITEM_ARROW, maxStack: 64 },
  [ITEM_SHEARS]: { id: ITEM_SHEARS, maxStack: 1 },
  [ITEM_FLINT_AND_STEEL]: { id: ITEM_FLINT_AND_STEEL, maxStack: 1 },
  [ITEM_CARROT]: { id: ITEM_CARROT, maxStack: 64 },
  [ITEM_GOLD_NUGGET]: { id: ITEM_GOLD_NUGGET, maxStack: 64 },
  [ITEM_GOLD_CARROT]: { id: ITEM_GOLD_CARROT, maxStack: 64 },
  [ITEM_APPLE]: { id: ITEM_APPLE, maxStack: 64 },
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
export function isCarrotBlock(blockType: number): boolean {
  return blockType >= BLOCK_CARROT_0 && blockType <= BLOCK_CARROT_3;
}

export function getCarrotStage(blockType: number): number {
  return isCarrotBlock(blockType) ? blockType - BLOCK_CARROT_0 : -1;
}

export function isPlantBlock(blockType: number): boolean {
  return (
    (blockType >= BLOCK_ROSE && blockType <= BLOCK_WHEAT_7) ||
    blockType === BLOCK_SUGAR_CANE ||
    isCarrotBlock(blockType)
  );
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

export function isSlabBlock(blockType: number): boolean {
  return (
    blockType === BLOCK_OAK_SLAB ||
    blockType === BLOCK_OAK_SLAB_TOP ||
    (blockType >= BLOCK_STONE_SLAB && blockType <= BLOCK_COBBLESTONE_SLAB_TOP)
  );
}

export function isTopSlabBlock(blockType: number): boolean {
  return (
    blockType === BLOCK_OAK_SLAB_TOP ||
    blockType === BLOCK_STONE_SLAB_TOP ||
    blockType === BLOCK_COBBLESTONE_SLAB_TOP
  );
}

export function getSlabBaseId(blockType: number): number {
  return isTopSlabBlock(blockType) ? blockType - 1 : blockType;
}

export function getSlabFullBlockId(blockType: number): number {
  const base = getSlabBaseId(blockType);
  if (base === BLOCK_STONE_SLAB) return BLOCK_STONE;
  if (base === BLOCK_COBBLESTONE_SLAB) return BLOCK_COBBLESTONE;
  return BLOCK_OAK_PLANKS;
}

export function isStairBlock(blockType: number): boolean {
  return (
    (blockType >= BLOCK_OAK_STAIRS_SOUTH &&
      blockType <= BLOCK_OAK_STAIRS_EAST) ||
    (blockType >= BLOCK_STONE_STAIRS_SOUTH &&
      blockType <= BLOCK_COBBLESTONE_STAIRS_EAST)
  );
}

export function getStairBaseId(blockType: number): number {
  if (
    blockType >= BLOCK_STONE_STAIRS_SOUTH &&
    blockType <= BLOCK_STONE_STAIRS_EAST
  ) {
    return BLOCK_STONE_STAIRS_SOUTH;
  }
  if (
    blockType >= BLOCK_COBBLESTONE_STAIRS_SOUTH &&
    blockType <= BLOCK_COBBLESTONE_STAIRS_EAST
  ) {
    return BLOCK_COBBLESTONE_STAIRS_SOUTH;
  }
  return BLOCK_OAK_STAIRS_SOUTH;
}

// 0:S, 1:N, 2:W, 3:E, -1:не ступеньки
export function getStairFacing(blockType: number): number {
  if (!isStairBlock(blockType)) return -1;
  return blockType - getStairBaseId(blockType);
}

export function isFenceBlock(blockType: number): boolean {
  return blockType === BLOCK_OAK_FENCE;
}

export function isFenceGateBlock(blockType: number): boolean {
  return (
    blockType >= BLOCK_OAK_FENCE_GATE_Z &&
    blockType <= BLOCK_OAK_FENCE_GATE_X_OPEN
  );
}

export function isOpenFenceGate(blockType: number): boolean {
  return (
    blockType === BLOCK_OAK_FENCE_GATE_Z_OPEN ||
    blockType === BLOCK_OAK_FENCE_GATE_X_OPEN
  );
}

export function toggleFenceGate(blockType: number): number {
  if (blockType === BLOCK_OAK_FENCE_GATE_Z) return BLOCK_OAK_FENCE_GATE_Z_OPEN;
  if (blockType === BLOCK_OAK_FENCE_GATE_Z_OPEN) return BLOCK_OAK_FENCE_GATE_Z;
  if (blockType === BLOCK_OAK_FENCE_GATE_X) return BLOCK_OAK_FENCE_GATE_X_OPEN;
  if (blockType === BLOCK_OAK_FENCE_GATE_X_OPEN) return BLOCK_OAK_FENCE_GATE_X;
  return blockType;
}

export function isWoodDecoBlock(blockType: number): boolean {
  return (
    isSlabBlock(blockType) ||
    isStairBlock(blockType) ||
    isFenceBlock(blockType) ||
    isFenceGateBlock(blockType)
  );
}

export function isChestBlock(blockType: number): boolean {
  return blockType >= BLOCK_CHEST_SOUTH && blockType <= BLOCK_CHEST_EAST_OPEN;
}

export function isOpenChestBlock(blockType: number): boolean {
  return (
    blockType >= BLOCK_CHEST_SOUTH_OPEN && blockType <= BLOCK_CHEST_EAST_OPEN
  );
}

export function getChestOpenVariant(blockType: number, open: boolean): number {
  if (blockType >= BLOCK_CHEST_SOUTH && blockType <= BLOCK_CHEST_EAST) {
    return open ? blockType + 4 : blockType;
  }
  if (
    blockType >= BLOCK_CHEST_SOUTH_OPEN &&
    blockType <= BLOCK_CHEST_EAST_OPEN
  ) {
    return open ? blockType : blockType - 4;
  }
  return blockType;
}

export type DoorFacing = 0 | 1 | 2 | 3; // 0:S(+Z), 1:N(-Z), 2:W(-X), 3:E(+X)

export interface DoorState {
  isIron: boolean;
  facing: DoorFacing;
  hingeRight: boolean;
  open: boolean;
  isTop: boolean;
}

export function isOakDoor(blockType: number): boolean {
  return blockType >= BLOCK_OAK_DOOR && blockType < BLOCK_OAK_DOOR + 32;
}

export function isIronDoor(blockType: number): boolean {
  return blockType >= BLOCK_IRON_DOOR && blockType < BLOCK_IRON_DOOR + 32;
}

export function isDoorBlock(blockType: number): boolean {
  return isOakDoor(blockType) || isIronDoor(blockType);
}

export function getDoorState(blockType: number): DoorState | null {
  if (!isDoorBlock(blockType)) return null;
  const isIron = isIronDoor(blockType);
  const state = blockType - (isIron ? BLOCK_IRON_DOOR : BLOCK_OAK_DOOR);
  return {
    isIron,
    facing: (state & 3) as DoorFacing,
    hingeRight: (state & 4) !== 0,
    open: (state & 8) !== 0,
    isTop: (state & 16) !== 0,
  };
}

export function encodeDoorState(s: DoorState): number {
  const base = s.isIron ? BLOCK_IRON_DOOR : BLOCK_OAK_DOOR;
  return (
    base +
    (s.facing & 3) +
    (s.hingeRight ? 4 : 0) +
    (s.open ? 8 : 0) +
    (s.isTop ? 16 : 0)
  );
}

export function isOpenDoor(blockType: number): boolean {
  const st = getDoorState(blockType);
  return st ? st.open : false;
}

export function toggleDoorState(blockType: number): number {
  const st = getDoorState(blockType);
  if (!st || st.isIron) return blockType;
  return encodeDoorState({ ...st, open: !st.open });
}

// Смещение «вправо», если смотреть на лицо двери со стороны игрока
export function getDoorRightVec(facing: DoorFacing): readonly [number, number] {
  if (facing === 0) return [1, 0]; // SOUTH (+Z) -> смотрит на -Z, право = +X
  if (facing === 1) return [-1, 0]; // NORTH (-Z) -> смотрит на +Z, право = -X
  if (facing === 2) return [0, 1]; // WEST (-X) -> смотрит на +X, право = +Z
  return [0, -1]; // EAST (+X) -> смотрит на -X, право = -Z
}

// Смещение к соседней парной створке двойной двери
export function getDoorPairOffset(s: DoorState): readonly [number, number] {
  const [rx, rz] = getDoorRightVec(s.facing);
  return s.hingeRight ? [-rx, -rz] : [rx, rz];
}

// Локальный AABB тонкой створки двери (3/16 блока)
export function getDoorBox(
  blockType: number,
  blockSize: number,
): {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
} {
  const h = blockSize / 2;
  const t = (3 * blockSize) / 16;
  const st = getDoorState(blockType);
  if (!st) return { x0: -h, x1: h, y0: -h, y1: h, z0: -h, z1: h };

  if (!st.open) {
    if (st.facing === 0)
      return { x0: -h, x1: h, y0: -h, y1: h, z0: h - t, z1: h };
    if (st.facing === 1)
      return { x0: -h, x1: h, y0: -h, y1: h, z0: -h, z1: -h + t };
    if (st.facing === 2)
      return { x0: -h, x1: -h + t, y0: -h, y1: h, z0: -h, z1: h };
    return { x0: h - t, x1: h, y0: -h, y1: h, z0: -h, z1: h };
  }

  // Открыта на 90° вокруг своей петли (hinge)
  if (st.facing === 0) {
    return st.hingeRight
      ? { x0: h - t, x1: h, y0: -h, y1: h, z0: -h, z1: h }
      : { x0: -h, x1: -h + t, y0: -h, y1: h, z0: -h, z1: h };
  }
  if (st.facing === 1) {
    return st.hingeRight
      ? { x0: -h, x1: -h + t, y0: -h, y1: h, z0: -h, z1: h }
      : { x0: h - t, x1: h, y0: -h, y1: h, z0: -h, z1: h };
  }
  if (st.facing === 2) {
    return st.hingeRight
      ? { x0: -h, x1: h, y0: -h, y1: h, z0: h - t, z1: h }
      : { x0: -h, x1: h, y0: -h, y1: h, z0: -h, z1: -h + t };
  }
  return st.hingeRight
    ? { x0: -h, x1: h, y0: -h, y1: h, z0: -h, z1: -h + t }
    : { x0: -h, x1: h, y0: -h, y1: h, z0: h - t, z1: h };
}
export function isPressurePlateBlock(blockType: number): boolean {
  return (
    blockType >= BLOCK_OAK_PRESSURE_PLATE &&
    blockType <= BLOCK_GOLD_PRESSURE_PLATE_PRESSED
  );
}

export function isPressedPressurePlate(blockType: number): boolean {
  return isPressurePlateBlock(blockType) && (blockType & 1) === 1;
}

export function getPressurePlateBaseId(blockType: number): number {
  if (!isPressurePlateBlock(blockType)) return blockType;
  return isPressedPressurePlate(blockType) ? blockType - 1 : blockType;
}

export function getPressurePlateVariant(
  blockType: number,
  pressed: boolean,
): number {
  if (!isPressurePlateBlock(blockType)) return blockType;
  const base = getPressurePlateBaseId(blockType);
  return pressed ? base + 1 : base;
}
export function isOakButton(blockType: number): boolean {
  return blockType >= BLOCK_OAK_BUTTON && blockType < BLOCK_OAK_BUTTON + 12;
}

export function isStoneButton(blockType: number): boolean {
  return blockType >= BLOCK_STONE_BUTTON && blockType < BLOCK_STONE_BUTTON + 12;
}

export function isButtonBlock(blockType: number): boolean {
  return isOakButton(blockType) || isStoneButton(blockType);
}

export function getButtonBaseId(blockType: number): number {
  if (isOakButton(blockType)) return BLOCK_OAK_BUTTON;
  if (isStoneButton(blockType)) return BLOCK_STONE_BUTTON;
  return blockType;
}

export function getButtonFace(blockType: number): number {
  if (!isButtonBlock(blockType)) return 4;
  return (blockType - getButtonBaseId(blockType)) % 6;
}

export function isButtonPressed(blockType: number): boolean {
  if (!isButtonBlock(blockType)) return false;
  return blockType - getButtonBaseId(blockType) >= 6;
}

export function encodeButtonState(
  baseId: number,
  face: number,
  pressed: boolean,
): number {
  return baseId + (face % 6) + (pressed ? 6 : 0);
}

export function getButtonSupportOffset(
  face: number,
): readonly [number, number, number] {
  if (face === 0) return [-1, 0, 0];
  if (face === 1) return [1, 0, 0];
  if (face === 2) return [0, -1, 0];
  if (face === 3) return [0, 1, 0];
  if (face === 4) return [0, 0, -1];
  return [0, 0, 1];
}

export function getButtonBox(
  blockType: number,
  blockSize: number,
): {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
} {
  const h = blockSize / 2;
  const p = blockSize / 16;
  const face = getButtonFace(blockType);
  const d = (isButtonPressed(blockType) ? 1 : 2) * p;

  if (face === 0)
    return { x0: -h, x1: -h + d, y0: -2 * p, y1: 2 * p, z0: -3 * p, z1: 3 * p };
  if (face === 1)
    return { x0: h - d, x1: h, y0: -2 * p, y1: 2 * p, z0: -3 * p, z1: 3 * p };
  if (face === 2)
    return { x0: -3 * p, x1: 3 * p, y0: -h, y1: -h + d, z0: -2 * p, z1: 2 * p };
  if (face === 3)
    return { x0: -3 * p, x1: 3 * p, y0: h - d, y1: h, z0: -2 * p, z1: 2 * p };
  if (face === 4)
    return { x0: -3 * p, x1: 3 * p, y0: -2 * p, y1: 2 * p, z0: -h, z1: -h + d };
  return { x0: -3 * p, x1: 3 * p, y0: -2 * p, y1: 2 * p, z0: h - d, z1: h };
}
export interface TrapdoorState {
  isIron: boolean;
  facing: DoorFacing;
  isTop: boolean;
  open: boolean;
}

export function isOakTrapdoor(blockType: number): boolean {
  return blockType >= BLOCK_OAK_TRAPDOOR && blockType < BLOCK_OAK_TRAPDOOR + 16;
}

export function isIronTrapdoor(blockType: number): boolean {
  return (
    blockType >= BLOCK_IRON_TRAPDOOR && blockType < BLOCK_IRON_TRAPDOOR + 16
  );
}

export function isTrapdoorBlock(blockType: number): boolean {
  return isOakTrapdoor(blockType) || isIronTrapdoor(blockType);
}

export function getTrapdoorState(blockType: number): TrapdoorState | null {
  if (!isTrapdoorBlock(blockType)) return null;
  const isIron = isIronTrapdoor(blockType);
  const state = blockType - (isIron ? BLOCK_IRON_TRAPDOOR : BLOCK_OAK_TRAPDOOR);
  return {
    isIron,
    facing: (state & 3) as DoorFacing,
    isTop: (state & 4) !== 0,
    open: (state & 8) !== 0,
  };
}

export function encodeTrapdoorState(s: TrapdoorState): number {
  const base = s.isIron ? BLOCK_IRON_TRAPDOOR : BLOCK_OAK_TRAPDOOR;
  return base + (s.facing & 3) + (s.isTop ? 4 : 0) + (s.open ? 8 : 0);
}

export function isOpenTrapdoor(blockType: number): boolean {
  const st = getTrapdoorState(blockType);
  return st ? st.open : false;
}

export function getTrapdoorBox(
  blockType: number,
  blockSize: number,
): {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
} {
  const h = blockSize / 2;
  const t = (3 * blockSize) / 16;
  const st = getTrapdoorState(blockType);
  if (!st) return { x0: -h, x1: h, y0: -h, y1: -h + t, z0: -h, z1: h };

  if (!st.open) {
    return st.isTop
      ? { x0: -h, x1: h, y0: h - t, y1: h, z0: -h, z1: h }
      : { x0: -h, x1: h, y0: -h, y1: -h + t, z0: -h, z1: h };
  }

  if (st.facing === 0)
    return { x0: -h, x1: h, y0: -h, y1: h, z0: h - t, z1: h };
  if (st.facing === 1)
    return { x0: -h, x1: h, y0: -h, y1: h, z0: -h, z1: -h + t };
  if (st.facing === 2)
    return { x0: -h, x1: -h + t, y0: -h, y1: h, z0: -h, z1: h };

  return { x0: h - t, x1: h, y0: -h, y1: h, z0: -h, z1: h };
}
export function isLadderBlock(blockType: number): boolean {
  return blockType >= BLOCK_LADDER_EAST && blockType <= BLOCK_LADDER_NORTH;
}

export function getLadderBox(
  blockType: number,
  blockSize: number,
): {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
} {
  const h = blockSize / 2;
  const t = (2 * blockSize) / 16;
  if (blockType === BLOCK_LADDER_EAST)
    return { x0: -h, x1: -h + t, y0: -h, y1: h, z0: -h, z1: h };
  if (blockType === BLOCK_LADDER_WEST)
    return { x0: h - t, x1: h, y0: -h, y1: h, z0: -h, z1: h };
  if (blockType === BLOCK_LADDER_SOUTH)
    return { x0: -h, x1: h, y0: -h, y1: h, z0: -h, z1: -h + t };
  return { x0: -h, x1: h, y0: -h, y1: h, z0: h - t, z1: h };
}
export function isWallBlock(blockType: number): boolean {
  return blockType === BLOCK_COBBLESTONE_WALL || blockType === BLOCK_STONE_WALL;
}
export function isSugarCaneBlock(blockType: number): boolean {
  return blockType === BLOCK_SUGAR_CANE;
}
export function isCakeBlock(blockType: number): boolean {
  return blockType >= BLOCK_CAKE && blockType <= BLOCK_CAKE_6;
}

export function getCakeBites(blockType: number): number {
  return isCakeBlock(blockType) ? blockType - BLOCK_CAKE : 0;
}
export function isLeverBlock(blockType: number): boolean {
  return blockType >= BLOCK_LEVER && blockType < BLOCK_LEVER + 16;
}

export function getLeverFace(blockType: number): number {
  if (!isLeverBlock(blockType)) return 2;
  return (blockType - BLOCK_LEVER) % 8;
}

export function isLeverPowered(blockType: number): boolean {
  if (!isLeverBlock(blockType)) return false;
  return blockType - BLOCK_LEVER >= 8;
}

export function encodeLeverState(face: number, powered: boolean): number {
  return BLOCK_LEVER + (face % 8) + (powered ? 8 : 0);
}

export function getLeverSupportOffset(
  face: number,
): readonly [number, number, number] {
  if (face === 6) return [0, -1, 0];
  if (face === 7) return [0, 1, 0];
  return getButtonSupportOffset(face);
}

export function getLeverBox(
  blockType: number,
  blockSize: number,
): {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
} {
  const h = blockSize / 2;
  const p = blockSize / 16;
  const face = getLeverFace(blockType);
  const reach = 8.5 * p;

  if (face === 0)
    return {
      x0: -h,
      x1: -h + reach,
      y0: -4 * p,
      y1: 4 * p,
      z0: -3 * p,
      z1: 3 * p,
    };
  if (face === 1)
    return {
      x0: h - reach,
      x1: h,
      y0: -4 * p,
      y1: 4 * p,
      z0: -3 * p,
      z1: 3 * p,
    };
  if (face === 2)
    return {
      x0: -3 * p,
      x1: 3 * p,
      y0: -h,
      y1: -h + reach,
      z0: -4 * p,
      z1: 4 * p,
    };
  if (face === 3)
    return {
      x0: -3 * p,
      x1: 3 * p,
      y0: h - reach,
      y1: h,
      z0: -4 * p,
      z1: 4 * p,
    };
  if (face === 4)
    return {
      x0: -3 * p,
      x1: 3 * p,
      y0: -4 * p,
      y1: 4 * p,
      z0: -h,
      z1: -h + reach,
    };
  if (face === 5)
    return {
      x0: -3 * p,
      x1: 3 * p,
      y0: -4 * p,
      y1: 4 * p,
      z0: h - reach,
      z1: h,
    };
  if (face === 6)
    return {
      x0: -4 * p,
      x1: 4 * p,
      y0: -h,
      y1: -h + reach,
      z0: -3 * p,
      z1: 3 * p,
    };
  return { x0: -4 * p, x1: 4 * p, y0: h - reach, y1: h, z0: -3 * p, z1: 3 * p };
}
export interface BedState {
  facing: DoorFacing; // 0:S(+Z), 1:N(-Z), 2:W(-X), 3:E(+X) — направление от изножья к изголовью
  isHead: boolean;
}

export function isBedBlock(blockType: number): boolean {
  return blockType >= BLOCK_BED && blockType < BLOCK_BED + 8;
}

export function getBedState(blockType: number): BedState | null {
  if (!isBedBlock(blockType)) return null;
  const state = blockType - BLOCK_BED;
  return {
    facing: (state & 3) as DoorFacing,
    isHead: (state & 4) !== 0,
  };
}

export function encodeBedState(s: BedState): number {
  return BLOCK_BED + (s.facing & 3) + (s.isHead ? 4 : 0);
}

// Смещение от одной половины кровати к другой
export function getBedOtherHalfOffset(s: BedState): readonly [number, number] {
  const dx = s.facing === 3 ? 1 : s.facing === 2 ? -1 : 0;
  const dz = s.facing === 0 ? 1 : s.facing === 1 ? -1 : 0;
  return s.isHead ? [-dx, -dz] : [dx, dz];
}
export function isLavaBlock(blockType: number): boolean {
  return blockType >= BLOCK_LAVA && blockType <= BLOCK_LAVA_FALL;
}

export function getLavaSurfaceRatio(blockType: number): number {
  if (blockType === BLOCK_LAVA) return 0.875;
  if (blockType === BLOCK_LAVA_FALL) return 1.0;
  if (blockType >= BLOCK_LAVA_FLOW_1 && blockType <= BLOCK_LAVA_FLOW_7) {
    const level = blockType - BLOCK_LAVA;
    return Math.max(0.14, 0.875 - level * 0.18);
  }
  return 0.875;
}

export function isFireBlock(blockType: number): boolean {
  return (
    blockType === BLOCK_FIRE ||
    (blockType >= BLOCK_FIRE_EAST && blockType <= BLOCK_FIRE_CEIL)
  );
}
