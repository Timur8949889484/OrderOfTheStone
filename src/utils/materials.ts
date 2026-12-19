import * as THREE from "three";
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
} from "./constants";

const textureLoader = new THREE.TextureLoader();
const BASE_URL = import.meta.env.BASE_URL;
const ATLAS_COLS = 4;
const ATLAS_ROWS = 7;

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
  planks: `${BASE_URL}textures/Planks/Oak-planks__texture_.webp`,
  craftingTop: `${BASE_URL}textures/Crafting_table/Crafting_table_top_(texture).webp`,
  craftingSide: `${BASE_URL}textures/Crafting_table/Crafting_table_side_(texture).webp`,
  craftingSide1: `${BASE_URL}textures/Crafting_table/Crafting_table_side1_(texture).webp`,
  craftingBottom: `${BASE_URL}textures/Crafting_table/Crafting_table_button_(texture).webp`,
  furnaceTop: `${BASE_URL}textures/Furnace/Furnace_top_button(texture).jpg`,
  furnaceSide: `${BASE_URL}textures/Furnace/Furnace_side(texture).jpg`,
  furnaceFrontOff: `${BASE_URL}textures/Furnace/Furnace_front_off(texture).jpg`,
  furnaceFrontOn: `${BASE_URL}textures/Furnace/Furnace_front_on(texture).png`,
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
const torchWoodBottomCanvas = document.createElement("canvas");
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

// ===============================================
// 1.1 ПРОЦЕДУРНАЯ ТЕКСТУРА ВОДЫ (16x16, 16 КАДРОВ)
// ===============================================
const WATER_SIZE = 16;
const WATER_FRAME_COUNT = 16;
const waterCanvas = document.createElement("canvas");
waterCanvas.width = WATER_SIZE;
waterCanvas.height = WATER_SIZE;
const waterCtx = waterCanvas.getContext("2d")!;

const waterFrames: ImageData[] = Array.from(
  { length: WATER_FRAME_COUNT },
  (_, frame) => {
    const imgData = waterCtx.createImageData(WATER_SIZE, WATER_SIZE);
    const data = imgData.data;
    const TAU = Math.PI * 2;
    const phase = (frame / WATER_FRAME_COUNT) * TAU;

    for (let y = 0; y < WATER_SIZE; y++) {
      for (let x = 0; x < WATER_SIZE; x++) {
        const w1 = Math.sin(
          (x / WATER_SIZE) * TAU + (y / WATER_SIZE) * TAU + phase,
        );
        const w2 = Math.sin(
          (x / WATER_SIZE) * TAU - (y / WATER_SIZE) * TAU * 2 + phase,
        );
        const t = Math.max(0, Math.min(1, 0.5 + (w1 * 0.6 + w2 * 0.4) * 0.5));

        const idx = (y * WATER_SIZE + x) * 4;
        data[idx] = Math.round(46 + t * 18);
        data[idx + 1] = Math.round(100 + t * 22);
        data[idx + 2] = Math.round(214 + t * 22);
        data[idx + 3] = 255;
      }
    }
    return imgData;
  },
);

waterCtx.putImageData(waterFrames[0], 0, 0);

export const waterTexture = new THREE.CanvasTexture(waterCanvas);
waterTexture.magFilter = THREE.NearestFilter;
waterTexture.minFilter = THREE.NearestMipmapLinearFilter;
waterTexture.generateMipmaps = true;
waterTexture.anisotropy = 4;
waterTexture.wrapS = THREE.RepeatWrapping;
waterTexture.wrapT = THREE.RepeatWrapping;
waterTexture.colorSpace = THREE.SRGBColorSpace;

let currentWaterFrame = 0;
export function updateWaterAnimation(timeSeconds: number) {
  const nextFrame = Math.floor(timeSeconds * 6) % WATER_FRAME_COUNT;
  if (nextFrame !== currentWaterFrame) {
    currentWaterFrame = nextFrame;
    waterCtx.putImageData(waterFrames[nextFrame], 0, 0);
    waterTexture.needsUpdate = true;
  }
}

