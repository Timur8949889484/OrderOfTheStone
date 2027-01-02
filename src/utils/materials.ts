import * as THREE from "three";
import { setIronBarsMask } from "./chunkWorkerManager";
import {
  atlasArrayTexture,
  commitArrayTexture,
  writeArrayTextureLayer,
} from "./arrayTexture";
import {
  BLOCK_SIZE,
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
  BLOCK_CRAFTING_TABLE,
  BLOCK_WATER,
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
  isTorchBlock,
  isWaterBlock,
  isPlaceableItem,
  FOG_START,
  FOG_END,
  BLOCK_FURNACE,
  isFurnaceBlock,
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
  BLOCK_IRON_BLOCK,
  BLOCK_GOLD_BLOCK,
  BLOCK_DIAMOND_BLOCK,
  ITEM_BUCKET,
  ITEM_WATER_BUCKET,
  BLOCK_LAVA,
  ITEM_LAVA_BUCKET,
  isLavaBlock,
  ITEM_LEATHER_HELMET,
  ITEM_LEATHER_CHESTPLATE,
  ITEM_LEATHER_LEGGINGS,
  ITEM_LEATHER_BOOTS,
  ITEM_IRON_BOOTS,
  ITEM_IRON_CHESTPLATE,
  ITEM_IRON_HELMET,
  ITEM_IRON_LEGGINGS,
  ITEM_GOLDEN_BOOTS,
  ITEM_GOLDEN_CHESTPLATE,
  ITEM_GOLDEN_HELMET,
  ITEM_GOLDEN_LEGGINGS,
  ITEM_DIAMOND_BOOTS,
  ITEM_DIAMOND_CHESTPLATE,
  ITEM_DIAMOND_HELMET,
  ITEM_DIAMOND_LEGGINGS,
  BLOCK_FARMLAND,
  BLOCK_FARMLAND_MOIST,
  BLOCK_ROSE,
  BLOCK_SHORT_GRASS,
  BLOCK_TALL_GRASS,
  BLOCK_WHEAT_0,
  BLOCK_WHEAT_1,
  BLOCK_WHEAT_2,
  BLOCK_WHEAT_3,
  BLOCK_WHEAT_4,
  BLOCK_WHEAT_5,
  BLOCK_WHEAT_6,
  BLOCK_WHEAT_7,
  ITEM_WHEAT_SEEDS,
  ITEM_WHEAT,
  ITEM_BREAD,
  ITEM_PORK,
  ITEM_COOKED_PORK,
  ITEM_LEATHER,
  ITEM_BEEF,
  ITEM_COOKED_BEEF,
  ITEM_FEATHER,
  ITEM_RAW_CHICKEN,
  ITEM_COOKED_CHICKEN,
  ITEM_FLINT,
  isPlantBlock,
  BLOCK_GLASS,
  BLOCK_GLASS_PANE,
  BLOCK_GRAVEL,
  BLOCK_OAK_SLAB,
  BLOCK_OAK_STAIRS_SOUTH,
  BLOCK_OAK_FENCE,
  BLOCK_OAK_FENCE_GATE_Z,
  BLOCK_CHEST_SOUTH,
  BLOCK_OAK_DOOR,
  BLOCK_IRON_DOOR,
  isChestBlock,
  isDoorBlock,
  isOakDoor,
  isIronDoor,
  BLOCK_OAK_PRESSURE_PLATE,
  BLOCK_STONE_PRESSURE_PLATE,
  BLOCK_IRON_PRESSURE_PLATE,
  BLOCK_GOLD_PRESSURE_PLATE,
  isPressurePlateBlock,
  getPressurePlateBaseId,
  BLOCK_STONE_SLAB,
  BLOCK_COBBLESTONE_SLAB,
  BLOCK_STONE_STAIRS_SOUTH,
  BLOCK_COBBLESTONE_STAIRS_SOUTH,
  getSlabBaseId,
  getStairBaseId,
  BLOCK_OAK_BUTTON,
  BLOCK_STONE_BUTTON,
  isButtonBlock,
  getButtonBaseId,
  BLOCK_OAK_TRAPDOOR,
  BLOCK_IRON_TRAPDOOR,
  isTrapdoorBlock,
  isIronTrapdoor,
  BLOCK_IRON_BARS,
  BLOCK_LADDER_EAST,
  isLadderBlock,
  BLOCK_COBBLESTONE_WALL,
  BLOCK_STONE_WALL,
  isWallBlock,
  BLOCK_SUGAR_CANE,
  ITEM_EGG,
  ITEM_SUGAR,
  ITEM_MILK_BUCKET,
  BLOCK_CAKE,
  isCakeBlock,
  BLOCK_LEVER,
  BLOCK_WOOL_WHITE,
  ITEM_SHEARS,
  BLOCK_BED,
  isBedBlock,
  ITEM_CARROT,
  BLOCK_CARROT_0,
  BLOCK_CARROT_1,
  BLOCK_CARROT_2,
  BLOCK_CARROT_3,
  ITEM_GOLD_NUGGET,
  ITEM_GOLD_CARROT,
  ITEM_APPLE,
  isLeverBlock,
  isSlabBlock,
  isStairBlock,
  isFenceBlock,
  isFenceGateBlock,
  isWoodDecoBlock,
  ITEM_BOW,
  ITEM_ARROW,
  IS_MOBILE,
  ITEM_FLINT_AND_STEEL,
} from "./constants";

const textureLoader = new THREE.TextureLoader();
const BASE_URL = import.meta.env.BASE_URL;

export const customFogUniforms = {
  fogColor: { value: new THREE.Color("#87CEEB") },
  skyTopColor: { value: new THREE.Color("#6ba8e6") },
  skyLightColor: { value: new THREE.Color("#ffffff") },
  horizonHeight: { value: 0.35 },
  fogNear: { value: FOG_START },
  fogFar: { value: FOG_END },
};

const TEXTURE_URLS = {
  grassSide: `${BASE_URL}textures/dirt_grass/Grass_Block_(side_texture).webp`,
  dirt: `${BASE_URL}textures/dirt_grass/Dirt_(texture).webp`,
  stone: `${BASE_URL}textures/stone/Stone_(texture).webp`,
  oakLogSide: `${BASE_URL}textures/oak_tree/Oak_Log_(texture).webp`,
  oakLogTop: `${BASE_URL}textures/oak_tree/Oak_Log_(top_texture).webp`,
  oakLeaves: `${BASE_URL}textures/oak_tree/Oak_Leaves_(texture).webp`,
  coalOre: `${BASE_URL}textures/Ores/Coal%20Ore/Coal_Ore_(texture).webp`,
  ironOre: `${BASE_URL}textures/Ores/Iron%20Ore/Iron_Ore_(texture).webp`,
  cobblestone: `${BASE_URL}textures/Cobblestone/Cobblestone_(texture).webp`,
  sand: `${BASE_URL}textures/Sand/Sand_(texture).webp`,
  gravel: `${BASE_URL}textures/Gravel/Gravel_(texture).webp`,
  flint: `${BASE_URL}textures/Flint/Flint_(texture).webp`,
  planks: `${BASE_URL}textures/Planks/Oak-planks__texture_.webp`,
  craftingTop: `${BASE_URL}textures/Crafting_table/Crafting_table_top_(texture).webp`,
  craftingSide: `${BASE_URL}textures/Crafting_table/Crafting_table_side_(texture).webp`,
  craftingSide1: `${BASE_URL}textures/Crafting_table/Crafting_table_side1_(texture).webp`,
  craftingBottom: `${BASE_URL}textures/Crafting_table/Crafting_table_button_(texture).webp`,
  furnaceTop: `${BASE_URL}textures/Furnace/Furnace_top_button(texture).jpg`,
  furnaceSide: `${BASE_URL}textures/Furnace/Furnace_side(texture).jpg`,
  furnaceFrontOff: `${BASE_URL}textures/Furnace/Furnace_front_off(texture).jpg`,
  furnaceFrontOn: `${BASE_URL}textures/Furnace/Furnace_front_on(texture).png`,
  chestSmallFront: `${BASE_URL}textures/Chest/chest_small_front(texture).webp`,
  chestSmallSide: `${BASE_URL}textures/Chest/chest_small_side(texture).webp`,
  chestSmallTop: `${BASE_URL}textures/Chest/chest_small_top(texture).webp`,
  chestBigFrontLeft: `${BASE_URL}textures/Chest/chest_big_front_left(texture).webp`,
  chestBigFrontRight: `${BASE_URL}textures/Chest/chest_big_front_right(texture).webp`,
  chestBigBackLeft: `${BASE_URL}textures/Chest/chest_big_back_left(texture).webp`,
  chestBigBackRight: `${BASE_URL}textures/Chest/chest_big_back_right(texture).webp`,
  oakDoorIcon: `${BASE_URL}textures/Door/BlockSprite_oak-door(texture).webp`,
  ironDoorIcon: `${BASE_URL}textures/Door/Invicon_Iron_Door(texture).webp`,
  oakDoorBottom: `${BASE_URL}textures/Door/Oak_Door_(bottom_texture).webp`,
  oakDoorTop: `${BASE_URL}textures/Door/Oak_Door_(top_texture).webp`,
  ironDoorBottom: `${BASE_URL}textures/Door/Iron_Door_(bottom_texture).webp`,
  ironDoorTop: `${BASE_URL}textures/Door/Iron_Door_(top_texture).webp`,
  oakTrapdoor: `${BASE_URL}textures/Trapdoor/BlockSprite_oak-trapdoor(texture).webp`,
  ironTrapdoor: `${BASE_URL}textures/Trapdoor/BlockSprite_iron-trapdoor(texture).webp`,
  ladder: `${BASE_URL}textures/Ladder/Ladder_(texture).webp`,
  ironBars: `${BASE_URL}textures/Iron_bars/Invicon_Iron_Bars(texture).webp`,
  furnaceFireGif: `${BASE_URL}textures/Furnace/Furnace_fire(texture).gif`,
  torch: `${BASE_URL}textures/Torch/Torch_(texture).webp`,
  coal: `${BASE_URL}textures/Coal/Coal_(texture).webp`,
  stick: `${BASE_URL}textures/Stick/Stick_(texture).webp`,
  woodenAxe: `${BASE_URL}textures/Instruments/Wooden/Wooden_axe_(texture).webp`,
  woodenHoe: `${BASE_URL}textures/Instruments/Wooden/Wooden_hoe_(texture).webp`,
  woodenPickaxe: `${BASE_URL}textures/Instruments/Wooden/Wooden_pickaxe_(texture).webp`,
  woodenShovel: `${BASE_URL}textures/Instruments/Wooden/Wooden_shovel_(texture).webp`,
  woodenSword: `${BASE_URL}textures/Instruments/Wooden/Wooden_sword_(texture).webp`,
  stoneAxe: `${BASE_URL}textures/Instruments/Stone/Stone_axe(texture).webp`,
  stoneHoe: `${BASE_URL}textures/Instruments/Stone/Stone_hoe_(texture).webp`,
  stonePickaxe: `${BASE_URL}textures/Instruments/Stone/Stone_pickaxe(texture).webp`,
  stoneShovel: `${BASE_URL}textures/Instruments/Stone/Stone_shovel(texture).webp`,
  stoneSword: `${BASE_URL}textures/Instruments/Stone/Stone_sword(texture).webp`,
  goldOre: `${BASE_URL}textures/Ores/Golden%20ore/Golden_Ore_(texture).webp`,
  diamondOre: `${BASE_URL}textures/Ores/Diamond%20ore/Diamond_Ore_(texture).webp`,
  ironIngot: `${BASE_URL}textures/Ores/Loot/Iron_ingot(texture).webp`,
  goldIngot: `${BASE_URL}textures/Ores/Loot/Gold_ingot(texture).webp`,
  goldNugget: `${BASE_URL}textures/Ores/Loot/Gold_nugget(texture).webp`,
  goldCarrot: `${BASE_URL}textures/Food/Gold_carrot(texture).webp`,
  diamond: `${BASE_URL}textures/Ores/Loot/Diamond(texture).webp`,
  goldenAxe: `${BASE_URL}textures/Instruments/Golden/Golden_axe(texture).webp`,
  goldenHoe: `${BASE_URL}textures/Instruments/Golden/Golden_hoe(texture).webp`,
  goldenPickaxe: `${BASE_URL}textures/Instruments/Golden/Golden_pickaxe(texture).webp`,
  goldenShovel: `${BASE_URL}textures/Instruments/Golden/Golden_shovel(texture).webp`,
  goldenSword: `${BASE_URL}textures/Instruments/Golden/Golden_sword(texture).webp`,
  diamondAxe: `${BASE_URL}textures/Instruments/Diamond/Diamond_axe(texture).webp`,
  diamondHoe: `${BASE_URL}textures/Instruments/Diamond/Diamond_hoe(texture).webp`,
  diamondPickaxe: `${BASE_URL}textures/Instruments/Diamond/Diamond_pickaxe(texture).webp`,
  diamondShovel: `${BASE_URL}textures/Instruments/Diamond/Diamond_shovel(texture).webp`,
  diamondSword: `${BASE_URL}textures/Instruments/Diamond/Diamond_sword(texture).webp`,
  ironAxe: `${BASE_URL}textures/Instruments/Iron/Iron_axe(texture).webp`,
  ironHoe: `${BASE_URL}textures/Instruments/Iron/Iron_hoe(texture).webp`,
  ironPickaxe: `${BASE_URL}textures/Instruments/Iron/Iron_pickaxe(texture).webp`,
  ironShovel: `${BASE_URL}textures/Instruments/Iron/Iron_shovel(texture).webp`,
  ironSword: `${BASE_URL}textures/Instruments/Iron/Iron_sword(texture).webp`,
  ironBlock: `${BASE_URL}textures/MiniralsBlocks/Iron_block(texture).webp`,
  goldBlock: `${BASE_URL}textures/MiniralsBlocks/Golden_block(texture).webp`,
  diamondBlock: `${BASE_URL}textures/MiniralsBlocks/Diamond_block(texture).webp`,
  bucket: `${BASE_URL}textures/Instruments/Bucket/Bucket(texture).webp`,
  bucketWater: `${BASE_URL}textures/Instruments/Bucket/Bucket_water(texture).webp`,
  bucketLava: `${BASE_URL}textures/Instruments/Bucket/Bucket_lava(texture).webp`,
  lavaStill: `${BASE_URL}textures/Lava/lava_still.webp`,
  bucketMilk: `${BASE_URL}textures/Instruments/Bucket/Milk_Bucket(texture).webp`,
  sugar: `${BASE_URL}textures/Sugar/Sugar(texture).webp`,
  cakeTop: `${BASE_URL}textures/Cake/cake_top.webp`,
  cakeBottom: `${BASE_URL}textures/Cake/cake_bottom.webp`,
  cakeSide: `${BASE_URL}textures/Cake/cake_side.webp`,
  cakeInner: `${BASE_URL}textures/Cake/cake_inner.webp`,
  cakeItem: `${BASE_URL}textures/Cake/Cake_item(texture).webp`,
  leatherHelmet: `${BASE_URL}textures/Armor/Leather_Cap_(texture).webp`,
  leatherChestplate: `${BASE_URL}textures/Armor/Leather_Tunic_(texture).webp`,
  leatherLeggings: `${BASE_URL}textures/Armor/Leather_Pants_(texture).webp`,
  leatherBoots: `${BASE_URL}textures/Armor/Leather_Boots_(texture).webp`,
  ironHelmet: `${BASE_URL}textures/Armor/Iron_Helmet_(texture).webp`,
  ironChestplate: `${BASE_URL}textures/Armor/Iron_Chestplate_(texture).webp`,
  ironLeggings: `${BASE_URL}textures/Armor/Iron_Leggings_(texture).webp`,
  ironBoots: `${BASE_URL}textures/Armor/Iron_Boots_(texture).webp`,
  goldenHelmet: `${BASE_URL}textures/Armor/Golden_Helmet_(texture).webp`,
  goldenChestplate: `${BASE_URL}textures/Armor/Golden_Chestplate_(texture).webp`,
  goldenLeggings: `${BASE_URL}textures/Armor/Golden_Leggings_(texture).webp`,
  goldenBoots: `${BASE_URL}textures/Armor/Golden_Boots_(texture).webp`,
  diamondHelmet: `${BASE_URL}textures/Armor/Diamond_Helmet_(texture).webp`,
  diamondChestplate: `${BASE_URL}textures/Armor/Diamond_Chestplate_(texture).webp`,
  diamondLeggings: `${BASE_URL}textures/Armor/Diamond_Leggings_(texture).webp`,
  diamondBoots: `${BASE_URL}textures/Armor/Diamond_Boots_(texture).webp`,
  farmlandDry: `${BASE_URL}textures/dirt_grass/Farmland_(texture).png`,
  farmlandMoist: `${BASE_URL}textures/dirt_grass/Farmland-moist_(texture).png`,
  rose: `${BASE_URL}textures/Plants/Flowers/Rose_(texture).webp`,
  shortGrass: `${BASE_URL}textures/Plants/Grass/Short-grass_(texture).webp`,
  tallGrass: `${BASE_URL}textures/Plants/Grass/Tall-grass_(texture).webp`,
  wheatItem: `${BASE_URL}textures/Plants/Wheat/Wheat_(sprite).webp`,
  wheatSeed: `${BASE_URL}textures/Plants/Wheat/Wheat_seed_(texture).webp`,
  wheatStage0: `${BASE_URL}textures/Plants/Wheat/Wheat_stage0_(texture).webp`,
  wheatStage1: `${BASE_URL}textures/Plants/Wheat/Wheat_stage1_(texture).webp`,
  wheatStage2: `${BASE_URL}textures/Plants/Wheat/Wheat_stage2_(texture).webp`,
  wheatStage3: `${BASE_URL}textures/Plants/Wheat/Wheat_stage3_(texture).webp`,
  wheatStage4: `${BASE_URL}textures/Plants/Wheat/Wheat_stage4_(texture).webp`,
  wheatStage5: `${BASE_URL}textures/Plants/Wheat/Wheat_stage5_(texture).webp`,
  wheatStage6: `${BASE_URL}textures/Plants/Wheat/Wheat_stage6_(texture).webp`,
  wheatStage7: `${BASE_URL}textures/Plants/Wheat/Wheat_stage7_(texture).webp`,
  apple: `${BASE_URL}textures/Food/Apple(texture).webp`,
  bread: `${BASE_URL}textures/Food/Bread_(texture).webp`,
  pork: `${BASE_URL}textures/Food/Pork_(texture).webp`,
  cookedPork: `${BASE_URL}textures/Food/Cooked_pork_(texture).webp`,
  leather: `${BASE_URL}textures/Leather/Leather_(texture).webp`,
  beef: `${BASE_URL}textures/Food/Beef(texture).webp`,
  cookedBeef: `${BASE_URL}textures/Food/Cooked_beef(texture).webp`,
  feather: `${BASE_URL}textures/Feather/Feather_(texture).webp`,
  rawChicken: `${BASE_URL}textures/Food/Raw_chicken(texture).webp`,
  cookedChicken: `${BASE_URL}textures/Food/Cooked_chicken(texture).webp`,
  glass: `${BASE_URL}textures/Glass/Glass_(texture).webp`,
  bow: `${BASE_URL}textures/Bow/Bow_(texture).webp`,
  bowPull0: `${BASE_URL}textures/Bow/Bow_(Pull_0)_(texture).webp`,
  bowPull1: `${BASE_URL}textures/Bow/Bow_(Pull_1)_(texture).webp`,
  bowPull2: `${BASE_URL}textures/Bow/Bow_(Pull_2)_(texture).webp`,
  arrowItem: `${BASE_URL}textures/Bow/Arrow_item_(texture).webp`,
  arrowEntity: `${BASE_URL}textures/Bow/Arrow_entity_(texture).webp`,
  pig: `${BASE_URL}textures/Mobs/Pig/Pig_(texture).webp`,
  cow: `${BASE_URL}textures/Mobs/Cow/Cow_(texture).webp`,
  chicken: `${BASE_URL}textures/Mobs/Chicken/Chicken_(texture).webp`,
  sheep: `${BASE_URL}textures/Mobs/Sheep/Sheep(texture).webp`,
  sheepFur: `${BASE_URL}textures/Mobs/Sheep/Sheep_fur(texture).webp`,
  woolWhite: `${BASE_URL}textures/Wool/Wool_white(texture).png`,
  shears: `${BASE_URL}textures/Instruments/Scissors/Scissors(texture).webp`,
  bed: `${BASE_URL}textures/Bed/Bed(texture).webp`,
  bedItem: `${BASE_URL}textures/Bed/Bed_item(texture).webp`,
  carrot: `${BASE_URL}textures/Food/Carrot(texture).webp`,
  carrotStage0: `${BASE_URL}textures/Plants/Carrot/carrots_stage_0(texture).webp`,
  carrotStage1: `${BASE_URL}textures/Plants/Carrot/carrots_stage_1(texture).webp`,
  carrotStage2: `${BASE_URL}textures/Plants/Carrot/carrots_stage_2(texture).webp`,
  carrotStage3: `${BASE_URL}textures/Plants/Carrot/carrots_stage_3(texture).webp`,
  caneBlock: `${BASE_URL}textures/Bamboo/Cane(texture).webp`,
  caneItem: `${BASE_URL}textures/Bamboo/Cane_item(texture).png`,
  egg: `${BASE_URL}textures/Eggs/Chicken_egg(texture).webp`,
  waterStill: `${BASE_URL}textures/Water/water_still(texture).webp`,
  waterFlow: `${BASE_URL}textures/Water/water_flow(texture).webp`,
  flintAndSteel: `${BASE_URL}textures/Instruments/Flint_and_steel/Flint_and_steel(texture).webp`,
  fireLayer0: `${BASE_URL}textures/Fire/fire_layer_0(texture).webp`,
  fireLayer1: `${BASE_URL}textures/Fire/fire_layer_1(texture).webp`,
} as const;

