import { forwardRef } from "react";
import * as THREE from "three";
import { BLOCK_SIZE } from "../../utils/constants";

// Размер чуть больше блока, чтобы не рябило (z-fighting) с самим блоком
const PLANE_SIZE = BLOCK_SIZE + 0.002;
const H = PLANE_SIZE / 2;

export const BlockBreakOverlay = forwardRef<THREE.Group>((_, ref) => {
  return (
    <group ref={ref} visible={false}>
      {/* 0: Right (+x) */}
      <mesh position={[H, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[PLANE_SIZE, PLANE_SIZE]} />
      </mesh>
      {/* 1: Left (-x) */}
      <mesh position={[-H, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[PLANE_SIZE, PLANE_SIZE]} />
      </mesh>
      {/* 2: Top (+y) */}
      <mesh position={[0, H, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[PLANE_SIZE, PLANE_SIZE]} />
      </mesh>
      {/* 3: Bottom (-y) */}
      <mesh position={[0, -H, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[PLANE_SIZE, PLANE_SIZE]} />
      </mesh>
      {/* 4: Front (+z) */}
      <mesh position={[0, 0, H]} rotation={[0, 0, 0]}>
        <planeGeometry args={[PLANE_SIZE, PLANE_SIZE]} />
      </mesh>
      {/* 5: Back (-z) */}
      <mesh position={[0, 0, -H]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[PLANE_SIZE, PLANE_SIZE]} />
      </mesh>
      {/* 6: Точная сетка трещин для полублоков, ступенек, забора, ворот, сундуков, дверей, плит, кнопок и люков */}
      <mesh visible={false} renderOrder={2} />
    </group>
  );
});
