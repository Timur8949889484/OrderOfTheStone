import * as THREE from "three";
import { BLOCK_SIZE } from "../../utils/constants";

export const MC_PX = BLOCK_SIZE / 16;

export interface McBoxOptions {
  w: number;
  h: number;
  d: number;
  u: number;
  v: number;
  texW?: number;
  texH?: number;
  fallbackBottom?: boolean;
  offset?: readonly [number, number, number];
  rotateX?: number;
}

export interface MobVisualHandles {
  root: THREE.Group | null;
  bodyPivot: THREE.Group | null;
  head: THREE.Group | null;
  legs: (THREE.Mesh | null)[];
  material: THREE.MeshBasicMaterial;
}

export function createMcBox({
  w,
  h,
  d,
  u,
  v,
  texW = 64,
  texH = 32,
  fallbackBottom = false,
  offset,
  rotateX,
}: McBoxOptions): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w * MC_PX, h * MC_PX, d * MC_PX);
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
