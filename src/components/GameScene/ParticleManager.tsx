import { useState, useCallback, useEffect } from "react";
import type * as THREE from "three";
import { BlockParticles } from "../Particles/BlockParticles";
import { getBlockTexture } from "../../utils/materials";
import { BLOCK_SIZE, isTorchBlock } from "../../utils/constants";
import { gameEvents } from "../../utils/gameEvents";

interface ParticleBurst {
  id: number;
  position: [number, number, number];
  texture: THREE.Texture;
  count: number;
  speedMultiplier: number;
}

export const ParticleManager = () => {
  const [particleBursts, setParticleBursts] = useState<ParticleBurst[]>([]);

  const removeParticles = useCallback((id: number) => {
    setParticleBursts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  useEffect(() => {
    const unsubMining = gameEvents.on(
      "spawn-mining-particles",
      ({ x, y, z, blockType, nx = 0, ny = 0, nz = 0 }) => {
        if (isTorchBlock(blockType)) return;

        const offset = BLOCK_SIZE * 0.6;
        setParticleBursts((prev) => {
          if (prev.length > 15) return prev;
          return [
            ...prev,
            {
              id: performance.now() + Math.random(),
              position: [
                x * BLOCK_SIZE + nx * offset,
                (y - 0.5) * BLOCK_SIZE + ny * offset,
                z * BLOCK_SIZE + nz * offset,
              ],
              texture: getBlockTexture(blockType),
              count: 6,
              speedMultiplier: 0.95,
            },
          ];
        });
      },
    );

    const unsubBreak = gameEvents.on(
      "spawn-break-particles",
      ({ x, y, z, blockType }) => {
        if (isTorchBlock(blockType)) return;
        setParticleBursts((prev) => [
          ...prev.slice(-10),
          {
            id: performance.now() + Math.random(),
            position: [x * BLOCK_SIZE, (y - 0.5) * BLOCK_SIZE, z * BLOCK_SIZE],
            texture: getBlockTexture(blockType),
            count: 20,
            speedMultiplier: 1.5,
          },
        ]);
      },
    );

    return () => {
      unsubMining();
      unsubBreak();
    };
  }, []);

  return (
    <>
      {particleBursts.map((burst) => (
        <BlockParticles
          key={burst.id}
          id={burst.id}
          position={burst.position}
          texture={burst.texture}
          count={burst.count}
          speedMultiplier={burst.speedMultiplier}
          onComplete={removeParticles}
        />
      ))}
    </>
  );
};
