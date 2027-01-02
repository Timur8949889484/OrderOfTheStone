export interface GameEventMap {
  "spawn-mining-particles": {
    x: number;
    y: number;
    z: number;
    blockType: number;
    nx?: number;
    ny?: number;
    nz?: number;
  };
  "spawn-break-particles": {
    x: number;
    y: number;
    z: number;
    blockType: number;
  };
  "block-broken": {
    x: number;
    y: number;
    z: number;
    blockType: number;
  };
  "drop-item": {
    blockType: number;
    count?: number;
    pickupDelay?: number;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
  };
  "player-drop-active": { dropAll?: boolean } | undefined;
  "player-drop-specific": { blockType: number; count: number };
  "player-respawn": undefined;
  "player-swing": undefined;
  "chest-anim": { x: number; y: number; z: number; open: boolean };
  "region-rebuilt": { rKey: number };
  "player-underwater-change": { underwater: boolean };
  "player-burning-change": { burning: boolean };
  "spawn-smoke-burst": { x: number; y: number; z: number; count?: number };
  "chunk-loaded": { x: number; z: number };
  "gpu-compile": undefined;
  "gpu-compile-complete": undefined;
  "block-icons-updated": undefined;
  "shoot-arrow": {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    isCritical: boolean;
  };
  "throw-egg": {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
  };
  "sleep-fade": { opacity: number };
}

type Listener<T> = (payload: T) => void;
type EventArgs<K extends keyof GameEventMap> = undefined extends GameEventMap[K]
  ? [payload?: GameEventMap[K]]
  : [payload: GameEventMap[K]];

class GameEventBus {
  private listeners = new Map<keyof GameEventMap, Set<Listener<never>>>();

  on<K extends keyof GameEventMap>(
    event: K,
    listener: Listener<GameEventMap[K]>,
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<never>);
    return () => {
      set.delete(listener as Listener<never>);
    };
  }

  emit<K extends keyof GameEventMap>(event: K, ...args: EventArgs<K>): void {
    const set = this.listeners.get(event);
    if (!set) return;
    const payload = args[0] as GameEventMap[K];
    set.forEach((listener) => {
      (listener as Listener<GameEventMap[K]>)(payload);
    });
  }
}

export const gameEvents = new GameEventBus();
