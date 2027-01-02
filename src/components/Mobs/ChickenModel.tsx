import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { chickenTexture } from "../../utils/materials";
import {
  createMcBox,
  getSharedMobMaterials,
  MC_PX,
  type MobVisualHandles,
  mergeMcBoxes,
} from "./mcModelUtils";

interface ChickenModelProps {
  onBindHandles?: (handles: MobVisualHandles | null) => void;
}

let cachedChickenGeos: {
  body: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  leg: THREE.BufferGeometry;
} | null = null;

function createChickenLegGeometry(): THREE.BufferGeometry {
  const stem = new THREE.BoxGeometry(1 * MC_PX, 5 * MC_PX, 1 * MC_PX);
  const foot = new THREE.BoxGeometry(3 * MC_PX, 0.25 * MC_PX, 3 * MC_PX);

  // Окрашиваем ножку и лапку прямо в цвета текстуры курицы (без лишних прозрачных прямоугольников)
  const applySolidShade = (
    geo: THREE.BoxGeometry,
    baseHex: string,
    upperHex?: string,
  ) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const norm = geo.attributes.normal as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const baseCol = new THREE.Color(baseHex);
    const upperCol = upperHex ? new THREE.Color(upperHex) : baseCol;

    for (let i = 0; i < pos.count; i++) {
      const ny = norm.getY(i);
      const nx = norm.getX(i);
      const py = pos.getY(i);
      let shade = 0.92;
      if (ny > 0.5) shade = 1.0;
      else if (ny < -0.5) shade = 0.72;
      else if (Math.abs(nx) > 0.5) shade = 0.85;

      const c = upperHex && py > 0.2 * MC_PX ? upperCol : baseCol;
      colors[i * 3] = c.r * shade;
      colors[i * 3 + 1] = c.g * shade;
      colors[i * 3 + 2] = c.b * shade;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  };

  // Сэмплим прозрачный пиксель для UVs, чтобы не наложить белый цвет — используем жёлтый оттенок через vertexColors
  const fixUv = (geo: THREE.BoxGeometry, px: number, py: number) => {
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const u = (px + 0.5) / 64;
    const v = 1 - (py + 0.5) / 32;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
  };

  // (1, 5) — чистый белый пиксель головы, чтобы vertexColor дал ровный жёлтый цвет лапок
  fixUv(stem, 1, 5);
  fixUv(foot, 1, 5);
  applySolidShade(stem, "#f2cf66", "#d9b85b");
  applySolidShade(foot, "#f2cf66");

  stem.translate(0, -2.5 * MC_PX, 0);
  foot.translate(0, -4.875 * MC_PX, 1.0 * MC_PX);

  return mergeMcBoxes([stem, foot]);
}

function getChickenGeometries() {
  if (cachedChickenGeos) return cachedChickenGeos;

  const bodyBox = createMcBox({
    w: 6,
    h: 8,
    d: 6,
    u: 0,
    v: 9,
    rotateX: Math.PI / 2,
  });
  const wingRight = createMcBox({
    w: 1,
    h: 4,
    d: 6,
    u: 24,
    v: 13,
    offset: [-3.5, 1, 0],
  });
  const wingLeft = createMcBox({
    w: 1,
    h: 4,
    d: 6,
    u: 24,
    v: 13,
    offset: [3.5, 1, 0],
  });

  const headBox = createMcBox({
    w: 4,
    h: 6,
    d: 3,
    u: 0,
    v: 0,
    fallbackBottom: true,
    offset: [0, 3, 0.5],
  });
  const beakBox = createMcBox({
    w: 4,
    h: 2,
    d: 2,
    u: 14,
    v: 0,
    fallbackBottom: true,
    offset: [0, 3, 3],
  });
  const wattleBox = createMcBox({
    w: 2,
    h: 2,
    d: 2,
    u: 14,
    v: 4,
    fallbackBottom: true,
    offset: [0, 1, 2],
  });

  cachedChickenGeos = {
    body: mergeMcBoxes([bodyBox, wingRight, wingLeft]),
    head: mergeMcBoxes([headBox, beakBox, wattleBox]),
    leg: createChickenLegGeometry(),
  };

  return cachedChickenGeos;
}

export function ChickenModel({ onBindHandles }: ChickenModelProps) {
  const geos = useMemo(() => getChickenGeometries(), []);
  const bodyMats = useMemo(
    () => getSharedMobMaterials("chicken", chickenTexture),
    [],
  );
  const material = bodyMats.normal;

  const rootRef = useRef<THREE.Group>(null);
  const bodyPivotRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const legRefs = useRef<(THREE.Mesh | null)[]>([null, null, null, null]);

  useEffect(() => {
    const bodyMeshes: THREE.Mesh[] = [];
    rootRef.current?.traverse((obj) => {
      if (obj instanceof THREE.Mesh) bodyMeshes.push(obj);
    });
    onBindHandles?.({
      root: rootRef.current,
      bodyPivot: bodyPivotRef.current,
      head: headRef.current,
      legs: legRefs.current,
      bodyMeshes,
      bodyMats,
    });

    return () => {
      onBindHandles?.(null);
    };
  }, [bodyMats, onBindHandles]);
  return (
    <group ref={rootRef} rotation-order="YXZ">
      <group ref={bodyPivotRef}>
        {/* Туловище с крылышками */}
        <mesh
          geometry={geos.body}
          material={material}
          position={[0, 8 * MC_PX, 0]}
        />

        {/* Голова + клюв + красная бородка */}
        <group
          ref={headRef}
          position={[0, 9 * MC_PX, 4 * MC_PX]}
          rotation-order="YXZ"
        >
          <mesh geometry={geos.head} material={material} />
        </group>

        {/* 2 ножки (привязаны к слотам 0 и 1, чтобы шагали в противофазе) */}
        <mesh
          ref={(el) => {
            legRefs.current[0] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[-1.5 * MC_PX, 5 * MC_PX, 1 * MC_PX]}
        />
        <mesh
          ref={(el) => {
            legRefs.current[1] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[1.5 * MC_PX, 5 * MC_PX, 1 * MC_PX]}
        />
      </group>
    </group>
  );
}
