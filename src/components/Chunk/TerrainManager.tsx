import React, { useCallback, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  atlasMaterial,
  cutoutMaterial,
  plantMaterial,
  waterMaterial,
  fireMaterial,
  lavaMaterial,
} from "../../utils/materials";
import {
  requestChunkData,
  removeChunkListener,
  type ChunkBandData,
} from "../../utils/chunkWorkerManager";
import { blockStore } from "../../store/blockStore";
import { chunkDataStore, setChunkStoreBounds } from "../../store/chunkStore";
import {
  BAND_HEIGHT,
  BLOCK_SIZE,
  CHUNK_SIZE,
  REGION_SIZE,
} from "../../utils/constants";
import { getFacePairBit, packChunkKey } from "../../utils/coordKey";
import { getWorldConfig, type WorldSize } from "../../utils/worldConfig";
import { useSettings } from "../../hooks/useSettings";
import { gameEvents } from "../../utils/gameEvents";

interface TerrainManagerProps {
  seed?: string;
  worldSize?: WorldSize;
  playerChunkX: number;
  playerChunkZ: number;
  isGenerating: boolean;
}

interface RawBufferData {
  pos: ArrayBuffer;
  uv: ArrayBuffer;
  col: ArrayBuffer;
  ind: ArrayBuffer;
  light?: ArrayBuffer;
  layer?: ArrayBuffer;
}

interface ChunkWorkerData {
  blockTypeMap?: ArrayBuffer;
  blockMapMaxY?: number;
  geometryBands?: ChunkBandData[];
  cutoutBands?: ChunkBandData[];
  visMasks?: ArrayBuffer;
  plantGeometry?: RawBufferData;
  waterGeometry?: RawBufferData;
  fireGeometry?: RawBufferData;
  lavaGeometry?: RawBufferData;
}
interface StoredChunkGeos {
  cx: number;
  cz: number;
  geometryBands?: ChunkBandData[];
  cutoutBands?: ChunkBandData[];
  visMasks?: Uint16Array;
  plantGeometry?: RawBufferData;
  waterGeometry?: RawBufferData;
  fireGeometry?: RawBufferData;
  lavaGeometry?: RawBufferData;
}
// Объединяем по 2x2 = 4 чанка (32x32 блока при CHUNK_SIZE=16) в один меш

// Пауза пакетного слияния регионов при фоновой догрузке чанков (мс)
const REGION_BATCH_DELAY_MS = 80;
// Бюджет времени главного потока на склейку регионов за один кадр (мс)
const FRAME_MERGE_BUDGET_MS = 4;
const PLANT_LOD_DIST_SQ = Infinity;
const tempLookDir = new THREE.Vector3();
let cullVisited = new Uint8Array(0);
let cullQueue = new Int32Array(0);

function ensureCullBuffers(size: number) {
  if (cullVisited.length < size) {
    cullVisited = new Uint8Array(size);
    cullQueue = new Int32Array(size);
  }
}
// 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
const CULL_DIRS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

function toRegionCoord(c: number): number {
  return Math.floor(c / REGION_SIZE);
}

function getRegionKey(cx: number, cz: number): number {
  return packChunkKey(toRegionCoord(cx), toRegionCoord(cz));
}

function disposeGroup(group: THREE.Group) {
  group.children.forEach((child) => {
    if (child instanceof THREE.Group) {
      disposeGroup(child);
    } else {
      const geo = (child as THREE.Mesh).geometry;
      if (geo) geo.dispose();
    }
  });
  group.clear();
}

