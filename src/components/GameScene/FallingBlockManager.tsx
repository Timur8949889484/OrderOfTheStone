import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BLOCK_AIR,
  BLOCK_GRAVEL,
  BLOCK_SAND,
  BLOCK_SIZE,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
  isFireBlock,
  isLavaBlock,
} from "../../utils/constants";
import {
  packBlockKey,
  unpackBlockX,
  unpackBlockY,
  unpackBlockZ,
} from "../../utils/coordKey";
import { blockStore } from "../../store/blockStore";
import { getGlobalBlock } from "../../store/chunkStore";
import {
  customFogUniforms,
  globalBlockGeometry,
  gravelTexture,
  sandTexture,
} from "../../utils/materials";
import { getWorldConfig } from "../../utils/worldConfig";
import { waterFlow } from "../../utils/waterFlow";
import { soundManager } from "../../utils/soundManager";
import { gameEvents } from "../../utils/gameEvents";
import { lavaFlow } from "../../utils/lavaFlow";
interface FallingEntity {
  x: number;
  z: number;
  y: number;
  vy: number;
  blockType: number;
  landingTimer: number; // > 0: уже поставлен в мир, ждём пересборку меша чанка (0 мигания!)
}

interface FallingBlockManagerProps {
  isPaused: boolean;
  isGenerating: boolean;
}

const MAX_FALLING_BLOCKS = 256;
const GRAVITY_BLOCKS = 36;
const MAX_FALL_SPEED = 42;
const LANDING_HOLD_SECONDS = 0.14;

const dummy = new THREE.Object3D();

function canFallThrough(blockType: number): boolean {
  return (
    blockType === BLOCK_AIR ||
    isWaterBlock(blockType) ||
    isTorchBlock(blockType) ||
    isPlantBlock(blockType) ||
    isLavaBlock(blockType) ||
    isFireBlock(blockType)
  );
}

function isFallingBlock(blockType: number): boolean {
  return blockType === BLOCK_SAND || blockType === BLOCK_GRAVEL;
}

