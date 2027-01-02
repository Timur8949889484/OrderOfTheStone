import * as THREE from "three";
import { IS_MOBILE } from "./constants";
export const ARRAY_TILE_SIZE = 32;
export const ARRAY_LAYER_COUNT = 72;

const LAYER_BYTES = ARRAY_TILE_SIZE * ARRAY_TILE_SIZE * 4;
const arrayData = new Uint8Array(LAYER_BYTES * ARRAY_LAYER_COUNT);

const tileCanvas = document.createElement("canvas");
tileCanvas.width = ARRAY_TILE_SIZE;
tileCanvas.height = ARRAY_TILE_SIZE;
const tileCtx = tileCanvas.getContext("2d", { willReadFrequently: true })!;
tileCtx.imageSmoothingEnabled = false;

export const atlasArrayTexture = new THREE.DataArrayTexture(
  arrayData,
  ARRAY_TILE_SIZE,
  ARRAY_TILE_SIZE,
  ARRAY_LAYER_COUNT,
);
atlasArrayTexture.format = THREE.RGBAFormat;
atlasArrayTexture.type = THREE.UnsignedByteType;
atlasArrayTexture.colorSpace = THREE.SRGBColorSpace;
atlasArrayTexture.magFilter = THREE.NearestFilter;
atlasArrayTexture.minFilter = THREE.LinearMipmapLinearFilter;
atlasArrayTexture.anisotropy = IS_MOBILE ? 2 : 4;
atlasArrayTexture.generateMipmaps = true;
atlasArrayTexture.wrapS = THREE.RepeatWrapping;
atlasArrayTexture.wrapT = THREE.RepeatWrapping;
atlasArrayTexture.unpackAlignment = 4;
atlasArrayTexture.needsUpdate = true;

export function writeArrayTextureLayer(
  layerIdx: number,
  source: HTMLImageElement | HTMLCanvasElement,
  sx = 0,
  sy = 0,
  sw?: number,
  sh?: number,
) {
  if (layerIdx < 0 || layerIdx >= ARRAY_LAYER_COUNT) return;

  const srcW =
    sw ??
    (source instanceof HTMLImageElement
      ? source.naturalWidth || source.width
      : source.width);
  const srcH =
    sh ??
    (source instanceof HTMLImageElement
      ? source.naturalHeight || source.height
      : source.height);
  if (!srcW || !srcH) return;

  tileCtx.clearRect(0, 0, ARRAY_TILE_SIZE, ARRAY_TILE_SIZE);
  tileCtx.imageSmoothingEnabled = false;
  tileCtx.drawImage(
    source,
    sx,
    sy,
    srcW,
    srcH,
    0,
    0,
    ARRAY_TILE_SIZE,
    ARRAY_TILE_SIZE,
  );

  const pixels = tileCtx.getImageData(
    0,
    0,
    ARRAY_TILE_SIZE,
    ARRAY_TILE_SIZE,
  ).data;
  const layerOffset = layerIdx * LAYER_BYTES;
  const rowBytes = ARRAY_TILE_SIZE * 4;

  // Переворачиваем строки по Y (DataArrayTexture не использует flipY)
  for (let y = 0; y < ARRAY_TILE_SIZE; y++) {
    const srcRow = (ARRAY_TILE_SIZE - 1 - y) * rowBytes;
    const dstRow = layerOffset + y * rowBytes;
    arrayData.set(pixels.subarray(srcRow, srcRow + rowBytes), dstRow);
  }
}

export function commitArrayTexture() {
  atlasArrayTexture.needsUpdate = true;
}
