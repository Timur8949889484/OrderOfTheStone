import { useEffect, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BLOCK_SIZE,
  ITEM_ARROW,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
  isDoorBlock,
  isOpenDoor,
  getDoorBox,
  isPressurePlateBlock,
  isButtonBlock,
  getButtonBox,
  isTrapdoorBlock,
  isOpenTrapdoor,
  getTrapdoorBox,
  isLadderBlock,
  isFireBlock,
  isLavaBlock,
} from "../../utils/constants";
import { getGlobalBlock } from "../../store/chunkStore";
import { blockStore } from "../../store/blockStore";
import { inventoryStore } from "../../store/inventoryStore";
import { mobStore } from "../../store/mobStore";
import { buttonStore } from "../../store/buttonStore";
import { pressurePlateStore } from "../../store/pressurePlateStore";
import { packBlockKey } from "../../utils/coordKey";
import { arrowEntityTexture, customFogUniforms } from "../../utils/materials";
import { getWorldConfig } from "../../utils/worldConfig";
import { soundManager } from "../../utils/soundManager";
import { gameEvents } from "../../utils/gameEvents";

interface ArrowManagerProps {
  isPaused: boolean;
  isGenerating: boolean;
  playerPosRef: MutableRefObject<{ x: number; y: number; z: number }>;
}

interface ArrowData {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  stuck: boolean;
  stuckX: number;
  stuckY: number;
  stuckZ: number;
  inWater: boolean;
  isCritical: boolean;
  critTimer: number;
  shakeTimer: number;
  age: number;
}

interface CritParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scale: number;
}

const MAX_ARROWS = 64;
const MAX_CRIT_PARTICLES = 256;
const ARROW_GRAVITY = 24.0;
const ARROW_DESPAWN_SECONDS = 60.0;

const tempDir = new THREE.Vector3();
const tempLookTarget = new THREE.Vector3();
const tempDummy = new THREE.Object3D();

function createArrowEntityGeometry(): THREE.BufferGeometry {
  const L = 1.1;
  const halfL = L / 2;
  const W = L * (5 / 16);
  const halfW = W / 2;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    norm: [number, number, number],
  ) => {
    const vOffset = positions.length / 3;
    positions.push(...p0, ...p1, ...p2, ...p3);
    normals.push(...norm, ...norm, ...norm, ...norm);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(
      vOffset,
      vOffset + 1,
      vOffset + 2,
      vOffset,
      vOffset + 2,
      vOffset + 3,
    );
  };

  // Первый спрайт вдоль древка (вертикальная плоскость)
  pushQuad(
    [0, -halfW, -halfL],
    [0, -halfW, halfL],
    [0, halfW, halfL],
    [0, halfW, -halfL],
    [1, 0, 0],
  );

  // Второй спрайт вдоль древка (горизонтальная плоскость)
  pushQuad(
    [-halfW, 0, -halfL],
    [-halfW, 0, halfL],
    [halfW, 0, halfL],
    [halfW, 0, -halfL],
    [0, 1, 0],
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  // Поворот оперения на 45° сразу в геометрии, чтобы рисовать всё одним InstancedMesh
  geo.rotateZ(Math.PI / 4);
  return geo;
}

function createCritParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 7;
  canvas.height = 7;
  const ctx = canvas.getContext("2d")!;

  ctx.clearRect(0, 0, 7, 7);

  ctx.fillStyle = "#7a5846";
  ctx.fillRect(0, 0, 2, 2);
  ctx.fillRect(5, 0, 2, 2);
  ctx.fillRect(0, 5, 2, 2);
  ctx.fillRect(5, 5, 2, 2);

  ctx.fillStyle = "#a87b62";
  ctx.fillRect(1, 1, 2, 2);
  ctx.fillRect(4, 1, 2, 2);
  ctx.fillRect(1, 4, 2, 2);
  ctx.fillRect(4, 4, 2, 2);

  ctx.fillStyle = "#cfa38a";
  ctx.fillRect(2, 2, 3, 3);
  ctx.fillStyle = "#e0bba4";
  ctx.fillRect(3, 3, 1, 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function isSolidArrowObstacle(
  gx: number,
  gy: number,
  gz: number,
  px?: number,
  py?: number,
  pz?: number,
): boolean {
  const { mapSize, minY } = getWorldConfig();
  if (gx < 0 || gx >= mapSize || gz < 0 || gz >= mapSize || gy <= minY - 1) {
    return true;
  }

  const b = getGlobalBlock(gx, gy, gz);
  if (b === -1) return true;
  if (isTrapdoorBlock(b)) {
    if (px === undefined || py === undefined || pz === undefined) {
      return !isOpenTrapdoor(b);
    }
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
    if (px === undefined || pz === undefined) return !isOpenDoor(b);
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
    if (px === undefined || py === undefined || pz === undefined) return true;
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

export function ArrowManager({
  isPaused,
  isGenerating,
  playerPosRef,
}: ArrowManagerProps) {
  const arrowsRef = useRef<ArrowData[]>([]);
  const particlesRef = useRef<CritParticle[]>([]);

  const arrowMeshRef = useRef<THREE.InstancedMesh>(null);
  const arrowMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const arrowMesh = arrowMeshRef.current;
    const particleMesh = particleMeshRef.current;
    if (!arrowMesh || !particleMesh) return;

    const arrowGeo = createArrowEntityGeometry();
    const arrowMat = new THREE.MeshBasicMaterial({
      map: arrowEntityTexture,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });

    const critTex = createCritParticleTexture();
    const particleGeo = new THREE.PlaneGeometry(1, 1);
    const particleMat = new THREE.MeshBasicMaterial({
      map: critTex,
      transparent: true,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    disposeMeshDefaults(arrowMesh);
    arrowMesh.geometry = arrowGeo;
    arrowMesh.material = arrowMat;
    arrowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    arrowMesh.count = 0;

    disposeMeshDefaults(particleMesh);
    particleMesh.geometry = particleGeo;
    particleMesh.material = particleMat;
    particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    particleMesh.count = 0;

    arrowMatRef.current = arrowMat;

    return () => {
      arrowMatRef.current = null;
      arrowGeo.dispose();
      arrowMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      critTex.dispose();
    };
  }, []);

  useEffect(() => {
    if (!isGenerating) {
      arrowsRef.current = [];
      particlesRef.current = [];
      pressurePlateStore.clearArrowCells();
      if (arrowMeshRef.current) arrowMeshRef.current.count = 0;
      if (particleMeshRef.current) particleMeshRef.current.count = 0;
      return;
    }

    const unsub = gameEvents.on(
      "shoot-arrow",
      ({ x, y, z, vx, vy, vz, isCritical }) => {
        const len = Math.hypot(vx, vy, vz) || 1;
        const arrows = arrowsRef.current;
        if (arrows.length >= MAX_ARROWS) {
          arrows.shift();
        }
        arrows.push({
          x,
          y,
          z,
          vx,
          vy,
          vz,
          dirX: vx / len,
          dirY: vy / len,
          dirZ: vz / len,
          stuck: false,
          stuckX: 0,
          stuckY: 0,
          stuckZ: 0,
          inWater: false,
          isCritical,
          critTimer: 0,
          shakeTimer: 0,
          age: 0,
        });
      },
    );

    return () => {
      unsub();
    };
  }, [isGenerating]);

  useFrame(({ camera }, delta) => {
    if (isPaused || !isGenerating) return;

    const arrowMesh = arrowMeshRef.current;
    const pMesh = particleMeshRef.current;
    if (!arrowMesh || !pMesh) return;

    const arrows = arrowsRef.current;
    const particles = particlesRef.current;

    if (arrows.length === 0) {
      pressurePlateStore.clearArrowCells();
    }

    if (arrows.length === 0 && particles.length === 0) {
      if (arrowMesh.count !== 0) arrowMesh.count = 0;
      if (pMesh.count !== 0) pMesh.count = 0;
      return;
    }

    const dt = Math.min(delta, 0.05);
    const voidDespawnY = getWorldConfig().voidDespawnY;

    if (arrowMatRef.current && arrows.length > 0) {
      arrowMatRef.current.color.copy(customFogUniforms.skyLightColor.value);
    }

    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      a.age += dt;

      if (a.age >= ARROW_DESPAWN_SECONDS || a.y < voidDespawnY) {
        arrows.splice(i, 1);
        continue;
      }

      if (a.stuck) {
        if (a.shakeTimer > 0) {
          a.shakeTimer = Math.max(0, a.shakeTimer - dt);
        }

        if (!isSolidArrowObstacle(a.stuckX, a.stuckY, a.stuckZ)) {
          a.stuck = false;
          a.vx = 0;
          a.vy = -0.5;
          a.vz = 0;
          a.isCritical = false;
          continue;
        }

        if (a.age > 0.35) {
          const dx = playerPosRef.current.x - a.x;
          const dy = playerPosRef.current.y + 1.0 - a.y;
          const dz = playerPosRef.current.z - a.z;
          if (dx * dx + dy * dy + dz * dz < 1.45 * 1.45) {
            const remaining = inventoryStore.addItem(ITEM_ARROW, 1);
            if (remaining === 0) {
              soundManager.playPickup();
              arrows.splice(i, 1);
              continue;
            }
          }
        }
        continue;
      }

      const curGx = Math.round(a.x / BLOCK_SIZE);
      const curGy = Math.floor(a.y / BLOCK_SIZE) + 1;
      const curGz = Math.round(a.z / BLOCK_SIZE);
      const curBlock = getGlobalBlock(curGx, curGy, curGz);
      const nowInWater = isWaterBlock(curBlock);

      if (nowInWater) {
        if (!a.inWater) {
          soundManager.playSplash(0.35);
        }
        a.inWater = true;
        a.isCritical = false;
        const drag = Math.max(0, 1 - 4.2 * dt);
        a.vx *= drag;
        a.vy *= drag;
        a.vz *= drag;
      } else {
        a.inWater = false;
      }

      a.vy -= ARROW_GRAVITY * dt;

      const dx = a.vx * dt;
      const dy = a.vy * dt;
      const dz = a.vz * dt;
      const moveDist = Math.hypot(dx, dy, dz);
      const steps = Math.max(1, Math.ceil(moveDist / 0.14));

      const velLen = moveDist > 0.0001 ? Math.hypot(a.vx, a.vy, a.vz) : 1;
      a.dirX = a.vx / velLen;
      a.dirY = a.vy / velLen;
      a.dirZ = a.vz / velLen;

      let hit = false;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sx = a.x + dx * t;
        const sy = a.y + dy * t;
        const sz = a.z + dz * t;

        const tipX = sx + a.dirX * 0.48;
        const tipY = sy + a.dirY * 0.48;
        const tipZ = sz + a.dirZ * 0.48;

        const hitMob = mobStore.findMobAtPoint(tipX, tipY, tipZ, 0.18);
        if (hitMob) {
          const speed = Math.hypot(a.vx, a.vy, a.vz);
          const dmg =
            Math.max(1, Math.round((speed / 84) * 7)) + (a.isCritical ? 3 : 0);
          mobStore.damageMob(hitMob.id, dmg, a.dirX, a.dirZ, 6.2, true);
          soundManager.playArrowHit();
          soundManager.playMobHurt();
          if (hitMob.kind === "pig") {
            soundManager.playPigOink(hitMob.hp <= 0 ? 0.72 : 1.25);
          }
          arrows.splice(i, 1);
          hit = true;
          break;
        }

        const gx = Math.round(tipX / BLOCK_SIZE);
        const gy = Math.floor(tipY / BLOCK_SIZE) + 1;
        const gz = Math.round(tipZ / BLOCK_SIZE);

        if (isSolidArrowObstacle(gx, gy, gz, tipX, tipY, tipZ)) {
          a.x = sx - a.dirX * 0.04;
          a.y = sy - a.dirY * 0.04;
          a.z = sz - a.dirZ * 0.04;
          a.vx = 0;
          a.vy = 0;
          a.vz = 0;
          a.stuck = true;
          a.stuckX = gx;
          a.stuckY = gy;
          a.stuckZ = gz;
          a.shakeTimer = 0.28;
          a.isCritical = false;
          const hitBlock = getGlobalBlock(gx, gy, gz);
          if (isButtonBlock(hitBlock)) {
            buttonStore.press(gx, gy, gz, hitBlock);
          }
          soundManager.playArrowHit();
          hit = true;
          break;
        }
      }

      if (!hit) {
        a.x += dx;
        a.y += dy;
        a.z += dz;

        if (a.isCritical) {
          a.critTimer += dt;
          while (a.critTimer >= 0.018) {
            a.critTimer -= 0.018;
            if (particles.length >= MAX_CRIT_PARTICLES) {
              particles.shift();
            }
            const spread = 0.14;
            particles.push({
              x: a.x - a.dirX * 0.3 + (Math.random() - 0.5) * spread,
              y: a.y - a.dirY * 0.3 + (Math.random() - 0.5) * spread,
              z: a.z - a.dirZ * 0.3 + (Math.random() - 0.5) * spread,
              vx: (Math.random() - 0.5) * 0.6,
              vy: -0.4 + (Math.random() - 0.5) * 0.5,
              vz: (Math.random() - 0.5) * 0.6,
              age: 0,
              maxAge: 0.28 + Math.random() * 0.14,
              scale: 0.28 + Math.random() * 0.1,
            });
          }
        }
      }
    }

    const arrowPlateCells = new Set<number>();
    const plateHalf = (7 * BLOCK_SIZE) / 16 + 0.16;
    for (let i = 0; i < arrows.length; i++) {
      const a = arrows[i];
      for (const offset of [0, -0.35, 0.35] as const) {
        const px = a.x + a.dirX * offset;
        const py = a.y + a.dirY * offset;
        const pz = a.z + a.dirZ * offset;
        const gx = Math.round(px / BLOCK_SIZE);
        const gy = Math.floor(py / BLOCK_SIZE) + 1;
        const gz = Math.round(pz / BLOCK_SIZE);
        if (
          isPressurePlateBlock(getGlobalBlock(gx, gy, gz)) &&
          Math.abs(px - gx * BLOCK_SIZE) < plateHalf &&
          Math.abs(pz - gz * BLOCK_SIZE) < plateHalf &&
          py >= (gy - 1) * BLOCK_SIZE - 0.18 &&
          py <= (gy - 1) * BLOCK_SIZE + 0.55
        ) {
          arrowPlateCells.add(packBlockKey(gx, gy, gz));
        }
      }
    }
    pressurePlateStore.setArrowCells(arrowPlateCells);

    const aCount = Math.min(arrows.length, MAX_ARROWS);
    for (let i = 0; i < aCount; i++) {
      const a = arrows[i];
      tempDummy.position.set(a.x, a.y, a.z);
      tempDir.set(a.dirX, a.dirY, a.dirZ);
      tempLookTarget.copy(tempDummy.position).add(tempDir);
      tempDummy.lookAt(tempLookTarget);

      if (a.shakeTimer > 0) {
        const wobble =
          Math.sin(a.shakeTimer * 75) * (a.shakeTimer / 0.28) * 0.18;
        tempDummy.rotateX(wobble);
        tempDummy.rotateY(wobble * 0.7);
      }

      tempDummy.scale.set(1, 1, 1);
      tempDummy.updateMatrix();
      arrowMesh.setMatrixAt(i, tempDummy.matrix);
    }
    arrowMesh.count = aCount;
    if (aCount > 0) {
      arrowMesh.instanceMatrix.needsUpdate = true;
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

    const pCount = Math.min(particles.length, MAX_CRIT_PARTICLES);
    for (let i = 0; i < pCount; i++) {
      const p = particles[i];
      const t = p.age / p.maxAge;
      const s = p.scale * (1 - t * 0.65);
      tempDummy.position.set(p.x, p.y, p.z);
      tempDummy.quaternion.copy(camera.quaternion);
      tempDummy.scale.set(s, s, s);
      tempDummy.updateMatrix();
      pMesh.setMatrixAt(i, tempDummy.matrix);
    }
    pMesh.count = pCount;
    if (pCount > 0) {
      pMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <instancedMesh
        ref={arrowMeshRef}
        args={[undefined, undefined, MAX_ARROWS]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={particleMeshRef}
        args={[undefined, undefined, MAX_CRIT_PARTICLES]}
        frustumCulled={false}
      />
    </group>
  );
}
