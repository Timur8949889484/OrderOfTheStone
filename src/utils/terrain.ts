import { createNoise2D, createNoise3D } from "simplex-noise";
import alea from "alea";
import {
  BLOCK_AIR,
  BLOCK_DIRT,
  BLOCK_GRASS,
  BLOCK_STONE,
  BLOCK_OAK_LOG,
  BLOCK_OAK_LEAVES,
  BLOCK_COAL_ORE,
  BLOCK_IRON_ORE,
  BLOCK_GOLD_ORE,
  BLOCK_DIAMOND_ORE,
  BLOCK_GRAVEL,
  BLOCK_ROSE,
  BLOCK_SHORT_GRASS,
  BLOCK_TALL_GRASS,
  BLOCK_LAVA,
} from "./constants";
import {
  getActiveWorldSize,
  getWorldConfig,
  setActiveWorldSize,
  type WorldSize,
} from "./worldConfig";
import { pack2DKey } from "./coordKey";

let currentWorldSeed = "default_seed";
let currentWorldSize: WorldSize = "medium";
let seedHash = 0;
let isTerrainInitialized = false;
let noise2D = createNoise2D();
let riverNoiseA = createNoise2D();
let waterDetailNoise = createNoise2D();
let caveNoiseA = createNoise3D();
let caveNoiseB = createNoise3D();
let cavernNoise = createNoise3D();

const HEIGHT_CHUNK_SIZE = 16;
const MAX_HEIGHT_CHUNKS = 1500;
const HEIGHT_UNSET = -32768;
const heightChunkCache = new Map<number, Int16Array>();

interface LakeData {
  cx: number;
  cz: number;
  radius: number;
  depth: number;
}
const LAKE_CELL_SIZE = 200;
const lakeCache = new Map<number, LakeData | null>();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function initTerrainSeed(seed: string, worldSize?: WorldSize) {
  const nextSize = setActiveWorldSize(worldSize ?? getActiveWorldSize());
  if (
    isTerrainInitialized &&
    seed === currentWorldSeed &&
    nextSize === currentWorldSize
  ) {
    return;
  }

  currentWorldSeed = seed;
  currentWorldSize = nextSize;
  isTerrainInitialized = true;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  seedHash = h >>> 0;
  const prng = alea(seed);
  noise2D = createNoise2D(prng);
  riverNoiseA = createNoise2D(alea(`${seed}_river_a`));
  waterDetailNoise = createNoise2D(alea(`${seed}_water_detail`));
  caveNoiseA = createNoise3D(alea(`${seed}_cave_a`));
  caveNoiseB = createNoise3D(alea(`${seed}_cave_b`));
  cavernNoise = createNoise3D(alea(`${seed}_cavern`));

  heightChunkCache.clear();
  lakeCache.clear();
  lavaLakeCache.clear();
  burrowCache.clear();
  yggCache.clear();
  sugarCaneCache.clear();
  treeCellCache.clear();
}

function getBaseLandHeight(worldX: number, worldZ: number): number {
  const cfg = getWorldConfig();
  const sx = worldX / cfg.landScaleXZ;
  const sz = worldZ / cfg.landScaleXZ;
  const scale = 0.01;
  const rawNoise = noise2D(sx * scale, sz * scale);
  const normalizedNoise = (rawNoise + 1) / 2;
  const shapedNoise = Math.pow(normalizedNoise, 2.5);
  return (shapedNoise * 19 + 5.0) * cfg.landHeightScale;
}

function getLakeInCell(cellX: number, cellZ: number): LakeData | null {
  if (lakeCache.size > 4000) lakeCache.clear();
  const key = pack2DKey(cellX, cellZ);
  if (lakeCache.has(key)) return lakeCache.get(key)!;
  const cfg = getWorldConfig();
  const cellSize = Math.round(LAKE_CELL_SIZE * cfg.landScaleXZ);
  const prng = alea(`${currentWorldSeed}_lake_${cellX}_${cellZ}`);

  if (prng() > 0.65) {
    lakeCache.set(key, null);
    return null;
  }

  const margin = Math.round(45 * cfg.landScaleXZ);
  const span = Math.max(10, cellSize - margin * 2);
  const cx = cellX * cellSize + margin + Math.floor(prng() * span);
  const cz = cellZ * cellSize + margin + Math.floor(prng() * span);

  if (getBaseLandHeight(cx, cz) > 12.0 * cfg.landHeightScale) {
    lakeCache.set(key, null);
    return null;
  }

  const isLarge = prng() > 0.55;
  const radius =
    (isLarge ? 50 + prng() * 22 : 30 + prng() * 12) * cfg.landScaleXZ;
  const depth =
    (isLarge ? 10.5 + prng() * 2.5 : 8.5 + prng() * 1.5) * cfg.landHeightScale;

  const data: LakeData = { cx, cz, radius, depth };
  lakeCache.set(key, data);
  return data;
}

