import { useEffect, useRef } from "react";
import { useHealth } from "../../../hooks/useHealth";
import "./HealthBar.scss";

const HEART_ICON_URL = `${import.meta.env.BASE_URL}textures/Heart/Heart_(texture).webp`;

export function HealthBar() {
  const { hp, maxHp, lastDamageTime } = useHealth();
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = barRef.current;
    if (!el || lastDamageTime === 0) return;

    el.classList.remove("is-hurt");
    void el.offsetWidth;
    el.classList.add("is-hurt");

    const timer = setTimeout(() => {
      el.classList.remove("is-hurt");
    }, 300);

    return () => clearTimeout(timer);
  }, [lastDamageTime]);

  const totalHearts = Math.ceil(maxHp / 2);
  const isLow = hp > 0 && hp <= 4;

  return (
    <div ref={barRef} className={`health-bar ${isLow ? "is-low" : ""}`}>
      {Array.from({ length: totalHearts }, (_, i) => {
        const fullThreshold = (i + 1) * 2;
        const halfThreshold = fullThreshold - 1;

        const state =
          hp >= fullThreshold
            ? "full"
            : hp === halfThreshold
              ? "half"
              : "empty";

        return (
          <div
            key={i}
            className="health-heart"
            style={isLow ? { animationDelay: `${(i % 4) * 0.08}s` } : undefined}
          >
            <img
              src={HEART_ICON_URL}
              alt=""
              className="heart-bg"
              draggable={false}
            />
            {state !== "empty" && (
              <img
                src={HEART_ICON_URL}
                alt=""
                className={`heart-fg ${state === "half" ? "half" : ""}`}
                draggable={false}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
