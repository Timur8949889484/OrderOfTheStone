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
  BLOCK_ROSE,
  BLOCK_SHORT_GRASS,
  BLOCK_TALL_GRASS,
} from "./constants";
import {
  getActiveWorldSize,
  getWorldConfig,
  setActiveWorldSize,
  type WorldSize,
} from "./worldConfig";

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
let coalNoise = createNoise3D();
let ironNoise = createNoise3D();
let goldNoise = createNoise3D();
let diamondNoise = createNoise3D();
const heightCache = new Map<string, number>();

interface LakeData {
  cx: number;
  cz: number;
  radius: number;
  depth: number;
}
const LAKE_CELL_SIZE = 200;
const lakeCache = new Map<string, LakeData | null>();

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
  coalNoise = createNoise3D(alea(`${seed}_coal`));
  ironNoise = createNoise3D(alea(`${seed}_iron`));
  goldNoise = createNoise3D(alea(`${seed}_gold`));
  diamondNoise = createNoise3D(alea(`${seed}_diamond`));

  heightCache.clear();
  lakeCache.clear();
  burrowCache.clear();
  yggCache.clear();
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
  const key = `${cellX}_${cellZ}`;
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
  if (heightCache.size > 40000) {
    heightCache.clear();
  }
  const cacheKey = `${Math.floor(worldX)}_${Math.floor(worldZ)}`;
  if (heightCache.has(cacheKey)) return heightCache.get(cacheKey)!;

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

  heightCache.set(cacheKey, height);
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

export function isCaveAt(
  wx: number,
  wy: number,
  wz: number,
  surfaceY: number,
): boolean {
  const cfg = getWorldConfig();
  const bottomStoneY = cfg.minY;

  if (wy <= bottomStoneY || wy >= surfaceY - 2) return false;
  if (surfaceY < cfg.waterLevel && wy >= surfaceY - 3) return false;

  const sx = wx / cfg.landScaleXZ;
  const sy = wy / cfg.landHeightScale;
  const sz = wz / cfg.landScaleXZ;

  if (wy <= surfaceY - 4) {
    const cavern = cavernNoise(sx * 0.019, sy * 0.028, sz * 0.019);
    if (cavern > 0.53) return true;
  }

  const n1 = caveNoiseA(sx * 0.025, sy * 0.036, sz * 0.025);
  const n1Sq = n1 * n1;
  if (n1Sq >= 0.017) return false;

  const n2 = caveNoiseB(sx * 0.025, sy * 0.036, sz * 0.025);
  return n1Sq + n2 * n2 < 0.017;
}

export function getStoneOrOre(wx: number, wy: number, wz: number): number {
  const diamond = diamondNoise(
    wx * 0.14 + 900,
    wy * 0.14 - 400,
    wz * 0.14 + 900,
  );
  if (diamond > 0.54) return BLOCK_DIAMOND_ORE;

  const gold = goldNoise(wx * 0.14 - 800, wy * 0.14 + 300, wz * 0.14 + 400);
  if (gold > 0.52) return BLOCK_GOLD_ORE;

  const iron = ironNoise(wx * 0.15 - 500, wy * 0.15 + 200, wz * 0.15 - 500);
  if (iron > 0.5) return BLOCK_IRON_ORE;

  const coal = coalNoise(wx * 0.15 + 300, wy * 0.15, wz * 0.15 + 300);
  if (coal > 0.48) return BLOCK_COAL_ORE;

  return BLOCK_STONE;
}

// ==========================================
// ГЕНЕРАТОР ПЕЩЕРНЫХ ВХОДОВ ("НОРЫ")
// ==========================================
const BURROW_CELL_SIZE = 56;
const BURROW_LENGTH = 18;
const BURROW_SLOPE = 0.72;

interface BurrowData {
  sx: number;
  sy: number;
  sz: number;
  dirX: number;
  dirZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const burrowCache = new Map<string, BurrowData | null>();

function getBurrowInCell(cellX: number, cellZ: number): BurrowData | null {
  const key = `${cellX}_${cellZ}`;
  if (burrowCache.has(key)) return burrowCache.get(key)!;

  const prng = alea(`${currentWorldSeed}_burrow_${cellX}_${cellZ}`);

  if (prng() > 0.55) {
    burrowCache.set(key, null);
    return null;
  }

  const sx = cellX * BURROW_CELL_SIZE + Math.floor(prng() * BURROW_CELL_SIZE);
  const sz = cellZ * BURROW_CELL_SIZE + Math.floor(prng() * BURROW_CELL_SIZE);
  const sy = getSurfaceHeight(sx, sz);

  if (sy <= getWorldConfig().waterLevel || isSandSurface(sx, sz, sy)) {
    burrowCache.set(key, null);
    return null;
  }

  const angle = prng() * Math.PI * 2;
  let dirX = Math.cos(angle);
  let dirZ = Math.sin(angle);

  const hAhead = getSurfaceHeight(
    Math.round(sx + dirX * 5),
    Math.round(sz + dirZ * 5),
  );
  const hBehind = getSurfaceHeight(
    Math.round(sx - dirX * 5),
    Math.round(sz - dirZ * 5),
  );
  if (hBehind > hAhead) {
    dirX = -dirX;
    dirZ = -dirZ;
  }

  const ex = sx + dirX * BURROW_LENGTH;
  const ez = sz + dirZ * BURROW_LENGTH;
  const pad = 5;

  const data: BurrowData = {
    sx,
    sy,
    sz,
    dirX,
    dirZ,
    minX: Math.min(sx, ex) - pad,
    maxX: Math.max(sx, ex) + pad,
    minZ: Math.min(sz, ez) - pad,
    maxZ: Math.max(sz, ez) + pad,
  };

  burrowCache.set(key, data);
  return data;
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

      if (proj < -1.5 || proj > BURROW_LENGTH + 2) continue;

      const perp = Math.abs(relX * -b.dirZ + relZ * b.dirX);
      const tNorm = Math.max(0, Math.min(1, proj / BURROW_LENGTH));
      const radius = 2.4 + tNorm * 1.2;

      if (perp > radius) continue;

      const nx = perp / radius;
      const archH = radius * 0.85 * Math.sqrt(Math.max(0, 1 - nx * nx));
      const centerY = b.sy + 0.5 - Math.max(0, proj) * BURROW_SLOPE;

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
const yggCache = new Map<string, { x: number; z: number }[]>();

function getYggdrasilsInCell(
  cellX: number,
  cellZ: number,
): { x: number; z: number }[] {
  const key = `${cellX}_${cellZ}`;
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

export function getTreeData(worldX: number, worldZ: number) {
  if (Math.abs(worldX) % 2 === 1 || Math.abs(worldZ) % 2 === 1) return null;

  const biome = getBiome(worldX, worldZ);
  const treeNoise = noise2D(worldX * 5.13 + 123, worldZ * 5.13 + 456);

  if (biome === "plains") {
    if (treeNoise < 0.995) return null;
  } else {
    if (treeNoise < 0.88) return null;
  }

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
) {
  if (
    ry - 1 < getWorldConfig().waterLevel ||
    isSandSurface(rx, rz, ry - 1) ||
    isNearBurrowEntrance(rx, rz)
  ) {
    return;
  }
  const treeData = getTreeData(rx, rz);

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
