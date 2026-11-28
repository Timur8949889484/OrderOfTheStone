import { useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { crackMaterials } from "../../../utils/materials";
import { getGlobalBlock } from "../../../store/chunkStore";
import { inventoryStore } from "../../../store/inventoryStore";
import { IS_MOBILE, MAP_SIZE } from "../../../utils/constants";
import { mobileControls } from "../../../utils/mobileControls";
import { BOTTOM_STONE_Y, BOTTOM_FLOOR_Y } from "../../../utils/terrain";

const BLOCK_SIZE = 1.5;
const MAX_MINING_DISTANCE = 7.5;
const MAX_BUILD_Y = 128;
const tempVisualTarget = new THREE.Vector3();
const tempRaycaster = new THREE.Raycaster();
const tempNdc = new THREE.Vector2();

interface UsePlayerMiningProps {
  camera: THREE.Camera;
  isMiningRef: React.MutableRefObject<boolean>;
  isBuildingRef: React.MutableRefObject<boolean>;
  mineReleaseTimeRef: React.MutableRefObject<number>;
  onBlockBreak?: (x: number, y: number, z: number, blockType?: number) => void;
  onBlockPlace?: (x: number, y: number, z: number, blockType: number) => void;
  onMiningHit?: (x: number, y: number, z: number, blockType?: number) => void;
  posRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
  outlineMeshRef: React.RefObject<THREE.LineSegments | null>;
}

export function usePlayerMining({
  camera,
  isMiningRef,
  isBuildingRef,
  mineReleaseTimeRef,
  onBlockBreak,
  onBlockPlace,
  onMiningHit,
  posRef,
  outlineMeshRef,
}: UsePlayerMiningProps) {
  const mineProgress = useRef(0);
  const mineTarget = useRef<THREE.Vector3 | null>(null);
  const particleTimer = useRef(0);
  const recentlyBrokenRef = useRef<Set<string>>(new Set());

  const getVoxelHit = (
    rayOrigin: THREE.Vector3,
    rayDir: THREE.Vector3,
    maxDist: number,
  ) => {
    let x = Math.floor(rayOrigin.x / BLOCK_SIZE + 0.5);
    let y = Math.floor(rayOrigin.y / BLOCK_SIZE + 1.0);
    let z = Math.floor(rayOrigin.z / BLOCK_SIZE + 0.5);

    const stepX = Math.sign(rayDir.x),
      stepY = Math.sign(rayDir.y),
      stepZ = Math.sign(rayDir.z);

    const voxelEdgeX =
      stepX > 0 ? (x + 0.5) * BLOCK_SIZE : (x - 0.5) * BLOCK_SIZE;
    const voxelEdgeY = stepY > 0 ? y * BLOCK_SIZE : (y - 1) * BLOCK_SIZE;
    const voxelEdgeZ =
      stepZ > 0 ? (z + 0.5) * BLOCK_SIZE : (z - 0.5) * BLOCK_SIZE;

    let tMaxX = stepX !== 0 ? (voxelEdgeX - rayOrigin.x) / rayDir.x : Infinity;
    let tMaxY = stepY !== 0 ? (voxelEdgeY - rayOrigin.y) / rayDir.y : Infinity;
    let tMaxZ = stepZ !== 0 ? (voxelEdgeZ - rayOrigin.z) / rayDir.z : Infinity;

    const tDeltaX = stepX !== 0 ? BLOCK_SIZE / Math.abs(rayDir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? BLOCK_SIZE / Math.abs(rayDir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? BLOCK_SIZE / Math.abs(rayDir.z) : Infinity;

    let hitDistance = 0;
    const normal = new THREE.Vector3();

    for (let i = 0; i < 20; i++) {
      if (hitDistance > maxDist) break;

      // Не позволяем взаимодействовать с блоками за невидимыми стенами по X/Z
      if (x < 0 || x >= MAP_SIZE || z < 0 || z >= MAP_SIZE) {
        return null;
      }

      // Луч упёрся в невидимое дно мира (y = -32): его нельзя сломать, но на него можно ставить блоки
      if (y <= BOTTOM_FLOOR_Y) {
        return {
          x,
          y,
          z,
          normal,
          distance: hitDistance,
          blockType: 0,
          isUnbreakable: true,
        };
      }

      const bType = getGlobalBlock(x, y, z);
      const isRecentlyBroken = recentlyBrokenRef.current.has(`${x},${y},${z}`);

      if (bType > 0 && !isRecentlyBroken) {
        return {
          x,
          y,
          z,
          normal,
          distance: hitDistance,
          blockType: bType,
          isUnbreakable: false,
        };
      }

      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        hitDistance = tMaxX;
        x += stepX;
        tMaxX += tDeltaX;
        normal.set(-stepX, 0, 0);
      } else if (tMaxY < tMaxZ) {
        hitDistance = tMaxY;
        y += stepY;
        tMaxY += tDeltaY;
        normal.set(0, -stepY, 0);
      } else {
        hitDistance = tMaxZ;
        z += stepZ;
        tMaxZ += tDeltaZ;
        normal.set(0, 0, -stepZ);
      }
    }
    return null;
  };

  const updateMining = (
    dt: number,
    now: number,
    crackGroupRef: RefObject<THREE.Group>,
  ) => {
    const rayDir = new THREE.Vector3();
    let shouldCastRay = true;

    const isMiningNow = IS_MOBILE
      ? mobileControls.isMining
      : isMiningRef.current;
    const isBuildingNow = IS_MOBILE
      ? mobileControls.isBuilding
      : isBuildingRef.current;
    const releaseTimeNow = IS_MOBILE
      ? mobileControls.mineReleaseTime
      : mineReleaseTimeRef.current;

    if (IS_MOBILE) {
      if (mobileControls.mineCoords) {
        tempNdc.set(
          (mobileControls.mineCoords.x / window.innerWidth) * 2 - 1,
          -(mobileControls.mineCoords.y / window.innerHeight) * 2 + 1,
        );
        camera.updateMatrixWorld();
        tempRaycaster.setFromCamera(tempNdc, camera);
        rayDir.copy(tempRaycaster.ray.direction);
      } else {
        shouldCastRay = false;
      }
    } else {
      camera.getWorldDirection(rayDir);
    }

    rayDir.normalize();

    const hit = shouldCastRay
      ? getVoxelHit(camera.position, rayDir, MAX_MINING_DISTANCE)
      : null;

    if (hit) {
      tempVisualTarget.set(
        hit.x * BLOCK_SIZE,
        (hit.y - 0.5) * BLOCK_SIZE,
        hit.z * BLOCK_SIZE,
      );

      if (outlineMeshRef?.current) {
        outlineMeshRef.current.visible = true;
        outlineMeshRef.current.position.copy(tempVisualTarget);
      }

      if (isBuildingNow) {
        if (IS_MOBILE) mobileControls.isBuilding = false;
        else isBuildingRef.current = false;

        const placeX = hit.x + hit.normal.x;
        const placeY = hit.y + hit.normal.y;
        const placeZ = hit.z + hit.normal.z;

        const canPlaceInsideWorld =
          placeX >= 0 &&
          placeX < MAP_SIZE &&
          placeZ >= 0 &&
          placeZ < MAP_SIZE &&
          placeY >= BOTTOM_STONE_Y &&
          placeY <= MAX_BUILD_Y;

        if (canPlaceInsideWorld) {
          const pX = posRef.current.x,
            pY = posRef.current.y,
            pZ = posRef.current.z;
          const pxMin = pX - 0.28,
            pxMax = pX + 0.28;
          const pyMin = pY,
            pyMax = pY + 2.7;
          const pzMin = pZ - 0.28,
            pzMax = pZ + 0.28;

          const bx = placeX * BLOCK_SIZE,
            by = (placeY - 0.5) * BLOCK_SIZE,
            bz = placeZ * BLOCK_SIZE;
          const bxMin = bx - 0.75,
            bxMax = bx + 0.75;
          const byMin = by - 0.75,
            byMax = by + 0.75;
          const bzMin = bz - 0.75,
            bzMax = bz + 0.75;

          const isIntersecting =
            pxMin < bxMax &&
            pxMax > bxMin &&
            pyMin < byMax &&
            pyMax > byMin &&
            pzMin < bzMax &&
            pzMax > bzMin;

          if (!isIntersecting) {
            const activeItem = inventoryStore.getActiveItem();
            if (activeItem && activeItem.count > 0 && onBlockPlace) {
              onBlockPlace(placeX, placeY, placeZ, activeItem.blockType);
              inventoryStore.consumeActiveItem();
            }
          }
        }
      }

      if (isMiningNow) {
        if (hit.isUnbreakable) {
          mineTarget.current = null;
          mineProgress.current = 0;
          particleTimer.current = 0;
        } else {
          if (
            !mineTarget.current ||
            !mineTarget.current.equals(tempVisualTarget)
          ) {
            mineTarget.current = tempVisualTarget.clone();
            mineProgress.current = 0;
            particleTimer.current = 0;
          }

          mineProgress.current += dt;
          particleTimer.current += dt;

          if (particleTimer.current >= 0.15) {
            if (onMiningHit) onMiningHit(hit.x, hit.y, hit.z, hit.blockType);
            particleTimer.current = 0;
          }

          if (mineProgress.current >= 1) {
            const key = `${hit.x},${hit.y},${hit.z}`;
            recentlyBrokenRef.current.add(key);
            setTimeout(() => recentlyBrokenRef.current.delete(key), 600);

            if (onBlockBreak) onBlockBreak(hit.x, hit.y, hit.z, hit.blockType);

            mineProgress.current = 0;
            particleTimer.current = 0;
            mineTarget.current = null;
          }
        }
      }
    } else {
      if (outlineMeshRef?.current) {
        outlineMeshRef.current.visible = false;
      }
      if (isMiningNow) {
        mineTarget.current = null;
        mineProgress.current = 0;
        particleTimer.current = 0;
      }
      if (isBuildingNow) {
        if (IS_MOBILE) mobileControls.isBuilding = false;
        else isBuildingRef.current = false;
      }
    }

    if (!isMiningNow && mineProgress.current > 0) {
      if (now - releaseTimeNow > 500) {
        mineProgress.current = 0;
        mineTarget.current = null;
      }
    }

    if (crackGroupRef.current) {
      if (
        mineProgress.current > 0 &&
        mineTarget.current &&
        hit &&
        !hit.isUnbreakable
      ) {
        crackGroupRef.current.visible = true;
        crackGroupRef.current.position.copy(mineTarget.current);

        const stage = Math.min(9, Math.floor(mineProgress.current * 10));
        const activeMaterial = crackMaterials[stage];

        const checkSolid = (x: number, y: number, z: number) => {
          return getGlobalBlock(x, y, z) > 0;
        };

        const neighbors = [
          checkSolid(hit.x + 1, hit.y, hit.z),
          checkSolid(hit.x - 1, hit.y, hit.z),
          checkSolid(hit.x, hit.y + 1, hit.z),
          checkSolid(hit.x, hit.y - 1, hit.z),
          checkSolid(hit.x, hit.y, hit.z + 1),
          checkSolid(hit.x, hit.y, hit.z - 1),
        ];

        crackGroupRef.current.children.forEach((child, idx) => {
          const mesh = child as THREE.Mesh;
          mesh.material = activeMaterial;
          mesh.visible = !neighbors[idx];
        });
      } else {
        crackGroupRef.current.visible = false;
      }
    }
  };

  return { updateMining };
}
