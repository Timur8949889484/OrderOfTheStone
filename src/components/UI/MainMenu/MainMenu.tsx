import { useState, useEffect } from "react";
import { supabase } from "../../../utils/supabase";
import type { Session } from "@supabase/supabase-js";
import { AuthScreen } from "./AuthScreen";
import { WorldSelection } from "./WorldSelection";
import { GenerationScreen } from "./GenerationScreen";
import { StartScreen } from "./StartScreen";
import { WORLD_SIZE_CONFIGS, type WorldSize } from "../../../utils/worldConfig";
import type { World } from "./types";
import { SettingsPanel } from "../Settings/SettingsPanel";
import "./MainMenu.scss";

interface MainMenuProps {
  onStartLock: () => void;
  onComplete: () => void;
  onStartGenerating: (world: World) => void;
  progress: number;
  isReady: boolean;
  generationStage: "generating" | "baking" | "ready";
}

const WORLD_SIZE_OPTIONS: readonly WorldSize[] = ["small", "medium", "large"];

export function MainMenu({
  onStartLock,
  onComplete,
  onStartGenerating,
  progress,
  isReady,
  generationStage,
}: MainMenuProps) {
  const [stage, setStage] = useState<
    | "start"
    | "guest-create"
    | "auth"
    | "worlds"
    | "generating"
    | "ready"
    | "fading-worlds"
    | "fading-generating"
    | "settings"
  >("start");

  const [session, setSession] = useState<Session | null>(null);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isNewWorld, setIsNewWorld] = useState(false);
  const [guestWorldSize, setGuestWorldSize] = useState<WorldSize>("medium");

  useEffect(() => {
    const isRecovery = window.location.hash.includes("type=recovery");

    if (isRecovery) {
      sessionStorage.removeItem("awaitingReset");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsResettingPassword(true);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStage("auth");
      window.history.replaceState(null, "", window.location.pathname);
    }

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession);
      const isAwaitingReset =
        sessionStorage.getItem("awaitingReset") === "true";

      if (
        currentSession &&
        !isRecovery &&
        !isResettingPassword &&
        !isAwaitingReset
      ) {
        setStage((prev) => (prev === "auth" ? "worlds" : prev));
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
      const isAwaitingReset =
        sessionStorage.getItem("awaitingReset") === "true";

      if (event === "PASSWORD_RECOVERY") {
        sessionStorage.removeItem("awaitingReset");
        setIsResettingPassword(true);
        setStage("auth");
      } else if (isAwaitingReset) {
        return;
      } else if (currentSession && !isResettingPassword && !isRecovery) {
        setStage((prev) => (prev === "auth" ? "worlds" : prev));
      } else if (!currentSession) {
        setStage("start");
      }
    });

    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stage === "generating" && isReady) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStage("ready");
    }
  }, [isReady, stage]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handlePlay = (world: World, isNew: boolean) => {
    setIsNewWorld(isNew);
    setStage("generating");
    onStartGenerating(world);
  };

  const handleOpenGuestCreate = () => {
    setGuestWorldSize("medium");
    setStage("guest-create");
  };

  const handleStartGuestWorld = (e: React.FormEvent) => {
    e.preventDefault();
    const guestWorld: World = {
      id: "guest",
      name: "Гостевой мир",
      seed: Math.floor(Math.random() * 100000000).toString(),
      world_size: guestWorldSize,
      time_of_day: 0,
    };
    setIsNewWorld(true);
    setStage("generating");
    onStartGenerating(guestWorld);
  };

  const handleEnterNewWorld = () => {
    onStartLock();
    setStage("fading-generating");
    setTimeout(() => {
      onComplete();
    }, 1000);
  };

  return (
    <div
      className={`main-menu ${stage.includes("fading") ? "fade-out" : ""} ${
        stage === "generating" ||
        stage === "ready" ||
        stage === "fading-generating"
          ? "transparent-bg"
          : ""
      }`}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {stage === "start" && (
        <div className="menu-content">
          <h1 className="title">ORDER OF THE STONE</h1>
          <StartScreen
            onPlayGuest={handleOpenGuestCreate}
            onGoToAuth={() => setStage(session ? "worlds" : "auth")}
            isLoggedIn={!!session}
            onOpenSettings={() => setStage("settings")}
          />
        </div>
      )}

      {stage === "settings" && (
        <SettingsPanel onBack={() => setStage("start")} />
      )}

      {stage === "guest-create" && (
        <div className="menu-content">
          <h1 className="title">НОВЫЙ МИР</h1>
          <form className="auth-form" onSubmit={handleStartGuestWorld}>
            <div className="world-size-block">
              <div className="world-size-label">ТИП МИРА</div>
              <div className="world-size-selector">
                {WORLD_SIZE_OPTIONS.map((sizeKey) => (
                  <button
                    key={sizeKey}
                    type="button"
                    className={`mc-button secondary world-size-btn ${
                      guestWorldSize === sizeKey ? "active" : ""
                    }`}
                    onClick={() => setGuestWorldSize(sizeKey)}
                  >
                    {WORLD_SIZE_CONFIGS[sizeKey].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="world-actions" style={{ marginTop: "10px" }}>
              <button type="submit" className="mc-button">
                Играть
              </button>
              <button
                type="button"
                className="mc-button secondary"
                onClick={() => setStage("start")}
              >
                Назад
              </button>
            </div>
          </form>
        </div>
      )}

      {stage === "auth" && (
        <div className="menu-content">
          <h1 className="title">
            {isResettingPassword ? "ИЗМЕНЕНИЕ ПАРОЛЯ" : "АВТОРИЗАЦИЯ"}
          </h1>
          <AuthScreen
            isResettingPassword={isResettingPassword}
            onResetComplete={() => {
              setIsResettingPassword(false);
              sessionStorage.removeItem("awaitingReset");
              setStage("worlds");
            }}
            onBack={() => setStage("start")}
          />
        </div>
      )}

      {(stage === "worlds" || stage === "fading-worlds") && (
        <div className="menu-content worlds-container">
          <WorldSelection
            session={session}
            onPlay={handlePlay}
            onLogout={handleLogout}
          />
        </div>
      )}

      {(stage === "generating" ||
        stage === "ready" ||
        stage === "fading-generating") && (
        <div className="generating-content">
          <GenerationScreen
            stage={generationStage}
            isNewWorld={isNewWorld}
            progress={progress}
            onEnterWorld={handleEnterNewWorld}
          />
        </div>
      )}
    </div>
  );
}
