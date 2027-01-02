import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getGlobalBlock } from "../../store/chunkStore";
import { atlasArrayTexture } from "../../utils/arrayTexture";
import { customFogUniforms } from "../../utils/materials";
import { getBlockDef } from "../../registry/gameRegistry";
import {
  isSlabBlock,
  isTopSlabBlock,
  BLOCK_SIZE,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
  isDoorBlock,
  getDoorBox,
  isPressedPressurePlate,
  getButtonBox,
  isTrapdoorBlock,
  getTrapdoorBox,
  isLadderBlock,
  getLadderBox,
  // isWallBlock,
  BLOCK_IRON_BARS,
  isPressurePlateBlock,
  isButtonBlock,
  isFenceBlock,
  isFenceGateBlock,
  BLOCK_GLASS_PANE,
  isFireBlock,
  isLavaBlock,
} from "../../utils/constants";
import { gameEvents } from "../../utils/gameEvents";

const MAX_PARTICLES = 320;
const PARTICLE_LIFETIME = 0.6;
const GRAVITY = 18;
const SPREAD = 0.28;

const dummy = new THREE.Object3D();

interface ParticlePool {
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  scale: Float32Array;
  shrink: Float32Array;
  delay: Float32Array;
  age: Float32Array;
  uvLayerData: Float32Array;
  tintData: Float32Array;
}

function createParticlePool(): ParticlePool {
  return {
    px: new Float32Array(MAX_PARTICLES),
    py: new Float32Array(MAX_PARTICLES),
    pz: new Float32Array(MAX_PARTICLES),
    vx: new Float32Array(MAX_PARTICLES),
    vy: new Float32Array(MAX_PARTICLES),
    vz: new Float32Array(MAX_PARTICLES),
    scale: new Float32Array(MAX_PARTICLES),
    shrink: new Float32Array(MAX_PARTICLES),
    delay: new Float32Array(MAX_PARTICLES),
    age: new Float32Array(MAX_PARTICLES),
    // (offsetX, offsetY, uvScale, atlasLayer)
    uvLayerData: new Float32Array(MAX_PARTICLES * 4),
    // (r, g, b) оттенок частицы (например, для листвы и травы)
    tintData: new Float32Array(MAX_PARTICLES * 3),
  };
}

