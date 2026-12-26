import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInventory } from "../../../hooks/useInventory";
import {
  CRAFTING_RECIPES,
  getRecipeGridPattern,
} from "../../../utils/craftingRecipes";
import {
  inventoryStore,
  HOTBAR_SIZE,
  TORCH_COOLDOWN_MS,
} from "../../../store/inventoryStore";
import { getBlockIconUrl } from "../../../utils/materials";
import {
  IS_MOBILE,
  isArmorItem,
  isTorchBlock,
  type ArmorSlotType,
} from "../../../utils/constants";
import "./InventoryModal.scss";

interface InventoryModalProps {
  onClose: () => void;
}

const ARMOR_SLOT_ORDER: readonly ArmorSlotType[] = [
  "helmet",
  "chestplate",
  "leggings",
  "boots",
];

function renderArmorPlaceholder(slotType: ArmorSlotType) {
  switch (slotType) {
    case "helmet":
      return (
        <svg
          viewBox="0 0 16 16"
          className="armor-placeholder"
          shapeRendering="crispEdges"
        >
          <rect x="4" y="3" width="8" height="2" fill="#555555" />
          <rect x="3" y="5" width="10" height="3" fill="#555555" />
          <rect x="3" y="8" width="2" height="4" fill="#555555" />
          <rect x="11" y="8" width="2" height="4" fill="#555555" />
          <rect x="7" y="8" width="2" height="2" fill="#555555" />
        </svg>
      );
    case "chestplate":
      return (
        <svg
          viewBox="0 0 16 16"
          className="armor-placeholder"
          shapeRendering="crispEdges"
        >
          <rect x="2" y="3" width="4" height="4" fill="#555555" />
          <rect x="10" y="3" width="4" height="4" fill="#555555" />
          <rect x="4" y="5" width="8" height="8" fill="#555555" />
          <rect x="6" y="3" width="4" height="2" fill="#8b8b8b" />
        </svg>
      );
    case "leggings":
      return (
        <svg
          viewBox="0 0 16 16"
          className="armor-placeholder"
          shapeRendering="crispEdges"
        >
          <rect x="4" y="3" width="8" height="3" fill="#555555" />
          <rect x="4" y="6" width="3" height="7" fill="#555555" />
          <rect x="9" y="6" width="3" height="7" fill="#555555" />
        </svg>
      );
    case "boots":
      return (
        <svg
          viewBox="0 0 16 16"
          className="armor-placeholder"
          shapeRendering="crispEdges"
        >
          <rect x="4" y="5" width="3" height="5" fill="#555555" />
          <rect x="2" y="10" width="5" height="3" fill="#555555" />
          <rect x="9" y="5" width="3" height="5" fill="#555555" />
          <rect x="9" y="10" width="5" height="3" fill="#555555" />
        </svg>
      );
  }
}

