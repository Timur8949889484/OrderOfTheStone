import { useState, useRef, useEffect } from "react";
import type { RefObject } from "react";
import type { PointerLockControls } from "@react-three/drei";
import type { World } from "../components/UI/MainMenu/types";
import { IS_MOBILE } from "../utils/constants";
import { inventoryStore } from "../store/inventoryStore";
import { gameEvents } from "../utils/gameEvents";

export interface ActiveChestState {
  key: string;
  isDouble: boolean;
  x: number;
  y: number;
  z: number;
}

export const useGameState = (
  controlsRef: RefObject<React.ComponentRef<typeof PointerLockControls>>,
) => {
  const [isPaused, setIsPaused] = useState(true);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInitialText, setChatInitialText] = useState("");
  const [activeFurnaceKey, _setActiveFurnaceKey] = useState<string | null>(
    null,
  );
  const activeFurnaceKeyRef = useRef<string | null>(null);

  const setActiveFurnaceKey = (key: string | null) => {
    activeFurnaceKeyRef.current = key;
    _setActiveFurnaceKey(key);
  };
  const [activeChest, _setActiveChest] = useState<ActiveChestState | null>(
    null,
  );
  const activeChestRef = useRef<ActiveChestState | null>(null);
  const setActiveChest = (chest: ActiveChestState | null) => {
    activeChestRef.current = chest;
    _setActiveChest(chest);
  };
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [showFPS, setShowFPS] = useState(false);
  const [canResume, setCanResume] = useState(true);
  const [isGameStarted, setIsGameStarted] = useState(false);
  const [isMenuVisible, setIsMenuVisible] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentWorld, setCurrentWorld] = useState<World | null>(null);

  const fpsTextRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInventoryOpenRef = useRef(false);
  const isChatOpenRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const enterFullscreen = async () => {
    if (!IS_MOBILE) return;
    try {
      const doc = document.documentElement;
      if (doc.requestFullscreen && !document.fullscreenElement) {
        await doc.requestFullscreen();
      }
      if (screen.orientation && "lock" in screen.orientation) {
        await (screen.orientation as { lock?: (o: string) => Promise<void> })
          .lock?.("landscape")
          .catch(() => {});
      }
    } catch (err) {
      console.warn("Полноэкранный режим не поддерживается", err);
    }
  };

  const tryLockPointer = () => {
    if (IS_MOBILE || !controlsRef.current) return;
    try {
      const ctrl = controlsRef.current as unknown as {
        domElement?: HTMLElement;
        lock: () => void;
      };
      if (ctrl.domElement?.requestPointerLock) {
        const res = ctrl.domElement.requestPointerLock() as unknown;
        if (res && typeof (res as Promise<void>).catch === "function") {
          (res as Promise<void>).catch(() => {});
        }
      } else {
        ctrl.lock();
      }
    } catch {
      // Игнорируем отказ браузера на авто-захват (пользователь кликнет по экрану)
    }
  };

  const startUnlockCooldown = () => {
    setCanResume(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCanResume(true);
    }, 1300);
  };

  const handleStartLock = () => {
    setIsGameStarted(true);
    isInventoryOpenRef.current = false;
    setIsInventoryOpen(false);
    enterFullscreen();
    setActiveFurnaceKey(null);
    setActiveChest(null);
    isChatOpenRef.current = false;
    setIsChatOpen(false);
    if (IS_MOBILE) {
      setIsPaused(false);
    } else {
      tryLockPointer();
    }
  };

  const handleMenuComplete = () => setIsMenuVisible(false);

  const handleResume = () => {
    if (!canResume) return;
    isInventoryOpenRef.current = false;
    setIsInventoryOpen(false);
    enterFullscreen();
    setActiveFurnaceKey(null);
    setActiveChest(null);
    isChatOpenRef.current = false;
    setIsChatOpen(false);
    if (IS_MOBILE) {
      setIsPaused(false);
    } else {
      tryLockPointer();
    }
  };

  const handleUnlock = () => {
    setIsPointerLocked(false);
    startUnlockCooldown();

    if (
      isInventoryOpenRef.current ||
      isChatOpenRef.current ||
      activeFurnaceKeyRef.current !== null ||
      activeChestRef.current !== null
    ) {
      return;
    }

    setIsPaused(true);

    if (IS_MOBILE && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const openInventory = (craftSize: 2 | 3 = 2) => {
    const safeSize: 2 | 3 = craftSize === 3 ? 3 : 2;
    inventoryStore.setCraftSize(safeSize);
    isInventoryOpenRef.current = true;
    setIsInventoryOpen(true);

    if (!IS_MOBILE && controlsRef.current) {
      controlsRef.current.unlock();
    }
  };

  const closeInventory = () => {
    inventoryStore.returnAllTempItems();
    inventoryStore.setCraftSize(2);
    isInventoryOpenRef.current = false;
    setIsInventoryOpen(false);

    if (IS_MOBILE) {
      enterFullscreen();
    } else {
      tryLockPointer();
    }
  };

  const openFurnace = (furnaceKey: string) => {
    isInventoryOpenRef.current = false;
    setIsInventoryOpen(false);
    setActiveFurnaceKey(furnaceKey);

    if (!IS_MOBILE && controlsRef.current) {
      controlsRef.current.unlock();
    }
  };

  const closeFurnace = () => {
    inventoryStore.returnAllTempItems();
    setActiveFurnaceKey(null);

    if (IS_MOBILE) {
      enterFullscreen();
    } else {
      tryLockPointer();
    }
  };

  const openChest = (
    chestKey: string,
    isDouble: boolean,
    x: number,
    y: number,
    z: number,
  ) => {
    isInventoryOpenRef.current = false;
    setIsInventoryOpen(false);
    setActiveFurnaceKey(null);
    setActiveChest({ key: chestKey, isDouble, x, y, z });
    gameEvents.emit("chest-anim", { x, y, z, open: true });

    if (!IS_MOBILE && controlsRef.current) {
      controlsRef.current.unlock();
    }
  };

  const closeChest = () => {
    inventoryStore.returnAllTempItems();
    const prev = activeChestRef.current;
    setActiveChest(null);
    if (prev) {
      gameEvents.emit("chest-anim", {
        x: prev.x,
        y: prev.y,
        z: prev.z,
        open: false,
      });
    }

    if (IS_MOBILE) {
      enterFullscreen();
    } else {
      tryLockPointer();
    }
  };
  const openChat = (initialText = "") => {
    setChatInitialText(initialText);
    isChatOpenRef.current = true;
    setIsChatOpen(true);

    if (!IS_MOBILE && controlsRef.current) {
      controlsRef.current.unlock();
    }
  };

  const closeChat = () => {
    isChatOpenRef.current = false;
    setIsChatOpen(false);
    setChatInitialText("");

    if (IS_MOBILE) {
      enterFullscreen();
    } else {
      tryLockPointer();
    }
  };
  return {
    isPaused,
    setIsPaused,
    isInventoryOpen,
    setIsInventoryOpen,
    isPointerLocked,
    setIsPointerLocked,
    tryLockPointer,
    openInventory,
    closeInventory,
    showFPS,
    setShowFPS,
    canResume,
    isGameStarted,
    setIsGameStarted,
    isMenuVisible,
    setIsMenuVisible,
    isGenerating,
    setIsGenerating,
    currentWorld,
    setCurrentWorld,
    fpsTextRef,
    handleStartLock,
    handleMenuComplete,
    handleResume,
    handleUnlock,
    activeFurnaceKey,
    setActiveFurnaceKey,
    openFurnace,
    closeFurnace,
    activeChest,
    setActiveChest,
    openChest,
    closeChest,
    isChatOpen,
    setIsChatOpen,
    chatInitialText,
    openChat,
    closeChat,
  };
};