export const ParticleManager = () => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const poolRef = useRef<ParticlePool | null>(null);
  const uvLayerAttrRef = useRef<THREE.InstancedBufferAttribute | null>(null);
  const tintAttrRef = useRef<THREE.InstancedBufferAttribute | null>(null);
  const countRef = useRef(0);
  const attrsDirtyRef = useRef(false);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const pool = createParticlePool();
    poolRef.current = pool;
    countRef.current = 0;
    attrsDirtyRef.current = false;

    const geo = new THREE.PlaneGeometry(1, 1);

    const uvAttr = new THREE.InstancedBufferAttribute(pool.uvLayerData, 4);
    uvAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aUvLayer", uvAttr);

    const colorAttr = new THREE.InstancedBufferAttribute(pool.tintData, 3);
    colorAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aTint", colorAttr);

    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: false,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: {
        uAtlasArray: { value: atlasArrayTexture },
        uSkyLightColor: customFogUniforms.skyLightColor,
      },
      vertexShader: `
        in vec4 aUvLayer;
        in vec3 aTint;

        uniform vec3 uSkyLightColor;

        out vec2 vUv;
        flat out float vLayer;
        out vec3 vColor;

        void main() {
          vUv = uv * aUvLayer.z + aUvLayer.xy;
          vLayer = aUvLayer.w;
          vColor = aTint * uSkyLightColor * 0.55;

          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform mediump sampler2DArray uAtlasArray;

        in vec2 vUv;
        flat in float vLayer;
        in vec3 vColor;

        out vec4 outColor;

        void main() {
          vec4 texel = texture(uAtlasArray, vec3(vUv, vLayer));
          if (texel.a < 0.1) discard;
          outColor = linearToOutputTexel(vec4(texel.rgb * vColor, 1.0));
        }
      `,
    });

    const prevGeo = mesh.geometry;
    const prevMat = mesh.material;
    mesh.geometry = geo;
    mesh.material = mat;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;

    if (prevGeo && prevGeo !== geo) prevGeo.dispose();
    if (prevMat && prevMat !== mat) {
      if (Array.isArray(prevMat)) prevMat.forEach((m) => m.dispose());
      else prevMat.dispose();
    }

    uvLayerAttrRef.current = uvAttr;
    tintAttrRef.current = colorAttr;

    const spawnBurst = (
      x: number,
      y: number,
      z: number,
      blockType: number,
      count: number,
      speedMultiplier: number,
    ) => {
      if (isTorchBlock(blockType) || isFireBlock(blockType)) return;

      const def = getBlockDef(blockType);
      const layer = def?.atlasSlots?.sideX ?? def?.atlasSlots?.top ?? 2;
      const isFullTile = Boolean(def?.transparent);
      const r = def?.tint ? def.tint[0] : 1;
      const g = def?.tint ? def.tint[1] : 1;
      const b = def?.tint ? def.tint[2] : 1;

      for (let k = 0; k < count; k++) {
        let i = countRef.current;
        if (i >= MAX_PARTICLES) {
          i = Math.floor(Math.random() * MAX_PARTICLES);
        } else {
          countRef.current = i + 1;
        }

        pool.px[i] = x + (Math.random() - 0.5) * SPREAD;
        pool.py[i] = y + (Math.random() - 0.5) * SPREAD;
        pool.pz[i] = z + (Math.random() - 0.5) * SPREAD;

        pool.vx[i] = (Math.random() - 0.5) * 3 * speedMultiplier;
        pool.vy[i] = Math.random() * 2.5 * speedMultiplier + 0.5;
        pool.vz[i] = (Math.random() - 0.5) * 3 * speedMultiplier;

        pool.scale[i] = Math.random() * 0.13 + 0.09;
        pool.shrink[i] = Math.random() * 0.8 + 0.5;
        pool.delay[i] = Math.random() * 0.1 + 0.1;
        pool.age[i] = 0;

        const uvIdx = i * 4;
        if (isFullTile) {
          pool.uvLayerData[uvIdx] = 0;
          pool.uvLayerData[uvIdx + 1] = 0;
          pool.uvLayerData[uvIdx + 2] = 1;
        } else {
          pool.uvLayerData[uvIdx] = Math.random() * 0.5;
          pool.uvLayerData[uvIdx + 1] = Math.random() * 0.5;
          pool.uvLayerData[uvIdx + 2] = 0.5;
        }
        pool.uvLayerData[uvIdx + 3] = layer;

        const cIdx = i * 3;
        pool.tintData[cIdx] = r;
        pool.tintData[cIdx + 1] = g;
        pool.tintData[cIdx + 2] = b;
      }

      attrsDirtyRef.current = true;
    };

    const unsubMining = gameEvents.on(
      "spawn-mining-particles",
      ({ x, y, z, blockType, nx = 0, ny = 0, nz = 0 }) => {
        if (isDoorBlock(blockType)) {
          const box = getDoorBox(blockType, BLOCK_SIZE);
          const halfX = (box.x1 - box.x0) * 0.5;
          const halfZ = (box.z1 - box.z0) * 0.5;
          const cx = x * BLOCK_SIZE + (box.x0 + box.x1) * 0.5;
          const cy = (y - 0.5) * BLOCK_SIZE + (box.y0 + box.y1) * 0.5;
          const cz = z * BLOCK_SIZE + (box.z0 + box.z1) * 0.5;
          spawnBurst(
            cx + nx * (halfX + 0.06),
            cy + ny * (BLOCK_SIZE * 0.5 + 0.06),
            cz + nz * (halfZ + 0.06),
            blockType,
            6,
            0.95,
          );
          return;
        }
        if (blockType === BLOCK_IRON_BARS) {
          const P = BLOCK_SIZE / 16;
          const connects = (nb: number) =>
            nb !== 0 &&
            !isWaterBlock(nb) &&
            !isTorchBlock(nb) &&
            !isPlantBlock(nb) &&
            !isPressurePlateBlock(nb) &&
            !isButtonBlock(nb) &&
            !isLadderBlock(nb) &&
            !isFenceBlock(nb) &&
            !isFenceGateBlock(nb) &&
            nb !== BLOCK_GLASS_PANE;
          let cE = connects(getGlobalBlock(x + 1, y, z));
          let cW = connects(getGlobalBlock(x - 1, y, z));
          let cS = connects(getGlobalBlock(x, y, z + 1));
          let cN = connects(getGlobalBlock(x, y, z - 1));
          if (!cE && !cW && !cS && !cN) {
            cE = true;
            cW = true;
            cS = true;
            cN = true;
          }
          const T = P / 1.5;
          const minX = cW ? -BLOCK_SIZE * 0.5 : -T;
          const maxX = cE ? BLOCK_SIZE * 0.5 : T;
          const minZ = cN ? -BLOCK_SIZE * 0.5 : -T;
          const maxZ = cS ? BLOCK_SIZE * 0.5 : T;
          spawnBurst(
            x * BLOCK_SIZE +
              (minX + maxX) * 0.5 +
              nx * ((maxX - minX) * 0.5 + 0.04),
            (y - 0.5) * BLOCK_SIZE + ny * (BLOCK_SIZE * 0.5 + 0.04),
            z * BLOCK_SIZE +
              (minZ + maxZ) * 0.5 +
              nz * ((maxZ - minZ) * 0.5 + 0.04),
            blockType,
            6,
            0.95,
          );
          return;
        }
        if (isLadderBlock(blockType)) {
          const lBox = getLadderBox(blockType, BLOCK_SIZE);
          spawnBurst(
            x * BLOCK_SIZE + (lBox.x0 + lBox.x1) * 0.5 + nx * 0.08,
            (y - 0.5) * BLOCK_SIZE,
            z * BLOCK_SIZE + (lBox.z0 + lBox.z1) * 0.5 + nz * 0.08,
            blockType,
            6,
            0.95,
          );
          return;
        }
        if (isTrapdoorBlock(blockType)) {
          const tBox = getTrapdoorBox(blockType, BLOCK_SIZE);
          const cx = x * BLOCK_SIZE + (tBox.x0 + tBox.x1) * 0.5;
          const cy = (y - 0.5) * BLOCK_SIZE + (tBox.y0 + tBox.y1) * 0.5;
          const cz = z * BLOCK_SIZE + (tBox.z0 + tBox.z1) * 0.5;
          spawnBurst(
            cx + nx * ((tBox.x1 - tBox.x0) * 0.5 + 0.04),
            cy + ny * ((tBox.y1 - tBox.y0) * 0.5 + 0.04),
            cz + nz * ((tBox.z1 - tBox.z0) * 0.5 + 0.04),
            blockType,
            6,
            0.95,
          );
          return;
        }
        if (isButtonBlock(blockType)) {
          const bBox = getButtonBox(blockType, BLOCK_SIZE);
          const cx = x * BLOCK_SIZE + (bBox.x0 + bBox.x1) * 0.5;
          const cy = (y - 0.5) * BLOCK_SIZE + (bBox.y0 + bBox.y1) * 0.5;
          const cz = z * BLOCK_SIZE + (bBox.z0 + bBox.z1) * 0.5;
          spawnBurst(
            cx + nx * ((bBox.x1 - bBox.x0) * 0.5 + 0.04),
            cy + ny * ((bBox.y1 - bBox.y0) * 0.5 + 0.04),
            cz + nz * ((bBox.z1 - bBox.z0) * 0.5 + 0.04),
            blockType,
            6,
            0.95,
          );
          return;
        }
        if (isPressurePlateBlock(blockType)) {
          const P = BLOCK_SIZE / 16;
          const plateTopY =
            (y - 1) * BLOCK_SIZE +
            (isPressedPressurePlate(blockType) ? 0.5 : 1) * P;
          spawnBurst(
            x * BLOCK_SIZE + nx * (7 * P),
            plateTopY + 0.04,
            z * BLOCK_SIZE + nz * (7 * P),
            blockType,
            6,
            0.95,
          );
          return;
        }
        const offset = BLOCK_SIZE * 0.6;
        let py = (y - 0.5) * BLOCK_SIZE + ny * offset;
        if (isSlabBlock(blockType)) {
          py = isTopSlabBlock(blockType)
            ? ny < 0
              ? (y - 0.5) * BLOCK_SIZE - 0.08
              : (y - 0.25) * BLOCK_SIZE + ny * (BLOCK_SIZE * 0.3)
            : ny > 0
              ? (y - 0.5) * BLOCK_SIZE + 0.08
              : (y - 0.75) * BLOCK_SIZE + ny * (BLOCK_SIZE * 0.3);
        }
        spawnBurst(
          x * BLOCK_SIZE + nx * offset,
          py,
          z * BLOCK_SIZE + nz * offset,
          blockType,
          6,
          0.95,
        );
      },
    );

    const unsubBreak = gameEvents.on(
      "spawn-break-particles",
      ({ x, y, z, blockType }) => {
        if (isDoorBlock(blockType)) {
          const box = getDoorBox(blockType, BLOCK_SIZE);
          const cx = x * BLOCK_SIZE + (box.x0 + box.x1) * 0.5;
          const cy = (y - 0.5) * BLOCK_SIZE + (box.y0 + box.y1) * 0.5;
          const cz = z * BLOCK_SIZE + (box.z0 + box.z1) * 0.5;
          spawnBurst(cx, cy, cz, blockType, 20, 1.5);
          return;
        }
        if (isLadderBlock(blockType)) {
          const lBox = getLadderBox(blockType, BLOCK_SIZE);
          spawnBurst(
            x * BLOCK_SIZE + (lBox.x0 + lBox.x1) * 0.5,
            (y - 0.5) * BLOCK_SIZE,
            z * BLOCK_SIZE + (lBox.z0 + lBox.z1) * 0.5,
            blockType,
            16,
            1.35,
          );
          return;
        }
        if (isTrapdoorBlock(blockType)) {
          const tBox = getTrapdoorBox(blockType, BLOCK_SIZE);
          spawnBurst(
            x * BLOCK_SIZE + (tBox.x0 + tBox.x1) * 0.5,
            (y - 0.5) * BLOCK_SIZE + (tBox.y0 + tBox.y1) * 0.5,
            z * BLOCK_SIZE + (tBox.z0 + tBox.z1) * 0.5,
            blockType,
            18,
            1.4,
          );
          return;
        }
        if (isButtonBlock(blockType)) {
          const bBox = getButtonBox(blockType, BLOCK_SIZE);
          spawnBurst(
            x * BLOCK_SIZE + (bBox.x0 + bBox.x1) * 0.5,
            (y - 0.5) * BLOCK_SIZE + (bBox.y0 + bBox.y1) * 0.5,
            z * BLOCK_SIZE + (bBox.z0 + bBox.z1) * 0.5,
            blockType,
            16,
            1.35,
          );
          return;
        }
        if (isPressurePlateBlock(blockType)) {
          const P = BLOCK_SIZE / 16;
          const plateTopY =
            (y - 1) * BLOCK_SIZE +
            (isPressedPressurePlate(blockType) ? 0.5 : 1) * P;
          spawnBurst(
            x * BLOCK_SIZE,
            plateTopY + 0.04,
            z * BLOCK_SIZE,
            blockType,
            20,
            1.5,
          );
          return;
        }
        const py = isSlabBlock(blockType)
          ? isTopSlabBlock(blockType)
            ? (y - 0.25) * BLOCK_SIZE
            : (y - 0.75) * BLOCK_SIZE
          : (y - 0.5) * BLOCK_SIZE;
        spawnBurst(x * BLOCK_SIZE, py, z * BLOCK_SIZE, blockType, 20, 1.5);
      },
    );

    return () => {
      unsubMining();
      unsubBreak();
      poolRef.current = null;
      uvLayerAttrRef.current = null;
      tintAttrRef.current = null;
      countRef.current = 0;
      geo.dispose();
      mat.dispose();
    };
  }, []);

  useFrame(({ camera }, delta) => {
    const mesh = meshRef.current;
    const pool = poolRef.current;
    if (!mesh || !pool) return;

    let count = countRef.current;
    if (count === 0) {
      if (mesh.count !== 0) mesh.count = 0;
      return;
    }

    const dt = Math.min(delta, 0.05);
    let swapped = false;

    for (let i = count - 1; i >= 0; i--) {
      const nextAge = pool.age[i] + dt;
      if (nextAge >= PARTICLE_LIFETIME) {
        const last = count - 1;
        if (i !== last) {
          pool.px[i] = pool.px[last];
          pool.py[i] = pool.py[last];
          pool.pz[i] = pool.pz[last];
          pool.vx[i] = pool.vx[last];
          pool.vy[i] = pool.vy[last];
          pool.vz[i] = pool.vz[last];
          pool.scale[i] = pool.scale[last];
          pool.shrink[i] = pool.shrink[last];
          pool.delay[i] = pool.delay[last];
          pool.age[i] = pool.age[last];

          const dstUv = i * 4;
          const srcUv = last * 4;
          pool.uvLayerData[dstUv] = pool.uvLayerData[srcUv];
          pool.uvLayerData[dstUv + 1] = pool.uvLayerData[srcUv + 1];
          pool.uvLayerData[dstUv + 2] = pool.uvLayerData[srcUv + 2];
          pool.uvLayerData[dstUv + 3] = pool.uvLayerData[srcUv + 3];

          const dstC = i * 3;
          const srcC = last * 3;
          pool.tintData[dstC] = pool.tintData[srcC];
          pool.tintData[dstC + 1] = pool.tintData[srcC + 1];
          pool.tintData[dstC + 2] = pool.tintData[srcC + 2];
        }
        count--;
        swapped = true;
        continue;
      }

      pool.age[i] = nextAge;

      let px = pool.px[i];
      let py = pool.py[i];
      let pz = pool.pz[i];
      let vx = pool.vx[i];
      let vy = pool.vy[i];
      let vz = pool.vz[i];

      if (vy !== 0 || vx !== 0 || vz !== 0) {
        vy -= GRAVITY * dt;

        const nextX = px + vx * dt;
        const nextY = py + vy * dt;
        const nextZ = pz + vz * dt;

        const gridX = Math.round(nextX / BLOCK_SIZE);
        const gridY = Math.round(nextY / BLOCK_SIZE + 0.5);
        const gridZ = Math.round(nextZ / BLOCK_SIZE);

        const blockBelow = getGlobalBlock(gridX, gridY, gridZ);
        const isSolid =
          blockBelow > 0 &&
          !isTorchBlock(blockBelow) &&
          !isWaterBlock(blockBelow) &&
          !isPlantBlock(blockBelow) &&
          !isFireBlock(blockBelow) &&
          !isLavaBlock(blockBelow);

        if (isSolid) {
          const blockTopY = gridY * BLOCK_SIZE;
          if (py >= blockTopY && nextY <= blockTopY) {
            py = blockTopY + 0.02;
            vx = 0;
            vy = 0;
            vz = 0;
          } else {
            py = nextY;
          }
        } else {
          py = nextY;
        }

        if (vy !== 0) {
          px = nextX;
          pz = nextZ;
        }

        pool.px[i] = px;
        pool.py[i] = py;
        pool.pz[i] = pz;
        pool.vx[i] = vx;
        pool.vy[i] = vy;
        pool.vz[i] = vz;
      }

      let s = pool.scale[i];
      if (nextAge > pool.delay[i]) {
        s = Math.max(0, s - pool.shrink[i] * dt);
        pool.scale[i] = s;
      }

      dummy.position.set(px, py, pz);
      dummy.quaternion.copy(camera.quaternion);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    countRef.current = count;
    mesh.count = count;

    if (count > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      if (attrsDirtyRef.current || swapped) {
        if (uvLayerAttrRef.current) uvLayerAttrRef.current.needsUpdate = true;
        if (tintAttrRef.current) tintAttrRef.current.needsUpdate = true;
        attrsDirtyRef.current = false;
      }
    } else {
      attrsDirtyRef.current = false;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, MAX_PARTICLES]}
      frustumCulled={false}
    />
  );
};
