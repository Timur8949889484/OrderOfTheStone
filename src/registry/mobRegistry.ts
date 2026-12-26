import { BLOCK_SIZE } from "../utils/constants";

export type MobKind = "pig";

export interface MobDef {
  kind: MobKind;
  maxHp: number;
  width: number;
  height: number;
  walkSpeed: number;
  panicSpeed: number;
  eyeHeight: number;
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
  },
};

export function getMobDef(kind: MobKind): MobDef {
  return MOB_REGISTRY[kind];
}
