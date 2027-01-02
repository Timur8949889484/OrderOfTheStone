import { BAND_HEIGHT, BLOCK_SIZE } from "../../utils/constants";

const H = BLOCK_SIZE / 2;
// Микроперекрытие граней, чтобы полностью убрать T-junction щели (голубые точки неба в пещерах)
const QUAD_EPS = 0.0012;
const FACE_SHADES = [0.85, 0.85, 1.0, 0.65, 0.75, 0.75] as const;
const LEAF_TINT = [0.45, 0.65, 0.45] as const;

export const SKY_LIGHT_LUT = new Float32Array(16);
export const BLOCK_LIGHT_LUT = new Float32Array(16);
for (let i = 0; i < 16; i++) {
  SKY_LIGHT_LUT[i] = Math.pow(i / 15.0, 1.8);
  BLOCK_LIGHT_LUT[i] = Math.pow(i / 14.0, 0.72);
}

export interface MeshEmitBuffer {
  pos: number[];
  uv: number[];
  col: number[];
  light: number[];
  layer: number[];
  ind: number[];
}

export interface WaterEmitBuffer {
  pos: number[];
  uv: number[];
  col: number[];
  light: number[];
  layer: number[];
  ind: number[];
}

export class GreedyFaceCollector {
  private chunkSize = 0;
  private hSize = 0;
  private grids: Int32Array[] = [];
  private dirtyFlags: Uint8Array[] = [];
  private dirtyLists: Int32Array[] = [];
  private dirtyCounts = new Int32Array(6);

  ensure(chunkSize: number, hSize: number) {
    if (this.chunkSize === chunkSize && this.hSize === hSize) return;

    this.chunkSize = chunkSize;
    this.hSize = hSize;
    const totalPerFace = chunkSize * chunkSize * hSize;

    this.grids = [];
    this.dirtyFlags = [];
    this.dirtyLists = [];

    for (let f = 0; f < 6; f++) {
      const sliceCount = f === 2 || f === 3 ? hSize : chunkSize;
      this.grids.push(new Int32Array(totalPerFace));
      this.dirtyFlags.push(new Uint8Array(sliceCount));
      this.dirtyLists.push(new Int32Array(sliceCount));
      this.dirtyCounts[f] = 0;
    }
  }

  clear() {
    if (this.chunkSize === 0) return;

    for (let f = 0; f < 6; f++) {
      const count = this.dirtyCounts[f];
      if (count === 0) continue;

      const uSize = this.chunkSize;
      const vSize = f === 2 || f === 3 ? this.chunkSize : this.hSize;
      const planeSize = uSize * vSize;
      const grid = this.grids[f];
      const flags = this.dirtyFlags[f];
      const list = this.dirtyLists[f];

      for (let i = 0; i < count; i++) {
        const slice = list[i];
        grid.fill(0, slice * planeSize, (slice + 1) * planeSize);
        flags[slice] = 0;
      }
      this.dirtyCounts[f] = 0;
    }
  }

  addFace(
    face: number,
    x: number,
    y: number,
    z: number,
    minY: number,
    chunkSize: number,
    hSize: number,
    matIdx: number,
    skyL: number,
    blockL: number,
    tintIdx: number,
  ) {
    let slice: number;
    let u: number;
    let v: number;
    let uSize: number;
    let vSize: number;

    if (face < 2) {
      slice = x;
      u = z;
      v = y - minY;
      uSize = chunkSize;
      vSize = hSize;
    } else if (face < 4) {
      slice = y - minY;
      u = x;
      v = z;
      uSize = chunkSize;
      vSize = chunkSize;
    } else {
      slice = z;
      u = x;
      v = y - minY;
      uSize = chunkSize;
      vSize = hSize;
    }

    const flags = this.dirtyFlags[face];
    if (flags[slice] === 0) {
      flags[slice] = 1;
      this.dirtyLists[face][this.dirtyCounts[face]++] = slice;
    }

    const planeSize = uSize * vSize;
    // +1 чтобы 0 всегда означал пустую/уже объединённую клетку
    const key = ((matIdx << 9) | (skyL << 5) | (blockL << 1) | tintIdx) + 1;
    this.grids[face][slice * planeSize + u + v * uSize] = key;
  }