export function getSurfaceHeight(worldX: number, worldZ: number): number {
  const wx = Math.floor(worldX);
  const wz = Math.floor(worldZ);
  const hCx = wx >> 4;
  const hCz = wz >> 4;
  const hKey = pack2DKey(hCx, hCz);
  const hIdx = (wx & 15) | ((wz & 15) << 4);
  let hChunk = heightChunkCache.get(hKey);
  if (hChunk) {
    const cachedH = hChunk[hIdx];
    if (cachedH !== HEIGHT_UNSET) return cachedH;
  } else {
    if (heightChunkCache.size >= MAX_HEIGHT_CHUNKS) {
      const oldestKey = heightChunkCache.keys().next().value;
      if (oldestKey !== undefined) heightChunkCache.delete(oldestKey);
    }
    hChunk = new Int16Array(HEIGHT_CHUNK_SIZE * HEIGHT_CHUNK_SIZE);
    hChunk.fill(HEIGHT_UNSET);
    heightChunkCache.set(hKey, hChunk);
  }

  const cfg = getWorldConfig();
  const sx = worldX / cfg.landScaleXZ;
  const sz = worldZ / cfg.landScaleXZ;
  const hs = cfg.landHeightScale;

  const baseLand = getBaseLandHeight(worldX, worldZ);
  let h = baseLand;

  const bottomRipple =
    waterDetailNoise(sx * 0.08 + 5100, sz * 0.08 - 5100) * 0.45 * hs;

  // 1. ШИРОКИЕ РЕКИ
  const riverLandFade = 1 - smoothstep(11.5 * hs, 16.5 * hs, baseLand);
  if (riverLandFade > 0) {
    const wx1 = sx + waterDetailNoise(sx * 0.01, sz * 0.01) * 18;
    const wz1 = sz + waterDetailNoise(sx * 0.01 + 300, sz * 0.01 - 300) * 18;
    const r1 = Math.abs(riverNoiseA(wx1 * 0.0014, wz1 * 0.0014));
    const w1 =
      0.064 + (waterDetailNoise(sx * 0.004 + 700, sz * 0.004) + 1) * 0.016;
    const valley1 = w1 * 2.2;

    if (r1 < valley1) {
      const bankT = (1 - smoothstep(w1, valley1, r1)) * riverLandFade;
      h = Math.min(h, baseLand - (baseLand - (cfg.waterLevel + 0.5)) * bankT);

      if (r1 < w1) {
        const edgeFrac = (w1 - r1) / w1;
        const channelT = Math.min(1, edgeFrac * 3.8);
        const riverTarget =
          cfg.waterLevel - 0.2 - channelT * 8.2 * hs + bottomRipple * channelT;
        h = Math.min(h, baseLand - (baseLand - riverTarget) * riverLandFade);
      }
    }
  }

  // 2. ОЗЁРА
  const lakeHillFade = 1 - smoothstep(11.5 * hs, 16.5 * hs, baseLand);
  if (lakeHillFade > 0) {
    const cellSize = Math.round(LAKE_CELL_SIZE * cfg.landScaleXZ);
    const cellX = Math.floor(worldX / cellSize);
    const cellZ = Math.floor(worldZ / cellSize);

    for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
      for (let cz = cellZ - 1; cz <= cellZ + 1; cz++) {
        const lake = getLakeInCell(cx, cz);
        if (!lake) continue;

        const dx = worldX - lake.cx;
        const dz = worldZ - lake.cz;
        const maxR = lake.radius * 2.0;
        if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) continue;

        const dist = Math.sqrt(dx * dx + dz * dz);
        const shapeWarp =
          1 + waterDetailNoise(sx * 0.02 + 1200, sz * 0.02 - 1200) * 0.22;
        const effectiveRadius = lake.radius * shapeWarp;
        const normDist = dist / effectiveRadius;

        if (normDist < 1.35) {
          const valleyBlend = smoothstep(1.35, 0.95, normDist) * lakeHillFade;
          h = Math.min(
            h,
            baseLand - (baseLand - (cfg.waterLevel + 0.5)) * valleyBlend,
          );

          if (normDist < 0.95) {
            const edgeDist = (0.95 - normDist) * effectiveRadius;
            const drop = Math.min(
              lake.depth,
              (edgeDist / cfg.landScaleXZ) * 1.15 * hs,
            );
            const lakeTarget =
              cfg.waterLevel +
              0.2 -
              drop +
              bottomRipple * Math.min(1, edgeDist / (4 * cfg.landScaleXZ));
            h = Math.min(h, baseLand - (baseLand - lakeTarget) * lakeHillFade);
          }
        }
      }
    }
  }

  const bottomStoneY = getBottomStoneY();
  const height = Math.max(bottomStoneY + 4, Math.floor(h));

  hChunk[hIdx] = height;
  return height;
}

export function getDirtDepth(worldX: number, worldZ: number): number {
  const dirtNoise = noise2D(worldX * 0.05 + 500, worldZ * 0.05 + 500);
  return dirtNoise > 0 ? 3 : 2;
}

// ==========================================
// БИОМЫ (Макро-шум)
// ==========================================
export function getBiome(worldX: number, worldZ: number) {
  const cfg = getWorldConfig();
  const BIOME_SIZE_CHUNKS = 15;
  const scale = 1 / (BIOME_SIZE_CHUNKS * 10 * cfg.landScaleXZ);

  const bNoise = noise2D(worldX * scale + 1000, worldZ * scale + 1000);

  if (bNoise < 0.2) return "plains";
  if (bNoise < 0.5) return "forest_small";
  if (bNoise < 0.75) return "forest_medium";
  return "forest_large";
}

export function getBottomStoneY(): number {
  return getWorldConfig().minY;
}

export function getBottomFloorY(): number {
  return getWorldConfig().minY - 1;
}

export function getMaxWorldY(): number {
  return getWorldConfig().maxY;
}

export function getWaterLevel(): number {
  return getWorldConfig().waterLevel;
}

export function isSandSurface(
  worldX: number,
  worldZ: number,
  surfaceY: number,
): boolean {
  const cfg = getWorldConfig();
  const maxBeachY =
    cfg.landHeightScale > 1 ? cfg.waterLevel + 1 : cfg.waterLevel;
  if (surfaceY < cfg.waterLevel - 1 || surfaceY > maxBeachY) return false;
  const sx = worldX / cfg.landScaleXZ;
  const sz = worldZ / cfg.landScaleXZ;
  const sNoise = noise2D(sx * 0.045 - 700, sz * 0.045 + 700);
  return sNoise > -0.65;
}

export function isGravelSurface(
  worldX: number,
  worldZ: number,
  surfaceY: number,
): boolean {
  const cfg = getWorldConfig();
  if (surfaceY > cfg.waterLevel) return false;

  const sx = worldX / cfg.landScaleXZ;
  const sz = worldZ / cfg.landScaleXZ;
  const gNoise = noise2D(sx * 0.055 + 1700, sz * 0.055 - 1700);
  if (gNoise <= 0.45) return false;

  // Дно реки/озера — можно сразу
  if (surfaceY < cfg.waterLevel) return true;

  // На уровне берега — строго если вода есть рядом (в пределах 2 блоков)
  for (let dx = -2; dx <= 2; dx += 2) {
    for (let dz = -2; dz <= 2; dz += 2) {
      if (dx === 0 && dz === 0) continue;
      if (getSurfaceHeight(worldX + dx, worldZ + dz) < cfg.waterLevel) {
        return true;
      }
    }
  }
  return false;
}

