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
  WATER_LEVEL,
  isWaterBlock,
  getWaterSurfaceRatio,
  BLOCK_WATER_FALL,
} from "../../utils/constants";
import { getBlockDef, getBlockLightLevel } from "../../registry/gameRegistry";

const H = BLOCK_SIZE / 2;
const LIGHT_PAD = 12;
const MAX_BASE_CACHE = 32;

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

let cachedSeedKey = "";
const baseTerrainCache = new Map<string, Uint8Array>();

function ensureBuffers(_w: number, _d: number, total3DCells: number) {
  if (cached3DSize < total3DCells) {
    cached3DSize = total3DCells;
    lightMap = new Uint8Array(total3DCells);
    blockLightMap = new Uint8Array(total3DCells);
    queue = new Int32Array(total3DCells * 8);
    blockQueue = new Int32Array(total3DCells * 4);
    blockTypeMap = new Uint8Array(total3DCells);
  } else {
    blockLightMap.fill(0);
    blockTypeMap.fill(0);
  }
}

function getSlotUV(matIdx: number) {
  const col = matIdx % 4;
  const row = Math.floor(matIdx / 4);
  const CELL_U = 0.25;
  const CELL_V = 1 / 7;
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
  waterGeometry?: ChunkBufferData;
}

self.onmessage = (event: MessageEvent) => {
  const { chunkX, chunkZ, chunkSize, seed, modifiedBlocksBuffer, requestId } =
    event.data;

  const activeSeed = seed || "default_seed";
  if (activeSeed !== cachedSeedKey) {
    initTerrainSeed(activeSeed);
    baseTerrainCache.clear();
    cachedSeedKey = activeSeed;
  }

  const W = chunkSize + LIGHT_PAD * 2;
  const D = chunkSize + LIGHT_PAD * 2;
  const MIN_Y = -31;
  const MAX_Y = 128;
  const H_SIZE = MAX_Y - MIN_Y + 1;
  const SLICE = W * D;
  const total3DCells = SLICE * H_SIZE;

  const get3DIndex = (lx: number, ly: number, lz: number) =>
    lx + LIGHT_PAD + (lz + LIGHT_PAD) * W + (ly - MIN_Y) * SLICE;

  ensureBuffers(W, D, total3DCells);

  const cacheKey = `${chunkX},${chunkZ},${chunkSize}`;
  const cachedBase = baseTerrainCache.get(cacheKey);

  if (cachedBase && cachedBase.length === total3DCells) {
    baseTerrainCache.delete(cacheKey);
    baseTerrainCache.set(cacheKey, cachedBase);
    blockTypeMap.set(cachedBase);
  } else {
    // 1. БАЗОВЫЙ ЛАНДШАФТ, ПЕСОК, РУДЫ, НОРЫ И ПЕЩЕРЫ
    const maxL = chunkSize + LIGHT_PAD;
    for (let x = -LIGHT_PAD; x < maxL; x++) {
      for (let z = -LIGHT_PAD; z < maxL; z++) {
        const wX = chunkX * chunkSize + x,
          wZ = chunkZ * chunkSize + z;
        const surfaceY = getSurfaceHeight(wX, wZ),
          dirtBottomY = surfaceY - getDirtDepth(wX, wZ);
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

    if (baseTerrainCache.size >= MAX_BASE_CACHE) {
      const oldestKey = baseTerrainCache.keys().next().value;
      if (oldestKey !== undefined) baseTerrainCache.delete(oldestKey);
    }
    baseTerrainCache.set(cacheKey, blockTypeMap.slice());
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

  // 4. РАСЧЕТ ВЫСОТ, СОЛНЕЧНОГО СВЕТА И БЛОЧНОГО СВЕТА
  let highestSolidY = MIN_Y;
  const maxL = chunkSize + LIGHT_PAD;
  for (let x = -LIGHT_PAD; x < maxL; x++) {
    for (let z = -LIGHT_PAD; z < maxL; z++) {
      let idx = get3DIndex(x, MAX_Y, z);
      for (let y = MAX_Y; y >= MIN_Y; y--, idx -= SLICE) {
        if (blockTypeMap[idx] !== BLOCK_AIR) {
          if (y > highestSolidY) highestSolidY = y;
          break;
        }
      }
    }
  }

  const isTransparentForLight = (bType: number) =>
    bType === BLOCK_AIR ||
    bType === BLOCK_OAK_LEAVES ||
    isTorchBlock(bType) ||
    isWaterBlock(bType);

  let head = 0,
    tail = 0;
  const lightTopY = Math.min(MAX_Y, highestSolidY + 2);

  for (let x = -LIGHT_PAD; x < maxL; x++) {
    for (let z = -LIGHT_PAD; z < maxL; z++) {
      let sunLevel = 15;
      let idx = get3DIndex(x, MAX_Y, z);
      for (let y = MAX_Y; y > lightTopY; y--, idx -= SLICE) {
        lightMap[idx] = 15;
      }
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
    if (ny > MAX_Y) return 15;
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

  const buffer = {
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
  // const WATER_TOP_H = H - BLOCK_SIZE * 0.125;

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
            buffer,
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
            buffer,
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
            const face = FACES[f];
            const nx = x + face.dir[0],
              ny = y + face.dir[1],
              nz = z + face.dir[2];

            let shouldDrawWater = false;
            if (ny > MAX_Y) {
              shouldDrawWater = true;
            } else if (ny >= MIN_Y) {
              const neighborType = blockTypeMap[get3DIndex(nx, ny, nz)];
              if (
                neighborType === BLOCK_AIR ||
                neighborType === BLOCK_OAK_LEAVES ||
                isTorchBlock(neighborType)
              ) {
                shouldDrawWater = true;
              }
            }

            if (shouldDrawWater) {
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
            if (isTransparentForLight(neighborType)) {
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
            const vOffset = buffer.pos.length / 3;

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
              buffer.pos.push(
                posX + face.corners[i][0],
                posY + face.corners[i][1],
                posZ + face.corners[i][2],
              );
              buffer.norm.push(face.dir[0], face.dir[1], face.dir[2]);
              buffer.col.push(r, g, b);
              buffer.light.push(skyIntensity, blockIntensity);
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
      }
    }
  }

  const transferables: Transferable[] = [];
  const payload: ChunkPayload = {
    chunkX,
    chunkZ,
    requestId,
    blockTypeMap: blockTypeMap.slice().buffer,
    geometry: {
      pos: new Float32Array(buffer.pos).buffer,
      norm: new Float32Array(buffer.norm).buffer,
      uv: new Float32Array(buffer.uv).buffer,
      col: new Float32Array(buffer.col).buffer,
      light: new Float32Array(buffer.light).buffer,
      ind: new Uint32Array(buffer.ind).buffer,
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

  if (waterBuffer.pos.length > 0) {
    payload.waterGeometry = {
      pos: new Float32Array(waterBuffer.pos).buffer,
      norm: new Float32Array(waterBuffer.norm).buffer,
      uv: new Float32Array(waterBuffer.uv).buffer,
      col: new Float32Array(waterBuffer.col).buffer,
      light: new Float32Array(waterBuffer.light).buffer,
      ind: new Uint32Array(waterBuffer.ind).buffer,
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
