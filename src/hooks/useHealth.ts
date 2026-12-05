import { useState, useEffect } from "react";
import { healthStore } from "../store/healthStore";

export function useHealth() {
  const [state, setState] = useState(() => ({
    hp: healthStore.hp,
    maxHp: healthStore.maxHp,
    isDead: healthStore.isDead,
    lastDamageTime: healthStore.lastDamageTime,
  }));

  useEffect(() => {
    const handleUpdate = () => {
      setState({
        hp: healthStore.hp,
        maxHp: healthStore.maxHp,
        isDead: healthStore.isDead,
        lastDamageTime: healthStore.lastDamageTime,
      });
    };

    return healthStore.subscribe(handleUpdate);
  }, []);

  return state;
}
