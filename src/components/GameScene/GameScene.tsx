import { useCallback, useEffect, useRef } from "react";
import type {
  RefObject,
  MutableRefObject,
  Dispatch,
  SetStateAction,
  ComponentRef,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PointerLockControls } from "@react-three/drei";
import { TerrainManager } from "../Chunk/TerrainManager";
import { Player } from "../Player/Player";
import { Clouds } from "../Clouds/Clouds";
import { DayNightCycle } from "../DayNightCycle/DayNightCycle";
import { FpsCounter } from "./FpsCounter";
import { AdaptiveQuality } from "./AdaptiveQuality";
import { ParticleManager } from "./ParticleManager";
import { FireSmokeManager } from "./FireSmokeManager";
import {
  BLOCK_SIZE,
  CHUNK_SIZE,
  IS_MOBILE,
  BLOCK_TORCH,
  BLOCK_TORCH_EAST,
  BLOCK_TORCH_WEST,
  BLOCK_TORCH_SOUTH,
  BLOCK_TORCH_NORTH,
  isFurnaceBlock,
  isChestBlock,
  isDoorBlock,
  getDoorState,
  BLOCK_OAK_DOOR,
  BLOCK_IRON_DOOR,
  isPressurePlateBlock,
  getPressurePlateBaseId,
  isButtonBlock,
  getButtonBaseId,
  getButtonFace,
  isTrapdoorBlock,
  BLOCK_IRON_BARS,
  BLOCK_LADDER_EAST,
  BLOCK_LADDER_WEST,
  BLOCK_LADDER_SOUTH,
  BLOCK_LADDER_NORTH,
  isLadderBlock,
  isTorchBlock,
  isPlantBlock,
  BLOCK_SUGAR_CANE,
  isSugarCaneBlock,
  isCakeBlock,
  BLOCK_LEVER,
  isLeverBlock,
  getLeverFace,
  canHarvestBlock,
  isBedBlock,
  getBedState,
  getBedOtherHalfOffset,
  BLOCK_OAK_LEAVES,
  BLOCK_OAK_LOG,
  BLOCK_FIRE,
  BLOCK_FIRE_EAST,
  BLOCK_FIRE_WEST,
  BLOCK_FIRE_SOUTH,
  BLOCK_FIRE_NORTH,
  BLOCK_FIRE_CEIL,
  isFireBlock,
} from "../../utils/constants";
import { getGlobalBlock } from "../../store/chunkStore";
import { furnaceStore } from "../../store/furnaceStore";
import { chestStore } from "../../store/chestStore";
import { ItemDropManager } from "../Items/ItemDropManager";
import { soundManager } from "../../utils/soundManager";
import {
  updateWaterAnimation,
  updateFireAnimation,
  updateLavaAnimation,
} from "../../utils/materials";
import { waterFlow } from "../../utils/waterFlow";
import { lavaFlow } from "../../utils/lavaFlow";
import { gameEvents } from "../../utils/gameEvents";
import { HeldItem } from "../Player/HeldItem";
import { farmStore } from "../../store/farmStore";
import { fireStore } from "../../store/fireStore";
import { pressurePlateStore } from "../../store/pressurePlateStore";
import { buttonStore } from "../../store/buttonStore";
import { leverStore } from "../../store/leverStore";
import { inventoryStore } from "../../store/inventoryStore";
import { FallingBlockManager } from "./FallingBlockManager";
import { ChestLidAnimator } from "./ChestLidAnimator";
import { ArrowManager } from "../Items/ArrowManager";
import { EggManager } from "../Items/EggManager";
import { getWorldConfig, type WorldSize } from "../../utils/worldConfig";
import { blockStore } from "../../store/blockStore";
import { MobManager } from "../Mobs/MobManager";
import { BedManager } from "./BedManager";
import { bedStore } from "../../store/bedStore";
import {
  APPLE_DROP_CHANCE,
  leafDecayStore,
  spawnAppleDrop,
} from "../../store/leafDecayStore";