  flushBands(
    outBands: (MeshEmitBuffer | undefined)[],
    chunkX: number,
    chunkZ: number,
    minY: number,
    chunkSize: number,
    hSize: number,
    hasBlockLight: boolean,
  ) {
    const baseX = chunkX * chunkSize;
    const baseZ = chunkZ * chunkSize;
    const ox = (lx: number) => (baseX + lx) * BLOCK_SIZE - H;
    const oy = (gy: number) => (gy - 1) * BLOCK_SIZE;
    const oz = (lz: number) => (baseZ + lz) * BLOCK_SIZE - H;

    for (let f = 0; f < 6; f++) {
      const count = this.dirtyCounts[f];
      if (count === 0) continue;

      const shade = FACE_SHADES[f];
      const uSize = chunkSize;
      const vSize = f === 2 || f === 3 ? chunkSize : hSize;
      const planeSize = uSize * vSize;
      const grid = this.grids[f];
      const flags = this.dirtyFlags[f];
      const list = this.dirtyLists[f];

      for (let sIdx = 0; sIdx < count; sIdx++) {
        const slice = list[sIdx];
        flags[slice] = 0;
        const baseOff = slice * planeSize;

        for (let v = 0; v < vSize; v++) {
          const vBase = baseOff + v * uSize;
          let u = 0;
          while (u < uSize) {
            const key = grid[vBase + u];
            if (key === 0) {
              u++;
              continue;
            }

            // 1. Расширяем прямоугольник по ширине (u)
            let w = 1;
            while (u + w < uSize && grid[vBase + u + w] === key) {
              w++;
            }

            // 2. Расширяем прямоугольник по высоте (v), не пересекая границу полосы BAND_HEIGHT
            const isVertFace = f !== 2 && f !== 3;
            const maxHInBand = isVertFace
              ? BAND_HEIGHT - (v % BAND_HEIGHT)
              : vSize;
            let h = 1;
            let canGrow = true;
            while (h < maxHInBand && v + h < vSize && canGrow) {
              const rowOffset = baseOff + (v + h) * uSize;
              for (let k = 0; k < w; k++) {
                if (grid[rowOffset + u + k] !== key) {
                  canGrow = false;
                  break;
                }
              }
              if (canGrow) h++;
            }

            // 3. Очищаем использованную область (сетка снова чистая для следующего чанка)
            for (let dv = 0; dv < h; dv++) {
              const rowOffset = baseOff + (v + dv) * uSize;
              for (let du = 0; du < w; du++) {
                grid[rowOffset + u + du] = 0;
              }
            }

            const raw = key - 1;
            const tintIdx = raw & 1;
            const blockL = (raw >> 1) & 0xf;
            const skyL = (raw >> 5) & 0xf;
            const matIdx = raw >> 9;

            const skyIntensity = SKY_LIGHT_LUT[skyL];
            const blockIntensity = hasBlockLight ? BLOCK_LIGHT_LUT[blockL] : 0;

            const r = tintIdx === 1 ? shade * LEAF_TINT[0] : shade;
            const g = tintIdx === 1 ? shade * LEAF_TINT[1] : shade;
            const b = tintIdx === 1 ? shade * LEAF_TINT[2] : shade;

            const band = Math.floor((isVertFace ? v : slice) / BAND_HEIGHT);
            let out = outBands[band];
            if (!out) {
              out = {
                pos: [],
                uv: [],
                col: [],
                light: [],
                layer: [],
                ind: [],
              };
              outBands[band] = out;
            }
            const vOffset = out.pos.length / 3;

            if (f === 0) {
              const x1 = ox(slice + 1);
              const y0 = oy(minY + v) - QUAD_EPS;
              const y1 = oy(minY + v + h) + QUAD_EPS;
              const z0 = oz(u) - QUAD_EPS;
              const z1 = oz(u + w) + QUAD_EPS;
              out.pos.push(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1);
            } else if (f === 1) {
              const x0 = ox(slice);
              const y0 = oy(minY + v) - QUAD_EPS;
              const y1 = oy(minY + v + h) + QUAD_EPS;
              const z0 = oz(u) - QUAD_EPS;
              const z1 = oz(u + w) + QUAD_EPS;
              out.pos.push(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0);
            } else if (f === 2) {
              const x0 = ox(u) - QUAD_EPS;
              const x1 = ox(u + w) + QUAD_EPS;
              const y1 = oy(minY + slice + 1);
              const z0 = oz(v) - QUAD_EPS;
              const z1 = oz(v + h) + QUAD_EPS;
              out.pos.push(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0);
            } else if (f === 3) {
              const x0 = ox(u) - QUAD_EPS;
              const x1 = ox(u + w) + QUAD_EPS;
              const y0 = oy(minY + slice);
              const z0 = oz(v) - QUAD_EPS;
              const z1 = oz(v + h) + QUAD_EPS;
              out.pos.push(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1);
            } else if (f === 4) {
              const x0 = ox(u) - QUAD_EPS;
              const x1 = ox(u + w) + QUAD_EPS;
              const y0 = oy(minY + v) - QUAD_EPS;
              const y1 = oy(minY + v + h) + QUAD_EPS;
              const z1 = oz(slice + 1);
              out.pos.push(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1);
            } else {
              const x0 = ox(u) - QUAD_EPS;
              const x1 = ox(u + w) + QUAD_EPS;
              const y0 = oy(minY + v) - QUAD_EPS;
              const y1 = oy(minY + v + h) + QUAD_EPS;
              const z0 = oz(slice);
              out.pos.push(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0);
            }

            out.uv.push(0, 0, w, 0, w, h, 0, h);
            out.col.push(r, g, b, r, g, b, r, g, b, r, g, b);
            out.light.push(
              skyIntensity,
              blockIntensity,
              skyIntensity,
              blockIntensity,
              skyIntensity,
              blockIntensity,
              skyIntensity,
              blockIntensity,
            );
            out.layer.push(matIdx, matIdx, matIdx, matIdx);
            out.ind.push(
              vOffset,
              vOffset + 1,
              vOffset + 2,
              vOffset,
              vOffset + 2,
              vOffset + 3,
            );

            u += w;
          }
        }
      }

      this.dirtyCounts[f] = 0;
    }
  }
}