// ===============================================
// 1. ДИНАМИЧЕСКИЙ АТЛАС 4x5 С РАМКОЙ (PAD)
// ===============================================
const atlasCanvas = document.createElement("canvas");
atlasCanvas.width = 128;
atlasCanvas.height = 160;

const scratchCanvas = document.createElement("canvas");
scratchCanvas.width = 16;
scratchCanvas.height = 16;

export const atlasTexture = new THREE.CanvasTexture(atlasCanvas);
atlasTexture.magFilter = THREE.NearestFilter;
atlasTexture.minFilter = THREE.NearestMipmapLinearFilter;
atlasTexture.generateMipmaps = true;
atlasTexture.anisotropy = 4;
atlasTexture.wrapS = THREE.ClampToEdgeWrapping;
atlasTexture.wrapT = THREE.ClampToEdgeWrapping;
atlasTexture.colorSpace = THREE.SRGBColorSpace;

function loadImage(src: string, onLoad: () => void) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = onLoad;
  img.src = src;
  return img;
}

const isLoaded = (img: HTMLImageElement) =>
  img.complete && img.naturalWidth > 0;

const atlasImg = loadImage(`${BASE_URL}textures/atlas.webp`, rebuildAtlas);

const ATLAS_IMAGE_SLOTS: readonly [slot: number, img: HTMLImageElement][] = [
  [7, loadImage(TEXTURE_URLS.craftingTop, rebuildAtlas)],
  [8, loadImage(TEXTURE_URLS.coalOre, rebuildAtlas)],
  [9, loadImage(TEXTURE_URLS.ironOre, rebuildAtlas)],
  [10, loadImage(TEXTURE_URLS.cobblestone, rebuildAtlas)],
  [11, loadImage(TEXTURE_URLS.planks, rebuildAtlas)],
  [12, loadImage(TEXTURE_URLS.sand, rebuildAtlas)],
  [16, loadImage(TEXTURE_URLS.craftingSide, rebuildAtlas)],
  [17, loadImage(TEXTURE_URLS.craftingSide1, rebuildAtlas)],
  [18, loadImage(TEXTURE_URLS.craftingBottom, rebuildAtlas)],
  [19, loadImage(TEXTURE_URLS.furnaceTop, rebuildAtlas)],
  [20, loadImage(TEXTURE_URLS.furnaceSide, rebuildAtlas)],
  [21, loadImage(TEXTURE_URLS.furnaceFrontOff, rebuildAtlas)],
  [22, loadImage(TEXTURE_URLS.furnaceFrontOn, rebuildAtlas)],
  [23, loadImage(TEXTURE_URLS.goldOre, rebuildAtlas)],
  [24, loadImage(TEXTURE_URLS.diamondOre, rebuildAtlas)],
  [25, loadImage(TEXTURE_URLS.ironBlock, rebuildAtlas)],
  [26, loadImage(TEXTURE_URLS.goldBlock, rebuildAtlas)],
  [27, loadImage(TEXTURE_URLS.diamondBlock, rebuildAtlas)],
];

const ATLAS_CANVAS_SLOTS: readonly [slot: number, canvas: HTMLCanvasElement][] =
  [
    [13, torchFlameCanvas],
    [14, torchWoodSideCanvas],
    [15, torchWoodBottomCanvas],
  ];

