/// <reference lib="webworker" />
import {
  getSurfaceHeight,
  getDirtDepth,
  initTerrainSeed,
  buildTree,
  getTreeData,
  buildYggdrasils,
  isSandSurface,
  isCaveAt,
  getStoneOrOre,
  getBurrowYRange,
  getNaturalPlantAt,
} from "../../utils/terrain";
import {
  BLOCK_SIZE,
  BLOCK_AIR,
  BLOCK_GRASS,
  BLOCK_DIRT,
  BLOCK_STONE,
  BLOCK_OAK_LOG,
  BLOCK_OAK_LEAVES,
  BLOCK_SAND,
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
} from "../../utils/constants";
import { getBlockDef, getBlockLightLevel } from "../../registry/gameRegistry";
import {
  getWorldConfig,
  setActiveWorldSize,
  type WorldSize,
} from "../../utils/worldConfig";

const H = BLOCK_SIZE / 2;
const LIGHT_PAD = 12;
const MAX_BASE_CACHE = 128;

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
  blockTypeMap: Uint8Array;

interface CachedBaseTerrain {
  blocks: Uint8Array;
  maxY: number;
}

let cachedSeedKey = "";
let cachedWorldSize: WorldSize = "medium";
const baseTerrainCache = new Map<string, CachedBaseTerrain>();

function ensureBuffers(_w: number, _d: number, total3DCells: number) {
  if (cached3DSize < total3DCells) {
    cached3DSize = total3DCells;
    lightMap = new Uint8Array(total3DCells);
    blockLightMap = new Uint8Array(total3DCells);
    queue = new Int32Array(total3DCells * 8);
    blockQueue = new Int32Array(total3DCells * 4);
    blockTypeMap = new Uint8Array(total3DCells);
  } else {
    blockLightMap.fill(0, 0, total3DCells);
    blockTypeMap.fill(0, 0, total3DCells);
  }
}

function getSlotUV(matIdx: number) {
  const col = matIdx % 4;
  const row = Math.floor(matIdx / 4);
  const CELL_U = 0.25;
  const CELL_V = 1 / 11;
  const PAD_U = CELL_U * 0.25;
  const PAD_V = CELL_V * 0.25;
  const INSET_UV = 0.0005;

  return {
    uvU_left: col * CELL_U + PAD_U + INSET_UV,
    uvU_right: (col + 1) * CELL_U - PAD_U - INSET_UV,
    uvV_bottom: 1.0 - (row + 1) * CELL_V + PAD_V + INSET_UV,
    uvV_top: 1.0 - row * CELL_V - PAD_V - INSET_UV,
  };
}

