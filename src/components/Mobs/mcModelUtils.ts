import * as THREE from "three";
import { BLOCK_SIZE } from "../../utils/constants";
import { createMobMaterial } from "../../utils/materials";

export const MC_PX = BLOCK_SIZE / 16;

export interface McBoxOptions {
  w: number;
  h: number;
  d: number;
  u: number;
  v: number;
  texW?: number;
  texH?: number;
  inflate?: number;
  fallbackBottom?: boolean;
  offset?: readonly [number, number, number];
  rotateX?: number;
}

export interface MobMaterialPair {
  normal: THREE.MeshBasicMaterial;
  hurt: THREE.MeshBasicMaterial;
}

const sharedMobMats = new Map<string, MobMaterialPair>();

export function getSharedMobMaterials(
  key: string,
  texture: THREE.Texture,
): MobMaterialPair {
  let pair = sharedMobMats.get(key);
  if (!pair) {
    pair = {
      normal: createMobMaterial(texture),
      hurt: createMobMaterial(texture),
    };
    sharedMobMats.set(key, pair);
  }
  return pair;
}

export function updateAllSharedMobMaterialColors(
  skyColor: THREE.Color,
  hurtTint: THREE.Color,
) {
  for (const pair of sharedMobMats.values()) {
    pair.normal.color.copy(skyColor);
    pair.hurt.color.copy(skyColor).multiply(hurtTint);
  }
}

export interface MobVisualHandles {
  root: THREE.Group | null;
  bodyPivot: THREE.Group | null;
  head: THREE.Group | null;
  legs: (THREE.Mesh | null)[];
  bodyMeshes: THREE.Mesh[];
  bodyMats: MobMaterialPair;
  furObjects?: (THREE.Mesh | null)[];
  furMats?: MobMaterialPair;
  isHurt?: boolean;
}

export function createMcBox({
  w,
  h,
  d,
  u,
  v,
  texW = 64,
  texH = 32,
  inflate = 0,
  fallbackBottom = false,
  offset,
  rotateX,
}: McBoxOptions): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(
    (w + inflate * 2) * MC_PX,
    (h + inflate * 2) * MC_PX,
    (d + inflate * 2) * MC_PX,
  );
  const uvAttr = geo.attributes.uv as THREE.BufferAttribute;

  // Порядок граней Three.js BoxGeometry: +X, -X, +Y, -Y, +Z, -Z
  const rects: [number, number, number, number][] = [
    [u, v + d, d, h],
    [u + d + w, v + d, d, h],
    [u + d, v, w, d],
    fallbackBottom ? [u + d, v, w, d] : [u + d + w, v, w, d],
    [u + d, v + d, w, h],
    [u + d + w + d, v + d, w, h],
  ];

  const UV_INSET = 0.12;

  rects.forEach(([px, py, pw, ph], faceIdx) => {
    const u0 = (px + UV_INSET) / texW;
    const u1 = (px + pw - UV_INSET) / texW;
    const v1 = 1 - (py + UV_INSET) / texH;
    const v0 = 1 - (py + ph - UV_INSET) / texH;

    const i = faceIdx * 4;
    uvAttr.setXY(i + 0, u0, v1);
    uvAttr.setXY(i + 1, u1, v1);
    uvAttr.setXY(i + 2, u0, v0);
    uvAttr.setXY(i + 3, u1, v0);
  });
  uvAttr.needsUpdate = true;

  if (rotateX) {
    geo.rotateX(rotateX);
  }
  if (offset) {
    geo.translate(offset[0] * MC_PX, offset[1] * MC_PX, offset[2] * MC_PX);
  }

  // Лёгкое затенение сторон, как у блоков в мире
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(normAttr.count * 3);
  for (let i = 0; i < normAttr.count; i++) {
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    let shade = 0.92;
    if (ny > 0.5) shade = 1.0;
    else if (ny < -0.5) shade = 0.7;
    else if (Math.abs(nx) > 0.5) shade = 0.85;

    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  return geo;
}

export function mergeMcBoxes(
  geos: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalInds = 0;

  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalInds += g.index ? g.index.count : g.attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = new Float32Array(totalVerts * 3);
  const ind = new Uint16Array(totalInds);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geos) {
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const uAttr = g.attributes.uv as THREE.BufferAttribute;
    const cAttr = g.attributes.color as THREE.BufferAttribute;

    pos.set(pAttr.array as Float32Array, vOffset * 3);
    norm.set(nAttr.array as Float32Array, vOffset * 3);
    uv.set(uAttr.array as Float32Array, vOffset * 2);
    col.set(cAttr.array as Float32Array, vOffset * 3);

    if (g.index) {
      const srcInd = g.index.array;
      for (let i = 0; i < srcInd.length; i++) {
        ind[iOffset + i] = srcInd[i] + vOffset;
      }
      iOffset += srcInd.length;
    }

    vOffset += pAttr.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  merged.setAttribute("color", new THREE.BufferAttribute(col, 3));
  merged.setIndex(new THREE.BufferAttribute(ind, 1));
  return merged;
}
