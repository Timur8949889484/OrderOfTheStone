import { useEffect, useState } from "react";
import { furnaceStore, type FurnaceState } from "../store/furnaceStore";

export function useFurnace(furnaceKey: string | null): FurnaceState {
  const [state, setState] = useState<FurnaceState>(() =>
    furnaceKey
      ? { ...furnaceStore.getFurnace(furnaceKey) }
      : {
          input: null,
          fuel: null,
          output: null,
          burnTimeRemaining: 0,
          burnTimeTotal: 0,
          smeltProgress: 0,
        },
  );

  useEffect(() => {
    if (!furnaceKey) return;

    const sync = () => {
      const f = furnaceStore.getFurnace(furnaceKey);
      setState({
        input: f.input ? { ...f.input } : null,
        fuel: f.fuel ? { ...f.fuel } : null,
        output: f.output ? { ...f.output } : null,
        burnTimeRemaining: f.burnTimeRemaining,
        burnTimeTotal: f.burnTimeTotal,
        smeltProgress: f.smeltProgress,
      });
    };

    sync();
    return furnaceStore.subscribe(sync);
  }, [furnaceKey]);

  return state;
}
