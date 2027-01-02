import { useRef, useEffect, useCallback } from "react";
import { supabase } from "../utils/supabase";
import type { World } from "../components/UI/MainMenu/types";
import { blockStore } from "../store/blockStore";
import { inventoryStore } from "../store/inventoryStore";
import { queryClient } from "../main";

export const useWorldSave = (currentWorld: World | null) => {
  const currentWorldIdRef = useRef<string | null>(null);
  const playerPosRef = useRef({ x: 0, y: 25, z: 0 });
  const timeRef = useRef(0);

  const lastSavedBlockVersionRef = useRef(0);
  const lastSavedInvVersionRef = useRef(0);
  const lastSavedPosRef = useRef<{ x: number; y: number; z: number } | null>(
    null,
  );
  const lastSavedTimeRef = useRef(0);

  const saveWorldData = useCallback(async () => {
    const worldId = currentWorldIdRef.current;
    if (!worldId || worldId === "guest") return;

    const blockVer = blockStore.version;
    const invVer = inventoryStore.version;
    const blocksChanged = blockVer !== lastSavedBlockVersionRef.current;
    const invChanged = invVer !== lastSavedInvVersionRef.current;

    const pos = playerPosRef.current;
    const lastPos = lastSavedPosRef.current;
    const posChanged =
      !lastPos ||
      Math.abs(pos.x - lastPos.x) > 0.01 ||
      Math.abs(pos.y - lastPos.y) > 0.01 ||
      Math.abs(pos.z - lastPos.z) > 0.01;

    const timeNow = timeRef.current;
    const timeChanged = Math.abs(timeNow - lastSavedTimeRef.current) >= 1;

    if (!blocksChanged && !invChanged && !posChanged && !timeChanged) {
      return;
    }

    const payload: Record<string, unknown> = {
      player_pos: { ...pos },
      time_of_day: timeNow,
    };

    if (blocksChanged) {
      payload.modified_blocks = blockStore.getBlocksArray();
    }
    if (invChanged) {
      payload.inventory = inventoryStore.slots;
    }

    const { error } = await supabase
      .from("worlds")
      .update(payload)
      .eq("id", worldId);

    if (error) {
      console.error("Ошибка сохранения мира:", error);
      return;
    }

    lastSavedBlockVersionRef.current = blockVer;
    lastSavedInvVersionRef.current = invVer;
    lastSavedPosRef.current = { ...pos };
    lastSavedTimeRef.current = timeNow;

    queryClient.invalidateQueries({ queryKey: ["worlds"] });
  }, []);

  useEffect(() => {
    if (!currentWorld) return;

    currentWorldIdRef.current = currentWorld.id;
    lastSavedBlockVersionRef.current = blockStore.version;
    lastSavedInvVersionRef.current = inventoryStore.version;
    lastSavedPosRef.current = currentWorld.player_pos
      ? { ...currentWorld.player_pos }
      : null;
    lastSavedTimeRef.current = currentWorld.time_of_day || 0;

    const saveInterval = setInterval(() => {
      void saveWorldData();
    }, 25000);

    const handleBeforeUnload = () => {
      void saveWorldData();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void saveWorldData();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(saveInterval);
      void saveWorldData();
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [currentWorld, saveWorldData]);

  return { currentWorldIdRef, playerPosRef, timeRef, saveWorldData };
};
