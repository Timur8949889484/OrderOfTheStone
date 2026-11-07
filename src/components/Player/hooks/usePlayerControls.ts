import { useEffect, useRef } from "react";
import type { PointerLockControls } from "@react-three/drei";

interface UsePlayerControlsProps {
  isPaused: boolean;
  controlsRef: React.RefObject<React.ComponentRef<
    typeof PointerLockControls
  > | null>;
  setShowFPS: React.Dispatch<React.SetStateAction<boolean>>;
}

export function usePlayerControls({
  isPaused,
  controlsRef,
  setShowFPS,
}: UsePlayerControlsProps) {
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const isMining = useRef(false);
  const isBuilding = useRef(false); // <-- НОВОЕ
  const mineReleaseTime = useRef(0);
  const zoomDistance = useRef(0);

  useEffect(() => {
    if (isPaused) keysPressed.current = {};
  }, [isPaused]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") e.preventDefault();
      if (e.code === "NumpadDivide" || e.key === "/")
        setShowFPS((prev) => !prev);
      if ((e.code === "KeyP" || e.code === "KeyE") && !isPaused) {
        if (controlsRef.current) controlsRef.current.unlock();
      }
      keysPressed.current[e.code] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };

    const handleBlur = () => {
      keysPressed.current = {};
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        if (e.button === 0) {
          // ЛКМ
          isMining.current = true;
          mineReleaseTime.current = 0;
        } else if (e.button === 2) {
          // ПКМ - Строительство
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
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [setShowFPS, isPaused, controlsRef]);

  return {
    keysPressed,
    isMining,
    isBuilding, // Возвращаем наружу
    mineReleaseTime,
    zoomDistance,
  };
}
