/// <reference lib="webworker" />
import {
  getSurfaceHeight,
  getDirtDepth,
  initTerrainSeed,
  buildTree,
  getTreeData,
  buildYggdrasils,
  isSandSurface,
  isGravelSurface,
  sampleCavernNoise,
  sampleCaveTunnelA,
  sampleCaveTunnelB,
  populateChunkOres,
  getBurrowYRange,
  getNaturalPlantAt,
  getSugarCaneStalksInBounds,
  getLavaPoolsInBounds,
  getLavaShapeNoise,
  getTreePositionsInBounds,
} from "../../utils/terrain";
import {
  BAND_HEIGHT,
  BLOCK_SIZE,
  IS_MOBILE,
  BLOCK_AIR,
  BLOCK_GRASS,
  BLOCK_DIRT,
  // BLOCK_STONE,
  BLOCK_OAK_LOG,
  BLOCK_OAK_LEAVES,
  BLOCK_SAND,
  BLOCK_GRAVEL,
  BLOCK_TORCH,
  BLOCK_TORCH_WEST,
  BLOCK_TORCH_SOUTH,
  BLOCK_TORCH_NORTH,
  isTorchBlock,
  BLOCK_WATER,
  isWaterBlock,
  getWaterSurfaceRatio,
  BLOCK_WATER_FALL,
  BLOCK_SHORT_GRASS,
  isPlantBlock,
  BLOCK_ROSE,
  BLOCK_TALL_GRASS,
  BLOCK_GLASS,
  BLOCK_GLASS_PANE,
  isGlassBlock,
  // BLOCK_OAK_SLAB,
  // BLOCK_OAK_SLAB_TOP,
  // BLOCK_OAK_STAIRS_SOUTH,
  // BLOCK_OAK_STAIRS_NORTH,
  // BLOCK_OAK_STAIRS_WEST,
  // BLOCK_OAK_STAIRS_EAST,
  isTopSlabBlock,
  getStairFacing,
  BLOCK_OAK_FENCE_GATE_Z,
  BLOCK_OAK_FENCE_GATE_X,
  BLOCK_OAK_FENCE_GATE_Z_OPEN,
  isSlabBlock,
  isStairBlock,
  isFenceBlock,
  isFenceGateBlock,
  isWoodDecoBlock,
  BLOCK_CHEST_SOUTH,
  BLOCK_CHEST_NORTH,
  BLOCK_CHEST_WEST,
  isChestBlock,
  isOpenChestBlock,
  getChestOpenVariant,
  isDoorBlock,
  getDoorState,
  getDoorBox,
  isPressurePlateBlock,
  isPressedPressurePlate,
  isButtonBlock,
  getButtonBox,
  isTrapdoorBlock,
  getTrapdoorState,
  getTrapdoorBox,
  BLOCK_LADDER_EAST,
  BLOCK_LADDER_WEST,
  BLOCK_LADDER_SOUTH,
  isLadderBlock,
  BLOCK_IRON_BARS,
  isWallBlock,
  BLOCK_SUGAR_CANE,
  isCakeBlock,
  getCakeBites,
  isLeverBlock,
  getLeverFace,
  isLeverPowered,
  isBedBlock,
  BLOCK_FIRE,
  BLOCK_FIRE_EAST,
  BLOCK_FIRE_WEST,
  BLOCK_FIRE_SOUTH,
  BLOCK_FIRE_NORTH,
  BLOCK_FIRE_CEIL,
  isFireBlock,
  BLOCK_STONE,
  BLOCK_LAVA,
  BLOCK_LAVA_FALL,
  isLavaBlock,
  getLavaSurfaceRatio,
} from "../../utils/constants";
import { getBlockDef, getBlockLightLevel } from "../../registry/gameRegistry";
import {
  getWorldConfig,
  setActiveWorldSize,
  type WorldSize,
} from "../../utils/worldConfig";
import {
  BLOCK_LIGHT_LUT,
  GreedyFaceCollector,
  GreedyWaterTopCollector,
  SKY_LIGHT_LUT,
} from "./greedyMesher";

const opaqueGreedy = new GreedyFaceCollector();
const cutoutGreedy = new GreedyFaceCollector();
const waterTopGreedy = new GreedyWaterTopCollector();
import { getFacePairBit, packChunkKey } from "../../utils/coordKey";
import { getWaterFlowDirFromReader } from "../../utils/waterFlowDir";

const H = BLOCK_SIZE / 2;
const LIGHT_PAD = 12;
const MAX_RAW_CACHE = IS_MOBILE ? 36 : 160;

const FACES = [
  {
    dir: [1, 0, 0],
    shade: 0.85,
    corners: [
      [H, -H, H],
      [H, -H, -H],
      [H, H, -H],
      [H, H, H],
    ],
  },
  {
    dir: [-1, 0, 0],
    shade: 0.85,
    corners: [
      [-H, -H, -H],
      [-H, -H, H],
      [-H, H, H],
      [-H, H, -H],
    ],
  },
  {
    dir: [0, 1, 0],
    shade: 1.0,
    corners: [
      [-H, H, H],
      [H, H, H],
      [H, H, -H],
      [-H, H, -H],
    ],
  },
  {
    dir: [0, -1, 0],
    shade: 0.65,
    corners: [
      [-H, -H, -H],
      [H, -H, -H],
      [H, -H, H],
      [-H, -H, H],
    ],
  },
  {
    dir: [0, 0, 1],
    shade: 0.75,
    corners: [
      [-H, -H, H],
      [H, -H, H],
      [H, H, H],
      [-H, H, H],
    ],
  },
  {
    dir: [0, 0, -1],
    shade: 0.75,
    corners: [
      [H, -H, -H],
      [-H, -H, -H],
      [-H, H, -H],
      [H, H, -H],
    ],
  },
];

const UNIT_FACES = [
  {
    dir: [1, 0, 0],
    shade: 0.9,
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
  },
  {
    dir: [-1, 0, 0],
    shade: 0.9,
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
  },
  {
    dir: [0, 1, 0],
    shade: 1.0,
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
  },
  {
    dir: [0, -1, 0],
    shade: 0.75,
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
  },
  {
    dir: [0, 0, 1],
    shade: 0.85,
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    dir: [0, 0, -1],
    shade: 0.85,
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  },
];

const UVS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

let cached3DSize = 0;
let lightMap: Uint8Array,
  blockLightMap: Uint8Array,
  queue: Int32Array,
  blockQueue: Int32Array,
  blockTypeMap: Uint16Array;

interface CachedRawChunk {
  blocks: Uint16Array;
  maxY: number;
}

let cachedSeedKey = "";
let cachedIronBarsMask: Uint8Array | null = null;
let cachedWorldSize: WorldSize = "medium";
const rawChunkCache = new Map<number, CachedRawChunk>();
const CAVE_STEP = 4;
const CAVE_GRID_XZ = 5;
let caveGridCavern = new Float32Array(0);
let caveGridA = new Float32Array(0);
let caveGridB = new Float32Array(0);
let colSurfaceBuf = new Int16Array(0);
let colDirtBotBuf = new Int16Array(0);
let colFlagsBuf = new Uint8Array(0);

function ensureColumnBufs(chunkSize: number) {
  const colCount = chunkSize * chunkSize;
  if (colSurfaceBuf.length < colCount) {
    colSurfaceBuf = new Int16Array(colCount);
    colDirtBotBuf = new Int16Array(colCount);
    colFlagsBuf = new Uint8Array(colCount);
  }
}

function ensureCaveGrid(gyCount: number) {
  const needed = CAVE_GRID_XZ * CAVE_GRID_XZ * gyCount;
  if (caveGridCavern.length < needed) {
    caveGridCavern = new Float32Array(needed);
    caveGridA = new Float32Array(needed);
    caveGridB = new Float32Array(needed);
  }
}

function trilerp(
  grid: Float32Array,
  i000: number,
  i100: number,
  i001: number,
  i101: number,
  i010: number,
  i110: number,
  i011: number,
  i111: number,
  tx: number,
  ty: number,
  tz: number,
): number {
  const x00 = grid[i000] + (grid[i100] - grid[i000]) * tx;
  const x10 = grid[i001] + (grid[i101] - grid[i001]) * tx;
  const x01 = grid[i010] + (grid[i110] - grid[i010]) * tx;
  const x11 = grid[i011] + (grid[i111] - grid[i011]) * tx;
  const z0 = x00 + (x10 - x00) * tz;
  const z1 = x01 + (x11 - x01) * tz;
  return z0 + (z1 - z0) * ty;
}
function getOrGenerateRawChunk(
  rcx: number,
  rcz: number,
  chunkSize: number,
  minY: number,
  maxY: number,
  waterLevel: number,
  hSize: number,
): CachedRawChunk {
  const rKey = packChunkKey(rcx, rcz);
  const existing = rawChunkCache.get(rKey);
  const rawSlice = chunkSize * chunkSize;
  const expectedLen = rawSlice * hSize;

  if (existing && existing.blocks.length === expectedLen) {
    rawChunkCache.delete(rKey);
    rawChunkCache.set(rKey, existing);
    return existing;
  }

  const rawBlocks = new Uint16Array(expectedLen);
  let highestSolidY = minY;
  const baseWX = rcx * chunkSize;
  const baseWZ = rcz * chunkSize;

  const getRawIdx = (lx: number, ly: number, lz: number) =>
    lx + lz * chunkSize + (ly - minY) * rawSlice;

  // 1. Предрасчёт колонок чанка + сетка пещер 4x4x4
  ensureColumnBufs(chunkSize);
  let maxSurf = minY;
  for (let x = 0; x < chunkSize; x++) {
    const wX = baseWX + x;
    for (let z = 0; z < chunkSize; z++) {
      const wZ = baseWZ + z;
      const colIdx = x + z * chunkSize;
      const surfaceY = getSurfaceHeight(wX, wZ);
      colSurfaceBuf[colIdx] = surfaceY;
      colDirtBotBuf[colIdx] = surfaceY - getDirtDepth(wX, wZ);
      const isSandy = isSandSurface(wX, wZ, surfaceY);
      const isGravelly = !isSandy && isGravelSurface(wX, wZ, surfaceY);
      colFlagsBuf[colIdx] = (isSandy ? 1 : 0) | (isGravelly ? 2 : 0);
      if (surfaceY > maxSurf) maxSurf = surfaceY;
    }
  }

  const maxCaveY = Math.min(maxY, maxSurf - 3);
  const gyCount = maxCaveY > minY ? ((maxCaveY - minY) >> 2) + 2 : 0;
  if (gyCount > 0) {
    ensureCaveGrid(gyCount);
    for (let gy = 0; gy < gyCount; gy++) {
      const wy = minY + gy * CAVE_STEP;
      const yOff = gy * 25;
      for (let gz = 0; gz < CAVE_GRID_XZ; gz++) {
        const wz = baseWZ + gz * CAVE_STEP;
        const zOff = yOff + gz * 5;
        for (let gx = 0; gx < CAVE_GRID_XZ; gx++) {
          const wx = baseWX + gx * CAVE_STEP;
          const gi = zOff + gx;
          caveGridCavern[gi] = sampleCavernNoise(wx, wy, wz);
          caveGridA[gi] = sampleCaveTunnelA(wx, wy, wz);
          caveGridB[gi] = sampleCaveTunnelB(wx, wy, wz);
        }
      }
    }
  }

  // Базовый ландшафт, песок, норы, интерполированные пещеры и вода
  for (let x = 0; x < chunkSize; x++) {
    const wX = baseWX + x;
    const gx = x >> 2;
    const tx = (x & 3) * 0.25;
    for (let z = 0; z < chunkSize; z++) {
      const wZ = baseWZ + z;
      const gz = z >> 2;
      const tz = (z & 3) * 0.25;
      const colIdx = x + z * chunkSize;
      const surfaceY = colSurfaceBuf[colIdx];
      const dirtBottomY = colDirtBotBuf[colIdx];
      const flags = colFlagsBuf[colIdx];
      const isSandy = (flags & 1) !== 0;
      const isGravelly = (flags & 2) !== 0;
      if (surfaceY > highestSolidY) highestSolidY = surfaceY;

      const burrowRange = getBurrowYRange(wX, wZ);
      const xzOff = gx + gz * 5;

      let idx3d = getRawIdx(x, minY, z);
      for (let y = minY; y <= surfaceY; y++, idx3d += rawSlice) {
        if (y > maxY) break;

        if (y > minY) {
          if (burrowRange && y >= burrowRange.minY && y <= burrowRange.maxY) {
            rawBlocks[idx3d] = BLOCK_AIR;
            continue;
          }
          if (
            gyCount > 0 &&
            y < surfaceY - 3 &&
            !(surfaceY < waterLevel && y >= surfaceY - 4)
          ) {
            const uy = y - minY;
            const gy = uy >> 2;
            const ty = (uy & 3) * 0.25;
            const i000 = xzOff + gy * 25;
            const i100 = i000 + 1;
            const i001 = i000 + 5;
            const i101 = i001 + 1;
            const i010 = i000 + 25;
            const i110 = i010 + 1;
            const i011 = i010 + 5;
            const i111 = i011 + 1;

            if (
              y <= surfaceY - 7 &&
              trilerp(
                caveGridCavern,
                i000,
                i100,
                i001,
                i101,
                i010,
                i110,
                i011,
                i111,
                tx,
                ty,
                tz,
              ) > 0.44
            ) {
              rawBlocks[idx3d] = BLOCK_AIR;
              continue;
            }
            const n1 = trilerp(
              caveGridA,
              i000,
              i100,
              i001,
              i101,
              i010,
              i110,
              i011,
              i111,
              tx,
              ty,
              tz,
            );
            const n1Sq = n1 * n1;
            if (n1Sq < 0.038) {
              const n2 = trilerp(
                caveGridB,
                i000,
                i100,
                i001,
                i101,
                i010,
                i110,
                i011,
                i111,
                tx,
                ty,
                tz,
              );
              if (n1Sq + n2 * n2 < 0.038) {
                rawBlocks[idx3d] = BLOCK_AIR;
                continue;
              }
            }
          }
        }

        if (isSandy && y >= surfaceY - 2) {
          rawBlocks[idx3d] = BLOCK_SAND;
        } else if (isGravelly && y >= surfaceY - 2) {
          rawBlocks[idx3d] = BLOCK_GRAVEL;
        } else if (y === surfaceY && surfaceY >= waterLevel) {
          rawBlocks[idx3d] = BLOCK_GRASS;
        } else if (y >= dirtBottomY) {
          rawBlocks[idx3d] = BLOCK_DIRT;
        } else {
          rawBlocks[idx3d] = BLOCK_STONE;
        }
      }

      if (surfaceY < waterLevel) {
        if (waterLevel > highestSolidY) highestSolidY = waterLevel;
        let waterIdx = getRawIdx(x, surfaceY + 1, z);
        for (let y = surfaceY + 1; y <= waterLevel; y++, waterIdx += rawSlice) {
          if (y >= minY && y <= maxY) {
            rawBlocks[waterIdx] = BLOCK_WATER;
          }
        }
      }
    }
  }

  // Жилы руд и гравия вместо 5x 3D-шума на каждый камень
  populateChunkOres(rawBlocks, rcx, rcz, chunkSize, minY, maxY, highestSolidY);

  // 1.5 Маленькие озёра лавы (поверхность и пещеры), снизу и по бокам окружённые камнем
  const lavaPools = getLavaPoolsInBounds(
    baseWX,
    baseWX + chunkSize - 1,
    baseWZ,
    baseWZ + chunkSize - 1,
  );
  for (const pool of lavaPools) {
    const reach = Math.ceil(pool.radius * 1.4) + 1;
    const xStart = Math.max(0, pool.cx - reach - baseWX);
    const xEnd = Math.min(chunkSize - 1, pool.cx + reach - baseWX);
    const zStart = Math.max(0, pool.cz - reach - baseWZ);
    const zEnd = Math.min(chunkSize - 1, pool.cz + reach - baseWZ);

    for (let lx = xStart; lx <= xEnd; lx++) {
      const wx = baseWX + lx;
      for (let lz = zStart; lz <= zEnd; lz++) {
        const wz = baseWZ + lz;
        const dist = Math.hypot(wx - pool.cx, wz - pool.cz);
        const shape = 1 + getLavaShapeNoise(wx, wz) * 0.28;
        const nd = dist / (pool.radius * shape);
        if (nd > 1.2) continue;

        const colSurfY = getSurfaceHeight(wx, wz);

        if (nd < 0.72) {
          const localDepth = pool.depth === 2 && nd < 0.48 ? 2 : 1;
          const lavaBot = Math.max(minY + 1, pool.poolY - localDepth + 1);

          // Каменное дно под лавой
          for (let y = lavaBot - 2; y < lavaBot; y++) {
            if (y >= minY && y <= maxY) {
              rawBlocks[getRawIdx(lx, y, lz)] = BLOCK_STONE;
            }
          }
          // Лава
          for (let y = lavaBot; y <= pool.poolY; y++) {
            if (y >= minY && y <= maxY) {
              rawBlocks[getRawIdx(lx, y, lz)] = BLOCK_LAVA;
              if (y > highestSolidY) highestSolidY = y;
            }
          }
          // Воздух над лавой (плавный свод в пещерах и открытый кратер на поверхности)
          const airTop = pool.isCave
            ? Math.min(maxY, pool.poolY + (nd < 0.45 ? 3 : 2))
            : Math.min(maxY, Math.max(colSurfY, pool.poolY) + 3);
          for (let y = pool.poolY + 1; y <= airTop; y++) {
            rawBlocks[getRawIdx(lx, y, lz)] = BLOCK_AIR;
          }
        } else {
          // Каменный берег: не выступает выше уровня земли и рвано переходит в рельеф
          const rimBot = Math.max(minY, pool.poolY - pool.depth);
          const rimTop = pool.isCave
            ? pool.poolY
            : Math.min(pool.poolY, colSurfY);
          for (let y = rimBot; y <= rimTop; y++) {
            if (y <= maxY) {
              rawBlocks[getRawIdx(lx, y, lz)] = BLOCK_STONE;
              if (y > highestSolidY) highestSolidY = y;
            }
          }

          if (pool.isCave) {
            if (nd < 0.92 && pool.poolY + 1 <= maxY) {
              rawBlocks[getRawIdx(lx, pool.poolY + 1, lz)] = BLOCK_AIR;
            }
          } else {
            // На поверхности: расширяем вырез кратера, а часть крайних блоков заменяем на камень
            if (nd < 0.88) {
              const clearTop = Math.min(maxY, colSurfY + 3);
              for (let y = pool.poolY + 1; y <= clearTop; y++) {
                rawBlocks[getRawIdx(lx, y, lz)] = BLOCK_AIR;
              }
            } else if (
              nd < 1.08 &&
              colSurfY >= pool.poolY &&
              getLavaShapeNoise(wx * 2.3, wz * 2.3) > -0.1
            ) {
              rawBlocks[getRawIdx(lx, colSurfY, lz)] = BLOCK_STONE;
            }
          }
        }
      }
    }
  }

  // 2. Деревья и Иггдрасили (обрезаются строго по границам текущего чанка)
  const setBlock = (wx: number, wy: number, wz: number, type: number) => {
    const lx = wx - baseWX;
    const lz = wz - baseWZ;
    if (
      lx >= 0 &&
      lx < chunkSize &&
      lz >= 0 &&
      lz < chunkSize &&
      wy >= minY &&
      wy <= maxY
    ) {
      if (wy > highestSolidY) highestSolidY = wy;
      const idx3d = getRawIdx(lx, wy, lz);
      if (type === BLOCK_OAK_LOG || rawBlocks[idx3d] === BLOCK_AIR) {
        rawBlocks[idx3d] = type;
      }
    }
  };

  const NORMAL_RADIUS = 28;
  const treeSpots = getTreePositionsInBounds(
    baseWX - NORMAL_RADIUS,
    baseWX + chunkSize + NORMAL_RADIUS - 1,
    baseWZ - NORMAL_RADIUS,
    baseWZ + chunkSize + NORMAL_RADIUS - 1,
  );
  for (let i = 0; i < treeSpots.length; i++) {
    const [wX, wZ] = treeSpots[i];
    const treeData = getTreeData(wX, wZ);
    if (!treeData) continue;
    buildTree(wX, getSurfaceHeight(wX, wZ) + 1, wZ, setBlock, treeData);
  }

  const YGG_RADIUS = 65;
  const minCellX = Math.floor((baseWX - YGG_RADIUS) / 100);
  const maxCellX = Math.floor((baseWX + chunkSize + YGG_RADIUS) / 100);
  const minCellZ = Math.floor((baseWZ - YGG_RADIUS) / 100);
  const maxCellZ = Math.floor((baseWZ + chunkSize + YGG_RADIUS) / 100);

  for (let cx = minCellX; cx <= maxCellX; cx++) {
    for (let cz = minCellZ; cz <= maxCellZ; cz++) {
      buildYggdrasils(cx, cz, setBlock);
    }
  }

  // 3. Трава и розы на поверхности
  const caneStalks = getSugarCaneStalksInBounds(
    baseWX,
    baseWX + chunkSize - 1,
    baseWZ,
    baseWZ + chunkSize - 1,
  );
  for (let i = 0; i < caneStalks.length; i++) {
    const stalk = caneStalks[i];
    const lx = stalk.x - baseWX;
    const lz = stalk.z - baseWZ;
    if (lx < 0 || lx >= chunkSize || lz < 0 || lz >= chunkSize) continue;
    const sy = getSurfaceHeight(stalk.x, stalk.z);
    if (sy < minY || sy >= maxY) continue;
    const ground = rawBlocks[getRawIdx(lx, sy, lz)];
    if (
      ground !== BLOCK_GRASS &&
      ground !== BLOCK_SAND &&
      ground !== BLOCK_DIRT
    ) {
      continue;
    }
    for (let h = 1; h <= stalk.height; h++) {
      const cy = sy + h;
      if (cy > maxY) break;
      const cIdx = getRawIdx(lx, cy, lz);
      if (rawBlocks[cIdx] !== BLOCK_AIR) break;
      rawBlocks[cIdx] = BLOCK_SUGAR_CANE;
      if (cy > highestSolidY) highestSolidY = cy;
    }
  }
  for (let x = 0; x < chunkSize; x++) {
    const wX = baseWX + x;
    for (let z = 0; z < chunkSize; z++) {
      const wZ = baseWZ + z;
      const surfaceY = getSurfaceHeight(wX, wZ);
      const aboveY = surfaceY + 1;
      if (aboveY > maxY) continue;

      const surfIdx = getRawIdx(x, surfaceY, z);
      if (rawBlocks[surfIdx] !== BLOCK_GRASS) continue;

      const aboveIdx = getRawIdx(x, aboveY, z);
      if (rawBlocks[aboveIdx] !== BLOCK_AIR) continue;

      const plant = getNaturalPlantAt(wX, wZ);
      if (plant !== BLOCK_AIR) {
        rawBlocks[aboveIdx] = plant;
        if (aboveY > highestSolidY) highestSolidY = aboveY;
      }
    }
  }

  if (rawChunkCache.size >= MAX_RAW_CACHE) {
    const oldestKey = rawChunkCache.keys().next().value;
    if (oldestKey !== undefined) rawChunkCache.delete(oldestKey);
  }

  const result: CachedRawChunk = {
    blocks: rawBlocks,
    maxY: Math.min(maxY, highestSolidY),
  };
  rawChunkCache.set(rKey, result);
  return result;
}

