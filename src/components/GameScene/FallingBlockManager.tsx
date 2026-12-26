import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BLOCK_AIR,
  BLOCK_SAND,
  BLOCK_SIZE,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
} from "../../utils/constants";
import { blockStore } from "../../store/blockStore";
import { getGlobalBlock } from "../../store/chunkStore";
import {
  customFogUniforms,
  globalBlockGeometry,
  sandTexture,
} from "../../utils/materials";
import { getWorldConfig } from "../../utils/worldConfig";
import { waterFlow } from "../../utils/waterFlow";
import { soundManager } from "../../utils/soundManager";
import { gameEvents } from "../../utils/gameEvents";

interface FallingEntity {
  x: number;
  z: number;
  y: number;
  vy: number;
  blockType: number;
}

interface FallingBlockManagerProps {
  isPaused: boolean;
  isGenerating: boolean;
}

const MAX_FALLING_BLOCKS = 256;
const GRAVITY_BLOCKS = 22;
const MAX_FALL_SPEED = 35;

const dummy = new THREE.Object3D();

function canFallThrough(blockType: number): boolean {
  return (
    blockType === BLOCK_AIR ||
    isWaterBlock(blockType) ||
    isTorchBlock(blockType) ||
    isPlantBlock(blockType)
  );
}

export function FallingBlockManager({
  isPaused,
  isGenerating,
}: FallingBlockManagerProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const entitiesRef = useRef<FallingEntity[]>([]);
  const pendingColumnsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isGenerating) {
      entitiesRef.current = [];
      pendingColumnsRef.current.clear();
      if (meshRef.current) {
        meshRef.current.count = 0;
      }
      return;
    }

    const unsubscribe = blockStore.subscribe((bx, by, bz) => {
      pendingColumnsRef.current.add(`${bx},${by},${bz}`);
      pendingColumnsRef.current.add(`${bx},${by + 1},${bz}`);
    });

    return () => {
      unsubscribe();
    };
  }, [isGenerating]);

  useFrame((_, delta) => {
    if (isPaused || !isGenerating) return;

    const dt = Math.min(delta, 0.05);
    const entities = entitiesRef.current;
    const { minY, maxY } = getWorldConfig();

    // 1. Проверяем изменённые позиции и запускаем падение столбов песка
    if (pendingColumnsRef.current.size > 0) {
      const checks = Array.from(pendingColumnsRef.current);
      pendingColumnsRef.current.clear();

      for (const key of checks) {
        const [x, startY, z] = key.split(",").map(Number);
        let y = startY;

        while (y > minY && y <= maxY) {
          if (entities.length >= MAX_FALLING_BLOCKS) break;

          const bType = getGlobalBlock(x, y, z);
          if (bType !== BLOCK_SAND) break;

          const below = getGlobalBlock(x, y - 1, z);
          if (below === -1 || !canFallThrough(below)) break;

          blockStore.placeBlock(x, y, z, BLOCK_AIR);
          waterFlow.notifyNeighbors(x, y, z);

          entities.push({
            x,
            z,
            y,
            vy: 0,
            blockType: BLOCK_SAND,
          });

          y += 1;
        }
      }
    }

    // 2. Обновляем физику падающих блоков
    for (let i = entities.length - 1; i >= 0; i--) {
      const ent = entities[i];
      ent.vy = Math.max(-MAX_FALL_SPEED, ent.vy - GRAVITY_BLOCKS * dt);
      ent.y += ent.vy * dt;

      const currentCellY = Math.floor(ent.y);
      const hitBottom = currentCellY <= minY;
      const belowBlock = hitBottom
        ? 1
        : getGlobalBlock(ent.x, currentCellY - 1, ent.z);

      const shouldLand =
        hitBottom || (belowBlock !== -1 && !canFallThrough(belowBlock));

      if (shouldLand && ent.y <= currentCellY + 0.05) {
        let landY = Math.max(minY, currentCellY);

        while (landY < maxY) {
          const occupied = getGlobalBlock(ent.x, landY, ent.z);
          if (occupied === -1 || canFallThrough(occupied)) break;
          landY++;
        }

        const existing = getGlobalBlock(ent.x, landY, ent.z);
        if (isTorchBlock(existing) || isPlantBlock(existing)) {
          soundManager.playBreak(existing);
          gameEvents.emit("block-broken", {
            x: ent.x,
            y: landY,
            z: ent.z,
            blockType: existing,
          });
        }

        blockStore.placeBlock(ent.x, landY, ent.z, ent.blockType);
        waterFlow.notifyNeighbors(ent.x, landY, ent.z);
        entities.splice(i, 1);
      }
    }

    // 3. Отрисовка всех падающих блоков одним instancedMesh
    const mesh = meshRef.current;
    if (!mesh) return;

    if (matRef.current) {
      matRef.current.color.copy(customFogUniforms.skyLightColor.value);
    }

    const count = Math.min(entities.length, MAX_FALLING_BLOCKS);
    for (let i = 0; i < count; i++) {
      const ent = entities[i];
      dummy.position.set(
        ent.x * BLOCK_SIZE,
        (ent.y - 0.5) * BLOCK_SIZE,
        ent.z * BLOCK_SIZE,
      );
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.count = count;
    if (count > 0) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[
        globalBlockGeometry,
        undefined as unknown as THREE.Material,
        MAX_FALLING_BLOCKS,
      ]}
      frustumCulled={false}
    >
      <meshBasicMaterial ref={matRef} map={sandTexture} />
    </instancedMesh>
  );
}
