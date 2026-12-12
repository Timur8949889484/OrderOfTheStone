import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { PointerLockControls } from "@react-three/drei";
import { MainMenu } from "./components/UI/MainMenu/MainMenu";
import { PauseMenu } from "./components/UI/PauseMenu";
import { GameOverlay } from "./components/UI/GameOverlay";
import { GameScene } from "./components/GameScene/GameScene";

import { useGameState } from "./hooks/useGameState";
import { useWorldSave } from "./hooks/useWorldSave";
import { useBlockManager } from "./hooks/useBlockManager";
import { useChunkManager } from "./utils/useChunkManager";

import {
  BLOCK_SIZE,
  MAP_SIZE,
  CHUNK_SIZE,
  WATER_LEVEL,
  IS_MOBILE,
  isTorchBlock,
  isWaterBlock,
} from "./utils/constants";
import {
  initTerrainSeed,
  getSurfaceHeight,
  BOTTOM_STONE_Y,
} from "./utils/terrain";
import { getGlobalBlock } from "./store/chunkStore";
import { healthStore } from "./store/healthStore";
import { useHealth } from "./hooks/useHealth";
import { DeathScreen } from "./components/UI/DeathScreen";
import { inventoryStore } from "./store/inventoryStore";
import { blockStore } from "./store/blockStore";
import { InventoryModal } from "./components/UI/Inventory/InventoryModal";
import { FurnaceModal } from "./components/UI/Furnace/FurnaceModal";
import { furnaceStore } from "./store/furnaceStore";
import "./App.scss";

