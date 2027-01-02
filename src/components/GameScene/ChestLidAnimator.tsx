import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  BLOCK_CHEST_NORTH,
  BLOCK_CHEST_SOUTH,
  BLOCK_CHEST_WEST,
  BLOCK_SIZE,
  CHUNK_SIZE,
  IS_MOBILE,
  getChestOpenVariant,
  isChestBlock,
  isPlantBlock,
  isTorchBlock,
  isWaterBlock,
} from "../../utils/constants";
import { packChunkKey } from "../../utils/coordKey";
import { getWorldConfig } from "../../utils/worldConfig";
import { blockStore } from "../../store/blockStore";
import { getGlobalBlock } from "../../store/chunkStore";
import { resolveChestGroup } from "../../store/chestStore";
import {
  chestBigBackLeftTexture,
  chestBigBackRightTexture,
  chestBigFrontLeftTexture,
  chestBigFrontRightTexture,
  chestInsideTexture,
  chestLatchTexture,
  chestSmallFrontTexture,
  chestSmallSideTexture,
  chestSmallTopTexture,
  customFogUniforms,
} from "../../utils/materials";
import { gameEvents } from "../../utils/gameEvents";
import { REGION_SIZE } from "../../utils/constants";

interface ChestLidAnimatorProps {
  isPaused: boolean;
  isGenerating: boolean;
}

interface LidAnimEntry {
  key: string;
  cells: { x: number; y: number; z: number }[];
  baseType: number;
  isDouble: boolean;
  targetOpen: boolean;
  progress: number;
  waitingOpenRegions: Set<number>;
  openWaitFallback: number;
  closeDispatched: boolean;
  waitingCloseRegions: Set<number>;
  closeWaitFallback: number;
  groupPos: [number, number, number];
  axis: "x" | "z";
  sign: 1 | -1;
}

const H = BLOCK_SIZE / 2;
const P = BLOCK_SIZE / 16;
const LID_MAX_ANGLE = Math.PI * 0.48;
const LID_SPEED = 4.0;
const OPEN_WAIT_FALLBACK_S = 0.25;
const CLOSE_WAIT_FALLBACK_S = 0.45;
// Совпадает с UNIT_FACES в chunk.worker.ts: [+X, -X, +Y, -Y, +Z, -Z]
const FACE_SHADES = [0.9, 0.9, 1.0, 0.75, 0.85, 0.85] as const;
const INSIDE_SHADE = 0.82;
const SKY_LIGHT_LUT = Array.from({ length: 16 }, (_, i) =>
  Math.pow(i / 15.0, 1.8),
);

function getCellRegionKeys(cells: { x: number; z: number }[]): number[] {
  const keys = new Set<number>();
  for (const c of cells) {
    const cx = Math.floor(c.x / CHUNK_SIZE);
    const cz = Math.floor(c.z / CHUNK_SIZE);
    keys.add(
      packChunkKey(Math.floor(cx / REGION_SIZE), Math.floor(cz / REGION_SIZE)),
    );
  }
  return Array.from(keys);
}

// Совпадает с расчётом освещённости блока сундука в chunk.worker.ts
function estimateChestSkyLight(
  cells: { x: number; y: number; z: number }[],
): number {
  const { maxY } = getWorldConfig();
  let best = 0;

  for (const c of cells) {
    let openAbove = true;
    for (let yy = c.y + 1; yy <= maxY; yy++) {
      const b = getGlobalBlock(c.x, yy, c.z);
      if (b === -1) break;
      if (b !== 0 && !isWaterBlock(b) && !isTorchBlock(b) && !isPlantBlock(b)) {
        openAbove = false;
        break;
      }
    }
    if (openAbove) return SKY_LIGHT_LUT[14];

    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      let sideOpen = true;
      for (let yy = c.y; yy <= maxY; yy++) {
        const b = getGlobalBlock(c.x + dx, yy, c.z + dz);
        if (b === -1) break;
        if (
          b !== 0 &&
          !isWaterBlock(b) &&
          !isTorchBlock(b) &&
          !isPlantBlock(b)
        ) {
          sideOpen = false;
          break;
        }
      }
      if (sideOpen) best = Math.max(best, 13);
    }
  }

  return SKY_LIGHT_LUT[best > 0 ? best : 6];
}