function ensureBuffers(_w: number, _d: number, total3DCells: number) {
  if (cached3DSize < total3DCells) {
    cached3DSize = total3DCells;
    lightMap = new Uint8Array(total3DCells);
    blockLightMap = new Uint8Array(total3DCells);
    queue = new Int32Array(total3DCells);
    blockQueue = new Int32Array(total3DCells);
    blockTypeMap = new Uint16Array(total3DCells);
  } else {
    blockLightMap.fill(0, 0, total3DCells);
    blockTypeMap.fill(0, 0, total3DCells);
  }
}

function pushTorchBox(
  buffer: {
    pos: number[];
    uv: number[];
    col: number[];
    light: number[];
    ind: number[];
    layer: number[];
  },
  posX: number,
  posY: number,
  posZ: number,
  torchType: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  matTop: number,
  matSide: number,
  matBottom: number,
  skyL: number,
  blockL: number,
) {
  const isWall = torchType !== BLOCK_TORCH;
  const tilt = isWall ? 0.38 : 0;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  let yawCos = 1,
    yawSin = 0;
  if (torchType === BLOCK_TORCH_WEST) {
    yawCos = -1;
    yawSin = 0;
  } else if (torchType === BLOCK_TORCH_SOUTH) {
    yawCos = 0;
    yawSin = -1;
  } else if (torchType === BLOCK_TORCH_NORTH) {
    yawCos = 0;
    yawSin = 1;
  }

  const transformPoint = (ux: number, uy: number, uz: number) => {
    const lx = minX + (maxX - minX) * ux;
    const ly = minY + (maxY - minY) * uy;
    const lz = minZ + (maxZ - minZ) * uz;

    const px = isWall ? lx * cosT + ly * sinT - H - 0.11 : lx;
    const py = isWall ? -lx * sinT + ly * cosT - 0.32 : ly - H;
    const pz = lz;

    const rx = px * yawCos + pz * yawSin;
    const rz = -px * yawSin + pz * yawCos;

    return [posX + rx, posY + py, posZ + rz];
  };

  for (let f = 0; f < 6; f++) {
    const face = UNIT_FACES[f];
    const matIdx = f === 2 ? matTop : f === 3 ? matBottom : matSide;

    const vOffset = buffer.pos.length / 3;

    const shade = face.shade;

    for (let i = 0; i < 4; i++) {
      const c = face.corners[i];
      const [wx, wy, wz] = transformPoint(c[0], c[1], c[2]);
      buffer.pos.push(wx, wy, wz);
      buffer.col.push(shade, shade, shade);
      buffer.light.push(skyL, blockL);
      buffer.uv.push(UVS[i][0], UVS[i][1]);
      buffer.layer.push(matIdx);
    }

    buffer.ind.push(
      vOffset,
      vOffset + 1,
      vOffset + 2,
      vOffset,
      vOffset + 2,
      vOffset + 3,
    );
  }
}
function pushLeverGeometry(
  buffer: RawEmitBuffer,
  posX: number,
  posY: number,
  posZ: number,
  face: number,
  powered: boolean,
  skyL: number,
  blockL: number,
) {
  const P = BLOCK_SIZE / 16;

  // 1. Маленький булыжниковый камешек у основания (слот 10)
  if (face === 0) {
    pushScaledBox(
      buffer,
      posX,
      posY,
      posZ,
      -H,
      -H + 3 * P,
      -4 * P,
      4 * P,
      -3 * P,
      3 * P,
      10,
      skyL,
      blockL,
    );
  } else if (face === 1) {
    pushScaledBox(
      buffer,
      posX,
      posY,
      posZ,
      H - 3 * P,
      H,
      -4 * P,
      4 * P,
      -3 * P,
      3 * P,
      10,
      skyL,
      blockL,
    );
  } else if (face === 2) {
    pushScaledBox(
      buffer,
      posX,
      posY,
      posZ,
      -3 * P,
      3 * P,
      -H,
      -H + 3 * P,
      -4 * P,
      4 * P,
      10,
      skyL,
      blockL,
    );
  } else if (face === 3) {
    pushScaledBox(
      buffer,
      posX,
      posY,
      posZ,
      -3 * P,
      3 * P,
      H - 3 * P,
      H,
      -4 * P,
      4 * P,
      10,
      skyL,
      blockL,
    );
  } else if (face === 4) {
    pushScaledBox(
      buffer,
      posX,
      posY,
      posZ,
      -3 * P,
      3 * P,
      -4 * P,
      4 * P,
      -H,
      -H + 3 * P,
      10,
      skyL,
      blockL,
    );
  } else if (face === 5) {
    pushScaledBox(
      buffer,
      posX,
      posY,
      posZ,
      -3 * P,
      3 * P,
      -4 * P,
      4 * P,
      H - 3 * P,
      H,
      10,
      skyL,
      blockL,
    );
  } else if (face === 6) {
    pushScaledBox(
      buffer,
      posX,
      posY,
      posZ,
      -4 * P,
      4 * P,
      -H,
      -H + 3 * P,
      -3 * P,
      3 * P,
      10,
      skyL,
      blockL,
    );
  } else {
    pushScaledBox(
      buffer,
      posX,
      posY,
      posZ,
      -4 * P,
      4 * P,
      H - 3 * P,
      H,
      -3 * P,
      3 * P,
      10,
      skyL,
      blockL,
    );
  }

  // 2. Палка ровной ширины (2x2 px) без ступеньки + серая верхушка (слот 65)
  const emitPart = (
    yMin: number,
    yMax: number,
    halfW: number,
    matTop: number,
    matSide: number,
    matBot: number,
  ) => {
    const transformPoint = (ux: number, uy: number, uz: number) => {
      const lx = -halfW + halfW * 2 * ux;
      const ly = yMin + (yMax - yMin) * uy;
      const lz = -halfW + halfW * 2 * uz;

      if (face === 2 || face === 3) {
        const signY = face === 2 ? 1 : -1;
        const angle = powered ? 0.65 : -0.65;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const ry = (ly * cosA - lz * sinA) * signY;
        const rz = (ly * sinA + lz * cosA) * signY; // <-- добавили * signY
        const pyBase = face === 2 ? posY - H + 1.5 * P : posY + H - 1.5 * P;
        return [posX + lx, pyBase + ry, posZ + rz];
      }

      if (face === 6 || face === 7) {
        const signY = face === 6 ? 1 : -1;
        const angle = powered ? 0.65 : -0.65;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const ry = (ly * cosA - lx * sinA) * signY;
        const rx = (ly * sinA + lx * cosA) * signY; // <-- добавили * signY
        const pyBase = face === 6 ? posY - H + 1.5 * P : posY + H - 1.5 * P;
        return [posX + rx, pyBase + ry, posZ + lz];
      }

      // На стене: при OFF смотрит вверх (+0.75), при ON опускается вниз (-0.75)
      const nx = face === 0 ? 1 : face === 1 ? -1 : 0;
      const nz = face === 4 ? 1 : face === 5 ? -1 : 0;
      const pitch = powered ? -0.75 : 0.75;
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const pOut = ly * cosP - lz * sinP;
      const pUp = ly * sinP + lz * cosP;
      const pSide = lx;

      const pivX = posX + nx * (-H + 1.5 * P);
      const pivZ = posZ + nz * (-H + 1.5 * P);
      return [
        pivX + nx * pOut - nz * pSide, // <-- был +, стал -
        posY + pUp,
        pivZ + nz * pOut + nx * pSide, // <-- был -, стал +
      ];
    };

    for (let f = 0; f < 6; f++) {
      const faceDef = UNIT_FACES[f];
      const matIdx = f === 2 ? matTop : f === 3 ? matBot : matSide;
      const vOffset = buffer.pos.length / 3;
      const shade = faceDef.shade;

      for (let i = 0; i < 4; i++) {
        const c = faceDef.corners[i];
        const [wx, wy, wz] = transformPoint(c[0], c[1], c[2]);
        buffer.pos.push(wx, wy, wz);
        buffer.col.push(shade, shade, shade);
        buffer.light.push(skyL, blockL);
        buffer.uv.push(UVS[i][0], UVS[i][1]);
        buffer.layer.push(matIdx);
      }
      buffer.ind.push(
        vOffset,
        vOffset + 1,
        vOffset + 2,
        vOffset,
        vOffset + 2,
        vOffset + 3,
      );
    }
  };

  emitPart(-0.5 * P, 6.2 * P, P, 15, 14, 15);
  emitPart(6.2 * P, 8.5 * P, P, 65, 65, 65);
}
function pushSingleQuad(
  buffer: {
    pos: number[];
    uv: number[];
    col: number[];
    light: number[];
    layer: number[];
    ind: number[];
  },
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number],
  _norm: [number, number, number],
  matIdx: number,
  skyL: number,
  blockL: number,
  r = 0.95,
  g = 0.95,
  b = 0.95,
) {
  const vOffset = buffer.pos.length / 3;
  buffer.pos.push(...p0, ...p1, ...p2, ...p3);
  buffer.col.push(r, g, b, r, g, b, r, g, b, r, g, b);
  buffer.light.push(skyL, blockL, skyL, blockL, skyL, blockL, skyL, blockL);
  buffer.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
  buffer.layer.push(matIdx, matIdx, matIdx, matIdx);
  buffer.ind.push(
    vOffset,
    vOffset + 1,
    vOffset + 2,
    vOffset,
    vOffset + 2,
    vOffset + 3,
  );
}

