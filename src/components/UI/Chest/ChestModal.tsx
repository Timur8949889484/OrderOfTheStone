import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInventory } from "../../../hooks/useInventory";
import { useChest } from "../../../hooks/useChest";
import { chestStore } from "../../../store/chestStore";
import {
  inventoryStore,
  HOTBAR_SIZE,
  TORCH_COOLDOWN_MS,
} from "../../../store/inventoryStore";
import { getBlockIconUrl } from "../../../utils/materials";
import { IS_MOBILE, isTorchBlock } from "../../../utils/constants";

interface ChestModalProps {
  chestKey: string;
  isDouble: boolean;
  onClose: () => void;
}

export function ChestModal({ chestKey, isDouble, onClose }: ChestModalProps) {
  const { slots, cursorItem, activeIndex, torchCooldownEnd } = useInventory();
  const chestSlots = useChest(chestKey, isDouble);

  const [, setIconTick] = useState(0);
  const [singleMode, setSingleMode] = useState(false);
  const cursorRef = useRef<HTMLDivElement>(null);
  const pointerPosRef = useRef({ x: -9999, y: -9999 });
  const cooldownRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  useEffect(() => {
    const onIconsUpdated = () => setIconTick((t) => t + 1);
    window.addEventListener("block-icons-updated", onIconsUpdated);
    return () =>
      window.removeEventListener("block-icons-updated", onIconsUpdated);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "KeyE" || e.code === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useLayoutEffect(() => {
    if (!IS_MOBILE && cursorRef.current) {
      cursorRef.current.style.left = `${pointerPosRef.current.x}px`;
      cursorRef.current.style.top = `${pointerPosRef.current.y}px`;
    }
  }, [cursorItem]);

  useEffect(() => {
    let rafId = 0;

    const updateCooldowns = () => {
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
        rafId = requestAnimationFrame(updateCooldowns);
      }
    };

    updateCooldowns();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [torchCooldownEnd, slots]);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (IS_MOBILE) return;
    pointerPosRef.current = { x: e.clientX, y: e.clientY };
    if (cursorRef.current) {
      cursorRef.current.style.left = `${e.clientX}px`;
      cursorRef.current.style.top = `${e.clientY}px`;
    }
  };

  const renderChestSlot = (index: number) => {
    const slot = chestSlots[index];
    return (
      <div
        key={`chest-${index}`}
        className="inv-slot"
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerPosRef.current = { x: e.clientX, y: e.clientY };
          if (e.shiftKey && slot) {
            chestStore.quickMoveToInventory(chestKey, isDouble, index);
            return;
          }
          const isRight = e.button === 2 || (IS_MOBILE && singleMode);
          chestStore.clickSlot(chestKey, isDouble, index, isRight);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {slot && (
          <>
            <img
              src={getBlockIconUrl(slot.blockType)}
              alt=""
              className="inv-slot-item"
              draggable={false}
            />
            {slot.count > 1 && (
              <span className="inv-slot-count">{slot.count}</span>
            )}
          </>
        )}
      </div>
    );
  };

  const renderInvSlot = (index: number, isHotbar: boolean) => {
    const slot = slots[index];
    const isTorch = slot ? isTorchBlock(slot.blockType) : false;
    const isActiveHotbar = isHotbar && index === activeIndex;

    return (
      <div
        key={index}
        className={`inv-slot ${isActiveHotbar ? "active-hotbar" : ""}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerPosRef.current = { x: e.clientX, y: e.clientY };
          if (e.shiftKey && slot) {
            chestStore.quickMoveFromInventory(chestKey, isDouble, index);
            return;
          }
          const isRight = e.button === 2 || (IS_MOBILE && singleMode);
          inventoryStore.clickSlot(index, isRight);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {slot && (
          <>
            <img
              src={getBlockIconUrl(slot.blockType)}
              alt=""
              className="inv-slot-item"
              draggable={false}
            />
            {isTorch && (
              <div
                className="inv-slot-cooldown"
                ref={(el) => {
                  if (el) cooldownRefs.current.set(index, el);
                  else cooldownRefs.current.delete(index);
                }}
              />
            )}
            {slot.count > 1 && (
              <span className="inv-slot-count">{slot.count}</span>
            )}
          </>
        )}
      </div>
    );
  };

  const backpackIndices = Array.from(
    { length: slots.length - HOTBAR_SIZE },
    (_, i) => i + HOTBAR_SIZE,
  );
  const hotbarIndices = Array.from({ length: HOTBAR_SIZE }, (_, i) => i);

  return (
    <div
      className="inventory-backdrop"
      onPointerMove={handlePointerMove}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="inventory-layout"
        style={
          isDouble
            ? ({
                "--inv-slot-size": IS_MOBILE
                  ? "min(34px, 7.6dvh, 8.6vw)"
                  : "min(56px, 7.6vh, 9vw)",
              } as React.CSSProperties)
            : undefined
        }
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="inventory-window">
          <div className="inventory-header">
            <span className="inventory-title">
              {isDouble ? "БОЛЬШОЙ СУНДУК" : "СУНДУК"}
            </span>

            <div className="inventory-header-right">
              {IS_MOBILE && (
                <button
                  type="button"
                  className={`inv-mode-btn ${singleMode ? "active" : ""}`}
                  onClick={() => setSingleMode((v) => !v)}
                >
                  {singleMode ? "По 1" : "Всё"}
                </button>
              )}
              {IS_MOBILE && cursorItem && (
                <div className="inv-held-preview">
                  <img
                    src={getBlockIconUrl(cursorItem.blockType)}
                    alt=""
                    className="inv-slot-item"
                    draggable={false}
                  />
                  {cursorItem.count > 1 && (
                    <span className="inv-slot-count">{cursorItem.count}</span>
                  )}
                </div>
              )}
              <button
                type="button"
                className="inventory-close-btn"
                onClick={onClose}
              >
                ✕
              </button>
              {cursorItem && (
                <button
                  type="button"
                  className="inv-drop-btn"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const dropped = inventoryStore.takeCursorItem();
                    if (dropped) {
                      window.dispatchEvent(
                        new CustomEvent("player-drop-specific", {
                          detail: dropped,
                        }),
                      );
                    }
                  }}
                >
                  Выбросить
                </button>
              )}
            </div>
          </div>

          <div className="inventory-grid">
            {chestSlots.map((_, idx) => renderChestSlot(idx))}
          </div>

          <div className="furnace-section-label">Инвентарь</div>

          <div className="inventory-grid backpack-grid">
            {backpackIndices.map((idx) => renderInvSlot(idx, false))}
          </div>

          <div className="inventory-divider" />

          <div className="inventory-grid hotbar-grid">
            {hotbarIndices.map((idx) => renderInvSlot(idx, true))}
          </div>
        </div>
      </div>

      {!IS_MOBILE && cursorItem && (
        <div className="inv-cursor-item" ref={cursorRef}>
          <img
            src={getBlockIconUrl(cursorItem.blockType)}
            alt=""
            className="inv-slot-item"
            draggable={false}
          />
          {cursorItem.count > 1 && (
            <span className="inv-slot-count">{cursorItem.count}</span>
          )}
        </div>
      )}
    </div>
  );
}
