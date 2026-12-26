import { useRef, useEffect, useState } from "react";
import type { RefObject } from "react";
import { IS_MOBILE } from "../../utils/constants";
import { mobileControls } from "../../utils/mobileControls";
import { Hotbar } from "./Hotbar/Hotbar";
import { HealthBar } from "./HealthBar/HealthBar";
import { useHealth } from "../../hooks/useHealth";
import { ArmorBar } from "./ArmorBar/ArmorBar";

interface GameOverlayProps {
  showFPS: boolean;
  fpsTextRef: RefObject<HTMLDivElement>;
  isPaused: boolean;
  isGameStarted: boolean;
  isMenuVisible: boolean;
  isInventoryOpen: boolean;
  onOpenMenu: () => void;
  onOpenInventory: () => void;
  isPointerLocked?: boolean;
}

export const GameOverlay = ({
  showFPS,
  fpsTextRef,
  isPaused,
  isGameStarted,
  isMenuVisible,
  isInventoryOpen,
  isPointerLocked,
  onOpenMenu,
  onOpenInventory,
}: GameOverlayProps) => {
  const knobRef = useRef<HTMLDivElement>(null);
  const joystickCenter = useRef({ x: 0, y: 0 });
  const touchId = useRef<number | null>(null);
  const [isUnderwater, setIsUnderwater] = useState(false);

  const { lastDamageTime, isDead } = useHealth();
  const damageOverlayRef = useRef<HTMLDivElement>(null);

  const isPlaying = !isPaused && !isDead && isGameStarted && !isMenuVisible;

  useEffect(() => {
    const el = damageOverlayRef.current;
    if (!el || lastDamageTime === 0) return;

    el.classList.remove("active");
    void el.offsetWidth;
    el.classList.add("active");

    const timer = setTimeout(() => {
      el.classList.remove("active");
    }, 320);

    return () => clearTimeout(timer);
  }, [lastDamageTime]);

  useEffect(() => {
    const handleUnderwaterChange = (e: Event) => {
      const detail = (e as CustomEvent<{ underwater: boolean }>).detail;
      setIsUnderwater(Boolean(detail?.underwater));
    };
    window.addEventListener("player-underwater-change", handleUnderwaterChange);
    return () =>
      window.removeEventListener(
        "player-underwater-change",
        handleUnderwaterChange,
      );
  }, []);

  useEffect(() => {
    const handleGlobalTouchEnd = (e: TouchEvent) => {
      if (touchId.current === null) return;

      let isTouchActive = false;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === touchId.current) {
          isTouchActive = true;
          break;
        }
      }

      if (!isTouchActive) {
        touchId.current = null;
        if (knobRef.current) {
          knobRef.current.style.transform = `translate(-50%, -50%)`;
        }
        mobileControls.forward = 0;
        mobileControls.right = 0;
      }
    };

    window.addEventListener("touchend", handleGlobalTouchEnd);
    window.addEventListener("touchcancel", handleGlobalTouchEnd);
    return () => {
      window.removeEventListener("touchend", handleGlobalTouchEnd);
      window.removeEventListener("touchcancel", handleGlobalTouchEnd);
    };
  }, []);

  const handleJoystickTouch = (e: React.TouchEvent) => {
    if (touchId.current !== null) return;
    const touch = e.changedTouches[0];
    touchId.current = touch.identifier;

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    joystickCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoystick(touch.clientX, touch.clientY);
  };

  const handleJoystickMove = (e: React.TouchEvent) => {
    if (touchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === touchId.current) {
        updateJoystick(touch.clientX, touch.clientY);
        break;
      }
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joystickCenter.current.x;
    const dy = clientY - joystickCenter.current.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    const maxRadius = 40;
    let knobX = dx;
    let knobY = dy;

    if (distance > maxRadius) {
      knobX = (dx / distance) * maxRadius;
      knobY = (dy / distance) * maxRadius;
    }

    if (knobRef.current) {
      knobRef.current.style.transform = `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`;
    }

    mobileControls.right = knobX / maxRadius;
    mobileControls.forward = -(knobY / maxRadius);
  };

  const handleJoystickEnd = (e: React.TouchEvent) => {
    if (touchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === touchId.current) {
        touchId.current = null;
        if (knobRef.current) {
          knobRef.current.style.transform = `translate(-50%, -50%)`;
        }
        mobileControls.forward = 0;
        mobileControls.right = 0;
        break;
      }
    }
  };

  return (
    <>
      {isPlaying && isUnderwater && <div className="underwater-overlay" />}
      {showFPS && (
        <div ref={fpsTextRef} className="fps-counter">
          FPS: ...
        </div>
      )}

      {isGameStarted && !isMenuVisible && (
        <div ref={damageOverlayRef} className="damage-overlay" />
      )}

      {isGameStarted && !isMenuVisible && !isInventoryOpen && !isDead && (
        <>
          <ArmorBar />
          <HealthBar />
          <Hotbar onOpenInventory={onOpenInventory} />
        </>
      )}

      {isPlaying && !IS_MOBILE && <div className="crosshair"></div>}

      {!IS_MOBILE &&
        isGameStarted &&
        !isMenuVisible &&
        !isPaused &&
        !isInventoryOpen &&
        !isPointerLocked && (
          <div className="pointer-lock-hint">
            Кликните по экрану, чтобы вернуть прицел
          </div>
        )}

      {isPlaying && IS_MOBILE && (
        <div className="mobile-controls">
          <div
            className="joystick-zone"
            onTouchStart={handleJoystickTouch}
            onTouchMove={handleJoystickMove}
            onTouchEnd={handleJoystickEnd}
            onTouchCancel={handleJoystickEnd}
          >
            <div className="joystick-knob" ref={knobRef} />
          </div>

          <div
            className="jump-btn"
            onTouchStart={() => (mobileControls.jump = true)}
            onTouchEnd={() => (mobileControls.jump = false)}
            onTouchCancel={() => (mobileControls.jump = false)}
          >
            ▲
          </div>

          <div
            className="drop-btn-mobile"
            onTouchStart={(e) => {
              e.stopPropagation();
              window.dispatchEvent(new CustomEvent("player-drop-active"));
            }}
          >
            ⤵
          </div>

          <div
            className="pause-btn-mobile"
            onTouchStart={(e) => {
              e.stopPropagation();
              onOpenMenu();
            }}
          >
            ||
          </div>
        </div>
      )}
    </>
  );
};