// Слот 13: Пиксельное пламя факела
const torchFlameCanvas = document.createElement("canvas");
torchFlameCanvas.width = 16;
torchFlameCanvas.height = 16;
{
  const ctx = torchFlameCanvas.getContext("2d")!;
  ctx.fillStyle = "#ff8c00";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#ffd000";
  ctx.fillRect(0, 0, 8, 8);
  ctx.fillRect(8, 8, 8, 8);
  ctx.fillStyle = "#fff59e";
  ctx.fillRect(0, 8, 8, 8);
  ctx.fillRect(4, 4, 8, 4);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(4, 8, 8, 8);
}

// Слот 14: Боковая деревянная ручка факела
const torchWoodSideCanvas = document.createElement("canvas");
torchWoodSideCanvas.width = 16;
torchWoodSideCanvas.height = 16;
{
  const ctx = torchWoodSideCanvas.getContext("2d")!;
  ctx.fillStyle = "#6e5233";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#856440";
  ctx.fillRect(4, 0, 4, 12);
  ctx.fillStyle = "#573f25";
  ctx.fillRect(0, 0, 4, 16);
  ctx.fillRect(12, 2, 4, 14);
  ctx.fillStyle = "#45311c";
  ctx.fillRect(0, 11, 16, 5);
  ctx.fillStyle = "#362514";
  ctx.fillRect(4, 13, 8, 3);
}

// Слот 15: Низ/верх деревянной ручки факела
const torchWoodBottomCanvas = document.createElement("canvas"); // Слот 65: Серая каменная верхушка рычага (без свечения)
const leverTipCanvas = document.createElement("canvas");
leverTipCanvas.width = 16;
leverTipCanvas.height = 16;
{
  const ctx = leverTipCanvas.getContext("2d")!;
  ctx.fillStyle = "#7a7a7a";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#969696";
  ctx.fillRect(0, 0, 8, 8);
  ctx.fillRect(8, 8, 8, 8);
  ctx.fillStyle = "#626262";
  ctx.fillRect(0, 8, 8, 8);
  ctx.fillRect(12, 0, 4, 8);
  ctx.fillStyle = "#b0b0b0";
  ctx.fillRect(4, 4, 6, 4);
}

// Спрайт рычага для инвентаря/хотбара (палка как у факела + серая верхушка + камешек снизу)
const leverIconCanvas = document.createElement("canvas");
leverIconCanvas.width = 16;
leverIconCanvas.height = 16;
{
  const ctx = leverIconCanvas.getContext("2d")!;
  ctx.clearRect(0, 0, 16, 16);
  // Деревянная ручка
  ctx.fillStyle = "#573f25";
  ctx.fillRect(7, 5, 2, 8);
  ctx.fillStyle = "#856440";
  ctx.fillRect(7, 5, 1, 7);
  // Серая каменная верхушка вместо пламени
  ctx.fillStyle = "#7a7a7a";
  ctx.fillRect(7, 3, 2, 2);
  ctx.fillStyle = "#a3a3a3";
  ctx.fillRect(7, 3, 1, 1);
  // Маленький булыжниковый камешек снизу
  ctx.fillStyle = "#525252";
  ctx.fillRect(5, 12, 6, 3);
  ctx.fillStyle = "#787878";
  ctx.fillRect(5, 12, 5, 2);
  ctx.fillStyle = "#949494";
  ctx.fillRect(6, 12, 2, 1);
  ctx.fillStyle = "#404040";
  ctx.fillRect(5, 14, 6, 1);
}
torchWoodBottomCanvas.width = 16;
torchWoodBottomCanvas.height = 16;
{
  const ctx = torchWoodBottomCanvas.getContext("2d")!;
  ctx.fillStyle = "#45311c";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "#5c4227";
  ctx.fillRect(4, 4, 8, 8);
  ctx.fillStyle = "#362514";
  ctx.fillRect(0, 0, 4, 4);
  ctx.fillRect(12, 12, 4, 4);
}

// Слот 50: Пиксельный металлический замочек сундука (2x4 пикселя)
const chestLatchCanvas = document.createElement("canvas");
chestLatchCanvas.width = 16;
chestLatchCanvas.height = 16;
{
  const ctx = chestLatchCanvas.getContext("2d")!;
  const grid: [string, string][] = [
    ["#9d9d9d", "#848484"],
    ["#c4c4c4", "#a8a8a8"],
    ["#969696", "#7d7d7d"],
    ["#6b6b6b", "#545454"],
  ];
  for (let r = 0; r < 4; r++) {
    ctx.fillStyle = grid[r][0];
    ctx.fillRect(0, r * 4, 8, 4);
    ctx.fillStyle = grid[r][1];
    ctx.fillRect(8, r * 4, 8, 4);
  }
}

// Слот 51: Тёмная деревянная внутренняя поверхность сундука
const chestInsideCanvas = document.createElement("canvas");
chestInsideCanvas.width = 16;
chestInsideCanvas.height = 16;
{
  const ctx = chestInsideCanvas.getContext("2d")!;
  const palette = ["#4a341b", "#432e17", "#523a1f", "#3d2a15", "#583f22"];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (x === 0 || x === 15 || y === 0 || y === 15) {
        ctx.fillStyle = "#24190c";
      } else if (x === 1 || x === 14 || y === 1 || y === 14) {
        ctx.fillStyle = "#332312";
      } else {
        const hash = Math.abs(
          (x * 37 + y * 17 + (y % 4) * 13) % palette.length,
        );
        ctx.fillStyle = palette[hash];
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = "rgba(26, 17, 7, 0.35)";
  ctx.fillRect(2, 5, 12, 1);
  ctx.fillRect(2, 10, 12, 1);
}

function makeNearestCanvasTexture(canvas: HTMLCanvasElement) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const torchFlameTexture = makeNearestCanvasTexture(torchFlameCanvas);
export const torchWoodSideTexture =
  makeNearestCanvasTexture(torchWoodSideCanvas);
export const torchWoodBottomTexture = makeNearestCanvasTexture(
  torchWoodBottomCanvas,
);
export const leverTipTexture = makeNearestCanvasTexture(leverTipCanvas);
export const chestLatchTexture = makeNearestCanvasTexture(chestLatchCanvas);
export const chestInsideTexture = makeNearestCanvasTexture(chestInsideCanvas);
// Верхняя текстура травы (заполняется из слота 0 загруженного atlas.webp)
const grassTopCanvas = document.createElement("canvas");
grassTopCanvas.width = 16;
grassTopCanvas.height = 16;
export const grassTopTexture = makeNearestCanvasTexture(grassTopCanvas);

// Боковая текстура факела с огнём для модели в руке
const torchHeldSideCanvas = document.createElement("canvas");
torchHeldSideCanvas.width = 16;
torchHeldSideCanvas.height = 16;
{
  const ctx = torchHeldSideCanvas.getContext("2d")!;
  ctx.fillStyle = "#6e5233";
  ctx.fillRect(0, 5, 16, 11);
  ctx.fillStyle = "#856440";
  ctx.fillRect(4, 5, 4, 9);
  ctx.fillStyle = "#573f25";
  ctx.fillRect(0, 5, 4, 11);
  ctx.fillRect(12, 6, 4, 10);
  ctx.fillStyle = "#45311c";
  ctx.fillRect(0, 13, 16, 3);
  // Пламя наверху
  ctx.fillStyle = "#ff8c00";
  ctx.fillRect(0, 0, 16, 5);
  ctx.fillStyle = "#ffd000";
  ctx.fillRect(2, 0, 12, 4);
  ctx.fillStyle = "#fff59e";
  ctx.fillRect(4, 1, 8, 3);
}
export const torchHeldSideTexture =
  makeNearestCanvasTexture(torchHeldSideCanvas);
const leverHeldSideCanvas = document.createElement("canvas");
leverHeldSideCanvas.width = 16;
leverHeldSideCanvas.height = 16;
{
  const ctx = leverHeldSideCanvas.getContext("2d")!;
  ctx.fillStyle = "#6e5233";
  ctx.fillRect(0, 5, 16, 11);
  ctx.fillStyle = "#856440";
  ctx.fillRect(4, 5, 4, 9);
  ctx.fillStyle = "#573f25";
  ctx.fillRect(0, 5, 4, 11);
  ctx.fillRect(12, 6, 4, 10);
  ctx.fillStyle = "#45311c";
  ctx.fillRect(0, 13, 16, 3);
  // Серая каменная верхушка наверху
  ctx.fillStyle = "#7a7a7a";
  ctx.fillRect(0, 0, 16, 5);
  ctx.fillStyle = "#969696";
  ctx.fillRect(2, 0, 12, 4);
  ctx.fillStyle = "#b0b0b0";
  ctx.fillRect(4, 1, 8, 3);
}
export const leverHeldSideTexture =
  makeNearestCanvasTexture(leverHeldSideCanvas);
// ===============================================
// 1.1 ТЕКСТУРЫ ВОДЫ ИЗ СПРАЙТ-ЛИСТОВ (STILL + FLOW)
// ===============================================
const WATER_SIZE = 16;

function createFallbackWaterFrame(): ImageData {
  const tmp = document.createElement("canvas");
  tmp.width = WATER_SIZE;
  tmp.height = WATER_SIZE;
  const ctx = tmp.getContext("2d")!;
  const imgData = ctx.createImageData(WATER_SIZE, WATER_SIZE);
  for (let i = 0; i < imgData.data.length; i += 4) {
    imgData.data[i] = 46;
    imgData.data[i + 1] = 104;
    imgData.data[i + 2] = 220;
    imgData.data[i + 3] = 255;
  }
  return imgData;
}

function makeWaterCanvasTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = WATER_SIZE;
  canvas.height = WATER_SIZE;
  const ctx = canvas.getContext("2d")!;
  ctx.putImageData(createFallbackWaterFrame(), 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  return { canvas, ctx, tex };
}

const waterStillObj = makeWaterCanvasTexture();
const waterFlowObj = makeWaterCanvasTexture();
const waterCanvas = waterStillObj.canvas;

export const waterTexture = waterStillObj.tex;
export const waterFlowTexture = waterFlowObj.tex;

const waterFlowUvScaleUniform = { value: 0.5 };
const waterStripUniforms = {
  uStillFrame: { value: 0 },
  uStillCount: { value: 1 },
  uFlowFrame: { value: 0 },
  uFlowCount: { value: 1 },
};

let waterStillWidth = 16;
let waterFlowWidth = 32;

function syncWaterFlowUvScale() {
  waterFlowUvScaleUniform.value = Math.min(1, waterStillWidth / waterFlowWidth);
}

function makeStripTexture(
  path: string,
  onSize: (w: number, h: number) => void,
) {
  const tex = textureLoader.load(path, (loaded) => {
    const img = loaded.image as HTMLImageElement | undefined;
    if (img && img.width && img.height) {
      onSize(img.width, img.height);
    }
  });
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const waterStillStripTex = makeStripTexture(TEXTURE_URLS.waterStill, (w, h) => {
  waterStillWidth = w;
  waterStripUniforms.uStillCount.value = Math.max(1, Math.floor(h / w));
  syncWaterFlowUvScale();
});

const waterFlowStripTex = makeStripTexture(TEXTURE_URLS.waterFlow, (w, h) => {
  waterFlowWidth = w;
  waterStripUniforms.uFlowCount.value = Math.max(1, Math.floor(h / w));
  syncWaterFlowUvScale();
});

function loadWaterStrip(
  path: string,
  target: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    tex: THREE.CanvasTexture;
  },
  onFramesLoaded: (frames: ImageData[]) => void,
) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return;

    const frameSize = w;
    target.canvas.width = frameSize;
    target.canvas.height = frameSize;
    target.ctx.imageSmoothingEnabled = false;
    target.ctx.clearRect(0, 0, frameSize, frameSize);
    target.ctx.drawImage(
      img,
      0,
      0,
      frameSize,
      frameSize,
      0,
      0,
      frameSize,
      frameSize,
    );
    target.tex.needsUpdate = true;

    onFramesLoaded([]);
  };
  img.src = path;
}

loadWaterStrip(TEXTURE_URLS.waterStill, waterStillObj, () => {
  iconUrlCache[BLOCK_WATER] = waterStillObj.canvas.toDataURL();
  window.dispatchEvent(new CustomEvent("block-icons-updated"));
});

const WATER_STILL_FPS = 8;
const WATER_FLOW_FPS = 16;

export function updateWaterAnimation(timeSeconds: number) {
  const sc = waterStripUniforms.uStillCount.value;
  if (sc > 1) {
    waterStripUniforms.uStillFrame.value =
      Math.floor(timeSeconds * WATER_STILL_FPS) % sc;
  }

  const fc = waterStripUniforms.uFlowCount.value;
  if (fc > 1) {
    waterStripUniforms.uFlowFrame.value =
      Math.floor(timeSeconds * WATER_FLOW_FPS) % fc;
  }
}
// ===============================================
// 1.2 ТЕКСТУРЫ И АНИМАЦИЯ ОГНЯ (2 СЛОЯ)
// ===============================================
function createFallbackFireFrame(): ImageData {
  const tmp = document.createElement("canvas");
  tmp.width = 16;
  tmp.height = 16;
  const ctx = tmp.getContext("2d")!;
  return ctx.createImageData(16, 16);
}

function makeFireCanvasTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d")!;
  ctx.putImageData(createFallbackFireFrame(), 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  return { canvas, ctx, tex };
}

const fireLayer0Obj = makeFireCanvasTexture();
const fireLayer1Obj = makeFireCanvasTexture();

export const fireLayer0Texture = fireLayer0Obj.tex;
export const fireLayer1Texture = fireLayer1Obj.tex;

const fireStripUniforms = {
  uFrame0: { value: 0 },
  uCount0: { value: 1 },
  uFrame1: { value: 0 },
  uCount1: { value: 1 },
};

const fireLayer0StripTex = makeStripTexture(TEXTURE_URLS.fireLayer0, (w, h) => {
  const c = Math.max(1, Math.floor(h / w));
  fireStripUniforms.uCount0.value = c;
  fireLayer0StripTex.repeat.set(1, 1 / c);
  fireLayer0StripTex.offset.set(0, (c - 1) / c);
});

const fireLayer1StripTex = makeStripTexture(TEXTURE_URLS.fireLayer1, (w, h) => {
  fireStripUniforms.uCount1.value = Math.max(1, Math.floor(h / w));
});

loadWaterStrip(TEXTURE_URLS.fireLayer0, fireLayer0Obj, () => {});

const FIRE_FPS = 20;

export function updateFireAnimation(timeSeconds: number) {
  const c0 = fireStripUniforms.uCount0.value;
  if (c0 > 1) {
    const f0 = Math.floor(timeSeconds * FIRE_FPS) % c0;
    fireStripUniforms.uFrame0.value = f0;
    fireLayer0StripTex.repeat.set(1, 1 / c0);
    fireLayer0StripTex.offset.set(0, (c0 - 1 - f0) / c0);
  }

  const c1 = fireStripUniforms.uCount1.value;
  if (c1 > 1) {
    fireStripUniforms.uFrame1.value = Math.floor(timeSeconds * FIRE_FPS) % c1;
  }
}
const lavaObj = makeWaterCanvasTexture();
export const lavaTexture = lavaObj.tex;

const lavaStripUniforms = {
  uFrameA: { value: 0 },
  uFrameB: { value: 0 },
  uBlend: { value: 0 },
  uFrameCount: { value: 1 },
};

const lavaStripTex = textureLoader.load(TEXTURE_URLS.lavaStill, (tex) => {
  const img = tex.image as HTMLImageElement | undefined;
  if (img && img.width && img.height) {
    lavaStripUniforms.uFrameCount.value = Math.max(
      1,
      Math.floor(img.height / img.width),
    );
  }
});
lavaStripTex.magFilter = THREE.NearestFilter;
lavaStripTex.minFilter = THREE.NearestFilter;
lavaStripTex.generateMipmaps = false;
lavaStripTex.wrapS = THREE.ClampToEdgeWrapping;
lavaStripTex.wrapT = THREE.ClampToEdgeWrapping;
lavaStripTex.colorSpace = THREE.SRGBColorSpace;

loadWaterStrip(TEXTURE_URLS.lavaStill, lavaObj, () => {
  iconUrlCache[BLOCK_LAVA] = lavaObj.canvas.toDataURL();
  window.dispatchEvent(new CustomEvent("block-icons-updated"));
});

export function updateLavaAnimation(timeSeconds: number) {
  const n = lavaStripUniforms.uFrameCount.value;
  if (n <= 1) return;

  const cycleLen = n * 2 - 2;
  const pos = (timeSeconds * 3.5) % cycleLen;
  const idxA = Math.floor(pos);
  const idxB = (idxA + 1) % cycleLen;

  lavaStripUniforms.uFrameA.value = idxA < n ? idxA : cycleLen - idxA;
  lavaStripUniforms.uFrameB.value = idxB < n ? idxB : cycleLen - idxB;
  lavaStripUniforms.uBlend.value = pos - idxA;
}
export function getFireLayer0DrawInfo(): {
  image: HTMLImageElement;
  frameSize: number;
  frame: number;
} | null {
  const img = fireLayer0StripTex.image as HTMLImageElement | undefined;
  if (!img || !img.complete || !img.naturalWidth) return null;
  return {
    image: img,
    frameSize: img.naturalWidth,
    frame: fireStripUniforms.uFrame0.value,
  };
}

export function createMobFireMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uLayer0: { value: fireLayer0StripTex },
      uFrame0: fireStripUniforms.uFrame0,
      uCount0: fireStripUniforms.uCount0,
      customFogColor: customFogUniforms.fogColor,
      customSkyTopColor: customFogUniforms.skyTopColor,
      customHorizonHeight: customFogUniforms.horizonHeight,
      customFogNear: customFogUniforms.fogNear,
      customFogFar: customFogUniforms.fogFar,
    },
    vertexShader: `
      uniform vec3 customFogColor;
      uniform vec3 customSkyTopColor;
      uniform float customHorizonHeight;
      uniform float customFogNear;
      uniform float customFogFar;

      out vec2 vUv;
      out vec3 vFogColor;
      out float vFogFactor;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;

        float radialDist = length(mvPosition.xyz);
        vFogFactor = (radialDist - customFogNear) / (customFogFar - customFogNear);
        vec3 viewDir = normalize(worldPos.xyz - cameraPosition);
        float fogT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
        vFogColor = mix(customFogColor, customSkyTopColor, fogT);
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform sampler2D uLayer0;
      uniform float uFrame0;
      uniform float uCount0;

      in vec2 vUv;
      in vec3 vFogColor;
      in float vFogFactor;

      out vec4 outColor;

      void main() {
        float v = (uCount0 - 1.0 - uFrame0 + (0.001 + vUv.y * 0.998)) / uCount0;
        vec4 texel = texture(uLayer0, vec2(vUv.x, v));
        if (texel.a < 0.5) discard;
        float fog = clamp(vFogFactor, 0.0, 1.0);
        vec3 srgbRgb = linearToOutputTexel(vec4(texel.rgb, 1.0)).rgb;
        outColor = vec4(mix(srgbRgb, vFogColor, fog), 1.0);
      }
    `,
  });
}
// ===============================================
// 1. ДИНАМИЧЕСКИЙ АТЛАС 4x5 С РАМКОЙ (PAD)
// ===============================================
// ===============================================
// 1. ЗАГРУЗКА СЛОЁВ В DataArrayTexture (без лишнего atlasCanvas и 60 пересборок)
// ===============================================
let arrayCommitTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleArrayTextureCommit() {
  if (arrayCommitTimer !== null) return;
  arrayCommitTimer = setTimeout(() => {
    arrayCommitTimer = null;
    commitArrayTexture();
  }, 120);
}

function loadImage(src: string, onLoad: (img: HTMLImageElement) => void) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => onLoad(img);
  img.src = src;
  return img;
}

const isLoaded = (img: HTMLImageElement) =>
  img.complete && img.naturalWidth > 0;

function computeIronBarsMask(img: HTMLImageElement) {
  const tmp = document.createElement("canvas");
  tmp.width = 16;
  tmp.height = 16;
  const tCtx = tmp.getContext("2d", { willReadFrequently: true });
  if (!tCtx) return;
  tCtx.imageSmoothingEnabled = false;
  tCtx.clearRect(0, 0, 16, 16);
  tCtx.drawImage(img, 0, 0, img.width, img.height, 0, 0, 16, 16);
  const data = tCtx.getImageData(0, 0, 16, 16).data;
  const mask = new Uint8Array(256);
  for (let p = 0; p < 256; p++) {
    mask[p] = data[p * 4 + 3] > 128 ? 1 : 0;
  }
  setIronBarsMask(mask);
}

function loadAtlasSlot(slot: number, src: string) {
  loadImage(src, (img) => {
    if (!isLoaded(img)) return;
    writeArrayTextureLayer(slot, img, 0, 0, img.width, img.height);
    if (slot === 59) {
      computeIronBarsMask(img);
    }
    scheduleArrayTextureCommit();
  });
}

loadImage(`${BASE_URL}textures/atlas.webp`, (atlasImg) => {
  if (!isLoaded(atlasImg)) return;
  const tileSize = atlasImg.width;

  grassTopCanvas.width = tileSize;
  grassTopCanvas.height = tileSize;
  const gCtx = grassTopCanvas.getContext("2d");
  if (gCtx) {
    gCtx.imageSmoothingEnabled = false;
    gCtx.drawImage(
      atlasImg,
      0,
      0,
      tileSize,
      tileSize,
      0,
      0,
      tileSize,
      tileSize,
    );
    grassTopTexture.needsUpdate = true;
  }

  for (let i = 0; i < 7; i++) {
    if (IS_MOBILE && i === 6) {
      const fastLeafCanvas = document.createElement("canvas");
      fastLeafCanvas.width = tileSize;
      fastLeafCanvas.height = tileSize;
      const lCtx = fastLeafCanvas.getContext("2d");
      if (lCtx) {
        lCtx.imageSmoothingEnabled = false;
        lCtx.fillStyle = "#4a6b42";
        lCtx.fillRect(0, 0, tileSize, tileSize);
        lCtx.drawImage(
          atlasImg,
          0,
          i * tileSize,
          tileSize,
          tileSize,
          0,
          0,
          tileSize,
          tileSize,
        );
        writeArrayTextureLayer(i, fastLeafCanvas, 0, 0, tileSize, tileSize);
      }
    } else {
      writeArrayTextureLayer(i, atlasImg, 0, i * tileSize, tileSize, tileSize);
    }
  }
  scheduleArrayTextureCommit();
});

const ATLAS_IMAGE_URLS: readonly [slot: number, url: string][] = [
  [3, TEXTURE_URLS.stone],
  [7, TEXTURE_URLS.craftingTop],
  [8, TEXTURE_URLS.coalOre],
  [9, TEXTURE_URLS.ironOre],
  [10, TEXTURE_URLS.cobblestone],
  [11, TEXTURE_URLS.planks],
  [12, TEXTURE_URLS.sand],
  [16, TEXTURE_URLS.craftingSide],
  [17, TEXTURE_URLS.craftingSide1],
  [18, TEXTURE_URLS.craftingBottom],
  [19, TEXTURE_URLS.furnaceTop],
  [20, TEXTURE_URLS.furnaceSide],
  [21, TEXTURE_URLS.furnaceFrontOff],
  [22, TEXTURE_URLS.furnaceFrontOn],
  [23, TEXTURE_URLS.goldOre],
  [24, TEXTURE_URLS.diamondOre],
  [25, TEXTURE_URLS.ironBlock],
  [26, TEXTURE_URLS.goldBlock],
  [27, TEXTURE_URLS.diamondBlock],
  [28, TEXTURE_URLS.farmlandDry],
  [29, TEXTURE_URLS.farmlandMoist],
  [30, TEXTURE_URLS.rose],
  [31, TEXTURE_URLS.shortGrass],
  [32, TEXTURE_URLS.tallGrass],
  [33, TEXTURE_URLS.wheatStage0],
  [34, TEXTURE_URLS.wheatStage1],
  [35, TEXTURE_URLS.wheatStage2],
  [36, TEXTURE_URLS.wheatStage3],
  [37, TEXTURE_URLS.wheatStage4],
  [38, TEXTURE_URLS.wheatStage5],
  [39, TEXTURE_URLS.wheatStage6],
  [40, TEXTURE_URLS.wheatStage7],
  [41, TEXTURE_URLS.glass],
  [42, TEXTURE_URLS.gravel],
  [43, TEXTURE_URLS.chestSmallFront],
  [44, TEXTURE_URLS.chestSmallSide],
  [45, TEXTURE_URLS.chestSmallTop],
  [46, TEXTURE_URLS.chestBigFrontLeft],
  [47, TEXTURE_URLS.chestBigFrontRight],
  [48, TEXTURE_URLS.chestBigBackLeft],
  [49, TEXTURE_URLS.chestBigBackRight],
  [52, TEXTURE_URLS.oakDoorBottom],
  [53, TEXTURE_URLS.oakDoorTop],
  [54, TEXTURE_URLS.ironDoorBottom],
  [55, TEXTURE_URLS.ironDoorTop],
  [56, TEXTURE_URLS.oakTrapdoor],
  [57, TEXTURE_URLS.ironTrapdoor],
  [58, TEXTURE_URLS.ladder],
  [59, TEXTURE_URLS.ironBars],
  [60, TEXTURE_URLS.caneBlock],
  [61, TEXTURE_URLS.cakeTop],
  [62, TEXTURE_URLS.cakeBottom],
  [63, TEXTURE_URLS.cakeSide],
  [64, TEXTURE_URLS.cakeInner],
  [66, TEXTURE_URLS.woolWhite],
  [67, TEXTURE_URLS.carrotStage0],
  [68, TEXTURE_URLS.carrotStage1],
  [69, TEXTURE_URLS.carrotStage2],
  [70, TEXTURE_URLS.carrotStage3],
];

for (const [slot, url] of ATLAS_IMAGE_URLS) {
  loadAtlasSlot(slot, url);
}

const ATLAS_CANVAS_SLOTS: readonly [slot: number, canvas: HTMLCanvasElement][] =
  [
    [13, torchFlameCanvas],
    [14, torchWoodSideCanvas],
    [15, torchWoodBottomCanvas],
    [50, chestLatchCanvas],
    [51, chestInsideCanvas],
    [65, leverTipCanvas],
  ];

for (const [slot, canvas] of ATLAS_CANVAS_SLOTS) {
  writeArrayTextureLayer(slot, canvas, 0, 0, 16, 16);
}
scheduleArrayTextureCommit();

// ===============================================
// 2. ШЕЙДЕР + ОГРАНИЧЕНИЕ МИПМАП-УРОВНЯ + ТУМАН-ХАМЕЛЕОН
// ===============================================

// function applyWaterColors(
//   shader: Parameters<NonNullable<THREE.Material["onBeforeCompile"]>>[0],
// ) {
//   shader.uniforms.customFogColor = customFogUniforms.fogColor;
//   shader.uniforms.customSkyTopColor = customFogUniforms.skyTopColor;
//   shader.uniforms.customSkyLightColor = customFogUniforms.skyLightColor;
//   shader.uniforms.customHorizonHeight = customFogUniforms.horizonHeight;
//   shader.uniforms.customFogNear = customFogUniforms.fogNear;
//   shader.uniforms.customFogFar = customFogUniforms.fogFar;

//   shader.vertexShader = `
//     attribute vec2 aLight;
//     uniform vec3 customFogColor;
//     uniform vec3 customSkyTopColor;
//     uniform vec3 customSkyLightColor;
//     uniform float customHorizonHeight;
//     uniform float customFogNear;
//     uniform float customFogFar;

//     varying vec3 vLightColor;
//     varying vec3 vFogColor;
//     varying float vFogFactor;
//     ${shader.vertexShader}
//   `.replace(
//     "#include <project_vertex>",
//     `
//     #include <project_vertex>
//     float skyL = clamp(aLight.x * 2.0, 0.0, 1.0);
//     float blockL = aLight.y * 2.0;
//     vec3 skyAmbient = vec3(0.06, 0.06, 0.07);
//     vec3 skyContrib = mix(skyAmbient, customSkyLightColor, skyL);
//     vec3 torchGlow = vec3(0.96, 0.76, 0.50) * blockL;
//     vLightColor = max(skyContrib, torchGlow) * 2.0;

//     float radialDist = length(mvPosition.xyz);
//     vFogFactor = clamp((radialDist - customFogNear) / (customFogFar - customFogNear), 0.0, 1.0);
//     vec3 worldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
//     vec3 viewDir = normalize(worldPos - cameraPosition);
//     float fogT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
//     vFogColor = mix(customFogColor, customSkyTopColor, fogT);
//     `,
//   );

//   shader.fragmentShader = `
//     varying vec3 vLightColor;
//     varying vec3 vFogColor;
//     varying float vFogFactor;
//     ${shader.fragmentShader}
//   `
//     .replace(
//       "#include <color_fragment>",
//       `
//       #include <color_fragment>
//       diffuseColor.rgb *= vLightColor;
//       `,
//     )
//     .replace(
//       "#include <dithering_fragment>",
//       `
//       #include <dithering_fragment>
//       gl_FragColor.rgb = mix(gl_FragColor.rgb, vFogColor, vFogFactor);
//       `,
//     );
// }

function applyMobFog(
  shader: Parameters<NonNullable<THREE.Material["onBeforeCompile"]>>[0],
) {
  shader.uniforms.customFogColor = customFogUniforms.fogColor;
  shader.uniforms.customSkyTopColor = customFogUniforms.skyTopColor;
  shader.uniforms.customHorizonHeight = customFogUniforms.horizonHeight;
  shader.uniforms.customFogNear = customFogUniforms.fogNear;
  shader.uniforms.customFogFar = customFogUniforms.fogFar;

  shader.vertexShader = `
    uniform vec3 customFogColor;
    uniform vec3 customSkyTopColor;
    uniform float customHorizonHeight;
    uniform float customFogNear;
    uniform float customFogFar;

    varying vec3 vFogColor;
    varying float vFogFactor;
    ${shader.vertexShader}
  `.replace(
    "#include <project_vertex>",
    `
    #include <project_vertex>
    float radialDist = length(mvPosition.xyz);
    vFogFactor = clamp((radialDist - customFogNear) / (customFogFar - customFogNear), 0.0, 1.0);
    vec3 worldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
    vec3 viewDir = normalize(worldPos - cameraPosition);
    float fogT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
    vFogColor = mix(customFogColor, customSkyTopColor, fogT);
    `,
  );

  shader.fragmentShader = `
    varying vec3 vFogColor;
    varying float vFogFactor;
    ${shader.fragmentShader}
  `.replace(
    "#include <dithering_fragment>",
    `
    #include <dithering_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vFogColor, vFogFactor);
    `,
  );
}