export function GpuCompiler() {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const handleCompile = () => {
      timerId = setTimeout(() => {
        rafId = requestAnimationFrame(() => {
          try {
            gl.compile(scene, camera);
          } catch (error) {
            console.warn("Ошибка при запекании GPU, пропускаем:", error);
          } finally {
            window.dispatchEvent(new CustomEvent("gpu-compile-complete"));
          }
        });
      }, 220);
    };

    window.addEventListener("gpu-compile", handleCompile);
    return () => {
      if (timerId) clearTimeout(timerId);
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("gpu-compile", handleCompile);
    };
  }, [gl, scene, camera]);

  return null;
}

interface GameSceneProps {
  isPaused: boolean;
  isInventoryOpen?: boolean;
  isGameStarted: boolean;
  isGenerating: boolean;
  timeRef: MutableRefObject<number>;
  currentChunkX: number;
  currentChunkZ: number;
  onBlockBreak: (x: number, y: number, z: number) => void;
  onBlockPlace: (x: number, y: number, z: number, blockType: number) => void;
  controlsRef: RefObject<ComponentRef<typeof PointerLockControls> | null>;
  fpsTextRef: RefObject<HTMLDivElement | null>;
  setShowFPS: Dispatch<SetStateAction<boolean>>;
  handleUnlock: () => void;
  setIsPaused: (paused: boolean) => void;
  currentWorldId?: string;
  currentWorldSeed?: string;
  currentWorldSize?: WorldSize;
  playerPosRef: MutableRefObject<{ x: number; y: number; z: number }>;
  handleChunkChange: (chunkX: number, chunkZ: number) => void;
  isReady?: boolean;
  onOpenInventory?: (craftSize?: 2 | 3) => void;
  onOpenChat?: (initialText?: string) => void;
  setIsPointerLocked?: (locked: boolean) => void;
  onOpenFurnace?: (furnaceKey: string) => void;
  onOpenChest?: (
    chestKey: string,
    isDouble: boolean,
    x: number,
    y: number,
    z: number,
  ) => void;
}
function MobileFramePacer({
  isActive,
  fps = 60,
}: {
  isActive: boolean;
  fps?: number;
}) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!IS_MOBILE || !isActive) return;
    let rafId = 0;
    let lastTime = 0;
    // -2 мс запаса, чтобы на 60 Гц экранах не пропускать каждый второй кадр
    const minInterval = 1000 / fps - 2;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (now - lastTime >= minInterval) {
        lastTime = now;
        invalidate();
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isActive, fps, invalidate]);

  return null;
}
function WaterAnimator({
  isPaused,
  isGenerating,
  playerPosRef,
}: {
  isPaused: boolean;
  isGenerating: boolean;
  playerPosRef: MutableRefObject<{ x: number; y: number; z: number }>;
}) {
  const waterTimeRef = useRef(0);
  const flowAccumRef = useRef(0);
  const lavaFlowAccumRef = useRef(0);
  const tickCountRef = useRef(0);
  const furnaceAccumRef = useRef(0);
  const farmAccumRef = useRef(0);

  useEffect(() => {
    if (!isGenerating) {
      waterFlow.reset();
      lavaFlow.reset();
    }
  }, [isGenerating]);

  useFrame((_, delta) => {
    if (isPaused) return;
    const dt = Math.min(delta, 0.1);
    if (isGenerating) {
      pressurePlateStore.tick(playerPosRef.current, dt);
      buttonStore.tick(dt);
      leafDecayStore.tick(dt);

      furnaceAccumRef.current += dt;
      if (furnaceAccumRef.current >= 0.25) {
        furnaceStore.tick(furnaceAccumRef.current);
        furnaceAccumRef.current = 0;
      }

      farmAccumRef.current += dt;
      if (farmAccumRef.current >= 0.5) {
        farmStore.tick(farmAccumRef.current);
        fireStore.tick(farmAccumRef.current);
        farmAccumRef.current = 0;
      }
    }

    waterTimeRef.current += dt;
    updateWaterAnimation(waterTimeRef.current);
    updateFireAnimation(waterTimeRef.current);
    updateLavaAnimation(waterTimeRef.current);

    flowAccumRef.current += dt;
    if (flowAccumRef.current >= 0.12) {
      flowAccumRef.current = 0;
      tickCountRef.current += 1;
      waterFlow.tick(tickCountRef.current % 3 === 0);
    }

    lavaFlowAccumRef.current += dt;
    if (lavaFlowAccumRef.current >= 0.65) {
      lavaFlowAccumRef.current = 0;
      lavaFlow.tick();
    }
  });

  return null;
}
const ATTACHED_TORCH_OFFSETS: readonly [
  dx: number,
  dy: number,
  dz: number,
  torchType: number,
][] = [
  [0, 1, 0, BLOCK_TORCH],
  [1, 0, 0, BLOCK_TORCH_EAST],
  [-1, 0, 0, BLOCK_TORCH_WEST],
  [0, 0, 1, BLOCK_TORCH_SOUTH],
  [0, 0, -1, BLOCK_TORCH_NORTH],
];
const ATTACHED_FIRE_OFFSETS: readonly [
  dx: number,
  dy: number,
  dz: number,
  fireType: number,
][] = [
  [0, 1, 0, BLOCK_FIRE],
  [1, 0, 0, BLOCK_FIRE_EAST],
  [-1, 0, 0, BLOCK_FIRE_WEST],
  [0, 0, 1, BLOCK_FIRE_SOUTH],
  [0, 0, -1, BLOCK_FIRE_NORTH],
  [0, -1, 0, BLOCK_FIRE_CEIL],
];
const ATTACHED_BUTTON_OFFSETS: readonly [
  dx: number,
  dy: number,
  dz: number,
  expectedFace: number,
][] = [
  [1, 0, 0, 0],
  [-1, 0, 0, 1],
  [0, 1, 0, 2],
  [0, -1, 0, 3],
  [0, 0, 1, 4],
  [0, 0, -1, 5],
];
const ATTACHED_LADDER_OFFSETS: readonly [
  dx: number,
  dy: number,
  dz: number,
  expectedLadder: number,
][] = [
  [1, 0, 0, BLOCK_LADDER_EAST],
  [-1, 0, 0, BLOCK_LADDER_WEST],
  [0, 0, 1, BLOCK_LADDER_SOUTH],
  [0, 0, -1, BLOCK_LADDER_NORTH],
];
export const GameScene = ({
  isPaused,
  isInventoryOpen = false,
  isGameStarted,
  isGenerating,
  timeRef,
  currentChunkX,
  currentChunkZ,
  onBlockBreak,
  onBlockPlace,
  controlsRef,
  fpsTextRef,
  setShowFPS,
  handleUnlock,
  setIsPaused,
  currentWorldId,
  currentWorldSeed,
  currentWorldSize,
  playerPosRef,
  handleChunkChange,
  onOpenInventory,
  onOpenFurnace,
  onOpenChest,
  onOpenChat,
  setIsPointerLocked,
}: GameSceneProps) => {
  const worldCfg = getWorldConfig(currentWorldSize);

  const handleMiningHit = useCallback(
    (
      x: number,
      y: number,
      z: number,
      blockType: number = 2,
      nx?: number,
      ny?: number,
      nz?: number,
    ) => {
      if (isFireBlock(blockType)) return;
      soundManager.playHit(blockType);
      if (!isTorchBlock(blockType)) {
        gameEvents.emit("spawn-mining-particles", {
          x,
          y,
          z,
          blockType,
          nx,
          ny,
          nz,
        });
      }
    },
    [],
  );

  const swingSignalRef = useRef(0);

  const handleBlockPlaceWithSwing = useCallback(
    (x: number, y: number, z: number, blockType: number) => {
      swingSignalRef.current += 1;
      onBlockPlace(x, y, z, blockType);
      if (isChestBlock(blockType)) {
        chestStore.onChestPlaced(x, y, z, blockType);
      }
      if (isFireBlock(blockType)) {
        fireStore.addFire(x, y, z);
      }
    },
    [onBlockPlace],
  );

  const handleBlockBreakWithParticles = useCallback(
    (x: number, y: number, z: number, blockType: number = 2) => {
      const bx = Math.round(x);
      const by = Math.round(y);
      const bz = Math.round(z);
      if (blockStore.isBlockBroken(bx, by, bz)) return;

      if (
        !isDoorBlock(blockType) &&
        !isPressurePlateBlock(blockType) &&
        !isButtonBlock(blockType) &&
        !isTrapdoorBlock(blockType) &&
        !isLadderBlock(blockType) &&
        !isFireBlock(blockType) &&
        blockType !== BLOCK_IRON_BARS
      ) {
        soundManager.playBreak(blockType);
      }
      const isNaturalLeaf =
        blockType === BLOCK_OAK_LEAVES &&
        blockStore.getBlock(bx, by, bz) === undefined;

      if (!isTorchBlock(blockType) && !isFireBlock(blockType)) {
        gameEvents.emit("spawn-break-particles", { x, y, z, blockType });
      }
      onBlockBreak(x, y, z);
      if (isFireBlock(blockType)) {
        fireStore.removeFire(bx, by, bz);
      }
      for (const [dx, dy, dz, expectedFire] of ATTACHED_FIRE_OFFSETS) {
        const fx = bx + dx;
        const fy = by + dy;
        const fz = bz + dz;
        if (getGlobalBlock(fx, fy, fz) === expectedFire) {
          fireStore.removeFire(fx, fy, fz);
          onBlockBreak(fx, fy, fz);
        }
      }

      if (isNaturalLeaf && Math.random() < APPLE_DROP_CHANCE) {
        spawnAppleDrop(bx, by, bz);
      }
      if (blockType === BLOCK_OAK_LOG) {
        leafDecayStore.onLogBroken(bx, by, bz);
      }
      farmStore.removeBlock(bx, by, bz);
      if (isPressurePlateBlock(blockType)) {
        pressurePlateStore.removePlate(bx, by, bz);
      }
      if (isButtonBlock(blockType)) {
        buttonStore.removeButton(bx, by, bz, blockType);
      }
      if (isLeverBlock(blockType)) {
        leverStore.removeLever(bx, by, bz, blockType);
      }
      if (isSugarCaneBlock(blockType)) {
        let cy = by + 1;
        while (getGlobalBlock(bx, cy, bz) === BLOCK_SUGAR_CANE) {
          onBlockBreak(bx, cy, bz);
          farmStore.removeBlock(bx, cy, bz);
          gameEvents.emit("spawn-break-particles", {
            x: bx,
            y: cy,
            z: bz,
            blockType: BLOCK_SUGAR_CANE,
          });
          gameEvents.emit("block-broken", {
            x: bx,
            y: cy,
            z: bz,
            blockType: BLOCK_SUGAR_CANE,
          });
          cy++;
        }
      }
      if (isBedBlock(blockType)) {
        const bSt = getBedState(blockType);
        if (bSt) {
          const [ox, oz] = getBedOtherHalfOffset(bSt);
          const otherX = bx + ox;
          const otherZ = bz + oz;
          if (isBedBlock(getGlobalBlock(otherX, by, otherZ))) {
            onBlockBreak(otherX, by, otherZ);
          }
        }
        bedStore.clearIfMatches(bx, by, bz);
      }
      if (isDoorBlock(blockType)) {
        const dSt = getDoorState(blockType);
        if (dSt) {
          const otherY = dSt.isTop ? by - 1 : by + 1;
          if (isDoorBlock(getGlobalBlock(bx, otherY, bz))) {
            onBlockBreak(bx, otherY, bz);
          }
        }
      }

      if (isFurnaceBlock(blockType)) {
        const contents = furnaceStore.removeFurnace(x, y, z);
        for (const item of contents) {
          gameEvents.emit("drop-item", {
            blockType: item.blockType,
            count: item.count,
            pickupDelay: 0.3,
            x: bx * BLOCK_SIZE,
            y: (by - 0.5) * BLOCK_SIZE,
            z: bz * BLOCK_SIZE,
            vx: (Math.random() - 0.5) * 2.5,
            vy: 3.5 + Math.random() * 1.5,
            vz: (Math.random() - 0.5) * 2.5,
          });
        }
      }

      if (isChestBlock(blockType)) {
        const contents = chestStore.removeChest(x, y, z, blockType);
        for (const item of contents) {
          gameEvents.emit("drop-item", {
            blockType: item.blockType,
            count: item.count,
            pickupDelay: 0.1,
            x: bx * BLOCK_SIZE,
            y: (by - 0.5) * BLOCK_SIZE,
            z: bz * BLOCK_SIZE,
            vx: (Math.random() - 0.5) * 2.5,
            vy: 3.5 + Math.random() * 1.5,
            vz: (Math.random() - 0.5) * 2.5,
          });
        }
      }

      for (const [dx, dy, dz, expectedTorch] of ATTACHED_TORCH_OFFSETS) {
        const tx = bx + dx;
        const ty = by + dy;
        const tz = bz + dz;
        if (getGlobalBlock(tx, ty, tz) === expectedTorch) {
          onBlockBreak(tx, ty, tz);
          soundManager.playBreak(expectedTorch);
          gameEvents.emit("block-broken", {
            x: tx,
            y: ty,
            z: tz,
            blockType: BLOCK_TORCH,
          });
        }
      }
      for (const [dx, dy, dz, expectedFace] of ATTACHED_BUTTON_OFFSETS) {
        const btx = bx + dx;
        const bty = by + dy;
        const btz = bz + dz;
        const nb = getGlobalBlock(btx, bty, btz);
        if (isButtonBlock(nb) && getButtonFace(nb) === expectedFace) {
          buttonStore.removeButton(btx, bty, btz, nb);
          onBlockBreak(btx, bty, btz);
          gameEvents.emit("block-broken", {
            x: btx,
            y: bty,
            z: btz,
            blockType: getButtonBaseId(nb),
          });
        }
      }
      for (const [dx, dy, dz, expectedFace] of ATTACHED_BUTTON_OFFSETS) {
        const lx = bx + dx;
        const ly = by + dy;
        const lz = bz + dz;
        const nb = getGlobalBlock(lx, ly, lz);
        const lFace = getLeverFace(nb);
        const normFace = lFace === 6 ? 2 : lFace === 7 ? 3 : lFace;
        if (isLeverBlock(nb) && normFace === expectedFace) {
          leverStore.removeLever(lx, ly, lz, nb);
          onBlockBreak(lx, ly, lz);
          gameEvents.emit("block-broken", {
            x: lx,
            y: ly,
            z: lz,
            blockType: BLOCK_LEVER,
          });
        }
      }
      for (const [dx, dy, dz, expectedLadder] of ATTACHED_LADDER_OFFSETS) {
        const lx = bx + dx;
        const ly = by + dy;
        const lz = bz + dz;
        if (getGlobalBlock(lx, ly, lz) === expectedLadder) {
          onBlockBreak(lx, ly, lz);
          gameEvents.emit("block-broken", {
            x: lx,
            y: ly,
            z: lz,
            blockType: BLOCK_LADDER_EAST,
          });
        }
      }
      const aboveBlock = getGlobalBlock(bx, by + 1, bz);
      if (isDoorBlock(aboveBlock)) {
        const dSt = getDoorState(aboveBlock);
        if (dSt && !dSt.isTop) {
          onBlockBreak(bx, by + 1, bz);
          if (isDoorBlock(getGlobalBlock(bx, by + 2, bz))) {
            onBlockBreak(bx, by + 2, bz);
          }
          gameEvents.emit("block-broken", {
            x: bx,
            y: by + 1,
            z: bz,
            blockType: dSt.isIron ? BLOCK_IRON_DOOR : BLOCK_OAK_DOOR,
          });
        }
      } else if (isPressurePlateBlock(aboveBlock)) {
        pressurePlateStore.removePlate(bx, by + 1, bz);
        onBlockBreak(bx, by + 1, bz);
        gameEvents.emit("block-broken", {
          x: bx,
          y: by + 1,
          z: bz,
          blockType: getPressurePlateBaseId(aboveBlock),
        });
      } else if (isCakeBlock(aboveBlock)) {
        onBlockBreak(bx, by + 1, bz);
      } else if (isSugarCaneBlock(aboveBlock)) {
        let cy = by + 1;
        while (getGlobalBlock(bx, cy, bz) === BLOCK_SUGAR_CANE) {
          onBlockBreak(bx, cy, bz);
          farmStore.removeBlock(bx, cy, bz);
          soundManager.playBreak(BLOCK_SUGAR_CANE);
          gameEvents.emit("spawn-break-particles", {
            x: bx,
            y: cy,
            z: bz,
            blockType: BLOCK_SUGAR_CANE,
          });
          gameEvents.emit("block-broken", {
            x: bx,
            y: cy,
            z: bz,
            blockType: BLOCK_SUGAR_CANE,
          });
          cy++;
        }
      } else if (isPlantBlock(aboveBlock)) {
        onBlockBreak(bx, by + 1, bz);
        farmStore.removeBlock(bx, by + 1, bz);
        soundManager.playBreak(aboveBlock);
        gameEvents.emit("block-broken", {
          x: bx,
          y: by + 1,
          z: bz,
          blockType: aboveBlock,
        });
      }

      if (
        canHarvestBlock(inventoryStore.getActiveItem()?.blockType, blockType)
      ) {
        gameEvents.emit("block-broken", {
          x: bx,
          y: by,
          z: bz,
          blockType,
        });
      }
    },
    [onBlockBreak],
  );

  const shouldFreezeLoop = !isGenerating || (isGameStarted && isPaused);

  return (
    <Canvas
      frameloop={IS_MOBILE || shouldFreezeLoop ? "demand" : "always"}
      camera={{ fov: 60, near: 0.1, far: 1100 }}
      dpr={IS_MOBILE ? [1, 1.5] : 1}
      gl={{
        powerPreference: IS_MOBILE ? "default" : "high-performance",
        antialias: false,
        alpha: false,
        stencil: false,
        depth: true,
      }}
    >
      <color attach="background" args={["#87CEEB"]} />

      <GpuCompiler />
      <MobileFramePacer isActive={!shouldFreezeLoop} fps={60} />
      <FpsCounter fpsTextRef={fpsTextRef} />
      <AdaptiveQuality
        isActive={
          !isPaused && !isInventoryOpen && isGameStarted && isGenerating
        }
      />
      <DayNightCycle
        mapSize={worldCfg.mapSize}
        isPaused={isPaused || !isGameStarted}
        timeRef={timeRef}
      />

      <WaterAnimator
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
        playerPosRef={playerPosRef}
      />

      <TerrainManager
        playerChunkX={currentChunkX}
        playerChunkZ={currentChunkZ}
        seed={currentWorldSeed}
        worldSize={currentWorldSize}
        isGenerating={isGenerating}
      />

      <Clouds isPaused={isPaused || !isGameStarted} />
      <ParticleManager />
      <FireSmokeManager
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
        playerPosRef={playerPosRef}
      />
      <FallingBlockManager
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
      />
      <ChestLidAnimator
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
      />
      <BedManager isGenerating={isGenerating} />
      <ArrowManager
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
        playerPosRef={playerPosRef}
      />
      <EggManager
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
      />
      <MobManager
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
        playerPosRef={playerPosRef}
      />
      <ItemDropManager
        isPaused={isPaused || !isGameStarted}
        playerPosRef={playerPosRef}
      />
      <Player
        isPaused={isPaused || isInventoryOpen || !isGameStarted}
        controlsRef={controlsRef}
        setShowFPS={setShowFPS}
        mapSize={worldCfg.mapSize}
        chunkSize={CHUNK_SIZE}
        onChunkChange={handleChunkChange}
        worldId={currentWorldId}
        seed={currentWorldSeed}
        posRef={playerPosRef}
        onBlockBreak={handleBlockBreakWithParticles}
        onMiningHit={handleMiningHit}
        onOpenInventory={onOpenInventory}
        onOpenFurnace={onOpenFurnace}
        onOpenChest={onOpenChest}
        onBlockPlace={handleBlockPlaceWithSwing}
        onOpenChat={onOpenChat}
        timeRef={timeRef}
      />
      <HeldItem
        visible={isGameStarted && !isInventoryOpen}
        isPaused={isPaused || isInventoryOpen || !isGameStarted}
        playerPosRef={playerPosRef}
        swingSignalRef={swingSignalRef}
      />

      {!IS_MOBILE && (
        <PointerLockControls
          ref={controlsRef}
          selector="#unclickable"
          onLock={() => {
            setIsPaused(false);
            setIsPointerLocked?.(true);
          }}
          onUnlock={handleUnlock}
        />
      )}
    </Canvas>
  );
};
