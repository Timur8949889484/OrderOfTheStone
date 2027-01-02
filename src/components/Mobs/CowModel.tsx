import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { cowTexture } from "../../utils/materials";
import {
  createMcBox,
  getSharedMobMaterials,
  MC_PX,
  type MobVisualHandles,
  mergeMcBoxes,
} from "./mcModelUtils";

interface CowModelProps {
  onBindHandles?: (handles: MobVisualHandles | null) => void;
}

let cachedCowGeos: {
  body: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  leg: THREE.BoxGeometry;
} | null = null;

function getCowGeometries() {
  if (cachedCowGeos) return cachedCowGeos;

  const bodyBox = createMcBox({
    w: 12,
    h: 18,
    d: 10,
    u: 18,
    v: 4,
    rotateX: Math.PI / 2,
  });
  // Переворачиваем заднюю грань (до rotateX это -Y), чтобы розовая полоса была снизу у живота
  const bodyUv = bodyBox.attributes.uv as THREE.BufferAttribute;
  const backFace = 3 * 4;
  const vTop = bodyUv.getY(backFace + 0);
  const vBot = bodyUv.getY(backFace + 2);
  bodyUv.setY(backFace + 0, vBot);
  bodyUv.setY(backFace + 1, vBot);
  bodyUv.setY(backFace + 2, vTop);
  bodyUv.setY(backFace + 3, vTop);
  bodyUv.needsUpdate = true;
  const udderBox = createMcBox({
    w: 4,
    h: 4,
    d: 1,
    u: 52,
    v: 0,
    fallbackBottom: true,
    rotateX: Math.PI / 2,
    offset: [0, -5.5, -5.5],
  });

  const headBox = createMcBox({
    w: 8,
    h: 8,
    d: 6,
    u: 0,
    v: 0,
    fallbackBottom: true,
    offset: [0, 0, 3],
  });
  const hornRight = createMcBox({
    w: 1,
    h: 3,
    d: 1,
    u: 22,
    v: 0,
    fallbackBottom: true,
    offset: [-4.5, 3.5, 2.5],
  });
  const hornLeft = createMcBox({
    w: 1,
    h: 3,
    d: 1,
    u: 22,
    v: 0,
    fallbackBottom: true,
    offset: [4.5, 3.5, 2.5],
  });

  cachedCowGeos = {
    body: mergeMcBoxes([bodyBox, udderBox]),
    head: mergeMcBoxes([headBox, hornRight, hornLeft]),
    leg: createMcBox({
      w: 3.9,
      h: 12,
      d: 3.9,
      u: 0,
      v: 16,
      fallbackBottom: true,
      offset: [0, -6, 0],
    }),
  };

  return cachedCowGeos;
}

export function CowModel({ onBindHandles }: CowModelProps) {
  const geos = useMemo(() => getCowGeometries(), []);
  const bodyMats = useMemo(() => getSharedMobMaterials("cow", cowTexture), []);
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
        {/* Туловище с выменем */}
        <mesh
          geometry={geos.body}
          material={material}
          position={[0, 17 * MC_PX, 0]}
        />

        {/* Голова + рога */}
        <group
          ref={headRef}
          position={[0, 20 * MC_PX, 9.5 * MC_PX]}
          rotation-order="YXZ"
        >
          <mesh geometry={geos.head} material={material} />
        </group>

        {/* 4 ноги: [перед-право, перед-лево, зад-право, зад-лево] */}
        <mesh
          ref={(el) => {
            legRefs.current[0] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[-4 * MC_PX, 12 * MC_PX, 7 * MC_PX]}
        />
        <mesh
          ref={(el) => {
            legRefs.current[1] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[4 * MC_PX, 12 * MC_PX, 7 * MC_PX]}
        />
        <mesh
          ref={(el) => {
            legRefs.current[2] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[-4 * MC_PX, 12 * MC_PX, -6 * MC_PX]}
        />
        <mesh
          ref={(el) => {
            legRefs.current[3] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[4 * MC_PX, 12 * MC_PX, -6 * MC_PX]}
        />
      </group>
    </group>
  );
}