export function createMobMaterial(map: THREE.Texture): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    map,
    vertexColors: true,
    fog: false,
  });
  mat.onBeforeCompile = applyMobFog;
  mat.customProgramCacheKey = () => "minecraft_mob_fog_v2";
  return mat;
}
function createTerrainArrayMaterial(
  isCutout: boolean,
  doubleSide = false,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexColors: true,
    transparent: false,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    fog: false,
    uniforms: {
      uAtlasArray: { value: atlasArrayTexture },
      customFogColor: customFogUniforms.fogColor,
      customSkyTopColor: customFogUniforms.skyTopColor,
      customSkyLightColor: customFogUniforms.skyLightColor,
      customHorizonHeight: customFogUniforms.horizonHeight,
      customFogNear: customFogUniforms.fogNear,
      customFogFar: customFogUniforms.fogFar,
    },
    vertexShader: `
      in float aLayer;
      in vec2 aLight;

      uniform vec3 customFogColor;
      uniform vec3 customSkyTopColor;
      uniform vec3 customSkyLightColor;
      uniform float customHorizonHeight;
      uniform float customFogNear;
      uniform float customFogFar;

      out vec2 vUv;
      flat out float vLayer;
      out vec3 vColorLight;
      out vec3 vFogColor;
      out float vFogFactor;

      void main() {
        vUv = uv * (1.0 / 1024.0);
        vLayer = aLayer;

        float skyL = clamp(aLight.x * 2.0, 0.0, 1.0);
        float blockL = aLight.y * 2.0;
        vec3 skyAmbient = vec3(0.06, 0.06, 0.07);
        vec3 skyContrib = mix(skyAmbient, customSkyLightColor, skyL);
        vec3 torchGlow = vec3(0.96, 0.76, 0.50) * blockL;
        vColorLight = color * max(skyContrib, torchGlow) * 2.0;

        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;

        float radialDist = length(mvPosition.xyz);
        vFogFactor = (radialDist - customFogNear) / (customFogFar - customFogNear);
        vec3 viewDir = normalize(worldPos.xyz - cameraPosition);
        float fogT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
        vFogColor = mix(customFogColor, customSkyTopColor, fogT);
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform mediump sampler2DArray uAtlasArray;

      in vec2 vUv;
      flat in float vLayer;
      in vec3 vColorLight;
      in vec3 vFogColor;
      in float vFogFactor;

      out vec4 outColor;

      void main() {
        vec4 texel = texture(uAtlasArray, vec3(vUv, vLayer));
        ${isCutout ? "if (texel.a < 0.5) discard;" : ""}
      float fog = clamp(vFogFactor, 0.0, 1.0);
      vec3 srgbRgb = linearToOutputTexel(vec4(texel.rgb * vColorLight, 1.0)).rgb;
      outColor = vec4(mix(srgbRgb, vFogColor, fog), 1.0);
      }
    `,
  });
}

export const atlasMaterial = createTerrainArrayMaterial(false);
export const cutoutMaterial = createTerrainArrayMaterial(true);
export const plantMaterial = createTerrainArrayMaterial(true, true);

export const waterMaterial = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
  uniforms: {
    uMap: { value: waterStillStripTex },
    uFlowMap: { value: waterFlowStripTex },
    uFlowUvScale: waterFlowUvScaleUniform,
    uStillFrame: waterStripUniforms.uStillFrame,
    uStillCount: waterStripUniforms.uStillCount,
    uFlowFrame: waterStripUniforms.uFlowFrame,
    uFlowCount: waterStripUniforms.uFlowCount,
    customFogColor: customFogUniforms.fogColor,
    customSkyTopColor: customFogUniforms.skyTopColor,
    customSkyLightColor: customFogUniforms.skyLightColor,
    customHorizonHeight: customFogUniforms.horizonHeight,
    customFogNear: customFogUniforms.fogNear,
    customFogFar: customFogUniforms.fogFar,
  },
  vertexShader: `
    in vec2 aLight;
    in float aLayer;

    uniform vec3 customFogColor;
    uniform vec3 customSkyTopColor;
    uniform vec3 customSkyLightColor;
    uniform float customHorizonHeight;
    uniform float customFogNear;
    uniform float customFogFar;

    out vec2 vUv;
    flat out float vLayer;
    out vec3 vColorLight;
    out vec3 vFogColor;
    out float vFogFactor;

    void main() {
      vUv = uv;
      vLayer = aLayer;

      float skyL = clamp(aLight.x * 2.0, 0.0, 1.0);
      float blockL = aLight.y * 2.0;
      vec3 skyAmbient = vec3(0.06, 0.06, 0.07);
      vec3 skyContrib = mix(skyAmbient, customSkyLightColor, skyL);
      vec3 torchGlow = vec3(0.96, 0.76, 0.50) * blockL;
      vColorLight = color * max(skyContrib, torchGlow) * 2.0;

      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vec4 mvPosition = viewMatrix * worldPos;
      gl_Position = projectionMatrix * mvPosition;

      float radialDist = length(mvPosition.xyz);
      vFogFactor = (radialDist - customFogNear) / (customFogFar - customFogNear);
      vec3 viewDir = normalize(worldPos.xyz - cameraPosition);
      float fogT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
      vFogColor = mix(customFogColor, customSkyTopColor, fogT);
    }
  `,
  fragmentShader: `
    precision highp float;
    uniform sampler2D uMap;
    uniform sampler2D uFlowMap;
    uniform float uFlowUvScale;
    uniform float uStillFrame;
    uniform float uStillCount;
    uniform float uFlowFrame;
    uniform float uFlowCount;

    in vec2 vUv;
    flat in float vLayer;
    in vec3 vColorLight;
    in vec3 vFogColor;
    in float vFogFactor;

    out vec4 outColor;

    void main() {
      float fog = clamp(vFogFactor, 0.0, 1.0);
      vec4 texel;
      if (vLayer > 0.5) {
        vec2 cUv = fract(vUv * uFlowUvScale);
        float v = (uFlowCount - 1.0 - uFlowFrame + (0.001 + cUv.y * 0.998)) / uFlowCount;
        texel = texture(uFlowMap, vec2(cUv.x, v));
      } else {
        vec2 cUv = fract(vUv);
        float v = (uStillCount - 1.0 - uStillFrame + (0.001 + cUv.y * 0.998)) / uStillCount;
        texel = texture(uMap, vec2(cUv.x, v));
      }
      vec3 srgbRgb = linearToOutputTexel(vec4(texel.rgb * vColorLight, 1.0)).rgb;
      outColor = vec4(mix(srgbRgb, vFogColor, fog), mix(0.78, 1.0, fog));
    }
  `,
});
export const fireMaterial = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  vertexColors: true,
  transparent: false,
  depthWrite: true,
  side: THREE.DoubleSide,
  fog: false,
  uniforms: {
    uLayer0: { value: fireLayer0StripTex },
    uLayer1: { value: fireLayer1StripTex },
    uFrame0: fireStripUniforms.uFrame0,
    uCount0: fireStripUniforms.uCount0,
    uFrame1: fireStripUniforms.uFrame1,
    uCount1: fireStripUniforms.uCount1,
    customFogColor: customFogUniforms.fogColor,
    customSkyTopColor: customFogUniforms.skyTopColor,
    customHorizonHeight: customFogUniforms.horizonHeight,
    customFogNear: customFogUniforms.fogNear,
    customFogFar: customFogUniforms.fogFar,
  },
  vertexShader: `
    in float aLayer;

    uniform vec3 customFogColor;
    uniform vec3 customSkyTopColor;
    uniform float customHorizonHeight;
    uniform float customFogNear;
    uniform float customFogFar;

    out vec2 vUv;
    flat out float vLayer;
    out vec3 vColor;
    out vec3 vFogColor;
    out float vFogFactor;

    void main() {
      vUv = uv;
      vLayer = aLayer;
      // Компенсируем упаковку toHalfRangeUint8 (0..2 -> 0..255)
      vColor = color * 2.0;

      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vec4 mvPosition = viewMatrix * worldPos;
      gl_Position = projectionMatrix * mvPosition;

      float radialDist = length(mvPosition.xyz);
      vFogFactor = (radialDist - customFogNear) / (customFogFar - customFogNear);
      vec3 viewDir = normalize(worldPos.xyz - cameraPosition);
      float fogT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
      vFogColor = mix(customFogColor, customSkyTopColor, fogT);
    }
  `,
  fragmentShader: `
    precision highp float;
    uniform sampler2D uLayer0;
    uniform sampler2D uLayer1;
    uniform float uFrame0;
    uniform float uCount0;
    uniform float uFrame1;
    uniform float uCount1;

    in vec2 vUv;
    flat in float vLayer;
    in vec3 vColor;
    in vec3 vFogColor;
    in float vFogFactor;

    out vec4 outColor;

    void main() {
      vec4 texel;
      if (vLayer > 0.5) {
        float v = (uCount1 - 1.0 - uFrame1 + (0.001 + vUv.y * 0.998)) / uCount1;
        texel = texture(uLayer1, vec2(vUv.x, v));
      } else {
        float v = (uCount0 - 1.0 - uFrame0 + (0.001 + vUv.y * 0.998)) / uCount0;
        texel = texture(uLayer0, vec2(vUv.x, v));
      }
    if (texel.a < 0.5) discard;
      float fog = clamp(vFogFactor, 0.0, 1.0);
      vec3 srgbRgb = linearToOutputTexel(vec4(texel.rgb * vColor, 1.0)).rgb;
      outColor = vec4(mix(srgbRgb, vFogColor, fog), 1.0);
    }
  `,
});
export const lavaMaterial = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  vertexColors: true,
  transparent: false,
  depthWrite: true,
  side: THREE.DoubleSide,
  fog: false,
  uniforms: {
    uMap: { value: lavaStripTex },
    uFrameA: lavaStripUniforms.uFrameA,
    uFrameB: lavaStripUniforms.uFrameB,
    uBlend: lavaStripUniforms.uBlend,
    uFrameCount: lavaStripUniforms.uFrameCount,
    customFogColor: customFogUniforms.fogColor,
    customSkyTopColor: customFogUniforms.skyTopColor,
    customHorizonHeight: customFogUniforms.horizonHeight,
    customFogNear: customFogUniforms.fogNear,
    customFogFar: customFogUniforms.fogFar,
  },
  vertexShader: `
    uniform vec3 customFogColor;
    uniform vec3 customSkyTopColor;
    uniform float customHorizonHeight;
    uniform float customFogNear;
    uniform float customFogFar;

    out vec2 vUv;
    out vec3 vColor;
    out vec3 vFogColor;
    out float vFogFactor;

    void main() {
      vUv = uv;
      vColor = color * 2.0;

      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vec4 mvPosition = viewMatrix * worldPos;
      gl_Position = projectionMatrix * mvPosition;

      float radialDist = length(mvPosition.xyz);
      vFogFactor = (radialDist - customFogNear) / (customFogFar - customFogNear);
      vec3 viewDir = normalize(worldPos.xyz - cameraPosition);
      float fogT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
      vFogColor = mix(customFogColor, customSkyTopColor, fogT);
    }
  `,
  fragmentShader: `
    precision highp float;
    uniform sampler2D uMap;
    uniform float uFrameA;
    uniform float uFrameB;
    uniform float uBlend;
    uniform float uFrameCount;

    in vec2 vUv;
    in vec3 vColor;
    in vec3 vFogColor;
    in float vFogFactor;

    out vec4 outColor;

    void main() {
      float va = (uFrameCount - 1.0 - uFrameA + vUv.y) / uFrameCount;
      float vb = (uFrameCount - 1.0 - uFrameB + vUv.y) / uFrameCount;
      vec4 texel = mix(
        texture(uMap, vec2(vUv.x, va)),
        texture(uMap, vec2(vUv.x, vb)),
        uBlend
      );
      float fog = clamp(vFogFactor, 0.0, 1.0);
      vec3 srgbRgb = linearToOutputTexel(vec4(texel.rgb * vColor, 1.0)).rgb;
      outColor = vec4(mix(srgbRgb, vFogColor, fog), 1.0);
    }
  `,
});

export const globalBlockGeometry = new THREE.BoxGeometry(
  BLOCK_SIZE,
  BLOCK_SIZE,
  BLOCK_SIZE,
);

// ===============================================
// 3. ТЕКСТУРЫ ДЛЯ ЧАСТИЦ, ДРОПА И ХОТБАРА
// ===============================================
function loadParticleTexture(path: string): THREE.Texture {
  const tex = new THREE.Texture();
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    tex.needsUpdate = true;
  };
  img.src = path;
  tex.image = img;
  return tex;
}
const loadedCrispTextures = new WeakSet<THREE.Texture>();
const crispLoadListeners = new WeakMap<THREE.Texture, Set<() => void>>();

function loadCrispBowTexture(path: string): THREE.CanvasTexture {
  const out = document.createElement("canvas");
  out.width = 16;
  out.height = 16;
  const tex = makeNearestCanvasTexture(out);
  tex.generateMipmaps = false;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return;

    if (w <= 32 && h <= 32) {
      out.width = w;
      out.height = h;
      const oCtx = out.getContext("2d");
      if (!oCtx) return;
      oCtx.imageSmoothingEnabled = false;
      oCtx.clearRect(0, 0, w, h);
      oCtx.drawImage(img, 0, 0, w, h);
    } else {
      const tmp = document.createElement("canvas");
      tmp.width = w;
      tmp.height = h;
      const tCtx = tmp.getContext("2d", { willReadFrequently: true });
      if (!tCtx) return;
      tCtx.drawImage(img, 0, 0, w, h);
      const src = tCtx.getImageData(0, 0, w, h).data;

      const oCtx = out.getContext("2d");
      if (!oCtx) return;
      const dstImg = oCtx.createImageData(16, 16);
      const dst = dstImg.data;

      for (let py = 0; py < 16; py++) {
        const sy = Math.min(h - 1, Math.floor(((py + 0.5) / 16) * h));
        for (let px = 0; px < 16; px++) {
          const sx = Math.min(w - 1, Math.floor(((px + 0.5) / 16) * w));
          const sIdx = (sy * w + sx) * 4;
          const dIdx = (py * 16 + px) * 4;
          dst[dIdx] = src[sIdx];
          dst[dIdx + 1] = src[sIdx + 1];
          dst[dIdx + 2] = src[sIdx + 2];
          dst[dIdx + 3] = src[sIdx + 3] > 128 ? 255 : 0;
        }
      }
      oCtx.putImageData(dstImg, 0, 0);
    }

    tex.needsUpdate = true;
    loadedCrispTextures.add(tex);
    const listeners = crispLoadListeners.get(tex);
    if (listeners) {
      listeners.forEach((cb) => cb());
      crispLoadListeners.delete(tex);
    }
  };
  img.src = path;

  return tex;
}
export const dirtTexture = loadParticleTexture(TEXTURE_URLS.dirt);
export const grassSideTexture = loadParticleTexture(TEXTURE_URLS.grassSide);
export const stoneTexture = loadParticleTexture(TEXTURE_URLS.stone);
export const oakLogSideTexture = loadParticleTexture(TEXTURE_URLS.oakLogSide);
export const oakLeavesTexture = loadParticleTexture(TEXTURE_URLS.oakLeaves);
export const oakLogTopTexture = loadParticleTexture(TEXTURE_URLS.oakLogTop);
export const cobbleTexture = loadParticleTexture(TEXTURE_URLS.cobblestone);
export const coalOreTexture = loadParticleTexture(TEXTURE_URLS.coalOre);
export const ironOreTexture = loadParticleTexture(TEXTURE_URLS.ironOre);
export const planksTexture = loadParticleTexture(TEXTURE_URLS.planks);
export const sandTexture = loadParticleTexture(TEXTURE_URLS.sand);
export const gravelTexture = loadParticleTexture(TEXTURE_URLS.gravel);
export const craftingTableTopTexture = loadParticleTexture(
  TEXTURE_URLS.craftingTop,
);
export const craftingTableSideTexture = loadParticleTexture(
  TEXTURE_URLS.craftingSide,
);
export const craftingTableSide1Texture = loadParticleTexture(
  TEXTURE_URLS.craftingSide1,
);
export const craftingTableBottomTexture = loadParticleTexture(
  TEXTURE_URLS.craftingBottom,
);
export const furnaceTopTexture = loadParticleTexture(TEXTURE_URLS.furnaceTop);
export const furnaceSideTexture = loadParticleTexture(TEXTURE_URLS.furnaceSide);
export const furnaceFrontOffTexture = loadParticleTexture(
  TEXTURE_URLS.furnaceFrontOff,
);
export const chestSmallFrontTexture = loadParticleTexture(
  TEXTURE_URLS.chestSmallFront,
);
export const chestSmallSideTexture = loadParticleTexture(
  TEXTURE_URLS.chestSmallSide,
);
export const chestSmallTopTexture = loadParticleTexture(
  TEXTURE_URLS.chestSmallTop,
);
export const chestBigFrontLeftTexture = loadParticleTexture(
  TEXTURE_URLS.chestBigFrontLeft,
);
export const chestBigFrontRightTexture = loadParticleTexture(
  TEXTURE_URLS.chestBigFrontRight,
);
export const chestBigBackLeftTexture = loadParticleTexture(
  TEXTURE_URLS.chestBigBackLeft,
);
export const chestBigBackRightTexture = loadParticleTexture(
  TEXTURE_URLS.chestBigBackRight,
);
export const FURNACE_FIRE_GIF_URL = TEXTURE_URLS.furnaceFireGif;
export const torchTexture = loadParticleTexture(TEXTURE_URLS.torch);
export const coalTexture = loadParticleTexture(TEXTURE_URLS.coal);
export const stickTexture = loadParticleTexture(TEXTURE_URLS.stick);
export const farmlandDryTexture = loadParticleTexture(TEXTURE_URLS.farmlandDry);
export const farmlandMoistTexture = loadParticleTexture(
  TEXTURE_URLS.farmlandMoist,
);
export const glassTexture = loadParticleTexture(TEXTURE_URLS.glass);
export const arrowEntityTexture = loadParticleTexture(TEXTURE_URLS.arrowEntity);
export const eggTexture = loadParticleTexture(TEXTURE_URLS.egg);
export const oakDoorBottomTexture = loadParticleTexture(
  TEXTURE_URLS.oakDoorBottom,
);
export const oakDoorTopTexture = loadParticleTexture(TEXTURE_URLS.oakDoorTop);
export const ironDoorBottomTexture = loadParticleTexture(
  TEXTURE_URLS.ironDoorBottom,
);
export const ironDoorTopTexture = loadParticleTexture(TEXTURE_URLS.ironDoorTop);
export const oakTrapdoorTexture = loadParticleTexture(TEXTURE_URLS.oakTrapdoor);
export const ironTrapdoorTexture = loadParticleTexture(
  TEXTURE_URLS.ironTrapdoor,
);
export const ladderTexture = loadParticleTexture(TEXTURE_URLS.ladder);
export const ironBarsTexture = loadParticleTexture(TEXTURE_URLS.ironBars);
function loadMobTexture(path: string): THREE.CanvasTexture {
  const out = document.createElement("canvas");
  out.width = 64;
  out.height = 32;
  const tex = makeNearestCanvasTexture(out);
  tex.generateMipmaps = false;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return;

    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    let src = new Uint8ClampedArray(imgData.data);
    const dst = imgData.data;

    const neighbors = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ] as const;

    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          if (src[idx + 3] >= 128) continue;

          let found = false;
          for (const [dx, dy] of neighbors) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const nIdx = (ny * w + nx) * 4;
            if (src[nIdx + 3] >= 128) {
              dst[idx] = src[nIdx];
              dst[idx + 1] = src[nIdx + 1];
              dst[idx + 2] = src[nIdx + 2];
              dst[idx + 3] = 255;
              found = true;
              break;
            }
          }
          if (!found && pass === 1) {
            dst[idx + 3] = 255;
          }
        }
      }
      src = new Uint8ClampedArray(dst);
    }

    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = path;

  return tex;
}

