import { useInventory } from "../../../hooks/useInventory";
import { getArmorDef } from "../../../utils/constants";
import "./ArmorBar.scss";

const BASE = import.meta.env.BASE_URL;
const ARMOR_FULL_URL = `${BASE}textures/Armor/ArmorBar/Armor_(texture).webp`;
const ARMOR_HALF_URL = `${BASE}textures/Armor/ArmorBar/Half_Armor_(texture).webp`;
const ARMOR_EMPTY_URL = `${BASE}textures/Armor/ArmorBar/Empty_Armor_(texture).webp`;

const TOTAL_ARMOR_ICONS = 10;

export function ArmorBar() {
  const { armorSlots } = useInventory();

  let armorPoints = 0;
  let hasAnyArmor = false;

  for (const slot of Object.values(armorSlots)) {
    if (slot) {
      hasAnyArmor = true;
      armorPoints += getArmorDef(slot.blockType)?.armorPoints ?? 0;
    }
  }

  // Если на игроке нет ни одного элемента брони — панель полностью скрыта
  if (!hasAnyArmor || armorPoints <= 0) {
    return null;
  }

  return (
    <div className="armor-bar">
      {Array.from({ length: TOTAL_ARMOR_ICONS }, (_, i) => {
        const fullThreshold = (i + 1) * 2;
        const halfThreshold = fullThreshold - 1;

        const iconUrl =
          armorPoints >= fullThreshold
            ? ARMOR_FULL_URL
            : armorPoints === halfThreshold
              ? ARMOR_HALF_URL
              : ARMOR_EMPTY_URL;

        return (
          <div key={i} className="armor-icon">
            <img src={iconUrl} alt="" className="armor-img" draggable={false} />
          </div>
        );
      })}
    </div>
  );
}
