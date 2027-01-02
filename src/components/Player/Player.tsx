import { useEffect, useRef, useMemo, useCallback } from "react";
import { useFrame, useThree } from "@react-three/fiber";

import * as THREE from "three";

import { usePlayerPhysics } from "./hooks/usePlayerPhysics";
import { usePlayerMining } from "./hooks/usePlayerMining";
import { BlockBreakOverlay } from "../Cube/BlockBreakOverlay";
import { useMobileCamera } from "./hooks/useMobileCamera";
import {
  BLOCK_SIZE,
  IS_MOBILE,
  isWaterBlock,
  getWaterSurfaceRatio,
} from "../../utils/constants";
import { getGlobalBlock } from "../../store/chunkStore";
import { customFogUniforms } from "../../utils/materials";
import { usePlayerControls } from "./hooks/usePlayerControls";
import type { PointerLockControls } from "@react-three/drei";
import { inventoryStore } from "../../store/inventoryStore";
import { gameEvents } from "../../utils/gameEvents";
import { resetBowState } from "../../utils/bowState";
import { settingsStore } from "../../store/settingsStore";
import { bedStore, getNextMorningTime } from "../../store/bedStore";

interface PlayerProps {
  isPaused: boolean;
  controlsRef: React.RefObject<React.ComponentRef<
    typeof PointerLockControls
  > | null>;
  setShowFPS: React.Dispatch<React.SetStateAction<boolean>>;
  mapSize: number;
  chunkSize: number;
  onChunkChange: (chunkX: number, chunkZ: number) => void;
  worldId?: string;
  seed?: string;
  posRef: React.MutableRefObject<{ x: number; y: number; z: number }>;
  timeRef: React.MutableRefObject<number>;
  onBlockBreak: (x: number, y: number, z: number, blockType?: number) => void;
  onBlockPlace: (x: number, y: number, z: number, blockType: number) => void;
  onMiningHit: (
    x: number,
    y: number,
    z: number,
    blockType?: number,
    nx?: number,
    ny?: number,
    nz?: number,
  ) => void;
  onOpenInventory?: (craftSize?: 2 | 3) => void;
  onOpenChat?: (initialText?: string) => void;
  onOpenFurnace?: (furnaceKey: string) => void;
  onOpenChest?: (
    chestKey: string,
    isDouble: boolean,
    x: number,
    y: number,
    z: number,
  ) => void;
}

const EYE_HEIGHT = 2.4;

const tempEyesPosition = new THREE.Vector3();
const tempBackVector = new THREE.Vector3();
const tempEuler = new THREE.Euler(0, 0, 0, "YXZ");
const tempUnderwaterColor = new THREE.Color();

