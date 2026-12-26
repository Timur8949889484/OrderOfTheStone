import { BLOCK_SIZE, CHUNK_SIZE, IS_MOBILE } from "../utils/constants";

export const MIN_RENDER_DISTANCE = 1;
export const DEFAULT_RENDER_DISTANCE = IS_MOBILE ? 6 : 15;
export const MAX_RENDER_DISTANCE = IS_MOBILE ? 10 : 20;

const STORAGE_KEY = "order_of_the_stone_render_distance";

type SettingsListener = () => void;

function clampRenderDistance(value: number): number {
  return Math.max(
    MIN_RENDER_DISTANCE,
    Math.min(MAX_RENDER_DISTANCE, Math.round(value)),
  );
}

function loadInitialRenderDistance(): number {
  if (typeof window === "undefined") return DEFAULT_RENDER_DISTANCE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULT_RENDER_DISTANCE;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_RENDER_DISTANCE;
    return clampRenderDistance(parsed);
  } catch {
    return DEFAULT_RENDER_DISTANCE;
  }
}

class SettingsStore {
  public renderDistance: number = loadInitialRenderDistance();
  private listeners = new Set<SettingsListener>();

  setRenderDistance(value: number) {
    const next = clampRenderDistance(value);
    if (next === this.renderDistance) return;

    this.renderDistance = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Игнорируем, если localStorage недоступен
    }
    this.notify();
  }

  resetRenderDistance() {
    this.setRenderDistance(DEFAULT_RENDER_DISTANCE);
  }

  getFogEnd(): number {
    return this.renderDistance * CHUNK_SIZE * BLOCK_SIZE;
  }

  getFogStart(): number {
    return Math.floor(this.getFogEnd() * 0.6);
  }

  subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

export const settingsStore = new SettingsStore();
