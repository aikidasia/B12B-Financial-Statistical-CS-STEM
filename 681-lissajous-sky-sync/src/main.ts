import Phaser from 'phaser';
import { SkyShowScene } from './scenes/SkyShowScene';
import { SoundManager } from './audio/soundManager';
import { HudController } from './ui/hudController';
import { bindAutoSave, loadPlayerSave, persistPlayerSave } from './storage/saveManager';
import { evaluateDrone } from './math/parametric';
import { ParamKey } from './types';

async function bootstrap(): Promise<void> {
  // Wait for local OFL fonts so canvas typography renders cleanly
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  const saveData = await loadPlayerSave();
  const soundManager = new SoundManager(saveData.muted);
  void soundManager.preload();

  const scene = new SkyShowScene();
  scene.soundManager = soundManager;

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#050814',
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

  // Handle WebGL context loss gracefully
  game.canvas?.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  const hud = new HudController(scene, soundManager, saveData, () => {
    void persistPlayerSave(saveData);
  });

  bindAutoSave(() => saveData);

  // Sync window.game handle for deterministic simulation & playtesting
  const syncWindowGame = () => {
    const posA = evaluateDrone(scene.paramsA, scene.t, scene.level.windGusts);
    const posB = evaluateDrone(scene.paramsB, scene.t, scene.level.windGusts);
    const a = scene.analysis;

    window.game = {
      state: {
        screen: scene.screen,
        mode: scene.mode,
        score: scene.score,
        highScore: saveData.highScore,
        lives: scene.lives,
        levelIndex: scene.levelIndex,
        levelName: scene.level.name,
        t: Number(scene.t.toFixed(3)),
        duration: Number(scene.level.duration.toFixed(3)),
        isPlaying: scene.isPlaying,
        checkpointsHit: a?.checkpointsHitCount ?? 0,
        checkpointsTotal: a?.checkpointsTotal ?? 0,
        safeCrossings: a?.safeCrossingsCount ?? 0,
        collisions: a?.collisions.length ?? 0,
        multiplier: a?.multiplier ?? 1,
        player: { x: Number(posB.x.toFixed(2)), y: Number(posB.y.toFixed(2)) },
        droneA: { x: Number(posA.x.toFixed(2)), y: Number(posA.y.toFixed(2)) },
        droneB: { x: Number(posB.x.toFixed(2)), y: Number(posB.y.toFixed(2)) },
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          scene.stepSimulation(dt);
        }
        syncWindowGame();
      },
      pause() {
        scene.isPlaying = false;
        syncWindowGame();
      },
      resume() {
        scene.isPlaying = true;
        syncWindowGame();
      },
      startGame() {
        const title = document.getElementById('title-overlay');
        const ui = document.getElementById('ui-overlay');
        title?.classList.add('hidden');
        ui?.classList.remove('hidden');
        scene.startFromTitle();
        syncWindowGame();
      },
      setLevel(index: number) {
        scene.loadLevel(index, true);
        syncWindowGame();
      },
      setTime(t: number) {
        scene.setTime(t, true);
        syncWindowGame();
      },
      launchShow() {
        scene.launchShow();
        syncWindowGame();
      },
      setParam(drone: 'A' | 'B', key: ParamKey, value: number) {
        scene.setParam(drone, key, value);
        syncWindowGame();
      },
    };
  };

  scene.bus.on('sceneReady', () => {
    syncWindowGame();
    hud.syncTitleMeta();
  });
  scene.bus.on('stateChanged', syncWindowGame);
  scene.bus.on('timeUpdated', syncWindowGame);
  scene.bus.on('analysisUpdated', syncWindowGame);
}

void bootstrap();