export class GreedyWaterTopCollector {
  private slices = new Map<
    number,
    { gy: number; worldY: number; grid: Int32Array }
  >();

  clear() {
    this.slices.clear();
  }

  addTopFace(
    x: number,
    gy: number,
    z: number,
    worldY: number,
    chunkSize: number,
    skyL: number,
    blockL: number,
    isFlow: number,
  ) {
    const yKey = Math.round(worldY * 1000) + 1000000;
    const sKey = (gy + 128) * 2000000 + yKey;
    let entry = this.slices.get(sKey);
    if (!entry) {
      entry = { gy, worldY, grid: new Int32Array(chunkSize * chunkSize) };
      this.slices.set(sKey, entry);
    }
    entry.grid[x + z * chunkSize] = ((isFlow << 8) | (skyL << 4) | blockL) + 1;
  }

  flush(
    out: WaterEmitBuffer,
    chunkX: number,
    chunkZ: number,
    chunkSize: number,
    hasBlockLight: boolean,
  ) {
    if (this.slices.size === 0) return;

    const baseX = chunkX * chunkSize;
    const baseZ = chunkZ * chunkSize;
    const ox = (lx: number) => (baseX + lx) * BLOCK_SIZE - H;
    const oz = (lz: number) => (baseZ + lz) * BLOCK_SIZE - H;
    const shade = 1.0;

    for (const { worldY, grid } of this.slices.values()) {
      for (let z = 0; z < chunkSize; z++) {
        let x = 0;
        while (x < chunkSize) {
          const key = grid[x + z * chunkSize];
          if (key === 0) {
            x++;
            continue;
          }

          let w = 1;
          while (x + w < chunkSize && grid[x + w + z * chunkSize] === key) {
            w++;
          }

          let h = 1;
          let canGrow = true;
          while (z + h < chunkSize && canGrow) {
            const rowOffset = (z + h) * chunkSize;
            for (let k = 0; k < w; k++) {
              if (grid[x + k + rowOffset] !== key) {
                canGrow = false;
                break;
              }
            }
            if (canGrow) h++;
          }

          for (let dz = 0; dz < h; dz++) {
            const rowOffset = (z + dz) * chunkSize;
            for (let dx = 0; dx < w; dx++) {
              grid[x + dx + rowOffset] = 0;
            }
          }

          const raw = key - 1;
          const blockL = raw & 0xf;
          const skyL = (raw >> 4) & 0xf;
          const isFlow = (raw >> 8) & 1;
          const skyIntensity = SKY_LIGHT_LUT[skyL];
          const blockIntensity = hasBlockLight ? BLOCK_LIGHT_LUT[blockL] : 0;

          const x0 = ox(x);
          const x1 = ox(x + w);
          const z0 = oz(z);
          const z1 = oz(z + h);
          const vOffset = out.pos.length / 3;

          out.pos.push(
            x0,
            worldY,
            z1,
            x1,
            worldY,
            z1,
            x1,
            worldY,
            z0,
            x0,
            worldY,
            z0,
          );
          out.uv.push(0, 0, w, 0, w, h, 0, h);
          out.col.push(
            shade,
            shade,
            shade,
            shade,
            shade,
            shade,
            shade,
            shade,
            shade,
            shade,
            shade,
            shade,
          );
          out.light.push(
            skyIntensity,
            blockIntensity,
            skyIntensity,
            blockIntensity,
            skyIntensity,
            blockIntensity,
            skyIntensity,
            blockIntensity,
          );
          out.layer.push(isFlow, isFlow, isFlow, isFlow);
          out.ind.push(
            vOffset,
            vOffset + 1,
            vOffset + 2,
            vOffset,
            vOffset + 2,
            vOffset + 3,
          );

          x += w;
        }
      }
    }
  }
}