export const pigTexture = loadMobTexture(TEXTURE_URLS.pig);
pigTexture.generateMipmaps = false;

export const cowTexture = loadMobTexture(TEXTURE_URLS.cow);
cowTexture.generateMipmaps = false;

export const chickenTexture = loadParticleTexture(TEXTURE_URLS.chicken);
chickenTexture.generateMipmaps = false;

export const sheepTexture = loadMobTexture(TEXTURE_URLS.sheep);
sheepTexture.generateMipmaps = false;

export const sheepFurTexture = loadMobTexture(TEXTURE_URLS.sheepFur);
sheepFurTexture.generateMipmaps = false;

function loadBedTexture(path: string): THREE.CanvasTexture {
  const out = document.createElement("canvas");
  out.width = 64;
  out.height = 64;
  const tex = makeNearestCanvasTexture(out);
  tex.generateMipmaps = false;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return;

    const tmp = document.createElement("canvas");
    tmp.width = w;
    tmp.height = h;
    const tCtx = tmp.getContext("2d", { willReadFrequently: true });
    if (!tCtx) return;
    tCtx.imageSmoothingEnabled = false;
    tCtx.drawImage(img, 0, 0, w, h);

    const srcData = tCtx.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (srcData[(y * w + x) * 4 + 3] > 128) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const ctx = out.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 64, 64);

    if (maxX >= minX && maxY >= minY) {
      // Укладываем полезную развёртку кровати строго в (0, 0, 62, 44)
      ctx.drawImage(
        tmp,
        minX,
        minY,
        maxX - minX + 1,
        maxY - minY + 1,
        0,
        0,
        62,
        44,
      );
    } else {
      ctx.drawImage(tmp, 0, 0, w, h, 0, 0, 64, 64);
    }

    // Расширяем цвет на прозрачные края, чтобы не было тёмных рамок
    const imgData = ctx.getImageData(0, 0, 64, 64);
    let src = new Uint8ClampedArray(imgData.data);
    const dst = imgData.data;
    const neighbors = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ] as const;

    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
          const idx = (y * 64 + x) * 4;
          if (src[idx + 3] >= 128) continue;

          let found = false;
          for (const [dx, dy] of neighbors) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx >= 64 || ny < 0 || ny >= 64) continue;
            const nIdx = (ny * 64 + nx) * 4;
            if (src[nIdx + 3] >= 128) {
              dst[idx] = src[nIdx];
              dst[idx + 1] = src[nIdx + 1];
              dst[idx + 2] = src[nIdx + 2];
              dst[idx + 3] = 255;
              found = true;
              break;
            }
          }
          if (!found && pass === 1) {
            dst[idx + 3] = 255;
          }
        }
      }
      src = new Uint8ClampedArray(dst);
    }

    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = path;

  return tex;
}

export const bedTexture = loadBedTexture(TEXTURE_URLS.bed);

const bowPullTextures = [
  loadCrispBowTexture(TEXTURE_URLS.bow),
  loadCrispBowTexture(TEXTURE_URLS.bowPull0),
  loadCrispBowTexture(TEXTURE_URLS.bowPull1),
  loadCrispBowTexture(TEXTURE_URLS.bowPull2),
] as const;
const BLOCK_AND_ITEM_TEXTURES: Record<number, THREE.Texture> = {
  [BLOCK_DIRT]: dirtTexture,
  [BLOCK_STONE]: stoneTexture,
  [BLOCK_OAK_LOG]: oakLogSideTexture,
  [BLOCK_OAK_LEAVES]: oakLeavesTexture,
  [BLOCK_COBBLESTONE]: cobbleTexture,
  [BLOCK_COAL_ORE]: coalOreTexture,
  [BLOCK_IRON_ORE]: ironOreTexture,
  [BLOCK_OAK_PLANKS]: planksTexture,
  [BLOCK_SAND]: sandTexture,
  [BLOCK_GRAVEL]: gravelTexture,
  [ITEM_EGG]: eggTexture,
  [BLOCK_CRAFTING_TABLE]: craftingTableSideTexture,
  [ITEM_COAL]: coalTexture,
  [ITEM_STICK]: stickTexture,
  [BLOCK_FARMLAND]: farmlandDryTexture,
  [BLOCK_FARMLAND_MOIST]: farmlandMoistTexture,
  [BLOCK_GLASS]: glassTexture,
  [BLOCK_GLASS_PANE]: glassTexture,
  [BLOCK_IRON_BARS]: ironBarsTexture,
  [BLOCK_LADDER_EAST]: ladderTexture,
  [ITEM_BOW]: bowPullTextures[0],
};

const LAZY_ITEM_TEXTURE_URLS: Record<number, string> = {
  [ITEM_FLINT]: TEXTURE_URLS.flint,
  [ITEM_WOODEN_PICKAXE]: TEXTURE_URLS.woodenPickaxe,
  [ITEM_WOODEN_AXE]: TEXTURE_URLS.woodenAxe,
  [ITEM_WOODEN_SHOVEL]: TEXTURE_URLS.woodenShovel,
  [ITEM_WOODEN_SWORD]: TEXTURE_URLS.woodenSword,
  [ITEM_WOODEN_HOE]: TEXTURE_URLS.woodenHoe,
  [ITEM_STONE_PICKAXE]: TEXTURE_URLS.stonePickaxe,
  [ITEM_STONE_AXE]: TEXTURE_URLS.stoneAxe,
  [ITEM_STONE_SHOVEL]: TEXTURE_URLS.stoneShovel,
  [ITEM_STONE_SWORD]: TEXTURE_URLS.stoneSword,
  [ITEM_STONE_HOE]: TEXTURE_URLS.stoneHoe,
  [BLOCK_GOLD_ORE]: TEXTURE_URLS.goldOre,
  [BLOCK_DIAMOND_ORE]: TEXTURE_URLS.diamondOre,
  [ITEM_IRON_INGOT]: TEXTURE_URLS.ironIngot,
  [ITEM_GOLD_INGOT]: TEXTURE_URLS.goldIngot,
  [ITEM_DIAMOND]: TEXTURE_URLS.diamond,
  [ITEM_GOLDEN_PICKAXE]: TEXTURE_URLS.goldenPickaxe,
  [ITEM_GOLDEN_AXE]: TEXTURE_URLS.goldenAxe,
  [ITEM_GOLDEN_SHOVEL]: TEXTURE_URLS.goldenShovel,
  [ITEM_GOLDEN_SWORD]: TEXTURE_URLS.goldenSword,
  [ITEM_GOLDEN_HOE]: TEXTURE_URLS.goldenHoe,
  [ITEM_DIAMOND_PICKAXE]: TEXTURE_URLS.diamondPickaxe,
  [ITEM_DIAMOND_AXE]: TEXTURE_URLS.diamondAxe,
  [ITEM_DIAMOND_SHOVEL]: TEXTURE_URLS.diamondShovel,
  [ITEM_DIAMOND_SWORD]: TEXTURE_URLS.diamondSword,
  [ITEM_DIAMOND_HOE]: TEXTURE_URLS.diamondHoe,
  [ITEM_IRON_PICKAXE]: TEXTURE_URLS.ironPickaxe,
  [ITEM_IRON_AXE]: TEXTURE_URLS.ironAxe,
  [ITEM_IRON_SHOVEL]: TEXTURE_URLS.ironShovel,
  [ITEM_IRON_SWORD]: TEXTURE_URLS.ironSword,
  [ITEM_IRON_HOE]: TEXTURE_URLS.ironHoe,
  [BLOCK_IRON_BLOCK]: TEXTURE_URLS.ironBlock,
  [BLOCK_GOLD_BLOCK]: TEXTURE_URLS.goldBlock,
  [BLOCK_DIAMOND_BLOCK]: TEXTURE_URLS.diamondBlock,
  [ITEM_BUCKET]: TEXTURE_URLS.bucket,
  [ITEM_WATER_BUCKET]: TEXTURE_URLS.bucketWater,
  [ITEM_LAVA_BUCKET]: TEXTURE_URLS.bucketLava,
  [ITEM_MILK_BUCKET]: TEXTURE_URLS.bucketMilk,
  [ITEM_SUGAR]: TEXTURE_URLS.sugar,
  [BLOCK_CAKE]: TEXTURE_URLS.cakeItem,
  [ITEM_LEATHER_HELMET]: TEXTURE_URLS.leatherHelmet,
  [ITEM_LEATHER_CHESTPLATE]: TEXTURE_URLS.leatherChestplate,
  [ITEM_LEATHER_LEGGINGS]: TEXTURE_URLS.leatherLeggings,
  [ITEM_LEATHER_BOOTS]: TEXTURE_URLS.leatherBoots,
  [ITEM_IRON_HELMET]: TEXTURE_URLS.ironHelmet,
  [ITEM_IRON_CHESTPLATE]: TEXTURE_URLS.ironChestplate,
  [ITEM_IRON_LEGGINGS]: TEXTURE_URLS.ironLeggings,
  [ITEM_IRON_BOOTS]: TEXTURE_URLS.ironBoots,
  [ITEM_GOLDEN_HELMET]: TEXTURE_URLS.goldenHelmet,
  [ITEM_GOLDEN_CHESTPLATE]: TEXTURE_URLS.goldenChestplate,
  [ITEM_GOLDEN_LEGGINGS]: TEXTURE_URLS.goldenLeggings,
  [ITEM_GOLDEN_BOOTS]: TEXTURE_URLS.goldenBoots,
  [ITEM_DIAMOND_HELMET]: TEXTURE_URLS.diamondHelmet,
  [ITEM_DIAMOND_CHESTPLATE]: TEXTURE_URLS.diamondChestplate,
  [ITEM_DIAMOND_LEGGINGS]: TEXTURE_URLS.diamondLeggings,
  [ITEM_DIAMOND_BOOTS]: TEXTURE_URLS.diamondBoots,
  [BLOCK_ROSE]: TEXTURE_URLS.rose,
  [BLOCK_SHORT_GRASS]: TEXTURE_URLS.shortGrass,
  [BLOCK_TALL_GRASS]: TEXTURE_URLS.tallGrass,
  [BLOCK_SUGAR_CANE]: TEXTURE_URLS.caneItem,
  [BLOCK_WHEAT_0]: TEXTURE_URLS.wheatStage0,
  [BLOCK_WHEAT_1]: TEXTURE_URLS.wheatStage1,
  [BLOCK_WHEAT_2]: TEXTURE_URLS.wheatStage2,
  [BLOCK_WHEAT_3]: TEXTURE_URLS.wheatStage3,
  [BLOCK_WHEAT_4]: TEXTURE_URLS.wheatStage4,
  [BLOCK_WHEAT_5]: TEXTURE_URLS.wheatStage5,
  [BLOCK_WHEAT_6]: TEXTURE_URLS.wheatStage6,
  [BLOCK_WHEAT_7]: TEXTURE_URLS.wheatStage7,
  [ITEM_WHEAT_SEEDS]: TEXTURE_URLS.wheatSeed,
  [ITEM_WHEAT]: TEXTURE_URLS.wheatItem,
  [ITEM_BREAD]: TEXTURE_URLS.bread,
  [ITEM_PORK]: TEXTURE_URLS.pork,
  [ITEM_COOKED_PORK]: TEXTURE_URLS.cookedPork,
  [ITEM_LEATHER]: TEXTURE_URLS.leather,
  [ITEM_BEEF]: TEXTURE_URLS.beef,
  [ITEM_COOKED_BEEF]: TEXTURE_URLS.cookedBeef,
  [ITEM_FEATHER]: TEXTURE_URLS.feather,
  [ITEM_RAW_CHICKEN]: TEXTURE_URLS.rawChicken,
  [ITEM_COOKED_CHICKEN]: TEXTURE_URLS.cookedChicken,
  [BLOCK_OAK_DOOR]: TEXTURE_URLS.oakDoorIcon,
  [BLOCK_IRON_DOOR]: TEXTURE_URLS.ironDoorIcon,
  [ITEM_ARROW]: TEXTURE_URLS.arrowItem,
  [BLOCK_WOOL_WHITE]: TEXTURE_URLS.woolWhite,
  [ITEM_SHEARS]: TEXTURE_URLS.shears,
  [BLOCK_BED]: TEXTURE_URLS.bedItem,
  [ITEM_CARROT]: TEXTURE_URLS.carrot,
  [BLOCK_CARROT_0]: TEXTURE_URLS.carrotStage0,
  [BLOCK_CARROT_1]: TEXTURE_URLS.carrotStage1,
  [BLOCK_CARROT_2]: TEXTURE_URLS.carrotStage2,
  [BLOCK_CARROT_3]: TEXTURE_URLS.carrotStage3,
  [ITEM_GOLD_NUGGET]: TEXTURE_URLS.goldNugget,
  [ITEM_GOLD_CARROT]: TEXTURE_URLS.goldCarrot,
  [ITEM_APPLE]: TEXTURE_URLS.apple,
  [ITEM_FLINT_AND_STEEL]: TEXTURE_URLS.flintAndSteel,
};

function getLazyTexture(id: number): THREE.Texture {
  let tex = BLOCK_AND_ITEM_TEXTURES[id];
  if (tex) return tex;
  const url = LAZY_ITEM_TEXTURE_URLS[id];
  if (url) {
    tex = loadParticleTexture(url);
    BLOCK_AND_ITEM_TEXTURES[id] = tex;
    return tex;
  }
  return dirtTexture;
}