// Тот же GLSL3-шейдер, что и у atlasMaterial — крышка не ярче и не «светится»
function createChestLidMaterial(
  map: THREE.Texture,
  shade: number,
  skyLight: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    uniforms: {
      uMap: { value: map },
      uSkyLight: { value: skyLight },
      uShade: { value: shade },
      customFogColor: customFogUniforms.fogColor,
      customSkyTopColor: customFogUniforms.skyTopColor,
      customSkyLightColor: customFogUniforms.skyLightColor,
      customHorizonHeight: customFogUniforms.horizonHeight,
      customFogNear: customFogUniforms.fogNear,
      customFogFar: customFogUniforms.fogFar,
    },
    vertexShader: `
      uniform vec3 customFogColor;
      uniform vec3 customSkyTopColor;
      uniform vec3 customSkyLightColor;
      uniform float customHorizonHeight;
      uniform float customFogNear;
      uniform float customFogFar;
      uniform float uSkyLight;
      uniform float uShade;

      out vec2 vUv;
      out vec3 vColorLight;
      out vec3 vFogColor;
      out float vFogFactor;

      void main() {
        vUv = uv;
        float skyL = clamp(uSkyLight, 0.0, 1.0);
        vec3 skyAmbient = vec3(0.06, 0.06, 0.07);
        vec3 skyContrib = mix(skyAmbient, customSkyLightColor, skyL);
        vColorLight = vec3(uShade) * skyContrib;

        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;

        float radialDist = length(mvPosition.xyz);
        vFogFactor = (radialDist - customFogNear) / (customFogFar - customFogNear);
        vec3 viewDir = normalize(worldPos.xyz - cameraPosition);
        float fogT = smoothstep(-0.05, customHorizonHeight, viewDir.y);
        vFogColor = mix(customFogColor, customSkyTopColor, fogT);
      }
    `,
    fragmentShader: `
      precision ${IS_MOBILE ? "mediump" : "highp"} float;
      uniform sampler2D uMap;

      in vec2 vUv;
      in vec3 vColorLight;
      in vec3 vFogColor;
      in float vFogFactor;

      out vec4 outColor;

      void main() {
        vec4 texel = texture(uMap, vUv);
        float fog = clamp(vFogFactor, 0.0, 1.0);
        vec3 srgbRgb = linearToOutputTexel(vec4(texel.rgb * vColorLight, 1.0)).rgb;
        outColor = vec4(mix(srgbRgb, vFogColor, fog), 1.0);
      }
    `,
  });
}

function cropLidUvs(
  geo: THREE.BoxGeometry,
  vMin: number,
  vMax: number,
  topU0 = 0,
  topU1 = 1,
  topV0 = 0,
  topV1 = 1,
) {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const ny = norm.getY(i);
    if (Math.abs(ny) < 0.5) {
      uv.setY(i, vMin + (vMax - vMin) * uv.getY(i));
    } else if (ny > 0.5) {
      uv.setXY(
        i,
        topU0 + (topU1 - topU0) * uv.getX(i),
        topV0 + (topV1 - topV0) * uv.getY(i),
      );
    }
  }
  uv.needsUpdate = true;
}

