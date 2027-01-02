import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { IS_MOBILE } from "../../utils/constants";
import { settingsStore } from "../../store/settingsStore";

interface AdaptiveQualityProps {
  isActive: boolean;
}

const WARMUP_SECONDS = 4;
const SAMPLE_WINDOW_SECONDS = 2.5;
const LOW_FPS_THRESHOLD = 45;
const REQUIRED_LOW_WINDOWS = 2;
const COOLDOWN_SECONDS = 10;
const AUTO_MIN_DISTANCE = IS_MOBILE ? 2 : 3;

export function AdaptiveQuality({ isActive }: AdaptiveQualityProps) {
  const warmupRef = useRef(0);
  const windowTimeRef = useRef(0);
  const windowFramesRef = useRef(0);
  const lowStreakRef = useRef(0);
  const cooldownRef = useRef(0);

  useEffect(() => {
    warmupRef.current = 0;
    windowTimeRef.current = 0;
    windowFramesRef.current = 0;
    lowStreakRef.current = 0;
    cooldownRef.current = 0;
  }, [isActive]);

  useFrame((_, delta) => {
    if (!isActive || document.hidden) return;

    const dt = Math.min(delta, 0.1);

    if (warmupRef.current < WARMUP_SECONDS) {
      warmupRef.current += dt;
      return;
    }

    if (cooldownRef.current > 0) {
      cooldownRef.current -= dt;
      return;
    }

    windowTimeRef.current += dt;
    windowFramesRef.current += 1;

    if (windowTimeRef.current >= SAMPLE_WINDOW_SECONDS) {
      const avgFps = windowFramesRef.current / windowTimeRef.current;
      windowTimeRef.current = 0;
      windowFramesRef.current = 0;

      if (avgFps < LOW_FPS_THRESHOLD) {
        lowStreakRef.current += 1;
        if (lowStreakRef.current >= REQUIRED_LOW_WINDOWS) {
          lowStreakRef.current = 0;
          const current = settingsStore.renderDistance;
          if (current > AUTO_MIN_DISTANCE) {
            settingsStore.setRuntimeRenderDistance(current - 1);
            cooldownRef.current = COOLDOWN_SECONDS;
          }
        }
      } else {
        lowStreakRef.current = 0;
      }
    }
  });

  return null;
}
