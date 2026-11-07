// src/components/UI/Hotbar/Hotbar.tsx
import { useInventory } from "../../../hooks/useInventory";
import { inventoryStore } from "../../../store/inventoryStore";
import "./Hotbar.scss";
import {
  BLOCK_DIRT,
  BLOCK_GRASS,
  BLOCK_OAK_LEAVES,
  BLOCK_OAK_LOG,
  BLOCK_STONE,
} from "../../../utils/constants";

const BASE_URL = import.meta.env.BASE_URL;

const getTextureUrl = (blockType: number) => {
  switch (blockType) {
    case BLOCK_GRASS:
      return `${BASE_URL}textures/dirt_grass/Grass_Block_(side_texture).webp`;
    case BLOCK_DIRT:
      return `${BASE_URL}textures/dirt_grass/Dirt_(texture).webp`;
    case BLOCK_STONE:
      return `${BASE_URL}textures/stone/Stone_(texture).webp`;
    case BLOCK_OAK_LOG:
      return `${BASE_URL}textures/oak_tree/Oak_Log_(texture).webp`;
    case BLOCK_OAK_LEAVES:
      return `${BASE_URL}textures/oak_tree/Oak_Leaves_(texture).webp`;
    default:
      return "";
  }
};

export function Hotbar() {
  const { slots, activeIndex } = useInventory();

  return (
    <div className="hotbar-container">
      <div className="hotbar">
        {slots.map((slot, index) => {
          const isActive = index === activeIndex;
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
                    src={getTextureUrl(slot.blockType)}
                    alt=""
                    className="slot-item"
                    draggable={false}
                  />
                  {slot.count > 1 && (
                    <span className="slot-count">{slot.count}</span>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