function buildHalfLidMesh(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  textures: readonly [
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
    THREE.Texture,
  ],
  skipFaces: Set<number>,
  skyLight: number,
  topU0 = 0,
  topU1 = 1,
  topV0 = 0,
  topV1 = 1,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(x1 - x0, 5 * P, z1 - z0);
  geo.translate((x0 + x1) * 0.5, 2.5 * P, (z0 + z1) * 0.5);
  cropLidUvs(geo, 9 / 14, 1, topU0, topU1, topV0, topV1);

  const mats = textures.map((map, idx) => {
    if (skipFaces.has(idx)) {
      return new THREE.MeshBasicMaterial({ visible: false });
    }
    return createChestLidMaterial(map, FACE_SHADES[idx], skyLight);
  });

  return new THREE.Mesh(geo, mats);
}

function buildLidUndersideMesh(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  skyLight: number,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ);
  geo.rotateX(Math.PI / 2);
  geo.translate((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);
  const mat = createChestLidMaterial(
    chestInsideTexture,
    INSIDE_SHADE,
    skyLight,
  );
  return new THREE.Mesh(geo, mat);
}

function buildLatchMesh(
  lx0: number,
  lx1: number,
  lz0: number,
  lz1: number,
  isZ: boolean,
  skyLight: number,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(lx1 - lx0, 4 * P, lz1 - lz0);
  geo.translate((lx0 + lx1) * 0.5, 0, (lz0 + lz1) * 0.5);

  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = norm.getY(i);
    const nz = Math.abs(norm.getZ(i));
    const bu = uv.getX(i);
    const bv = uv.getY(i);
    if (ny > 0.5) uv.setXY(i, isZ ? bu : bv, 0.75 + (isZ ? bv : bu) * 0.25);
    else if (ny < -0.5) uv.setXY(i, isZ ? bu : bv, (isZ ? bv : bu) * 0.25);
    else if ((isZ && nx > 0.5) || (!isZ && nz > 0.5)) uv.setXY(i, bu * 0.5, bv);
  }
  uv.needsUpdate = true;

  const mats = FACE_SHADES.map((s) =>
    createChestLidMaterial(chestLatchTexture, s, skyLight),
  );
  return new THREE.Mesh(geo, mats);
}