export function getBlockTexture(blockType: number): THREE.Texture {
  if (isTorchBlock(blockType)) return torchTexture;
  if (isWaterBlock(blockType)) return waterTexture;
  if (isLavaBlock(blockType)) return lavaTexture;
  if (isFurnaceBlock(blockType)) return furnaceSideTexture;
  if (isChestBlock(blockType)) return chestSmallSideTexture;
  if (isOakDoor(blockType)) return getLazyTexture(BLOCK_OAK_DOOR);
  if (isIronDoor(blockType)) return getLazyTexture(BLOCK_IRON_DOOR);
  if (isLadderBlock(blockType)) return ladderTexture;
  if (blockType === BLOCK_IRON_BARS) return ironBarsTexture;
  if (blockType === BLOCK_COBBLESTONE_WALL) return cobbleTexture;
  if (blockType === BLOCK_STONE_WALL) return stoneTexture;
  if (isCakeBlock(blockType)) return getLazyTexture(BLOCK_CAKE);
  if (isBedBlock(blockType)) return getLazyTexture(BLOCK_BED);
  if (isLeverBlock(blockType)) return cobbleTexture;
  if (isButtonBlock(blockType)) {
    return getButtonBaseId(blockType) === BLOCK_STONE_BUTTON
      ? stoneTexture
      : planksTexture;
  }
  if (isPressurePlateBlock(blockType)) {
    const base = getPressurePlateBaseId(blockType);
    if (base === BLOCK_OAK_PRESSURE_PLATE) return planksTexture;
    if (base === BLOCK_STONE_PRESSURE_PLATE) return stoneTexture;
    if (base === BLOCK_IRON_PRESSURE_PLATE)
      return getLazyTexture(BLOCK_IRON_BLOCK);
    if (base === BLOCK_GOLD_PRESSURE_PLATE)
      return getLazyTexture(BLOCK_GOLD_BLOCK);
  }
  if (isSlabBlock(blockType)) {
    const base = getSlabBaseId(blockType);
    if (base === BLOCK_STONE_SLAB) return stoneTexture;
    if (base === BLOCK_COBBLESTONE_SLAB) return cobbleTexture;
    return planksTexture;
  }
  if (isStairBlock(blockType)) {
    const base = getStairBaseId(blockType);
    if (base === BLOCK_STONE_STAIRS_SOUTH) return stoneTexture;
    if (base === BLOCK_COBBLESTONE_STAIRS_SOUTH) return cobbleTexture;
    return planksTexture;
  }
  if (isWoodDecoBlock(blockType)) return planksTexture;
  return getLazyTexture(blockType);
}
const iconUrlCache: Record<number, string> = {
  [BLOCK_GRASS]: TEXTURE_URLS.grassSide,
  [BLOCK_DIRT]: TEXTURE_URLS.dirt,
  [BLOCK_STONE]: TEXTURE_URLS.stone,
  [BLOCK_OAK_LOG]: TEXTURE_URLS.oakLogSide,
  [BLOCK_OAK_LEAVES]: TEXTURE_URLS.oakLeaves,
  [BLOCK_COBBLESTONE]: TEXTURE_URLS.cobblestone,
  [BLOCK_COAL_ORE]: TEXTURE_URLS.coalOre,
  [BLOCK_IRON_ORE]: TEXTURE_URLS.ironOre,
  [BLOCK_OAK_PLANKS]: TEXTURE_URLS.planks,
  [BLOCK_SAND]: TEXTURE_URLS.sand,
  [BLOCK_GRAVEL]: TEXTURE_URLS.gravel,
  [ITEM_FLINT]: TEXTURE_URLS.flint,
  [ITEM_EGG]: TEXTURE_URLS.egg,
  [BLOCK_TORCH]: TEXTURE_URLS.torch,
  [BLOCK_CRAFTING_TABLE]: TEXTURE_URLS.craftingTop,
  [BLOCK_FURNACE]: TEXTURE_URLS.furnaceFrontOff,
  [BLOCK_CHEST_SOUTH]: TEXTURE_URLS.chestSmallFront,
  [BLOCK_OAK_DOOR]: TEXTURE_URLS.oakDoorIcon,
  [BLOCK_IRON_DOOR]: TEXTURE_URLS.ironDoorIcon,
  [BLOCK_OAK_TRAPDOOR]: TEXTURE_URLS.oakTrapdoor,
  [BLOCK_IRON_TRAPDOOR]: TEXTURE_URLS.ironTrapdoor,
  [BLOCK_IRON_BARS]: TEXTURE_URLS.ironBars,
  [BLOCK_LADDER_EAST]: TEXTURE_URLS.ladder,
  [ITEM_COAL]: TEXTURE_URLS.coal,
  [ITEM_STICK]: TEXTURE_URLS.stick,
  [ITEM_WOODEN_PICKAXE]: TEXTURE_URLS.woodenPickaxe,
  [ITEM_WOODEN_AXE]: TEXTURE_URLS.woodenAxe,
  [ITEM_WOODEN_SHOVEL]: TEXTURE_URLS.woodenShovel,
  [ITEM_WOODEN_SWORD]: TEXTURE_URLS.woodenSword,
  [ITEM_WOODEN_HOE]: TEXTURE_URLS.woodenHoe,
  [ITEM_STONE_PICKAXE]: TEXTURE_URLS.stonePickaxe,
  [ITEM_STONE_AXE]: TEXTURE_URLS.stoneAxe,
  [ITEM_STONE_SHOVEL]: TEXTURE_URLS.stoneShovel,
  [ITEM_STONE_SWORD]: TEXTURE_URLS.stoneSword,
  [ITEM_STONE_HOE]: TEXTURE_URLS.stoneHoe,
  [BLOCK_GOLD_ORE]: TEXTURE_URLS.goldOre,
  [BLOCK_DIAMOND_ORE]: TEXTURE_URLS.diamondOre,
  [ITEM_IRON_INGOT]: TEXTURE_URLS.ironIngot,
  [ITEM_GOLD_INGOT]: TEXTURE_URLS.goldIngot,
  [ITEM_DIAMOND]: TEXTURE_URLS.diamond,
  [ITEM_GOLDEN_PICKAXE]: TEXTURE_URLS.goldenPickaxe,
  [ITEM_GOLDEN_AXE]: TEXTURE_URLS.goldenAxe,
  [ITEM_GOLDEN_SHOVEL]: TEXTURE_URLS.goldenShovel,
  [ITEM_GOLDEN_SWORD]: TEXTURE_URLS.goldenSword,
  [ITEM_GOLDEN_HOE]: TEXTURE_URLS.goldenHoe,
  [ITEM_DIAMOND_PICKAXE]: TEXTURE_URLS.diamondPickaxe,
  [ITEM_DIAMOND_AXE]: TEXTURE_URLS.diamondAxe,
  [ITEM_DIAMOND_SHOVEL]: TEXTURE_URLS.diamondShovel,
  [ITEM_DIAMOND_SWORD]: TEXTURE_URLS.diamondSword,
  [ITEM_DIAMOND_HOE]: TEXTURE_URLS.diamondHoe,
  [ITEM_IRON_PICKAXE]: TEXTURE_URLS.ironPickaxe,
  [ITEM_IRON_AXE]: TEXTURE_URLS.ironAxe,
  [ITEM_IRON_SHOVEL]: TEXTURE_URLS.ironShovel,
  [ITEM_IRON_SWORD]: TEXTURE_URLS.ironSword,
  [ITEM_IRON_HOE]: TEXTURE_URLS.ironHoe,
  [BLOCK_IRON_BLOCK]: TEXTURE_URLS.ironBlock,
  [BLOCK_GOLD_BLOCK]: TEXTURE_URLS.goldBlock,
  [BLOCK_DIAMOND_BLOCK]: TEXTURE_URLS.diamondBlock,
  [BLOCK_WATER]: waterCanvas.toDataURL(),
  [ITEM_BUCKET]: TEXTURE_URLS.bucket,
  [ITEM_WATER_BUCKET]: TEXTURE_URLS.bucketWater,
  [ITEM_LAVA_BUCKET]: TEXTURE_URLS.bucketLava,
  [ITEM_MILK_BUCKET]: TEXTURE_URLS.bucketMilk,
  [ITEM_SUGAR]: TEXTURE_URLS.sugar,
  [BLOCK_CAKE]: TEXTURE_URLS.cakeItem,
  [BLOCK_LEVER]: leverIconCanvas.toDataURL(),
  [ITEM_LEATHER_HELMET]: TEXTURE_URLS.leatherHelmet,
  [ITEM_LEATHER_CHESTPLATE]: TEXTURE_URLS.leatherChestplate,
  [ITEM_LEATHER_LEGGINGS]: TEXTURE_URLS.leatherLeggings,
  [ITEM_LEATHER_BOOTS]: TEXTURE_URLS.leatherBoots,
  [ITEM_IRON_HELMET]: TEXTURE_URLS.ironHelmet,
  [ITEM_IRON_CHESTPLATE]: TEXTURE_URLS.ironChestplate,
  [ITEM_IRON_LEGGINGS]: TEXTURE_URLS.ironLeggings,
  [ITEM_IRON_BOOTS]: TEXTURE_URLS.ironBoots,
  [ITEM_GOLDEN_HELMET]: TEXTURE_URLS.goldenHelmet,
  [ITEM_GOLDEN_CHESTPLATE]: TEXTURE_URLS.goldenChestplate,
  [ITEM_GOLDEN_LEGGINGS]: TEXTURE_URLS.goldenLeggings,
  [ITEM_GOLDEN_BOOTS]: TEXTURE_URLS.goldenBoots,
  [ITEM_DIAMOND_HELMET]: TEXTURE_URLS.diamondHelmet,
  [ITEM_DIAMOND_CHESTPLATE]: TEXTURE_URLS.diamondChestplate,
  [ITEM_DIAMOND_LEGGINGS]: TEXTURE_URLS.diamondLeggings,
  [ITEM_DIAMOND_BOOTS]: TEXTURE_URLS.diamondBoots,
  [BLOCK_FARMLAND]: TEXTURE_URLS.farmlandDry,
  [BLOCK_FARMLAND_MOIST]: TEXTURE_URLS.farmlandMoist,
  [BLOCK_ROSE]: TEXTURE_URLS.rose,
  [BLOCK_SHORT_GRASS]: TEXTURE_URLS.shortGrass,
  [BLOCK_TALL_GRASS]: TEXTURE_URLS.tallGrass,
  [BLOCK_SUGAR_CANE]: TEXTURE_URLS.caneItem,
  [ITEM_WHEAT_SEEDS]: TEXTURE_URLS.wheatSeed,
  [ITEM_WHEAT]: TEXTURE_URLS.wheatItem,
  [ITEM_BREAD]: TEXTURE_URLS.bread,
  [ITEM_PORK]: TEXTURE_URLS.pork,
  [ITEM_COOKED_PORK]: TEXTURE_URLS.cookedPork,
  [ITEM_LEATHER]: TEXTURE_URLS.leather,
  [ITEM_BEEF]: TEXTURE_URLS.beef,
  [ITEM_COOKED_BEEF]: TEXTURE_URLS.cookedBeef,
  [ITEM_FEATHER]: TEXTURE_URLS.feather,
  [ITEM_RAW_CHICKEN]: TEXTURE_URLS.rawChicken,
  [ITEM_COOKED_CHICKEN]: TEXTURE_URLS.cookedChicken,
  [BLOCK_GLASS]: TEXTURE_URLS.glass,
  [BLOCK_GLASS_PANE]: TEXTURE_URLS.glass,
  [ITEM_BOW]: TEXTURE_URLS.bow,
  [ITEM_ARROW]: TEXTURE_URLS.arrowItem,
  [BLOCK_WOOL_WHITE]: TEXTURE_URLS.woolWhite,
  [ITEM_SHEARS]: TEXTURE_URLS.shears,
  [BLOCK_BED]: TEXTURE_URLS.bedItem,
  [ITEM_CARROT]: TEXTURE_URLS.carrot,
  [ITEM_GOLD_NUGGET]: TEXTURE_URLS.goldNugget,
  [ITEM_GOLD_CARROT]: TEXTURE_URLS.goldCarrot,
  [ITEM_APPLE]: TEXTURE_URLS.apple,
  [ITEM_FLINT_AND_STEEL]: TEXTURE_URLS.flintAndSteel,
};
const torchIconImg = new Image();
torchIconImg.crossOrigin = "anonymous";
torchIconImg.onload = () => {
  const w = torchIconImg.naturalWidth;
  const h = torchIconImg.naturalHeight;
  if (!w || !h) return;

  try {
    const tmp = document.createElement("canvas");
    tmp.width = w;
    tmp.height = h;
    const tCtx = tmp.getContext("2d", { willReadFrequently: true });
    if (!tCtx) return;
    tCtx.drawImage(torchIconImg, 0, 0);

    const pixels = tCtx.getImageData(0, 0, w, h).data;
    let minX = w,
      minY = h,
      maxX = -1,
      maxY = -1;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (pixels[(y * w + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX >= minX && maxY >= minY) {
      const cropW = maxX - minX + 1;
      const cropH = maxY - minY + 1;
      const side = Math.ceil(Math.max(cropW, cropH) * 1.15);

      const out = document.createElement("canvas");
      out.width = side;
      out.height = side;
      const oCtx = out.getContext("2d")!;
      oCtx.imageSmoothingEnabled = false;
      const dx = Math.floor((side - cropW) / 2);
      const dy = Math.floor((side - cropH) / 2);
      oCtx.drawImage(tmp, minX, minY, cropW, cropH, dx, dy, cropW, cropH);

      iconUrlCache[BLOCK_TORCH] = out.toDataURL();
      window.dispatchEvent(new CustomEvent("block-icons-updated"));
    }
  } catch {
    // Оставляем исходный URL при ошибке чтения пикселей
  }
};
torchIconImg.src = TEXTURE_URLS.torch;

// Временный фолбэк до загрузки Oak-planks__texture_.webp
iconUrlCache[BLOCK_OAK_SLAB] = TEXTURE_URLS.planks;
iconUrlCache[BLOCK_OAK_STAIRS_SOUTH] = TEXTURE_URLS.planks;
iconUrlCache[BLOCK_OAK_FENCE] = TEXTURE_URLS.planks;
iconUrlCache[BLOCK_OAK_FENCE_GATE_Z] = TEXTURE_URLS.planks;
iconUrlCache[BLOCK_OAK_PRESSURE_PLATE] = TEXTURE_URLS.planks;
iconUrlCache[BLOCK_STONE_PRESSURE_PLATE] = TEXTURE_URLS.stone;
iconUrlCache[BLOCK_IRON_PRESSURE_PLATE] = TEXTURE_URLS.ironBlock;
iconUrlCache[BLOCK_GOLD_PRESSURE_PLATE] = TEXTURE_URLS.goldBlock;
iconUrlCache[BLOCK_OAK_BUTTON] = TEXTURE_URLS.planks;
iconUrlCache[BLOCK_STONE_BUTTON] = TEXTURE_URLS.stone;
iconUrlCache[BLOCK_COBBLESTONE_WALL] = TEXTURE_URLS.cobblestone;
iconUrlCache[BLOCK_STONE_WALL] = TEXTURE_URLS.stone;
function drawTexturedFace(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  shade: number,
) {
  ctx.save();
  ctx.transform(a, b, c, d, e, f);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 1, 1);
  if (shade < 1) {
    ctx.fillStyle = `rgba(0,0,0,${(1 - shade).toFixed(2)})`;
    ctx.fillRect(0, 0, 1, 1);
  }
  ctx.restore();
}
const ISO_SCALE = 1.66;
const ISO_BASE_Y = 45;
const isoPt = (x: number, y: number, z: number): readonly [number, number] => [
  32 + (x - z) * ISO_SCALE,
  ISO_BASE_Y + (x + z - 16) * (ISO_SCALE * 0.5) - y * ISO_SCALE,
];

function drawIsoQuad(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  p00: readonly [number, number],
  p10: readonly [number, number],
  p01: readonly [number, number],
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  shade: number,
) {
  drawTexturedFace(
    ctx,
    img,
    p10[0] - p00[0],
    p10[1] - p00[1],
    p01[0] - p00[0],
    p01[1] - p00[1],
    p00[0],
    p00[1],
    sx,
    sy,
    sw,
    sh,
    shade,
  );
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const sxX = (x0 / 16) * iw;
  const swX = Math.max(1, ((x1 - x0) / 16) * iw);
  const sxZ = (z0 / 16) * iw;
  const swZ = Math.max(1, ((z1 - z0) / 16) * iw);
  const syZ = (z0 / 16) * ih;
  const shZ = Math.max(1, ((z1 - z0) / 16) * ih);
  const syY = ((16 - y1) / 16) * ih;
  const shY = Math.max(1, ((y1 - y0) / 16) * ih);

  // Передняя-левая грань (+Z)
  drawIsoQuad(
    ctx,
    img,
    isoPt(x0, y1, z1),
    isoPt(x1, y1, z1),
    isoPt(x0, y0, z1),
    sxX,
    syY,
    swX,
    shY,
    0.85,
  );
  // Передняя-правая грань (+X)
  drawIsoQuad(
    ctx,
    img,
    isoPt(x1, y1, z1),
    isoPt(x1, y1, z0),
    isoPt(x1, y0, z1),
    sxZ,
    syY,
    swZ,
    shY,
    0.66,
  );
  // Верхняя грань (+Y)
  drawIsoQuad(
    ctx,
    img,
    isoPt(x0, y1, z0),
    isoPt(x1, y1, z0),
    isoPt(x0, y1, z1),
    sxX,
    syZ,
    swX,
    shZ,
    1.0,
  );
}

function makeIsoIcon(draw: (ctx: CanvasRenderingContext2D) => void): string {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  return c.toDataURL();
}

function registerMaterialIcons(
  url: string,
  builders: (img: HTMLImageElement) => void,
) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    builders(img);
    window.dispatchEvent(new CustomEvent("block-icons-updated"));
  };
  img.src = url;
}

