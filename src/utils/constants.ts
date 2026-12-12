// src/utils/constants.ts

// Определяем, зашел ли пользователь с телефона/планшета
export const IS_MOBILE =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent,
  );

export const BLOCK_SIZE = 1.5;
export const MAP_SIZE = 5000;
export const CHUNK_SIZE = 10;

// Дальность прорисовки динамическая: 15 для ПК, 6 для мобилок.
export const RENDER_DISTANCE = IS_MOBILE ? 6 : 15;

export const WORLD_CHUNKS_AXIS = MAP_SIZE / CHUNK_SIZE;
export const SPAWN_RADIUS_CHUNKS = RENDER_DISTANCE;
export const INITIAL_SPAWN_CHUNKS_COUNT = Math.pow(
  SPAWN_RADIUS_CHUNKS * 2 + 1,
  2,
);

export const FOG_END = RENDER_DISTANCE * CHUNK_SIZE * BLOCK_SIZE;
export const FOG_START = Math.floor(FOG_END * 0.6);
export const MAX_VISIBLE_DISTANCE = FOG_END + 5;

export const WATER_LEVEL = 4;
export const STONE_DEPTH = 30;

// Реэкспорт ID и хелперов из единого реестра
export {
  BLOCK_AIR,
  BLOCK_GRASS,
  BLOCK_DIRT,
  BLOCK_STONE,
  BLOCK_OAK_LOG,
  BLOCK_OAK_LEAVES,
  BLOCK_COBBLESTONE,
  BLOCK_COAL_ORE,
  BLOCK_IRON_ORE,
  BLOCK_OAK_PLANKS,
  BLOCK_SAND,
  BLOCK_TORCH,
  BLOCK_TORCH_EAST,
  BLOCK_TORCH_WEST,
  BLOCK_TORCH_SOUTH,
  BLOCK_TORCH_NORTH,
  BLOCK_CRAFTING_TABLE,
  BLOCK_WATER,
  BLOCK_WATER_FLOW_1,
  BLOCK_WATER_FLOW_2,
  BLOCK_WATER_FLOW_3,
  BLOCK_WATER_FLOW_4,
  BLOCK_WATER_FLOW_5,
  BLOCK_WATER_FLOW_6,
  BLOCK_WATER_FLOW_7,
  BLOCK_WATER_FALL,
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
  BLOCK_FURNACE_NORTH,
  BLOCK_FURNACE_WEST,
  BLOCK_FURNACE_EAST,
  BLOCK_FURNACE_ON_SOUTH,
  BLOCK_FURNACE_ON_NORTH,
  BLOCK_FURNACE_ON_WEST,
  BLOCK_FURNACE_ON_EAST,
  BLOCK_GOLD_ORE,
  BLOCK_DIAMOND_ORE,
  ITEM_IRON_INGOT,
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
  ITEM_IRON_PICKAXE,
  ITEM_IRON_AXE,
  ITEM_IRON_SHOVEL,
  ITEM_IRON_SWORD,
  ITEM_IRON_HOE,
  isFurnaceBlock,
  isFurnaceLit,
  getFurnaceLitVariant,
  getBlockLightLevel,
  isTorchBlock,
  isWaterBlock,
  getWaterSurfaceRatio,
  isPlaceableItem,
  isToolItem,
  getMaxStackSize,
  getBlockBreakTime,
  getMiningSpeedMultiplier,
} from "../registry/gameRegistry";