function App() {
  const controlsRef =
    useRef<React.ComponentRef<typeof PointerLockControls>>(null);

  const gameState = useGameState(
    controlsRef as RefObject<React.ComponentRef<typeof PointerLockControls>>,
  );

  const { handleBlockBreak, handleBlockPlace } = useBlockManager();

  const { currentWorldIdRef, playerPosRef, timeRef, saveWorldData } =
    useWorldSave(gameState.currentWorld);

  const startChunkX = gameState.currentWorld?.player_pos
    ? Math.floor(
        gameState.currentWorld.player_pos.x / (CHUNK_SIZE * BLOCK_SIZE),
      )
    : Math.floor((MAP_SIZE * BLOCK_SIZE) / 2 / (CHUNK_SIZE * BLOCK_SIZE));

  const startChunkZ = gameState.currentWorld?.player_pos
    ? Math.floor(
        gameState.currentWorld.player_pos.z / (CHUNK_SIZE * BLOCK_SIZE),
      )
    : Math.floor((MAP_SIZE * BLOCK_SIZE) / 2 / (CHUNK_SIZE * BLOCK_SIZE));

  const {
    currentChunkX,
    currentChunkZ,
    handleChunkChange,
    progress,
    isReady,
    stage,
  } = useChunkManager(
    startChunkX,
    startChunkZ,
    gameState.isGenerating,
    gameState.currentWorld?.id,
  );

  const { isDead } = useHealth();
  const { setIsInventoryOpen, setActiveFurnaceKey } = gameState;

  useEffect(() => {
    if (!isDead) return;
    inventoryStore.returnAllTempItems();
    setIsInventoryOpen(false);
    setActiveFurnaceKey(null);
    if (!IS_MOBILE && controlsRef.current) {
      controlsRef.current.unlock();
    }
  }, [isDead, setIsInventoryOpen, setActiveFurnaceKey]);

  const getSafeSpawnPos = () => {
    const spawnGrid = Math.floor(MAP_SIZE / 2);
    let surfaceY = Math.max(
      getSurfaceHeight(spawnGrid, spawnGrid),
      WATER_LEVEL,
    );
    let waterTop = -Infinity;

    for (let y = 128; y >= BOTTOM_STONE_Y; y--) {
      const b = getGlobalBlock(spawnGrid, y, spawnGrid);
      if (b === -1) {
        surfaceY += 0.5;
        break;
      }
      if (isWaterBlock(b)) {
        if (y > waterTop) waterTop = y;
        continue;
      }
      if (b !== 0 && !isTorchBlock(b)) {
        surfaceY = Math.max(y, waterTop);
        break;
      }
    }

    return {
      x: spawnGrid * BLOCK_SIZE,
      y: surfaceY * BLOCK_SIZE,
      z: spawnGrid * BLOCK_SIZE,
    };
  };

  const handleRespawn = () => {
    playerPosRef.current = getSafeSpawnPos();
    window.dispatchEvent(new CustomEvent("player-respawn"));
    healthStore.respawn();
    gameState.setIsPaused(false);
    if (!IS_MOBILE) {
      gameState.tryLockPointer();
    }
  };

  const handleExitToMenu = async () => {
    if (controlsRef.current) controlsRef.current.unlock();
    inventoryStore.returnAllTempItems();
    gameState.setIsInventoryOpen(false);
    gameState.setActiveFurnaceKey(null);

    if (healthStore.isDead) {
      playerPosRef.current = getSafeSpawnPos();
      healthStore.respawn();
    }

    await saveWorldData();

    gameState.setIsPaused(true);
    gameState.setIsGameStarted(false);
    gameState.setIsGenerating(false);

    currentWorldIdRef.current = null;
    gameState.setCurrentWorld(null);
    gameState.setIsMenuVisible(true);
  };

  return (
    <>
      <div className="portrait-lock">
        <div className="portrait-lock-icon">📱</div>
        <p>
          Пожалуйста, переверните
          <br />
          устройство горизонтально
        </p>
      </div>

      <div
        className="app-container"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={() => {
          if (
            gameState.isGameStarted &&
            !gameState.isMenuVisible &&
            !gameState.isPaused &&
            !gameState.isInventoryOpen &&
            !gameState.activeFurnaceKey &&
            !isDead &&
            !document.pointerLockElement
          ) {
            gameState.tryLockPointer();
          }
        }}
      >
        {gameState.isMenuVisible && (
          <MainMenu
            onStartLock={gameState.handleStartLock}
            onComplete={gameState.handleMenuComplete}
            onStartGenerating={(world) => {
              initTerrainSeed(world.seed);
              currentWorldIdRef.current = world.id;

              const spawn = Math.floor((MAP_SIZE * BLOCK_SIZE) / 2);
              playerPosRef.current = world.player_pos
                ? { ...world.player_pos }
                : { x: spawn, y: 25 * BLOCK_SIZE, z: spawn };

              timeRef.current = world.time_of_day || 0;

              inventoryStore.init(world.inventory);
              blockStore.init(world.modified_blocks);
              furnaceStore.init();
              healthStore.init();

              gameState.setCurrentWorld(world);
              gameState.setIsGenerating(true);
            }}
            progress={progress}
            isReady={isReady}
            generationStage={stage}
          />
        )}

        {gameState.isPaused &&
          !isDead &&
          !gameState.isInventoryOpen &&
          !gameState.activeFurnaceKey &&
          gameState.isGameStarted &&
          !gameState.isMenuVisible && (
            <PauseMenu
              onResume={gameState.handleResume}
              canResume={gameState.canResume}
              onExitToMenu={handleExitToMenu}
            />
          )}

        {isDead && gameState.isGameStarted && !gameState.isMenuVisible && (
          <DeathScreen
            onRespawn={handleRespawn}
            onExitToMenu={handleExitToMenu}
          />
        )}

        {gameState.isInventoryOpen &&
          !isDead &&
          gameState.isGameStarted &&
          !gameState.isMenuVisible && (
            <InventoryModal onClose={gameState.closeInventory} />
          )}

        {gameState.activeFurnaceKey &&
          !isDead &&
          gameState.isGameStarted &&
          !gameState.isMenuVisible && (
            <FurnaceModal
              furnaceKey={gameState.activeFurnaceKey}
              onClose={gameState.closeFurnace}
            />
          )}

        <GameOverlay
          showFPS={gameState.showFPS}
          fpsTextRef={gameState.fpsTextRef as RefObject<HTMLDivElement>}
          isPaused={gameState.isPaused || isDead}
          isGameStarted={gameState.isGameStarted}
          isMenuVisible={gameState.isMenuVisible}
          isInventoryOpen={
            gameState.isInventoryOpen ||
            Boolean(gameState.activeFurnaceKey) ||
            isDead
          }
          isPointerLocked={gameState.isPointerLocked}
          onOpenMenu={gameState.handleUnlock}
          onOpenInventory={gameState.openInventory}
        />

        <GameScene
          isPaused={gameState.isPaused || isDead}
          isInventoryOpen={
            gameState.isInventoryOpen ||
            Boolean(gameState.activeFurnaceKey) ||
            isDead
          }
          isGameStarted={gameState.isGameStarted}
          isGenerating={gameState.isGenerating}
          timeRef={timeRef}
          currentChunkX={currentChunkX}
          currentChunkZ={currentChunkZ}
          onBlockBreak={handleBlockBreak}
          onBlockPlace={handleBlockPlace}
          controlsRef={controlsRef}
          fpsTextRef={gameState.fpsTextRef as RefObject<HTMLDivElement>}
          setShowFPS={gameState.setShowFPS}
          handleUnlock={gameState.handleUnlock}
          setIsPaused={gameState.setIsPaused}
          currentWorldId={gameState.currentWorld?.id}
          currentWorldSeed={gameState.currentWorld?.seed}
          playerPosRef={playerPosRef}
          handleChunkChange={handleChunkChange}
          isReady={isReady}
          onOpenInventory={gameState.openInventory}
          onOpenFurnace={gameState.openFurnace}
          setIsPointerLocked={gameState.setIsPointerLocked}
        />
      </div>
    </>
  );
}

export default App;