export function isCaveAt(
  wx: number,
  wy: number,
  wz: number,
  surfaceY: number,
): boolean {
  const cfg = getWorldConfig();
  const bottomStoneY = cfg.minY;

  if (wy <= bottomStoneY || wy >= surfaceY - 3) return false;
  if (surfaceY < cfg.waterLevel && wy >= surfaceY - 4) return false;

  const sx = wx / cfg.landScaleXZ;
  const sy = wy / cfg.landHeightScale;
  const sz = wz / cfg.landScaleXZ;

  // Крупные подземные пещеры и залы
  if (wy <= surfaceY - 7) {
    const cavern = cavernNoise(sx * 0.018, sy * 0.026, sz * 0.018);
    if (cavern > 0.44) return true;
  }

  // Длинные связные туннели (не схлопываются в тупики)
  const n1 = caveNoiseA(sx * 0.022, sy * 0.026, sz * 0.022);
  const n1Sq = n1 * n1;
  if (n1Sq < 0.038) {
    const n2 = caveNoiseB(sx * 0.022, sy * 0.026, sz * 0.022);
    if (n1Sq + n2 * n2 < 0.038) return true;
  }

  return false;
}

export function sampleCavernNoise(wx: number, wy: number, wz: number): number {
  const cfg = getWorldConfig();
  return cavernNoise(
    (wx / cfg.landScaleXZ) * 0.018,
    (wy / cfg.landHeightScale) * 0.026,
    (wz / cfg.landScaleXZ) * 0.018,
  );
}

export function sampleCaveTunnelA(wx: number, wy: number, wz: number): number {
  const cfg = getWorldConfig();
  return caveNoiseA(
    (wx / cfg.landScaleXZ) * 0.022,
    (wy / cfg.landHeightScale) * 0.026,
    (wz / cfg.landScaleXZ) * 0.022,
  );
}

export function sampleCaveTunnelB(wx: number, wy: number, wz: number): number {
  const cfg = getWorldConfig();
  return caveNoiseB(
    (wx / cfg.landScaleXZ) * 0.022,
    (wy / cfg.landHeightScale) * 0.026,
    (wz / cfg.landScaleXZ) * 0.022,
  );
}

interface OreVeinSpec {
  blockType: number;
  count: number;
  minSize: number;
  maxSize: number;
  minOffsetFromBottom: number;
  maxFraction: number;
}

const ORE_VEIN_SPECS: readonly OreVeinSpec[] = [
  {
    blockType: BLOCK_GRAVEL,
    count: 4,
    minSize: 5,
    maxSize: 9,
    minOffsetFromBottom: 1,
    maxFraction: 1.0,
  },
  {
    blockType: BLOCK_COAL_ORE,
    count: 14,
    minSize: 4,
    maxSize: 9,
    minOffsetFromBottom: 1,
    maxFraction: 1.0,
  },
  {
    blockType: BLOCK_IRON_ORE,
    count: 11,
    minSize: 3,
    maxSize: 7,
    minOffsetFromBottom: 1,
    maxFraction: 0.95,
  },
  {
    blockType: BLOCK_GOLD_ORE,
    count: 5,
    minSize: 3,
    maxSize: 5,
    minOffsetFromBottom: 1,
    maxFraction: 0.72,
  },
  {
    blockType: BLOCK_DIAMOND_ORE,
    count: 3,
    minSize: 2,
    maxSize: 4,
    minOffsetFromBottom: 1,
    maxFraction: 0.45,
  },
];

function hashChunkSeed(cx: number, cz: number, salt: number): number {
  let h =
    seedHash ^
    Math.imul(cx, 374761393) ^
    Math.imul(cz, 668265263) ^
    Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function populateChunkOres(
  rawBlocks: Uint16Array,
  rcx: number,
  rcz: number,
  chunkSize: number,
  minY: number,
  maxY: number,
  highestSolidY: number,
) {
  const rawSlice = chunkSize * chunkSize;
  const maxStoneY = Math.min(maxY, highestSolidY);
  const stoneSpan = maxStoneY - minY;
  if (stoneSpan < 3) return;

  const densityScale = Math.max(0.8, Math.min(2.2, stoneSpan / 35));
  let state = hashChunkSeed(rcx, rcz, 7919);
  const rand = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let s = 0; s < ORE_VEIN_SPECS.length; s++) {
    const spec = ORE_VEIN_SPECS[s];
    const count = Math.max(1, Math.round(spec.count * densityScale));
    const loY = minY + spec.minOffsetFromBottom;
    const hiY = Math.max(loY, minY + Math.floor(stoneSpan * spec.maxFraction));
    const ySpan = Math.max(1, hiY - loY + 1);

    for (let v = 0; v < count; v++) {
      let lx = rand() * chunkSize;
      let ly = loY + Math.floor(rand() * ySpan);
      let lz = rand() * chunkSize;
      const len =
        spec.minSize + Math.floor(rand() * (spec.maxSize - spec.minSize + 1));
      const dx = (rand() - 0.5) * 1.4;
      const dy = (rand() - 0.5) * 1.1;
      const dz = (rand() - 0.5) * 1.4;

      for (let step = 0; step < len; step++) {
        const bx = Math.floor(lx);
        const by = Math.round(ly);
        const bz = Math.floor(lz);
        if (
          bx >= 0 &&
          bx < chunkSize &&
          bz >= 0 &&
          bz < chunkSize &&
          by > minY &&
          by <= maxStoneY
        ) {
          const idx = bx + bz * chunkSize + (by - minY) * rawSlice;
          if (rawBlocks[idx] === BLOCK_STONE) {
            rawBlocks[idx] = spec.blockType;
          }
        }
        if ((step & 1) === 0) {
          const ox = bx + (rand() < 0.5 ? 1 : -1);
          const oy = by + (rand() < 0.5 ? 1 : 0);
          const oz = bz + (rand() < 0.5 ? 1 : -1);
          if (
            ox >= 0 &&
            ox < chunkSize &&
            oz >= 0 &&
            oz < chunkSize &&
            oy > minY &&
            oy <= maxStoneY
          ) {
            const idx2 = ox + oz * chunkSize + (oy - minY) * rawSlice;
            if (rawBlocks[idx2] === BLOCK_STONE) {
              rawBlocks[idx2] = spec.blockType;
            }
          }
        }
        lx += dx + (rand() - 0.5) * 0.6;
        ly += dy + (rand() - 0.5) * 0.6;
        lz += dz + (rand() - 0.5) * 0.6;
      }
    }
  }
}
// ==========================================
// ГЕНЕРАТОР ПЕЩЕРНЫХ ВХОДОВ ("НОРЫ")
// ==========================================
const BURROW_CELL_SIZE = 56;
const BURROW_SLOPE = 0.68;

