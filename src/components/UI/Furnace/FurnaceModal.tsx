import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInventory } from "../../../hooks/useInventory";
import { useFurnace } from "../../../hooks/useFurnace";
import { furnaceStore } from "../../../store/furnaceStore";
import {
  inventoryStore,
  HOTBAR_SIZE,
  TORCH_COOLDOWN_MS,
} from "../../../store/inventoryStore";
import { getBlockIconUrl } from "../../../utils/materials";
import { IS_MOBILE, isTorchBlock } from "../../../utils/constants";
import { SMELT_TIME_SECONDS } from "../../../utils/smeltingRecipes";
import "./FurnaceModal.scss";

interface FurnaceModalProps {
  furnaceKey: string;
  onClose: () => void;
}

export function FurnaceModal({ furnaceKey, onClose }: FurnaceModalProps) {
  const { slots, cursorItem, activeIndex, torchCooldownEnd } = useInventory();
  const {
    input,
    fuel,
    output,
    burnTimeRemaining,
    burnTimeTotal,
    smeltProgress,
  } = useFurnace(furnaceKey);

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

  const burnRatio =
    burnTimeTotal > 0
      ? Math.min(1, Math.max(0, burnTimeRemaining / burnTimeTotal))
      : 0;
  const visualBurnScale =
    burnRatio > 0 ? 0.24 + Math.pow(burnRatio, 0.72) * 0.76 : 0;
  const smeltRatio = Math.min(
    1,
    Math.max(0, smeltProgress / SMELT_TIME_SECONDS),
  );

  const renderSlot = (index: number, isHotbar: boolean) => {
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
            if (furnaceStore.quickMoveFromInventory(furnaceKey, index)) return;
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
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="inventory-window furnace-window">
          <div className="inventory-header">
            <span className="inventory-title">ПЕЧЬ</span>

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

          {/* Секция переплавки */}
          <div className="furnace-section">
            <div className="furnace-left-col">
              {/* Слот сырья */}
              <div
                className="inv-slot"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  pointerPosRef.current = { x: e.clientX, y: e.clientY };
                  const isRight = e.button === 2 || (IS_MOBILE && singleMode);
                  furnaceStore.clickSlot(furnaceKey, "input", isRight);
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                {input && (
                  <>
                    <img
                      src={getBlockIconUrl(input.blockType)}
                      alt=""
                      className="inv-slot-item"
                      draggable={false}
                    />
                    {input.count > 1 && (
                      <span className="inv-slot-count">{input.count}</span>
                    )}
                  </>
                )}
              </div>

              {/* Индикатор пламени */}
              <div className="furnace-fire-box">
                <svg
                  viewBox="0 0 20 24"
                  className="furnace-fire-empty"
                  shapeRendering="crispEdges"
                >
                  <rect x="1" y="10" width="2" height="12" fill="#8b8b8b" />
                  <rect x="5" y="6" width="2" height="16" fill="#8b8b8b" />
                  <rect x="9" y="2" width="2" height="20" fill="#8b8b8b" />
                  <rect x="13" y="6" width="2" height="16" fill="#8b8b8b" />
                  <rect x="17" y="10" width="2" height="12" fill="#8b8b8b" />
                </svg>
                {burnRatio > 0 && (
                  <svg
                    viewBox="0 0 20 24"
                    className="furnace-fire-lit"
                    shapeRendering="crispEdges"
                  >
                    <g
                      transform={`translate(0, 22) scale(1, ${visualBurnScale}) translate(0, -22)`}
                    >
                      <g className="fire-bar fire-bar-1">
                        <rect
                          x="1"
                          y="10"
                          width="2"
                          height="12"
                          fill="#ff5500"
                        />
                        <rect
                          x="1"
                          y="13"
                          width="2"
                          height="9"
                          fill="#ffaa00"
                        />
                        <rect
                          x="1"
                          y="17"
                          width="2"
                          height="5"
                          fill="#fff275"
                        />
                      </g>
                      <g className="fire-bar fire-bar-2">
                        <rect
                          x="5"
                          y="6"
                          width="2"
                          height="16"
                          fill="#ff5500"
                        />
                        <rect
                          x="5"
                          y="9"
                          width="2"
                          height="13"
                          fill="#ffaa00"
                        />
                        <rect
                          x="5"
                          y="15"
                          width="2"
                          height="7"
                          fill="#fff275"
                        />
                      </g>
                      <g className="fire-bar fire-bar-3">
                        <rect
                          x="9"
                          y="2"
                          width="2"
                          height="20"
                          fill="#ff5500"
                        />
                        <rect
                          x="9"
                          y="6"
                          width="2"
                          height="16"
                          fill="#ffaa00"
                        />
                        <rect
                          x="9"
                          y="13"
                          width="2"
                          height="9"
                          fill="#fff275"
                        />
                      </g>
                      <g className="fire-bar fire-bar-4">
                        <rect
                          x="13"
                          y="6"
                          width="2"
                          height="16"
                          fill="#ff5500"
                        />
                        <rect
                          x="13"
                          y="9"
                          width="2"
                          height="13"
                          fill="#ffaa00"
                        />
                        <rect
                          x="13"
                          y="15"
                          width="2"
                          height="7"
                          fill="#fff275"
                        />
                      </g>
                      <g className="fire-bar fire-bar-5">
                        <rect
                          x="17"
                          y="10"
                          width="2"
                          height="12"
                          fill="#ff5500"
                        />
                        <rect
                          x="17"
                          y="13"
                          width="2"
                          height="9"
                          fill="#ffaa00"
                        />
                        <rect
                          x="17"
                          y="17"
                          width="2"
                          height="5"
                          fill="#fff275"
                        />
                      </g>
                    </g>
                  </svg>
                )}
              </div>

              {/* Слот топлива */}
              <div
                className="inv-slot"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  pointerPosRef.current = { x: e.clientX, y: e.clientY };
                  const isRight = e.button === 2 || (IS_MOBILE && singleMode);
                  furnaceStore.clickSlot(furnaceKey, "fuel", isRight);
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                {fuel && (
                  <>
                    <img
                      src={getBlockIconUrl(fuel.blockType)}
                      alt=""
                      className="inv-slot-item"
                      draggable={false}
                    />
                    {fuel.count > 1 && (
                      <span className="inv-slot-count">{fuel.count}</span>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Стрелка прогресса */}
            <div className="furnace-arrow-box">
              <span className="furnace-arrow-bg">➜</span>
              <span
                className="furnace-arrow-fill"
                style={{
                  clipPath: `inset(0 ${(1 - smeltRatio) * 100}% 0 0)`,
                }}
              >
                ➜
              </span>
            </div>

            {/* Слот результата */}
            <div
              className={`inv-slot furnace-output-slot ${
                output ? "has-result" : ""
              }`}
              onPointerDown={(e) => {
                e.stopPropagation();
                pointerPosRef.current = { x: e.clientX, y: e.clientY };
                furnaceStore.clickOutputSlot(furnaceKey, e.shiftKey);
              }}
              onContextMenu={(e) => e.preventDefault()}
            >
              {output && (
                <>
                  <img
                    src={getBlockIconUrl(output.blockType)}
                    alt=""
                    className="inv-slot-item"
                    draggable={false}
                  />
                  {output.count > 1 && (
                    <span className="inv-slot-count">{output.count}</span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="furnace-section-label">Инвентарь</div>

          <div className="inventory-grid backpack-grid">
            {backpackIndices.map((idx) => renderSlot(idx, false))}
          </div>

          <div className="inventory-divider" />

          <div className="inventory-grid hotbar-grid">
            {hotbarIndices.map((idx) => renderSlot(idx, true))}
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