function drawPaddedSlot(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  slotIdx: number,
  tileSize: number,
  pad: number,
  cellSize: number,
) {
  if (scratchCanvas.width !== tileSize || scratchCanvas.height !== tileSize) {
    scratchCanvas.width = tileSize;
    scratchCanvas.height = tileSize;
  }
  const sCtx = scratchCanvas.getContext("2d")!;
  sCtx.imageSmoothingEnabled = false;
  sCtx.clearRect(0, 0, tileSize, tileSize);
  sCtx.drawImage(source, sx, sy, sw, sh, 0, 0, tileSize, tileSize);

  const col = slotIdx % ATLAS_COLS;
  const row = Math.floor(slotIdx / ATLAS_COLS);
  const cx = col * cellSize;
  const cy = row * cellSize;

  ctx.drawImage(
    scratchCanvas,
    0,
    0,
    tileSize,
    tileSize,
    cx + pad,
    cy + pad,
    tileSize,
    tileSize,
  );
  ctx.drawImage(scratchCanvas, 0, 0, 1, tileSize, cx, cy + pad, pad, tileSize);
  ctx.drawImage(
    scratchCanvas,
    tileSize - 1,
    0,
    1,
    tileSize,
    cx + pad + tileSize,
    cy + pad,
    pad,
    tileSize,
  );
  ctx.drawImage(scratchCanvas, 0, 0, tileSize, 1, cx + pad, cy, tileSize, pad);
  ctx.drawImage(
    scratchCanvas,
    0,
    tileSize - 1,
    tileSize,
    1,
    cx + pad,
    cy + pad + tileSize,
    tileSize,
    pad,
  );

  ctx.drawImage(scratchCanvas, 0, 0, 1, 1, cx, cy, pad, pad);
  ctx.drawImage(
    scratchCanvas,
    tileSize - 1,
    0,
    1,
    1,
    cx + pad + tileSize,
    cy,
    pad,
    pad,
  );
  ctx.drawImage(
    scratchCanvas,
    0,
    tileSize - 1,
    1,
    1,
    cx,
    cy + pad + tileSize,
    pad,
    pad,
  );
  ctx.drawImage(
    scratchCanvas,
    tileSize - 1,
    tileSize - 1,
    1,
    1,
    cx + pad + tileSize,
    cy + pad + tileSize,
    pad,
    pad,
  );
}

function rebuildAtlas() {
  const tileSize = isLoaded(atlasImg) ? atlasImg.width : 16;
  const pad = Math.floor(tileSize / 2);
  const cellSize = tileSize + pad * 2;

  atlasCanvas.width = cellSize * ATLAS_COLS;
  atlasCanvas.height = cellSize * ATLAS_ROWS;

  const ctx = atlasCanvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#7f7f7f";
  ctx.fillRect(0, 0, atlasCanvas.width, atlasCanvas.height);

  if (isLoaded(atlasImg)) {
    grassTopCanvas.width = tileSize;
    grassTopCanvas.height = tileSize;
    const gCtx = grassTopCanvas.getContext("2d")!;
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
    for (let i = 0; i < 7; i++) {
      if (i === 6) {
        const col = i % ATLAS_COLS;
        const row = Math.floor(i / ATLAS_COLS);
        ctx.clearRect(col * cellSize, row * cellSize, cellSize, cellSize);
      }
      drawPaddedSlot(
        ctx,
        atlasImg,
        0,
        i * tileSize,
        tileSize,
        tileSize,
        i,
        tileSize,
        pad,
        cellSize,
      );
    }
  }

  for (const [slot, img] of ATLAS_IMAGE_SLOTS) {
    if (!isLoaded(img)) continue;
    drawPaddedSlot(
      ctx,
      img,
      0,
      0,
      img.width,
      img.height,
      slot,
      tileSize,
      pad,
      cellSize,
    );
  }

  for (const [slot, canvas] of ATLAS_CANVAS_SLOTS) {
    drawPaddedSlot(ctx, canvas, 0, 0, 16, 16, slot, tileSize, pad, cellSize);
  }

  atlasTexture.needsUpdate = true;
}

