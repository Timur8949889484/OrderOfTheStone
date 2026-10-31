// src/components/UI/MainMenu/StartScreen.tsx
interface StartScreenProps {
  onPlayGuest: () => void;
  onGoToAuth: () => void;
  isLoggedIn: boolean;
}

export function StartScreen({
  onPlayGuest,
  onGoToAuth,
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
        style={{ width: "100%" }}
      >
        {isLoggedIn ? "Мои миры" : "Войти"}
      </button>
    </div>
  );
}