export function Player({
  isPaused,
  controlsRef,
  setShowFPS,
  mapSize,
  chunkSize,
  onChunkChange,
  worldId,
  seed,
  posRef,
  timeRef,
  onBlockBreak,
  onBlockPlace,
  onMiningHit,
  onOpenInventory,
  onOpenChat,
  onOpenFurnace,
  onOpenChest,
}: PlayerProps) {
  const { camera, scene } = useThree();
  const wasUnderwaterRef = useRef(false);
  const playerMeshRef = useRef<THREE.Mesh>(null!);
  const crackMeshRef = useRef<THREE.Group>(null!);

  const outlineMeshRef = useRef<THREE.LineSegments>(null!);
  const outlineGeo = useMemo(
    () =>
      new THREE.EdgesGeometry(
        new THREE.BoxGeometry(
          BLOCK_SIZE + 0.002,
          BLOCK_SIZE + 0.002,
          BLOCK_SIZE + 0.002,
        ),
      ),
    [],
  );

  const spawnDroppedItem = useCallback(
    (blockType: number, count: number) => {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      dir.normalize();

      gameEvents.emit("drop-item", {
        blockType,
        count,
        pickupDelay: 1.6,
        x: posRef.current.x + dir.x * 0.25,
        y: posRef.current.y + 1.75,
        z: posRef.current.z + dir.z * 0.25,
        vx: dir.x * 7.0,
        vy: Math.max(1.8, dir.y * 6.0 + 2.0),
        vz: dir.z * 7.0,
      });
    },
    [camera, posRef],
  );

  const handleDropActive = useCallback(
    (dropAll: boolean) => {
      const taken = inventoryStore.consumeSlot(
        inventoryStore.activeSlotIndex,
        dropAll ? 64 : 1,
      );
      if (taken) {
        spawnDroppedItem(taken.blockType, taken.count);
      }
    },
    [spawnDroppedItem],
  );

  useEffect(() => {
    if (isPaused) {
      resetBowState(camera);
    }
  }, [isPaused, camera]);

  useEffect(() => {
    return () => {
      customFogUniforms.fogNear.value = settingsStore.getFogStart();
      customFogUniforms.fogFar.value = settingsStore.getFogEnd();
      resetBowState(camera);
      if (wasUnderwaterRef.current) {
        wasUnderwaterRef.current = false;
        window.dispatchEvent(
          new CustomEvent("player-underwater-change", {
            detail: { underwater: false },
          }),
        );
      }
    };
  }, [camera]);

  useEffect(() => {
    const onDropActiveEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ dropAll?: boolean }>).detail;
      handleDropActive(Boolean(detail?.dropAll));
    };
    const onDropSpecificEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ blockType: number; count: number }>)
        .detail;
      if (detail?.blockType && detail?.count > 0) {
        spawnDroppedItem(detail.blockType, detail.count);
      }
    };

    window.addEventListener("player-drop-active", onDropActiveEvent);
    window.addEventListener("player-drop-specific", onDropSpecificEvent);
    return () => {
      window.removeEventListener("player-drop-active", onDropActiveEvent);
      window.removeEventListener("player-drop-specific", onDropSpecificEvent);
    };
  }, [handleDropActive, spawnDroppedItem]);

  const { keysPressed, isMining, isBuilding, mineReleaseTime, zoomDistance } =
    usePlayerControls({
      isPaused,
      controlsRef,
      setShowFPS,
      onOpenInventory,
      onOpenChat,
      onDropActive: handleDropActive,
    });
  const { updatePhysics, stepSmoothOffset } = usePlayerPhysics({
    posRef,
    keysPressed,
    isPaused,
    mapSize,
    chunkSize,
    onChunkChange,
    camera,
    worldId,
    seed,
  });

  const { updateMining } = usePlayerMining({
    camera,
    isMiningRef: isMining,
    isBuildingRef: isBuilding,
    mineReleaseTimeRef: mineReleaseTime,
    onBlockBreak,
    onBlockPlace,
    onMiningHit,
    posRef,
    timeRef,
    outlineMeshRef,
    onOpenCraftingTable: () => onOpenInventory?.(3),
    onOpenFurnace,
    onOpenChest,
  });
  useMobileCamera(camera, isPaused);

  useEffect(() => {
    if (worldId) {
      camera.position.set(
        posRef.current.x,
        posRef.current.y + EYE_HEIGHT,
        posRef.current.z,
      );
    }
  }, [worldId, camera, posRef]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const now = performance.now();

    if (bedStore.isSleeping && bedStore.sleepBed) {
      bedStore.sleepElapsed += dt;
      const t = bedStore.sleepElapsed;
      const bed = bedStore.sleepBed;

      // 0..1.8с плавное затемнение, ~1.85с смена на утро, 2.0..2.8с просветление
      let opacity = 0;
      if (t < 1.8) {
        opacity = Math.min(1, t / 1.8);
      } else if (t < 2.0) {
        opacity = 1;
        if (!bedStore.skippedNight) {
          timeRef.current = getNextMorningTime(timeRef.current);
          posRef.current = bedStore.getSafeStandPosNearBed(bed);
          bedStore.skippedNight = true;
        }
      } else if (t < 2.8) {
        opacity = Math.max(0, 1 - (t - 2.0) / 0.8);
      } else {
        gameEvents.emit("sleep-fade", { opacity: 0 });
        bedStore.finishSleep();
      }

      if (bedStore.isSleeping) {
        gameEvents.emit("sleep-fade", { opacity });
        if (!bedStore.skippedNight) {
          // Камера лежит на подушке и смотрит вдоль кровати чуть вверх
          const dx = bed.facing === 3 ? 1 : bed.facing === 2 ? -1 : 0;
          const dz = bed.facing === 0 ? 1 : bed.facing === 1 ? -1 : 0;
          const bedTopY = (bed.headY - 1) * BLOCK_SIZE + (9 * BLOCK_SIZE) / 16;
          camera.position.set(
            bed.headX * BLOCK_SIZE,
            bedTopY + 0.42,
            bed.headZ * BLOCK_SIZE,
          );
          camera.lookAt(
            bed.headX * BLOCK_SIZE - dx * 2.5,
            bedTopY + 0.85,
            bed.headZ * BLOCK_SIZE - dz * 2.5,
          );
          return;
        }
      }
    }

    if (!isPaused && (document.pointerLockElement || IS_MOBILE)) {
      updateMining(dt, now, crackMeshRef);
    }

    updatePhysics(dt);

    if (playerMeshRef.current) {
      playerMeshRef.current.position.set(
        posRef.current.x,
        posRef.current.y + BLOCK_SIZE,
        posRef.current.z,
      );
      tempEuler.setFromQuaternion(camera.quaternion);
      playerMeshRef.current.rotation.y = tempEuler.y;
      playerMeshRef.current.visible = zoomDistance.current > 0.5;
    }

    tempEyesPosition.set(
      posRef.current.x,
      posRef.current.y + EYE_HEIGHT + stepSmoothOffset.current,
      posRef.current.z,
    );
    camera.getWorldDirection(tempBackVector);
    tempBackVector.negate().multiplyScalar(zoomDistance.current);
    camera.position.copy(tempEyesPosition).add(tempBackVector);

    const camGx = Math.round(camera.position.x / BLOCK_SIZE);
    const camGy = Math.floor(camera.position.y / BLOCK_SIZE) + 1;
    const camGz = Math.round(camera.position.z / BLOCK_SIZE);

    const blockAtEyes = getGlobalBlock(camGx, camGy, camGz);
    let isEyesUnderwater = isWaterBlock(blockAtEyes);
    if (isEyesUnderwater) {
      const aboveEyes = getGlobalBlock(camGx, camGy + 1, camGz);
      if (!isWaterBlock(aboveEyes)) {
        const visualSurfaceY =
          (camGy - 1 + getWaterSurfaceRatio(blockAtEyes)) * BLOCK_SIZE;
        if (camera.position.y > visualSurfaceY) {
          isEyesUnderwater = false;
        }
      }
    }

    if (isEyesUnderwater) {
      customFogUniforms.fogNear.value = 1.5;
      customFogUniforms.fogFar.value = 30.0;
      tempUnderwaterColor
        .setRGB(0.09, 0.27, 0.62)
        .multiply(customFogUniforms.skyLightColor.value);
      customFogUniforms.fogColor.value.copy(tempUnderwaterColor);
      customFogUniforms.skyTopColor.value.copy(tempUnderwaterColor);
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(tempUnderwaterColor);
      }
    } else {
      customFogUniforms.fogNear.value = settingsStore.getFogStart();
      customFogUniforms.fogFar.value = settingsStore.getFogEnd();
    }

    if (isEyesUnderwater !== wasUnderwaterRef.current) {
      wasUnderwaterRef.current = isEyesUnderwater;
      window.dispatchEvent(
        new CustomEvent("player-underwater-change", {
          detail: { underwater: isEyesUnderwater },
        }),
      );
    }
  });

  return (
    <>
      <mesh ref={playerMeshRef} visible={false}>
        <boxGeometry args={[BLOCK_SIZE, BLOCK_SIZE * 2, BLOCK_SIZE]} />
        <meshBasicMaterial color="#e53935" />
      </mesh>

      <BlockBreakOverlay ref={crackMeshRef} />

      <lineSegments ref={outlineMeshRef} geometry={outlineGeo} visible={false}>
        <lineBasicMaterial color="#000000" transparent opacity={0.35} />
      </lineSegments>
    </>
  );
}
