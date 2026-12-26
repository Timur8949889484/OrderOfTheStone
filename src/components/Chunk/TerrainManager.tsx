import React, { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  atlasMaterial,
  cutoutMaterial,
  waterMaterial,
} from "../../utils/materials";
import {
  requestChunkData,
  removeChunkListener,
} from "../../utils/chunkWorkerManager";
import { blockStore } from "../../store/blockStore";
import { chunkDataStore, setChunkStoreBounds } from "../../store/chunkStore";
import { BLOCK_SIZE, CHUNK_SIZE } from "../../utils/constants";
import { getWorldConfig, type WorldSize } from "../../utils/worldConfig";
import { useSettings } from "../../hooks/useSettings";

interface TerrainManagerProps {
  seed?: string;
  worldSize?: WorldSize;
  playerChunkX: number;
  playerChunkZ: number;
  isGenerating: boolean;
}

interface RawBufferData {
  pos: ArrayBuffer;
  norm: ArrayBuffer;
  uv: ArrayBuffer;
  col: ArrayBuffer;
  ind: ArrayBuffer;
  light?: ArrayBuffer;
}

interface ChunkWorkerData {
  blockTypeMap?: ArrayBuffer;
  geometry?: RawBufferData;
  cutoutGeometry?: RawBufferData;
  waterGeometry?: RawBufferData;
}

interface StoredChunkGeos {
  cx: number;
  cz: number;
  geometry?: RawBufferData;
  cutoutGeometry?: RawBufferData;
  waterGeometry?: RawBufferData;
}

// Объединяем по 4x4 = 16 чанков в один меш (в ~14 раз меньше draw calls!)
const REGION_SIZE = 4;

function toRegionCoord(c: number): number {
  return Math.floor(c / REGION_SIZE);
}

function getRegionKey(cx: number, cz: number): string {
  return `${toRegionCoord(cx)},${toRegionCoord(cz)}`;
}

function disposeGroup(group: THREE.Group) {
  group.children.forEach((child) => {
    const geo = (child as THREE.Mesh).geometry;
    if (geo) geo.dispose();
  });
  group.clear();
}