interface BurrowData {
  sx: number;
  sy: number;
  sz: number;
  dirX: number;
  dirZ: number;
  length: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const burrowCache = new Map<number, BurrowData | null>();

function getBurrowInCell(cellX: number, cellZ: number): BurrowData | null {
  if (burrowCache.size > 4000) burrowCache.clear();
  const key = pack2DKey(cellX, cellZ);
  if (burrowCache.has(key)) return burrowCache.get(key)!;

  const prng = alea(`${currentWorldSeed}_burrow_${cellX}_${cellZ}`);

  if (prng() > 0.65) {
    burrowCache.set(key, null);
    return null;
  }

  const cfg = getWorldConfig();
  const bottomStoneY = cfg.minY;

  for (let attempt = 0; attempt < 5; attempt++) {
    const sx = cellX * BURROW_CELL_SIZE + Math.floor(prng() * BURROW_CELL_SIZE);
    const sz = cellZ * BURROW_CELL_SIZE + Math.floor(prng() * BURROW_CELL_SIZE);
    const sy = getSurfaceHeight(sx, sz);

    if (
      sy <= cfg.waterLevel + 1 ||
      isSandSurface(sx, sz, sy) ||
      isNearSurfaceLavaPool(sx, sz)
    ) {
      continue;
    }

    const baseAngle = prng() * Math.PI * 2;
    let bestDirX = 0;
    let bestDirZ = 0;
    let bestLength = 0;

    // Ищем направление, которое гарантированно выведет вход в реальную пещеру
    for (let k = 0; k < 8 && bestLength === 0; k++) {
      const angle = baseAngle + (k * Math.PI) / 4;
      const dx = Math.cos(angle);
      const dz = Math.sin(angle);

      for (let dist = 10; dist <= 42; dist += 2) {
        const wx = Math.round(sx + dx * dist);
        const wz = Math.round(sz + dz * dist);
        const wy = Math.round(sy - dist * BURROW_SLOPE);
        if (wy <= bottomStoneY + 2) break;

        const targetSurf = getSurfaceHeight(wx, wz);
        if (
          isCaveAt(wx, wy, wz, targetSurf) ||
          isCaveAt(wx, wy - 1, wz, targetSurf)
        ) {
          bestDirX = dx;
          bestDirZ = dz;
          bestLength = dist + 3;
          break;
        }
      }
    }

    if (bestLength > 0) {
      const ex = sx + bestDirX * bestLength;
      const ez = sz + bestDirZ * bestLength;
      const pad = 5;

      const data: BurrowData = {
        sx,
        sy,
        sz,
        dirX: bestDirX,
        dirZ: bestDirZ,
        length: bestLength,
        minX: Math.min(sx, ex) - pad,
        maxX: Math.max(sx, ex) + pad,
        minZ: Math.min(sz, ez) - pad,
        maxZ: Math.max(sz, ez) + pad,
      };
      burrowCache.set(key, data);
      return data;
    }
  }

  burrowCache.set(key, null);
  return null;
}

export function getBurrowYRange(
  wx: number,
  wz: number,
): { minY: number; maxY: number } | null {
  const cellX = Math.floor(wx / BURROW_CELL_SIZE);
  const cellZ = Math.floor(wz / BURROW_CELL_SIZE);
  const bottomStoneY = getBottomStoneY();

  let minY = Infinity;
  let maxY = -Infinity;

  for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
    for (let cz = cellZ - 1; cz <= cellZ + 1; cz++) {
      const b = getBurrowInCell(cx, cz);
      if (!b) continue;
      if (wx < b.minX || wx > b.maxX || wz < b.minZ || wz > b.maxZ) continue;

      const relX = wx - b.sx;
      const relZ = wz - b.sz;
      const proj = relX * b.dirX + relZ * b.dirZ;

      if (proj < -1.5 || proj > b.length + 2) continue;

      const perp = Math.abs(relX * -b.dirZ + relZ * b.dirX);
      const tNorm = Math.max(0, Math.min(1, proj / b.length));
      const radius = 2.4 + tNorm * 1.2;

      if (perp > radius) continue;

      const nx = perp / radius;
      const archH = radius * 0.85 * Math.sqrt(Math.max(0, 1 - nx * nx));
      const centerY = Math.max(
        bottomStoneY + 3,
        b.sy + 0.5 - Math.max(0, proj) * BURROW_SLOPE,
      );

      const floorY = Math.max(
        bottomStoneY + 1,
        Math.round(centerY - archH * 0.75),
      );
      const ceilY = Math.round(centerY + archH);

      if (floorY < minY) minY = floorY;
      if (ceilY > maxY) maxY = ceilY;
    }
  }

  return minY <= maxY ? { minY, maxY } : null;
}
export function isNearBurrowEntrance(wx: number, wz: number): boolean {
  const cellX = Math.floor(wx / BURROW_CELL_SIZE);
  const cellZ = Math.floor(wz / BURROW_CELL_SIZE);

  for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
    for (let cz = cellZ - 1; cz <= cellZ + 1; cz++) {
      const b = getBurrowInCell(cx, cz);
      if (!b) continue;
      const dx = wx - b.sx;
      const dz = wz - b.sz;
      if (dx * dx + dz * dz < 25) return true;
    }
  }
  return false;
}

export function getBlockType(x: number, y: number, z: number): number {
  const surfaceY = getSurfaceHeight(x, z);
  const dirtDepth = getDirtDepth(x, z);
  const dirtBottomY = surfaceY - dirtDepth;

  if (y === surfaceY) return BLOCK_GRASS;
  if (y < surfaceY && y >= dirtBottomY) return BLOCK_DIRT;
  if (y < dirtBottomY && y >= getBottomStoneY()) return BLOCK_STONE;

  return BLOCK_AIR;
}

// ==========================================
// ПОИСК ЦЕНТРОВ ЛЕСОВ ДЛЯ ИГГДРАСИЛЕЙ
// ==========================================
const yggCache = new Map<number, { x: number; z: number }[]>();

function getYggdrasilsInCell(
  cellX: number,
  cellZ: number,
): { x: number; z: number }[] {
  if (yggCache.size > 4000) yggCache.clear();
  const key = pack2DKey(cellX, cellZ);
  if (yggCache.has(key)) return yggCache.get(key)!;

  const prng = alea(`${currentWorldSeed}_ygg_${cellX}_${cellZ}`);
  const centerX = cellX * 100 + Math.floor(prng() * 100);
  const centerZ = cellZ * 100 + Math.floor(prng() * 100);
  const biome = getBiome(centerX, centerZ);

  if (biome === "plains") {
    yggCache.set(key, []);
    return [];
  }

  let count = 1;
  if (biome === "forest_medium") count = 2;
  if (biome === "forest_large") count = 3;

  const positions: { x: number; z: number }[] = [];
  for (let i = 0; i < count; i++) {
    const offsetX = i === 0 ? 0 : Math.floor((prng() - 0.5) * 35);
    const offsetZ = i === 0 ? 0 : Math.floor((prng() - 0.5) * 35);
    positions.push({ x: centerX + offsetX, z: centerZ + offsetZ });
  }

  yggCache.set(key, positions);
  return positions;
}
const TREE_CELL_SIZE = 16;
const treeCellCache = new Map<number, [number, number][]>();

