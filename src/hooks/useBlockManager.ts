import { useCallback } from "react";
import { blockStore } from "../store/blockStore";
import { waterFlow } from "../utils/waterFlow";
import { lavaFlow } from "../utils/lavaFlow";

export const useBlockManager = () => {
  const handleBlockBreak = useCallback((x: number, y: number, z: number) => {
    blockStore.breakBlock(x, y, z);
    waterFlow.notifyNeighbors(x, y, z);
    lavaFlow.notifyNeighbors(x, y, z);
  }, []);

  const handleBlockPlace = useCallback(
    (x: number, y: number, z: number, type: number) => {
      blockStore.placeBlock(x, y, z, type);
      waterFlow.notifyNeighbors(x, y, z);
      lavaFlow.notifyNeighbors(x, y, z);
    },
    [],
  );

  return { handleBlockBreak, handleBlockPlace };
};
