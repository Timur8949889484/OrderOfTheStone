import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BLOCK_SIZE,
  getButtonBox,
  getDoorBox,
  getTrapdoorBox,
  isButtonBlock,
  isDoorBlock,
  isLadderBlock,
  isOpenDoor,
  isOpenTrapdoor,
  isPlantBlock,
  isPressurePlateBlock,
  isTorchBlock,
  isTrapdoorBlock,
  isWaterBlock,
  isFireBlock,
  isLavaBlock,
} from "../../utils/constants";
import { getGlobalBlock } from "../../store/chunkStore";
import { blockStore } from "../../store/blockStore";
import { mobStore } from "../../store/mobStore";
import { customFogUniforms, eggTexture } from "../../utils/materials";
import { getWorldConfig } from "../../utils/worldConfig";
import { gameEvents } from "../../utils/gameEvents";

interface EggManagerProps {
  isPaused: boolean;
  isGenerating: boolean;
}

interface EggProjectile {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
}

interface ShellParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  scale: number;
  age: number;
  maxAge: number;
  colorIdx: number;
}

const MAX_EGGS = 48;
const MAX_PARTICLES = 384;
const EGG_GRAVITY = 28.0;
const EGG_MAX_AGE = 12.0;
const PARTICLE_GRAVITY = 24.0;
const EXPLOSION_PARTICLE_COUNT = 18;

const SHELL_COLORS = [
  new THREE.Color("#f8f3e3"),
  new THREE.Color("#ebe2c6"),
  new THREE.Color("#d9cda9"),
  new THREE.Color("#c2b38c"),
  new THREE.Color("#ffffff"),
] as const;

const tempDummy = new THREE.Object3D();

function isSolidEggObstacle(
  gx: number,
  gy: number,
  gz: number,
  px: number,
  py: number,
  pz: number,
): boolean {
  const { mapSize, minY } = getWorldConfig();
  if (gx < 0 || gx >= mapSize || gz < 0 || gz >= mapSize || gy <= minY - 1) {
    return true;
  }

  const b = getGlobalBlock(gx, gy, gz);
  if (b === -1) return true;
  if (isTrapdoorBlock(b)) {
    if (isOpenTrapdoor(b)) return false;
    const tBox = getTrapdoorBox(b, BLOCK_SIZE);
    const cx = gx * BLOCK_SIZE;
    const cy = (gy - 0.5) * BLOCK_SIZE;
    const cz = gz * BLOCK_SIZE;
    return (
      px >= cx + tBox.x0 &&
      px <= cx + tBox.x1 &&
      py >= cy + tBox.y0 &&
      py <= cy + tBox.y1 &&
      pz >= cz + tBox.z0 &&
      pz <= cz + tBox.z1
    );
  }
  if (isDoorBlock(b)) {
    if (isOpenDoor(b)) return false;
    const dBox = getDoorBox(b, BLOCK_SIZE);
    const cx = gx * BLOCK_SIZE;
    const cz = gz * BLOCK_SIZE;
    return (
      px >= cx + dBox.x0 &&
      px <= cx + dBox.x1 &&
      pz >= cz + dBox.z0 &&
      pz <= cz + dBox.z1
    );
  }
  if (isButtonBlock(b)) {
    const bBox = getButtonBox(b, BLOCK_SIZE);
    const cx = gx * BLOCK_SIZE;
    const cy = (gy - 0.5) * BLOCK_SIZE;
    const cz = gz * BLOCK_SIZE;
    return (
      px >= cx + bBox.x0 &&
      px <= cx + bBox.x1 &&
      py >= cy + bBox.y0 &&
      py <= cy + bBox.y1 &&
      pz >= cz + bBox.z0 &&
      pz <= cz + bBox.z1
    );
  }

  return (
    b > 0 &&
    !isWaterBlock(b) &&
    !isTorchBlock(b) &&
    !isPlantBlock(b) &&
    !isPressurePlateBlock(b) &&
    !isLadderBlock(b) &&
    !isFireBlock(b) &&
    !isLavaBlock(b) &&
    !blockStore.isBlockBroken(gx, gy, gz)
  );
}

