export type WorldSize = "small" | "medium" | "large";

export interface WorldSizeConfig {
  id: WorldSize;
  label: string;
  mapSize: number;
  minY: number;
  maxY: number;
  stoneDepth: number;
  waterLevel: number;
  landScaleXZ: number;
  landHeightScale: number;
  cloudMinHeight: number;
  cloudHeightSpan: number;
  voidDespawnY: number;
}

export const WORLD_SIZE_CONFIGS: Record<WorldSize, WorldSizeConfig> = {
  small: {
    id: "small",
    label: "Маленький",
    mapSize: 3330,
    minY: -26,
    maxY: 107,
    stoneDepth: 25,
    waterLevel: 3,
    landScaleXZ: 1 / 1.5,
    landHeightScale: 1 / 1.2,
    cloudMinHeight: 138,
    cloudHeightSpan: 165,
    voidDespawnY: -55,
  },
  medium: {
    id: "medium",
    label: "Средний",
    mapSize: 5000,
    minY: -31,
    maxY: 128,
    stoneDepth: 30,
    waterLevel: 4,
    landScaleXZ: 1,
    landHeightScale: 1,
    cloudMinHeight: 165,
    cloudHeightSpan: 200,
    voidDespawnY: -65,
  },
  large: {
    id: "large",
    label: "Большой",
    mapSize: 10000,
    minY: -61,
    maxY: 256,
    stoneDepth: 60,
    waterLevel: 8,
    landScaleXZ: 2,
    landHeightScale: 2,
    cloudMinHeight: 310,
    cloudHeightSpan: 240,
    voidDespawnY: -115,
  },
};

let activeWorldSize: WorldSize = "medium";

export function normalizeWorldSize(size?: string | null): WorldSize {
  if (size === "small" || size === "medium" || size === "large") {
    return size;
  }
  return "medium";
}

export function setActiveWorldSize(size?: string | null): WorldSize {
  activeWorldSize = normalizeWorldSize(size);
  return activeWorldSize;
}

export function getActiveWorldSize(): WorldSize {
  return activeWorldSize;
}

export function getWorldConfig(size?: string | null): WorldSizeConfig {
  const key = size ? normalizeWorldSize(size) : activeWorldSize;
  return WORLD_SIZE_CONFIGS[key];
}
