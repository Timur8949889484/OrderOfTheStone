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
  CHUNK_SIZE,
  IS_MOBILE,
  isTorchBlock,
  isWaterBlock,
  isPlantBlock,
} from "./utils/constants";
import {
  initTerrainSeed,
  getSurfaceHeight,
  getBottomStoneY,
} from "./utils/terrain";
import { getWorldConfig, setActiveWorldSize } from "./utils/worldConfig";
import { getGlobalBlock } from "./store/chunkStore";
import { healthStore } from "./store/healthStore";
import { useHealth } from "./hooks/useHealth";
import { DeathScreen } from "./components/UI/DeathScreen";
import { inventoryStore } from "./store/inventoryStore";
import { blockStore } from "./store/blockStore";
import { InventoryModal } from "./components/UI/Inventory/InventoryModal";
import { FurnaceModal } from "./components/UI/Furnace/FurnaceModal";
import { ChestModal } from "./components/UI/Chest/ChestModal";
import { furnaceStore } from "./store/furnaceStore";
import { chestStore } from "./store/chestStore";
import { farmStore } from "./store/farmStore";
import { fireStore } from "./store/fireStore";
import { pressurePlateStore } from "./store/pressurePlateStore";
import { buttonStore } from "./store/buttonStore";
import { leverStore } from "./store/leverStore";
import { bedStore } from "./store/bedStore";
import { leafDecayStore } from "./store/leafDecayStore";
import { chatStore } from "./store/chatStore";
import { Chat } from "./components/UI/Chat/Chat";
import { gameEvents } from "./utils/gameEvents";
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

  const startCfg = getWorldConfig(gameState.currentWorld?.world_size);

  const startChunkX = gameState.currentWorld?.player_pos
    ? Math.floor(
        gameState.currentWorld.player_pos.x / (CHUNK_SIZE * BLOCK_SIZE),
      )
    : Math.floor(
        (startCfg.mapSize * BLOCK_SIZE) / 2 / (CHUNK_SIZE * BLOCK_SIZE),
      );

  const startChunkZ = gameState.currentWorld?.player_pos
    ? Math.floor(
        gameState.currentWorld.player_pos.z / (CHUNK_SIZE * BLOCK_SIZE),
      )
    : Math.floor(
        (startCfg.mapSize * BLOCK_SIZE) / 2 / (CHUNK_SIZE * BLOCK_SIZE),
      );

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
  const {
    setIsInventoryOpen,
    setIsChatOpen,
    setActiveFurnaceKey,
    activeChest,
    setActiveChest,
  } = gameState;

  useEffect(() => {
    if (!isDead) return;
    inventoryStore.returnAllTempItems();
    setIsInventoryOpen(false);
    setIsChatOpen(false);
    setActiveFurnaceKey(null);
    if (activeChest) {
      gameEvents.emit("chest-anim", {
        x: activeChest.x,
        y: activeChest.y,
        z: activeChest.z,
        open: false,
      });
      setActiveChest(null);
    }
    if (!IS_MOBILE && controlsRef.current) {
      controlsRef.current.unlock();
    }
  }, [
    isDead,
    setIsInventoryOpen,
    setIsChatOpen,
    setActiveFurnaceKey,
    activeChest,
    setActiveChest,
  ]);

  const getSafeSpawnPos = () => {
    const cfg = getWorldConfig(gameState.currentWorld?.world_size);
    const spawnGrid = Math.floor(cfg.mapSize / 2);
    let surfaceY = Math.max(
      getSurfaceHeight(spawnGrid, spawnGrid),
      cfg.waterLevel,
    );
    let waterTop = -Infinity;
    const minStoneY = getBottomStoneY();

    for (let y = cfg.maxY; y >= minStoneY; y--) {
      const b = getGlobalBlock(spawnGrid, y, spawnGrid);
      if (b === -1) {
        surfaceY += 0.5;
        break;
      }
      if (isWaterBlock(b)) {
        if (y > waterTop) waterTop = y;
        continue;
      }
      if (b !== 0 && !isTorchBlock(b) && !isPlantBlock(b)) {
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
    playerPosRef.current = bedStore.getRespawnPos() ?? getSafeSpawnPos();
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
    gameState.setIsChatOpen(false);
    bedStore.init();
    leafDecayStore.clear();
    chatStore.clear();
    gameState.setActiveFurnaceKey(null);
    if (gameState.activeChest) {
      gameEvents.emit("chest-anim", {
        x: gameState.activeChest.x,
        y: gameState.activeChest.y,
        z: gameState.activeChest.z,
        open: false,
      });
      gameState.setActiveChest(null);
    }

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
            !gameState.isChatOpen &&
            !gameState.activeFurnaceKey &&
            !gameState.activeChest &&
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
              const worldSize = setActiveWorldSize(world.world_size);
              initTerrainSeed(world.seed, worldSize);
              const cfg = getWorldConfig(worldSize);
              currentWorldIdRef.current = world.id;

              const spawnGrid = Math.floor(cfg.mapSize / 2);
              const spawn = spawnGrid * BLOCK_SIZE;
              const spawnY = Math.max(
                getSurfaceHeight(spawnGrid, spawnGrid) + 2,
                cfg.waterLevel + 2,
              );
              playerPosRef.current = world.player_pos
                ? { ...world.player_pos }
                : { x: spawn, y: spawnY * BLOCK_SIZE, z: spawn };

              timeRef.current = world.time_of_day || 0;

              inventoryStore.init(world.inventory);
              blockStore.init(world.modified_blocks);
              furnaceStore.init();
              chestStore.init();
              farmStore.init();
              fireStore.init();
              pressurePlateStore.init();
              buttonStore.init();
              leverStore.init();
              bedStore.init();
              leafDecayStore.clear();
              chatStore.clear();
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
          !gameState.isChatOpen &&
          !gameState.activeFurnaceKey &&
          !gameState.activeChest &&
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

        {gameState.activeChest &&
          !isDead &&
          gameState.isGameStarted &&
          !gameState.isMenuVisible && (
            <ChestModal
              chestKey={gameState.activeChest.key}
              isDouble={gameState.activeChest.isDouble}
              onClose={gameState.closeChest}
            />
          )}

        {gameState.isGameStarted && !gameState.isMenuVisible && !isDead && (
          <Chat
            isOpen={gameState.isChatOpen}
            initialText={gameState.chatInitialText}
            onClose={gameState.closeChat}
          />
        )}

        <GameOverlay
          showFPS={gameState.showFPS}
          fpsTextRef={gameState.fpsTextRef as RefObject<HTMLDivElement>}
          isPaused={gameState.isPaused || isDead || gameState.isChatOpen}
          isGameStarted={gameState.isGameStarted}
          isMenuVisible={gameState.isMenuVisible}
          isInventoryOpen={
            gameState.isInventoryOpen ||
            Boolean(gameState.activeFurnaceKey) ||
            Boolean(gameState.activeChest) ||
            isDead
          }
          isPointerLocked={gameState.isPointerLocked}
          onOpenMenu={gameState.handleUnlock}
          onOpenInventory={gameState.openInventory}
        />

        {gameState.isGenerating && (
          <GameScene
            isPaused={gameState.isPaused || isDead || gameState.isChatOpen}
            isInventoryOpen={
              gameState.isInventoryOpen ||
              Boolean(gameState.activeFurnaceKey) ||
              Boolean(gameState.activeChest) ||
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
            currentWorldSize={gameState.currentWorld?.world_size}
            playerPosRef={playerPosRef}
            handleChunkChange={handleChunkChange}
            isReady={isReady}
            onOpenInventory={gameState.openInventory}
            onOpenChat={gameState.openChat}
            onOpenFurnace={gameState.openFurnace}
            onOpenChest={gameState.openChest}
            setIsPointerLocked={gameState.setIsPointerLocked}
          />
        )}
      </div>
    </>
  );
}

export default App;
