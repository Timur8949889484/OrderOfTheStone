import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mobileControls } from "../../../utils/mobileControls";

const euler = new THREE.Euler(0, 0, 0, "YXZ");
const PI_2 = Math.PI / 2;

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
      mobileControls.mineCoords = null; // При паузе обнуляем
      if (holdTimeout.current) clearTimeout(holdTimeout.current);
      return;
    }

    const handleTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.closest(".joystick-zone") ||
        target.closest(".jump-btn") ||
        target.closest(".pause-btn-mobile") ||
        target.closest(".hotbar")
      ) {
        return;
      }

      if (touchId.current !== null) return;

      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.clientX > window.innerWidth / 2) {
          touchId.current = touch.identifier;

          startTouch.current = { x: touch.clientX, y: touch.clientY };
          lastTouch.current = { x: touch.clientX, y: touch.clientY };
          isSwiping.current = false;
          touchStartTime.current = performance.now();

          // ЗАПОМИНАЕМ КООРДИНАТЫ ПАЛЬЦА ДЛЯ СТРОЙКИ/ДОБЫЧИ
          mobileControls.mineCoords = { x: touch.clientX, y: touch.clientY };

          holdTimeout.current = setTimeout(() => {
            if (!isSwiping.current && touchId.current !== null) {
              mobileControls.isMining = true;
            }
          }, 200);

          break;
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (touchId.current === null || !startTouch.current || !lastTouch.current)
        return;

      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === touchId.current) {
          const dxStart = touch.clientX - startTouch.current.x;
          const dyStart = touch.clientY - startTouch.current.y;
          const distance = Math.sqrt(dxStart * dxStart + dyStart * dyStart);

          if (!isSwiping.current && distance > 10) {
            isSwiping.current = true;
            if (holdTimeout.current) clearTimeout(holdTimeout.current);
            mobileControls.isMining = false;
            // ВАЖНО: Мы больше НЕ обнуляем mineCoords здесь!
            mobileControls.mineReleaseTime = performance.now();
          }

          // ВСЕГДА обновляем координаты, даже при свайпе.
          // Это позволяет обводке скользить по блокам вслед за пальцем!
          mobileControls.mineCoords = { x: touch.clientX, y: touch.clientY };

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
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (touchId.current === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchId.current) {
          if (holdTimeout.current) clearTimeout(holdTimeout.current);

          const touchDuration = performance.now() - touchStartTime.current;

          // Короткий тап без свайпа = установка блока
          if (!isSwiping.current) {
            if (touchDuration < 200) {
              mobileControls.isBuilding = true;
            }
          }

          touchId.current = null;
          mobileControls.isMining = false;
          // ВАЖНО: Не обнуляем mineCoords! Пусть рамка остается на последнем месте.
          mobileControls.mineReleaseTime = performance.now();
        }
      }
    };

    document.addEventListener("touchstart", handleTouchStart, {
      passive: false,
    });
    document.addEventListener("touchmove", handleTouchMove, { passive: false });
    document.addEventListener("touchend", handleTouchEnd, { passive: false });
    document.addEventListener("touchcancel", handleTouchEnd, {
      passive: false,
    });

    const handleInterrupt = () => {
      touchId.current = null;
      mobileControls.isMining = false;
      mobileControls.isBuilding = false;
      mobileControls.mineCoords = null; // При прерывании обнуляем
      mobileControls.mineReleaseTime = performance.now();
      if (holdTimeout.current) clearTimeout(holdTimeout.current);
    };

    window.addEventListener("blur", handleInterrupt);
    document.addEventListener("contextmenu", (e) => e.preventDefault());

    return () => {
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
      document.removeEventListener("touchcancel", handleTouchEnd);
      window.removeEventListener("blur", handleInterrupt);
    };
  }, [camera, isPaused]);
}
