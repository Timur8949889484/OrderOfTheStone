import { useEffect, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BLOCK_SIZE } from "../../utils/constants";
import { unpackBlockX, unpackBlockY, unpackBlockZ } from "../../utils/coordKey";
import { fireStore } from "../../store/fireStore";
import { gameEvents } from "../../utils/gameEvents";

interface FireSmokeManagerProps {
  isPaused: boolean;
  isGenerating: boolean;
  playerPosRef: MutableRefObject<{ x: number; y: number; z: number }>;
}

interface SmokeParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  age: number;
  maxAge: number;
  colorIdx: number;
}

const MAX_SMOKE = 520;
const SPAWN_INTERVAL_S = 0.06;
const MAX_DIST_SQ = 45 * 45;

const SMOKE_COLORS = [
  new THREE.Color("#111111"),
  new THREE.Color("#222222"),
  new THREE.Color("#363636"),
  new THREE.Color("#4d4d4d"),
] as const;

const tempDummy = new THREE.Object3D();

function disposeMeshDefaults(mesh: THREE.InstancedMesh) {
  mesh.geometry?.dispose();
  const mat = mesh.material;
  if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
  else mat?.dispose();
}

export function FireSmokeManager({
  isPaused,
  isGenerating,
  playerPosRef,
}: FireSmokeManagerProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const particlesRef = useRef<SmokeParticle[]>([]);
  const spawnAccumRef = useRef(0);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: "#ffffff",
      side: THREE.DoubleSide,
    });

    disposeMeshDefaults(mesh);
    mesh.geometry = geo;
    mesh.material = mat;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;

    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, []);

  useEffect(() => {
    if (!isGenerating) {
      particlesRef.current = [];
      spawnAccumRef.current = 0;
      if (meshRef.current) meshRef.current.count = 0;
      return;
    }

    const unsub = gameEvents.on(
      "spawn-smoke-burst",
      ({ x, y, z, count = 6 }) => {
        const particles = particlesRef.current;
        for (let k = 0; k < count; k++) {
          if (particles.length >= MAX_SMOKE) particles.shift();
          particles.push({
            x: x + (Math.random() - 0.5) * 0.45,
            y: y + Math.random() * 0.25,
            z: z + (Math.random() - 0.5) * 0.45,
            vx: (Math.random() - 0.5) * 0.9,
            vy: 1.5 + Math.random() * 1.4,
            vz: (Math.random() - 0.5) * 0.9,
            scale: 0.28 + Math.random() * 0.22,
            age: 0,
            maxAge: 0.65 + Math.random() * 0.55,
            colorIdx: Math.floor(Math.random() * SMOKE_COLORS.length),
          });
        }
      },
    );

    return () => {
      unsub();
    };
  }, [isGenerating]);

  useFrame(({ camera }, delta) => {
    if (isPaused || !isGenerating) return;
    const mesh = meshRef.current;
    if (!mesh) return;

    const dt = Math.min(delta, 0.05);
    const particles = particlesRef.current;

    spawnAccumRef.current += dt;
    if (spawnAccumRef.current >= SPAWN_INTERVAL_S) {
      spawnAccumRef.current = 0;
      const px = playerPosRef.current.x;
      const pz = playerPosRef.current.z;

      for (const key of fireStore.getActiveFireKeys()) {
        if (particles.length >= MAX_SMOKE) break;

        const bx = unpackBlockX(key);
        const by = unpackBlockY(key);
        const bz = unpackBlockZ(key);
        const wx = bx * BLOCK_SIZE;
        const wz = bz * BLOCK_SIZE;
        const dx = wx - px;
        const dz = wz - pz;
        if (dx * dx + dz * dz > MAX_DIST_SQ) continue;

        const countPerTick = Math.random() < 0.6 ? 2 : 1;
        for (let s = 0; s < countPerTick && particles.length < MAX_SMOKE; s++) {
          particles.push({
            x: wx + (Math.random() - 0.5) * BLOCK_SIZE * 0.8,
            y: (by - 0.5 + 0.15 + Math.random() * 0.75) * BLOCK_SIZE,
            z: wz + (Math.random() - 0.5) * BLOCK_SIZE * 0.8,
            vx: (Math.random() - 0.5) * 0.32,
            vy: 1.5 + Math.random() * 1.6,
            vz: (Math.random() - 0.5) * 0.32,
            scale: 0.16 + Math.random() * 0.22,
            age: 0,
            maxAge: 0.9 + Math.random() * 0.85,
            colorIdx: Math.floor(Math.random() * SMOKE_COLORS.length),
          });
        }
      }
    }

    if (particles.length === 0) {
      if (mesh.count !== 0) mesh.count = 0;
      return;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }

    const count = Math.min(particles.length, MAX_SMOKE);
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const t = p.age / p.maxAge;
      const s = p.scale * (1 - t * 0.85);
      tempDummy.position.set(p.x, p.y, p.z);
      tempDummy.quaternion.copy(camera.quaternion);
      tempDummy.scale.set(s, s, s);
      tempDummy.updateMatrix();
      mesh.setMatrixAt(i, tempDummy.matrix);
      mesh.setColorAt(i, SMOKE_COLORS[p.colorIdx]);
    }
    mesh.count = count;
    if (count > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, MAX_SMOKE]}
      frustumCulled={false}
    />
  );
}
