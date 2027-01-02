import { useEffect, useRef } from "react";
import type { PointerLockControls } from "@react-three/drei";

interface UsePlayerControlsProps {
  isPaused: boolean;
  controlsRef: React.RefObject<React.ComponentRef<
    typeof PointerLockControls
  > | null>;
  setShowFPS: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenInventory?: () => void;
  onOpenChat?: (initialText?: string) => void;
  onDropActive?: (dropAll: boolean) => void;
}

export function usePlayerControls({
  isPaused,
  controlsRef,
  setShowFPS,
  onOpenInventory,
  onOpenChat,
  onDropActive,
}: UsePlayerControlsProps) {
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const isMining = useRef(false);
  const isBuilding = useRef(false);
  const mineReleaseTime = useRef(0);
  const zoomDistance = useRef(0);

  const dropHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dropIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopDropRepeat = () => {
    if (dropHoldTimerRef.current) {
      clearTimeout(dropHoldTimerRef.current);
      dropHoldTimerRef.current = null;
    }
    if (dropIntervalRef.current) {
      clearInterval(dropIntervalRef.current);
      dropIntervalRef.current = null;
    }
  };

  useEffect(() => {
    if (isPaused) {
      keysPressed.current = {};
      isMining.current = false;
      isBuilding.current = false;
      stopDropRepeat();
    }
  }, [isPaused]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") e.preventDefault();
      if (e.code === "NumpadDivide") setShowFPS((prev) => !prev);
      if (e.code === "KeyP" && !isPaused) {
        if (controlsRef.current) controlsRef.current.unlock();
      }
      if (e.code === "KeyE" && !isPaused && !e.repeat) {
        onOpenInventory?.();
      }
      if (e.code === "KeyT" && !isPaused && !e.repeat) {
        e.preventDefault();
        onOpenChat?.("");
        return;
      }
      if ((e.code === "Slash" || e.key === "/") && !isPaused && !e.repeat) {
        e.preventDefault();
        onOpenChat?.("/");
        return;
      }
      if (e.code === "KeyQ" && !isPaused && !e.repeat) {
        const dropAll = e.ctrlKey || e.metaKey;
        onDropActive?.(dropAll);

        if (!dropAll) {
          stopDropRepeat();
          dropHoldTimerRef.current = setTimeout(() => {
            dropIntervalRef.current = setInterval(() => {
              onDropActive?.(false);
            }, 95);
          }, 260);
        }
      }
      keysPressed.current[e.code] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
      if (e.code === "KeyQ") {
        stopDropRepeat();
      }
    };

    const handleBlur = () => {
      keysPressed.current = {};
      isMining.current = false;
      isBuilding.current = false;
      stopDropRepeat();
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        if (e.button === 0) {
          isMining.current = true;
          mineReleaseTime.current = 0;
        } else if (e.button === 2) {
          isBuilding.current = true;
        }
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        isMining.current = false;
        mineReleaseTime.current = performance.now();
      } else if (e.button === 2) {
        isBuilding.current = false;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      stopDropRepeat();
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [
    setShowFPS,
    isPaused,
    controlsRef,
    onOpenInventory,
    onOpenChat,
    onDropActive,
  ]);

  return {
    keysPressed,
    isMining,
    isBuilding,
    mineReleaseTime,
    zoomDistance,
  };
}
