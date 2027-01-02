// src/components/Player/hooks/useMobileCamera.ts
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mobileControls } from "../../../utils/mobileControls";
import { gameEvents } from "../../../utils/gameEvents";

const euler = new THREE.Euler(0, 0, 0, "YXZ");
const PI_2 = Math.PI / 2;

const isUiTarget = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(".joystick-zone") ||
    target.closest(".jump-btn") ||
    target.closest(".pause-btn-mobile") ||
    target.closest(".drop-btn-mobile") ||
    target.closest(".hotbar"),
  );
};

export function useMobileCamera(camera: THREE.Camera, isPaused: boolean) {
  const touchId = useRef<number | null>(null);
  const startTouch = useRef<{ x: number; y: number } | null>(null);
  const lastTouch = useRef<{ x: number; y: number } | null>(null);

  const isSwiping = useRef(false);
  const touchStartTime = useRef<number>(0);
  const holdTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isPaused) {
      touchId.current = null;
      startTouch.current = null;
      lastTouch.current = null;
      mobileControls.isMining = false;
      mobileControls.isBuilding = false;
      mobileControls.mineCoords = null;
      if (holdTimeout.current) {
        clearTimeout(holdTimeout.current);
        holdTimeout.current = null;
      }
      return;
    }

    const handleTouchStart = (e: TouchEvent) => {
      if (touchId.current !== null) return;

      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const touchTarget = touch.target ?? e.target;

        // Игнорируем только сами кнопки интерфейса, но разрешаем всю остальную площадь экрана (и слева, и справа)
        if (isUiTarget(touchTarget)) continue;

        touchId.current = touch.identifier;
        startTouch.current = { x: touch.clientX, y: touch.clientY };
        lastTouch.current = { x: touch.clientX, y: touch.clientY };
        isSwiping.current = false;
        touchStartTime.current = performance.now();
        mobileControls.isMining = false;
        mobileControls.mineCoords = { x: touch.clientX, y: touch.clientY };

        if (holdTimeout.current) clearTimeout(holdTimeout.current);
        holdTimeout.current = setTimeout(() => {
          if (!isSwiping.current && touchId.current !== null) {
            mobileControls.isMining = true;
            mobileControls.mineReleaseTime = 0;
          }
        }, 200);

        break;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (touchId.current === null || !startTouch.current || !lastTouch.current)
        return;

      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier !== touchId.current) continue;

        // Всегда обновляем позицию пальца для луча добычи
        mobileControls.mineCoords = { x: touch.clientX, y: touch.clientY };

        // Если копание уже началось — не прерываем его при движении/ходьбе
        if (mobileControls.isMining) {
          lastTouch.current = { x: touch.clientX, y: touch.clientY };
          break;
        }

        const dxStart = touch.clientX - startTouch.current.x;
        const dyStart = touch.clientY - startTouch.current.y;
        const distance = Math.sqrt(dxStart * dxStart + dyStart * dyStart);

        if (!isSwiping.current && distance > 14) {
          isSwiping.current = true;
          if (holdTimeout.current) {
            clearTimeout(holdTimeout.current);
            holdTimeout.current = null;
          }
          mobileControls.isMining = false;
          mobileControls.mineReleaseTime = performance.now();
        }

        if (isSwiping.current) {
          const movementX = touch.clientX - lastTouch.current.x;
          const movementY = touch.clientY - lastTouch.current.y;
          const sensitivity = 0.005;

          euler.setFromQuaternion(camera.quaternion);
          euler.y -= movementX * sensitivity;
          euler.x -= movementY * sensitivity;
          euler.x = Math.max(-PI_2, Math.min(PI_2, euler.x));
          camera.quaternion.setFromEuler(euler);

          lastTouch.current = { x: touch.clientX, y: touch.clientY };
        }
        break;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (touchId.current === null) return;

      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchId.current) {
          if (holdTimeout.current) {
            clearTimeout(holdTimeout.current);
            holdTimeout.current = null;
          }

          const touchDuration = performance.now() - touchStartTime.current;

          // Короткий тап без свайпа = установка/удар/использование
          if (
            !isSwiping.current &&
            !mobileControls.isMining &&
            touchDuration < 200
          ) {
            mobileControls.isBuilding = true;
            gameEvents.emit("player-swing");
          }

          touchId.current = null;
          mobileControls.isMining = false;
          mobileControls.mineReleaseTime = performance.now();
          break;
        }
      }
    };

    const handleInterrupt = () => {
      touchId.current = null;
      mobileControls.isMining = false;
      mobileControls.isBuilding = false;
      mobileControls.mineCoords = null;
      mobileControls.mineReleaseTime = performance.now();
      if (holdTimeout.current) {
        clearTimeout(holdTimeout.current);
        holdTimeout.current = null;
      }
    };

    const handleContextMenu = (e: Event) => e.preventDefault();

    document.addEventListener("touchstart", handleTouchStart, {
      passive: false,
    });
    document.addEventListener("touchmove", handleTouchMove, { passive: false });
    document.addEventListener("touchend", handleTouchEnd, { passive: false });
    document.addEventListener("touchcancel", handleTouchEnd, {
      passive: false,
    });
    window.addEventListener("blur", handleInterrupt);
    document.addEventListener("contextmenu", handleContextMenu);

    return () => {
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
      document.removeEventListener("touchcancel", handleTouchEnd);
      window.removeEventListener("blur", handleInterrupt);
      document.removeEventListener("contextmenu", handleContextMenu);
    };
  }, [camera, isPaused]);
}