export function InventoryModal({ onClose }: InventoryModalProps) {
  const {
    slots,
    armorSlots,
    craftSlots,
    ghostCraftSlots,
    craftSize,
    craftResult,
    cursorItem,
    activeIndex,
    torchCooldownEnd,
  } = useInventory();
  const [, setIconTick] = useState(0);
  const [singleMode, setSingleMode] = useState(false);
  const [isBookOpen, setIsBookOpen] = useState(false);

  const visibleRecipes = CRAFTING_RECIPES.filter(
    (recipe) => getRecipeGridPattern(recipe, craftSize) !== null,
  );

  const cursorRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const recipePanelRef = useRef<HTMLDivElement>(null);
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

  useLayoutEffect(() => {
    if (!isBookOpen) return;
    const syncHeight = () => {
      if (windowRef.current && recipePanelRef.current) {
        recipePanelRef.current.style.maxHeight = `${windowRef.current.offsetHeight}px`;
      }
    };
    syncHeight();

    const observer = new ResizeObserver(syncHeight);
    if (windowRef.current) observer.observe(windowRef.current);
    window.addEventListener("resize", syncHeight);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncHeight);
    };
  }, [isBookOpen, craftSize, singleMode]);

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
          if (e.shiftKey && slot && isArmorItem(slot.blockType)) {
            if (inventoryStore.quickEquipArmor(index)) return;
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
  const renderArmorSlot = (slotType: ArmorSlotType) => {
    const equipped = armorSlots[slotType];
    return (
      <div
        key={`armor-${slotType}`}
        className="inv-slot armor-slot"
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerPosRef.current = { x: e.clientX, y: e.clientY };
          if (e.shiftKey && equipped) {
            if (inventoryStore.quickUnequipArmor(slotType)) return;
          }
          inventoryStore.clickArmorSlot(slotType);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {equipped ? (
          <img
            src={getBlockIconUrl(equipped.blockType)}
            alt=""
            className="inv-slot-item"
            draggable={false}
          />
        ) : (
          renderArmorPlaceholder(slotType)
        )}
      </div>
    );
  };
  const renderCraftSlot = (index: number) => {
    const slot = craftSlots[index];
    const ghost = !slot ? ghostCraftSlots[index] : null;
    const ghostClass = ghost
      ? ghost.missing
        ? "ghost-missing"
        : "ghost-available"
      : "";

    return (
      <div
        key={`craft-${index}`}
        className={`inv-slot ${ghostClass}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerPosRef.current = { x: e.clientX, y: e.clientY };
          const isRight = e.button === 2 || (IS_MOBILE && singleMode);
          inventoryStore.clickCraftSlot(index, isRight);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {slot ? (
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
        ) : (
          ghost && (
            <img
              src={getBlockIconUrl(ghost.blockType)}
              alt=""
              className="inv-slot-item ghost-item"
              draggable={false}
            />
          )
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
        className={`inventory-layout ${isBookOpen ? "has-recipe-book" : ""}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {isBookOpen && (
          <div className="recipe-book-panel" ref={recipePanelRef}>
            <div className="recipe-book-grid">
              {visibleRecipes.map((recipe, idx) => {
                const canCraft = inventoryStore.canCraftRecipe(recipe);
                return (
                  <button
                    key={`${recipe.result.itemId}-${idx}`}
                    type="button"
                    className={`inv-slot recipe-slot ${
                      canCraft ? "craftable" : "uncraftable"
                    }`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      inventoryStore.applyRecipe(recipe, e.shiftKey);
                    }}
                  >
                    <img
                      src={getBlockIconUrl(recipe.result.itemId)}
                      alt=""
                      className="inv-slot-item"
                      draggable={false}
                    />
                    {recipe.result.count > 1 && (
                      <span className="inv-slot-count">
                        {recipe.result.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="inventory-window" ref={windowRef}>
          <div className="inventory-header">
            <button
              type="button"
              className={`inv-drop-btn ${cursorItem ? "" : "is-hidden"}`}
              disabled={!cursorItem}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (!cursorItem) return;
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
              {IS_MOBILE && (
                <div
                  className={`inv-held-preview ${cursorItem ? "" : "is-hidden"}`}
                >
                  {cursorItem && (
                    <>
                      <img
                        src={getBlockIconUrl(cursorItem.blockType)}
                        alt=""
                        className="inv-slot-item"
                        draggable={false}
                      />
                      {cursorItem.count > 1 && (
                        <span className="inv-slot-count">
                          {cursorItem.count}
                        </span>
                      )}
                    </>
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
            </div>
          </div>

          {/* Секция крафта */}
          {/* Секция крафта */}
          <div
            className={`crafting-section ${
              craftSize === 2 ? "is-inventory" : "is-table"
            }`}
          >
            {craftSize === 2 && (
              <div className="armor-slots-grid">
                {ARMOR_SLOT_ORDER.map((slotType) => renderArmorSlot(slotType))}
              </div>
            )}

            <div className="crafting-panel">
              <div className="crafting-row">
                {craftSize === 3 && (
                  <button
                    type="button"
                    className={`recipe-book-btn ${isBookOpen ? "active" : ""}`}
                    title="Книга рецептов"
                    onClick={() => setIsBookOpen((v) => !v)}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="recipe-book-icon"
                      shapeRendering="crispEdges"
                    >
                      <rect x="2" y="2" width="11" height="12" fill="#3a6b2c" />
                      <rect x="3" y="3" width="9" height="10" fill="#52943e" />
                      <rect x="2" y="2" width="2" height="12" fill="#27471d" />
                      <rect x="11" y="4" width="3" height="9" fill="#e6dec8" />
                      <rect x="12" y="5" width="2" height="7" fill="#fff9eb" />
                      <rect x="5" y="5" width="5" height="2" fill="#d9c66c" />
                    </svg>
                  </button>
                )}

                <div
                  className="crafting-grid"
                  style={{
                    gridTemplateColumns: `repeat(${craftSize}, var(--inv-slot-size))`,
                  }}
                >
                  {craftSlots.map((_, idx) => renderCraftSlot(idx))}
                </div>

                <div className="crafting-arrow">➜</div>

                <div
                  className={`inv-slot craft-result-slot ${
                    craftResult ? "has-result" : ""
                  }`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    pointerPosRef.current = { x: e.clientX, y: e.clientY };
                    inventoryStore.takeCraftResult(e.shiftKey);
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {craftResult && (
                    <>
                      <img
                        src={getBlockIconUrl(craftResult.blockType)}
                        alt=""
                        className="inv-slot-item"
                        draggable={false}
                      />
                      {craftResult.count > 1 && (
                        <span className="inv-slot-count">
                          {craftResult.count}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              {craftSize === 2 && (
                <button
                  type="button"
                  className={`recipe-book-btn in-inventory ${
                    isBookOpen ? "active" : ""
                  }`}
                  title="Книга рецептов"
                  onClick={() => setIsBookOpen((v) => !v)}
                >
                  <svg
                    viewBox="0 0 16 16"
                    className="recipe-book-icon"
                    shapeRendering="crispEdges"
                  >
                    <rect x="2" y="2" width="11" height="12" fill="#3a6b2c" />
                    <rect x="3" y="3" width="9" height="10" fill="#52943e" />
                    <rect x="2" y="2" width="2" height="12" fill="#27471d" />
                    <rect x="11" y="4" width="3" height="9" fill="#e6dec8" />
                    <rect x="12" y="5" width="2" height="7" fill="#fff9eb" />
                    <rect x="5" y="5" width="5" height="2" fill="#d9c66c" />
                  </svg>
                </button>
              )}
            </div>
          </div>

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
