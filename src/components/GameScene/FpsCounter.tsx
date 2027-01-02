import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

interface FpsCounterProps {
  fpsTextRef: React.RefObject<HTMLDivElement | null>;
}

export function FpsCounter({ fpsTextRef }: FpsCounterProps) {
  const { gl } = useThree();
  const lastFpsTime = useRef(0);
  const framesThisSecond = useRef(0);

  useFrame(() => {
    framesThisSecond.current++;
    const now = performance.now();

    if (lastFpsTime.current === 0) {
      lastFpsTime.current = now;
    }

    if (now - lastFpsTime.current >= 1000) {
      if (fpsTextRef.current) {
        const fps = framesThisSecond.current;
        const { calls, triangles } = gl.info.render;
        const { geometries, textures } = gl.info.memory;
        const trisK = (triangles / 1000).toFixed(1);
        fpsTextRef.current.innerText = `FPS: ${fps} | Calls: ${calls} | Tris: ${trisK}k | Geo: ${geometries} | Tex: ${textures}`;

        if (fps < 30) {
          fpsTextRef.current.style.color = "red";
        } else if (fps < 50) {
          fpsTextRef.current.style.color = "yellow";
        } else {
          fpsTextRef.current.style.color = "#00ff00";
        }
      }
      framesThisSecond.current = 0;
      lastFpsTime.current = now;
    }
  });

  return null;
}