function pushPaneBox(
  buffer: {
    pos: number[];
    layer: number[];
    uv: number[];
    col: number[];
    light: number[];
    ind: number[];
  },
  posX: number,
  posY: number,
  posZ: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  matIdx: number,
  skyL: number,
  blockL: number,
  skipFaces: readonly [boolean, boolean, boolean, boolean, boolean, boolean],
) {
  for (let f = 0; f < 6; f++) {
    if (skipFaces[f]) continue;
    const face = UNIT_FACES[f];
    const vOffset = buffer.pos.length / 3;
    const shade = face.shade;

    let fU0: number;
    let fU1: number;
    if (f === 0 || f === 1) {
      fU0 = (z0 + H) / BLOCK_SIZE;
      fU1 = (z1 + H) / BLOCK_SIZE;
    } else if (f === 4 || f === 5) {
      fU0 = (x0 + H) / BLOCK_SIZE;
      fU1 = (x1 + H) / BLOCK_SIZE;
    } else {
      fU0 = 0;
      fU1 = 0.125;
    }

    for (let i = 0; i < 4; i++) {
      const c = face.corners[i];
      const wx = posX + x0 + (x1 - x0) * c[0];
      const wy = posY + y0 + (y1 - y0) * c[1];
      const wz = posZ + z0 + (z1 - z0) * c[2];
      buffer.pos.push(wx, wy, wz);
      buffer.col.push(shade, shade, shade);
      buffer.light.push(skyL, blockL);
      buffer.uv.push(UVS[i][0] === 0 ? fU0 : fU1, UVS[i][1]);
      buffer.layer.push(matIdx);
    }

    buffer.ind.push(
      vOffset,
      vOffset + 1,
      vOffset + 2,
      vOffset,
      vOffset + 2,
      vOffset + 3,
    );
  }
}

function pushScaledBox(
  buffer: RawEmitBuffer,
  posX: number,
  posY: number,
  posZ: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  matIdx: number,
  skyL: number,
  blockL: number,
) {
  for (let f = 0; f < 6; f++) {
    const face = UNIT_FACES[f];
    const vOffset = buffer.pos.length / 3;
    const shade = face.shade;

    let u0: number, u1: number, v0: number, v1: number;
    if (f === 0 || f === 1) {
      u0 = (z0 + H) / BLOCK_SIZE;
      u1 = (z1 + H) / BLOCK_SIZE;
      v0 = (y0 + H) / BLOCK_SIZE;
      v1 = (y1 + H) / BLOCK_SIZE;
    } else if (f === 2 || f === 3) {
      u0 = (x0 + H) / BLOCK_SIZE;
      u1 = (x1 + H) / BLOCK_SIZE;
      v0 = (z0 + H) / BLOCK_SIZE;
      v1 = (z1 + H) / BLOCK_SIZE;
    } else {
      u0 = (x0 + H) / BLOCK_SIZE;
      u1 = (x1 + H) / BLOCK_SIZE;
      v0 = (y0 + H) / BLOCK_SIZE;
      v1 = (y1 + H) / BLOCK_SIZE;
    }

    for (let i = 0; i < 4; i++) {
      const c = face.corners[i];
      buffer.pos.push(
        posX + x0 + (x1 - x0) * c[0],
        posY + y0 + (y1 - y0) * c[1],
        posZ + z0 + (z1 - z0) * c[2],
      );
      buffer.col.push(shade, shade, shade);
      buffer.light.push(skyL, blockL);
      buffer.uv.push(UVS[i][0] === 0 ? u0 : u1, UVS[i][1] === 0 ? v0 : v1);
      buffer.layer.push(matIdx);
    }

    buffer.ind.push(
      vOffset,
      vOffset + 1,
      vOffset + 2,
      vOffset,
      vOffset + 2,
      vOffset + 3,
    );
  }
}

function pushTexturedBox(
  buffer: RawEmitBuffer,
  posX: number,
  posY: number,
  posZ: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  faceSlots: readonly [number, number, number, number, number, number],
  skipFaces: readonly [boolean, boolean, boolean, boolean, boolean, boolean],
  skyL: number,
  blockL: number,
  sideVMin = 0,
  sideVMax = 1,
  topTint = 1,
  topUMin = 0,
  topUMax = 1,
  topVMin = 0,
  topVMax = 1,
) {
  for (let f = 0; f < 6; f++) {
    if (skipFaces[f]) continue;
    const face = UNIT_FACES[f];
    const vOffset = buffer.pos.length / 3;
    const shade = f === 2 ? face.shade * topTint : face.shade;
    const matIdx = faceSlots[f];
    const isSide = f !== 2 && f !== 3;

    for (let i = 0; i < 4; i++) {
      const c = face.corners[i];
      buffer.pos.push(
        posX + x0 + (x1 - x0) * c[0],
        posY + y0 + (y1 - y0) * c[1],
        posZ + z0 + (z1 - z0) * c[2],
      );
      buffer.col.push(shade, shade, shade);
      buffer.light.push(skyL, blockL);
      const u = f === 2 ? topUMin + (topUMax - topUMin) * UVS[i][0] : UVS[i][0];
      const v = isSide
        ? sideVMin + (sideVMax - sideVMin) * UVS[i][1]
        : f === 2
          ? topVMin + (topVMax - topVMin) * UVS[i][1]
          : UVS[i][1];
      buffer.uv.push(u, v);
      buffer.layer.push(matIdx);
    }

    buffer.ind.push(
      vOffset,
      vOffset + 1,
      vOffset + 2,
      vOffset,
      vOffset + 2,
      vOffset + 3,
    );
  }
}

interface ChunkBufferData {
  pos: ArrayBuffer;
  uv: ArrayBuffer;
  col: ArrayBuffer;
  light: ArrayBuffer;
  ind: ArrayBuffer;
  layer?: ArrayBuffer;
}

interface ChunkBandPayload extends ChunkBufferData {
  band: number;
}

interface RawEmitBuffer {
  pos: number[];
  uv: number[];
  col: number[];
  light: number[];
  layer: number[];
  ind: number[];
}

let visVisited = new Uint8Array(0);
let visQueue = new Int32Array(0);

function ensureVisBuffers(vol: number) {
  if (visVisited.length < vol) {
    visVisited = new Uint8Array(vol);
    visQueue = new Int32Array(vol);
  }
}
function toUint16Uv(values: number[]): ArrayBuffer {
  const buf = new ArrayBuffer(values.length * 2);
  const out = new Uint16Array(buf);
  for (let i = 0; i < values.length; i++) {
    const scaled = Math.round(values[i] * 1024);
    out[i] = scaled < 0 ? 0 : scaled > 65535 ? 65535 : scaled;
  }
  return buf;
}
function toHalfRangeUint8(values: number[]): ArrayBuffer {
  const buf = new ArrayBuffer(values.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < values.length; i++) {
    const scaled = Math.round(values[i] * 127.5);
    out[i] = scaled < 0 ? 0 : scaled > 255 ? 255 : scaled;
  }
  return buf;
}

interface ChunkPayload {
  chunkX: number;
  chunkZ: number;
  requestId?: number;
  blockTypeMap: ArrayBuffer;
  blockMapMaxY: number;
  geometryBands: ChunkBandPayload[];
  cutoutBands?: ChunkBandPayload[];
  visMasks: ArrayBuffer;
  waterGeometry?: ChunkBufferData;
  plantGeometry?: ChunkBufferData;
  fireGeometry?: ChunkBufferData;
  lavaGeometry?: ChunkBufferData;
}

