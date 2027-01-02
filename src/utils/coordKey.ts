// Упаковка координат в точные целые числа JS (до 2^53) без создания строк.
// Поддерживает большой мир (10000x10000, y: -61..256) с большим запасом.

const BLOCK_X_BIAS = 1024;
const BLOCK_Z_BIAS = 1024;
const BLOCK_Y_BIAS = 128;
const BLOCK_XZ_STRIDE = 16384; // диапазон x и z: [-1024 .. 15359]
const BLOCK_Y_STRIDE = BLOCK_XZ_STRIDE * BLOCK_XZ_STRIDE; // 268_435_456

const CHUNK_BIAS = 32768;
const CHUNK_STRIDE = 65536;

const KEY2D_BIAS = 524288;
const KEY2D_STRIDE = 1048576;

export function packBlockKey(x: number, y: number, z: number): number {
  return (
    (y + BLOCK_Y_BIAS) * BLOCK_Y_STRIDE +
    (z + BLOCK_Z_BIAS) * BLOCK_XZ_STRIDE +
    (x + BLOCK_X_BIAS)
  );
}

export function unpackBlockX(key: number): number {
  return (key % BLOCK_XZ_STRIDE) - BLOCK_X_BIAS;
}

export function unpackBlockZ(key: number): number {
  return (Math.floor(key / BLOCK_XZ_STRIDE) % BLOCK_XZ_STRIDE) - BLOCK_Z_BIAS;
}

export function unpackBlockY(key: number): number {
  return Math.floor(key / BLOCK_Y_STRIDE) - BLOCK_Y_BIAS;
}

export function packChunkKey(cx: number, cz: number): number {
  return (cx + CHUNK_BIAS) * CHUNK_STRIDE + (cz + CHUNK_BIAS);
}

export function pack2DKey(x: number, z: number): number {
  return (x + KEY2D_BIAS) * KEY2D_STRIDE + (z + KEY2D_BIAS);
}

// Симметричный 15-битный индекс пары граней (0..5) для Cave Culling:
// 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
export function getFacePairBit(a: number, b: number): number {
  const lo = a < b ? a : b;
  const hi = a < b ? b : a;
  const base = lo === 0 ? 0 : lo === 1 ? 5 : lo === 2 ? 9 : lo === 3 ? 12 : 14;
  return 1 << (base + (hi - lo - 1));
}
