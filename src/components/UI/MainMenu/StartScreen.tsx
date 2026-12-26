interface StartScreenProps {
  onPlayGuest: () => void;
  onGoToAuth: () => void;
  onOpenSettings: () => void;
  isLoggedIn: boolean;
}

export function StartScreen({
  onPlayGuest,
  onGoToAuth,
  onOpenSettings,
  isLoggedIn,
}: StartScreenProps) {
  return (
    <div
      className="auth-form"
      style={{ textAlign: "center", width: "100%", maxWidth: "350px" }}
    >
      <button
        className="mc-button"
        onClick={onPlayGuest}
        style={{ width: "100%", marginBottom: "15px" }}
      >
        Играть
      </button>

      <button
        className="mc-button secondary"
        onClick={onGoToAuth}
        style={{ width: "100%", marginBottom: "10px" }}
      >
        {isLoggedIn ? "Мои миры" : "Войти"}
      </button>

      <button
        className="mc-button secondary"
        onClick={onOpenSettings}
        style={{ width: "100%" }}
      >
        Настройки
      </button>
    </div>
  );
}