registerMaterialIcons(TEXTURE_URLS.planks, (img) => {
  // Полублок (пол-куба)
  iconUrlCache[BLOCK_OAK_SLAB] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 16, 0, 8, 0, 16);
  });
  // Ступеньки (настоящие объёмные 3D-ступеньки)
  iconUrlCache[BLOCK_OAK_STAIRS_SOUTH] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 16, 0, 8, 0, 8);
    drawIsoBox(ctx, img, 0, 16, 8, 16, 0, 8);
    drawIsoBox(ctx, img, 0, 16, 0, 8, 8, 16);
  });
  // Забор (2 столбика + 2 перекладины)
  iconUrlCache[BLOCK_OAK_FENCE] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 6, 10, 0, 15, 0, 4);
    drawIsoBox(ctx, img, 7, 9, 4, 7, 4, 12);
    drawIsoBox(ctx, img, 7, 9, 10, 13, 4, 12);
    drawIsoBox(ctx, img, 6, 10, 0, 15, 12, 16);
  });
  // Калитка (2 стойки + перекладины + защёлка)
  iconUrlCache[BLOCK_OAK_FENCE_GATE_Z] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 2, 4, 15, 6, 10);
    drawIsoBox(ctx, img, 2, 14, 5, 8, 7, 9);
    drawIsoBox(ctx, img, 7, 9, 8, 11, 7, 9);
    drawIsoBox(ctx, img, 2, 14, 11, 14, 7, 9);
    drawIsoBox(ctx, img, 14, 16, 4, 15, 6, 10);
  });
  // Нажимная плита (тонкая 2/16 пластинка — заметно тоньше полублока)
  iconUrlCache[BLOCK_OAK_PRESSURE_PLATE] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 1, 15, 1, 3.2, 1, 15);
  });
  // Кнопка (маленькая объёмная кнопка по центру)
  iconUrlCache[BLOCK_OAK_BUTTON] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 4.5, 11.5, 5, 9.5, 5.5, 10.5);
  });
});

registerMaterialIcons(TEXTURE_URLS.stone, (img) => {
  iconUrlCache[BLOCK_STONE_SLAB] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 16, 0, 8, 0, 16);
  });
  iconUrlCache[BLOCK_STONE_STAIRS_SOUTH] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 16, 0, 8, 0, 8);
    drawIsoBox(ctx, img, 0, 16, 8, 16, 0, 8);
    drawIsoBox(ctx, img, 0, 16, 0, 8, 8, 16);
  });
  iconUrlCache[BLOCK_STONE_PRESSURE_PLATE] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 1, 15, 1, 3.2, 1, 15);
  });
  iconUrlCache[BLOCK_STONE_BUTTON] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 4.5, 11.5, 5, 9.5, 5.5, 10.5);
  });
  iconUrlCache[BLOCK_STONE_WALL] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 4, 0, 13, 5, 11);
    drawIsoBox(ctx, img, 4, 12, 0, 16, 4, 12);
    drawIsoBox(ctx, img, 12, 16, 0, 13, 5, 11);
  });
});

registerMaterialIcons(TEXTURE_URLS.cobblestone, (img) => {
  iconUrlCache[BLOCK_COBBLESTONE_SLAB] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 16, 0, 8, 0, 16);
  });
  iconUrlCache[BLOCK_COBBLESTONE_STAIRS_SOUTH] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 16, 0, 8, 0, 8);
    drawIsoBox(ctx, img, 0, 16, 8, 16, 0, 8);
    drawIsoBox(ctx, img, 0, 16, 0, 8, 8, 16);
  });
  iconUrlCache[BLOCK_COBBLESTONE_WALL] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 0, 4, 0, 13, 5, 11);
    drawIsoBox(ctx, img, 4, 12, 0, 16, 4, 12);
    drawIsoBox(ctx, img, 12, 16, 0, 13, 5, 11);
  });
});

registerMaterialIcons(TEXTURE_URLS.ironBlock, (img) => {
  iconUrlCache[BLOCK_IRON_PRESSURE_PLATE] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 1, 15, 1, 3.2, 1, 15);
  });
});

registerMaterialIcons(TEXTURE_URLS.goldBlock, (img) => {
  iconUrlCache[BLOCK_GOLD_PRESSURE_PLATE] = makeIsoIcon((ctx) => {
    drawIsoBox(ctx, img, 1, 15, 1, 3.2, 1, 15);
  });
});
export function getBlockIconUrl(blockType: number): string {
  if (isTorchBlock(blockType)) return iconUrlCache[BLOCK_TORCH];
  if (isFurnaceBlock(blockType)) return iconUrlCache[BLOCK_FURNACE];
  if (isChestBlock(blockType)) return iconUrlCache[BLOCK_CHEST_SOUTH];
  if (isOakDoor(blockType)) return iconUrlCache[BLOCK_OAK_DOOR] ?? "";
  if (isIronDoor(blockType)) return iconUrlCache[BLOCK_IRON_DOOR] ?? "";
  if (isLadderBlock(blockType)) return iconUrlCache[BLOCK_LADDER_EAST] ?? "";
  if (isCakeBlock(blockType)) return iconUrlCache[BLOCK_CAKE] ?? "";
  if (isBedBlock(blockType)) return iconUrlCache[BLOCK_BED] ?? "";
  if (isLeverBlock(blockType)) return iconUrlCache[BLOCK_LEVER] ?? "";
  if (isTrapdoorBlock(blockType)) {
    return (
      iconUrlCache[
        isIronTrapdoor(blockType) ? BLOCK_IRON_TRAPDOOR : BLOCK_OAK_TRAPDOOR
      ] ?? ""
    );
  }
  if (isButtonBlock(blockType)) {
    return iconUrlCache[getButtonBaseId(blockType)] ?? "";
  }
  if (isPressurePlateBlock(blockType)) {
    return iconUrlCache[getPressurePlateBaseId(blockType)] ?? "";
  }
  if (isSlabBlock(blockType))
    return iconUrlCache[getSlabBaseId(blockType)] ?? "";
  if (isStairBlock(blockType))
    return iconUrlCache[getStairBaseId(blockType)] ?? "";
  if (isFenceBlock(blockType)) return iconUrlCache[BLOCK_OAK_FENCE] ?? "";
  if (isFenceGateBlock(blockType))
    return iconUrlCache[BLOCK_OAK_FENCE_GATE_Z] ?? "";
  return iconUrlCache[blockType] ?? "";
}

type FaceTextures6 = readonly [
  THREE.Texture,
  THREE.Texture,
  THREE.Texture,
  THREE.Texture,
  THREE.Texture,
  THREE.Texture,
];

const TORCH_DROP_TEXTURES: FaceTextures6 = [
  torchHeldSideTexture,
  torchHeldSideTexture,
  torchFlameTexture,
  torchWoodBottomTexture,
  torchHeldSideTexture,
  torchHeldSideTexture,
];

const MULTI_FACE_DROP_TEXTURES: Record<number, FaceTextures6> = {
  [BLOCK_GRASS]: [
    grassSideTexture,
    grassSideTexture,
    grassTopTexture,
    dirtTexture,
    grassSideTexture,
    grassSideTexture,
  ],
  [BLOCK_CRAFTING_TABLE]: [
    craftingTableSideTexture,
    craftingTableSideTexture,
    craftingTableTopTexture,
    craftingTableBottomTexture,
    craftingTableSide1Texture,
    craftingTableSide1Texture,
  ],
  [BLOCK_FURNACE]: [
    furnaceSideTexture,
    furnaceSideTexture,
    furnaceTopTexture,
    furnaceTopTexture,
    furnaceFrontOffTexture,
    furnaceSideTexture,
  ],
  [BLOCK_CHEST_SOUTH]: [
    chestSmallSideTexture,
    chestSmallSideTexture,
    chestSmallTopTexture,
    chestSmallTopTexture,
    chestSmallFrontTexture,
    chestSmallSideTexture,
  ],
  [BLOCK_OAK_LOG]: [
    oakLogSideTexture,
    oakLogSideTexture,
    oakLogTopTexture,
    oakLogTopTexture,
    oakLogSideTexture,
    oakLogSideTexture,
  ],
  [BLOCK_FARMLAND]: [
    dirtTexture,
    dirtTexture,
    farmlandDryTexture,
    dirtTexture,
    dirtTexture,
    dirtTexture,
  ],
  [BLOCK_FARMLAND_MOIST]: [
    dirtTexture,
    dirtTexture,
    farmlandMoistTexture,
    dirtTexture,
    dirtTexture,
    dirtTexture,
  ],
};

const droppedItemMaterialsCache: Record<
  number,
  THREE.Material | THREE.Material[]
> = {};

export function getDroppedItemMaterials(
  blockType: number,
): THREE.Material | THREE.Material[] {
  if (droppedItemMaterialsCache[blockType]) {
    return droppedItemMaterialsCache[blockType];
  }
  if (isTrapdoorBlock(blockType)) {
    droppedItemMaterialsCache[blockType] = new THREE.MeshBasicMaterial({
      map: isIronTrapdoor(blockType) ? ironTrapdoorTexture : oakTrapdoorTexture,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    return droppedItemMaterialsCache[blockType];
  }
  if (isDoorBlock(blockType)) {
    const isIron = isIronDoor(blockType);
    droppedItemMaterialsCache[blockType] = [
      new THREE.MeshBasicMaterial({
        map: isIron ? ironDoorBottomTexture : oakDoorBottomTexture,
      }),
      new THREE.MeshBasicMaterial({
        map: isIron ? ironDoorTopTexture : oakDoorTopTexture,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      }),
    ];
    return droppedItemMaterialsCache[blockType];
  }

  const lookupType = isFurnaceBlock(blockType)
    ? BLOCK_FURNACE
    : isChestBlock(blockType)
      ? BLOCK_CHEST_SOUTH
      : blockType;

  if (isLeverBlock(blockType)) {
    droppedItemMaterialsCache[blockType] = [
      cobbleTexture,
      leverHeldSideTexture,
      leverTipTexture,
      torchWoodBottomTexture,
    ].map((map) => new THREE.MeshBasicMaterial({ map }));
    return droppedItemMaterialsCache[blockType];
  }
  const faceTextures = isTorchBlock(blockType)
    ? TORCH_DROP_TEXTURES
    : MULTI_FACE_DROP_TEXTURES[lookupType];

  if (faceTextures) {
    droppedItemMaterialsCache[blockType] = faceTextures.map(
      (map) => new THREE.MeshBasicMaterial({ map }),
    );
  } else {
    const tex = getBlockTexture(blockType);
    const isFlatItem =
      !isPlaceableItem(blockType) ||
      isPlantBlock(blockType) ||
      blockType === BLOCK_GLASS_PANE ||
      blockType === BLOCK_IRON_BARS ||
      isLadderBlock(blockType) ||
      isCakeBlock(blockType) ||
      isBedBlock(blockType);
    if (isFlatItem) {
      droppedItemMaterialsCache[blockType] = [
        new THREE.MeshBasicMaterial({
          map: tex,
          alphaTest: 0.5,
          vertexColors: true,
        }),
        droppedSideMaterial,
      ];
    } else {
      const isGlass = blockType === BLOCK_GLASS;
      droppedItemMaterialsCache[blockType] = new THREE.MeshBasicMaterial({
        map: tex,
        alphaTest: isGlass ? 0.5 : 0,
        side: isGlass ? THREE.DoubleSide : THREE.FrontSide,
      });
    }
  }

  return droppedItemMaterialsCache[blockType];
}
const TORCH_HELD_TEXTURES: FaceTextures6 = [
  torchHeldSideTexture,
  torchHeldSideTexture,
  torchFlameTexture,
  torchWoodBottomTexture,
  torchHeldSideTexture,
  torchHeldSideTexture,
];

const heldItemMaterialsCache: Record<
  number,
  THREE.Material | THREE.Material[]
> = {};

export function getHeldItemMaterials(
  blockType: number,
): THREE.Material | THREE.Material[] {
  if (heldItemMaterialsCache[blockType]) {
    return heldItemMaterialsCache[blockType];
  }
  if (isTrapdoorBlock(blockType)) {
    heldItemMaterialsCache[blockType] = new THREE.MeshLambertMaterial({
      map: isIronTrapdoor(blockType) ? ironTrapdoorTexture : oakTrapdoorTexture,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });
    return heldItemMaterialsCache[blockType];
  }
  if (isDoorBlock(blockType)) {
    const isIron = isIronDoor(blockType);
    heldItemMaterialsCache[blockType] = [
      new THREE.MeshLambertMaterial({
        map: isIron ? ironDoorBottomTexture : oakDoorBottomTexture,
      }),
      new THREE.MeshLambertMaterial({
        map: isIron ? ironDoorTopTexture : oakDoorTopTexture,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      }),
    ];
    return heldItemMaterialsCache[blockType];
  }
  if (isLeverBlock(blockType)) {
    heldItemMaterialsCache[blockType] = [
      cobbleTexture,
      leverHeldSideTexture,
      leverTipTexture,
      torchWoodBottomTexture,
    ].map((map) => new THREE.MeshLambertMaterial({ map }));
    return heldItemMaterialsCache[blockType];
  }
  const lookupType = isFurnaceBlock(blockType)
    ? BLOCK_FURNACE
    : isChestBlock(blockType)
      ? BLOCK_CHEST_SOUTH
      : blockType;
  if (isTorchBlock(blockType)) {
    heldItemMaterialsCache[blockType] = TORCH_HELD_TEXTURES.map(
      (map, idx) =>
        new THREE.MeshLambertMaterial({
          map,
          emissive: idx === 2 ? new THREE.Color(0x553300) : new THREE.Color(0),
        }),
    );
  } else if (MULTI_FACE_DROP_TEXTURES[lookupType]) {
    heldItemMaterialsCache[blockType] = MULTI_FACE_DROP_TEXTURES[
      lookupType
    ].map((map) => new THREE.MeshLambertMaterial({ map }));
  } else {
    const tex = getBlockTexture(blockType);
    const isFlatItem =
      !isPlaceableItem(blockType) ||
      isPlantBlock(blockType) ||
      blockType === BLOCK_GLASS_PANE ||
      blockType === BLOCK_IRON_BARS ||
      isLadderBlock(blockType) ||
      isCakeBlock(blockType) ||
      isBedBlock(blockType);
    const isLeaves = blockType === BLOCK_OAK_LEAVES;

    if (isFlatItem) {
      heldItemMaterialsCache[blockType] = [
        new THREE.MeshLambertMaterial({
          map: tex,
          alphaTest: 0.5,
          vertexColors: true,
        }),
        heldSideMaterial,
      ];
    } else {
      const isGlass = blockType === BLOCK_GLASS;
      heldItemMaterialsCache[blockType] = new THREE.MeshLambertMaterial({
        map: tex,
        alphaTest: isGlass ? 0.5 : 0,
        side: isGlass ? THREE.DoubleSide : THREE.FrontSide,
        color: isLeaves ? new THREE.Color(0.45, 0.65, 0.45) : undefined,
      });
    }
  }

  return heldItemMaterialsCache[blockType];
}
// ===============================================
// 4. ОБЪЁМНАЯ 3D-ГЕОМЕТРИЯ ДЛЯ ВЫБРОШЕННЫХ И ДЕРЖИМЫХ ПРЕДМЕТОВ
// ===============================================
const droppedSideMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
const heldSideMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

const blockDropGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
const torchDropGeo = new THREE.BoxGeometry(0.11, 0.48, 0.11);
const pressurePlateItemGeo = new THREE.BoxGeometry(0.32, 0.045, 0.32);
const buttonItemGeo = new THREE.BoxGeometry(0.24, 0.16, 0.08);
const trapdoorItemGeo = (() => {
  const s = 0.34;
  const t = s * (3 / 16);
  const edgeUv = 3 / 16;
  const g = new THREE.BoxGeometry(s, t, s);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const norm = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(norm.getY(i)) < 0.5) uv.setY(i, uv.getY(i) * edgeUv);
  }
  uv.needsUpdate = true;
  return g;
})();
function createLeverItemGeo(
  baseW: number,
  baseH: number,
  stickW: number,
  stickH: number,
): THREE.BufferGeometry {
  const base = new THREE.BoxGeometry(baseW, baseH, baseW);
  base.translate(0, -stickH * 0.5 + baseH * 0.5, 0);
  const stick = new THREE.BoxGeometry(stickW, stickH, stickW);
  stick.translate(0, baseH * 0.5, 0);

  const g = mergeSimpleBoxes([base, stick]);
  g.clearGroups();
  g.addGroup(0, 36, 0); // булыжниковое основание
  g.addGroup(36, 12, 1); // боковые +X/-X
  g.addGroup(48, 6, 2); // серая верхушка +Y
  g.addGroup(54, 6, 3); // низ -Y
  g.addGroup(60, 12, 1); // боковые +Z/-Z
  return g;
}

const leverDropGeo = createLeverItemGeo(0.22, 0.1, 0.11, 0.48);
const leverHeldGeo = createLeverItemGeo(0.28, 0.13, 0.14, 0.62);
function mergeSimpleBoxes(boxes: THREE.BoxGeometry[]): THREE.BufferGeometry {
  let vCount = 0;
  let iCount = 0;
  for (const b of boxes) {
    vCount += b.attributes.position.count;
    iCount += b.index ? b.index.count : b.attributes.position.count;
  }
  const pos = new Float32Array(vCount * 3);
  const norm = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const ind = new Uint16Array(iCount);
  let vo = 0;
  let io = 0;
  for (const b of boxes) {
    pos.set((b.attributes.position as THREE.BufferAttribute).array, vo * 3);
    norm.set((b.attributes.normal as THREE.BufferAttribute).array, vo * 3);
    uv.set((b.attributes.uv as THREE.BufferAttribute).array, vo * 2);
    const srcInd = b.index!.array;
    for (let i = 0; i < srcInd.length; i++) ind[io + i] = srcInd[i] + vo;
    vo += b.attributes.position.count;
    io += srcInd.length;
    b.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(ind, 1));
  return g;
}