export function FallingBlockManager({
  isPaused,
  isGenerating,
}: FallingBlockManagerProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const gravelMeshRef = useRef<THREE.InstancedMesh>(null);
  const gravelMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const entitiesRef = useRef<FallingEntity[]>([]);
  const pendingColumnsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!isGenerating) {
      entitiesRef.current = [];
      pendingColumnsRef.current.clear();
      if (meshRef.current) meshRef.current.count = 0;
      if (gravelMeshRef.current) gravelMeshRef.current.count = 0;
      return;
    }

    const unsubscribe = blockStore.subscribe((bx, by, bz) => {
      pendingColumnsRef.current.add(packBlockKey(bx, by, bz));
      pendingColumnsRef.current.add(packBlockKey(bx, by + 1, bz));
    });

    return () => {
      unsubscribe();
    };
  }, [isGenerating]);

  useFrame((_, delta) => {
    if (isPaused || !isGenerating) return;

    const entities = entitiesRef.current;
    const sandMesh = meshRef.current;
    const gravelMesh = gravelMeshRef.current;

    if (entities.length === 0 && pendingColumnsRef.current.size === 0) {
      if (sandMesh && sandMesh.count !== 0) sandMesh.count = 0;
      if (gravelMesh && gravelMesh.count !== 0) gravelMesh.count = 0;
      return;
    }

    const dt = Math.min(delta, 0.05);
    const { minY, maxY } = getWorldConfig();

    // 1. Проверяем изменённые позиции и запускаем падение столбов песка и гравия
    if (pendingColumnsRef.current.size > 0) {
      const checks = Array.from(pendingColumnsRef.current);
      pendingColumnsRef.current.clear();

      for (const key of checks) {
        const x = unpackBlockX(key);
        const startY = unpackBlockY(key);
        const z = unpackBlockZ(key);
        let y = startY;

        while (y > minY && y <= maxY) {
          if (entities.length >= MAX_FALLING_BLOCKS) break;

          const bType = getGlobalBlock(x, y, z);
          if (!isFallingBlock(bType)) break;

          const below = getGlobalBlock(x, y - 1, z);
          if (below === -1 || !canFallThrough(below)) break;

          blockStore.placeBlock(x, y, z, BLOCK_AIR);
          waterFlow.notifyNeighbors(x, y, z);
          lavaFlow.notifyNeighbors(x, y, z);

          entities.push({
            x,
            z,
            y,
            vy: 0,
            blockType: bType,
            landingTimer: 0,
          });

          y += 1;
        }
      }
    }

    // 2. Обновляем физику падающих блоков (с защитой от проваливания сквозь пол)
    for (let i = entities.length - 1; i >= 0; i--) {
      const ent = entities[i];

      // Блок уже приземлился: держим меш 0.14 сек до обновления чанка, чтобы не мигал
      if (ent.landingTimer > 0) {
        ent.landingTimer -= dt;
        if (
          ent.landingTimer <= 0 ||
          getGlobalBlock(ent.x, ent.y, ent.z) !== ent.blockType
        ) {
          entities.splice(i, 1);
        }
        continue;
      }

      const prevY = ent.y;
      ent.vy = Math.max(-MAX_FALL_SPEED, ent.vy - GRAVITY_BLOCKS * dt);
      const nextY = ent.y + ent.vy * dt;

      // Проверяем все пройденные ячейки сверху вниз (не провалится даже при лаге/высокой скорости)
      const startCellY = Math.floor(prevY);
      const endCellY = Math.floor(nextY);
      let landedAt: number | null = null;

      for (let cellY = startCellY; cellY >= endCellY; cellY--) {
        if (cellY <= minY) {
          landedAt = minY;
          break;
        }
        const belowBlock = getGlobalBlock(ent.x, cellY - 1, ent.z);
        if (belowBlock !== -1 && !canFallThrough(belowBlock)) {
          landedAt = cellY;
          break;
        }
      }

      if (landedAt !== null && nextY <= landedAt + 0.02) {
        let landY = Math.max(minY, landedAt);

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
        lavaFlow.notifyNeighbors(ent.x, landY, ent.z);

        ent.y = landY;
        ent.vy = 0;
        ent.landingTimer = LANDING_HOLD_SECONDS;
      } else {
        ent.y = nextY;
      }
    }

    // 3. Отрисовка падающего песка и гравия
    if (!sandMesh || !gravelMesh) return;

    if (matRef.current) {
      matRef.current.color.copy(customFogUniforms.skyLightColor.value);
    }
    if (gravelMatRef.current) {
      gravelMatRef.current.color.copy(customFogUniforms.skyLightColor.value);
    }

    let sandCount = 0;
    let gravelCount = 0;

    for (let i = 0; i < entities.length; i++) {
      const ent = entities[i];
      const s = ent.landingTimer > 0 ? 0.998 : 1;
      dummy.position.set(
        ent.x * BLOCK_SIZE,
        (ent.y - 0.5) * BLOCK_SIZE,
        ent.z * BLOCK_SIZE,
      );
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();

      if (ent.blockType === BLOCK_GRAVEL) {
        if (gravelCount < MAX_FALLING_BLOCKS) {
          gravelMesh.setMatrixAt(gravelCount++, dummy.matrix);
        }
      } else if (sandCount < MAX_FALLING_BLOCKS) {
        sandMesh.setMatrixAt(sandCount++, dummy.matrix);
      }
    }

    sandMesh.count = sandCount;
    if (sandCount > 0) sandMesh.instanceMatrix.needsUpdate = true;

    gravelMesh.count = gravelCount;
    if (gravelCount > 0) gravelMesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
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
      <instancedMesh
        ref={gravelMeshRef}
        args={[
          globalBlockGeometry,
          undefined as unknown as THREE.Material,
          MAX_FALLING_BLOCKS,
        ]}
        frustumCulled={false}
      >
        <meshBasicMaterial ref={gravelMatRef} map={gravelTexture} />
      </instancedMesh>
    </group>
  );
}
