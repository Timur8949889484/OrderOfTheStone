import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BLOCK_SIZE,
  getBedOtherHalfOffset,
  getBedState,
  isBedBlock,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
  type DoorFacing,
} from "../../utils/constants";
import { blockStore } from "../../store/blockStore";
import { getGlobalBlock } from "../../store/chunkStore";
import {
  bedTexture,
  createMobMaterial,
  customFogUniforms,
} from "../../utils/materials";
import { getWorldConfig } from "../../utils/worldConfig";

interface BedManagerProps {
  isGenerating: boolean;
}

interface PlacedBed {
  key: string;
  footX: number;
  y: number;
  footZ: number;
  facing: DoorFacing;
}

const P = BLOCK_SIZE / 16;
const TEX_SIZE = 64;
const UV_INSET = 0.08;
const SKY_LIGHT_LUT = Array.from({ length: 16 }, (_, i) =>
  Math.pow(i / 15.0, 1.8),
);

function setFaceUv(
  uvAttr: THREE.BufferAttribute,
  faceIdx: number,
  u0p: number,
  v0p: number,
  wp: number,
  hp: number,
  mode: "normal" | "flipV" | "sideLeft" | "sideRight" = "normal",
) {
  const u0 = (u0p + UV_INSET) / TEX_SIZE;
  const u1 = (u0p + wp - UV_INSET) / TEX_SIZE;
  const v1 = 1 - (v0p + UV_INSET) / TEX_SIZE;
  const v0 = 1 - (v0p + hp - UV_INSET) / TEX_SIZE;
  const i = faceIdx * 4;

  if (mode === "flipV") {
    uvAttr.setXY(i + 0, u0, v0);
    uvAttr.setXY(i + 1, u1, v0);
    uvAttr.setXY(i + 2, u0, v1);
    uvAttr.setXY(i + 3, u1, v1);
  } else if (mode === "sideLeft") {
    // -X грань: u1 сверху (+Y), u0 снизу (-Y), v0 сзади (-Z), v1 спереди (+Z)
    uvAttr.setXY(i + 0, u1, v0);
    uvAttr.setXY(i + 1, u1, v1);
    uvAttr.setXY(i + 2, u0, v0);
    uvAttr.setXY(i + 3, u0, v1);
  } else if (mode === "sideRight") {
    // +X грань: u0 сверху (+Y), u1 снизу (-Y), v1 спереди (+Z), v0 сзади (-Z)
    uvAttr.setXY(i + 0, u0, v1);
    uvAttr.setXY(i + 1, u0, v0);
    uvAttr.setXY(i + 2, u1, v1);
    uvAttr.setXY(i + 3, u1, v0);
  } else {
    uvAttr.setXY(i + 0, u0, v1);
    uvAttr.setXY(i + 1, u1, v1);
    uvAttr.setXY(i + 2, u0, v0);
    uvAttr.setXY(i + 3, u1, v0);
  }
}