const ITEM_BOX_SIZE = 0.36;
const ITEM_HALF = ITEM_BOX_SIZE / 2;
const ITEM_PX = ITEM_BOX_SIZE / 16;

const makeWorldUvBox = (
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
) => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const norm = g.attributes.normal as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (nx > 0.5) {
      uv.setXY(
        i,
        (pz + ITEM_HALF) / ITEM_BOX_SIZE,
        (py + ITEM_HALF) / ITEM_BOX_SIZE,
      );
    } else if (ny > 0.5) {
      uv.setXY(
        i,
        (px + ITEM_HALF) / ITEM_BOX_SIZE,
        (pz + ITEM_HALF) / ITEM_BOX_SIZE,
      );
    } else {
      uv.setXY(
        i,
        (px + ITEM_HALF) / ITEM_BOX_SIZE,
        (py + ITEM_HALF) / ITEM_BOX_SIZE,
      );
    }
  }
  uv.needsUpdate = true;
  return g;
};

const slabDropGeo = makeWorldUvBox(
  -ITEM_HALF,
  ITEM_HALF,
  -ITEM_HALF,
  0,
  -ITEM_HALF,
  ITEM_HALF,
);
slabDropGeo.translate(0, ITEM_HALF * 0.5, 0);

const stairDropGeo = mergeSimpleBoxes([
  makeWorldUvBox(-ITEM_HALF, ITEM_HALF, -ITEM_HALF, 0, -ITEM_HALF, ITEM_HALF),
  makeWorldUvBox(-ITEM_HALF, ITEM_HALF, 0, ITEM_HALF, -ITEM_HALF, 0),
]);

const fenceDropGeo = mergeSimpleBoxes([
  makeWorldUvBox(
    -ITEM_HALF,
    -ITEM_HALF + 4 * ITEM_PX,
    -ITEM_HALF,
    ITEM_HALF,
    -2 * ITEM_PX,
    2 * ITEM_PX,
  ),
  makeWorldUvBox(
    ITEM_HALF - 4 * ITEM_PX,
    ITEM_HALF,
    -ITEM_HALF,
    ITEM_HALF,
    -2 * ITEM_PX,
    2 * ITEM_PX,
  ),
  makeWorldUvBox(
    -ITEM_HALF + 4 * ITEM_PX,
    ITEM_HALF - 4 * ITEM_PX,
    4 * ITEM_PX,
    7 * ITEM_PX,
    -ITEM_PX,
    ITEM_PX,
  ),
  makeWorldUvBox(
    -ITEM_HALF + 4 * ITEM_PX,
    ITEM_HALF - 4 * ITEM_PX,
    -2 * ITEM_PX,
    1 * ITEM_PX,
    -ITEM_PX,
    ITEM_PX,
  ),
]);

const gateDropGeo = mergeSimpleBoxes([
  makeWorldUvBox(
    -ITEM_HALF,
    -6 * ITEM_PX,
    -3 * ITEM_PX,
    ITEM_HALF,
    -ITEM_PX,
    ITEM_PX,
  ),
  makeWorldUvBox(
    6 * ITEM_PX,
    ITEM_HALF,
    -3 * ITEM_PX,
    ITEM_HALF,
    -ITEM_PX,
    ITEM_PX,
  ),
  makeWorldUvBox(
    -6 * ITEM_PX,
    6 * ITEM_PX,
    4 * ITEM_PX,
    7 * ITEM_PX,
    -ITEM_PX,
    ITEM_PX,
  ),
  makeWorldUvBox(
    -6 * ITEM_PX,
    6 * ITEM_PX,
    -2 * ITEM_PX,
    1 * ITEM_PX,
    -ITEM_PX,
    ITEM_PX,
  ),
  makeWorldUvBox(
    -ITEM_PX,
    ITEM_PX,
    1 * ITEM_PX,
    4 * ITEM_PX,
    -ITEM_PX,
    ITEM_PX,
  ),
]);
const wallDropGeo = mergeSimpleBoxes([
  makeWorldUvBox(
    -ITEM_HALF,
    -4 * ITEM_PX,
    -ITEM_HALF,
    6 * ITEM_PX,
    -3 * ITEM_PX,
    3 * ITEM_PX,
  ),
  makeWorldUvBox(
    -4 * ITEM_PX,
    4 * ITEM_PX,
    -ITEM_HALF,
    ITEM_HALF,
    -4 * ITEM_PX,
    4 * ITEM_PX,
  ),
  makeWorldUvBox(
    4 * ITEM_PX,
    ITEM_HALF,
    -ITEM_HALF,
    6 * ITEM_PX,
    -3 * ITEM_PX,
    3 * ITEM_PX,
  ),
]);
const fallbackItemGeo = new THREE.PlaneGeometry(0.45, 0.45);
{
  const count = fallbackItemGeo.attributes.position.count;
  fallbackItemGeo.setAttribute(
    "color",
    new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3),
  );
}

const doorItemGeo = (() => {
  const w = 0.28;
  const halfH = 0.28;
  const t = w * (3 / 16);
  const edgeUv = 3 / 16;

  const makeHalf = (yCenter: number, skipFaceIdx: number) => {
    const g = new THREE.BoxGeometry(w, halfH, t);
    g.translate(0, yCenter, 0);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(norm.getX(i)) > 0.5) uv.setX(i, uv.getX(i) * edgeUv);
      else if (Math.abs(norm.getY(i)) > 0.5) uv.setY(i, uv.getY(i) * edgeUv);
    }
    uv.needsUpdate = true;
    // Убираем внутренний стык между нижней и верхней половинами
    const srcIdx = Array.from(g.index!.array);
    const filtered: number[] = [];
    for (let f = 0; f < 6; f++) {
      if (f === skipFaceIdx) continue;
      filtered.push(...srcIdx.slice(f * 6, f * 6 + 6));
    }
    g.setIndex(filtered);
    return g;
  };

  const bot = makeHalf(-halfH / 2, 2);
  const top = makeHalf(halfH / 2, 3);
  const merged = mergeSimpleBoxes([bot, top]);
  const botCount = bot.index ? 30 : 30;
  const totalCount = merged.index!.count;
  merged.clearGroups();
  merged.addGroup(0, botCount, 0);
  merged.addGroup(botCount, totalCount - botCount, 1);
  return merged;
})();
const extrudedGeoCache: Record<number, THREE.BufferGeometry> = {};
const extrudedScratch = document.createElement("canvas");
const sidePixelColor = new THREE.Color();

function buildExtrudedItemGeometry(
  img: HTMLImageElement | HTMLCanvasElement,
  fixedGridBounds = false,
): THREE.BufferGeometry {
  const w =
    img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
  const h =
    img instanceof HTMLImageElement
      ? img.naturalHeight || img.height
      : img.height;
  if (!w || !h) return fallbackItemGeo;

  const gridSize = w === 32 || w === 64 ? 32 : 16;

  extrudedScratch.width = w;
  extrudedScratch.height = h;
  const ctx = extrudedScratch.getContext("2d", { willReadFrequently: true });
  if (!ctx) return fallbackItemGeo;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  let pixels: Uint8ClampedArray;
  try {
    pixels = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return fallbackItemGeo;
  }

  const solid = new Uint8Array(gridSize * gridSize);
  const pixelIndices = new Int32Array(gridSize * gridSize);
  let minX = gridSize,
    maxX = -1,
    minY = gridSize,
    maxY = -1;

  for (let py = 0; py < gridSize; py++) {
    const sy = Math.min(h - 1, Math.floor(((py + 0.5) / gridSize) * h));
    for (let px = 0; px < gridSize; px++) {
      const sx = Math.min(w - 1, Math.floor(((px + 0.5) / gridSize) * w));
      const pIdx = (sy * w + sx) * 4;
      pixelIndices[py * gridSize + px] = pIdx;

      if (pixels[pIdx + 3] > 128) {
        solid[py * gridSize + px] = 1;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }

  if (maxX < minX || maxY < minY) return fallbackItemGeo;

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const centerX = fixedGridBounds ? gridSize / 2 : (minX + maxX + 1) / 2;
  const centerY = fixedGridBounds ? gridSize / 2 : (minY + maxY + 1) / 2;
  const scale = fixedGridBounds
    ? 0.6 / gridSize
    : 0.54 / Math.max(cropW, cropH);
  const halfZ = 0.022;
  const capZ = halfZ + 0.0006;
  const eps = 0.0008;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const isOpaque = (px: number, py: number) =>
    px >= 0 &&
    px < gridSize &&
    py >= 0 &&
    py < gridSize &&
    solid[py * gridSize + px] === 1;

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    norm: [number, number, number],
    uv0: [number, number],
    uv1: [number, number],
    uv2: [number, number],
    uv3: [number, number],
    r: number,
    g: number,
    b: number,
  ) => {
    const vOffset = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...norm, ...norm, ...norm, ...norm);
    uvs.push(...uv0, ...uv1, ...uv2, ...uv3);
    colors.push(r, g, b, r, g, b, r, g, b, r, g, b);
    indices.push(
      vOffset,
      vOffset + 1,
      vOffset + 2,
      vOffset,
      vOffset + 2,
      vOffset + 3,
    );
  };

  // Группа 0: цельные передняя и задняя грани (без внутренних стыков!)
  const xMin = (minX - centerX) * scale;
  const xMax = (maxX + 1 - centerX) * scale;
  const yMax = (centerY - minY) * scale;
  const yMin = (centerY - (maxY + 1)) * scale;

  const uMin = minX / gridSize;
  const uMax = (maxX + 1) / gridSize;
  const vTop = 1.0 - minY / gridSize;
  const vBottom = 1.0 - (maxY + 1) / gridSize;

  pushQuad(
    [xMin, yMin, capZ],
    [xMax, yMin, capZ],
    [xMax, yMax, capZ],
    [xMin, yMax, capZ],
    [0, 0, 1],
    [uMin, vBottom],
    [uMax, vBottom],
    [uMax, vTop],
    [uMin, vTop],
    1.0,
    1.0,
    1.0,
  );

  pushQuad(
    [xMax, yMin, -capZ],
    [xMin, yMin, -capZ],
    [xMin, yMax, -capZ],
    [xMax, yMax, -capZ],
    [0, 0, -1],
    [uMax, vBottom],
    [uMin, vBottom],
    [uMin, vTop],
    [uMax, vTop],
    0.95,
    0.95,
    0.95,
  );

  const frontBackIndices = indices.length;

  // Группа 1: сплошные цветные боковые стенки (без alphaTest и дыр)
  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      if (!isOpaque(px, py)) continue;

      const pIdx = pixelIndices[py * gridSize + px];
      sidePixelColor.setRGB(
        pixels[pIdx] / 255,
        pixels[pIdx + 1] / 255,
        pixels[pIdx + 2] / 255,
        THREE.SRGBColorSpace,
      );

      const x0 = (px - centerX) * scale;
      const x1 = (px + 1 - centerX) * scale;
      const y1 = (centerY - py) * scale;
      const y0 = (centerY - (py + 1)) * scale;

      // Сплошная непрозрачная подложка под перед/зад, чтобы стыки никогда не просвечивали
      pushQuad(
        [x0 - eps, y0 - eps, halfZ],
        [x1 + eps, y0 - eps, halfZ],
        [x1 + eps, y1 + eps, halfZ],
        [x0 - eps, y1 + eps, halfZ],
        [0, 0, 1],
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
        sidePixelColor.r,
        sidePixelColor.g,
        sidePixelColor.b,
      );

      pushQuad(
        [x1 + eps, y0 - eps, -halfZ],
        [x0 - eps, y0 - eps, -halfZ],
        [x0 - eps, y1 + eps, -halfZ],
        [x1 + eps, y1 + eps, -halfZ],
        [0, 0, -1],
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
        sidePixelColor.r * 0.95,
        sidePixelColor.g * 0.95,
        sidePixelColor.b * 0.95,
      );

      if (!isOpaque(px - 1, py)) {
        const s = 0.78;
        pushQuad(
          [x0, y0 - eps, -halfZ],
          [x0, y0 - eps, halfZ],
          [x0, y1 + eps, halfZ],
          [x0, y1 + eps, -halfZ],
          [-1, 0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          sidePixelColor.r * s,
          sidePixelColor.g * s,
          sidePixelColor.b * s,
        );
      }
      if (!isOpaque(px + 1, py)) {
        const s = 0.78;
        pushQuad(
          [x1, y0 - eps, halfZ],
          [x1, y0 - eps, -halfZ],
          [x1, y1 + eps, -halfZ],
          [x1, y1 + eps, halfZ],
          [1, 0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          sidePixelColor.r * s,
          sidePixelColor.g * s,
          sidePixelColor.b * s,
        );
      }
      if (!isOpaque(px, py - 1)) {
        const s = 0.9;
        pushQuad(
          [x0 - eps, y1, halfZ],
          [x1 + eps, y1, halfZ],
          [x1 + eps, y1, -halfZ],
          [x0 - eps, y1, -halfZ],
          [0, 1, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          sidePixelColor.r * s,
          sidePixelColor.g * s,
          sidePixelColor.b * s,
        );
      }
      if (!isOpaque(px, py + 1)) {
        const s = 0.68;
        pushQuad(
          [x0 - eps, y0, -halfZ],
          [x1 + eps, y0, -halfZ],
          [x1 + eps, y0, halfZ],
          [x0 - eps, y0, halfZ],
          [0, -1, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
          sidePixelColor.r * s,
          sidePixelColor.g * s,
          sidePixelColor.b * s,
        );
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.clearGroups();
  geo.addGroup(0, frontBackIndices, 0);
  geo.addGroup(frontBackIndices, indices.length - frontBackIndices, 1);
  return geo;
}

export function getDroppedItemGeometry(
  blockType: number,
  onReady?: () => void,
): THREE.BufferGeometry {
  if (isTorchBlock(blockType)) return torchDropGeo;
  if (isLeverBlock(blockType)) return leverDropGeo;
  if (isSlabBlock(blockType)) return slabDropGeo;
  if (isStairBlock(blockType)) return stairDropGeo;
  if (isFenceBlock(blockType)) return fenceDropGeo;
  if (isFenceGateBlock(blockType)) return gateDropGeo;
  if (isWallBlock(blockType)) return wallDropGeo;
  if (isDoorBlock(blockType)) return doorItemGeo;
  if (isPressurePlateBlock(blockType)) return pressurePlateItemGeo;
  if (isButtonBlock(blockType)) return buttonItemGeo;
  if (isTrapdoorBlock(blockType)) return trapdoorItemGeo;
  if (blockType === ITEM_BOW) return getBowPullGeometry(0, onReady);
  if (
    isPlaceableItem(blockType) &&
    !isPlantBlock(blockType) &&
    blockType !== BLOCK_GLASS_PANE &&
    blockType !== BLOCK_IRON_BARS &&
    !isLadderBlock(blockType) &&
    !isCakeBlock(blockType) &&
    !isBedBlock(blockType)
  ) {
    return blockDropGeo;
  }

  if (extrudedGeoCache[blockType]) return extrudedGeoCache[blockType];

  const tex = getBlockTexture(blockType);
  const img = tex.image as HTMLImageElement | undefined;
  if (img && img.complete && (img.naturalWidth || img.width) > 0) {
    extrudedGeoCache[blockType] = buildExtrudedItemGeometry(img);
    return extrudedGeoCache[blockType];
  }

  if (img && onReady) {
    img.addEventListener("load", onReady, { once: true });
  }

  return fallbackItemGeo;
}
const torchHeldGeo = new THREE.BoxGeometry(0.14, 0.62, 0.14);

export function getHeldItemGeometry(
  blockType: number,
  onReady?: () => void,
): THREE.BufferGeometry {
  if (isTorchBlock(blockType)) return torchHeldGeo;
  if (isLeverBlock(blockType)) return leverHeldGeo;
  return getDroppedItemGeometry(blockType, onReady);
}
const bowPullGeoCache: Partial<Record<0 | 1 | 2 | 3, THREE.BufferGeometry>> =
  {};
const bowPullMatCache: Partial<Record<0 | 1 | 2 | 3, THREE.Material[]>> = {};

export function getBowPullMaterials(stage: 0 | 1 | 2 | 3): THREE.Material[] {
  const cached = bowPullMatCache[stage];
  if (cached) return cached;

  const mats = [
    new THREE.MeshLambertMaterial({
      map: bowPullTextures[stage],
      alphaTest: 0.5,
      vertexColors: true,
    }),
    heldSideMaterial,
  ];
  bowPullMatCache[stage] = mats;
  return mats;
}

export function getBowPullGeometry(
  stage: 0 | 1 | 2 | 3,
  onReady?: () => void,
): THREE.BufferGeometry {
  const cached = bowPullGeoCache[stage];
  if (cached) return cached;

  const tex = bowPullTextures[stage];
  if (loadedCrispTextures.has(tex)) {
    const geo = buildExtrudedItemGeometry(tex.image, true);
    bowPullGeoCache[stage] = geo;
    return geo;
  }

  if (onReady) {
    let set = crispLoadListeners.get(tex);
    if (!set) {
      set = new Set();
      crispLoadListeners.set(tex, set);
    }
    set.add(onReady);
  }

  return fallbackItemGeo;
}
export const crackMaterials = Array.from({ length: 10 }).map((_, stage) => {
  const texture = textureLoader.load(
    `${BASE_URL}textures/destroy/destroy_stage_${stage}.png`,
  );
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    color: "#555555",
  });
});