self.onmessage = (event: MessageEvent) => {
  const {
    chunkX,
    chunkZ,
    chunkSize,
    seed,
    worldSize,
    modifiedBlocksBuffer,
    requestId,
    ironBarsMask,
  } = event.data;

  if (ironBarsMask) {
    cachedIronBarsMask = ironBarsMask;
  }

  const activeSeed = seed || "default_seed";
  const activeSize = setActiveWorldSize(worldSize as WorldSize | undefined);
  if (activeSeed !== cachedSeedKey || activeSize !== cachedWorldSize) {
    initTerrainSeed(activeSeed, activeSize);
    rawChunkCache.clear();
    cachedSeedKey = activeSeed;
    cachedWorldSize = activeSize;
  }

  const cfg = getWorldConfig(activeSize);
  const W = chunkSize + LIGHT_PAD * 2;
  const D = chunkSize + LIGHT_PAD * 2;
  const MIN_Y = cfg.minY;
  const MAX_Y = cfg.maxY;
  const WATER_LEVEL = cfg.waterLevel;
  const H_SIZE = MAX_Y - MIN_Y + 1;
  const SLICE = W * D;
  const total3DCells = SLICE * H_SIZE;

  const get3DIndex = (lx: number, ly: number, lz: number) =>
    lx + LIGHT_PAD + (lz + LIGHT_PAD) * W + (ly - MIN_Y) * SLICE;

  ensureBuffers(W, D, total3DCells);

  // 1-2. Собираем область с LIGHT_PAD из кэшированных чистых чанков (3x3)
  let highestSolidY = MIN_Y;
  const rawSlice = chunkSize * chunkSize;

  for (let dx = -1; dx <= 1; dx++) {
    const startLx = dx === -1 ? -LIGHT_PAD : dx === 0 ? 0 : chunkSize;
    const endLx = dx === -1 ? 0 : dx === 0 ? chunkSize : chunkSize + LIGHT_PAD;
    const copyW = endLx - startLx;
    const srcX0 = startLx - dx * chunkSize;

    for (let dz = -1; dz <= 1; dz++) {
      const raw = getOrGenerateRawChunk(
        chunkX + dx,
        chunkZ + dz,
        chunkSize,
        MIN_Y,
        MAX_Y,
        WATER_LEVEL,
        H_SIZE,
      );
      if (raw.maxY > highestSolidY) highestSolidY = raw.maxY;

      const startLz = dz === -1 ? -LIGHT_PAD : dz === 0 ? 0 : chunkSize;
      const endLz =
        dz === -1 ? 0 : dz === 0 ? chunkSize : chunkSize + LIGHT_PAD;
      const maxCopyY = raw.maxY - MIN_Y;

      for (let y = 0; y <= maxCopyY; y++) {
        const srcYOff = y * rawSlice;
        const dstYOff = y * SLICE;
        for (let lz = startLz; lz < endLz; lz++) {
          const srcLz = lz - dz * chunkSize;
          const srcStart = srcYOff + srcLz * chunkSize + srcX0;
          const dstStart =
            dstYOff + (lz + LIGHT_PAD) * W + (startLx + LIGHT_PAD);
          blockTypeMap.set(
            raw.blocks.subarray(srcStart, srcStart + copyW),
            dstStart,
          );
        }
      }
    }
  }

  // 3. НАКЛАДЫВАЕМ ДЕЙСТВИЯ ИГРОКА И ИНИЦИАЛИЗИРУЕМ ИСТОЧНИКИ BLOCK-LIGHT
  let bHead = 0,
    bTail = 0;

  if (modifiedBlocksBuffer && modifiedBlocksBuffer.length > 0) {
    const minX = chunkX * chunkSize - LIGHT_PAD,
      maxX = (chunkX + 1) * chunkSize + LIGHT_PAD - 1;
    const minZ = chunkZ * chunkSize - LIGHT_PAD,
      maxZ = (chunkZ + 1) * chunkSize + LIGHT_PAD - 1;
    for (let i = 0; i < modifiedBlocksBuffer.length; i += 4) {
      const bx = modifiedBlocksBuffer[i],
        by = modifiedBlocksBuffer[i + 1],
        bz = modifiedBlocksBuffer[i + 2],
        btype = modifiedBlocksBuffer[i + 3];
      if (
        bx >= minX &&
        bx <= maxX &&
        bz >= minZ &&
        bz <= maxZ &&
        by >= MIN_Y &&
        by <= MAX_Y
      ) {
        const lx = bx - chunkX * chunkSize;
        const lz = bz - chunkZ * chunkSize;
        const idx3d = get3DIndex(lx, by, lz);
        blockTypeMap[idx3d] = btype;
        if (btype !== BLOCK_AIR && by > highestSolidY) {
          highestSolidY = by;
        }

        const lightLvl = getBlockLightLevel(btype);
        if (lightLvl > 0 && bTail < blockQueue.length) {
          blockLightMap[idx3d] = lightLvl;
          blockQueue[bTail++] =
            (lx + LIGHT_PAD) |
            ((lz + LIGHT_PAD) << 6) |
            ((by - MIN_Y) << 12) |
            (lightLvl << 21);
        }
      }
    }
  }

  // 4. РАСЧЕТ СОЛНЕЧНОГО СВЕТА И БЛОЧНОГО СВЕТА
  highestSolidY = Math.min(MAX_Y, highestSolidY);
  const maxL = chunkSize + LIGHT_PAD;

  const isTransparentForLight = (bType: number) =>
    bType === BLOCK_AIR ||
    bType === BLOCK_OAK_LEAVES ||
    isTorchBlock(bType) ||
    isWaterBlock(bType) ||
    isPlantBlock(bType) ||
    isGlassBlock(bType) ||
    isWoodDecoBlock(bType) ||
    isChestBlock(bType) ||
    isDoorBlock(bType) ||
    isPressurePlateBlock(bType) ||
    isButtonBlock(bType) ||
    isTrapdoorBlock(bType) ||
    isLadderBlock(bType) ||
    isPressurePlateBlock(bType) ||
    isWallBlock(bType) ||
    isCakeBlock(bType) ||
    isLeverBlock(bType) ||
    isBedBlock(bType) ||
    isFireBlock(bType) ||
    bType === BLOCK_IRON_BARS;

  let head = 0,
    tail = 0;
  const lightTopY = Math.min(MAX_Y, highestSolidY + 2);

  for (let x = -LIGHT_PAD; x < maxL; x++) {
    for (let z = -LIGHT_PAD; z < maxL; z++) {
      let sunLevel = 15;
      let idx = get3DIndex(x, lightTopY, z);
      for (let y = lightTopY; y >= MIN_Y; y--, idx -= SLICE) {
        const bType = blockTypeMap[idx];
        if (bType === BLOCK_OAK_LEAVES) {
          if (sunLevel > 10) sunLevel -= 1;
        } else if (isWaterBlock(bType)) {
          sunLevel = Math.max(2, sunLevel - 2);
        } else if (!isTorchBlock(bType) && bType !== BLOCK_AIR) {
          sunLevel = 0;
        }
        lightMap[idx] = sunLevel;

        const emitLvl = getBlockLightLevel(bType);
        if (emitLvl > blockLightMap[idx]) {
          blockLightMap[idx] = emitLvl;
          if (bTail < blockQueue.length) {
            blockQueue[bTail++] =
              (x + LIGHT_PAD) |
              ((z + LIGHT_PAD) << 6) |
              ((y - MIN_Y) << 12) |
              (emitLvl << 21);
          }
        }
      }
    }
  }

  // Добавляем в BFS только граничные клетки неба (сдвигами по SLICE)
  for (let x = -LIGHT_PAD; x < maxL; x++) {
    for (let z = -LIGHT_PAD; z < maxL; z++) {
      let idx = get3DIndex(x, lightTopY, z);
      for (let y = lightTopY; y >= MIN_Y; y--, idx -= SLICE) {
        const l = lightMap[idx];
        if (l <= 1) continue;
        const threshold = l - 1;
        if (
          (x + 1 < maxL && lightMap[idx + 1] < threshold) ||
          (x - 1 >= -LIGHT_PAD && lightMap[idx - 1] < threshold) ||
          (z + 1 < maxL && lightMap[idx + W] < threshold) ||
          (z - 1 >= -LIGHT_PAD && lightMap[idx - W] < threshold) ||
          (y > MIN_Y && lightMap[idx - SLICE] < threshold)
        ) {
          if (tail < queue.length) {
            queue[tail++] =
              (x + LIGHT_PAD) |
              ((z + LIGHT_PAD) << 6) |
              ((y - MIN_Y) << 12) |
              (l << 21);
          }
        }
      }
    }
  }

  const dirs = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1];
  const dirOffsets = [1, -1, SLICE, -SLICE, W, -W];

  // BFS: Солнечный свет (упаковка в 1 Int32 = в 4 раза меньше RAM)
  const maxUySky = lightTopY - MIN_Y;
  while (head < tail) {
    const packed = queue[head++];
    const ux = packed & 0x3f;
    const uz = (packed >> 6) & 0x3f;
    const uy = (packed >> 12) & 0x1ff;
    const l = (packed >> 21) & 0xf;
    if (l <= 1) continue;
    const baseIdx = ux + uz * W + uy * SLICE;
    if (l < lightMap[baseIdx]) continue;
    for (let d = 0; d < 6; d++) {
      const i = d * 3;
      const nux = ux + dirs[i];
      const nuy = uy + dirs[i + 1];
      const nuz = uz + dirs[i + 2];
      if (
        nux < 0 ||
        nux >= W ||
        nuz < 0 ||
        nuz >= D ||
        nuy < 0 ||
        nuy > maxUySky
      )
        continue;
      const nIdx = baseIdx + dirOffsets[d];
      const nType = blockTypeMap[nIdx];
      if (isTransparentForLight(nType)) {
        const nextLight = l - (isWaterBlock(nType) ? 2 : 1);
        if (nextLight > lightMap[nIdx]) {
          lightMap[nIdx] = nextLight;
          if (tail < queue.length) {
            queue[tail++] = nux | (nuz << 6) | (nuy << 12) | (nextLight << 21);
          }
        }
      }
    }
  }

  // BFS: Блочный свет (от факелов)
  const maxUy = MAX_Y - MIN_Y;
  const hasBlockLight = bTail > 0;
  while (bHead < bTail) {
    const packed = blockQueue[bHead++];
    const ux = packed & 0x3f;
    const uz = (packed >> 6) & 0x3f;
    const uy = (packed >> 12) & 0x1ff;
    const l = (packed >> 21) & 0xf;
    if (l <= 1) continue;
    const baseIdx = ux + uz * W + uy * SLICE;
    if (l < blockLightMap[baseIdx]) continue;
    for (let d = 0; d < 6; d++) {
      const i = d * 3;
      const nux = ux + dirs[i];
      const nuy = uy + dirs[i + 1];
      const nuz = uz + dirs[i + 2];
      if (nux < 0 || nux >= W || nuz < 0 || nuz >= D || nuy < 0 || nuy > maxUy)
        continue;
      const nIdx = baseIdx + dirOffsets[d];
      const nType = blockTypeMap[nIdx];
      if (isTransparentForLight(nType)) {
        const nextLight = l - (isWaterBlock(nType) ? 2 : 1);
        if (nextLight > blockLightMap[nIdx]) {
          blockLightMap[nIdx] = nextLight;
          if (bTail < blockQueue.length) {
            blockQueue[bTail++] =
              nux | (nuz << 6) | (nuy << 12) | (nextLight << 21);
          }
        }
      }
    }
  }

  const getSkyLight = (nx: number, ny: number, nz: number) => {
    if (ny > lightTopY) return 15;
    if (
      nx < -LIGHT_PAD ||
      nx >= maxL ||
      nz < -LIGHT_PAD ||
      nz >= maxL ||
      ny < MIN_Y
    )
      return 0;
    return lightMap[get3DIndex(nx, ny, nz)];
  };

  const getBlockLight = (nx: number, ny: number, nz: number) => {
    if (
      nx < -LIGHT_PAD ||
      nx >= maxL ||
      nz < -LIGHT_PAD ||
      nz >= maxL ||
      ny < MIN_Y ||
      ny > MAX_Y
    )
      return 0;
    return blockLightMap[get3DIndex(nx, ny, nz)];
  };
  const isExposedLeaf = (lx: number, ly: number, lz: number) => {
    const check = (ax: number, ay: number, az: number) => {
      if (ay > MAX_Y) return true;
      if (ay < MIN_Y) return false;
      const t = blockTypeMap[get3DIndex(ax, ay, az)];
      return t !== BLOCK_OAK_LEAVES && isTransparentForLight(t);
    };
    return (
      check(lx + 1, ly, lz) ||
      check(lx - 1, ly, lz) ||
      check(lx, ly + 1, lz) ||
      check(lx, ly - 1, lz) ||
      check(lx, ly, lz + 1) ||
      check(lx, ly, lz - 1)
    );
  };
  const opaqueBands: (RawEmitBuffer | undefined)[] = [];
  const getOpaqueBand = (wy: number): RawEmitBuffer => {
    const b = Math.floor((wy - MIN_Y) / BAND_HEIGHT);
    let buf = opaqueBands[b];
    if (!buf) {
      buf = { pos: [], layer: [], uv: [], col: [], light: [], ind: [] };
      opaqueBands[b] = buf;
    }
    return buf;
  };
  const cutoutBands: (RawEmitBuffer | undefined)[] = [];
  const getCutoutBand = (wy: number): RawEmitBuffer => {
    const b = Math.floor((wy - MIN_Y) / BAND_HEIGHT);
    let buf = cutoutBands[b];
    if (!buf) {
      buf = { pos: [], layer: [], uv: [], col: [], light: [], ind: [] };
      cutoutBands[b] = buf;
    }
    return buf;
  };

  const plantBuffer = {
    pos: [] as number[],
    uv: [] as number[],
    col: [] as number[],
    light: [] as number[],
    layer: [] as number[],
    ind: [] as number[],
  };

  const waterBuffer = {
    pos: [] as number[],
    uv: [] as number[],
    col: [] as number[],
    light: [] as number[],
    layer: [] as number[],
    ind: [] as number[],
  };
  const fireBuffer = {
    pos: [] as number[],
    uv: [] as number[],
    col: [] as number[],
    light: [] as number[],
    layer: [] as number[],
    ind: [] as number[],
  };

  const lavaBuffer = {
    pos: [] as number[],
    uv: [] as number[],
    col: [] as number[],
    light: [] as number[],
    ind: [] as number[],
  };
  opaqueGreedy.ensure(chunkSize, H_SIZE);
  opaqueGreedy.clear();
  cutoutGreedy.ensure(chunkSize, H_SIZE);
  cutoutGreedy.clear();
  waterTopGreedy.clear();

  // 5. ГЕНЕРАЦИЯ МЕШЕЙ
  for (let x = 0; x < chunkSize; x++) {
    for (let z = 0; z < chunkSize; z++) {
      let idx = get3DIndex(x, MIN_Y, z);
      for (let y = MIN_Y; y <= highestSolidY; y++, idx += SLICE) {
        const bType = blockTypeMap[idx];
        if (bType === BLOCK_AIR) continue;

        const posX = (chunkX * chunkSize + x) * BLOCK_SIZE;
        const posY = (y - 0.5) * BLOCK_SIZE;
        const posZ = (chunkZ * chunkSize + z) * BLOCK_SIZE;

        // 3D-модель факела: снизу дерево (14/15), сверху огонь (13)
        if (isTorchBlock(bType)) {
          const selfSky = Math.pow(getSkyLight(x, y, z) / 15.0, 1.8);
          pushTorchBox(
            getCutoutBand(y),
            posX,
            posY,
            posZ,
            bType,
            -0.09,
            0.09,
            0.0,
            0.74,
            -0.09,
            0.09,
            15,
            14,
            15,
            selfSky,
            0.85,
          );
          pushTorchBox(
            getCutoutBand(y),
            posX,
            posY,
            posZ,
            bType,
            -0.095,
            0.095,
            0.74,
            0.96,
            -0.095,
            0.095,
            13,
            13,
            13,
            0.0,
            1.35,
          );
          continue;
        }

        if (isWaterBlock(bType)) {
          let visibleFaceMask = 0;
          const selfAbove =
            y < MAX_Y ? blockTypeMap[get3DIndex(x, y + 1, z)] : BLOCK_AIR;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = x + face.dir[0],
              ny = y + face.dir[1],
              nz = z + face.dir[2];

            if (ny > MAX_Y) {
              visibleFaceMask |= 1 << f;
            } else if (ny >= MIN_Y) {
              const neighborType = blockTypeMap[get3DIndex(nx, ny, nz)];
              if (
                neighborType === BLOCK_AIR ||
                neighborType === BLOCK_OAK_LEAVES ||
                isTorchBlock(neighborType) ||
                isPlantBlock(neighborType) ||
                (f === 2 && !isWaterBlock(neighborType))
              ) {
                visibleFaceMask |= 1 << f;
              }
            }
          }

          if (visibleFaceMask === 0) continue;

          const getEffectiveRatio = (block: number, aboveBlock: number) =>
            block === BLOCK_WATER_FALL && !isWaterBlock(aboveBlock)
              ? 0.875
              : getWaterSurfaceRatio(block);

          const getWaterCornerTopY = (sx: number, sz: number) => {
            let maxRatio = getEffectiveRatio(bType, selfAbove);
            const offsets = [
              [0, 0],
              [sx, 0],
              [0, sz],
              [sx, sz],
            ];

            for (const [ox, oz] of offsets) {
              const qx = x + ox;
              const qz = z + oz;
              if (
                qx < -LIGHT_PAD ||
                qx >= maxL ||
                qz < -LIGHT_PAD ||
                qz >= maxL
              ) {
                continue;
              }
              const qAbove =
                y < MAX_Y ? blockTypeMap[get3DIndex(qx, y + 1, qz)] : BLOCK_AIR;
              if (isWaterBlock(qAbove)) {
                return H;
              }
              const qBlock = blockTypeMap[get3DIndex(qx, y, qz)];
              if (isWaterBlock(qBlock)) {
                const ratio = getEffectiveRatio(qBlock, qAbove);
                if (ratio > maxRatio) maxRatio = ratio;
              }
            }
            return -H + maxRatio * BLOCK_SIZE;
          };

          const topTL = getWaterCornerTopY(-1, -1);
          const topTR = getWaterCornerTopY(1, -1);
          const topBL = getWaterCornerTopY(-1, 1);
          const topBR = getWaterCornerTopY(1, 1);

          // Не рисуем верхнюю грань только если она вплотную упёрлась в непрозрачный блок сверху (чтобы не было z-fighting)
          if (
            (visibleFaceMask & (1 << 2)) !== 0 &&
            y < MAX_Y &&
            topTL === H &&
            topTR === H &&
            topBL === H &&
            topBR === H &&
            !isTransparentForLight(selfAbove)
          ) {
            visibleFaceMask &= ~(1 << 2);
            if (visibleFaceMask === 0) continue;
          }

          for (let f = 0; f < 6; f++) {
            if ((visibleFaceMask & (1 << f)) === 0) continue;

            const face = FACES[f];
            const nx = x + face.dir[0],
              ny = y + face.dir[1],
              nz = z + face.dir[2];

            const skyLevel = Math.max(
              getSkyLight(nx, ny, nz),
              getSkyLight(x, y, z),
            );
            const blockLevel = hasBlockLight
              ? Math.max(getBlockLight(nx, ny, nz), getBlockLight(x, y, z))
              : 0;

            const isFlow = bType === BLOCK_WATER ? 0 : 1;

            if (
              f === 2 &&
              isFlow === 0 &&
              topTL === topTR &&
              topTR === topBL &&
              topBL === topBR
            ) {
              waterTopGreedy.addTopFace(
                x,
                y,
                z,
                posY + topTL,
                chunkSize,
                skyLevel,
                blockLevel,
                isFlow,
              );
              continue;
            }

            let flowFx = 0;
            let flowFz = 0;
            if (f === 2 && isFlow === 1) {
              const dir = getWaterFlowDirFromReader(
                x,
                y,
                z,
                bType,
                (lx, ly, lz) => {
                  if (
                    lx < -LIGHT_PAD ||
                    lx >= maxL ||
                    lz < -LIGHT_PAD ||
                    lz >= maxL ||
                    ly < MIN_Y ||
                    ly > MAX_Y
                  ) {
                    return -1;
                  }
                  return blockTypeMap[get3DIndex(lx, ly, lz)];
                },
              );
              flowFx = dir.fx;
              flowFz = dir.fz;
            }

            const vOffset = waterBuffer.pos.length / 3;
            const skyIntensity = SKY_LIGHT_LUT[skyLevel];
            const blockIntensity = hasBlockLight
              ? BLOCK_LIGHT_LUT[blockLevel]
              : 0;
            const shade = face.shade;

            for (let i = 0; i < 4; i++) {
              const c = face.corners[i];
              let cy = c[1];
              if (cy > 0) {
                if (c[0] < 0) {
                  cy = c[2] < 0 ? topTL : topBL;
                } else {
                  cy = c[2] < 0 ? topTR : topBR;
                }
              }
              const wx = posX + c[0];
              const wz = posZ + c[2];
              waterBuffer.pos.push(wx, posY + cy, wz);

              waterBuffer.col.push(shade, shade, shade);
              waterBuffer.light.push(skyIntensity, blockIntensity);
              if (f === 2 && isFlow === 1 && (flowFx !== 0 || flowFz !== 0)) {
                const uWorld = wx / BLOCK_SIZE;
                const vWorld = wz / BLOCK_SIZE;
                waterBuffer.uv.push(
                  uWorld * -flowFz + vWorld * flowFx,
                  -(uWorld * flowFx + vWorld * flowFz),
                );
              } else {
                waterBuffer.uv.push(UVS[i][0], UVS[i][1]);
              }
              waterBuffer.layer.push(isFlow);
            }
            waterBuffer.ind.push(
              vOffset,
              vOffset + 1,
              vOffset + 2,
              vOffset,
              vOffset + 2,
              vOffset + 3,
            );
          }
          continue;
        }
        if (isFireBlock(bType)) {
          const pushFireQuad = (
            p0: [number, number, number],
            p1: [number, number, number],
            p2: [number, number, number],
            p3: [number, number, number],
            layerIdx: number,
          ) => {
            const vOffset = fireBuffer.pos.length / 3;
            fireBuffer.pos.push(...p0, ...p1, ...p2, ...p3);
            fireBuffer.col.push(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1);
            fireBuffer.light.push(1, 1, 1, 1, 1, 1, 1, 1);
            fireBuffer.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
            fireBuffer.layer.push(layerIdx, layerIdx, layerIdx, layerIdx);
            fireBuffer.ind.push(
              vOffset,
              vOffset + 1,
              vOffset + 2,
              vOffset,
              vOffset + 2,
              vOffset + 3,
            );
          };

          const yBot = posY - H;
          const yTop = posY + H * 1.82;
          const edge = H * 0.99;
          const outerTilt = H * 0.16;

          if (bType === BLOCK_FIRE) {
            // 4 внешние стенки с лёгким наклоном внутрь
            pushFireQuad(
              [posX + edge, yBot, posZ - H],
              [posX + edge, yBot, posZ + H],
              [posX + edge - outerTilt, yTop, posZ + H],
              [posX + edge - outerTilt, yTop, posZ - H],
              0,
            );
            pushFireQuad(
              [posX - edge, yBot, posZ + H],
              [posX - edge, yBot, posZ - H],
              [posX - edge + outerTilt, yTop, posZ - H],
              [posX - edge + outerTilt, yTop, posZ + H],
              1,
            );
            pushFireQuad(
              [posX - H, yBot, posZ + edge],
              [posX + H, yBot, posZ + edge],
              [posX + H, yTop, posZ + edge - outerTilt],
              [posX - H, yTop, posZ + edge - outerTilt],
              0,
            );
            pushFireQuad(
              [posX + H, yBot, posZ - edge],
              [posX - H, yBot, posZ - edge],
              [posX - H, yTop, posZ - edge + outerTilt],
              [posX + H, yTop, posZ - edge + outerTilt],
              1,
            );

            // Внутренний конус: от тех же краёв (уже по ширине), сходится к центру
            const inSpan = H * 0.9;
            const yInnerTop = posY + H * 1.38;
            pushFireQuad(
              [posX + edge, yBot, posZ - inSpan],
              [posX + edge, yBot, posZ + inSpan],
              [posX, yInnerTop, posZ + inSpan],
              [posX, yInnerTop, posZ - inSpan],
              0,
            );
            pushFireQuad(
              [posX - edge, yBot, posZ + inSpan],
              [posX - edge, yBot, posZ - inSpan],
              [posX, yInnerTop, posZ - inSpan],
              [posX, yInnerTop, posZ + inSpan],
              1,
            );
            pushFireQuad(
              [posX - inSpan, yBot, posZ + edge],
              [posX + inSpan, yBot, posZ + edge],
              [posX + inSpan, yInnerTop, posZ],
              [posX - inSpan, yInnerTop, posZ],
              0,
            );
            pushFireQuad(
              [posX + inSpan, yBot, posZ - edge],
              [posX - inSpan, yBot, posZ - edge],
              [posX - inSpan, yInnerTop, posZ],
              [posX + inSpan, yInnerTop, posZ],
              1,
            );
          } else if (bType === BLOCK_FIRE_EAST) {
            pushFireQuad(
              [posX - edge, yBot, posZ + H],
              [posX - edge, yBot, posZ - H],
              [posX - edge, yTop, posZ - H],
              [posX - edge, yTop, posZ + H],
              0,
            );
          } else if (bType === BLOCK_FIRE_WEST) {
            pushFireQuad(
              [posX + edge, yBot, posZ - H],
              [posX + edge, yBot, posZ + H],
              [posX + edge, yTop, posZ + H],
              [posX + edge, yTop, posZ - H],
              1,
            );
          } else if (bType === BLOCK_FIRE_SOUTH) {
            pushFireQuad(
              [posX + H, yBot, posZ - edge],
              [posX - H, yBot, posZ - edge],
              [posX - H, yTop, posZ - edge],
              [posX + H, yTop, posZ - edge],
              0,
            );
          } else if (bType === BLOCK_FIRE_NORTH) {
            pushFireQuad(
              [posX - H, yBot, posZ + edge],
              [posX + H, yBot, posZ + edge],
              [posX + H, yTop, posZ + edge],
              [posX - H, yTop, posZ + edge],
              1,
            );
          } else if (bType === BLOCK_FIRE_CEIL) {
            const yCeil = posY + H - 0.03;
            const yDrop = posY + H - 0.38 * BLOCK_SIZE;
            pushFireQuad(
              [posX - H, yCeil, posZ - H * 0.9],
              [posX + H, yCeil, posZ - H * 0.9],
              [posX + H, yDrop, posZ + H * 0.9],
              [posX - H, yDrop, posZ + H * 0.9],
              0,
            );
            pushFireQuad(
              [posX + H, yCeil, posZ + H * 0.9],
              [posX - H, yCeil, posZ + H * 0.9],
              [posX - H, yDrop, posZ - H * 0.9],
              [posX + H, yDrop, posZ - H * 0.9],
              1,
            );
            pushFireQuad(
              [posX - H * 0.9, yCeil, posZ + H],
              [posX - H * 0.9, yCeil, posZ - H],
              [posX + H * 0.9, yDrop, posZ - H],
              [posX + H * 0.9, yDrop, posZ + H],
              0,
            );
            pushFireQuad(
              [posX + H * 0.9, yCeil, posZ - H],
              [posX + H * 0.9, yCeil, posZ + H],
              [posX - H * 0.9, yDrop, posZ + H],
              [posX - H * 0.9, yDrop, posZ - H],
              1,
            );
          }
          continue;
        }
        if (isLavaBlock(bType)) {
          let visibleFaceMask = 0;
          const selfAbove =
            y < MAX_Y ? blockTypeMap[get3DIndex(x, y + 1, z)] : BLOCK_AIR;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = x + face.dir[0],
              ny = y + face.dir[1],
              nz = z + face.dir[2];

            if (ny > MAX_Y) {
              visibleFaceMask |= 1 << f;
            } else if (ny >= MIN_Y) {
              const neighborType = blockTypeMap[get3DIndex(nx, ny, nz)];
              if (
                neighborType === BLOCK_AIR ||
                neighborType === BLOCK_OAK_LEAVES ||
                isTorchBlock(neighborType) ||
                isPlantBlock(neighborType) ||
                isFireBlock(neighborType) ||
                (f === 2 && !isLavaBlock(neighborType))
              ) {
                visibleFaceMask |= 1 << f;
              }
            }
          }

          if (visibleFaceMask === 0) continue;

          const getEffectiveLavaRatio = (block: number, aboveBlock: number) =>
            block === BLOCK_LAVA_FALL && !isLavaBlock(aboveBlock)
              ? 0.875
              : getLavaSurfaceRatio(block);

          const getLavaCornerTopY = (sx: number, sz: number) => {
            let maxRatio = getEffectiveLavaRatio(bType, selfAbove);
            const offsets = [
              [0, 0],
              [sx, 0],
              [0, sz],
              [sx, sz],
            ];

            for (const [ox, oz] of offsets) {
              const qx = x + ox;
              const qz = z + oz;
              if (
                qx < -LIGHT_PAD ||
                qx >= maxL ||
                qz < -LIGHT_PAD ||
                qz >= maxL
              ) {
                continue;
              }
              const qAbove =
                y < MAX_Y ? blockTypeMap[get3DIndex(qx, y + 1, qz)] : BLOCK_AIR;
              if (isLavaBlock(qAbove)) {
                return H;
              }
              const qBlock = blockTypeMap[get3DIndex(qx, y, qz)];
              if (isLavaBlock(qBlock)) {
                const ratio = getEffectiveLavaRatio(qBlock, qAbove);
                if (ratio > maxRatio) maxRatio = ratio;
              }
            }
            return -H + maxRatio * BLOCK_SIZE;
          };

          const topTL = getLavaCornerTopY(-1, -1);
          const topTR = getLavaCornerTopY(1, -1);
          const topBL = getLavaCornerTopY(-1, 1);
          const topBR = getLavaCornerTopY(1, 1);

          if (
            (visibleFaceMask & (1 << 2)) !== 0 &&
            y < MAX_Y &&
            topTL === H &&
            topTR === H &&
            topBL === H &&
            topBR === H &&
            !isTransparentForLight(selfAbove)
          ) {
            visibleFaceMask &= ~(1 << 2);
            if (visibleFaceMask === 0) continue;
          }

          for (let f = 0; f < 6; f++) {
            if ((visibleFaceMask & (1 << f)) === 0) continue;
            const face = FACES[f];
            const vOffset = lavaBuffer.pos.length / 3;
            const shade = f === 2 ? 1.0 : Math.max(0.82, face.shade);

            for (let i = 0; i < 4; i++) {
              const c = face.corners[i];
              let cy = c[1];
              if (cy > 0) {
                if (c[0] < 0) cy = c[2] < 0 ? topTL : topBL;
                else cy = c[2] < 0 ? topTR : topBR;
              }
              lavaBuffer.pos.push(posX + c[0], posY + cy, posZ + c[2]);
              lavaBuffer.col.push(shade, shade, shade);
              lavaBuffer.light.push(1.0, 1.0);
              lavaBuffer.uv.push(UVS[i][0], UVS[i][1]);
            }
            lavaBuffer.ind.push(
              vOffset,
              vOffset + 1,
              vOffset + 2,
              vOffset,
              vOffset + 2,
              vOffset + 3,
            );
          }
          continue;
        }

        const def = getBlockDef(bType);
        if (!def || !def.atlasSlots || def.renderKind === "bed") continue;
        const {
          top: matTop,
          sideX: matSideX,
          sideZ: matSideZ,
          bottom: matBottom,
        } = def.atlasSlots;

        if (def.renderKind === "cross") {
          const selfSky = Math.pow(getSkyLight(x, y, z) / 15.0, 1.8);
          const selfBlock = hasBlockLight
            ? Math.pow(getBlockLight(x, y, z) / 14.0, 0.72)
            : 0;
          const isRose = bType === BLOCK_ROSE;
          const d = BLOCK_SIZE * (isRose ? 0.34 : 0.44);
          const yBot = posY - H;
          const yTop =
            bType === BLOCK_SUGAR_CANE
              ? posY + H
              : bType === BLOCK_SHORT_GRASS
                ? yBot + BLOCK_SIZE * 0.95
                : bType === BLOCK_TALL_GRASS
                  ? yBot + BLOCK_SIZE * 1.25
                  : yBot + BLOCK_SIZE * 0.9;
          const rCol = def.tint ? def.tint[0] : 0.95;
          const gCol = def.tint ? def.tint[1] : 0.95;
          const bCol = def.tint ? def.tint[2] : 0.95;

          pushSingleQuad(
            plantBuffer,
            [posX - d, yBot, posZ - d],
            [posX + d, yBot, posZ + d],
            [posX + d, yTop, posZ + d],
            [posX - d, yTop, posZ - d],
            [0.707, 0, -0.707],
            matTop,
            selfSky,
            selfBlock,
            rCol,
            gCol,
            bCol,
          );
          pushSingleQuad(
            plantBuffer,
            [posX - d, yBot, posZ + d],
            [posX + d, yBot, posZ - d],
            [posX + d, yTop, posZ - d],
            [posX - d, yTop, posZ + d],
            [0.707, 0, 0.707],
            matTop,
            selfSky,
            selfBlock,
            rCol,
            gCol,
            bCol,
          );
          continue;
        }

        if (def.renderKind === "crop") {
          const selfSky = Math.pow(getSkyLight(x, y, z) / 15.0, 1.8);
          const selfBlock = hasBlockLight
            ? Math.pow(getBlockLight(x, y, z) / 14.0, 0.72)
            : 0;
          const off = BLOCK_SIZE * 0.25;
          const r = BLOCK_SIZE * 0.48;
          const yBot = posY - H;
          const yTop = posY + H;

          pushSingleQuad(
            plantBuffer,
            [posX - off, yBot, posZ - r],
            [posX - off, yBot, posZ + r],
            [posX - off, yTop, posZ + r],
            [posX - off, yTop, posZ - r],
            [1, 0, 0],
            matTop,
            selfSky,
            selfBlock,
          );
          pushSingleQuad(
            plantBuffer,
            [posX + off, yBot, posZ - r],
            [posX + off, yBot, posZ + r],
            [posX + off, yTop, posZ + r],
            [posX + off, yTop, posZ - r],
            [1, 0, 0],
            matTop,
            selfSky,
            selfBlock,
          );
          pushSingleQuad(
            plantBuffer,
            [posX - r, yBot, posZ - off],
            [posX + r, yBot, posZ - off],
            [posX + r, yTop, posZ - off],
            [posX - r, yTop, posZ - off],
            [0, 0, 1],
            matTop,
            selfSky,
            selfBlock,
          );
          pushSingleQuad(
            plantBuffer,
            [posX - r, yBot, posZ + off],
            [posX + r, yBot, posZ + off],
            [posX + r, yTop, posZ + off],
            [posX - r, yTop, posZ + off],
            [0, 0, 1],
            matTop,
            selfSky,
            selfBlock,
          );
          continue;
        }

        if (def.renderKind === "pane") {
          const selfSky = Math.pow(getSkyLight(x, y, z) / 15.0, 1.8);
          const selfBlock = hasBlockLight
            ? Math.pow(getBlockLight(x, y, z) / 14.0, 0.72)
            : 0;
          const halfT = BLOCK_SIZE / 16;

          const connectsTo = (nb: number) =>
            nb === bType ||
            (nb !== BLOCK_AIR &&
              !isWaterBlock(nb) &&
              !isTorchBlock(nb) &&
              !isPlantBlock(nb) &&
              !isPressurePlateBlock(nb) &&
              !isButtonBlock(nb) &&
              !isLadderBlock(nb) &&
              !isFenceBlock(nb) &&
              !isCakeBlock(nb) &&
              !isLeverBlock(nb) &&
              !isFenceGateBlock(nb) &&
              nb !== BLOCK_GLASS_PANE &&
              !(bType === BLOCK_GLASS_PANE && isWallBlock(nb)) &&
              nb !== BLOCK_IRON_BARS);

          let connE = connectsTo(blockTypeMap[get3DIndex(x + 1, y, z)]);
          let connW = connectsTo(blockTypeMap[get3DIndex(x - 1, y, z)]);
          let connS = connectsTo(blockTypeMap[get3DIndex(x, y, z + 1)]);
          let connN = connectsTo(blockTypeMap[get3DIndex(x, y, z - 1)]);

          // Одиночная панель без соседей — классический крест
          if (!connE && !connW && !connS && !connN) {
            connE = true;
            connW = true;
            connS = true;
            connN = true;
          }
          if (bType === BLOCK_IRON_BARS) {
            const target = getOpaqueBand(y);
            const P = BLOCK_SIZE / 16;
            const T = P / 1.5;
            const mask = cachedIronBarsMask;

            if (!mask) {
              pushScaledBox(
                target,
                posX,
                posY,
                posZ,
                -T,
                T,
                -H,
                H,
                -T,
                T,
                matTop,
                selfSky,
                selfBlock,
              );
              continue;
            }

            const isSolidPx = (px: number, py: number) =>
              px >= 0 &&
              px < 16 &&
              py >= 0 &&
              py < 16 &&
              mask[py * 16 + px] === 1;

            const pushPxFace = (
              f: number,
              x0: number,
              x1: number,
              y0: number,
              y1: number,
              z0: number,
              z1: number,
              uc: number,
              vc: number,
            ) => {
              const face = UNIT_FACES[f];
              const vOff = target.pos.length / 3;
              const sh = face.shade;
              for (let i = 0; i < 4; i++) {
                const c = face.corners[i];
                target.pos.push(
                  posX + x0 + (x1 - x0) * c[0],
                  posY + y0 + (y1 - y0) * c[1],
                  posZ + z0 + (z1 - z0) * c[2],
                );
                target.col.push(sh, sh, sh);
                target.light.push(selfSky, selfBlock);
                target.uv.push(uc, vc);
                target.layer.push(matTop);
              }
              target.ind.push(
                vOff,
                vOff + 1,
                vOff + 2,
                vOff,
                vOff + 2,
                vOff + 3,
              );
            };

            const hasX = connW || connE;
            const hasZ = connN || connS;
            const hasBoth = hasX && hasZ;

            // Вдоль оси X (connW = px 0..7, connE = px 8..15), толщина по Z = 2*T
            if (hasX) {
              const pxStart = connW ? 0 : 8;
              const pxEnd = connE ? 15 : 7;
              for (let py = 0; py < 16; py++) {
                const y1 = H - py * P;
                const y0 = y1 - P;
                const vc = 1 - (py + 0.5) / 16;
                for (let px = pxStart; px <= pxEnd; px++) {
                  if (!isSolidPx(px, py)) continue;
                  const x0 = -H + px * P;
                  const x1 = x0 + P;
                  const uc = (px + 0.5) / 16;
                  pushPxFace(4, x0, x1, y0, y1, -T, T, uc, vc);
                  pushPxFace(5, x0, x1, y0, y1, -T, T, uc, vc);
                  if (px === pxStart || !isSolidPx(px - 1, py))
                    pushPxFace(1, x0, x1, y0, y1, -T, T, uc, vc);
                  if (px === pxEnd || !isSolidPx(px + 1, py))
                    pushPxFace(0, x0, x1, y0, y1, -T, T, uc, vc);
                  if (!isSolidPx(px, py - 1))
                    pushPxFace(2, x0, x1, y0, y1, -T, T, uc, vc);
                  if (!isSolidPx(px, py + 1))
                    pushPxFace(3, x0, x1, y0, y1, -T, T, uc, vc);
                }
              }
            }

            // Вдоль оси Z (connN = px 0..7, connS = px 8..15), толщина по X = 2*T
            // Если пересекаются X и Z — обрезаем Z строго вне [-T..T], чтобы убрать z-fighting
            if (hasZ) {
              const pxStart = connN ? 0 : 8;
              const pxEnd = connS ? 15 : 7;
              for (let py = 0; py < 16; py++) {
                const y1 = H - py * P;
                const y0 = y1 - P;
                const vc = 1 - (py + 0.5) / 16;
                for (let px = pxStart; px <= pxEnd; px++) {
                  if (!isSolidPx(px, py)) continue;
                  let z0 = -H + px * P;
                  let z1 = z0 + P;
                  let skipNegZ = px === pxStart || !isSolidPx(px - 1, py);
                  let skipPosZ = px === pxEnd || !isSolidPx(px + 1, py);

                  if (hasBoth && z0 < T && z1 > -T) {
                    if (z0 >= -T && z1 <= T) continue;
                    if (z0 < -T) {
                      z1 = -T;
                      skipPosZ = false;
                    } else {
                      z0 = T;
                      skipNegZ = false;
                    }
                  }

                  const uc = (px + 0.5) / 16;
                  pushPxFace(0, -T, T, y0, y1, z0, z1, uc, vc);
                  pushPxFace(1, -T, T, y0, y1, z0, z1, uc, vc);
                  if (skipNegZ) pushPxFace(5, -T, T, y0, y1, z0, z1, uc, vc);
                  if (skipPosZ) pushPxFace(4, -T, T, y0, y1, z0, z1, uc, vc);
                  if (!isSolidPx(px, py - 1))
                    pushPxFace(2, -T, T, y0, y1, z0, z1, uc, vc);
                  if (!isSolidPx(px, py + 1))
                    pushPxFace(3, -T, T, y0, y1, z0, z1, uc, vc);
                }
              }
            }
            continue;
          }

          const hideTop = blockTypeMap[get3DIndex(x, y + 1, z)] === bType;
          const hideBot = blockTypeMap[get3DIndex(x, y - 1, z)] === bType;

          // Центральный столбик
          pushPaneBox(
            getCutoutBand(y),
            posX,
            posY,
            posZ,
            -halfT,
            halfT,
            -H,
            H,
            -halfT,
            halfT,
            matTop,
            selfSky,
            selfBlock,
            [connE, connW, hideTop, hideBot, connS, connN],
          );

          if (connE) {
            pushPaneBox(
              getCutoutBand(y),
              posX,
              posY,
              posZ,
              halfT,
              H,
              -H,
              H,
              -halfT,
              halfT,
              matTop,
              selfSky,
              selfBlock,
              [true, true, hideTop, hideBot, false, false],
            );
          }
          if (connW) {
            pushPaneBox(
              getCutoutBand(y),
              posX,
              posY,
              posZ,
              -H,
              -halfT,
              -H,
              H,
              -halfT,
              halfT,
              matTop,
              selfSky,
              selfBlock,
              [true, true, hideTop, hideBot, false, false],
            );
          }
          if (connS) {
            pushPaneBox(
              getCutoutBand(y),
              posX,
              posY,
              posZ,
              -halfT,
              halfT,
              -H,
              H,
              halfT,
              H,
              matTop,
              selfSky,
              selfBlock,
              [false, false, hideTop, hideBot, true, true],
            );
          }
          if (connN) {
            pushPaneBox(
              getCutoutBand(y),
              posX,
              posY,
              posZ,
              -halfT,
              halfT,
              -H,
              H,
              -H,
              -halfT,
              matTop,
              selfSky,
              selfBlock,
              [false, false, hideTop, hideBot, true, true],
            );
          }
          continue;
        }

        if (def.renderKind === "slab") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const isTop = isTopSlabBlock(bType);
          pushScaledBox(
            getOpaqueBand(y),
            posX,
            posY,
            posZ,
            -H,
            H,
            isTop ? 0 : -H,
            isTop ? H : 0,
            -H,
            H,
            matTop,
            selfSky,
            selfBlock,
          );
          continue;
        }

        if (def.renderKind === "stair") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = getOpaqueBand(y);

          // Нижняя полная половина
          pushScaledBox(
            target,
            posX,
            posY,
            posZ,
            -H,
            H,
            -H,
            0,
            -H,
            H,
            matTop,
            selfSky,
            selfBlock,
          );

          // Битовая маска 4 верхних четвертей: bit0(-X,-Z), bit1(+X,-Z), bit2(-X,+Z), bit3(+X,+Z)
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
          const isZAxis = fDir === 0 || fDir === 1;
          const backOff =
            fDir === 0 ? -W : fDir === 1 ? W : fDir === 2 ? 1 : -1;
          const backNb = blockTypeMap[idx + backOff];
          const frontNb = blockTypeMap[idx - backOff];
          const isPerpStair = (st: number) => {
            const sf = getStairFacing(st);
            return sf !== -1 && (isZAxis ? sf >= 2 : sf < 2);
          };

          // Автоскругление: внешний угол (сосед сзади) или внутренний угол (сосед спереди)
          if (isPerpStair(backNb)) {
            mask &= stairMask(backNb);
          } else if (isPerpStair(frontNb)) {
            mask |= stairMask(frontNb);
          }

          // Объединяем парные четверти в ровные половины без внутренних швов
          if ((mask & 0b0011) === 0b0011) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -H,
              H,
              0,
              H,
              -H,
              0,
              matTop,
              selfSky,
              selfBlock,
            );
            mask &= ~0b0011;
          }
          if ((mask & 0b1100) === 0b1100) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -H,
              H,
              0,
              H,
              0,
              H,
              matTop,
              selfSky,
              selfBlock,
            );
            mask &= ~0b1100;
          }
          if ((mask & 0b1010) === 0b1010) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              0,
              H,
              0,
              H,
              -H,
              H,
              matTop,
              selfSky,
              selfBlock,
            );
            mask &= ~0b1010;
          }
          if ((mask & 0b0101) === 0b0101) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -H,
              0,
              0,
              H,
              -H,
              H,
              matTop,
              selfSky,
              selfBlock,
            );
            mask &= ~0b0101;
          }

          if (mask & 1)
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -H,
              0,
              0,
              H,
              -H,
              0,
              matTop,
              selfSky,
              selfBlock,
            );
          if (mask & 2)
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              0,
              H,
              0,
              H,
              -H,
              0,
              matTop,
              selfSky,
              selfBlock,
            );
          if (mask & 4)
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -H,
              0,
              0,
              H,
              0,
              H,
              matTop,
              selfSky,
              selfBlock,
            );
          if (mask & 8)
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              0,
              H,
              0,
              H,
              0,
              H,
              matTop,
              selfSky,
              selfBlock,
            );
          continue;
        }

        if (def.renderKind === "fence") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = getOpaqueBand(y);
          const P = BLOCK_SIZE / 16;

          const connectsFence = (nb: number) =>
            isFenceBlock(nb) ||
            isFenceGateBlock(nb) ||
            (nb !== BLOCK_AIR &&
              !isWaterBlock(nb) &&
              !isTorchBlock(nb) &&
              !isPlantBlock(nb) &&
              !isSlabBlock(nb) &&
              !isStairBlock(nb) &&
              !isCakeBlock(nb) &&
              !isLeverBlock(nb) &&
              nb !== BLOCK_GLASS_PANE &&
              nb !== BLOCK_IRON_BARS);

          // Центральный столбик 4x16x4 px
          pushScaledBox(
            target,
            posX,
            posY,
            posZ,
            -2 * P,
            2 * P,
            -H,
            H,
            -2 * P,
            2 * P,
            matTop,
            selfSky,
            selfBlock,
          );

          const cE = connectsFence(blockTypeMap[idx + 1]);
          const cW = connectsFence(blockTypeMap[idx - 1]);
          const cS = connectsFence(blockTypeMap[idx + W]);
          const cN = connectsFence(blockTypeMap[idx - W]);

          if (cE) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              2 * P,
              H,
              4 * P,
              7 * P,
              -P,
              P,
              matTop,
              selfSky,
              selfBlock,
            );
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              2 * P,
              H,
              -2 * P,
              1 * P,
              -P,
              P,
              matTop,
              selfSky,
              selfBlock,
            );
          }
          if (cW) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -H,
              -2 * P,
              4 * P,
              7 * P,
              -P,
              P,
              matTop,
              selfSky,
              selfBlock,
            );
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -H,
              -2 * P,
              -2 * P,
              1 * P,
              -P,
              P,
              matTop,
              selfSky,
              selfBlock,
            );
          }
          if (cS) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -P,
              P,
              4 * P,
              7 * P,
              2 * P,
              H,
              matTop,
              selfSky,
              selfBlock,
            );
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -P,
              P,
              -2 * P,
              1 * P,
              2 * P,
              H,
              matTop,
              selfSky,
              selfBlock,
            );
          }
          if (cN) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -P,
              P,
              4 * P,
              7 * P,
              -H,
              -2 * P,
              matTop,
              selfSky,
              selfBlock,
            );
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -P,
              P,
              -2 * P,
              1 * P,
              -H,
              -2 * P,
              matTop,
              selfSky,
              selfBlock,
            );
          }
          continue;
        }
        if (def.renderKind === "wall") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = getOpaqueBand(y);
          const P = BLOCK_SIZE / 16;

          const connectsWall = (nb: number) =>
            isWallBlock(nb) ||
            isFenceBlock(nb) ||
            isFenceGateBlock(nb) ||
            nb === BLOCK_IRON_BARS ||
            (nb !== BLOCK_AIR &&
              !isWaterBlock(nb) &&
              !isTorchBlock(nb) &&
              !isPlantBlock(nb) &&
              !isSlabBlock(nb) &&
              !isStairBlock(nb) &&
              !isPressurePlateBlock(nb) &&
              !isButtonBlock(nb) &&
              !isTrapdoorBlock(nb) &&
              !isLadderBlock(nb) &&
              !isDoorBlock(nb) &&
              !isCakeBlock(nb) &&
              !isLeverBlock(nb) &&
              nb !== BLOCK_GLASS_PANE);

          const nE = blockTypeMap[idx + 1];
          const nW = blockTypeMap[idx - 1];
          const nS = blockTypeMap[idx + W];
          const nN = blockTypeMap[idx - W];

          const cE = connectsWall(nE);
          const cW = connectsWall(nW);
          const cS = connectsWall(nS);
          const cN = connectsWall(nN);

          const aboveType = y < MAX_Y ? blockTypeMap[idx + SLICE] : BLOCK_AIR;
          const hasAbove =
            aboveType !== BLOCK_AIR &&
            !isWaterBlock(aboveType) &&
            !isPlantBlock(aboveType);

          const isStraightX =
            isWallBlock(nE) && isWallBlock(nW) && !cN && !cS && !hasAbove;
          const isStraightZ =
            isWallBlock(nN) && isWallBlock(nS) && !cE && !cW && !hasAbove;

          const wallTop = 6 * P; // 14/16 высоты блока (на 2 px ниже верха)

          if (isStraightX) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -H,
              H,
              -H,
              wallTop,
              -3 * P,
              3 * P,
              matTop,
              selfSky,
              selfBlock,
            );
          } else if (isStraightZ) {
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -3 * P,
              3 * P,
              -H,
              wallTop,
              -H,
              H,
              matTop,
              selfSky,
              selfBlock,
            );
          } else {
            // Центральный столбик 8x16x8 px
            pushScaledBox(
              target,
              posX,
              posY,
              posZ,
              -4 * P,
              4 * P,
              -H,
              H,
              -4 * P,
              4 * P,
              matTop,
              selfSky,
              selfBlock,
            );
            // Перемычки 6x14 px к подключённым соседям
            if (cE) {
              pushScaledBox(
                target,
                posX,
                posY,
                posZ,
                4 * P,
                H,
                -H,
                wallTop,
                -3 * P,
                3 * P,
                matTop,
                selfSky,
                selfBlock,
              );
            }
            if (cW) {
              pushScaledBox(
                target,
                posX,
                posY,
                posZ,
                -H,
                -4 * P,
                -H,
                wallTop,
                -3 * P,
                3 * P,
                matTop,
                selfSky,
                selfBlock,
              );
            }
            if (cS) {
              pushScaledBox(
                target,
                posX,
                posY,
                posZ,
                -3 * P,
                3 * P,
                -H,
                wallTop,
                4 * P,
                H,
                matTop,
                selfSky,
                selfBlock,
              );
            }
            if (cN) {
              pushScaledBox(
                target,
                posX,
                posY,
                posZ,
                -3 * P,
                3 * P,
                -H,
                wallTop,
                -H,
                -4 * P,
                matTop,
                selfSky,
                selfBlock,
              );
            }
          }
          continue;
        }
        if (def.renderKind === "cake") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = getOpaqueBand(y);
          const P = BLOCK_SIZE / 16;
          const bites = getCakeBites(bType);

          const x0 = -7 * P + bites * 2 * P;
          const x1 = 7 * P;
          const y0 = -H;
          const y1 = 0; // высота 8/16 = полблока
          const z0 = -7 * P;
          const z1 = 7 * P;

          const faceSlots: readonly [
            number,
            number,
            number,
            number,
            number,
            number,
          ] = [
            63, // +X side
            bites > 0 ? 64 : 63, // -X inner (если откусано) или side
            61, // +Y top
            62, // -Y bottom
            63, // +Z side
            63, // -Z side
          ];

          for (let f = 0; f < 6; f++) {
            const face = UNIT_FACES[f];
            const vOffset = target.pos.length / 3;
            const shade = face.shade;
            const matIdx = faceSlots[f];

            for (let i = 0; i < 4; i++) {
              const c = face.corners[i];
              const lx = x0 + (x1 - x0) * c[0];
              const ly = y0 + (y1 - y0) * c[1];
              const lz = z0 + (z1 - z0) * c[2];

              target.pos.push(posX + lx, posY + ly, posZ + lz);
              target.col.push(shade, shade, shade);
              target.light.push(selfSky, selfBlock);

              let u: number;
              let v: number;
              if (f === 0 || f === 1) {
                u = (lz + H) / BLOCK_SIZE;
                v = (ly + H) / BLOCK_SIZE;
              } else if (f === 2 || f === 3) {
                u = (lx + H) / BLOCK_SIZE;
                v = (lz + H) / BLOCK_SIZE;
              } else {
                u = (lx + H) / BLOCK_SIZE;
                v = (ly + H) / BLOCK_SIZE;
              }

              target.uv.push(u, v);
              target.layer.push(matIdx);
            }

            target.ind.push(
              vOffset,
              vOffset + 1,
              vOffset + 2,
              vOffset,
              vOffset + 2,
              vOffset + 3,
            );
          }
          continue;
        }
        if (def.renderKind === "lever") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          pushLeverGeometry(
            getCutoutBand(y),
            posX,
            posY,
            posZ,
            getLeverFace(bType),
            isLeverPowered(bType),
            selfSky,
            selfBlock,
          );
          continue;
        }
        if (def.renderKind === "gate") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = getOpaqueBand(y);
          const P = BLOCK_SIZE / 16;

          const drawBox = (
            x0: number,
            x1: number,
            y0: number,
            y1: number,
            z0: number,
            z1: number,
            swapXZ: boolean,
          ) => {
            if (swapXZ) {
              pushScaledBox(
                target,
                posX,
                posY,
                posZ,
                z0,
                z1,
                y0,
                y1,
                x0,
                x1,
                matTop,
                selfSky,
                selfBlock,
              );
            } else {
              pushScaledBox(
                target,
                posX,
                posY,
                posZ,
                x0,
                x1,
                y0,
                y1,
                z0,
                z1,
                matTop,
                selfSky,
                selfBlock,
              );
            }
          };

          const swap =
            bType === BLOCK_OAK_FENCE_GATE_X ||
            (bType !== BLOCK_OAK_FENCE_GATE_Z &&
              bType !== BLOCK_OAK_FENCE_GATE_Z_OPEN);
          const isOpen =
            bType === BLOCK_OAK_FENCE_GATE_Z_OPEN ||
            (bType !== BLOCK_OAK_FENCE_GATE_Z &&
              bType !== BLOCK_OAK_FENCE_GATE_X);

          // 2 боковых опорных столбика (держатся на краях забора)
          drawBox(-H, -6 * P, -3 * P, H, -P, P, swap);
          drawBox(6 * P, H, -3 * P, H, -P, P, swap);

          if (!isOpen) {
            // Закрытые ворота: 2 перекладины + центральная защёлка
            drawBox(-6 * P, 6 * P, 4 * P, 7 * P, -P, P, swap);
            drawBox(-6 * P, 6 * P, -2 * P, 1 * P, -P, P, swap);
            drawBox(-P, P, 1 * P, 4 * P, -P, P, swap);
          } else {
            // Открытые ворота: 2 створки распахнуты на 90°
            drawBox(-H, -6 * P, 4 * P, 7 * P, P, 7 * P, swap);
            drawBox(-H, -6 * P, -2 * P, 1 * P, P, 7 * P, swap);
            drawBox(-H, -6 * P, 1 * P, 4 * P, 5 * P, 7 * P, swap);

            drawBox(6 * P, H, 4 * P, 7 * P, P, 7 * P, swap);
            drawBox(6 * P, H, -2 * P, 1 * P, P, 7 * P, swap);
            drawBox(6 * P, H, 1 * P, 4 * P, 5 * P, 7 * P, swap);
          }
          continue;
        }

        if (def.renderKind === "chest") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = getOpaqueBand(y);
          const P = BLOCK_SIZE / 16;

          const isOpen = isOpenChestBlock(bType);
          const baseType = getChestOpenVariant(bType, false);
          const isZFacing =
            baseType === BLOCK_CHEST_SOUTH || baseType === BLOCK_CHEST_NORTH;
          const step = isZFacing ? 1 : W;
          const sameBase = (t: number) =>
            getChestOpenVariant(t, false) === baseType;
          const hasNeg = sameBase(blockTypeMap[idx - step]);
          const hasPos = sameBase(blockTypeMap[idx + step]);
          const negPairedAway = sameBase(blockTypeMap[idx - step * 2]);
          const posPairedAway = sameBase(blockTypeMap[idx + step * 2]);

          const isPairedNeg = hasNeg && !negPairedAway;
          const isPairedPos = !isPairedNeg && hasPos && !posPairedAway;
          const isDouble = isPairedNeg || isPairedPos;
          const isPrimary = isPairedPos; // меньшая координата X (или Z для W/E)

          let x0 = -7 * P;
          let x1 = 7 * P;
          let z0 = -7 * P;
          let z1 = 7 * P;
          const y0 = -H;
          const y1 = isOpen ? -H + 9 * P : H - 2 * P;

          // Убираем зазор между двумя половинками двойного сундука и внутреннюю скрытую стенку
          const skip: [boolean, boolean, boolean, boolean, boolean, boolean] = [
            false,
            false,
            isOpen,
            false,
            false,
            false,
          ];
          if (isZFacing) {
            if (isPairedPos) {
              x1 = H;
              skip[0] = true;
            } else if (isPairedNeg) {
              x0 = -H;
              skip[1] = true;
            }
          } else {
            if (isPairedPos) {
              z1 = H;
              skip[4] = true;
            } else if (isPairedNeg) {
              z0 = -H;
              skip[5] = true;
            }
          }

          // Слоты атласа: 43:small_front, 44:side, 45:top, 46:big_f_l, 47:big_f_r, 48:big_b_l, 49:big_b_r
          const slots: [number, number, number, number, number, number] = [
            44, 44, 45, 44, 44, 44,
          ];

          if (!isDouble) {
            if (baseType === BLOCK_CHEST_SOUTH) slots[4] = 43;
            else if (baseType === BLOCK_CHEST_NORTH) slots[5] = 43;
            else if (baseType === BLOCK_CHEST_WEST) slots[1] = 43;
            else slots[0] = 43;
          } else if (baseType === BLOCK_CHEST_SOUTH) {
            slots[4] = isPrimary ? 47 : 46;
            slots[5] = isPrimary ? 49 : 48;
          } else if (baseType === BLOCK_CHEST_NORTH) {
            slots[5] = isPrimary ? 46 : 47;
            slots[4] = isPrimary ? 48 : 49;
          } else if (baseType === BLOCK_CHEST_WEST) {
            slots[1] = isPrimary ? 47 : 46;
            slots[0] = isPrimary ? 49 : 48;
          } else {
            // BLOCK_CHEST_EAST
            slots[0] = isPrimary ? 46 : 47;
            slots[1] = isPrimary ? 48 : 49;
          }

          // Верхняя грань двойного сундука без полосы посередине
          let topU0 = 0;
          let topU1 = 1;
          let topV0 = 0;
          let topV1 = 1;
          if (isDouble) {
            if (isZFacing) {
              topU0 = isPrimary ? 0 : 0.5;
              topU1 = isPrimary ? 0.5 : 1;
            } else {
              topV0 = isPrimary ? 0.5 : 0;
              topV1 = isPrimary ? 1 : 0.5;
            }
          }

          pushTexturedBox(
            target,
            posX,
            posY,
            posZ,
            x0,
            x1,
            y0,
            y1,
            z0,
            z1,
            slots,
            skip,
            selfSky,
            selfBlock,
            0,
            isOpen ? 9 / 14 : 1,
            1,
            topU0,
            topU1,
            topV0,
            topV1,
          );

          // Открытый сундук: чисто чёрное дно и простая серая рамка по краям
          if (isOpen) {
            const ix0 = x0 === -H ? -H : x0 + P;
            const ix1 = x1 === H ? H : x1 - P;
            const iz0 = z0 === -H ? -H : z0 + P;
            const iz1 = z1 === H ? H : z1 - P;

            const pushTopQuad = (
              qx0: number,
              qx1: number,
              qz0: number,
              qz1: number,
              colVal: number,
              skyVal: number,
              blkVal: number,
              layerIdx: number,
            ) => {
              const vOff = target.pos.length / 3;
              target.pos.push(
                posX + qx0,
                posY + y1,
                posZ + qz1,
                posX + qx1,
                posY + y1,
                posZ + qz1,
                posX + qx1,
                posY + y1,
                posZ + qz0,
                posX + qx0,
                posY + y1,
                posZ + qz0,
              );
              target.col.push(
                colVal,
                colVal,
                colVal,
                colVal,
                colVal,
                colVal,
                colVal,
                colVal,
                colVal,
                colVal,
                colVal,
                colVal,
              );
              target.light.push(
                skyVal,
                blkVal,
                skyVal,
                blkVal,
                skyVal,
                blkVal,
                skyVal,
                blkVal,
              );
              target.uv.push(0.5, 0.25, 0.5, 0.25, 0.5, 0.25, 0.5, 0.25);
              target.layer.push(layerIdx, layerIdx, layerIdx, layerIdx);
              target.ind.push(
                vOff,
                vOff + 1,
                vOff + 2,
                vOff,
                vOff + 2,
                vOff + 3,
              );
            };

            // Чисто чёрное дно
            pushTopQuad(ix0, ix1, iz0, iz1, 0, 0, 0, 44);

            // Простые серые бортики по периметру (без перегородки в центре двойного сундука)
            const rimCol = 0.22; // 0.10 темнее, 0.22 средний серый, 0.35 светлее
            if (x0 !== -H)
              pushTopQuad(x0, ix0, z0, z1, rimCol, selfSky, selfBlock, 13);
            if (x1 !== H)
              pushTopQuad(ix1, x1, z0, z1, rimCol, selfSky, selfBlock, 13);
            if (z0 !== -H)
              pushTopQuad(ix0, ix1, z0, iz0, rimCol, selfSky, selfBlock, 13);
            if (z1 !== H)
              pushTopQuad(ix0, ix1, iz1, z1, rimCol, selfSky, selfBlock, 13);
          }

          // Объёмный металлический 3D-замочек 2x4x1 px (слот 50)
          if (!isOpen && (!isDouble || isPrimary)) {
            const ly0 = -H + 7 * P;
            const ly1 = -H + 11 * P;
            const seamOff = isDouble ? H : 0;
            const lSkip: [
              boolean,
              boolean,
              boolean,
              boolean,
              boolean,
              boolean,
            ] = [false, false, false, false, false, false];
            let lx0: number, lx1: number, lz0: number, lz1: number;

            if (baseType === BLOCK_CHEST_SOUTH) {
              lx0 = seamOff - P;
              lx1 = seamOff + P;
              lz0 = 7 * P;
              lz1 = 8 * P;
              lSkip[5] = true;
            } else if (baseType === BLOCK_CHEST_NORTH) {
              lx0 = seamOff - P;
              lx1 = seamOff + P;
              lz0 = -8 * P;
              lz1 = -7 * P;
              lSkip[4] = true;
            } else if (baseType === BLOCK_CHEST_WEST) {
              lx0 = -8 * P;
              lx1 = -7 * P;
              lz0 = seamOff - P;
              lz1 = seamOff + P;
              lSkip[0] = true;
            } else {
              lx0 = 7 * P;
              lx1 = 8 * P;
              lz0 = seamOff - P;
              lz1 = seamOff + P;
              lSkip[1] = true;
            }

            const lIsZ =
              baseType === BLOCK_CHEST_SOUTH || baseType === BLOCK_CHEST_NORTH;

            for (let f = 0; f < 6; f++) {
              if (lSkip[f]) continue;
              const face = UNIT_FACES[f];
              const vOff = target.pos.length / 3;
              const sh = face.shade;
              for (let i = 0; i < 4; i++) {
                const c = face.corners[i];
                const bu = UVS[i][0];
                const bv = UVS[i][1];
                let u = bu;
                let v = bv;
                if (f === 2) {
                  u = lIsZ ? bu : bv;
                  v = 0.75 + (lIsZ ? bv : bu) * 0.25;
                } else if (f === 3) {
                  u = lIsZ ? bu : bv;
                  v = (lIsZ ? bv : bu) * 0.25;
                } else if (
                  (lIsZ && (f === 0 || f === 1)) ||
                  (!lIsZ && (f === 4 || f === 5))
                ) {
                  u = bu * 0.5;
                }
                target.pos.push(
                  posX + lx0 + (lx1 - lx0) * c[0],
                  posY + ly0 + (ly1 - ly0) * c[1],
                  posZ + lz0 + (lz1 - lz0) * c[2],
                );
                target.col.push(sh, sh, sh);
                target.light.push(selfSky, selfBlock);
                target.uv.push(u, v);
                target.layer.push(50);
              }
              target.ind.push(
                vOff,
                vOff + 1,
                vOff + 2,
                vOff,
                vOff + 2,
                vOff + 3,
              );
            }
          }
          continue;
        }

        if (def.renderKind === "door") {
          const st = getDoorState(bType);
          if (!st) continue;
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = st.isTop ? getCutoutBand(y) : getOpaqueBand(y);
          const box = getDoorBox(bType, BLOCK_SIZE);
          const isAlongX = box.x1 - box.x0 > box.z1 - box.z0;

          const hingeAtPosX = !st.open
            ? (st.facing === 0 && st.hingeRight) ||
              (st.facing === 1 && !st.hingeRight)
            : st.facing === 3;
          const hingeAtPosZ = !st.open
            ? (st.facing === 3 && !st.hingeRight) ||
              (st.facing === 2 && st.hingeRight)
            : st.facing === 0;

          // Проверяем, стоит ли вплотную парная закрытая дверь
          const pdx = isAlongX ? (hingeAtPosX ? -1 : 1) : 0;
          const pdz = isAlongX ? 0 : hingeAtPosZ ? -1 : 1;
          const pairType = blockTypeMap[get3DIndex(x + pdx, y, z + pdz)];
          const pairSt = getDoorState(pairType);
          const isPairedClosed = Boolean(
            !st.open &&
            pairSt &&
            !pairSt.open &&
            pairSt.isIron === st.isIron &&
            pairSt.isTop === st.isTop &&
            pairSt.facing === st.facing &&
            pairSt.hingeRight !== st.hingeRight,
          );
          const pairFaceIdx = isAlongX
            ? hingeAtPosX
              ? 1
              : 0
            : hingeAtPosZ
              ? 5
              : 4;

          // Закрываем стык только с одной стороны (без z-fighting и щели)
          const SEAM_EPS = 0.002;
          let bx0 = box.x0;
          let bx1 = box.x1;
          let bz0 = box.z0;
          let bz1 = box.z1;
          if (isPairedClosed && !st.hingeRight) {
            if (isAlongX) {
              if (hingeAtPosX) bx0 -= SEAM_EPS;
              else bx1 += SEAM_EPS;
            } else {
              if (hingeAtPosZ) bz0 -= SEAM_EPS;
              else bz1 += SEAM_EPS;
            }
          }

          const edgeUV = 3 / 16;
          const uInset = 0.004;

          for (let f = 0; f < 6; f++) {
            // Убираем стык между нижней/верхней половинами и между парой закрытых дверей
            if ((st.isTop && f === 3) || (!st.isTop && f === 2)) continue;
            if (isPairedClosed && f === pairFaceIdx) continue;

            const face = UNIT_FACES[f];
            const vOff = target.pos.length / 3;
            const sh = face.shade;

            const isMainFace =
              (isAlongX && (f === 4 || f === 5)) ||
              (!isAlongX && (f === 0 || f === 1));
            const flipU = isAlongX
              ? f === 4
                ? hingeAtPosX
                : !hingeAtPosX
              : f === 0
                ? !hingeAtPosZ
                : hingeAtPosZ;

            for (let i = 0; i < 4; i++) {
              const c = face.corners[i];
              const bu = UVS[i][0];
              const bv = UVS[i][1];
              let u: number;
              let v = bv;
              if (isMainFace) {
                const rawU = flipU ? 1 - bu : bu;
                u = rawU === 0 ? uInset : rawU === 1 ? 1 - uInset : rawU;
              } else if (f === 2 || f === 3) {
                const wT = isAlongX ? c[0] : c[2];
                const dT = isAlongX ? c[2] : c[0];
                u = 1 / 16 + wT * (14 / 16);
                v = 13 / 16 + dT * edgeUV;
              } else {
                u = 1 / 16 + bu * (2 / 16);
              }

              target.pos.push(
                posX + bx0 + (bx1 - bx0) * c[0],
                posY + box.y0 + (box.y1 - box.y0) * c[1],
                posZ + bz0 + (bz1 - bz0) * c[2],
              );
              target.col.push(sh, sh, sh);
              target.light.push(selfSky, selfBlock);
              target.uv.push(u, v);
              target.layer.push(matTop);
            }
            target.ind.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
          }
          continue;
        }

        if (def.renderKind === "plate") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const P = BLOCK_SIZE / 16;
          const hPx = isPressedPressurePlate(bType) ? 0.5 : 1;
          pushScaledBox(
            getOpaqueBand(y),
            posX,
            posY,
            posZ,
            -7 * P,
            7 * P,
            -H,
            -H + hPx * P,
            -7 * P,
            7 * P,
            matTop,
            selfSky,
            selfBlock,
          );
          continue;
        }
        if (def.renderKind === "button") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const bBox = getButtonBox(bType, BLOCK_SIZE);
          pushScaledBox(
            getOpaqueBand(y),
            posX,
            posY,
            posZ,
            bBox.x0,
            bBox.x1,
            bBox.y0,
            bBox.y1,
            bBox.z0,
            bBox.z1,
            matTop,
            selfSky,
            selfBlock,
          );
          continue;
        }
        if (def.renderKind === "trapdoor") {
          const st = getTrapdoorState(bType);
          if (!st) continue;
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = getCutoutBand(y);
          const box = getTrapdoorBox(bType, BLOCK_SIZE);
          const edgeUV = 3 / 16;
          const inset = 0.004;

          for (let f = 0; f < 6; f++) {
            const face = UNIT_FACES[f];
            const vOff = target.pos.length / 3;
            const sh = face.shade;

            const isMainFace = !st.open
              ? f === 2 || f === 3
              : st.facing === 0 || st.facing === 1
                ? f === 4 || f === 5
                : f === 0 || f === 1;

            for (let i = 0; i < 4; i++) {
              const c = face.corners[i];
              const bu = UVS[i][0];
              const bv = UVS[i][1];
              let u: number;
              let v: number;
              if (isMainFace) {
                u = bu === 0 ? inset : 1 - inset;
                v = bv === 0 ? inset : 1 - inset;
              } else if (!st.open) {
                u = 1 / 16 + bu * (14 / 16);
                v = bv * edgeUV;
              } else if (f === 2 || f === 3) {
                const isAlongX = st.facing === 0 || st.facing === 1;
                const wT = isAlongX ? c[0] : c[2];
                const dT = isAlongX ? c[2] : c[0];
                u = 1 / 16 + wT * (14 / 16);
                v = dT * edgeUV;
              } else {
                u = bu * edgeUV;
                v = 1 / 16 + bv * (14 / 16);
              }

              target.pos.push(
                posX + box.x0 + (box.x1 - box.x0) * c[0],
                posY + box.y0 + (box.y1 - box.y0) * c[1],
                posZ + box.z0 + (box.z1 - box.z0) * c[2],
              );
              target.col.push(sh, sh, sh);
              target.light.push(selfSky, selfBlock);
              target.uv.push(u, v);
              target.layer.push(matTop);
            }
            target.ind.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
          }
          continue;
        }
        if (def.renderKind === "ladder") {
          const selfSky = SKY_LIGHT_LUT[getSkyLight(x, y, z)];
          const selfBlock = hasBlockLight
            ? BLOCK_LIGHT_LUT[getBlockLight(x, y, z)]
            : 0;
          const target = getCutoutBand(y);
          const off = 0.06;
          let p0: [number, number, number];
          let p1: [number, number, number];
          let p2: [number, number, number];
          let p3: [number, number, number];
          let n: [number, number, number];

          if (bType === BLOCK_LADDER_EAST) {
            const lx = posX - H + off;
            p0 = [lx, posY - H, posZ + H];
            p1 = [lx, posY - H, posZ - H];
            p2 = [lx, posY + H, posZ - H];
            p3 = [lx, posY + H, posZ + H];
            n = [1, 0, 0];
          } else if (bType === BLOCK_LADDER_WEST) {
            const lx = posX + H - off;
            p0 = [lx, posY - H, posZ - H];
            p1 = [lx, posY - H, posZ + H];
            p2 = [lx, posY + H, posZ + H];
            p3 = [lx, posY + H, posZ - H];
            n = [-1, 0, 0];
          } else if (bType === BLOCK_LADDER_SOUTH) {
            const lz = posZ - H + off;
            p0 = [posX - H, posY - H, lz];
            p1 = [posX + H, posY - H, lz];
            p2 = [posX + H, posY + H, lz];
            p3 = [posX - H, posY + H, lz];
            n = [0, 0, 1];
          } else {
            const lz = posZ + H - off;
            p0 = [posX + H, posY - H, lz];
            p1 = [posX - H, posY - H, lz];
            p2 = [posX - H, posY + H, lz];
            p3 = [posX + H, posY + H, lz];
            n = [0, 0, -1];
          }

          pushSingleQuad(target, p0, p1, p2, p3, n, matTop, selfSky, selfBlock);
          pushSingleQuad(
            target,
            p1,
            p0,
            p3,
            p2,
            [-n[0], -n[1], -n[2]],
            matTop,
            selfSky,
            selfBlock,
          );
          continue;
        }
        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.dir[0],
            ny = y + face.dir[1],
            nz = z + face.dir[2];

          let shouldDraw = false;
          if (ny > MAX_Y) {
            shouldDraw = true;
          } else if (ny >= MIN_Y) {
            const neighborType = blockTypeMap[idx + dirOffsets[f]];
            if (
              bType === BLOCK_OAK_LEAVES &&
              neighborType === BLOCK_OAK_LEAVES
            ) {
              if (isExposedLeaf(nx, ny, nz)) {
                shouldDraw = true;
              }
            } else if (
              (isTransparentForLight(neighborType) ||
                isLavaBlock(neighborType)) &&
              !(bType === BLOCK_GLASS && neighborType === BLOCK_GLASS)
            ) {
              shouldDraw = true;
            }
          }

          if (shouldDraw) {
            const matIdx =
              def.atlasSlots.frontFace === f &&
              def.atlasSlots.frontSlot !== undefined
                ? def.atlasSlots.frontSlot
                : f === 2
                  ? matTop
                  : f === 3
                    ? matBottom
                    : f < 2
                      ? matSideX
                      : matSideZ;
            const skyL = getSkyLight(nx, ny, nz);
            const blockL = hasBlockLight ? getBlockLight(nx, ny, nz) : 0;
            const tintIdx = bType === BLOCK_OAK_LEAVES ? 1 : 0;

            const collector =
              bType === BLOCK_GLASS ||
              (!IS_MOBILE && bType === BLOCK_OAK_LEAVES)
                ? cutoutGreedy
                : opaqueGreedy;

            collector.addFace(
              f,
              x,
              y,
              z,
              MIN_Y,
              chunkSize,
              H_SIZE,
              matIdx,
              skyL,
              blockL,
              tintIdx,
            );
          }
        }
      }
    }
  }

  opaqueGreedy.flushBands(
    opaqueBands,
    chunkX,
    chunkZ,
    MIN_Y,
    chunkSize,
    H_SIZE,
    hasBlockLight,
  );
  cutoutGreedy.flushBands(
    cutoutBands,
    chunkX,
    chunkZ,
    MIN_Y,
    chunkSize,
    H_SIZE,
    hasBlockLight,
  );
  waterTopGreedy.flush(waterBuffer, chunkX, chunkZ, chunkSize, hasBlockLight);

  // Расчёт 15-битной маски видимости между 6 гранями для каждой полосы (Cave Culling)
  const numBands = Math.ceil(H_SIZE / BAND_HEIGHT);
  const visMasks = new Uint16Array(numBands);
  const secSlice = chunkSize * chunkSize;
  const maxSecVol = secSlice * BAND_HEIGHT;
  ensureVisBuffers(maxSecVol);

  for (let band = 0; band < numBands; band++) {
    const yStart = MIN_Y + band * BAND_HEIGHT;
    const localH = Math.min(BAND_HEIGHT, MAX_Y - yStart + 1);
    if (localH <= 0) continue;

    // Если полоса полностью выше самого высокого твёрдого блока — все 15 пар открыты
    if (yStart > highestSolidY) {
      visMasks[band] = 0x7fff;
      continue;
    }

    const secVol = secSlice * localH;
    visVisited.fill(0, 0, secVol);
    let mask = 0;

    const tryFlood = (sx: number, sy: number, sz: number) => {
      if (mask === 0x7fff) return;
      const startLocal = sx + sz * chunkSize + sy * secSlice;
      if (visVisited[startLocal]) return;
      if (
        !isTransparentForLight(blockTypeMap[get3DIndex(sx, yStart + sy, sz)])
      ) {
        return;
      }

      let touched = 0;
      let qHead = 0;
      let qTail = 0;
      visVisited[startLocal] = 1;
      visQueue[qTail++] = startLocal;

      while (qHead < qTail) {
        const cur = visQueue[qHead++];
        const ly = Math.floor(cur / secSlice);
        const rem = cur - ly * secSlice;
        const lz = Math.floor(rem / chunkSize);
        const lx = rem - lz * chunkSize;

        if (lx === chunkSize - 1) touched |= 1;
        else {
          const ni = cur + 1;
          if (
            !visVisited[ni] &&
            isTransparentForLight(
              blockTypeMap[get3DIndex(lx + 1, yStart + ly, lz)],
            )
          ) {
            visVisited[ni] = 1;
            visQueue[qTail++] = ni;
          }
        }
        if (lx === 0) touched |= 2;
        else {
          const ni = cur - 1;
          if (
            !visVisited[ni] &&
            isTransparentForLight(
              blockTypeMap[get3DIndex(lx - 1, yStart + ly, lz)],
            )
          ) {
            visVisited[ni] = 1;
            visQueue[qTail++] = ni;
          }
        }
        if (ly === localH - 1) touched |= 4;
        else {
          const ni = cur + secSlice;
          if (
            !visVisited[ni] &&
            isTransparentForLight(
              blockTypeMap[get3DIndex(lx, yStart + ly + 1, lz)],
            )
          ) {
            visVisited[ni] = 1;
            visQueue[qTail++] = ni;
          }
        }
        if (ly === 0) touched |= 8;
        else {
          const ni = cur - secSlice;
          if (
            !visVisited[ni] &&
            isTransparentForLight(
              blockTypeMap[get3DIndex(lx, yStart + ly - 1, lz)],
            )
          ) {
            visVisited[ni] = 1;
            visQueue[qTail++] = ni;
          }
        }
        if (lz === chunkSize - 1) touched |= 16;
        else {
          const ni = cur + chunkSize;
          if (
            !visVisited[ni] &&
            isTransparentForLight(
              blockTypeMap[get3DIndex(lx, yStart + ly, lz + 1)],
            )
          ) {
            visVisited[ni] = 1;
            visQueue[qTail++] = ni;
          }
        }
        if (lz === 0) touched |= 32;
        else {
          const ni = cur - chunkSize;
          if (
            !visVisited[ni] &&
            isTransparentForLight(
              blockTypeMap[get3DIndex(lx, yStart + ly, lz - 1)],
            )
          ) {
            visVisited[ni] = 1;
            visQueue[qTail++] = ni;
          }
        }
      }

      if (touched !== 0) {
        for (let a = 0; a < 6; a++) {
          if ((touched & (1 << a)) === 0) continue;
          for (let b = a + 1; b < 6; b++) {
            if ((touched & (1 << b)) === 0) continue;
            mask |= getFacePairBit(a, b);
          }
        }
      }
    };

    for (let a = 0; a < chunkSize && mask !== 0x7fff; a++) {
      for (let b = 0; b < chunkSize && mask !== 0x7fff; b++) {
        tryFlood(a, 0, b);
        tryFlood(a, localH - 1, b);
      }
      for (let ly = 1; ly < localH - 1 && mask !== 0x7fff; ly++) {
        tryFlood(chunkSize - 1, ly, a);
        tryFlood(0, ly, a);
        tryFlood(a, ly, chunkSize - 1);
        tryFlood(a, ly, 0);
      }
    }

    visMasks[band] = mask;
  }
  // Упаковываем только внутреннюю часть чанка ДО highestSolidY (без пустого неба)
  const INNER_SLICE = chunkSize * chunkSize;
  const compactMaxY = Math.max(MIN_Y, Math.min(MAX_Y, highestSolidY));
  const compactH = compactMaxY - MIN_Y + 1;
  const compactBlockMap = new Uint16Array(INNER_SLICE * compactH);
  for (let y = 0; y < compactH; y++) {
    const srcYOffset = y * SLICE;
    const dstYOffset = y * INNER_SLICE;
    for (let z = 0; z < chunkSize; z++) {
      const srcStart = srcYOffset + (z + LIGHT_PAD) * W + LIGHT_PAD;
      const dstStart = dstYOffset + z * chunkSize;
      compactBlockMap.set(
        blockTypeMap.subarray(srcStart, srcStart + chunkSize),
        dstStart,
      );
    }
  }

  const transferables: Transferable[] = [
    compactBlockMap.buffer,
    visMasks.buffer,
  ];

  const packBandArray = (
    rawList: (RawEmitBuffer | undefined)[],
  ): ChunkBandPayload[] => {
    const out: ChunkBandPayload[] = [];
    for (let band = 0; band < rawList.length; band++) {
      const raw = rawList[band];
      if (!raw || raw.pos.length === 0) continue;

      const vCount = raw.pos.length / 3;
      const indArray =
        vCount <= 65535 ? new Uint16Array(raw.ind) : new Uint32Array(raw.ind);
      const layerArr = new Uint8Array(new ArrayBuffer(raw.layer.length));
      layerArr.set(raw.layer);

      const packed: ChunkBandPayload = {
        band,
        pos: new Float32Array(raw.pos).buffer,
        uv: toUint16Uv(raw.uv),
        col: toHalfRangeUint8(raw.col),
        light: toHalfRangeUint8(raw.light),
        layer: layerArr.buffer,
        ind: indArray.buffer,
      };
      out.push(packed);
      transferables.push(
        packed.pos,
        packed.uv,
        packed.col,
        packed.light,
        layerArr.buffer,
        packed.ind,
      );
    }
    return out;
  };

  const payload: ChunkPayload = {
    chunkX,
    chunkZ,
    requestId,
    blockTypeMap: compactBlockMap.buffer,
    blockMapMaxY: compactMaxY,
    geometryBands: packBandArray(opaqueBands),
    visMasks: visMasks.buffer,
  };

  const cutoutPacked = packBandArray(cutoutBands);
  if (cutoutPacked.length > 0) {
    payload.cutoutBands = cutoutPacked;
  }

  if (waterBuffer.pos.length > 0) {
    const waterVertexCount = waterBuffer.pos.length / 3;
    const waterIndArray =
      waterVertexCount <= 65535
        ? new Uint16Array(waterBuffer.ind)
        : new Uint32Array(waterBuffer.ind);
    const waterLayer = new Uint8Array(
      new ArrayBuffer(waterBuffer.layer.length),
    );
    waterLayer.set(waterBuffer.layer);

    const waterGeo: ChunkBufferData = {
      pos: new Float32Array(waterBuffer.pos).buffer,
      uv: new Float32Array(waterBuffer.uv).buffer,
      col: toHalfRangeUint8(waterBuffer.col),
      light: toHalfRangeUint8(waterBuffer.light),
      layer: waterLayer.buffer,
      ind: waterIndArray.buffer,
    };

    payload.waterGeometry = waterGeo;
    transferables.push(
      waterGeo.pos,
      waterGeo.uv,
      waterGeo.col,
      waterGeo.light,
      waterLayer.buffer,
      waterGeo.ind,
    );
  }

  if (plantBuffer.pos.length > 0) {
    const plantVertexCount = plantBuffer.pos.length / 3;
    const plantIndArray =
      plantVertexCount <= 65535
        ? new Uint16Array(plantBuffer.ind)
        : new Uint32Array(plantBuffer.ind);
    const plantLayer = new Uint8Array(
      new ArrayBuffer(plantBuffer.layer.length),
    );
    plantLayer.set(plantBuffer.layer);

    const plantGeo: ChunkBufferData = {
      pos: new Float32Array(plantBuffer.pos).buffer,
      uv: toUint16Uv(plantBuffer.uv),
      col: toHalfRangeUint8(plantBuffer.col),
      light: toHalfRangeUint8(plantBuffer.light),
      layer: plantLayer.buffer,
      ind: plantIndArray.buffer,
    };

    payload.plantGeometry = plantGeo;
    transferables.push(
      plantGeo.pos,
      plantGeo.uv,
      plantGeo.col,
      plantGeo.light,
      plantLayer.buffer,
      plantGeo.ind,
    );
  }
  if (fireBuffer.pos.length > 0) {
    const fireVertexCount = fireBuffer.pos.length / 3;
    const fireIndArray =
      fireVertexCount <= 65535
        ? new Uint16Array(fireBuffer.ind)
        : new Uint32Array(fireBuffer.ind);
    const fireLayer = new Uint8Array(new ArrayBuffer(fireBuffer.layer.length));
    fireLayer.set(fireBuffer.layer);

    const fireGeo: ChunkBufferData = {
      pos: new Float32Array(fireBuffer.pos).buffer,
      uv: new Float32Array(fireBuffer.uv).buffer,
      col: toHalfRangeUint8(fireBuffer.col),
      light: toHalfRangeUint8(fireBuffer.light),
      layer: fireLayer.buffer,
      ind: fireIndArray.buffer,
    };

    payload.fireGeometry = fireGeo;
    transferables.push(
      fireGeo.pos,
      fireGeo.uv,
      fireGeo.col,
      fireGeo.light,
      fireLayer.buffer,
      fireGeo.ind,
    );
  }
  if (lavaBuffer.pos.length > 0) {
    const lavaVertexCount = lavaBuffer.pos.length / 3;
    const lavaIndArray =
      lavaVertexCount <= 65535
        ? new Uint16Array(lavaBuffer.ind)
        : new Uint32Array(lavaBuffer.ind);

    const lavaGeo: ChunkBufferData = {
      pos: new Float32Array(lavaBuffer.pos).buffer,
      uv: new Float32Array(lavaBuffer.uv).buffer,
      col: toHalfRangeUint8(lavaBuffer.col),
      light: toHalfRangeUint8(lavaBuffer.light),
      ind: lavaIndArray.buffer,
    };

    payload.lavaGeometry = lavaGeo;
    transferables.push(
      lavaGeo.pos,
      lavaGeo.uv,
      lavaGeo.col,
      lavaGeo.light,
      lavaGeo.ind,
    );
  }

  self.postMessage(payload, transferables);
};
