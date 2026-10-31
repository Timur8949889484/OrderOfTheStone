import { useState, useEffect } from "react";
import { supabase } from "../../../utils/supabase";
import type { Session } from "@supabase/supabase-js"; // <-- Добавили тип для сессии
import { AuthScreen } from "./AuthScreen";
import { WorldSelection } from "./WorldSelection";
import { GenerationScreen } from "./GenerationScreen";
import { StartScreen } from "./StartScreen";
import type { World } from "./types";
import "./MainMenu.scss";

interface MainMenuProps {
  onStartLock: () => void;
  onComplete: () => void;
  onStartGenerating: (world: World) => void;
  progress: number;
  isReady: boolean;
  generationStage: "generating" | "baking" | "ready";
}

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
    | "auth"
    | "worlds"
    | "generating"
    | "ready"
    | "fading-worlds"
    | "fading-generating"
  >("start");

  const [session, setSession] = useState<Session | null>(null); // <-- Убрали any
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isNewWorld, setIsNewWorld] = useState(false);

  useEffect(() => {
    const unlockGpuStage = () => {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("gpu-compile-complete"));
      }, 300);
    };

    window.addEventListener("gpu-compile", unlockGpuStage);
    return () => window.removeEventListener("gpu-compile", unlockGpuStage);
  }, []);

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

  const handlePlayGuest = () => {
    const guestWorld: World = {
      id: "guest",
      name: "Гостевой мир",
      seed: Math.floor(Math.random() * 100000000).toString(),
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
            onPlayGuest={handlePlayGuest}
            onGoToAuth={() => setStage(session ? "worlds" : "auth")}
            isLoggedIn={!!session}
          />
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

      {/* ВОТ ЭТОТ БЛОК МЫ СЛУЧАЙНО УДАЛИЛИ В ПРОШЛЫЙ РАЗ */}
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