function pushTorchBox(
  buffer: {
    pos: number[];
    norm: number[];
    uv: number[];
    col: number[];
    light: number[];
    ind: number[];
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
    const { uvU_left, uvU_right, uvV_bottom, uvV_top } = getSlotUV(matIdx);
    const vOffset = buffer.pos.length / 3;

    let nx = face.dir[0];
    let ny = face.dir[1];
    const nz = face.dir[2];
    if (isWall) {
      const tnx = nx * cosT + ny * sinT;
      const tny = -nx * sinT + ny * cosT;
      nx = tnx;
      ny = tny;
    }
    const rnx = nx * yawCos + nz * yawSin;
    const rnz = -nx * yawSin + nz * yawCos;

    const shade = face.shade;

    for (let i = 0; i < 4; i++) {
      const c = face.corners[i];
      const [wx, wy, wz] = transformPoint(c[0], c[1], c[2]);
      buffer.pos.push(wx, wy, wz);
      buffer.norm.push(rnx, ny, rnz);
      buffer.col.push(shade, shade, shade);
      buffer.light.push(skyL, blockL);
      const uvX = UVS[i][0] === 0 ? uvU_left : uvU_right;
      const uvY = UVS[i][1] === 0 ? uvV_bottom : uvV_top;
      buffer.uv.push(uvX, uvY);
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

function pushDoubleQuad(
  buffer: {
    pos: number[];
    norm: number[];
    uv: number[];
    col: number[];
    light: number[];
    ind: number[];
  },
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number],
  norm: [number, number, number],
  matIdx: number,
  skyL: number,
  blockL: number,
  r = 0.95,
  g = 0.95,
  b = 0.95,
) {
  const { uvU_left, uvU_right, uvV_bottom, uvV_top } = getSlotUV(matIdx);

  // Лицевая сторона
  let vOffset = buffer.pos.length / 3;
  buffer.pos.push(...p0, ...p1, ...p2, ...p3);
  buffer.norm.push(...norm, ...norm, ...norm, ...norm);
  buffer.col.push(r, g, b, r, g, b, r, g, b, r, g, b);
  buffer.light.push(skyL, blockL, skyL, blockL, skyL, blockL, skyL, blockL);
  buffer.uv.push(
    uvU_left,
    uvV_bottom,
    uvU_right,
    uvV_bottom,
    uvU_right,
    uvV_top,
    uvU_left,
    uvV_top,
  );
  buffer.ind.push(
    vOffset,
    vOffset + 1,
    vOffset + 2,
    vOffset,
    vOffset + 2,
    vOffset + 3,
  );

  // Обратная сторона
  vOffset = buffer.pos.length / 3;
  buffer.pos.push(...p1, ...p0, ...p3, ...p2);
  buffer.norm.push(
    -norm[0],
    -norm[1],
    -norm[2],
    -norm[0],
    -norm[1],
    -norm[2],
    -norm[0],
    -norm[1],
    -norm[2],
    -norm[0],
    -norm[1],
    -norm[2],
  );
  buffer.col.push(r, g, b, r, g, b, r, g, b, r, g, b);
  buffer.light.push(skyL, blockL, skyL, blockL, skyL, blockL, skyL, blockL);
  buffer.uv.push(
    uvU_right,
    uvV_bottom,
    uvU_left,
    uvV_bottom,
    uvU_left,
    uvV_top,
    uvU_right,
    uvV_top,
  );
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
    norm: number[];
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
  const { uvU_left, uvU_right, uvV_bottom, uvV_top } = getSlotUV(matIdx);
  const uSpan = uvU_right - uvU_left;

  for (let f = 0; f < 6; f++) {
    if (skipFaces[f]) continue;
    const face = UNIT_FACES[f];
    const vOffset = buffer.pos.length / 3;
    const shade = face.shade;

    let fU0: number;
    let fU1: number;
    if (f === 0 || f === 1) {
      fU0 = uvU_left + ((z0 + H) / BLOCK_SIZE) * uSpan;
      fU1 = uvU_left + ((z1 + H) / BLOCK_SIZE) * uSpan;
    } else if (f === 4 || f === 5) {
      fU0 = uvU_left + ((x0 + H) / BLOCK_SIZE) * uSpan;
      fU1 = uvU_left + ((x1 + H) / BLOCK_SIZE) * uSpan;
    } else {
      fU0 = uvU_left;
      fU1 = uvU_left + uSpan * 0.125;
    }

    for (let i = 0; i < 4; i++) {
      const c = face.corners[i];
      const wx = posX + x0 + (x1 - x0) * c[0];
      const wy = posY + y0 + (y1 - y0) * c[1];
      const wz = posZ + z0 + (z1 - z0) * c[2];
      buffer.pos.push(wx, wy, wz);
      buffer.norm.push(face.dir[0], face.dir[1], face.dir[2]);
      buffer.col.push(shade, shade, shade);
      buffer.light.push(skyL, blockL);
      const uvX = UVS[i][0] === 0 ? fU0 : fU1;
      const uvY = UVS[i][1] === 0 ? uvV_bottom : uvV_top;
      buffer.uv.push(uvX, uvY);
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
  norm: ArrayBuffer;
  uv: ArrayBuffer;
  col: ArrayBuffer;
  light: ArrayBuffer;
  ind: ArrayBuffer;
}

interface ChunkPayload {
  chunkX: number;
  chunkZ: number;
  requestId?: number;
  blockTypeMap: ArrayBuffer;
  geometry: ChunkBufferData;
  cutoutGeometry?: ChunkBufferData;
  waterGeometry?: ChunkBufferData;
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
  } = event.data;

  const activeSeed = seed || "default_seed";
  const activeSize = setActiveWorldSize(worldSize as WorldSize | undefined);
  if (activeSeed !== cachedSeedKey || activeSize !== cachedWorldSize) {
    initTerrainSeed(activeSeed, activeSize);
    baseTerrainCache.clear();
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

  const cacheKey = `${chunkX},${chunkZ},${chunkSize}`;
  const cachedBase = baseTerrainCache.get(cacheKey);
  let highestSolidY = MIN_Y;

  if (cachedBase && cachedBase.blocks.length === total3DCells) {
    baseTerrainCache.delete(cacheKey);
    baseTerrainCache.set(cacheKey, cachedBase);
    blockTypeMap.set(cachedBase.blocks);
    highestSolidY = cachedBase.maxY;
  } else {
    // 1. БАЗОВЫЙ ЛАНДШАФТ, ПЕСОК, РУДЫ, НОРЫ И ПЕЩЕРЫ
    const maxL = chunkSize + LIGHT_PAD;
    for (let x = -LIGHT_PAD; x < maxL; x++) {
      for (let z = -LIGHT_PAD; z < maxL; z++) {
        const wX = chunkX * chunkSize + x,
          wZ = chunkZ * chunkSize + z;
        const surfaceY = getSurfaceHeight(wX, wZ),
          dirtBottomY = surfaceY - getDirtDepth(wX, wZ);
        if (surfaceY > highestSolidY) highestSolidY = surfaceY;
        const isSandy = isSandSurface(wX, wZ, surfaceY);
        const burrowRange = getBurrowYRange(wX, wZ);
        const isInsideChunk =
          x >= 0 && x < chunkSize && z >= 0 && z < chunkSize;

        let idx3d = get3DIndex(x, MIN_Y, z);
        for (let y = MIN_Y; y <= surfaceY; y++, idx3d += SLICE) {
          if (y > MAX_Y) break;

          if (
            y > MIN_Y &&
            ((burrowRange && y >= burrowRange.minY && y <= burrowRange.maxY) ||
              isCaveAt(wX, y, wZ, surfaceY))
          ) {
            blockTypeMap[idx3d] = BLOCK_AIR;
            continue;
          }

          if (isSandy && y >= surfaceY - 2) {
            blockTypeMap[idx3d] = BLOCK_SAND;
          } else if (y === surfaceY && surfaceY >= WATER_LEVEL) {
            blockTypeMap[idx3d] = BLOCK_GRASS;
          } else if (y >= dirtBottomY) {
            blockTypeMap[idx3d] = BLOCK_DIRT;
          } else {
            blockTypeMap[idx3d] = isInsideChunk
              ? getStoneOrOre(wX, y, wZ)
              : BLOCK_STONE;
          }
        }
        if (surfaceY < WATER_LEVEL) {
          if (WATER_LEVEL > highestSolidY) highestSolidY = WATER_LEVEL;
          let waterIdx = get3DIndex(x, surfaceY + 1, z);
          for (let y = surfaceY + 1; y <= WATER_LEVEL; y++, waterIdx += SLICE) {
            if (y >= MIN_Y && y <= MAX_Y) {
              blockTypeMap[waterIdx] = BLOCK_WATER;
            }
          }
        }
      }
    }

    // 2. ДЕРЕВЬЯ
    const setBlock = (wx: number, wy: number, wz: number, type: number) => {
      const lx = wx - chunkX * chunkSize,
        lz = wz - chunkZ * chunkSize;
      if (
        lx >= -LIGHT_PAD &&
        lx < chunkSize + LIGHT_PAD &&
        lz >= -LIGHT_PAD &&
        lz < chunkSize + LIGHT_PAD &&
        wy >= MIN_Y &&
        wy <= MAX_Y
      ) {
        if (wy > highestSolidY) highestSolidY = wy;
        const idx3d = get3DIndex(lx, wy, lz);
        if (type === BLOCK_OAK_LOG || blockTypeMap[idx3d] === BLOCK_AIR)
          blockTypeMap[idx3d] = type;
      }
    };

    const NORMAL_RADIUS = 28;
    for (let x = -NORMAL_RADIUS; x < chunkSize + NORMAL_RADIUS; x++) {
      const wX = chunkX * chunkSize + x;
      if (Math.abs(wX) % 2 === 1) continue;
      for (let z = -NORMAL_RADIUS; z < chunkSize + NORMAL_RADIUS; z++) {
        const wZ = chunkZ * chunkSize + z;
        if (Math.abs(wZ) % 2 === 1) continue;
        if (!getTreeData(wX, wZ)) continue;
        buildTree(wX, getSurfaceHeight(wX, wZ) + 1, wZ, setBlock);
      }
    }

    const YGG_RADIUS = 65;
    const minCellX = Math.floor((chunkX * chunkSize - YGG_RADIUS) / 100);
    const maxCellX = Math.floor(
      (chunkX * chunkSize + chunkSize + YGG_RADIUS) / 100,
    );
    const minCellZ = Math.floor((chunkZ * chunkSize - YGG_RADIUS) / 100);
    const maxCellZ = Math.floor(
      (chunkZ * chunkSize + chunkSize + YGG_RADIUS) / 100,
    );

    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cz = minCellZ; cz <= maxCellZ; cz++)
        buildYggdrasils(cx, cz, setBlock);
    }

    // 2.5. ТРАВА И РОЗЫ НА ПОВЕРХНОСТИ
    for (let x = 0; x < chunkSize; x++) {
      for (let z = 0; z < chunkSize; z++) {
        const wX = chunkX * chunkSize + x;
        const wZ = chunkZ * chunkSize + z;
        const surfaceY = getSurfaceHeight(wX, wZ);
        const aboveY = surfaceY + 1;
        if (aboveY > MAX_Y) continue;

        const surfIdx = get3DIndex(x, surfaceY, z);
        if (blockTypeMap[surfIdx] !== BLOCK_GRASS) continue;

        const aboveIdx = get3DIndex(x, aboveY, z);
        if (blockTypeMap[aboveIdx] !== BLOCK_AIR) continue;

        const plant = getNaturalPlantAt(wX, wZ);
        if (plant !== BLOCK_AIR) {
          blockTypeMap[aboveIdx] = plant;
          if (aboveY > highestSolidY) highestSolidY = aboveY;
        }
      }
    }

    if (baseTerrainCache.size >= MAX_BASE_CACHE) {
      const oldestKey = baseTerrainCache.keys().next().value;
      if (oldestKey !== undefined) baseTerrainCache.delete(oldestKey);
    }

    baseTerrainCache.set(cacheKey, {
      blocks: blockTypeMap.slice(),
      maxY: Math.min(MAX_Y, highestSolidY),
    });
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
        if (lightLvl > 0 && bTail + 4 <= blockQueue.length) {
          blockLightMap[idx3d] = lightLvl;
          blockQueue[bTail++] = lx;
          blockQueue[bTail++] = by;
          blockQueue[bTail++] = lz;
          blockQueue[bTail++] = lightLvl;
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
    isGlassBlock(bType);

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
          if (tail + 4 <= queue.length) {
            queue[tail++] = x;
            queue[tail++] = y;
            queue[tail++] = z;
            queue[tail++] = l;
          }
        }
      }
    }
  }

  const dirs = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1];

  // BFS: Солнечный свет
  while (head < tail) {
    const x = queue[head++],
      y = queue[head++],
      z = queue[head++],
      l = queue[head++];
    if (l <= 1 || l < lightMap[get3DIndex(x, y, z)]) continue;
    for (let i = 0; i < 18; i += 3) {
      const nx = x + dirs[i],
        ny = y + dirs[i + 1],
        nz = z + dirs[i + 2];
      if (
        nx < -LIGHT_PAD ||
        nx >= maxL ||
        nz < -LIGHT_PAD ||
        nz >= maxL ||
        ny < MIN_Y ||
        ny > lightTopY
      )
        continue;
      const nIdx = get3DIndex(nx, ny, nz);
      const nType = blockTypeMap[nIdx];
      if (isTransparentForLight(nType)) {
        const drop = isWaterBlock(nType) ? 2 : 1;
        const nextLight = l - drop;
        if (nextLight > lightMap[nIdx]) {
          lightMap[nIdx] = nextLight;
          if (tail + 4 <= queue.length) {
            queue[tail++] = nx;
            queue[tail++] = ny;
            queue[tail++] = nz;
            queue[tail++] = nextLight;
          }
        }
      }
    }
  }

  // BFS: Блочный свет (от факелов)
  const hasBlockLight = bTail > 0;
  while (bHead < bTail) {
    const x = blockQueue[bHead++],
      y = blockQueue[bHead++],
      z = blockQueue[bHead++],
      l = blockQueue[bHead++];
    if (l <= 1) continue;
    for (let i = 0; i < 18; i += 3) {
      const nx = x + dirs[i],
        ny = y + dirs[i + 1],
        nz = z + dirs[i + 2];
      if (
        nx < -LIGHT_PAD ||
        nx >= maxL ||
        nz < -LIGHT_PAD ||
        nz >= maxL ||
        ny < MIN_Y ||
        ny > MAX_Y
      )
        continue;
      const nIdx = get3DIndex(nx, ny, nz);
      const nType = blockTypeMap[nIdx];
      if (isTransparentForLight(nType)) {
        const drop = isWaterBlock(nType) ? 2 : 1;
        const nextLight = l - drop;
        if (nextLight > blockLightMap[nIdx]) {
          blockLightMap[nIdx] = nextLight;
          if (bTail + 4 <= blockQueue.length) {
            blockQueue[bTail++] = nx;
            blockQueue[bTail++] = ny;
            blockQueue[bTail++] = nz;
            blockQueue[bTail++] = nextLight;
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
  const buffer = {
    pos: [] as number[],
    norm: [] as number[],
    uv: [] as number[],
    col: [] as number[],
    light: [] as number[],
    ind: [] as number[],
  };

  const cutoutBuffer = {
    pos: [] as number[],
    norm: [] as number[],
    uv: [] as number[],
    col: [] as number[],
    light: [] as number[],
    ind: [] as number[],
  };

  const waterBuffer = {
    pos: [] as number[],
    norm: [] as number[],
    uv: [] as number[],
    col: [] as number[],
    light: [] as number[],
    ind: [] as number[],
  };

  // 5. ГЕНЕРАЦИЯ МЕШЕЙ
  for (let x = 0; x < chunkSize; x++) {
    for (let z = 0; z < chunkSize; z++) {
      for (let y = MIN_Y; y <= highestSolidY; y++) {
        const bType = blockTypeMap[get3DIndex(x, y, z)];
        if (bType === BLOCK_AIR) continue;

        const posX = (chunkX * chunkSize + x) * BLOCK_SIZE;
        const posY = (y - 0.5) * BLOCK_SIZE;
        const posZ = (chunkZ * chunkSize + z) * BLOCK_SIZE;

        // 3D-модель факела: снизу дерево (14/15), сверху огонь (13)
        if (isTorchBlock(bType)) {
          const selfSky = Math.pow(getSkyLight(x, y, z) / 15.0, 1.8);
          pushTorchBox(
            cutoutBuffer,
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
            cutoutBuffer,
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
                isPlantBlock(neighborType)
              ) {
                visibleFaceMask |= 1 << f;
              }
            }
          }

          if (visibleFaceMask === 0) continue;

          const selfAbove =
            y < MAX_Y ? blockTypeMap[get3DIndex(x, y + 1, z)] : BLOCK_AIR;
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

          for (let f = 0; f < 6; f++) {
            if ((visibleFaceMask & (1 << f)) === 0) continue;

            const face = FACES[f];
            const nx = x + face.dir[0],
              ny = y + face.dir[1],
              nz = z + face.dir[2];

            const vOffset = waterBuffer.pos.length / 3;
            const skyLevel = Math.max(
              getSkyLight(nx, ny, nz),
              getSkyLight(x, y, z),
            );
            const blockLevel = hasBlockLight
              ? Math.max(getBlockLight(nx, ny, nz), getBlockLight(x, y, z))
              : 0;
            const skyIntensity = Math.pow(skyLevel / 15.0, 1.8);
            const blockIntensity = hasBlockLight
              ? Math.pow(blockLevel / 14.0, 0.72)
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
              waterBuffer.pos.push(posX + c[0], posY + cy, posZ + c[2]);
              waterBuffer.norm.push(face.dir[0], face.dir[1], face.dir[2]);
              waterBuffer.col.push(shade, shade, shade);
              waterBuffer.light.push(skyIntensity, blockIntensity);
              waterBuffer.uv.push(UVS[i][0], UVS[i][1]);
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

        const def = getBlockDef(bType);
        if (!def || !def.atlasSlots) continue;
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
            bType === BLOCK_SHORT_GRASS
              ? yBot + BLOCK_SIZE * 0.95
              : bType === BLOCK_TALL_GRASS
                ? yBot + BLOCK_SIZE * 1.25
                : yBot + BLOCK_SIZE * 0.9;
          const rCol = def.tint ? def.tint[0] : 0.95;
          const gCol = def.tint ? def.tint[1] : 0.95;
          const bCol = def.tint ? def.tint[2] : 0.95;

          pushDoubleQuad(
            cutoutBuffer,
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
          pushDoubleQuad(
            cutoutBuffer,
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

          pushDoubleQuad(
            cutoutBuffer,
            [posX - off, yBot, posZ - r],
            [posX - off, yBot, posZ + r],
            [posX - off, yTop, posZ + r],
            [posX - off, yTop, posZ - r],
            [1, 0, 0],
            matTop,
            selfSky,
            selfBlock,
          );
          pushDoubleQuad(
            cutoutBuffer,
            [posX + off, yBot, posZ - r],
            [posX + off, yBot, posZ + r],
            [posX + off, yTop, posZ + r],
            [posX + off, yTop, posZ - r],
            [1, 0, 0],
            matTop,
            selfSky,
            selfBlock,
          );
          pushDoubleQuad(
            cutoutBuffer,
            [posX - r, yBot, posZ - off],
            [posX + r, yBot, posZ - off],
            [posX + r, yTop, posZ - off],
            [posX - r, yTop, posZ - off],
            [0, 0, 1],
            matTop,
            selfSky,
            selfBlock,
          );
          pushDoubleQuad(
            cutoutBuffer,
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
            nb !== BLOCK_AIR &&
            !isWaterBlock(nb) &&
            !isTorchBlock(nb) &&
            !isPlantBlock(nb);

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

          const hideTop =
            blockTypeMap[get3DIndex(x, y + 1, z)] === BLOCK_GLASS_PANE;
          const hideBot =
            blockTypeMap[get3DIndex(x, y - 1, z)] === BLOCK_GLASS_PANE;

          // Центральный столбик
          pushPaneBox(
            cutoutBuffer,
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
              cutoutBuffer,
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
              cutoutBuffer,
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
              cutoutBuffer,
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
              cutoutBuffer,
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

        const faceTarget =
          bType === BLOCK_OAK_LEAVES || bType === BLOCK_GLASS
            ? cutoutBuffer
            : buffer;

        const selfExposedLeaf =
          bType === BLOCK_OAK_LEAVES ? isExposedLeaf(x, y, z) : false;

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.dir[0],
            ny = y + face.dir[1],
            nz = z + face.dir[2];

          let shouldDraw = false;

          if (ny > MAX_Y) {
            shouldDraw = true;
          } else if (ny >= MIN_Y) {
            const neighborType = blockTypeMap[get3DIndex(nx, ny, nz)];
            if (
              bType === BLOCK_OAK_LEAVES &&
              neighborType === BLOCK_OAK_LEAVES
            ) {
              // Рисуем прозрачные грани внешнего слоя и 1 слой под ним,
              // а глубокое ядро больших крон отсекаем
              if (selfExposedLeaf || isExposedLeaf(nx, ny, nz)) {
                shouldDraw = true;
              }
            } else if (
              isTransparentForLight(neighborType) &&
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
            const vOffset = faceTarget.pos.length / 3;

            const skyIntensity = Math.pow(getSkyLight(nx, ny, nz) / 15.0, 1.8);
            const blockIntensity = hasBlockLight
              ? Math.pow(getBlockLight(nx, ny, nz) / 14.0, 0.72)
              : 0;

            let r = face.shade;
            let g = face.shade;
            let b = face.shade;

            if (def.tint) {
              r *= def.tint[0];
              g *= def.tint[1];
              b *= def.tint[2];
            }

            const { uvU_left, uvU_right, uvV_bottom, uvV_top } =
              getSlotUV(matIdx);

            for (let i = 0; i < 4; i++) {
              faceTarget.pos.push(
                posX + face.corners[i][0],
                posY + face.corners[i][1],
                posZ + face.corners[i][2],
              );
              faceTarget.norm.push(face.dir[0], face.dir[1], face.dir[2]);
              faceTarget.col.push(r, g, b);
              faceTarget.light.push(skyIntensity, blockIntensity);
              const uvX = UVS[i][0] === 0 ? uvU_left : uvU_right;
              const uvY = UVS[i][1] === 0 ? uvV_bottom : uvV_top;
              faceTarget.uv.push(uvX, uvY);
            }
            faceTarget.ind.push(
              vOffset,
              vOffset + 1,
              vOffset + 2,
              vOffset,
              vOffset + 2,
              vOffset + 3,
            );
          }
        }
      }
    }
  }

  // Упаковываем только внутреннюю часть чанка 10x10xH_SIZE (в 11.5x меньше памяти и трафика)
  const INNER_SLICE = chunkSize * chunkSize;
  const compactBlockMap = new Uint8Array(INNER_SLICE * H_SIZE);
  for (let y = 0; y < H_SIZE; y++) {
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

  const opaqueVertexCount = buffer.pos.length / 3;
  const opaqueIndArray =
    opaqueVertexCount <= 65535
      ? new Uint16Array(buffer.ind)
      : new Uint32Array(buffer.ind);

  const transferables: Transferable[] = [];
  const payload: ChunkPayload = {
    chunkX,
    chunkZ,
    requestId,
    blockTypeMap: compactBlockMap.buffer,
    geometry: {
      pos: new Float32Array(buffer.pos).buffer,
      norm: new Float32Array(buffer.norm).buffer,
      uv: new Float32Array(buffer.uv).buffer,
      col: new Float32Array(buffer.col).buffer,
      light: new Float32Array(buffer.light).buffer,
      ind: opaqueIndArray.buffer,
    },
  };

  transferables.push(
    payload.blockTypeMap,
    payload.geometry.pos,
    payload.geometry.norm,
    payload.geometry.uv,
    payload.geometry.col,
    payload.geometry.light,
    payload.geometry.ind,
  );

  if (cutoutBuffer.pos.length > 0) {
    const cutoutVertexCount = cutoutBuffer.pos.length / 3;
    const cutoutIndArray =
      cutoutVertexCount <= 65535
        ? new Uint16Array(cutoutBuffer.ind)
        : new Uint32Array(cutoutBuffer.ind);

    payload.cutoutGeometry = {
      pos: new Float32Array(cutoutBuffer.pos).buffer,
      norm: new Float32Array(cutoutBuffer.norm).buffer,
      uv: new Float32Array(cutoutBuffer.uv).buffer,
      col: new Float32Array(cutoutBuffer.col).buffer,
      light: new Float32Array(cutoutBuffer.light).buffer,
      ind: cutoutIndArray.buffer,
    };
    transferables.push(
      payload.cutoutGeometry.pos,
      payload.cutoutGeometry.norm,
      payload.cutoutGeometry.uv,
      payload.cutoutGeometry.col,
      payload.cutoutGeometry.light,
      payload.cutoutGeometry.ind,
    );
  }

  if (waterBuffer.pos.length > 0) {
    const waterVertexCount = waterBuffer.pos.length / 3;
    const waterIndArray =
      waterVertexCount <= 65535
        ? new Uint16Array(waterBuffer.ind)
        : new Uint32Array(waterBuffer.ind);

    payload.waterGeometry = {
      pos: new Float32Array(waterBuffer.pos).buffer,
      norm: new Float32Array(waterBuffer.norm).buffer,
      uv: new Float32Array(waterBuffer.uv).buffer,
      col: new Float32Array(waterBuffer.col).buffer,
      light: new Float32Array(waterBuffer.light).buffer,
      ind: waterIndArray.buffer,
    };
    transferables.push(
      payload.waterGeometry.pos,
      payload.waterGeometry.norm,
      payload.waterGeometry.uv,
      payload.waterGeometry.col,
      payload.waterGeometry.light,
      payload.waterGeometry.ind,
    );
  }

  self.postMessage(payload, transferables);
};
