import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { sheepFurTexture, sheepTexture } from "../../utils/materials";
import {
  createMcBox,
  getSharedMobMaterials,
  MC_PX,
  type MobVisualHandles,
} from "./mcModelUtils";

interface SheepModelProps {
  onBindHandles?: (handles: MobVisualHandles | null) => void;
}

let cachedSheepGeos: {
  body: THREE.BoxGeometry;
  bodyFur: THREE.BoxGeometry;
  head: THREE.BoxGeometry;
  headFur: THREE.BoxGeometry;
  leg: THREE.BoxGeometry;
  legFur: THREE.BoxGeometry;
} | null = null;

function getSheepGeometries() {
  if (cachedSheepGeos) return cachedSheepGeos;

  cachedSheepGeos = {
    // Нижний слой (кожа + мордочка)
    body: createMcBox({
      w: 8,
      h: 16,
      d: 6,
      u: 28,
      v: 8,
      rotateX: Math.PI / 2,
    }),
    head: createMcBox({
      w: 6,
      h: 6,
      d: 8,
      u: 0,
      v: 0,
      fallbackBottom: true,
      offset: [0, 0, 2],
    }),
    leg: createMcBox({
      w: 4,
      h: 12,
      d: 4,
      u: 0,
      v: 16,
      fallbackBottom: true,
      offset: [0, -6, 0],
    }),

    // Внешний слой шерсти (Sheep_fur) с раздуванием как в Minecraft
    bodyFur: createMcBox({
      w: 8,
      h: 16,
      d: 6,
      u: 28,
      v: 8,
      inflate: 1.75,
      rotateX: Math.PI / 2,
    }),
    headFur: createMcBox({
      w: 6,
      h: 6,
      d: 6,
      u: 0,
      v: 0,
      inflate: 0.6,
      fallbackBottom: true,
      offset: [0, 0, 1],
    }),
    legFur: createMcBox({
      w: 4,
      h: 6,
      d: 4,
      u: 0,
      v: 16,
      inflate: 0.5,
      fallbackBottom: true,
      offset: [0, -3, 0],
    }),
  };

  return cachedSheepGeos;
}

export function SheepModel({ onBindHandles }: SheepModelProps) {
  const geos = useMemo(() => getSheepGeometries(), []);
  const bodyMats = useMemo(
    () => getSharedMobMaterials("sheep", sheepTexture),
    [],
  );
  const furMats = useMemo(
    () => getSharedMobMaterials("sheepFur", sheepFurTexture),
    [],
  );
  const material = bodyMats.normal;
  const furMaterial = furMats.normal;

  const rootRef = useRef<THREE.Group>(null);
  const bodyPivotRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const legRefs = useRef<(THREE.Mesh | null)[]>([null, null, null, null]);
  const furRefs = useRef<(THREE.Mesh | null)[]>([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);

  useEffect(() => {
    const furSet = new Set(furRefs.current.filter(Boolean));
    const bodyMeshes: THREE.Mesh[] = [];
    rootRef.current?.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !furSet.has(obj)) {
        bodyMeshes.push(obj);
      }
    });
    onBindHandles?.({
      root: rootRef.current,
      bodyPivot: bodyPivotRef.current,
      head: headRef.current,
      legs: legRefs.current,
      bodyMeshes,
      bodyMats,
      furObjects: furRefs.current,
      furMats,
    });

    return () => {
      onBindHandles?.(null);
    };
  }, [bodyMats, furMats, onBindHandles]);

  return (
    <group ref={rootRef} rotation-order="YXZ">
      <group ref={bodyPivotRef}>
        {/* Туловище + внешний слой шерсти */}
        <mesh
          geometry={geos.body}
          material={material}
          position={[0, 15 * MC_PX, 0]}
        />
        <mesh
          ref={(el) => {
            furRefs.current[0] = el;
          }}
          geometry={geos.bodyFur}
          material={furMaterial}
          position={[0, 15 * MC_PX, 0]}
        />

        {/* Голова + шапка шерсти */}
        <group
          ref={headRef}
          position={[0, 18 * MC_PX, 8 * MC_PX]}
          rotation-order="YXZ"
        >
          <mesh geometry={geos.head} material={material} />
          <mesh
            ref={(el) => {
              furRefs.current[1] = el;
            }}
            geometry={geos.headFur}
            material={furMaterial}
          />
        </group>

        {/* 4 ножки + дочерние манжеты шерсти (шагают вместе с ногами) */}
        <mesh
          ref={(el) => {
            legRefs.current[0] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[-3 * MC_PX, 12 * MC_PX, 7 * MC_PX]}
        >
          <mesh
            ref={(el) => {
              furRefs.current[2] = el;
            }}
            geometry={geos.legFur}
            material={furMaterial}
          />
        </mesh>
        <mesh
          ref={(el) => {
            legRefs.current[1] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[3 * MC_PX, 12 * MC_PX, 7 * MC_PX]}
        >
          <mesh
            ref={(el) => {
              furRefs.current[3] = el;
            }}
            geometry={geos.legFur}
            material={furMaterial}
          />
        </mesh>
        <mesh
          ref={(el) => {
            legRefs.current[2] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[-3 * MC_PX, 12 * MC_PX, -5 * MC_PX]}
        >
          <mesh
            ref={(el) => {
              furRefs.current[4] = el;
            }}
            geometry={geos.legFur}
            material={furMaterial}
          />
        </mesh>
        <mesh
          ref={(el) => {
            legRefs.current[3] = el;
          }}
          geometry={geos.leg}
          material={material}
          position={[3 * MC_PX, 12 * MC_PX, -5 * MC_PX]}
        >
          <mesh
            ref={(el) => {
              furRefs.current[5] = el;
            }}
            geometry={geos.legFur}
            material={furMaterial}
          />
        </mesh>
      </group>
    </group>
  );
}