function ChestLidVisual({
  entry,
  onBind,
}: {
  entry: LidAnimEntry;
  onBind: (key: string, group: THREE.Group | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    const { baseType, isDouble } = entry;
    const isZ =
      baseType === BLOCK_CHEST_SOUTH || baseType === BLOCK_CHEST_NORTH;
    const skyLight = estimateChestSkyLight(entry.cells);

    const addHalf = (
      ox: number,
      oz: number,
      isPrimary: boolean,
      isSingle: boolean,
    ) => {
      let x0 = ox - 7 * P,
        x1 = ox + 7 * P,
        z0 = oz - 7 * P,
        z1 = oz + 7 * P;
      let topU0 = 0,
        topU1 = 1,
        topV0 = 0,
        topV1 = 1;
      // Нижнюю грань (-Y) рисуем одним сплошным PlaneGeometry ниже, без шва посередине
      const skip = new Set<number>([3]);

      if (!isSingle) {
        if (isZ) {
          if (isPrimary) {
            x1 = ox + H;
            skip.add(0);
          } else {
            x0 = ox - H;
            skip.add(1);
          }
          topU0 = isPrimary ? 0 : 0.5;
          topU1 = isPrimary ? 0.5 : 1;
        } else {
          if (isPrimary) {
            z1 = oz + H;
            skip.add(4);
          } else {
            z0 = oz - H;
            skip.add(5);
          }
          topV0 = isPrimary ? 0.5 : 0;
          topV1 = isPrimary ? 1 : 0.5;
        }
      }

      let front = chestSmallFrontTexture;
      let back = chestSmallSideTexture;
      let left = chestSmallSideTexture;
      let right = chestSmallSideTexture;

      if (!isSingle) {
        if (baseType === BLOCK_CHEST_SOUTH) {
          front = isPrimary
            ? chestBigFrontRightTexture
            : chestBigFrontLeftTexture;
          back = isPrimary ? chestBigBackRightTexture : chestBigBackLeftTexture;
        } else if (baseType === BLOCK_CHEST_NORTH) {
          front = isPrimary
            ? chestBigFrontLeftTexture
            : chestBigFrontRightTexture;
          back = isPrimary ? chestBigBackLeftTexture : chestBigBackRightTexture;
        } else if (baseType === BLOCK_CHEST_WEST) {
          left = isPrimary
            ? chestBigFrontRightTexture
            : chestBigFrontLeftTexture;
          right = isPrimary
            ? chestBigBackRightTexture
            : chestBigBackLeftTexture;
        } else {
          right = isPrimary
            ? chestBigFrontLeftTexture
            : chestBigFrontRightTexture;
          left = isPrimary ? chestBigBackLeftTexture : chestBigBackRightTexture;
        }
      } else {
        if (baseType === BLOCK_CHEST_SOUTH) front = chestSmallFrontTexture;
        else if (baseType === BLOCK_CHEST_NORTH) back = chestSmallFrontTexture;
        else if (baseType === BLOCK_CHEST_WEST) left = chestSmallFrontTexture;
        else right = chestSmallFrontTexture;
      }

      group.add(
        buildHalfLidMesh(
          x0,
          x1,
          z0,
          z1,
          [right, left, chestSmallTopTexture, chestInsideTexture, front, back],
          skip,
          skyLight,
          topU0,
          topU1,
          topV0,
          topV1,
        ),
      );
    };

    const pCell = entry.cells[0];
    const baseOffX = pCell.x * BLOCK_SIZE - entry.groupPos[0];
    const baseOffZ = pCell.z * BLOCK_SIZE - entry.groupPos[2];

    if (!isDouble) {
      addHalf(baseOffX, baseOffZ, true, true);
      group.add(
        buildLidUndersideMesh(
          baseOffX - 7 * P,
          baseOffX + 7 * P,
          baseOffZ - 7 * P,
          baseOffZ + 7 * P,
          skyLight,
        ),
      );
    } else {
      const sCell = entry.cells[1];
      const sOffX = sCell.x * BLOCK_SIZE - entry.groupPos[0];
      const sOffZ = sCell.z * BLOCK_SIZE - entry.groupPos[2];
      addHalf(baseOffX, baseOffZ, true, false);
      addHalf(sOffX, sOffZ, false, false);
      group.add(
        buildLidUndersideMesh(
          baseOffX - 7 * P,
          (isZ ? sOffX : baseOffX) + 7 * P,
          baseOffZ - 7 * P,
          (isZ ? baseOffZ : sOffZ) + 7 * P,
          skyLight,
        ),
      );
    }

    const seamOff = isDouble ? H : 0;
    let lx0: number, lx1: number, lz0: number, lz1: number;
    if (baseType === BLOCK_CHEST_SOUTH) {
      lx0 = baseOffX + seamOff - P;
      lx1 = baseOffX + seamOff + P;
      lz0 = baseOffZ + 7 * P;
      lz1 = baseOffZ + 8 * P;
    } else if (baseType === BLOCK_CHEST_NORTH) {
      lx0 = baseOffX + seamOff - P;
      lx1 = baseOffX + seamOff + P;
      lz0 = baseOffZ - 8 * P;
      lz1 = baseOffZ - 7 * P;
    } else if (baseType === BLOCK_CHEST_WEST) {
      lx0 = baseOffX - 8 * P;
      lx1 = baseOffX - 7 * P;
      lz0 = baseOffZ + seamOff - P;
      lz1 = baseOffZ + seamOff + P;
    } else {
      lx0 = baseOffX + 7 * P;
      lx1 = baseOffX + 8 * P;
      lz0 = baseOffZ + seamOff - P;
      lz1 = baseOffZ + seamOff + P;
    }
    group.add(buildLatchMesh(lx0, lx1, lz0, lz1, isZ, skyLight));
    group.visible =
      entry.waitingOpenRegions.size === 0 || entry.openWaitFallback <= 0;
    onBind(entry.key, group);

    return () => {
      onBind(entry.key, null);
      group.children.forEach((c) => {
        const m = c as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material))
          m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      });
      group.clear();
    };
  }, [entry, onBind]);

  return <group ref={groupRef} position={entry.groupPos} />;
}

