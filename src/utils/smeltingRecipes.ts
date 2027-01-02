import {
  BLOCK_COBBLESTONE,
  BLOCK_CRAFTING_TABLE,
  BLOCK_DIAMOND_ORE,
  BLOCK_GOLD_ORE,
  BLOCK_IRON_ORE,
  BLOCK_OAK_LOG,
  BLOCK_OAK_PLANKS,
  BLOCK_STONE,
  ITEM_COAL,
  ITEM_DIAMOND,
  ITEM_GOLD_INGOT,
  ITEM_IRON_INGOT,
  ITEM_STICK,
  ITEM_WOODEN_AXE,
  ITEM_WOODEN_HOE,
  ITEM_WOODEN_PICKAXE,
  ITEM_WOODEN_SHOVEL,
  ITEM_WOODEN_SWORD,
  BLOCK_SAND,
  BLOCK_GLASS,
  ITEM_PORK,
  ITEM_COOKED_PORK,
  ITEM_BEEF,
  ITEM_COOKED_BEEF,
  ITEM_RAW_CHICKEN,
  ITEM_COOKED_CHICKEN,
  ITEM_LAVA_BUCKET,
} from "./constants";
// Время переплавки одного предмета (10 сек.)
export const SMELT_TIME_SECONDS = 10;

// Таблица переплавки: что плавим -> что получаем
export const SMELTING_RECIPES: Record<number, number> = {
  [BLOCK_COBBLESTONE]: BLOCK_STONE,
  [BLOCK_OAK_LOG]: ITEM_COAL,
  [BLOCK_IRON_ORE]: ITEM_IRON_INGOT,
  [BLOCK_GOLD_ORE]: ITEM_GOLD_INGOT,
  [BLOCK_DIAMOND_ORE]: ITEM_DIAMOND,
  [BLOCK_SAND]: BLOCK_GLASS,
  [ITEM_PORK]: ITEM_COOKED_PORK,
  [ITEM_BEEF]: ITEM_COOKED_BEEF,
  [ITEM_RAW_CHICKEN]: ITEM_COOKED_CHICKEN,
};

// Таблица топлива: предмет -> длительность горения в секундах
export const FUEL_BURN_TIMES: Record<number, number> = {
  [ITEM_LAVA_BUCKET]: 160, // в 2 раза дольше угля (16 предметов)
  [ITEM_COAL]: 80, // 8 предметов
  [BLOCK_OAK_LOG]: 30, // 3 предмета
  [BLOCK_OAK_PLANKS]: 15, // 1.5 предмета
  [BLOCK_CRAFTING_TABLE]: 15,
  [ITEM_WOODEN_PICKAXE]: 10, // 1 предмет
  [ITEM_WOODEN_AXE]: 10,
  [ITEM_WOODEN_SHOVEL]: 10,
  [ITEM_WOODEN_SWORD]: 10,
  [ITEM_WOODEN_HOE]: 10,
  [ITEM_STICK]: 5, // 0.5 предмета
};

export function getSmeltResult(inputItemId: number): number | null {
  return SMELTING_RECIPES[inputItemId] ?? null;
}

export function getFuelBurnTime(fuelItemId: number): number {
  return FUEL_BURN_TIMES[fuelItemId] ?? 0;
}

export function isSmeltable(itemId: number): boolean {
  return SMELTING_RECIPES[itemId] !== undefined;
}

export function isFuel(itemId: number): boolean {
  return (FUEL_BURN_TIMES[itemId] ?? 0) > 0;
}
