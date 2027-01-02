import { BLOCK_SIZE } from "../utils/constants";

export type MobKind = "pig" | "cow" | "chicken" | "sheep";

export interface MobSpawnConfig {
  minPack: number;
  maxPack: number;
  packRadiusBlocks: number;
  maxPerSector: number;
  spawnWeight: number;
  // Диапазон размера стада по биому (min, max)
  biomePackRange: Record<string, readonly [number, number]>;
}

export interface MobDef {
  kind: MobKind;
  maxHp: number;
  width: number;
  height: number;
  walkSpeed: number;
  panicSpeed: number;
  eyeHeight: number;
  spawn: MobSpawnConfig;
}

const MC_PX = BLOCK_SIZE / 16;

export const MOB_REGISTRY: Record<MobKind, MobDef> = {
  pig: {
    kind: "pig",
    maxHp: 10, // 5 сердец как в Minecraft
    width: 0.9 * BLOCK_SIZE,
    height: 0.9 * BLOCK_SIZE,
    walkSpeed: 2.2,
    panicSpeed: 4.6,
    eyeHeight: 12 * MC_PX,
    spawn: {
      minPack: 4,
      maxPack: 10,
      packRadiusBlocks: 7,
      maxPerSector: 10,
      spawnWeight: 1,
      biomePackRange: {
        plains: [6, 10],
        forest_small: [4, 7],
        forest_medium: [4, 6],
        forest_large: [4, 6],
      },
    },
  },
  cow: {
    kind: "cow",
    maxHp: 10, // 5 сердец как в Minecraft
    width: 0.9 * BLOCK_SIZE,
    height: 1.4 * BLOCK_SIZE,
    walkSpeed: 2.0,
    panicSpeed: 4.4,
    eyeHeight: 20 * MC_PX,
    spawn: {
      minPack: 4,
      maxPack: 10,
      packRadiusBlocks: 7,
      maxPerSector: 10,
      spawnWeight: 1, // 50/50 со свинками в общем лимите
      biomePackRange: {
        plains: [6, 10],
        forest_small: [4, 7],
        forest_medium: [4, 6],
        forest_large: [4, 6],
      },
    },
  },
  chicken: {
    kind: "chicken",
    maxHp: 4, // 2 сердца как в Minecraft
    width: 0.4 * BLOCK_SIZE,
    height: 0.7 * BLOCK_SIZE,
    walkSpeed: 2.0,
    panicSpeed: 4.2,
    eyeHeight: 12 * MC_PX,
    spawn: {
      minPack: 4,
      maxPack: 10,
      packRadiusBlocks: 7,
      maxPerSector: 10,
      spawnWeight: 1, // 1/3 свиньи, 1/3 коровы, 1/3 курицы в общем лимите
      biomePackRange: {
        plains: [5, 10],
        forest_small: [4, 7],
        forest_medium: [4, 6],
        forest_large: [4, 6],
      },
    },
  },
  sheep: {
    kind: "sheep",
    maxHp: 8, // 4 сердца как в Minecraft
    width: 0.9 * BLOCK_SIZE,
    height: 1.3 * BLOCK_SIZE,
    walkSpeed: 2.0,
    panicSpeed: 4.5,
    eyeHeight: 18 * MC_PX,
    spawn: {
      minPack: 4,
      maxPack: 10,
      packRadiusBlocks: 7,
      maxPerSector: 10,
      spawnWeight: 1,
      biomePackRange: {
        plains: [6, 10],
        forest_small: [4, 7],
        forest_medium: [4, 6],
        forest_large: [4, 6],
      },
    },
  },
};

export function getMobDef(kind: MobKind): MobDef {
  return MOB_REGISTRY[kind];
}

export function pickMobKindForSpawn(): MobKind {
  const defs = Object.values(MOB_REGISTRY);
  let totalWeight = 0;
  for (const d of defs) totalWeight += d.spawn.spawnWeight;

  let r = Math.random() * totalWeight;
  for (const d of defs) {
    r -= d.spawn.spawnWeight;
    if (r <= 0) return d.kind;
  }
  return defs[0].kind;
}
