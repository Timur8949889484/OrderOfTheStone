// src/hooks/useWorldSave.ts
import { useRef, useEffect } from "react";
import { supabase } from "../utils/supabase";
import type { World } from "../components/UI/MainMenu/types";
import { blockStore } from "../store/blockStore";
import { inventoryStore } from "../store/inventoryStore";
import { queryClient } from "../main"; // <-- ИМПОРТ КЛИЕНТА

export const useWorldSave = (currentWorld: World | null) => {
  const currentWorldIdRef = useRef<string | null>(null);
  const playerPosRef = useRef({ x: 0, y: 25, z: 0 });
  const timeRef = useRef(0);

  const saveWorldData = async () => {
    const worldId = currentWorldIdRef.current;
    if (!worldId || worldId === "guest") return;

    const blocksArray = blockStore.getBlocksArray();
    const currentInventory = inventoryStore.slots;

    const { error } = await supabase
      .from("worlds")
      .update({
        player_pos: playerPosRef.current,
        time_of_day: timeRef.current,
        modified_blocks: blocksArray,
        inventory: currentInventory,
      })
      .eq("id", worldId);

    if (error) {
      console.error("Ошибка сохранения мира:", error);
    } else {
      // Очищаем кэш миров, чтобы меню показало свежие данные
      queryClient.invalidateQueries({ queryKey: ["worlds"] });
    }
  };

  useEffect(() => {
    if (!currentWorld) return;
    currentWorldIdRef.current = currentWorld.id;

    const saveInterval = setInterval(saveWorldData, 5000);
    const handleBeforeUnload = () => saveWorldData();

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      clearInterval(saveInterval);
      saveWorldData();
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [currentWorld]);

  return { currentWorldIdRef, playerPosRef, timeRef, saveWorldData };
};