function mergeChunkBuffers(
  buffers: RawBufferData[],
  compactUv = false,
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
  const uv = compactUv
    ? new Uint16Array(totalVerts * 2)
    : new Float32Array(totalVerts * 2);
  const col = new Uint8Array(totalVerts * 3);
  const light = new Uint8Array(totalVerts * 2);
  const hasLayer = Boolean(buffers[0].layer);
  const layer = hasLayer ? new Uint8Array(totalVerts) : null;
  const ind =
    totalVerts <= 65535
      ? new Uint16Array(totalInds)
      : new Uint32Array(totalInds);

  let vOffset = 0;
  let iOffset = 0;

  for (const b of buffers) {
    const bVerts = b.pos.byteLength / 12;
    pos.set(new Float32Array(b.pos), vOffset * 3);
    uv.set(
      compactUv ? new Uint16Array(b.uv) : new Float32Array(b.uv),
      vOffset * 2,
    );
    col.set(new Uint8Array(b.col), vOffset * 3);
    if (b.light) {
      light.set(new Uint8Array(b.light), vOffset * 2);
    }
    if (layer && b.layer) {
      layer.set(new Uint8Array(b.layer), vOffset);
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
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3, true));
  geo.setAttribute("aLight", new THREE.BufferAttribute(light, 2, true));
  if (layer) {
    geo.setAttribute("aLayer", new THREE.BufferAttribute(layer, 1));
  }
  geo.setIndex(new THREE.BufferAttribute(ind, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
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
    const { camera } = useThree();
    const terrainGroup = useRef<THREE.Group>(null);
    const chunkGeometries = useRef(new Map<number, StoredChunkGeos>());
    const regionChunks = useRef(new Map<number, Set<number>>());
    const activeRegions = useRef(new Map<number, THREE.Group>());
    const regionBandGroups = useRef(
      new Map<number, Map<number, THREE.Group>>(),
    );
    const regionPlantMeshes = useRef(
      new Map<number, { mesh: THREE.Mesh; cx: number; cz: number }>(),
    );
    const urgentRegions = useRef(new Set<number>());
    const dirtyRegions = useRef(new Map<number, number>());
    const queuedChunks = useRef(new Map<number, { cx: number; cz: number }>());
    const cullingDirtyRef = useRef(true);
    const lastCamSecRef = useRef({ cx: -99999, band: -99999, cz: -99999 });

    const rebuildRegion = useCallback((rKey: number) => {
      const parent = terrainGroup.current;
      if (!parent) return;

      const chunkKeys = regionChunks.current.get(rKey);
      const existingGroup = activeRegions.current.get(rKey);

      if (!chunkKeys || chunkKeys.size === 0) {
        if (existingGroup) {
          parent.remove(existingGroup);
          disposeGroup(existingGroup);
          activeRegions.current.delete(rKey);
        }
        regionBandGroups.current.delete(rKey);
        regionPlantMeshes.current.delete(rKey);
        regionChunks.current.delete(rKey);
        cullingDirtyRef.current = true;
        gameEvents.emit("region-rebuilt", { rKey });
        return;
      }

      const opaqueByBand = new Map<number, RawBufferData[]>();
      const cutoutByBand = new Map<number, RawBufferData[]>();
      const allBands = new Set<number>();
      const plantList: RawBufferData[] = [];
      const waterList: RawBufferData[] = [];
      const fireList: RawBufferData[] = [];
      const lavaList: RawBufferData[] = [];
      for (const cKey of chunkKeys) {
        const entry = chunkGeometries.current.get(cKey);
        if (!entry) continue;
        if (entry.geometryBands) {
          for (const b of entry.geometryBands) {
            let list = opaqueByBand.get(b.band);
            if (!list) {
              list = [];
              opaqueByBand.set(b.band, list);
            }
            list.push(b);
            allBands.add(b.band);
          }
        }
        if (entry.cutoutBands) {
          for (const b of entry.cutoutBands) {
            let list = cutoutByBand.get(b.band);
            if (!list) {
              list = [];
              cutoutByBand.set(b.band, list);
            }
            list.push(b);
            allBands.add(b.band);
          }
        }
        if (entry.plantGeometry) plantList.push(entry.plantGeometry);
        if (entry.waterGeometry) waterList.push(entry.waterGeometry);
        if (entry.fireGeometry) fireList.push(entry.fireGeometry);
        if (entry.lavaGeometry) lavaList.push(entry.lavaGeometry);
      }

      if (
        allBands.size === 0 &&
        plantList.length === 0 &&
        waterList.length === 0 &&
        fireList.length === 0 &&
        lavaList.length === 0
      ) {
        if (existingGroup) {
          parent.remove(existingGroup);
          disposeGroup(existingGroup);
          activeRegions.current.delete(rKey);
        }
        regionBandGroups.current.delete(rKey);
        regionPlantMeshes.current.delete(rKey);
        cullingDirtyRef.current = true;
        gameEvents.emit("region-rebuilt", { rKey });
        return;
      }
      let group = existingGroup;
      if (!group) {
        group = new THREE.Group();
        group.name = `region_${rKey}`;
        parent.add(group);
        activeRegions.current.set(rKey, group);
      } else {
        group.children.forEach((child) => {
          if (child instanceof THREE.Group) {
            disposeGroup(child);
          } else {
            const geo = (child as THREE.Mesh).geometry;
            if (geo) geo.dispose();
          }
        });
        group.clear();
      }

      const addMergedMesh = (
        target: THREE.Object3D,
        list: RawBufferData[],
        material: THREE.Material,
        renderOrder: number,
        compactUv = false,
      ): THREE.Mesh | null => {
        const geo = mergeChunkBuffers(list, compactUv);
        if (!geo) return null;
        const mesh = new THREE.Mesh(geo, material);
        mesh.frustumCulled = true;
        mesh.matrixAutoUpdate = false;
        mesh.renderOrder = renderOrder;
        mesh.updateMatrix();
        target.add(mesh);
        return mesh;
      };

      const bandMap = new Map<number, THREE.Group>();
      for (const band of allBands) {
        const bandGroup = new THREE.Group();
        bandGroup.matrixAutoUpdate = false;
        const oList = opaqueByBand.get(band);
        const cList = cutoutByBand.get(band);
        if (oList) addMergedMesh(bandGroup, oList, atlasMaterial, 0, true);
        if (cList) addMergedMesh(bandGroup, cList, cutoutMaterial, 0, true);
        if (bandGroup.children.length > 0) {
          group.add(bandGroup);
          bandMap.set(band, bandGroup);
        }
      }
      regionBandGroups.current.set(rKey, bandMap);

      const plantMesh = addMergedMesh(group, plantList, plantMaterial, 0, true);
      if (plantMesh) {
        let firstCx = 0;
        let firstCz = 0;
        for (const cKey of chunkKeys) {
          const entry = chunkGeometries.current.get(cKey);
          if (entry) {
            firstCx = toRegionCoord(entry.cx) * REGION_SIZE + REGION_SIZE * 0.5;
            firstCz = toRegionCoord(entry.cz) * REGION_SIZE + REGION_SIZE * 0.5;
            break;
          }
        }
        regionPlantMeshes.current.set(rKey, {
          mesh: plantMesh,
          cx: firstCx,
          cz: firstCz,
        });
      } else {
        regionPlantMeshes.current.delete(rKey);
      }
      addMergedMesh(group, waterList, waterMaterial, 1);
      addMergedMesh(group, fireList, fireMaterial, 0);
      addMergedMesh(group, lavaList, lavaMaterial, 0);
      cullingDirtyRef.current = true;
      gameEvents.emit("region-rebuilt", { rKey });
    }, []);

    const handleChunkData = useCallback(
      (
        chunkX: number,
        chunkZ: number,
        data: ChunkWorkerData,
        isUrgent = false,
      ) => {
        if (!terrainGroup.current) return;
        const cKey = packChunkKey(chunkX, chunkZ);
        const rKey = getRegionKey(chunkX, chunkZ);
        const cfg = getWorldConfig(worldSize);
        setChunkStoreBounds(cfg.minY, cfg.maxY);

        queuedChunks.current.delete(cKey);

        if (data.blockTypeMap) {
          chunkDataStore.set(cKey, {
            blocks: new Uint16Array(data.blockTypeMap),
            maxY: data.blockMapMaxY ?? cfg.maxY,
          });
        }

        const hasPlant = Boolean(
          data.plantGeometry && data.plantGeometry.pos.byteLength > 0,
        );
        const hasWater = Boolean(
          data.waterGeometry && data.waterGeometry.pos.byteLength > 0,
        );
        const hasFire = Boolean(
          data.fireGeometry && data.fireGeometry.pos.byteLength > 0,
        );
        const hasLava = Boolean(
          data.lavaGeometry && data.lavaGeometry.pos.byteLength > 0,
        );
        chunkGeometries.current.set(cKey, {
          cx: chunkX,
          cz: chunkZ,
          geometryBands: data.geometryBands,
          cutoutBands: data.cutoutBands,
          visMasks: data.visMasks ? new Uint16Array(data.visMasks) : undefined,
          plantGeometry: hasPlant ? data.plantGeometry : undefined,
          waterGeometry: hasWater ? data.waterGeometry : undefined,
          fireGeometry: hasFire ? data.fireGeometry : undefined,
          lavaGeometry: hasLava ? data.lavaGeometry : undefined,
        });
        cullingDirtyRef.current = true;

        let rSet = regionChunks.current.get(rKey);
        if (!rSet) {
          rSet = new Set<number>();
          regionChunks.current.set(rKey, rSet);
        }
        rSet.add(cKey);

        if (isUrgent) {
          dirtyRegions.current.delete(rKey);
          urgentRegions.current.add(rKey);
        } else if (
          !urgentRegions.current.has(rKey) &&
          !dirtyRegions.current.has(rKey)
        ) {
          dirtyRegions.current.set(rKey, performance.now());
        }

        window.dispatchEvent(
          new CustomEvent("chunk-loaded", { detail: { x: chunkX, z: chunkZ } }),
        );
      },
      [worldSize],
    );

    // Перед компиляцией шейдеров на GPU мгновенно достраиваем все отложенные регионы
    useEffect(() => {
      const flushAllDirty = () => {
        for (const rKey of dirtyRegions.current.keys()) {
          urgentRegions.current.add(rKey);
        }
        dirtyRegions.current.clear();

        while (urgentRegions.current.size > 0) {
          const rKey = urgentRegions.current.values().next().value;
          if (rKey === undefined) break;
          urgentRegions.current.delete(rKey);
          rebuildRegion(rKey);
        }
      };

      window.addEventListener("gpu-compile", flushAllDirty);
      return () => window.removeEventListener("gpu-compile", flushAllDirty);
    }, [rebuildRegion]);

    const runCaveCulling = useCallback(
      (camCx: number, camBand: number, camCz: number, numBands: number) => {
        const gridRadius = renderDistance + 3;
        const gridW = gridRadius * 2 + 1;
        const gridSlice = gridW * gridW;
        const totalCells = gridSlice * numBands;
        const minCx = camCx - gridRadius;
        const minCz = camCz - gridRadius;

        ensureCullBuffers(totalCells);
        cullVisited.fill(0, 0, totalCells);

        let head = 0;
        let tail = 0;

        const startIdx = gridRadius + gridRadius * gridW + camBand * gridSlice;
        cullVisited[startIdx] = 1;
        cullQueue[tail++] = gridRadius | (gridRadius << 6) | (camBand << 12);

        while (head < tail) {
          const packed = cullQueue[head++];
          const lx = packed & 0x3f;
          const lz = (packed >> 6) & 0x3f;
          const band = (packed >> 12) & 0xf;
          const entryFace = ((packed >> 16) & 0x7) - 1;
          const dirMask = (packed >> 19) & 0x3f;

          const cx = minCx + lx;
          const cz = minCz + lz;
          const entry = chunkGeometries.current.get(packChunkKey(cx, cz));
          const mask = entry?.visMasks?.[band] ?? 0x7fff;
          const nearPlayer =
            Math.abs(cx - camCx) <= 1 &&
            Math.abs(cz - camCz) <= 1 &&
            Math.abs(band - camBand) <= 1;

          for (let d = 0; d < 6; d++) {
            const isHorizontal = d !== 2 && d !== 3;
            if (
              isHorizontal &&
              !nearPlayer &&
              (dirMask & (1 << (d ^ 1))) !== 0
            ) {
              continue;
            }
            if (
              !nearPlayer &&
              entryFace !== -1 &&
              (mask & getFacePairBit(entryFace, d)) === 0
            ) {
              continue;
            }

            const nlx = lx + CULL_DIRS[d][0];
            const nBand = band + CULL_DIRS[d][1];
            const nlz = lz + CULL_DIRS[d][2];
            if (
              nBand < 0 ||
              nBand >= numBands ||
              nlx < 0 ||
              nlx >= gridW ||
              nlz < 0 ||
              nlz >= gridW
            ) {
              continue;
            }

            const nVisIdx = nlx + nlz * gridW + nBand * gridSlice;
            if (cullVisited[nVisIdx]) continue;

            const nEntry = chunkGeometries.current.get(
              packChunkKey(minCx + nlx, minCz + nlz),
            );
            if (!nEntry) continue;

            if (!nearPlayer && d === 3 && nBand < camBand) {
              const nMask = nEntry.visMasks?.[nBand] ?? 0x7fff;
              if ((nMask & 0x0e22) === 0) continue;
            }

            cullVisited[nVisIdx] = 1;
            cullQueue[tail++] =
              nlx |
              (nlz << 6) |
              (nBand << 12) |
              (((d ^ 1) + 1) << 16) |
              ((dirMask | (1 << d)) << 19);
          }
        }

        // Применяем видимость к регионам: скрываем полосу только если все 4 чанка внутри невидимы
        for (const [rKey, bandMap] of regionBandGroups.current.entries()) {
          const cKeys = regionChunks.current.get(rKey);
          if (!cKeys) continue;
          for (const [band, bandGroup] of bandMap.entries()) {
            let show = false;
            const bandOff = band * gridSlice;
            for (const cKey of cKeys) {
              const entry = chunkGeometries.current.get(cKey);
              if (!entry) continue;
              const lx = entry.cx - minCx;
              const lz = entry.cz - minCz;
              if (
                lx >= 0 &&
                lx < gridW &&
                lz >= 0 &&
                lz < gridW &&
                cullVisited[lx + lz * gridW + bandOff] === 1
              ) {
                show = true;
                break;
              }
            }
            bandGroup.visible = show;
          }
        }
      },
      [renderDistance],
    );

    useFrame(() => {
      if (!terrainGroup.current) return;

      const cfg = getWorldConfig(worldSize);
      const numBands = Math.ceil((cfg.maxY - cfg.minY + 1) / BAND_HEIGHT);
      const camCx = Math.floor(camera.position.x / (CHUNK_SIZE * BLOCK_SIZE));
      const camCz = Math.floor(camera.position.z / (CHUNK_SIZE * BLOCK_SIZE));
      const camGy = Math.floor(camera.position.y / BLOCK_SIZE) + 1;
      const camBand = Math.max(
        0,
        Math.min(numBands - 1, Math.floor((camGy - cfg.minY) / BAND_HEIGHT)),
      );

      if (
        cullingDirtyRef.current ||
        camCx !== lastCamSecRef.current.cx ||
        camBand !== lastCamSecRef.current.band ||
        camCz !== lastCamSecRef.current.cz
      ) {
        if (regionBandGroups.current.size > 0) {
          cullingDirtyRef.current = false;
          lastCamSecRef.current = { cx: camCx, band: camBand, cz: camCz };
          runCaveCulling(camCx, camBand, camCz, numBands);
        }

        for (const info of regionPlantMeshes.current.values()) {
          const dx = info.cx - camCx;
          const dz = info.cz - camCz;
          info.mesh.visible = dx * dx + dz * dz <= PLANT_LOD_DIST_SQ;
        }
      }

      if (urgentRegions.current.size === 0 && dirtyRegions.current.size === 0) {
        return;
      }

      const startTime = performance.now();
      let builtCount = 0;

      // 1. Сначала срочные регионы (действия игрока: ломание/установка блоков)
      while (urgentRegions.current.size > 0) {
        const rKey = urgentRegions.current.values().next().value;
        if (rKey === undefined) break;
        urgentRegions.current.delete(rKey);
        dirtyRegions.current.delete(rKey);
        rebuildRegion(rKey);
        builtCount++;

        if (
          builtCount >= 1 &&
          performance.now() - startTime >= FRAME_MERGE_BUDGET_MS
        ) {
          return;
        }
      }

      // 2. Затем фоновые регионы, накопившие изменения за REGION_BATCH_DELAY_MS
      const now = performance.now();
      for (const [rKey, dirtySince] of dirtyRegions.current.entries()) {
        if (now - dirtySince < REGION_BATCH_DELAY_MS) continue;
        dirtyRegions.current.delete(rKey);
        rebuildRegion(rKey);
        builtCount++;

        if (
          builtCount >= 1 &&
          performance.now() - startTime >= FRAME_MERGE_BUDGET_MS
        ) {
          break;
        }
      }
    });

    useEffect(() => {
      if (!isGenerating || !terrainGroup.current) return;

      camera.getWorldDirection(tempLookDir);
      const lookLen = Math.hypot(tempLookDir.x, tempLookDir.z);
      const lookX = lookLen > 0.001 ? tempLookDir.x / lookLen : 0;
      const lookZ = lookLen > 0.001 ? tempLookDir.z / lookLen : 0;

      const calcPriorityScore = (dx: number, dz: number, distSq: number) => {
        if (distSq <= 2 || lookLen <= 0.001) return distSq;
        const dot = (dx * lookX + dz * lookZ) / Math.sqrt(distSq);
        return dot >= 0 ? distSq * (1 - dot * 0.55) : distSq * (1 - dot * 0.9);
      };

      const requiredChunks = new Set<number>();
      const maxRadius =
        renderDistance <= 2 ? renderDistance + 1 : renderDistance;
      const maxDistSq = maxRadius * maxRadius;
      const missing: { key: number; cx: number; cz: number; dist: number }[] =
        [];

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
          const dist = dx * dx + dz * dz;
          if (dist <= maxDistSq) {
            const cKey = packChunkKey(x, z);
            requiredChunks.add(cKey);
            if (
              !chunkGeometries.current.has(cKey) &&
              !queuedChunks.current.has(cKey)
            ) {
              missing.push({
                key: cKey,
                cx: x,
                cz: z,
                dist: calcPriorityScore(dx, dz, dist),
              });
            }
          }
        }
      }

      // Выгружаем старые чанки за пределами радиуса
      for (const [cKey, entry] of chunkGeometries.current.entries()) {
        if (!requiredChunks.has(cKey)) {
          chunkGeometries.current.delete(cKey);
          chunkDataStore.delete(cKey);
          removeChunkListener(entry.cx, entry.cz);

          const rKey = getRegionKey(entry.cx, entry.cz);
          const rSet = regionChunks.current.get(rKey);
          if (rSet) {
            rSet.delete(cKey);
          }
          if (
            !urgentRegions.current.has(rKey) &&
            !dirtyRegions.current.has(rKey)
          ) {
            dirtyRegions.current.set(rKey, performance.now());
          }
        }
      }

      // Отменяем устаревшие задачи в очереди воркеров
      for (const [cKey, q] of queuedChunks.current.entries()) {
        if (!requiredChunks.has(cKey)) {
          queuedChunks.current.delete(cKey);
          removeChunkListener(q.cx, q.cz);
        }
      }

      // Сразу отдаём недостающие чанки по близости напрямую в chunkWorkerManager
      if (missing.length > 0) {
        missing.sort((a, b) => a.dist - b.dist);
        for (const m of missing) {
          queuedChunks.current.set(m.key, { cx: m.cx, cz: m.cz });
          requestChunkData(
            m.cx,
            m.cz,
            CHUNK_SIZE,
            seed,
            blockStore.getBlocksBufferForChunk(m.cx, m.cz),
            (data) => handleChunkData(m.cx, m.cz, data, false),
            "normal",
            worldSize,
          );
        }
      }
    }, [
      playerChunkX,
      playerChunkZ,
      isGenerating,
      seed,
      worldSize,
      renderDistance,
      handleChunkData,
      camera,
    ]);

    useEffect(() => {
      const unsubscribe = blockStore.subscribe((bx, _by, bz, isLightUpdate) => {
        const radius = isLightUpdate ? 12 : 1;
        const MIN_X = bx - radius;
        const MAX_X = bx + radius;
        const MIN_Z = bz - radius;
        const MAX_Z = bz + radius;

        const targets: { cx: number; cz: number; distSq: number }[] = [];
        const minCx = Math.floor((MIN_X - 1) / CHUNK_SIZE);
        const maxCx = Math.floor(MAX_X / CHUNK_SIZE);
        const minCz = Math.floor((MIN_Z - 1) / CHUNK_SIZE);
        const maxCz = Math.floor(MAX_Z / CHUNK_SIZE);

        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cz = minCz; cz <= maxCz; cz++) {
            if (!chunkGeometries.current.has(packChunkKey(cx, cz))) continue;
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
            blockStore.getBlocksBufferForChunk(cx, cz),
            (data) => handleChunkData(cx, cz, data, true),
            "high",
            worldSize,
          );
        }
      });

      return () => {
        unsubscribe();
      };
    }, [seed, worldSize, handleChunkData]);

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
        for (const q of queuedChunks.current.values()) {
          removeChunkListener(q.cx, q.cz);
        }

        activeRegions.current.clear();
        chunkGeometries.current.clear();
        regionChunks.current.clear();
        regionBandGroups.current.clear();
        regionPlantMeshes.current.clear();
        cullingDirtyRef.current = true;
        lastCamSecRef.current = { cx: -99999, band: -99999, cz: -99999 };
        urgentRegions.current.clear();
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
      const currentUrgentRegions = urgentRegions.current;
      const currentDirtyRegions = dirtyRegions.current;
      const currentBandGroups = regionBandGroups.current;
      const currentPlantMeshes = regionPlantMeshes.current;

      return () => {
        currentActiveRegions.forEach((group) => disposeGroup(group));
        currentActiveRegions.clear();
        currentQueuedChunks.clear();
        currentChunkGeos.clear();
        currentRegionChunks.clear();
        currentUrgentRegions.clear();
        currentDirtyRegions.clear();
        currentBandGroups.clear();
        currentPlantMeshes.clear();
      };
    }, []);

    return <group ref={terrainGroup} name="terrain" />;
  },
);
