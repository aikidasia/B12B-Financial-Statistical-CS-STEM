import Phaser from 'phaser';
import { BLUEPRINTS, CHALLENGES } from './data/challenges';
import { WorkshopScene } from './scenes/WorkshopScene';
import { workshopAudio } from './systems/audio';
import { bindWorkshopAutoSave, DEFAULT_SAVE, loadWorkshopSave, saveWorkshopProgress } from './systems/storage';
import type { BlueprintDef, SaveData } from './types';
import { HudController } from './ui/HudController';

async function bootstrap(): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  let saveData: SaveData = { ...DEFAULT_SAVE };
  try {
    saveData = await loadWorkshopSave();
  } catch {
    saveData = { ...DEFAULT_SAVE };
  }

  // Start preloading audio immediately (unlocks cleanly on first user gesture)
  void workshopAudio.init();

  const scene = new WorkshopScene();
  let screenState: 'title' | 'playing' | 'gameover' = 'title';
  let currentIndex = saveData.currentChallengeIndex;

  const hud = new HudController({
    onStartGame: () => {
      screenState = 'playing';
      hud.showGameplay();
      selectChallenge(currentIndex);
    },
    onSelectChallenge: (idx: number) => {
      selectChallenge(idx);
    },
    onTestRig: () => {
      runTestRig();
    },
    onResetRig: () => {
      scene.resetActiveRig();
      syncWindowState();
      hud.showToast('Rig reset to starting bench configuration.', 'info', 2200);
    },
    onNextChallenge: () => {
      const next = (currentIndex + 1) % CHALLENGES.length;
      selectChallenge(next);
    },
  });

  function syncWindowState(): void {
    const ch = CHALLENGES[currentIndex];
    if (!window.game) return;
    window.game.state.screen = screenState;
    window.game.state.score = saveData.score;
    window.game.state.challengeId = ch.id;
    window.game.state.challengeIndex = currentIndex;
    window.game.state.discipline = ch.discipline;
    window.game.state.completedCount = saveData.completedIds.length;
    window.game.state.unlockedBlueprints = saveData.unlockedBlueprints.length;
    window.game.state.jammed = scene.isJammed();
  }

  function selectChallenge(index: number): void {
    currentIndex = Math.max(0, Math.min(CHALLENGES.length - 1, index));
    saveData.currentChallengeIndex = currentIndex;
    const ch = CHALLENGES[currentIndex];
    scene.enterWorkshop(ch);
    hud.updateChallengeHeader(ch, saveData);

    const rig = scene.getActiveRig();
    if (rig) {
      rig.buildControls(hud.getRigControlsContainer(), () => {
        hud.updateTelemetry(rig.getTelemetry());
        syncWindowState();
      });
      hud.updateTelemetry(rig.getTelemetry());
    }
    hud.showToast(ch.tip, 'info', 4200);
    syncWindowState();
  }

  function runTestRig(): void {
    const res = scene.testActiveRig();
    if (!res) return;
    syncWindowState();

    if (!res.passed) {
      hud.showToast(`${res.headline} — ${res.detail}`, 'error', 4200);
      return;
    }

    const ch = CHALLENGES[currentIndex];
    const alreadyDone = saveData.completedIds.includes(ch.id);
    if (!alreadyDone) {
      saveData.completedIds.push(ch.id);
      saveData.score += 100;
    }

    let newlyUnlockedBp: BlueprintDef | null = null;
    for (const bp of BLUEPRINTS) {
      if (saveData.completedIds.length >= bp.unlockCount && !saveData.unlockedBlueprints.includes(bp.id)) {
        saveData.unlockedBlueprints.push(bp.id);
        newlyUnlockedBp = bp;
      }
    }

    if (newlyUnlockedBp) {
      workshopAudio.play('blueprint_unlock', 1.0, 0.9);
    } else {
      workshopAudio.play('success_chime', 1.0, 0.9);
    }

    hud.updateProgressCounters(saveData, currentIndex);
    void saveWorkshopProgress(saveData);
    syncWindowState();

    hud.showToast(res.headline, 'success', 2600);
    const hasNext = currentIndex < CHALLENGES.length - 1;
    window.setTimeout(() => {
      hud.showCertifiedModal(res.headline, res.detail, newlyUnlockedBp, hasNext);
    }, 550);
  }

  scene.setCallbacks({
    onSceneReady: () => {
      hud.setReady();
    },
    onTelemetryChanged: (tel) => {
      hud.updateTelemetry(tel);
    },
  });

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#101923',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scene: [scene],
  });

  // Guard WebGL context loss gracefully
  game.canvas?.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  bindWorkshopAutoSave(() => ({ ...saveData }));

  // Expose deterministic window.game handle for playtesting & inspection
  window.game = {
    state: {
      screen: screenState,
      score: saveData.score,
      lives: 3,
      challengeId: CHALLENGES[currentIndex].id,
      challengeIndex: currentIndex,
      discipline: CHALLENGES[currentIndex].discipline,
      completedCount: saveData.completedIds.length,
      unlockedBlueprints: saveData.unlockedBlueprints.length,
      jammed: false,
      player: { x: 0, y: 0 },
    },
    sim(seconds: number) {
      scene.stepSim(seconds);
    },
    pause() {
      scene.setPaused(true);
    },
    resume() {
      scene.setPaused(false);
    },
    selectChallenge(index: number) {
      if (screenState === 'title') {
        screenState = 'playing';
        hud.showGameplay();
      }
      selectChallenge(index);
    },
    testRig() {
      runTestRig();
    },
    resetRig() {
      scene.resetActiveRig();
      syncWindowState();
    },
  };
}

void bootstrap();