function disposeMeshDefaults(mesh: THREE.InstancedMesh) {
  mesh.geometry?.dispose();
  const mat = mesh.material;
  if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
  else mat?.dispose();
}

export function EggManager({ isPaused, isGenerating }: EggManagerProps) {
  const eggsRef = useRef<EggProjectile[]>([]);
  const particlesRef = useRef<ShellParticle[]>([]);
  const eggMeshRef = useRef<THREE.InstancedMesh>(null);
  const eggMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const eggMesh = eggMeshRef.current;
    const pMesh = particleMeshRef.current;
    if (!eggMesh || !pMesh) return;

    const eggGeo = new THREE.PlaneGeometry(0.42, 0.42);
    const eggMat = new THREE.MeshBasicMaterial({
      map: eggTexture,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });

    const pGeo = new THREE.BoxGeometry(1, 1, 1);
    const pMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });

    disposeMeshDefaults(eggMesh);
    eggMesh.geometry = eggGeo;
    eggMesh.material = eggMat;
    eggMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    eggMesh.count = 0;

    disposeMeshDefaults(pMesh);
    pMesh.geometry = pGeo;
    pMesh.material = pMat;
    pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pMesh.count = 0;

    eggMatRef.current = eggMat;

    return () => {
      eggMatRef.current = null;
      eggGeo.dispose();
      eggMat.dispose();
      pGeo.dispose();
      pMat.dispose();
    };
  }, []);

  useEffect(() => {
    if (!isGenerating) {
      eggsRef.current = [];
      particlesRef.current = [];
      if (eggMeshRef.current) eggMeshRef.current.count = 0;
      if (particleMeshRef.current) particleMeshRef.current.count = 0;
      return;
    }

    const unsub = gameEvents.on("throw-egg", ({ x, y, z, vx, vy, vz }) => {
      const eggs = eggsRef.current;
      if (eggs.length >= MAX_EGGS) eggs.shift();
      eggs.push({ x, y, z, vx, vy, vz, age: 0 });
    });

    return () => {
      unsub();
    };
  }, [isGenerating]);

  useFrame(({ camera }, delta) => {
    if (isPaused || !isGenerating) return;

    const eggMesh = eggMeshRef.current;
    const pMesh = particleMeshRef.current;
    if (!eggMesh || !pMesh) return;

    const eggs = eggsRef.current;
    const particles = particlesRef.current;

    if (eggs.length === 0 && particles.length === 0) {
      if (eggMesh.count !== 0) eggMesh.count = 0;
      if (pMesh.count !== 0) pMesh.count = 0;
      return;
    }

    const dt = Math.min(delta, 0.05);
    const voidDespawnY = getWorldConfig().voidDespawnY;

    if (eggMatRef.current && eggs.length > 0) {
      eggMatRef.current.color.copy(customFogUniforms.skyLightColor.value);
    }

    const spawnBurst = (bx: number, by: number, bz: number) => {
      for (let k = 0; k < EXPLOSION_PARTICLE_COUNT; k++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        const theta = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.15) * Math.PI * 0.65;
        const speed = 2.8 + Math.random() * 5.2;
        particles.push({
          x: bx + (Math.random() - 0.5) * 0.18,
          y: by + (Math.random() - 0.5) * 0.18,
          z: bz + (Math.random() - 0.5) * 0.18,
          vx: Math.cos(theta) * Math.cos(elev) * speed,
          vy: Math.sin(elev) * speed + 2.2,
          vz: Math.sin(theta) * Math.cos(elev) * speed,
          rx: Math.random() * Math.PI,
          ry: Math.random() * Math.PI,
          vrx: (Math.random() - 0.5) * 14,
          vry: (Math.random() - 0.5) * 14,
          scale: 0.09 + Math.random() * 0.09,
          age: 0,
          maxAge: 0.35 + Math.random() * 0.25,
          colorIdx: Math.floor(Math.random() * SHELL_COLORS.length),
        });
      }
    };

    for (let i = eggs.length - 1; i >= 0; i--) {
      const e = eggs[i];
      e.age += dt;
      if (e.age >= EGG_MAX_AGE || e.y < voidDespawnY) {
        eggs.splice(i, 1);
        continue;
      }

      const curGx = Math.round(e.x / BLOCK_SIZE);
      const curGy = Math.floor(e.y / BLOCK_SIZE) + 1;
      const curGz = Math.round(e.z / BLOCK_SIZE);
      if (isWaterBlock(getGlobalBlock(curGx, curGy, curGz))) {
        const drag = Math.max(0, 1 - 2.8 * dt);
        e.vx *= drag;
        e.vy *= drag;
        e.vz *= drag;
      }

      e.vy -= EGG_GRAVITY * dt;

      const dx = e.vx * dt;
      const dy = e.vy * dt;
      const dz = e.vz * dt;
      const dist = Math.hypot(dx, dy, dz);
      const steps = Math.max(1, Math.ceil(dist / 0.18));

      let hit = false;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sx = e.x + dx * t;
        const sy = e.y + dy * t;
        const sz = e.z + dz * t;

        // Попадание по мобу — отбрасывание, вспышка и паника БЕЗ урона
        const hitMob = mobStore.findMobAtPoint(sx, sy, sz, 0.22);
        if (hitMob) {
          const len = Math.hypot(e.vx, e.vz) || 1;
          mobStore.damageMob(hitMob.id, 0, e.vx / len, e.vz / len, 5.5, true);
          spawnBurst(sx, sy, sz);
          eggs.splice(i, 1);
          hit = true;
          break;
        }

        const gx = Math.round(sx / BLOCK_SIZE);
        const gy = Math.floor(sy / BLOCK_SIZE) + 1;
        const gz = Math.round(sz / BLOCK_SIZE);
        if (isSolidEggObstacle(gx, gy, gz, sx, sy, sz)) {
          const len = dist || 1;
          spawnBurst(
            sx - (dx / len) * 0.12,
            sy - (dy / len) * 0.12,
            sz - (dz / len) * 0.12,
          );
          eggs.splice(i, 1);
          hit = true;
          break;
        }
      }

      if (!hit) {
        e.x += dx;
        e.y += dy;
        e.z += dz;
      }
    }

    const eCount = Math.min(eggs.length, MAX_EGGS);
    for (let i = 0; i < eCount; i++) {
      const e = eggs[i];
      tempDummy.position.set(e.x, e.y, e.z);
      tempDummy.quaternion.copy(camera.quaternion);
      tempDummy.scale.set(1, 1, 1);
      tempDummy.updateMatrix();
      eggMesh.setMatrixAt(i, tempDummy.matrix);
    }
    eggMesh.count = eCount;
    if (eCount > 0) eggMesh.instanceMatrix.needsUpdate = true;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        particles.splice(i, 1);
        continue;
      }
      p.vy -= PARTICLE_GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
    }

    const pCount = Math.min(particles.length, MAX_PARTICLES);
    for (let i = 0; i < pCount; i++) {
      const p = particles[i];
      const t = p.age / p.maxAge;
      const s = p.scale * (1 - t * 0.75);
      tempDummy.position.set(p.x, p.y, p.z);
      tempDummy.rotation.set(p.rx, p.ry, 0);
      tempDummy.scale.set(s, s, s);
      tempDummy.updateMatrix();
      pMesh.setMatrixAt(i, tempDummy.matrix);
      pMesh.setColorAt(i, SHELL_COLORS[p.colorIdx]);
    }
    pMesh.count = pCount;
    if (pCount > 0) {
      pMesh.instanceMatrix.needsUpdate = true;
      if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh
        ref={eggMeshRef}
        args={[undefined, undefined, MAX_EGGS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={particleMeshRef}
        args={[undefined, undefined, MAX_PARTICLES]}
        frustumCulled={false}
      />
    </group>
  );
}