function mergeChunkBuffers(
  buffers: RawBufferData[],
  boundingBox: THREE.Box3,
  boundingSphere: THREE.Sphere,
): THREE.BufferGeometry | null {
  if (buffers.length === 0) return null;

  let totalVerts = 0;
  let totalInds = 0;

  for (const b of buffers) {
    const verts = b.pos.byteLength / 12;
    const indBytes = verts <= 65535 ? 2 : 4;
    totalVerts += verts;
    totalInds += b.ind.byteLength / indBytes;
  }

  if (totalVerts === 0 || totalInds === 0) return null;

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = new Float32Array(totalVerts * 3);
  const light = new Float32Array(totalVerts * 2);
  const ind =
    totalVerts <= 65535
      ? new Uint16Array(totalInds)
      : new Uint32Array(totalInds);

  let vOffset = 0;
  let iOffset = 0;

  for (const b of buffers) {
    const bVerts = b.pos.byteLength / 12;
    pos.set(new Float32Array(b.pos), vOffset * 3);
    norm.set(new Float32Array(b.norm), vOffset * 3);
    uv.set(new Float32Array(b.uv), vOffset * 2);
    col.set(new Float32Array(b.col), vOffset * 3);
    if (b.light) {
      light.set(new Float32Array(b.light), vOffset * 2);
    }

    const srcInd =
      bVerts <= 65535 ? new Uint16Array(b.ind) : new Uint32Array(b.ind);
    for (let i = 0; i < srcInd.length; i++) {
      ind[iOffset + i] = srcInd[i] + vOffset;
    }

    vOffset += bVerts;
    iOffset += srcInd.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("aLight", new THREE.BufferAttribute(light, 2));
  geo.setIndex(new THREE.BufferAttribute(ind, 1));
  geo.boundingBox = boundingBox.clone();
  geo.boundingSphere = boundingSphere.clone();
  return geo;
}

export const TerrainManager = React.memo(
  ({
    seed,
    worldSize,
    playerChunkX,
    playerChunkZ,
    isGenerating,
  }: TerrainManagerProps) => {
    const { renderDistance } = useSettings();
    const terrainGroup = useRef<THREE.Group>(null);
    const chunkGeometries = useRef(new Map<string, StoredChunkGeos>());
    const regionChunks = useRef(new Map<string, Set<string>>());
    const activeRegions = useRef(new Map<string, THREE.Group>());
    const dirtyRegions = useRef(new Set<string>());
    const queuedChunks = useRef(new Set<string>());

    const handleChunkData = (
      chunkX: number,
      chunkZ: number,
      data: ChunkWorkerData,
    ) => {
      if (!terrainGroup.current) return;
      const key = `${chunkX},${chunkZ}`;
      const rKey = getRegionKey(chunkX, chunkZ);
      const cfg = getWorldConfig(worldSize);
      setChunkStoreBounds(cfg.minY, cfg.maxY);

      if (data.blockTypeMap) {
        chunkDataStore.set(key, new Uint8Array(data.blockTypeMap));
      }

      const hasOpaque = Boolean(
        data.geometry && data.geometry.pos.byteLength > 0,
      );
      const hasCutout = Boolean(
        data.cutoutGeometry && data.cutoutGeometry.pos.byteLength > 0,
      );
      const hasWater = Boolean(
        data.waterGeometry && data.waterGeometry.pos.byteLength > 0,
      );

      chunkGeometries.current.set(key, {
        cx: chunkX,
        cz: chunkZ,
        geometry: hasOpaque ? data.geometry : undefined,
        cutoutGeometry: hasCutout ? data.cutoutGeometry : undefined,
        waterGeometry: hasWater ? data.waterGeometry : undefined,
      });

      let rSet = regionChunks.current.get(rKey);
      if (!rSet) {
        rSet = new Set<string>();
        regionChunks.current.set(rKey, rSet);
      }
      rSet.add(key);
      dirtyRegions.current.add(rKey);

      window.dispatchEvent(
        new CustomEvent("chunk-loaded", { detail: { x: chunkX, z: chunkZ } }),
      );
    };

    useFrame(() => {
      if (!terrainGroup.current || dirtyRegions.current.size === 0) return;

      const cfg = getWorldConfig(worldSize);
      const minY = (cfg.minY - 1) * BLOCK_SIZE;
      const maxY = (cfg.maxY + 1) * BLOCK_SIZE;

      const regionsToBuild = Array.from(dirtyRegions.current);
      dirtyRegions.current.clear();

      for (const rKey of regionsToBuild) {
        const chunkKeys = regionChunks.current.get(rKey);
        const existingGroup = activeRegions.current.get(rKey);

        if (!chunkKeys || chunkKeys.size === 0) {
          if (existingGroup) {
            terrainGroup.current.remove(existingGroup);
            disposeGroup(existingGroup);
            activeRegions.current.delete(rKey);
          }
          regionChunks.current.delete(rKey);
          continue;
        }

        const opaqueList: RawBufferData[] = [];
        const cutoutList: RawBufferData[] = [];
        const waterList: RawBufferData[] = [];

        for (const cKey of chunkKeys) {
          const entry = chunkGeometries.current.get(cKey);
          if (!entry) continue;
          if (entry.geometry) opaqueList.push(entry.geometry);
          if (entry.cutoutGeometry) cutoutList.push(entry.cutoutGeometry);
          if (entry.waterGeometry) waterList.push(entry.waterGeometry);
        }

        if (
          opaqueList.length === 0 &&
          cutoutList.length === 0 &&
          waterList.length === 0
        ) {
          if (existingGroup) {
            terrainGroup.current.remove(existingGroup);
            disposeGroup(existingGroup);
            activeRegions.current.delete(rKey);
          }
          continue;
        }

        const [rx, rz] = rKey.split(",").map(Number);
        const rMinX = rx * REGION_SIZE * CHUNK_SIZE * BLOCK_SIZE;
        const rMinZ = rz * REGION_SIZE * CHUNK_SIZE * BLOCK_SIZE;
        const rMaxX = (rx + 1) * REGION_SIZE * CHUNK_SIZE * BLOCK_SIZE;
        const rMaxZ = (rz + 1) * REGION_SIZE * CHUNK_SIZE * BLOCK_SIZE;

        const bbox = new THREE.Box3(
          new THREE.Vector3(rMinX, minY, rMinZ),
          new THREE.Vector3(rMaxX, maxY, rMaxZ),
        );
        const bsphere = new THREE.Sphere();
        bbox.getBoundingSphere(bsphere);

        let group = existingGroup;
        if (!group) {
          group = new THREE.Group();
          group.name = `region_${rKey}`;
          terrainGroup.current.add(group);
          activeRegions.current.set(rKey, group);
        } else {
          disposeGroup(group);
        }

        const addMergedMesh = (
          list: RawBufferData[],
          material: THREE.Material,
          renderOrder: number,
        ) => {
          const geo = mergeChunkBuffers(list, bbox, bsphere);
          if (!geo) return;
          const mesh = new THREE.Mesh(geo, material);
          mesh.frustumCulled = true;
          mesh.matrixAutoUpdate = false;
          mesh.renderOrder = renderOrder;
          mesh.updateMatrix();
          group.add(mesh);
        };

        addMergedMesh(opaqueList, atlasMaterial, 0);
        addMergedMesh(cutoutList, cutoutMaterial, 0);
        addMergedMesh(waterList, waterMaterial, 1);
      }
    });

    useEffect(() => {
      if (!isGenerating || !terrainGroup.current) return;

      const requiredChunks = new Set<string>();
      const maxRadius = renderDistance + 1;
      const maxDistSq = maxRadius * maxRadius;
      for (
        let x = playerChunkX - maxRadius;
        x <= playerChunkX + maxRadius;
        x++
      ) {
        const dx = x - playerChunkX;
        for (
          let z = playerChunkZ - maxRadius;
          z <= playerChunkZ + maxRadius;
          z++
        ) {
          const dz = z - playerChunkZ;
          if (dx * dx + dz * dz <= maxDistSq) {
            requiredChunks.add(`${x},${z}`);
          }
        }
      }

      for (const [key, entry] of chunkGeometries.current.entries()) {
        if (!requiredChunks.has(key)) {
          chunkGeometries.current.delete(key);
          chunkDataStore.delete(key);
          removeChunkListener(entry.cx, entry.cz);

          const rKey = getRegionKey(entry.cx, entry.cz);
          const rSet = regionChunks.current.get(rKey);
          if (rSet) {
            rSet.delete(key);
          }
          dirtyRegions.current.add(rKey);
        }
      }

      for (const key of queuedChunks.current) {
        if (!requiredChunks.has(key)) {
          queuedChunks.current.delete(key);
        }
      }

      const missing = [];
      for (const key of requiredChunks) {
        if (
          !chunkGeometries.current.has(key) &&
          !queuedChunks.current.has(key)
        ) {
          const [cx, cz] = key.split(",").map(Number);
          const dist = (cx - playerChunkX) ** 2 + (cz - playerChunkZ) ** 2;
          missing.push({ key, cx, cz, dist });
        }
      }
      missing.sort((a, b) => a.dist - b.dist);
      missing.forEach((m) => queuedChunks.current.add(m.key));
    }, [
      playerChunkX,
      playerChunkZ,
      isGenerating,
      seed,
      worldSize,
      renderDistance,
    ]);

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
            worldSize,
          );
        });
      }, 20);

      return () => clearInterval(interval);
    }, [isGenerating, seed, worldSize]);

    useEffect(() => {
      const unsubscribe = blockStore.subscribe((bx, _by, bz, isLightUpdate) => {
        const radius = isLightUpdate ? 12 : 1;
        const MIN_X = bx - radius;
        const MAX_X = bx + radius;
        const MIN_Z = bz - radius;
        const MAX_Z = bz + radius;

        const targets: { cx: number; cz: number; distSq: number }[] = [];

        for (const entry of chunkGeometries.current.values()) {
          const { cx, cz } = entry;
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
            worldSize,
          );
        }
      });

      return () => {
        unsubscribe();
      };
    }, [seed, worldSize]);

    useEffect(() => {
      if (!isGenerating) {
        activeRegions.current.forEach((group) => {
          if (terrainGroup.current) {
            terrainGroup.current.remove(group);
          }
          disposeGroup(group);
        });
        for (const entry of chunkGeometries.current.values()) {
          removeChunkListener(entry.cx, entry.cz);
        }

        activeRegions.current.clear();
        chunkGeometries.current.clear();
        regionChunks.current.clear();
        dirtyRegions.current.clear();
        queuedChunks.current.clear();
        chunkDataStore.clear();
      }
    }, [isGenerating]);

    useEffect(() => {
      const currentActiveRegions = activeRegions.current;
      const currentQueuedChunks = queuedChunks.current;
      const currentChunkGeos = chunkGeometries.current;
      const currentRegionChunks = regionChunks.current;
      const currentDirtyRegions = dirtyRegions.current;

      return () => {
        currentActiveRegions.forEach((group) => disposeGroup(group));
        currentActiveRegions.clear();
        currentQueuedChunks.clear();
        currentChunkGeos.clear();
        currentRegionChunks.clear();
        currentDirtyRegions.clear();
      };
    }, []);

    return <group ref={terrainGroup} name="terrain" />;
  },
);
