import { useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { inventoryStore } from "../../store/inventoryStore";
import {
  customFogUniforms,
  getBowPullGeometry,
  getBowPullMaterials,
  getHeldItemGeometry,
  getHeldItemMaterials,
} from "../../utils/materials";
import {
  IS_MOBILE,
  ITEM_BUCKET,
  ITEM_COAL,
  ITEM_DIAMOND,
  ITEM_GOLD_INGOT,
  ITEM_IRON_INGOT,
  ITEM_WATER_BUCKET,
  ITEM_LAVA_BUCKET,
  isPlaceableItem,
  isTorchBlock,
  isArmorItem,
  ITEM_BREAD,
  ITEM_CARROT,
  ITEM_GOLD_NUGGET,
  ITEM_GOLD_CARROT,
  ITEM_APPLE,
  ITEM_PORK,
  ITEM_COOKED_PORK,
  ITEM_LEATHER,
  ITEM_BEEF,
  ITEM_COOKED_BEEF,
  ITEM_FEATHER,
  ITEM_RAW_CHICKEN,
  ITEM_COOKED_CHICKEN,
  ITEM_FLINT,
  ITEM_EGG,
  ITEM_SUGAR,
  ITEM_MILK_BUCKET,
  isCakeBlock,
  isBedBlock,
  isLeverBlock,
  ITEM_WHEAT,
  ITEM_WHEAT_SEEDS,
  isPlantBlock,
  BLOCK_GLASS_PANE,
  BLOCK_IRON_BARS,
  ITEM_BOW,
  isDoorBlock,
  isLadderBlock,
  ITEM_FLINT_AND_STEEL,
} from "../../utils/constants";
import { mobileControls } from "../../utils/mobileControls";
import { bowState } from "../../utils/bowState";
import { gameEvents } from "../../utils/gameEvents";

interface HeldItemProps {
  visible?: boolean;
  isPaused?: boolean;
  playerPosRef: MutableRefObject<{ x: number; y: number; z: number }>;
  swingSignalRef?: MutableRefObject<number>;
}

const SWING_SPEED = 4.6;
const HUD_SCALE = 0.22;
const TORCH_DAY_COLOR = new THREE.Color("#ffffff");
const HELD_UPRIGHT_ITEMS = new Set([
  ITEM_BUCKET,
  ITEM_WATER_BUCKET,
  ITEM_LAVA_BUCKET,
  ITEM_COAL,
  ITEM_IRON_INGOT,
  ITEM_GOLD_INGOT,
  ITEM_DIAMOND,
  ITEM_WHEAT_SEEDS,
  ITEM_WHEAT,
  ITEM_BREAD,
  ITEM_CARROT,
  ITEM_GOLD_NUGGET,
  ITEM_GOLD_CARROT,
  ITEM_APPLE,
  ITEM_PORK,
  ITEM_COOKED_PORK,
  ITEM_LEATHER,
  ITEM_BEEF,
  ITEM_COOKED_BEEF,
  ITEM_FEATHER,
  ITEM_RAW_CHICKEN,
  ITEM_COOKED_CHICKEN,
  ITEM_FLINT,
  ITEM_EGG,
  ITEM_SUGAR,
  ITEM_MILK_BUCKET,
  ITEM_FLINT_AND_STEEL,
]);
export function HeldItem({
  visible = true,
  isPaused = false,
  playerPosRef,
  swingSignalRef,
}: HeldItemProps) {
  const [blockType, setBlockType] = useState<number>(
    () => inventoryStore.getActiveItem()?.blockType ?? 0,
  );
  const [bowPullStage, setBowPullStage] = useState<0 | 1 | 2 | 3>(0);
  const [geoVersion, setGeoVersion] = useState(0);

  const cameraAttachRef = useRef<THREE.Group>(null);
  const posGroupRef = useRef<THREE.Group>(null);
  const swingGroupRef = useRef<THREE.Group>(null);
  const ambientLightRef = useRef<THREE.AmbientLight>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);

  const prevSlotRef = useRef(inventoryStore.activeSlotIndex);
  const prevBlockRef = useRef(blockType);
  const equipOffsetRef = useRef(0);

  const swingProgressRef = useRef(0);
  const isSwingingRef = useRef(false);
  const isLmbHeldRef = useRef(false);
  const lastSwingSignalRef = useRef(0);
  const lastPlayerPosRef = useRef<{ x: number; y: number; z: number } | null>(
    null,
  );
  const bobPhaseRef = useRef(0);
  const bobStrengthRef = useRef(0);

  useEffect(() => {
    lastSwingSignalRef.current = swingSignalRef?.current ?? 0;
    lastPlayerPosRef.current = { ...playerPosRef.current };
  }, [playerPosRef, swingSignalRef]);

  useEffect(() => {
    const syncActiveItem = () => {
      const nextBlock = inventoryStore.getActiveItem()?.blockType ?? 0;
      const nextSlot = inventoryStore.activeSlotIndex;

      if (
        nextBlock !== 0 &&
        (nextSlot !== prevSlotRef.current || nextBlock !== prevBlockRef.current)
      ) {
        equipOffsetRef.current = -0.36;
      }

      prevSlotRef.current = nextSlot;
      prevBlockRef.current = nextBlock;
      setBlockType(nextBlock);
    };

    syncActiveItem();
    const unsubscribe = inventoryStore.subscribe(syncActiveItem);
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (IS_MOBILE) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (isPaused || !document.pointerLockElement) return;
      if (e.button === 0) {
        isLmbHeldRef.current = true;
        if (!isSwingingRef.current) {
          isSwingingRef.current = true;
          swingProgressRef.current = 0;
        }
      } else if (e.button === 2 && prevBlockRef.current !== ITEM_BOW) {
        isSwingingRef.current = true;
        swingProgressRef.current = 0;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        isLmbHeldRef.current = false;
      }
    };

    const handleBlur = () => {
      isLmbHeldRef.current = false;
    };

    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [isPaused]);

  useEffect(() => {
    const unsub = gameEvents.on("player-swing", () => {
      if (isPaused || prevBlockRef.current === ITEM_BOW) return;
      if (isSwingingRef.current && swingProgressRef.current < 0.15) return;
      isSwingingRef.current = true;
      swingProgressRef.current = 0;
    });
    return () => {
      unsub();
    };
  }, [isPaused]);

  const geometry = useMemo(() => {
    void geoVersion;
    if (!blockType) return null;
    if (blockType === ITEM_BOW) {
      return getBowPullGeometry(bowPullStage, () =>
        setGeoVersion((v) => v + 1),
      );
    }
    return getHeldItemGeometry(blockType, () => setGeoVersion((v) => v + 1));
  }, [blockType, bowPullStage, geoVersion]);

  const materials = useMemo(() => {
    if (!blockType) return null;
    if (blockType === ITEM_BOW) {
      return getBowPullMaterials(bowPullStage);
    }
    return getHeldItemMaterials(blockType);
  }, [blockType, bowPullStage]);

  const pose = useMemo(() => {
    const shiftX = IS_MOBILE ? -0.05 : 0;
    const shiftY = IS_MOBILE ? 0.05 : 0;
    const sizeMult = IS_MOBILE ? 0.86 : 1;

    if (isTorchBlock(blockType) || isLeverBlock(blockType)) {
      return {
        position: [0.46 + shiftX, -0.32 + shiftY, -0.82] as [
          number,
          number,
          number,
        ],
        rotation: [0.14, -0.35, 0.16] as [number, number, number],
        scale: 0.85 * sizeMult,
      };
    }

    if (
      HELD_UPRIGHT_ITEMS.has(blockType) ||
      isArmorItem(blockType) ||
      isPlantBlock(blockType) ||
      blockType === BLOCK_GLASS_PANE ||
      blockType === BLOCK_IRON_BARS ||
      isCakeBlock(blockType) ||
      isBedBlock(blockType) ||
      isLadderBlock(blockType)
    ) {
      return {
        position: [0.44 + shiftX, -0.28 + shiftY, -0.85] as [
          number,
          number,
          number,
        ],
        rotation: [0.04, -0.25, 0] as [number, number, number],
        scale: 0.65 * sizeMult,
      };
    }

    if (isDoorBlock(blockType)) {
      return {
        position: [0.47 + shiftX, -0.3 + shiftY, -0.85] as [
          number,
          number,
          number,
        ],
        rotation: [0.16, -0.62, 0.05] as [number, number, number],
        scale: 1.0 * sizeMult,
      };
    }

    if (isPlaceableItem(blockType)) {
      return {
        position: [0.48 + shiftX, -0.35 + shiftY, -0.85] as [
          number,
          number,
          number,
        ],
        rotation: [0.22, -0.68, 0.08] as [number, number, number],
        scale: 1.05 * sizeMult,
      };
    }

    if (blockType === ITEM_BOW) {
      return {
        position: [
          (IS_MOBILE ? 0.5 : 0.48) + shiftX,
          (IS_MOBILE ? -0.22 : -0.19) + shiftY,
          IS_MOBILE ? -0.84 : -0.84,
        ] as [number, number, number],
        rotation: [-0.08, -1.22, 0.9] as [number, number, number],
        scale: (IS_MOBILE ? 1.06 : 1.18) * sizeMult,
      };
    }

    return {
      position: [
        (IS_MOBILE ? 0.5 : 0.52) + shiftX,
        (IS_MOBILE ? -0.24 : -0.2) + shiftY,
        -0.84,
      ] as [number, number, number],
      rotation: [-0.15, -1.15, 1.08] as [number, number, number],
      scale: (IS_MOBILE ? 1.12 : 1.28) * sizeMult,
    };
  }, [blockType]);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05);

    if (cameraAttachRef.current) {
      cameraAttachRef.current.position.copy(camera.position);
      cameraAttachRef.current.quaternion.copy(camera.quaternion);
    }

    if (blockType === ITEM_BOW && !isPaused && visible) {
      const nextStage = bowState.isPulling ? bowState.pullStage : 0;
      if (nextStage !== bowPullStage) {
        setBowPullStage(nextStage);
      }
    } else if (bowPullStage !== 0) {
      setBowPullStage(0);
    }

    if (
      swingSignalRef &&
      swingSignalRef.current !== lastSwingSignalRef.current
    ) {
      lastSwingSignalRef.current = swingSignalRef.current;
      isSwingingRef.current = true;
      swingProgressRef.current = 0;
    }

    if (!isPaused && visible && blockType !== 0) {
      if (Math.abs(equipOffsetRef.current) > 0.001) {
        equipOffsetRef.current = THREE.MathUtils.lerp(
          equipOffsetRef.current,
          0,
          Math.min(1, dt * 15),
        );
      } else {
        equipOffsetRef.current = 0;
      }

      const currPos = playerPosRef.current;
      const lastPos = lastPlayerPosRef.current;
      let dx = 0;
      let dy = 0;
      let dz = 0;

      if (lastPos) {
        dx = currPos.x - lastPos.x;
        dy = currPos.y - lastPos.y;
        dz = currPos.z - lastPos.z;
        lastPos.x = currPos.x;
        lastPos.y = currPos.y;
        lastPos.z = currPos.z;
      } else {
        lastPlayerPosRef.current = {
          x: currPos.x,
          y: currPos.y,
          z: currPos.z,
        };
      }

      const horizSpeed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
      const isWalking = horizSpeed > 0.6 && Math.abs(dy) < 0.15;

      bobStrengthRef.current = THREE.MathUtils.lerp(
        bobStrengthRef.current,
        isWalking ? 1 : 0,
        Math.min(1, dt * 10),
      );

      if (bobStrengthRef.current > 0.01) {
        bobPhaseRef.current += dt * 11;
      }

      const wantsContinuousSwing = IS_MOBILE
        ? mobileControls.isMining && blockType !== ITEM_BOW
        : isLmbHeldRef.current && Boolean(document.pointerLockElement);

      if (wantsContinuousSwing && !isSwingingRef.current) {
        isSwingingRef.current = true;
        swingProgressRef.current = 0;
      }

      if (isSwingingRef.current) {
        swingProgressRef.current += dt * SWING_SPEED;
        if (swingProgressRef.current >= 1) {
          if (wantsContinuousSwing) {
            swingProgressRef.current %= 1;
          } else {
            swingProgressRef.current = 0;
            isSwingingRef.current = false;
          }
        }
      }

      const bobX =
        Math.cos(bobPhaseRef.current * 0.5) * 0.024 * bobStrengthRef.current;
      const bobY =
        -Math.abs(Math.sin(bobPhaseRef.current * 0.5)) *
        0.022 *
        bobStrengthRef.current;

      const s = isSwingingRef.current
        ? Math.sin(swingProgressRef.current * Math.PI)
        : 0;

      const isPullingBow = blockType === ITEM_BOW && bowState.isPulling;
      const pull = isPullingBow ? bowState.pullProgress : 0;
      const shake =
        isPullingBow && pull >= 0.95
          ? Math.sin(performance.now() * 0.035) * 0.0022
          : 0;

      if (posGroupRef.current) {
        posGroupRef.current.position.set(
          (pose.position[0] + bobX - 0.18 * s - 0.11 * pull + shake) *
            HUD_SCALE,
          (pose.position[1] +
            bobY -
            0.12 * s +
            equipOffsetRef.current +
            0.07 * pull +
            shake * 0.8) *
            HUD_SCALE,
          (pose.position[2] - 0.15 * s - 0.02 * pull) * HUD_SCALE,
        );
      }

      if (swingGroupRef.current) {
        swingGroupRef.current.rotation.set(
          -0.65 * s + (isPullingBow ? 0.12 * pull : 0),
          0.45 * s + (isPullingBow ? -0.32 * pull : 0),
          0.35 * s + (isPullingBow ? -0.14 * pull : 0),
        );
      }

      const skyColor = customFogUniforms.skyLightColor.value;
      const isTorch = isTorchBlock(blockType);
      if (ambientLightRef.current) {
        ambientLightRef.current.color.copy(skyColor);
        if (isTorch) {
          ambientLightRef.current.color.lerp(TORCH_DAY_COLOR, 0.55);
        }
      }
      if (dirLightRef.current) {
        dirLightRef.current.color.copy(skyColor);
        if (isTorch) {
          dirLightRef.current.color.lerp(TORCH_DAY_COLOR, 0.55);
        }
      }
    }
  });

  return (
    <>
      <ambientLight ref={ambientLightRef} intensity={1.35} />
      <directionalLight
        ref={dirLightRef}
        position={[-0.8, 2.5, 2.2]}
        intensity={1.15}
      />

      <group ref={cameraAttachRef}>
        {visible && blockType !== 0 && geometry && materials && (
          <group
            ref={posGroupRef}
            position={[
              pose.position[0] * HUD_SCALE,
              pose.position[1] * HUD_SCALE,
              pose.position[2] * HUD_SCALE,
            ]}
          >
            <group ref={swingGroupRef} rotation-order="YXZ">
              <group
                rotation={pose.rotation}
                rotation-order="YXZ"
                scale={pose.scale * HUD_SCALE}
              >
                <mesh geometry={geometry} material={materials} />
              </group>
            </group>
          </group>
        )}
      </group>
    </>
  );
}
