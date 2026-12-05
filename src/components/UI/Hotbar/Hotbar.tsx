// src/components/UI/Hotbar/Hotbar.tsx
import { useEffect, useRef, useState } from "react";
import { useInventory } from "../../../hooks/useInventory";
import {
  inventoryStore,
  TORCH_COOLDOWN_MS,
} from "../../../store/inventoryStore";
import { getBlockIconUrl } from "../../../utils/materials";
import { IS_MOBILE, isTorchBlock } from "../../../utils/constants";
import "./Hotbar.scss";

interface HotbarProps {
  onOpenInventory?: () => void;
}

export function Hotbar({ onOpenInventory }: HotbarProps) {
  const { hotbarSlots, activeIndex, torchCooldownEnd } = useInventory();
  const [, setIconTick] = useState(0);
  const cooldownRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  useEffect(() => {
    const onIconsUpdated = () => setIconTick((t) => t + 1);
    window.addEventListener("block-icons-updated", onIconsUpdated);
    return () =>
      window.removeEventListener("block-icons-updated", onIconsUpdated);
  }, []);

  useEffect(() => {
    let rafId = 0;

    const updateCooldownOverlays = () => {
      const now = performance.now();
      const remaining = Math.max(0, torchCooldownEnd - now);
      const ratio = Math.min(1, remaining / TORCH_COOLDOWN_MS);

      cooldownRefs.current.forEach((el) => {
        if (ratio > 0) {
          el.style.display = "block";
          el.style.height = `${ratio * 100}%`;
        } else {
          el.style.display = "none";
          el.style.height = "0%";
        }
      });

      if (remaining > 0) {
        rafId = requestAnimationFrame(updateCooldownOverlays);
      }
    };

    updateCooldownOverlays();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [torchCooldownEnd, hotbarSlots]);

  return (
    <div className="hotbar-container">
      <div className="hotbar">
        {hotbarSlots.map((slot, index) => {
          const isActive = index === activeIndex;
          const isTorch = slot ? isTorchBlock(slot.blockType) : false;

          return (
            <div
              key={index}
              className={`hotbar-slot ${isActive ? "active" : ""}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                inventoryStore.setActiveSlot(index);
              }}
            >
              {slot && (
                <>
                  <img
                    src={getBlockIconUrl(slot.blockType)}
                    alt=""
                    className="slot-item"
                    draggable={false}
                  />
                  {isTorch && (
                    <div
                      className="slot-cooldown"
                      ref={(el) => {
                        if (el) cooldownRefs.current.set(index, el);
                        else cooldownRefs.current.delete(index);
                      }}
                    />
                  )}
                  {slot.count > 1 && (
                    <span className="slot-count">{slot.count}</span>
                  )}
                </>
              )}
            </div>
          );
        })}

        {IS_MOBILE && onOpenInventory && (
          <div
            className="hotbar-slot hotbar-inventory-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              onOpenInventory();
            }}
          >
            •••
          </div>
        )}
      </div>
    </div>
  );
}
