import { useCallback } from "react";
import { blockStore } from "../store/blockStore";

export const useBlockManager = () => {
  const handleBlockBreak = useCallback((x: number, y: number, z: number) => {
    blockStore.breakBlock(x, y, z);
  }, []);

  const handleBlockPlace = useCallback(
    (x: number, y: number, z: number, type: number) => {
      blockStore.placeBlock(x, y, z, type);
    },
    [],
  );

  return { handleBlockBreak, handleBlockPlace };
};
