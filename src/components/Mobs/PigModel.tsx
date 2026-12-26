import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { createMobMaterial, pigTexture } from "../../utils/materials";
import { createMcBox, MC_PX, type MobVisualHandles } from "./mcModelUtils";

interface PigModelProps {
  onBindHandles?: (handles: MobVisualHandles | null) => void;
}

let cachedPigGeos: {
  body: THREE.BoxGeometry;
  head: THREE.BoxGeometry;
  snout: THREE.BoxGeometry;
  leg: THREE.BoxGeometry;
} | null = null;

function getPigGeometries() {
  if (cachedPigGeos) return cachedPigGeos;

  cachedPigGeos = {
    body: createMcBox({
      w: 10,
      h: 16,
      d: 8,
      u: 28,
      v: 8,
      rotateX: Math.PI / 2,
    }),
    head: createMcBox({
      w: 8,
      h: 8,
      d: 8,
      u: 0,
      v: 0,
      fallbackBottom: true,
      offset: [0, 0, 4],
    }),
    snout: createMcBox({
      w: 4,
      h: 3,
      d: 1,
      u: 16,
      v: 16,
      fallbackBottom: true,
    }),
    leg: createMcBox({
      w: 3.9,
      h: 6,
      d: 3.9,
      u: 0,
      v: 16,
      fallbackBottom: true,
      offset: [0, -3, 0],
    }),
  };

  return cachedPigGeos;
}

export function PigModel({ onBindHandles }: PigModelProps) {
  const geos = useMemo(() => getPigGeometries(), []);
  const material = useMemo(() => createMobMaterial(pigTexture), []);

  const rootRef = useRef<THREE.Group>(null);
  const bodyPivotRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const legRefs = useRef<(THREE.Mesh | null)[]>([null, null, null, null]);

  useEffect(() => {
    onBindHandles?.({
      root: rootRef.current,
      bodyPivot: bodyPivotRef.current,
      head: headRef.current,
      legs: legRefs.current,
      material,
    });

    return () => {
      onBindHandles?.(null);
      material.dispose();
    };
  }, [material, onBindHandles]);

  return (
    <group ref={rootRef} rotation-order="YXZ">
      <group ref={bodyPivotRef}>
        {/* Туловище с хвостиком сзади */}
        <mesh
          geometry={geos.body}
          material={material}
          position={[0, 10 * MC_PX, 0]}
        />

        {/* Голова + пятачок */}
        <group
          ref={headRef}
          position={[0, 12 * MC_PX, 6 * MC_PX]}
          rotation-order="YXZ"
        >
          <mesh geometry={geos.head} material={material} />
          <mesh
            geometry={geos.snout}
            material={material}
            position={[0, -1.5 * MC_PX, 8.51 * MC_PX]}
          />
        </group>

        {/* 4 ноги: [перед-право, перед-лево, зад-право, зад-лево] */}
        <mesh
          ref={(el) => {
            legRefs.current[0] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[-2.95 * MC_PX, 6 * MC_PX, 5 * MC_PX]}
        />
        <mesh
          ref={(el) => {
            legRefs.current[1] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[2.95 * MC_PX, 6 * MC_PX, 5 * MC_PX]}
        />
        <mesh
          ref={(el) => {
            legRefs.current[2] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[-2.95 * MC_PX, 6 * MC_PX, -6 * MC_PX]}
        />
        <mesh
          ref={(el) => {
            legRefs.current[3] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[2.95 * MC_PX, 6 * MC_PX, -6 * MC_PX]}
        />
      </group>
    </group>
  );
}
