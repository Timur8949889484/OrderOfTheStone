// src/utils/chunkWorkerManager.ts
import { getActiveWorldSize, type WorldSize } from "./worldConfig";
const hardwareThreads = navigator.hardwareConcurrency || 4;
const NUM_WORKERS = Math.max(1, hardwareThreads - 1);

export interface ChunkWorkerResponse {
  chunkX: number;
  chunkZ: number;
  requestId?: number;
  type?: string;
  blockTypeMap?: ArrayBuffer;
  geometry?: {
    pos: ArrayBuffer;
    norm: ArrayBuffer;
    uv: ArrayBuffer;
    col: ArrayBuffer;
    light?: ArrayBuffer;
    ind: ArrayBuffer;
  };
  cutoutGeometry?: {
    pos: ArrayBuffer;
    norm: ArrayBuffer;
    uv: ArrayBuffer;
    col: ArrayBuffer;
    light?: ArrayBuffer;
    ind: ArrayBuffer;
  };
  waterGeometry?: {
    pos: ArrayBuffer;
    norm: ArrayBuffer;
    uv: ArrayBuffer;
    col: ArrayBuffer;
    light?: ArrayBuffer;
    ind: ArrayBuffer;
  };
}

type ChunkCallback = (data: ChunkWorkerResponse) => void;
type Priority = "high" | "normal";

interface QueuedChunkTask {
  key: string;
  chunkX: number;
  chunkZ: number;
  chunkSize: number;
  seed: string | undefined;
  worldSize: WorldSize;
  modifiedBlocksBuffer: Int32Array;
  requestId: number;
  priority: Priority;
}

const workers: Worker[] = [];
const workerBusy: boolean[] = [];
const lastWorkerForChunk = new Map<string, number>();
const listeners = new Map<string, ChunkCallback>();
const latestRequestIds = new Map<string, number>();
const pendingQueue: QueuedChunkTask[] = [];
let globalRequestId = 0;

function pickFreeWorker(chunkKey: string): number {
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

    const key = `${payload.chunkX},${payload.chunkZ}`;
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
  const key = `${chunkX},${chunkZ}`;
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
  const key = `${chunkX},${chunkZ}`;
  listeners.delete(key);
  latestRequestIds.delete(key);

  const idx = pendingQueue.findIndex((t) => t.key === key);
  if (idx !== -1) {
    pendingQueue.splice(idx, 1);
  }
};
