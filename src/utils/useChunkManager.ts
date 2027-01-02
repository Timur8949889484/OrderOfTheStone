import { useState, useEffect, useRef, useCallback } from "react";
import { settingsStore } from "../store/settingsStore";

function countCircleChunks(radius: number): number {
  const maxRadius = radius <= 2 ? radius + 1 : radius;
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
  const hasTriggeredBakeRef = useRef(false);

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
    hasTriggeredBakeRef.current = false;
  }, [worldId]);

  useEffect(() => {
    if (!worldId || !isGenerating || isReady) return;

    let bakeFallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const finishLoading = () => {
      if (bakeFallbackTimer) {
        clearTimeout(bakeFallbackTimer);
        bakeFallbackTimer = null;
      }
      setProgress(100);
      setStage("ready");
      setIsReady(true);
    };

    const totalTargets = countCircleChunks(settingsStore.renderDistance);

    const handleChunkLoaded = (e: Event) => {
      const { detail } = e as CustomEvent;
      if (detail.x === undefined || hasTriggeredBakeRef.current) return;

      loadedChunksRef.current.add(`${detail.x},${detail.z}`);

      const pct = Math.floor(
        (loadedChunksRef.current.size / totalTargets) * 90,
      );
      setProgress(Math.min(pct, 90));

      if (loadedChunksRef.current.size >= totalTargets) {
        hasTriggeredBakeRef.current = true;
        setStage("baking");
        window.dispatchEvent(new CustomEvent("gpu-compile"));

        // Страховочный таймер, если слабый GPU задержит событие
        bakeFallbackTimer = setTimeout(finishLoading, 2500);
      }
    };

    const handleGpuComplete = () => {
      if (hasTriggeredBakeRef.current) {
        finishLoading();
      }
    };

    window.addEventListener("chunk-loaded", handleChunkLoaded);
    window.addEventListener("gpu-compile-complete", handleGpuComplete);
    return () => {
      if (bakeFallbackTimer) clearTimeout(bakeFallbackTimer);
      window.removeEventListener("chunk-loaded", handleChunkLoaded);
      window.removeEventListener("gpu-compile-complete", handleGpuComplete);
    };
  }, [worldId, isGenerating, isReady]);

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
