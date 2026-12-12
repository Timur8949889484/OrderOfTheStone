import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { atlasMaterial, waterMaterial } from "../../utils/materials";
import {
  requestChunkData,
  removeChunkListener,
} from "../../utils/chunkWorkerManager";
import { blockStore } from "../../store/blockStore";
import { chunkDataStore } from "../../store/chunkStore";
import { BLOCK_SIZE, CHUNK_SIZE, RENDER_DISTANCE } from "../../utils/constants";

interface TerrainManagerProps {
  seed?: string;
  playerChunkX: number;
  playerChunkZ: number;
  isGenerating: boolean;
}

interface ChunkWorkerData {
  blockTypeMap?: ArrayBuffer;
  geometry?: {
    pos: ArrayBuffer;
    norm: ArrayBuffer;
    uv: ArrayBuffer;
    col: ArrayBuffer;
    ind: ArrayBuffer;
    light?: ArrayBuffer;
  };
  waterGeometry?: ChunkWorkerData["geometry"];
}

export const TerrainManager = React.memo(
  ({ seed, playerChunkX, playerChunkZ, isGenerating }: TerrainManagerProps) => {
    const terrainGroup = useRef<THREE.Group>(null);
    const activeChunks = useRef(new Map<string, THREE.Group>());
    const queuedChunks = useRef(new Set<string>());

    const handleChunkData = (
      chunkX: number,
      chunkZ: number,
      data: ChunkWorkerData,
    ) => {
      if (!terrainGroup.current) return;
      const key = `${chunkX},${chunkZ}`;

      if (data.blockTypeMap) {
        chunkDataStore.set(key, new Uint8Array(data.blockTypeMap));
      }

      let chunkGroup = activeChunks.current.get(key);

      if (!chunkGroup) {
        chunkGroup = new THREE.Group();
        chunkGroup.name = `chunk_${key}`;
        terrainGroup.current.add(chunkGroup);
        activeChunks.current.set(key, chunkGroup);
      } else {
        chunkGroup.children.forEach((child) => {
          if ((child as THREE.Mesh).geometry)
            (child as THREE.Mesh).geometry.dispose();
        });
        chunkGroup.clear();
      }
      const hasOpaque = Boolean(
        data.geometry && data.geometry.pos.byteLength > 0,
      );
      const hasWater = Boolean(
        data.waterGeometry && data.waterGeometry.pos.byteLength > 0,
      );

      if (!hasOpaque && !hasWater) {
        window.dispatchEvent(
          new CustomEvent("chunk-loaded", { detail: { x: chunkX, z: chunkZ } }),
        );
        return;
      }

      const minX = chunkX * CHUNK_SIZE * BLOCK_SIZE;
      const minZ = chunkZ * CHUNK_SIZE * BLOCK_SIZE;
      const maxX = (chunkX + 1) * CHUNK_SIZE * BLOCK_SIZE;
      const maxZ = (chunkZ + 1) * CHUNK_SIZE * BLOCK_SIZE;
      const minY = -32 * BLOCK_SIZE;
      const maxY = 129 * BLOCK_SIZE;

      const buildMesh = (
        bufferData: NonNullable<ChunkWorkerData["geometry"]>,
        material: THREE.Material,
        renderOrder = 0,
      ) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute(
          "position",
          new THREE.BufferAttribute(new Float32Array(bufferData.pos), 3),
        );
        geo.setAttribute(
          "normal",
          new THREE.BufferAttribute(new Float32Array(bufferData.norm), 3),
        );
        geo.setAttribute(
          "uv",
          new THREE.BufferAttribute(new Float32Array(bufferData.uv), 2),
        );
        geo.setAttribute(
          "color",
          new THREE.BufferAttribute(new Float32Array(bufferData.col), 3),
        );
        if (bufferData.light) {
          geo.setAttribute(
            "aLight",
            new THREE.BufferAttribute(new Float32Array(bufferData.light), 2),
          );
        }
        geo.setIndex(
          new THREE.BufferAttribute(new Uint32Array(bufferData.ind), 1),
        );

        geo.boundingBox = new THREE.Box3(
          new THREE.Vector3(minX, minY, minZ),
          new THREE.Vector3(maxX, maxY, maxZ),
        );
        geo.boundingSphere = new THREE.Sphere();
        geo.boundingBox.getBoundingSphere(geo.boundingSphere);

        const mesh = new THREE.Mesh(geo, material);
        mesh.frustumCulled = true;
        mesh.matrixAutoUpdate = false;
        mesh.renderOrder = renderOrder;
        mesh.updateMatrix();
        chunkGroup.add(mesh);
      };

      if (hasOpaque && data.geometry) {
        buildMesh(data.geometry, atlasMaterial, 0);
      }
      if (hasWater && data.waterGeometry) {
        buildMesh(data.waterGeometry, waterMaterial, 1);
      }

      window.dispatchEvent(
        new CustomEvent("chunk-loaded", { detail: { x: chunkX, z: chunkZ } }),
      );
    };

    useEffect(() => {
      if (!isGenerating || !terrainGroup.current) return;

      const requiredChunks = new Set<string>();
      for (
        let x = playerChunkX - RENDER_DISTANCE - 1;
        x <= playerChunkX + RENDER_DISTANCE + 1;
        x++
      ) {
        for (
          let z = playerChunkZ - RENDER_DISTANCE - 1;
          z <= playerChunkZ + RENDER_DISTANCE + 1;
          z++
        ) {
          requiredChunks.add(`${x},${z}`);
        }
      }

      for (const [key, group] of activeChunks.current.entries()) {
        if (!requiredChunks.has(key)) {
          terrainGroup.current.remove(group);
          group.children.forEach((child) => {
            if ((child as THREE.Mesh).geometry)
              (child as THREE.Mesh).geometry.dispose();
          });
          activeChunks.current.delete(key);
          chunkDataStore.delete(key);

          const [cx, cz] = key.split(",").map(Number);
          removeChunkListener(cx, cz);
        }
      }

      for (const key of queuedChunks.current) {
        if (!requiredChunks.has(key)) {
          queuedChunks.current.delete(key);
        }
      }

      const missing = [];
      for (const key of requiredChunks) {
        if (!activeChunks.current.has(key) && !queuedChunks.current.has(key)) {
          const [cx, cz] = key.split(",").map(Number);
          const dist = (cx - playerChunkX) ** 2 + (cz - playerChunkZ) ** 2;
          missing.push({ key, cx, cz, dist });
        }
      }
      missing.sort((a, b) => a.dist - b.dist);
      missing.forEach((m) => queuedChunks.current.add(m.key));
    }, [playerChunkX, playerChunkZ, isGenerating, seed]);

    useEffect(() => {
      if (!isGenerating) return;
      const interval = setInterval(() => {
        if (queuedChunks.current.size === 0) return;

        const batchSize = queuedChunks.current.size > 40 ? 180 : 25;
        const batch = Array.from(queuedChunks.current).slice(0, batchSize);
        batch.forEach((key) => {
          queuedChunks.current.delete(key);
          const [cx, cz] = key.split(",").map(Number);
          requestChunkData(
            cx,
            cz,
            CHUNK_SIZE,
            seed,
            blockStore.getBlocksBuffer(),
            (data) => handleChunkData(cx, cz, data),
            "normal",
          );
        });
      }, 20);

      return () => clearInterval(interval);
    }, [isGenerating, seed]);

    useEffect(() => {
      const unsubscribe = blockStore.subscribe((bx, _by, bz, isLightUpdate) => {
        const radius = isLightUpdate ? 12 : 2;
        const MIN_X = bx - radius;
        const MAX_X = bx + radius;
        const MIN_Z = bz - radius;
        const MAX_Z = bz + radius;

        const targets: { cx: number; cz: number; distSq: number }[] = [];

        for (const [key] of activeChunks.current.entries()) {
          const [cx, cz] = key.split(",").map(Number);
          const cMinX = cx * CHUNK_SIZE;
          const cMaxX = (cx + 1) * CHUNK_SIZE;
          const cMinZ = cz * CHUNK_SIZE;
          const cMaxZ = (cz + 1) * CHUNK_SIZE;

          if (
            MAX_X >= cMinX &&
            MIN_X <= cMaxX &&
            MAX_Z >= cMinZ &&
            MIN_Z <= cMaxZ
          ) {
            const centerX = cx * CHUNK_SIZE + CHUNK_SIZE / 2;
            const centerZ = cz * CHUNK_SIZE + CHUNK_SIZE / 2;
            targets.push({
              cx,
              cz,
              distSq: (centerX - bx) ** 2 + (centerZ - bz) ** 2,
            });
          }
        }

        targets.sort((a, b) => a.distSq - b.distSq);

        for (const { cx, cz } of targets) {
          requestChunkData(
            cx,
            cz,
            CHUNK_SIZE,
            seed,
            blockStore.getBlocksBuffer(),
            (data) => handleChunkData(cx, cz, data),
            "high",
          );
        }
      });

      return () => {
        unsubscribe();
      };
    }, [seed]);

    useEffect(() => {
      if (!isGenerating) {
        activeChunks.current.forEach((group, key) => {
          if (terrainGroup.current) {
            terrainGroup.current.remove(group);
          }
          group.children.forEach((child) =>
            (child as THREE.Mesh).geometry?.dispose(),
          );

          const [cx, cz] = key.split(",").map(Number);
          removeChunkListener(cx, cz);
        });

        activeChunks.current.clear();
        queuedChunks.current.clear();
        chunkDataStore.clear();
      }
    }, [isGenerating]);

    useEffect(() => {
      const currentActiveChunks = activeChunks.current;
      const currentQueuedChunks = queuedChunks.current;

      return () => {
        currentActiveChunks.forEach((group) => {
          group.children.forEach((child) =>
            (child as THREE.Mesh).geometry?.dispose(),
          );
        });
        currentActiveChunks.clear();
        currentQueuedChunks.clear();
      };
    }, []);

    return <group ref={terrainGroup} name="terrain" />;
  },
);