// ===============================================
// 2. ШЕЙДЕР + ОГРАНИЧЕНИЕ МИПМАП-УРОВНЯ + ТУМАН-ХАМЕЛЕОН
// ===============================================
function applyCustomColors(
  shader: Parameters<NonNullable<THREE.Material["onBeforeCompile"]>>[0],
) {
  shader.uniforms.customFogColor = customFogUniforms.fogColor;
  shader.uniforms.customSkyTopColor = customFogUniforms.skyTopColor;
  shader.uniforms.customSkyLightColor = customFogUniforms.skyLightColor;
  shader.uniforms.customHorizonHeight = customFogUniforms.horizonHeight;
  shader.uniforms.customFogNear = customFogUniforms.fogNear;
  shader.uniforms.customFogFar = customFogUniforms.fogFar;

  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `
    #ifdef USE_MAP
      vec2 uvDx = dFdx( vMapUv );
      vec2 uvDy = dFdy( vMapUv );
      float maxGrad = 0.04;
      float lenDx = length( uvDx );
      float lenDy = length( uvDy );
      if ( lenDx > maxGrad ) uvDx *= maxGrad / lenDx;
      if ( lenDy > maxGrad ) uvDy *= maxGrad / lenDy;

      vec4 texelColor = textureGrad( map, vMapUv, uvDx, uvDy );
      if (texelColor.a > 0.0) {
        texelColor.rgb /= texelColor.a;
      }
      diffuseColor *= texelColor;
    #endif
    `,
  );

  shader.vertexShader = `
    attribute vec2 aLight;
    varying vec2 vBlockSkyLight;
    varying float vRadialDistance;
    varying vec3 vWorldPos;
    ${shader.vertexShader}
  `.replace(
    "#include <project_vertex>",
    `
    #include <project_vertex>
    vBlockSkyLight = aLight;
    vRadialDistance = length(mvPosition.xyz);
    vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
    `,
  );

  shader.fragmentShader = `
    uniform vec3 customFogColor;
    uniform vec3 customSkyTopColor;
    uniform vec3 customSkyLightColor;
    uniform float customHorizonHeight;
    uniform float customFogNear;
    uniform float customFogFar;

    varying vec2 vBlockSkyLight;
    varying float vRadialDistance;
    varying vec3 vWorldPos;
    ${shader.fragmentShader}
  `
    .replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      vec3 skyAmbient = vec3(0.06, 0.06, 0.07);
      vec3 skyContrib = mix(skyAmbient, customSkyLightColor, vBlockSkyLight.x);
      vec3 torchGlow = vec3(0.96, 0.76, 0.50) * vBlockSkyLight.y;
      diffuseColor.rgb *= max(skyContrib, torchGlow);
      `,
    )
    .replace(
      "#include <dithering_fragment>",
      `
      #include <dithering_fragment>
      vec3 viewDir = normalize(vWorldPos - cameraPosition);
      float h = viewDir.y;
      float t = smoothstep(-0.05, customHorizonHeight, h);
      vec3 exactSkyColor = mix(customFogColor, customSkyTopColor, t);
      float fogFactor = (vRadialDistance - customFogNear) / (customFogFar - customFogNear);
      fogFactor = clamp(fogFactor, 0.0, 1.0);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, exactSkyColor, fogFactor);
      `,
    );
}

export const atlasMaterial = new THREE.MeshBasicMaterial({
  map: atlasTexture,
  vertexColors: true,
  transparent: false,
  alphaTest: 0.5,
  side: THREE.FrontSide,
  fog: false,
});

atlasMaterial.onBeforeCompile = applyCustomColors;
atlasMaterial.customProgramCacheKey = () => "minecraft_chameleon_fog_padded_v4";

export const waterMaterial = new THREE.MeshBasicMaterial({
  map: waterTexture,
  vertexColors: true,
  transparent: true,
  opacity: 0.78,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
});

waterMaterial.onBeforeCompile = applyCustomColors;
waterMaterial.customProgramCacheKey = () => "minecraft_water_fog_v1";

export const globalBlockGeometry = new THREE.BoxGeometry(
  BLOCK_SIZE,
  BLOCK_SIZE,
  BLOCK_SIZE,
);

// ===============================================
// 3. ТЕКСТУРЫ ДЛЯ ЧАСТИЦ, ДРОПА И ХОТБАРА
// ===============================================
function loadParticleTexture(path: string) {
  const tex = textureLoader.load(path);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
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
export const FURNACE_FIRE_GIF_URL = TEXTURE_URLS.furnaceFireGif;
export const torchTexture = loadParticleTexture(TEXTURE_URLS.torch);
export const coalTexture = loadParticleTexture(TEXTURE_URLS.coal);
export const stickTexture = loadParticleTexture(TEXTURE_URLS.stick);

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
  [BLOCK_CRAFTING_TABLE]: craftingTableSideTexture,
  [ITEM_COAL]: coalTexture,
  [ITEM_STICK]: stickTexture,
  [ITEM_WOODEN_PICKAXE]: loadParticleTexture(TEXTURE_URLS.woodenPickaxe),
  [ITEM_WOODEN_AXE]: loadParticleTexture(TEXTURE_URLS.woodenAxe),
  [ITEM_WOODEN_SHOVEL]: loadParticleTexture(TEXTURE_URLS.woodenShovel),
  [ITEM_WOODEN_SWORD]: loadParticleTexture(TEXTURE_URLS.woodenSword),
  [ITEM_WOODEN_HOE]: loadParticleTexture(TEXTURE_URLS.woodenHoe),
  [ITEM_STONE_PICKAXE]: loadParticleTexture(TEXTURE_URLS.stonePickaxe),
  [ITEM_STONE_AXE]: loadParticleTexture(TEXTURE_URLS.stoneAxe),
  [ITEM_STONE_SHOVEL]: loadParticleTexture(TEXTURE_URLS.stoneShovel),
  [ITEM_STONE_SWORD]: loadParticleTexture(TEXTURE_URLS.stoneSword),
  [ITEM_STONE_HOE]: loadParticleTexture(TEXTURE_URLS.stoneHoe),
  [BLOCK_GOLD_ORE]: loadParticleTexture(TEXTURE_URLS.goldOre),
  [BLOCK_DIAMOND_ORE]: loadParticleTexture(TEXTURE_URLS.diamondOre),
  [ITEM_IRON_INGOT]: loadParticleTexture(TEXTURE_URLS.ironIngot),
  [ITEM_GOLD_INGOT]: loadParticleTexture(TEXTURE_URLS.goldIngot),
  [ITEM_DIAMOND]: loadParticleTexture(TEXTURE_URLS.diamond),
  [ITEM_GOLDEN_PICKAXE]: loadParticleTexture(TEXTURE_URLS.goldenPickaxe),
  [ITEM_GOLDEN_AXE]: loadParticleTexture(TEXTURE_URLS.goldenAxe),
  [ITEM_GOLDEN_SHOVEL]: loadParticleTexture(TEXTURE_URLS.goldenShovel),
  [ITEM_GOLDEN_SWORD]: loadParticleTexture(TEXTURE_URLS.goldenSword),
  [ITEM_GOLDEN_HOE]: loadParticleTexture(TEXTURE_URLS.goldenHoe),
  [ITEM_DIAMOND_PICKAXE]: loadParticleTexture(TEXTURE_URLS.diamondPickaxe),
  [ITEM_DIAMOND_AXE]: loadParticleTexture(TEXTURE_URLS.diamondAxe),
  [ITEM_DIAMOND_SHOVEL]: loadParticleTexture(TEXTURE_URLS.diamondShovel),
  [ITEM_DIAMOND_SWORD]: loadParticleTexture(TEXTURE_URLS.diamondSword),
  [ITEM_DIAMOND_HOE]: loadParticleTexture(TEXTURE_URLS.diamondHoe),
  [ITEM_IRON_PICKAXE]: loadParticleTexture(TEXTURE_URLS.ironPickaxe),
  [ITEM_IRON_AXE]: loadParticleTexture(TEXTURE_URLS.ironAxe),
  [ITEM_IRON_SHOVEL]: loadParticleTexture(TEXTURE_URLS.ironShovel),
  [ITEM_IRON_SWORD]: loadParticleTexture(TEXTURE_URLS.ironSword),
  [ITEM_IRON_HOE]: loadParticleTexture(TEXTURE_URLS.ironHoe),
  [BLOCK_IRON_BLOCK]: loadParticleTexture(TEXTURE_URLS.ironBlock),
  [BLOCK_GOLD_BLOCK]: loadParticleTexture(TEXTURE_URLS.goldBlock),
  [BLOCK_DIAMOND_BLOCK]: loadParticleTexture(TEXTURE_URLS.diamondBlock),
  [ITEM_BUCKET]: loadParticleTexture(TEXTURE_URLS.bucket),
  [ITEM_WATER_BUCKET]: loadParticleTexture(TEXTURE_URLS.bucketWater),
};

export function getBlockTexture(blockType: number): THREE.Texture {
  if (isTorchBlock(blockType)) return torchTexture;
  if (isWaterBlock(blockType)) return waterTexture;
  if (isFurnaceBlock(blockType)) return furnaceSideTexture;
  return BLOCK_AND_ITEM_TEXTURES[blockType] ?? dirtTexture;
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
  [BLOCK_TORCH]: TEXTURE_URLS.torch,
  [BLOCK_CRAFTING_TABLE]: TEXTURE_URLS.craftingTop,
  [BLOCK_FURNACE]: TEXTURE_URLS.furnaceFrontOff,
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
    const tCtx = tmp.getContext("2d");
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

export function getBlockIconUrl(blockType: number): string {
  if (isTorchBlock(blockType)) return iconUrlCache[BLOCK_TORCH];
  if (isFurnaceBlock(blockType)) return iconUrlCache[BLOCK_FURNACE];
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
  [BLOCK_OAK_LOG]: [
    oakLogSideTexture,
    oakLogSideTexture,
    oakLogTopTexture,
    oakLogTopTexture,
    oakLogSideTexture,
    oakLogSideTexture,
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

  const lookupType = isFurnaceBlock(blockType) ? BLOCK_FURNACE : blockType;
  const faceTextures = isTorchBlock(blockType)
    ? TORCH_DROP_TEXTURES
    : MULTI_FACE_DROP_TEXTURES[lookupType];

  if (faceTextures) {
    droppedItemMaterialsCache[blockType] = faceTextures.map(
      (map) => new THREE.MeshBasicMaterial({ map }),
    );
  } else {
    const tex = getBlockTexture(blockType);
    const isFlatItem = !isPlaceableItem(blockType);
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
      droppedItemMaterialsCache[blockType] = new THREE.MeshBasicMaterial({
        map: tex,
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

  const lookupType = isFurnaceBlock(blockType) ? BLOCK_FURNACE : blockType;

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
    const isFlatItem = !isPlaceableItem(blockType);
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
      heldItemMaterialsCache[blockType] = new THREE.MeshLambertMaterial({
        map: tex,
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
const fallbackItemGeo = new THREE.PlaneGeometry(0.45, 0.45);
const extrudedGeoCache: Record<number, THREE.BufferGeometry> = {};
const extrudedScratch = document.createElement("canvas");
const sidePixelColor = new THREE.Color();

function buildExtrudedItemGeometry(
  img: HTMLImageElement,
): THREE.BufferGeometry {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return fallbackItemGeo;

  const gridSize = w === 32 || w === 64 ? 32 : 16;

  extrudedScratch.width = w;
  extrudedScratch.height = h;
  const ctx = extrudedScratch.getContext("2d");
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
  const centerX = (minX + maxX + 1) / 2;
  const centerY = (minY + maxY + 1) / 2;
  const scale = 0.54 / Math.max(cropW, cropH);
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
  if (isPlaceableItem(blockType)) return blockDropGeo;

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
  return getDroppedItemGeometry(blockType, onReady);
}
export const crackMaterials = Array.from({ length: 10 }).map((_, stage) => {
  const texture = textureLoader.load(
    `${BASE_URL}textures/destroy/destroy_stage_${stage}.png`,
  );
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    color: "#555555",
  });
});