function addShadeColors(geo: THREE.BufferGeometry) {
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(norm.count * 3);
  for (let i = 0; i < norm.count; i++) {
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    let shade = 0.9;
    if (ny > 0.5) shade = 1.0;
    else if (ny < -0.5) shade = 0.72;
    else if (Math.abs(nx) > 0.5) shade = 0.85;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

function mergeGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vTotal = 0;
  let iTotal = 0;
  for (const g of geos) {
    vTotal += g.attributes.position.count;
    iTotal += g.index!.count;
  }
  const pos = new Float32Array(vTotal * 3);
  const norm = new Float32Array(vTotal * 3);
  const uv = new Float32Array(vTotal * 2);
  const col = new Float32Array(vTotal * 3);
  const ind = new Uint16Array(iTotal);
  let vo = 0;
  let io = 0;
  for (const g of geos) {
    pos.set((g.attributes.position as THREE.BufferAttribute).array, vo * 3);
    norm.set((g.attributes.normal as THREE.BufferAttribute).array, vo * 3);
    uv.set((g.attributes.uv as THREE.BufferAttribute).array, vo * 2);
    col.set((g.attributes.color as THREE.BufferAttribute).array, vo * 3);
    const src = g.index!.array;
    for (let i = 0; i < src.length; i++) ind[io + i] = src[i] + vo;
    vo += g.attributes.position.count;
    io += src.length;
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

let cachedBedGeo: THREE.BufferGeometry | null = null;

function getBedGeometry(): THREE.BufferGeometry {
  if (cachedBedGeo) return cachedBedGeo;

  // Изножье центрировано в (0, 0, 0), изголовье смещено на +BLOCK_SIZE по Z
  const foot = new THREE.BoxGeometry(16 * P, 6 * P, 16 * P);
  foot.translate(0, 6 * P, 0);
  const fUv = foot.attributes.uv as THREE.BufferAttribute;
  setFaceUv(fUv, 0, 22, 28, 6, 16, "sideRight"); // +X
  setFaceUv(fUv, 1, 0, 28, 6, 16, "sideLeft"); // -X
  setFaceUv(fUv, 2, 6, 28, 16, 16, "flipV"); // +Y одеяло
  setFaceUv(fUv, 3, 28, 28, 16, 16, "normal"); // -Y доски
  setFaceUv(fUv, 4, 28, 28, 16, 6, "normal"); // +Z скрытый стык
  setFaceUv(fUv, 5, 22, 22, 16, 5.5, "flipV"); // -Z торец изножья (красное сверху, дерево снизу)
  fUv.needsUpdate = true;
  addShadeColors(foot);

  const head = new THREE.BoxGeometry(16 * P, 6 * P, 16 * P);
  head.translate(0, 6 * P, 16 * P);
  const hUv = head.attributes.uv as THREE.BufferAttribute;
  setFaceUv(hUv, 0, 22, 6, 6, 16, "sideRight"); // +X
  setFaceUv(hUv, 1, 0, 6, 6, 16, "sideLeft"); // -X
  setFaceUv(hUv, 2, 6, 6, 16, 16, "flipV"); // +Y подушка (+Z) + одеяло (-Z)
  setFaceUv(hUv, 3, 28, 6, 16, 16, "normal"); // -Y доски
  setFaceUv(hUv, 4, 6, 0, 16, 6, "flipV"); // +Z изголовье
  setFaceUv(hUv, 5, 28, 6, 16, 6, "normal"); // -Z скрытый стык
  hUv.needsUpdate = true;
  addShadeColors(head);

  const makeLeg = (x: number, z: number, u: number, v: number) => {
    const leg = new THREE.BoxGeometry(3 * P, 3 * P, 3 * P);
    leg.translate(x, 1.5 * P, z);
    const uv = leg.attributes.uv as THREE.BufferAttribute;
    setFaceUv(uv, 0, u, v + 3, 3, 3);
    setFaceUv(uv, 1, u + 6, v + 3, 3, 3);
    setFaceUv(uv, 2, u + 3, v, 3, 3);
    setFaceUv(uv, 3, u + 6, v, 3, 3);
    setFaceUv(uv, 4, u + 3, v + 3, 3, 3);
    setFaceUv(uv, 5, u + 9, v + 3, 3, 3);
    uv.needsUpdate = true;
    addShadeColors(leg);
    return leg;
  };

  cachedBedGeo = mergeGeos([
    foot,
    head,
    makeLeg(-6.5 * P, -6.5 * P, 50, 6),
    makeLeg(6.5 * P, -6.5 * P, 50, 18),
    makeLeg(-6.5 * P, 22.5 * P, 50, 0),
    makeLeg(6.5 * P, 22.5 * P, 50, 12),
  ]);
  return cachedBedGeo;
}

function facingToRotY(facing: DoorFacing): number {
  if (facing === 0) return 0; // +Z
  if (facing === 1) return Math.PI; // -Z
  if (facing === 2) return -Math.PI / 2; // -X
  return Math.PI / 2; // +X
}

function estimateBedLight(bed: PlacedBed): number {
  const { maxY } = getWorldConfig();
  const [ox, oz] = getBedOtherHalfOffset({ facing: bed.facing, isHead: false });
  const cells = [
    [bed.footX, bed.footZ],
    [bed.footX + ox, bed.footZ + oz],
  ];
  let best = 6;
  for (const [cx, cz] of cells) {
    let openAbove = true;
    for (let yy = bed.y + 1; yy <= maxY; yy++) {
      const b = getGlobalBlock(cx, yy, cz);
      if (b === -1) break;
      if (b !== 0 && !isWaterBlock(b) && !isTorchBlock(b) && !isPlantBlock(b)) {
        openAbove = false;
        break;
      }
    }
    if (openAbove) return SKY_LIGHT_LUT[14];
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      let sideOpen = true;
      for (let yy = bed.y; yy <= maxY; yy++) {
        const b = getGlobalBlock(cx + dx, yy, cz + dz);
        if (b === -1) break;
        if (
          b !== 0 &&
          !isWaterBlock(b) &&
          !isTorchBlock(b) &&
          !isPlantBlock(b)
        ) {
          sideOpen = false;
          break;
        }
      }
      if (sideOpen) best = Math.max(best, 12);
    }
  }
  return SKY_LIGHT_LUT[best];
}

function collectBeds(): PlacedBed[] {
  const buf = blockStore.getBlocksBuffer();
  const beds: PlacedBed[] = [];
  for (let i = 0; i < buf.length; i += 4) {
    const x = buf[i];
    const y = buf[i + 1];
    const z = buf[i + 2];
    const type = buf[i + 3];
    if (!isBedBlock(type)) continue;
    const st = getBedState(type);
    if (!st || st.isHead) continue; // рендерим пару один раз от изножья
    beds.push({
      key: `${x},${y},${z}`,
      footX: x,
      y,
      footZ: z,
      facing: st.facing,
    });
  }
  return beds;
}

function BedMesh({ bed }: { bed: PlacedBed }) {
  const geo = useMemo(() => getBedGeometry(), []);
  const mat = useMemo(() => createMobMaterial(bedTexture), []);
  const lightRef = useRef(SKY_LIGHT_LUT[14]);

  useEffect(() => {
    lightRef.current = estimateBedLight(bed);
    return () => {
      mat.dispose();
    };
  }, [bed, mat]);

  useFrame(() => {
    mat.color
      .copy(customFogUniforms.skyLightColor.value)
      .multiplyScalar(Math.max(0.28, lightRef.current));
  });

  return (
    <mesh
      geometry={geo}
      material={mat}
      position={[
        bed.footX * BLOCK_SIZE,
        (bed.y - 1) * BLOCK_SIZE,
        bed.footZ * BLOCK_SIZE,
      ]}
      rotation={[0, facingToRotY(bed.facing), 0]}
    />
  );
}

export function BedManager({ isGenerating }: BedManagerProps) {
  const [beds, setBeds] = useState<PlacedBed[]>([]);
  const [prevGenerating, setPrevGenerating] = useState(isGenerating);

  if (isGenerating !== prevGenerating) {
    setPrevGenerating(isGenerating);
    if (!isGenerating) setBeds([]);
  }

  useEffect(() => {
    if (!isGenerating) return;
    let lastVersion = -1;
    const sync = () => {
      if (blockStore.version === lastVersion) return;
      lastVersion = blockStore.version;
      setBeds(collectBeds());
    };
    sync();
    const unsub = blockStore.subscribe(() => {
      sync();
    });
    return () => {
      unsub();
    };
  }, [isGenerating]);

  return (
    <group>
      {beds.map((bed) => (
        <BedMesh key={bed.key} bed={bed} />
      ))}
    </group>
  );
}