function getTreeSpotsInCell(cellX: number, cellZ: number): [number, number][] {
  if (treeCellCache.size > 4000) treeCellCache.clear();
  const key = pack2DKey(cellX, cellZ);
  const cached = treeCellCache.get(key);
  if (cached) return cached;

  const spots: [number, number][] = [];
  const x0 = cellX * TREE_CELL_SIZE;
  const z0 = cellZ * TREE_CELL_SIZE;
  for (let wx = x0; wx < x0 + TREE_CELL_SIZE; wx++) {
    if (Math.abs(wx) % 2 === 1) continue;
    for (let wz = z0; wz < z0 + TREE_CELL_SIZE; wz++) {
      if (Math.abs(wz) % 2 === 1) continue;
      if (hasTreeCandidate(wx, wz)) {
        spots.push([wx, wz]);
      }
    }
  }
  treeCellCache.set(key, spots);
  return spots;
}

function hasTreeCandidate(worldX: number, worldZ: number): boolean {
  const treeNoise = noise2D(worldX * 5.13 + 123, worldZ * 5.13 + 456);
  if (treeNoise < 0.88) return false;

  const biome = getBiome(worldX, worldZ);
  if (biome === "plains" && treeNoise < 0.995) return false;
  if (isNearSurfaceLavaPool(worldX, worldZ)) return false;

  const cellX = Math.floor(worldX / 100);
  const cellZ = Math.floor(worldZ / 100);
  for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
    for (let cz = cellZ - 1; cz <= cellZ + 1; cz++) {
      const yggs = getYggdrasilsInCell(cx, cz);
      for (const ygg of yggs) {
        const dx = worldX - ygg.x;
        const dz = worldZ - ygg.z;
        if (dx * dx + dz * dz < 35 * 35) return false;
      }
    }
  }
  return true;
}

export function getTreePositionsInBounds(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): [number, number][] {
  const minCx = Math.floor(minX / TREE_CELL_SIZE);
  const maxCx = Math.floor(maxX / TREE_CELL_SIZE);
  const minCz = Math.floor(minZ / TREE_CELL_SIZE);
  const maxCz = Math.floor(maxZ / TREE_CELL_SIZE);
  const out: [number, number][] = [];

  for (let cx = minCx; cx <= maxCx; cx++) {
    for (let cz = minCz; cz <= maxCz; cz++) {
      const spots = getTreeSpotsInCell(cx, cz);
      for (let i = 0; i < spots.length; i++) {
        const s = spots[i];
        if (s[0] >= minX && s[0] <= maxX && s[1] >= minZ && s[1] <= maxZ) {
          out.push(s);
        }
      }
    }
  }
  return out;
}
export function getTreeData(worldX: number, worldZ: number) {
  if (Math.abs(worldX) % 2 === 1 || Math.abs(worldZ) % 2 === 1) return null;

  const treeNoise = noise2D(worldX * 5.13 + 123, worldZ * 5.13 + 456);
  if (treeNoise < 0.88) return null;

  const biome = getBiome(worldX, worldZ);
  if (biome === "plains" && treeNoise < 0.995) return null;
  if (isNearSurfaceLavaPool(worldX, worldZ)) return null;

  const cellX = Math.floor(worldX / 100);
  const cellZ = Math.floor(worldZ / 100);
  for (let cx = cellX - 1; cx <= cellX + 1; cx++) {
    for (let cz = cellZ - 1; cz <= cellZ + 1; cz++) {
      const yggs = getYggdrasilsInCell(cx, cz);
      for (const ygg of yggs) {
        const dx = worldX - ygg.x;
        const dz = worldZ - ygg.z;

        if (dx * dx + dz * dz < 35 * 35) {
          return null;
        }
      }
    }
  }

  const prng = alea(`${currentWorldSeed}_tree_${worldX}_${worldZ}`);
  const rand = prng();
  let type: number;

  if (biome === "plains") {
    type = rand > 0.8 ? Math.floor(prng() * 3) + 4 : Math.floor(prng() * 3) + 1;
  } else {
    if (rand > 0.8) {
      type = Math.floor(prng() * 2) + 7;
    } else if (rand > 0.4) {
      type = Math.floor(prng() * 3) + 4;
    } else {
      type = Math.floor(prng() * 3) + 1;
    }
  }

  return { type, prng };
}

// ==========================================
// КИСТИ ДЛЯ РИСОВАНИЯ
// ==========================================

type SetBlockFn = (x: number, y: number, z: number, type: number) => void;

function drawSmallLeaves(
  cx: number,
  cy: number,
  cz: number,
  prng: () => number,
  setBlock: SetBlockFn,
) {
  for (let y = 1; y >= -2; y--) {
    const radius = y === 1 || y === 0 ? 1 : 2;

    for (let x = -radius; x <= radius; x++) {
      for (let z = -radius; z <= radius; z++) {
        if (Math.abs(x) === radius && Math.abs(z) === radius) {
          if (y === 1) continue;
          if (radius === 2 && prng() > 0.5) continue;
        }

        setBlock(
          Math.round(cx + x),
          Math.round(cy + y),
          Math.round(cz + z),
          BLOCK_OAK_LEAVES,
        );
      }
    }
  }
}

function drawBonsaiLeaves(
  cx: number,
  cy: number,
  cz: number,
  radiusXZ: number,
  heightY: number,
  setBlock: SetBlockFn,
) {
  const ceilR = Math.ceil(radiusXZ);
  const ceilH = Math.ceil(heightY);
  const dropY = Math.max(1, Math.floor(radiusXZ * 0.25));

  for (let y = -dropY; y <= ceilH; y++) {
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        let isInside = false;

        if (y >= 0) {
          if (
            (x * x) / (radiusXZ * radiusXZ) +
              (y * y) / (heightY * heightY) +
              (z * z) / (radiusXZ * radiusXZ) <=
            1.0
          )
            isInside = true;
        } else {
          const lowerRadius = radiusXZ * (1.0 - Math.abs(y) / (dropY + 1));
          if (
            (x * x) / (lowerRadius * lowerRadius) +
              (z * z) / (lowerRadius * lowerRadius) <=
            1.0
          )
            isInside = true;
        }

        if (isInside) {
          const worldX = Math.round(cx + x),
            worldY = Math.round(cy + y),
            worldZ = Math.round(cz + z);
          const distToEdge = Math.sqrt(x * x + z * z) / radiusXZ;
          if (distToEdge > 0.7) {
            const pseudoRandom = Math.abs(
              Math.sin(worldX * 13.3 + worldY * 7.7 + worldZ * 29.9),
            );
            if (pseudoRandom < 0.2) continue;
          }
          setBlock(worldX, worldY, worldZ, BLOCK_OAK_LEAVES);
        }
      }
    }
  }
}

