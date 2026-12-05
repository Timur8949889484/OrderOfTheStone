import { useState } from "react";
import "./MainMenu/MainMenu.scss";

interface DeathScreenProps {
  onRespawn: () => void;
  onExitToMenu: () => void;
}

export function DeathScreen({ onRespawn, onExitToMenu }: DeathScreenProps) {
  const [isExiting, setIsExiting] = useState(false);

  const handleExit = () => {
    if (isExiting) return;
    setIsExiting(true);

    setTimeout(() => {
      onExitToMenu();
    }, 800);
  };

  return (
    <div
      className="main-menu"
      style={{
        backgroundColor: "rgba(115, 0, 0, 0.58)",
        backgroundImage: "none",
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="menu-content">
        <h2
          className="title"
          style={{ marginBottom: "40px", color: "#ffdddd" }}
        >
          {isExiting ? "СОХРАНЕНИЕ..." : "ВЫ ПОГИБЛИ!"}
        </h2>

        <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
          <button
            onClick={onRespawn}
            disabled={isExiting}
            className={`mc-button ${isExiting ? "btn-disabled" : ""}`}
          >
            Возродиться
          </button>

          <button
            onClick={handleExit}
            disabled={isExiting}
            className={`mc-button secondary ${isExiting ? "btn-disabled" : ""}`}
          >
            {isExiting ? "Подождите..." : "Выйти в меню"}
          </button>
        </div>
      </div>
    </div>
  );
}
