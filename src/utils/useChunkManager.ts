import { useState, useEffect, useRef, useCallback } from "react";
import { settingsStore } from "../store/settingsStore";

function countCircleChunks(radius: number): number {
  const maxRadius = radius + 1;
  const maxDistSq = maxRadius * maxRadius;
  let count = 0;
  for (let dx = -maxRadius; dx <= maxRadius; dx++) {
    for (let dz = -maxRadius; dz <= maxRadius; dz++) {
      if (dx * dx + dz * dz <= maxDistSq) count++;
    }
  }
  return count;
}

export function useChunkManager(
  startChunkX: number,
  startChunkZ: number,
  isGenerating: boolean,
  worldId?: string | null,
) {
  const [progress, setProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [stage, setStage] = useState<"generating" | "baking" | "ready">(
    "generating",
  );

  const [currentChunkX, setCurrentChunkX] = useState(startChunkX);
  const [currentChunkZ, setCurrentChunkZ] = useState(startChunkZ);
  const [prevWorldId, setPrevWorldId] = useState<string | null | undefined>(
    worldId,
  );

  const loadedChunksRef = useRef<Set<string>>(new Set());

  if (worldId !== prevWorldId) {
    setPrevWorldId(worldId);
    setCurrentChunkX(startChunkX);
    setCurrentChunkZ(startChunkZ);
    setProgress(0);
    setIsReady(false);
    setStage("generating");
  }

  useEffect(() => {
    loadedChunksRef.current.clear();
  }, [worldId]);

  useEffect(() => {
    if (!worldId || !isGenerating || isReady) return;

    const handleChunkLoaded = (e: Event) => {
      const { detail } = e as CustomEvent;
      if (detail.x !== undefined) {
        loadedChunksRef.current.add(`${detail.x},${detail.z}`);

        if (stage === "generating") {
          const radius = settingsStore.renderDistance;
          const totalTargets = countCircleChunks(radius);

          const pct = Math.floor(
            (loadedChunksRef.current.size / totalTargets) * 90,
          );
          setProgress(Math.min(pct, 90));

          if (loadedChunksRef.current.size >= totalTargets) {
            setStage("baking");
            window.dispatchEvent(new CustomEvent("gpu-compile"));
          }
        }
      }
    };

    window.addEventListener("chunk-loaded", handleChunkLoaded);
    return () => window.removeEventListener("chunk-loaded", handleChunkLoaded);
  }, [worldId, isGenerating, isReady, stage]);

  useEffect(() => {
    const handleGpuComplete = () => {
      if (stage === "baking") {
        setProgress(100);
        setStage("ready");
        setIsReady(true);
      }
    };
    window.addEventListener("gpu-compile-complete", handleGpuComplete);
    return () =>
      window.removeEventListener("gpu-compile-complete", handleGpuComplete);
  }, [stage]);

  const handleChunkChange = useCallback(
    (chunkX: number, chunkZ: number) => {
      if (!isReady) return;
      setCurrentChunkX(chunkX);
      setCurrentChunkZ(chunkZ);
    },
    [isReady],
  );

  return {
    handleChunkChange,
    progress,
    isReady,
    stage,
    currentChunkX,
    currentChunkZ,
  };
}