function drawGiantLeaves(
  cx: number,
  cy: number,
  cz: number,
  radiusXZ: number,
  heightY: number,
  dropY: number,
  setBlock: SetBlockFn,
) {
  const ceilR = Math.ceil(radiusXZ);
  const ceilH = Math.ceil(heightY);

  for (let y = -dropY; y <= ceilH; y++) {
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        let isInside = false;

        if (y >= 0) {
          if (
            (x * x) / (radiusXZ * radiusXZ) +
              (y * y) / (heightY * heightY) +
              (z * z) / (radiusXZ * radiusXZ) <=
            1.0
          ) {
            isInside = true;
          }
        } else {
          const t = Math.abs(y) / (dropY + 1);
          const lowerRadius = radiusXZ * (1.0 - t * t);
          if (
            (x * x) / (lowerRadius * lowerRadius) +
              (z * z) / (lowerRadius * lowerRadius) <=
            1.0
          ) {
            isInside = true;
          }
        }

        if (isInside) {
          const worldX = Math.round(cx + x);
          const worldY = Math.round(cy + y);
          const worldZ = Math.round(cz + z);

          const distToEdge = Math.sqrt(x * x + z * z) / radiusXZ;
          if (distToEdge > 0.75) {
            const pseudoRandom = Math.abs(
              Math.sin(worldX * 13.3 + worldY * 7.7 + worldZ * 29.9),
            );
            if (pseudoRandom < 0.25) continue;
          }

          setBlock(worldX, worldY, worldZ, BLOCK_OAK_LEAVES);
        }
      }
    }
  }
}

function drawCylinder(
  cx: number,
  cy: number,
  cz: number,
  height: number,
  radius: number,
  type: number,
  setBlock: SetBlockFn,
) {
  const rSq = radius * radius;
  const ceilR = Math.ceil(radius);
  for (let y = 0; y < height; y++) {
    for (let x = -ceilR; x <= ceilR; x++) {
      for (let z = -ceilR; z <= ceilR; z++) {
        if (x * x + z * z <= rSq) {
          setBlock(
            Math.round(cx + x),
            Math.round(cy + y),
            Math.round(cz + z),
            type,
          );
        }
      }
    }
  }
}

function drawBranch(
  x0: number,
  y0: number,
  z0: number,
  length: number,
  pitch: number,
  yaw: number,
  thickness: number,
  setBlock: SetBlockFn,
) {
  const x1 = x0 + length * Math.sin(pitch) * Math.cos(yaw);
  const y1 = y0 + length * Math.cos(pitch);
  const z1 = z0 + length * Math.sin(pitch) * Math.sin(yaw);

  const dist = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2 + (z1 - z0) ** 2);
  const steps = Math.ceil(dist * 1.5);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    const cz = z0 + (z1 - z0) * t;

    if (thickness <= 0.5) {
      setBlock(Math.round(cx), Math.round(cy), Math.round(cz), BLOCK_OAK_LOG);
    } else {
      drawCylinder(cx, cy, cz, 1, thickness, BLOCK_OAK_LOG, setBlock);
    }
  }

  return { ex: x1, ey: y1, ez: z1 };
}

// ==========================================
// ФУНКЦИЯ-СБОРЩИК ДЕРЕВА
// ==========================================

export function buildTree(
  rx: number,
  ry: number,
  rz: number,
  setBlock: SetBlockFn,
  precomputedTreeData?: ReturnType<typeof getTreeData>,
) {
  if (
    ry - 1 < getWorldConfig().waterLevel ||
    isSandSurface(rx, rz, ry - 1) ||
    isNearBurrowEntrance(rx, rz)
  ) {
    return;
  }
  const treeData = precomputedTreeData ?? getTreeData(rx, rz);

  if (!treeData) return;
  const { type, prng } = treeData;

  if (type >= 1 && type <= 3) {
    const h = Math.floor(prng() * 3) + 4;
    drawCylinder(rx, ry - 2, rz, h + 2, 0.5, BLOCK_OAK_LOG, setBlock);
    drawSmallLeaves(rx, ry + h, rz, prng, setBlock);
  } else if (type >= 4 && type <= 6) {
    const h = Math.floor(prng() * 5) + 8;
    drawCylinder(rx, ry - 2, rz, h + 2, 0.5, BLOCK_OAK_LOG, setBlock);
    const branches = Math.floor(prng() * 3) + 2;
    for (let i = 0; i < branches; i++) {
      const startY = ry + h * 0.5 + prng() * (h * 0.3);
      const end = drawBranch(
        rx,
        startY,
        rz,
        prng() * 4 + 4,
        prng() * 0.8 + 0.5,
        prng() * Math.PI * 2,
        0.5,
        setBlock,
      );
      drawBonsaiLeaves(end.ex, end.ey, end.ez, 3.5, 2.5, setBlock);
    }
    drawBonsaiLeaves(rx, ry + h, rz, 4.5, 3.5, setBlock);
  } else if (type >= 7 && type <= 8) {
    const h = Math.floor(prng() * 11) + 15;
    drawCylinder(rx, ry - 2, rz, h + 2, 1.2, BLOCK_OAK_LOG, setBlock);
    const branches = Math.floor(prng() * 4) + 4;
    for (let i = 0; i < branches; i++) {
      const startY = ry + h * 0.4 + prng() * (h * 0.5);
      const end = drawBranch(
        rx,
        startY,
        rz,
        prng() * 8 + 8,
        prng() * 0.8 + 0.6,
        prng() * Math.PI * 2,
        1.2,
        setBlock,
      );
      drawGiantLeaves(end.ex, end.ey, end.ez, 7.5, 4.5, 4, setBlock);
    }
    drawGiantLeaves(rx, ry + h + 1, rz, 9.0, 6.0, 5, setBlock);
  }
}

