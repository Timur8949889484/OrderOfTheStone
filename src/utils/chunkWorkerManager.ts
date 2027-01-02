import { getActiveWorldSize, type WorldSize } from "./worldConfig";
import { IS_MOBILE } from "./constants";
import { packChunkKey } from "./coordKey";

const hardwareThreads = navigator.hardwareConcurrency || 4;
const NUM_WORKERS = Math.max(
  1,
  Math.min(IS_MOBILE ? 1 : 8, hardwareThreads - 1),
);

export interface ChunkBandData {
  band: number;
  pos: ArrayBuffer;
  uv: ArrayBuffer;
  col: ArrayBuffer;
  light?: ArrayBuffer;
  layer?: ArrayBuffer;
  ind: ArrayBuffer;
}

export interface ChunkWorkerResponse {
  chunkX: number;
  chunkZ: number;
  requestId?: number;
  type?: string;
  blockTypeMap?: ArrayBuffer;
  blockMapMaxY?: number;
  geometryBands?: ChunkBandData[];
  cutoutBands?: ChunkBandData[];
  visMasks?: ArrayBuffer;
  plantGeometry?: {
    pos: ArrayBuffer;
    uv: ArrayBuffer;
    col: ArrayBuffer;
    light?: ArrayBuffer;
    layer?: ArrayBuffer;
    ind: ArrayBuffer;
  };
  waterGeometry?: {
    pos: ArrayBuffer;
    uv: ArrayBuffer;
    col: ArrayBuffer;
    light?: ArrayBuffer;
    layer?: ArrayBuffer;
    ind: ArrayBuffer;
  };
  fireGeometry?: {
    pos: ArrayBuffer;
    uv: ArrayBuffer;
    col: ArrayBuffer;
    light?: ArrayBuffer;
    layer?: ArrayBuffer;
    ind: ArrayBuffer;
  };
  lavaGeometry?: {
    pos: ArrayBuffer;
    uv: ArrayBuffer;
    col: ArrayBuffer;
    light?: ArrayBuffer;
    ind: ArrayBuffer;
  };
}

type ChunkCallback = (data: ChunkWorkerResponse) => void;
type Priority = "high" | "normal";

interface QueuedChunkTask {
  key: number;
  chunkX: number;
  chunkZ: number;
  chunkSize: number;
  seed: string | undefined;
  worldSize: WorldSize;
  modifiedBlocksBuffer: Int32Array;
  requestId: number;
  priority: Priority;
}
let ironBarsMask: Uint8Array | null = null;

export function setIronBarsMask(mask: Uint8Array) {
  ironBarsMask = mask;
}
const workers: Worker[] = [];
const workerBusy: boolean[] = [];
const lastWorkerForChunk = new Map<number, number>();
const listeners = new Map<number, ChunkCallback>();
const latestRequestIds = new Map<number, number>();
const pendingQueue: QueuedChunkTask[] = [];
let globalRequestId = 0;

function pickFreeWorker(chunkKey: number): number {
  const preferred = lastWorkerForChunk.get(chunkKey);
  if (preferred !== undefined && !workerBusy[preferred]) {
    return preferred;
  }
  for (let i = 0; i < workers.length; i++) {
    if (!workerBusy[i]) return i;
  }
  return -1;
}

function dispatchNext() {
  while (pendingQueue.length > 0) {
    const nextTask = pendingQueue[0];
    const workerIdx = pickFreeWorker(nextTask.key);
    if (workerIdx === -1) break;

    pendingQueue.shift();
    workerBusy[workerIdx] = true;
    workers[workerIdx].postMessage({
      chunkX: nextTask.chunkX,
      chunkZ: nextTask.chunkZ,
      chunkSize: nextTask.chunkSize,
      seed: nextTask.seed,
      worldSize: nextTask.worldSize,
      modifiedBlocksBuffer: nextTask.modifiedBlocksBuffer,
      requestId: nextTask.requestId,
      ironBarsMask,
    });
  }
}

for (let i = 0; i < NUM_WORKERS; i++) {
  const worker = new Worker(
    new URL("../components/Chunk/chunk.worker.ts", import.meta.url),
    {
      type: "module",
    },
  );

  worker.onmessage = (e: MessageEvent) => {
    if (!e.data || typeof e.data !== "object") return;
    const payload = e.data as ChunkWorkerResponse;
    if (payload.type === "vite-hmr") return;

    workerBusy[i] = false;

    const key = packChunkKey(payload.chunkX, payload.chunkZ);
    lastWorkerForChunk.set(key, i);

    if (payload.requestId === latestRequestIds.get(key)) {
      const callback = listeners.get(key);
      if (callback) {
        callback(payload);
      }
    }

    dispatchNext();
  };

  worker.onerror = (err) => {
    console.error("Chunk worker error:", err);
    workerBusy[i] = false;
    dispatchNext();
  };

  workers.push(worker);
  workerBusy.push(false);
}

export const requestChunkData = (
  chunkX: number,
  chunkZ: number,
  chunkSize: number,
  seed: string | undefined,
  modifiedBlocksBuffer: Int32Array,
  onData: ChunkCallback,
  priority: Priority = "normal",
  worldSize: WorldSize = getActiveWorldSize(),
) => {
  const key = packChunkKey(chunkX, chunkZ);
  const requestId = ++globalRequestId;
  listeners.set(key, onData);
  latestRequestIds.set(key, requestId);

  const existingIdx = pendingQueue.findIndex((t) => t.key === key);
  if (existingIdx !== -1) {
    pendingQueue.splice(existingIdx, 1);
  }

  const task: QueuedChunkTask = {
    key,
    chunkX,
    chunkZ,
    chunkSize,
    seed,
    worldSize,
    modifiedBlocksBuffer,
    requestId,
    priority,
  };

  if (priority === "high") {
    const firstNormalIdx = pendingQueue.findIndex((t) => t.priority !== "high");
    if (firstNormalIdx === -1) {
      pendingQueue.push(task);
    } else {
      pendingQueue.splice(firstNormalIdx, 0, task);
    }
  } else {
    pendingQueue.push(task);
  }

  dispatchNext();
};

export const removeChunkListener = (chunkX: number, chunkZ: number) => {
  const key = packChunkKey(chunkX, chunkZ);
  listeners.delete(key);
  latestRequestIds.delete(key);
  lastWorkerForChunk.delete(key);

  const idx = pendingQueue.findIndex((t) => t.key === key);
  if (idx !== -1) {
    pendingQueue.splice(idx, 1);
  }
};
