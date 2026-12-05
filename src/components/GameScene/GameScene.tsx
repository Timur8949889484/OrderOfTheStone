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
import { MAP_SIZE, CHUNK_SIZE, IS_MOBILE } from "../../utils/constants";
import { ItemDropManager } from "../Items/ItemDropManager";
import { soundManager } from "../../utils/soundManager";
import { updateWaterAnimation } from "../../utils/materials";
import { waterFlow } from "../../utils/waterFlow";
import { gameEvents } from "../../utils/gameEvents";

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
  playerPosRef: MutableRefObject<{ x: number; y: number; z: number }>;
  handleChunkChange: (chunkX: number, chunkZ: number) => void;
  isReady?: boolean;
  onOpenInventory?: (craftSize?: 2 | 3) => void;
  setIsPointerLocked?: (locked: boolean) => void;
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
  playerPosRef,
  handleChunkChange,
  onOpenInventory,
  setIsPointerLocked,
}: GameSceneProps) => {
  const handleMiningHit = useCallback(
    (x: number, y: number, z: number, blockType: number = 2) => {
      soundManager.playHit(blockType);
      gameEvents.emit("spawn-mining-particles", { x, y, z, blockType });
    },
    [],
  );

  const handleBlockBreakWithParticles = useCallback(
    (x: number, y: number, z: number, blockType: number = 2) => {
      soundManager.playBreak(blockType);
      gameEvents.emit("spawn-break-particles", { x, y, z, blockType });
      onBlockBreak(x, y, z);
      gameEvents.emit("block-broken", {
        x: Math.round(x),
        y: Math.round(y),
        z: Math.round(z),
        blockType,
      });
    },
    [onBlockBreak],
  );

  return (
    <Canvas
      camera={{ fov: 60, near: 0.1, far: 1000 }}
      dpr={IS_MOBILE ? 1 : [1, 1.5]}
      gl={{
        powerPreference: "high-performance",
        antialias: false,
        stencil: false,
        depth: true,
      }}
    >
      <color attach="background" args={["#87CEEB"]} />

      <GpuCompiler />
      <FpsCounter fpsTextRef={fpsTextRef} />
      <DayNightCycle
        mapSize={MAP_SIZE}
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
        isGenerating={isGenerating}
      />

      <Clouds isPaused={isPaused || !isGameStarted} />

      <ParticleManager />
      <ItemDropManager
        isPaused={isPaused || !isGameStarted}
        playerPosRef={playerPosRef}
      />
      <Player
        isPaused={isPaused || isInventoryOpen || !isGameStarted}
        controlsRef={controlsRef}
        setShowFPS={setShowFPS}
        mapSize={MAP_SIZE}
        chunkSize={CHUNK_SIZE}
        onChunkChange={handleChunkChange}
        worldId={currentWorldId}
        seed={currentWorldSeed}
        posRef={playerPosRef}
        onBlockBreak={handleBlockBreakWithParticles}
        onBlockPlace={onBlockPlace}
        onMiningHit={handleMiningHit}
        onOpenInventory={onOpenInventory}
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