function drawYggdrasil(
  rx: number,
  ry: number,
  rz: number,
  prng: () => number,
  setBlock: SetBlockFn,
) {
  const h = Math.floor(prng() * 25) + 40;
  drawCylinder(rx, ry - 4, rz, h + 4, 2.5, BLOCK_OAK_LOG, setBlock);

  const branches = Math.floor(prng() * 5) + 6;
  for (let i = 0; i < branches; i++) {
    const startY = ry + h * 0.3 + prng() * (h * 0.6);
    const length = prng() * 15 + 15;
    const pitch = prng() * 0.9 + 0.5;
    const yaw = prng() * Math.PI * 2;

    const end = drawBranch(rx, startY, rz, length, pitch, yaw, 1.8, setBlock);
    drawGiantLeaves(end.ex, end.ey, end.ez, 11, 6.5, 6, setBlock);

    for (let j = 0; j < 2; j++) {
      const subYaw = yaw + (prng() - 0.5) * 2;
      const subEnd = drawBranch(
        end.ex,
        end.ey,
        end.ez,
        length * 0.5,
        pitch - 0.2,
        subYaw,
        0.8,
        setBlock,
      );
      drawGiantLeaves(subEnd.ex, subEnd.ey, subEnd.ez, 8.5, 5.5, 5, setBlock);
    }
  }
  drawGiantLeaves(rx, ry + h + 2, rz, 14, 8, 6, setBlock);
}

export function buildYggdrasils(
  cellX: number,
  cellZ: number,
  setBlock: SetBlockFn,
) {
  const cfg = getWorldConfig();
  const yggs = getYggdrasilsInCell(cellX, cellZ);

  for (const ygg of yggs) {
    const wy = getSurfaceHeight(ygg.x, ygg.z) + 1;
    if (wy - 1 < cfg.waterLevel) continue;
    if (wy + 84 > cfg.maxY) continue;
    const prng = alea(`${currentWorldSeed}_ygg_shape_${ygg.x}_${ygg.z}`);
    drawYggdrasil(ygg.x, wy, ygg.z, prng, setBlock);
  }
}