export function ChestLidAnimator({
  isPaused,
  isGenerating,
}: ChestLidAnimatorProps) {
  const animsRef = useRef<Map<string, LidAnimEntry>>(new Map());
  const groupsRef = useRef<Map<string, THREE.Group>>(new Map());
  const [renderList, setRenderList] = useState<LidAnimEntry[]>([]);
  const [prevGenerating, setPrevGenerating] = useState(isGenerating);

  if (isGenerating !== prevGenerating) {
    setPrevGenerating(isGenerating);
    if (!isGenerating) setRenderList([]);
  }

  const syncList = () => setRenderList(Array.from(animsRef.current.values()));

  useEffect(() => {
    if (!isGenerating) {
      animsRef.current.clear();
      groupsRef.current.clear();
      return;
    }

    const unsubRebuilt = gameEvents.on("region-rebuilt", ({ rKey }) => {
      for (const entry of animsRef.current.values()) {
        entry.waitingOpenRegions.delete(rKey);
        entry.waitingCloseRegions.delete(rKey);
      }
    });

    const unsubAnim = gameEvents.on("chest-anim", ({ x, y, z, open }) => {
      const rawType = getGlobalBlock(x, y, z);
      if (!isChestBlock(rawType)) return;

      const baseType = getChestOpenVariant(rawType, false);
      const groupInfo = resolveChestGroup(x, y, z, baseType);
      const cells = groupInfo.secondary
        ? [groupInfo.primary, groupInfo.secondary]
        : [groupInfo.primary];

      if (open) {
        const existing = animsRef.current.get(groupInfo.key);
        if (existing) {
          existing.targetOpen = true;
          existing.closeDispatched = false;
          existing.waitingCloseRegions.clear();
          existing.closeWaitFallback = 0;
          if (existing.progress <= 0) {
            existing.waitingOpenRegions = new Set(getCellRegionKeys(cells));
            existing.openWaitFallback = OPEN_WAIT_FALLBACK_S;
            blockStore.setBlocksBatch(
              cells.map((c) => ({
                x: c.x,
                y: c.y,
                z: c.z,
                type: getChestOpenVariant(baseType, true),
              })),
            );
          }
          return;
        }

        const p = groupInfo.primary;
        const py = (p.y - 0.5) * BLOCK_SIZE - H + 9 * P;
        let hx = p.x * BLOCK_SIZE,
          hz = p.z * BLOCK_SIZE;
        let axis: "x" | "z", sign: 1 | -1;

        if (baseType === BLOCK_CHEST_SOUTH) {
          hz -= 7 * P;
          axis = "x";
          sign = -1;
        } else if (baseType === BLOCK_CHEST_NORTH) {
          hz += 7 * P;
          axis = "x";
          sign = 1;
        } else if (baseType === BLOCK_CHEST_WEST) {
          hx += 7 * P;
          axis = "z";
          sign = -1;
        } else {
          hx -= 7 * P;
          axis = "z";
          sign = 1;
        }

        animsRef.current.set(groupInfo.key, {
          key: groupInfo.key,
          cells,
          baseType,
          isDouble: groupInfo.isDouble,
          targetOpen: true,
          progress: 0,
          waitingOpenRegions: new Set(getCellRegionKeys(cells)),
          openWaitFallback: OPEN_WAIT_FALLBACK_S,
          closeDispatched: false,
          waitingCloseRegions: new Set(),
          closeWaitFallback: 0,
          groupPos: [hx, py, hz],
          axis,
          sign,
        });
        syncList();

        blockStore.setBlocksBatch(
          cells.map((c) => ({
            x: c.x,
            y: c.y,
            z: c.z,
            type: getChestOpenVariant(baseType, true),
          })),
        );
      } else {
        const existing = animsRef.current.get(groupInfo.key);
        if (existing) {
          if (existing.progress <= 0 && existing.waitingOpenRegions.size > 0) {
            existing.waitingOpenRegions.clear();
            existing.targetOpen = false;
            existing.closeDispatched = true;
            existing.waitingCloseRegions = new Set(
              getCellRegionKeys(existing.cells),
            );
            existing.closeWaitFallback = CLOSE_WAIT_FALLBACK_S;
            blockStore.setBlocksBatch(
              existing.cells.map((c) => ({
                x: c.x,
                y: c.y,
                z: c.z,
                type: existing.baseType,
              })),
            );
          } else {
            existing.targetOpen = false;
          }
        } else {
          blockStore.setBlocksBatch(
            cells.map((c) => ({ x: c.x, y: c.y, z: c.z, type: baseType })),
          );
        }
      }
    });

    return () => {
      unsubRebuilt();
      unsubAnim();
    };
  }, [isGenerating]);

  useFrame((_, delta) => {
    if (isPaused || !isGenerating || animsRef.current.size === 0) return;

    const dt = Math.min(delta, 0.05);
    let changed = false;

    for (const [key, entry] of animsRef.current.entries()) {
      const curr = getGlobalBlock(
        entry.cells[0].x,
        entry.cells[0].y,
        entry.cells[0].z,
      );
      if (!isChestBlock(curr)) {
        animsRef.current.delete(key);
        changed = true;
        continue;
      }

      if (entry.targetOpen) {
        if (entry.waitingOpenRegions.size > 0 && entry.openWaitFallback > 0) {
          entry.openWaitFallback = Math.max(0, entry.openWaitFallback - dt);
        } else {
          entry.waitingOpenRegions.clear();
          entry.progress = Math.min(1, entry.progress + dt * LID_SPEED);
        }
      } else if (entry.closeDispatched) {
        entry.closeWaitFallback = Math.max(0, entry.closeWaitFallback - dt);
        if (
          entry.waitingCloseRegions.size === 0 ||
          entry.closeWaitFallback <= 0
        ) {
          animsRef.current.delete(key);
          changed = true;
          continue;
        }
      } else {
        entry.progress = Math.max(0, entry.progress - dt * LID_SPEED);
        if (entry.progress <= 0) {
          entry.closeDispatched = true;
          entry.waitingCloseRegions = new Set(getCellRegionKeys(entry.cells));
          entry.closeWaitFallback = CLOSE_WAIT_FALLBACK_S;
          const updates = entry.cells
            .filter((c) => isChestBlock(getGlobalBlock(c.x, c.y, c.z)))
            .map((c) => ({ x: c.x, y: c.y, z: c.z, type: entry.baseType }));
          if (updates.length > 0) blockStore.setBlocksBatch(updates);
        }
      }

      const grp = groupsRef.current.get(key);
      if (grp) {
        grp.visible =
          entry.waitingOpenRegions.size === 0 || entry.openWaitFallback <= 0;
        const eased = 1 - Math.pow(1 - entry.progress, 2);
        const angle = eased * LID_MAX_ANGLE * entry.sign;
        grp.rotation.set(
          entry.axis === "x" ? angle : 0,
          0,
          entry.axis === "z" ? angle : 0,
        );
      }
    }

    if (changed) syncList();
  });

  const handleBind = useCallback((key: string, group: THREE.Group | null) => {
    if (group) groupsRef.current.set(key, group);
    else groupsRef.current.delete(key);
  }, []);

  return (
    <group>
      {renderList.map((entry) => (
        <ChestLidVisual key={entry.key} entry={entry} onBind={handleBind} />
      ))}
    </group>
  );
}
