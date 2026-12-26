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
import { ParticleManager } from "./ParticleManager";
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
  isTorchBlock,
  isPlantBlock,
  canHarvestBlock,
} from "../../utils/constants";
import { getGlobalBlock } from "../../store/chunkStore";
import { furnaceStore } from "../../store/furnaceStore";
import { ItemDropManager } from "../Items/ItemDropManager";
import { soundManager } from "../../utils/soundManager";
import { updateWaterAnimation } from "../../utils/materials";
import { waterFlow } from "../../utils/waterFlow";
import { gameEvents } from "../../utils/gameEvents";
import { HeldItem } from "../Player/HeldItem";
import { farmStore } from "../../store/farmStore";
import { inventoryStore } from "../../store/inventoryStore";
import { FallingBlockManager } from "./FallingBlockManager";
import { ArrowManager } from "../Items/ArrowManager";
import { getWorldConfig, type WorldSize } from "../../utils/worldConfig";
import { blockStore } from "../../store/blockStore";
import { MobManager } from "../Mobs/MobManager";

export function GpuCompiler() {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    const handleCompile = () => {
      setTimeout(() => {
        try {
          gl.compile(scene, camera);
          gl.render(scene, camera);
        } catch (error) {
          console.warn("Ошибка при запекании GPU, пропускаем:", error);
        } finally {
          window.dispatchEvent(new CustomEvent("gpu-compile-complete"));
        }
      }, 150);
    };

    window.addEventListener("gpu-compile", handleCompile);
    return () => window.removeEventListener("gpu-compile", handleCompile);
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
  setIsPointerLocked?: (locked: boolean) => void;
  onOpenFurnace?: (furnaceKey: string) => void;
}

function WaterAnimator({
  isPaused,
  isGenerating,
}: {
  isPaused: boolean;
  isGenerating: boolean;
}) {
  const waterTimeRef = useRef(0);
  const flowAccumRef = useRef(0);
  const tickCountRef = useRef(0);

  useEffect(() => {
    if (!isGenerating) {
      waterFlow.reset();
    }
  }, [isGenerating]);

  useFrame((_, delta) => {
    if (isPaused) return;
    const dt = Math.min(delta, 0.1);
    if (isGenerating) {
      furnaceStore.tick(dt);
      farmStore.tick(dt);
    }

    waterTimeRef.current += dt;
    updateWaterAnimation(waterTimeRef.current);

    flowAccumRef.current += dt;
    if (flowAccumRef.current >= 0.12) {
      flowAccumRef.current = 0;
      tickCountRef.current += 1;
      waterFlow.tick(tickCountRef.current % 3 === 0);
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
    },
    [onBlockPlace],
  );

  const handleBlockBreakWithParticles = useCallback(
    (x: number, y: number, z: number, blockType: number = 2) => {
      const bx = Math.round(x);
      const by = Math.round(y);
      const bz = Math.round(z);
      if (blockStore.isBlockBroken(bx, by, bz)) return;

      soundManager.playBreak(blockType);
      if (!isTorchBlock(blockType)) {
        gameEvents.emit("spawn-break-particles", { x, y, z, blockType });
      }
      onBlockBreak(x, y, z);
      farmStore.removeBlock(bx, by, bz);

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

      const aboveBlock = getGlobalBlock(bx, by + 1, bz);
      if (isPlantBlock(aboveBlock)) {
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

  return (
    <Canvas
      camera={{ fov: 60, near: 0.1, far: 1400 }}
      dpr={IS_MOBILE ? [1, 2] : [1, 1.25]}
      gl={{
        powerPreference: "high-performance",
        antialias: true,
        stencil: false,
        depth: true,
      }}
    >
      <color attach="background" args={["#87CEEB"]} />

      <GpuCompiler />
      <FpsCounter fpsTextRef={fpsTextRef} />
      <DayNightCycle
        mapSize={worldCfg.mapSize}
        isPaused={isPaused || !isGameStarted}
        timeRef={timeRef}
      />

      <WaterAnimator
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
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
      <FallingBlockManager
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
      />
      <ArrowManager
        isPaused={isPaused || !isGameStarted}
        isGenerating={isGenerating}
        playerPosRef={playerPosRef}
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
        onBlockPlace={handleBlockPlaceWithSwing}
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