export function getNaturalPlantAt(wx: number, wz: number): number {
  const patch = noise2D(wx * 0.06 - 2100, wz * 0.06 + 2100);
  if (patch < -0.15) return BLOCK_AIR;

  let h = seedHash ^ Math.imul(wx, 374761393) ^ Math.imul(wz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const r = ((h ^ (h >>> 16)) >>> 0) / 4294967296;

  if (r < 0.00625) return BLOCK_ROSE;
  if (r < 0.08125) return BLOCK_TALL_GRASS;
  if (r < 0.28125) return BLOCK_SHORT_GRASS;
  return BLOCK_AIR;
}
// ==========================================
// ГЕНЕРАТОР ДИКОГО ТРОСТНИКА У ВОДЫ
// ==========================================
const CANE_CELL_SIZE = 20;
const CANE_CLUSTER_SPREAD = 4;

export interface SugarCaneStalk {
  x: number;
  z: number;
  height: number;
}

const sugarCaneCache = new Map<number, SugarCaneStalk[]>();

function hasShoreWaterNeighbor(wx: number, wz: number, wl: number): boolean {
  return (
    getSurfaceHeight(wx + 1, wz) < wl ||
    getSurfaceHeight(wx - 1, wz) < wl ||
    getSurfaceHeight(wx, wz + 1) < wl ||
    getSurfaceHeight(wx, wz - 1) < wl
  );
}

function getSugarCaneClusterInCell(
  cellX: number,
  cellZ: number,
): SugarCaneStalk[] {
  if (sugarCaneCache.size > 4000) sugarCaneCache.clear();
  const key = pack2DKey(cellX, cellZ);
  const cached = sugarCaneCache.get(key);
  if (cached) return cached;

  const prng = alea(`${currentWorldSeed}_cane_${cellX}_${cellZ}`);
  if (prng() > 0.65) {
    sugarCaneCache.set(key, []);
    return [];
  }

  const wl = getWorldConfig().waterLevel;
  let anchorX = 0;
  let anchorZ = 0;
  let found = false;

  for (let i = 0; i < 24; i++) {
    const cx = cellX * CANE_CELL_SIZE + Math.floor(prng() * CANE_CELL_SIZE);
    const cz = cellZ * CANE_CELL_SIZE + Math.floor(prng() * CANE_CELL_SIZE);
    const sy = getSurfaceHeight(cx, cz);
    if (
      sy === wl &&
      hasShoreWaterNeighbor(cx, cz, wl) &&
      !isGravelSurface(cx, cz, sy)
    ) {
      anchorX = cx;
      anchorZ = cz;
      found = true;
      break;
    }
  }

  if (!found) {
    sugarCaneCache.set(key, []);
    return [];
  }

  const targetCount = 3 + Math.floor(prng() * 3); // от 3 до 5 штук
  const stalks: SugarCaneStalk[] = [
    { x: anchorX, z: anchorZ, height: 2 + Math.floor(prng() * 3) }, // 2..4 блока
  ];
  const used = new Set<number>([pack2DKey(anchorX, anchorZ)]);

  for (let i = 0; i < 40 && stalks.length < targetCount; i++) {
    const dx =
      Math.floor(prng() * (CANE_CLUSTER_SPREAD * 2 + 1)) - CANE_CLUSTER_SPREAD;
    const dz =
      Math.floor(prng() * (CANE_CLUSTER_SPREAD * 2 + 1)) - CANE_CLUSTER_SPREAD;
    const sx = anchorX + dx;
    const sz = anchorZ + dz;
    const sKey = pack2DKey(sx, sz);
    if (used.has(sKey)) continue;

    const sy = getSurfaceHeight(sx, sz);
    if (
      sy === wl &&
      hasShoreWaterNeighbor(sx, sz, wl) &&
      !isGravelSurface(sx, sz, sy)
    ) {
      used.add(sKey);
      stalks.push({ x: sx, z: sz, height: 2 + Math.floor(prng() * 3) });
    }
  }

  const result = stalks.length >= 3 ? stalks : [];
  sugarCaneCache.set(key, result);
  return result;
}

export function getSugarCaneStalksInBounds(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): SugarCaneStalk[] {
  const minCellX = Math.floor((minX - CANE_CLUSTER_SPREAD) / CANE_CELL_SIZE);
  const maxCellX = Math.floor((maxX + CANE_CLUSTER_SPREAD) / CANE_CELL_SIZE);
  const minCellZ = Math.floor((minZ - CANE_CLUSTER_SPREAD) / CANE_CELL_SIZE);
  const maxCellZ = Math.floor((maxZ + CANE_CLUSTER_SPREAD) / CANE_CELL_SIZE);

  const out: SugarCaneStalk[] = [];
  for (let cx = minCellX; cx <= maxCellX; cx++) {
    for (let cz = minCellZ; cz <= maxCellZ; cz++) {
      const cluster = getSugarCaneClusterInCell(cx, cz);
      for (let i = 0; i < cluster.length; i++) {
        const s = cluster[i];
        if (s.x >= minX && s.x <= maxX && s.z >= minZ && s.z <= maxZ) {
          out.push(s);
        }
      }
    }
  }
  return out;
}
// ==========================================
// ГЕНЕРАТОР МАЛЕНЬКИХ ОЗЁР ЛАВЫ (ПОВЕРХНОСТЬ И ПЕЩЕРЫ)
// ==========================================
export interface LavaPoolData {
  cx: number;
  poolY: number;
  cz: number;
  radius: number;
  depth: number;
  isCave: boolean;
}

const LAVA_CELL_SIZE = 64;
const lavaLakeCache = new Map<number, LavaPoolData[]>();

function getLavaPoolsInCell(cellX: number, cellZ: number): LavaPoolData[] {
  if (lavaLakeCache.size > 4000) lavaLakeCache.clear();
  const key = pack2DKey(cellX, cellZ);
  const cached = lavaLakeCache.get(key);
  if (cached) return cached;

  const cfg = getWorldConfig();
  const cellSize = Math.round(LAVA_CELL_SIZE * cfg.landScaleXZ);
  const prng = alea(`${currentWorldSeed}_lava_pool_${cellX}_${cellZ}`);
  const pools: LavaPoolData[] = [];

  // 1. Озеро лавы на поверхности (чуть больше и чаще, но всё равно сильно меньше водных)
  if (prng() < 0.55) {
    const margin = Math.round(10 * cfg.landScaleXZ);
    const span = Math.max(8, cellSize - margin * 2);
    const cx = cellX * cellSize + margin + Math.floor(prng() * span);
    const cz = cellZ * cellSize + margin + Math.floor(prng() * span);
    const sy = getSurfaceHeight(cx, cz);

    if (sy >= cfg.waterLevel + 2 && sy <= cfg.maxY - 6) {
      const r = 3.8 + prng() * 2.4;
      const checkR = Math.ceil(r) + 1;
      const syE = getSurfaceHeight(cx + checkR, cz);
      const syW = getSurfaceHeight(cx - checkR, cz);
      const syS = getSurfaceHeight(cx, cz + checkR);
      const syN = getSurfaceHeight(cx, cz - checkR);
      const minRimY = Math.min(sy, syE, syW, syS, syN);
      const maxRimY = Math.max(sy, syE, syW, syS, syN);

      if (minRimY >= cfg.waterLevel + 2 && maxRimY - minRimY <= 3) {
        pools.push({
          cx,
          poolY: minRimY - 1,
          cz,
          radius: r,
          depth: prng() < 0.65 ? 2 : 1,
          isCave: false,
        });
      }
    }
  }

  // 2. Частые озёра лавы в глубоких пещерах (до 2 кандидатов на ячейку)
  for (let c = 0; c < 2; c++) {
    if (prng() >= 0.85) continue;
    const margin = Math.round(8 * cfg.landScaleXZ);
    const span = Math.max(8, cellSize - margin * 2);
    const cx = cellX * cellSize + margin + Math.floor(prng() * span);
    const cz = cellZ * cellSize + margin + Math.floor(prng() * span);
    const sy = getSurfaceHeight(cx, cz);
    const minPoolY = cfg.minY + 2;
    const maxPoolY = Math.min(sy - 8, cfg.minY + 20);

    if (maxPoolY > minPoolY) {
      const poolY = minPoolY + Math.floor(prng() * (maxPoolY - minPoolY + 1));
      const inCave =
        isCaveAt(cx, poolY + 1, cz, sy) ||
        isCaveAt(cx + 2, poolY + 1, cz, sy) ||
        isCaveAt(cx - 2, poolY + 1, cz, sy) ||
        isCaveAt(cx, poolY + 1, cz + 2, sy) ||
        isCaveAt(cx, poolY + 1, cz - 2, sy) ||
        isCaveAt(cx, poolY + 2, cz, sy);

      if (inCave) {
        pools.push({
          cx,
          poolY,
          cz,
          radius: 3.6 + prng() * 2.6,
          depth: 2,
          isCave: true,
        });
      }
    }
  }

  lavaLakeCache.set(key, pools);
  return pools;
}

export function getLavaPoolsInBounds(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): LavaPoolData[] {
  const cfg = getWorldConfig();
  const cellSize = Math.round(LAVA_CELL_SIZE * cfg.landScaleXZ);
  const pad = 8;
  const minCellX = Math.floor((minX - pad) / cellSize);
  const maxCellX = Math.floor((maxX + pad) / cellSize);
  const minCellZ = Math.floor((minZ - pad) / cellSize);
  const maxCellZ = Math.floor((maxZ + pad) / cellSize);

  const out: LavaPoolData[] = [];
  for (let cx = minCellX; cx <= maxCellX; cx++) {
    for (let cz = minCellZ; cz <= maxCellZ; cz++) {
      const list = getLavaPoolsInCell(cx, cz);
      for (const p of list) {
        const reach = Math.ceil(p.radius * 1.4) + 2;
        if (
          p.cx + reach >= minX &&
          p.cx - reach <= maxX &&
          p.cz + reach >= minZ &&
          p.cz - reach <= maxZ
        ) {
          out.push(p);
        }
      }
    }
  }
  return out;
}

export function getLavaShapeNoise(wx: number, wz: number): number {
  return waterDetailNoise(wx * 0.22 + 910, wz * 0.22 - 910);
}

export function isNearSurfaceLavaPool(wx: number, wz: number): boolean {
  const pools = getLavaPoolsInBounds(wx - 6, wx + 6, wz - 6, wz + 6);
  for (const p of pools) {
    if (p.isCave) continue;
    const dx = wx - p.cx;
    const dz = wz - p.cz;
    const r = p.radius * 1.4 + 2;
    if (dx * dx + dz * dz <= r * r) return true;
  }
  return false;
}

export { BLOCK_LAVA };
