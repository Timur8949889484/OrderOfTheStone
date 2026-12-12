import { useState, useRef, useEffect } from "react";
import type { RefObject } from "react";
import type { PointerLockControls } from "@react-three/drei";
import type { World } from "../components/UI/MainMenu/types";
import { IS_MOBILE } from "../utils/constants";
import { inventoryStore } from "../store/inventoryStore";

export const useGameState = (
  controlsRef: RefObject<React.ComponentRef<typeof PointerLockControls>>,
) => {
  const [isPaused, setIsPaused] = useState(true);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [activeFurnaceKey, _setActiveFurnaceKey] = useState<string | null>(
    null,
  );
  const activeFurnaceKeyRef = useRef<string | null>(null);

  const setActiveFurnaceKey = (key: string | null) => {
    activeFurnaceKeyRef.current = key;
    _setActiveFurnaceKey(key);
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

    if (IS_MOBILE) {
      setIsPaused(false);
    } else {
      tryLockPointer();
    }
  };

  const handleUnlock = () => {
    setIsPointerLocked(false);
    startUnlockCooldown();

    if (isInventoryOpenRef.current || activeFurnaceKeyRef.current !== null) {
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
  };
};
