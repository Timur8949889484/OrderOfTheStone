import { useEffect, useState } from "react";
import { settingsStore } from "../store/settingsStore";

export function useSettings() {
  const [renderDistance, setRenderDistance] = useState(
    () => settingsStore.renderDistance,
  );

  useEffect(() => {
    const handleUpdate = () => {
      setRenderDistance(settingsStore.renderDistance);
    };
    return settingsStore.subscribe(handleUpdate);
  }, []);

  return { renderDistance };
}
