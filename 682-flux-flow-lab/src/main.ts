import Phaser from 'phaser';
import { LabScene } from './scenes/LabScene';
import { SCENARIOS } from './scenarios';
import { LabAudio } from './systems/audio';
import { LabHud } from './systems/hud';
import { LabSimulation } from './systems/simulation';
import type { ScenarioId } from './types';

async function boot(): Promise<void> {
  // Wait for curated offline OFL fonts before rendering canvas text
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback if font loading fails
    }
  }

  const simulation = new LabSimulation();
  const audio = new LabAudio();
  const hud = new LabHud(simulation, audio);
  const labScene = new LabScene();
  labScene.bindSystems(simulation, audio, hud);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#07111f',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scene: [labScene],
  });

  // Handle WebGL context loss gracefully
  game.events.once('ready', () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
      });
    }
  });

  // Keyboard shortcuts (ignored while typing into the numeric prediction input)
  window.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');

    if (simulation.screen === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      void audio.unlockAndStart();
      simulation.startGame();
      return;
    }

    if (simulation.screen === 'gameover' && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      void audio.unlockAndStart();
      simulation.restartGame();
      return;
    }

    if (isTyping || simulation.screen !== 'playing') return;

    const def = SCENARIOS[simulation.scenario];
    if (e.code === 'Space') {
      e.preventDefault();
      void audio.unlockAndStart();
      simulation.togglePause();
      audio.playValveClick(0.5);
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      void audio.unlockAndStart();
      simulation.adjustFlowRate(def.inputStep);
      audio.playValveClick(simulation.flowRate / Math.max(1, def.maxInputRate));
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      void audio.unlockAndStart();
      simulation.adjustFlowRate(-def.inputStep);
      audio.playValveClick(simulation.flowRate / Math.max(1, def.maxInputRate));
    } else if (e.code === 'KeyP') {
      e.preventDefault();
      void audio.unlockAndStart();
      audio.playPurgeHiss();
      simulation.purgeClog();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      void audio.unlockAndStart();
      simulation.resetScenarioState(simulation.scenario);
      audio.playPurgeHiss();
    } else if (e.code === 'KeyC') {
      e.preventDefault();
      void audio.unlockAndStart();
      simulation.triggerClog();
    }
  });

  // Hardware gamepad polling (optional controller support)
  let lastGamepadPulse = 0;
  const pollGamepad = (ts: number) => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad && simulation.screen === 'playing' && ts - lastGamepadPulse > 140) {
      const def = SCENARIOS[simulation.scenario];
      const axisY = pad.axes[1] || 0;
      if (axisY < -0.5 || pad.buttons[12]?.pressed) {
        simulation.adjustFlowRate(def.inputStep);
        lastGamepadPulse = ts;
      } else if (axisY > 0.5 || pad.buttons[13]?.pressed) {
        simulation.adjustFlowRate(-def.inputStep);
        lastGamepadPulse = ts;
      }
      if (pad.buttons[0]?.pressed) {
        simulation.purgeClog();
        lastGamepadPulse = ts + 220;
      }
      if (pad.buttons[9]?.pressed) {
        simulation.togglePause();
        lastGamepadPulse = ts + 260;
      }
    }
    requestAnimationFrame(pollGamepad);
  };
  requestAnimationFrame(pollGamepad);

  // Expose deterministic window.game handle for playtesting & debugging
  window.game = {
    get state() {
      return simulation.getSnapshot();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        simulation.step(dt);
      }
      hud.syncState(simulation.getSnapshot());
    },
    pause() {
      simulation.setPaused(true);
    },
    resume() {
      simulation.setPaused(false);
    },
    start() {
      simulation.startGame();
    },
    restart() {
      simulation.restartGame();
    },
    selectScenario(id: ScenarioId) {
      simulation.selectScenario(id);
    },
    setFlowRate(rate: number) {
      simulation.setFlowRate(rate);
    },
    triggerClog() {
      simulation.triggerClog();
    },
    purgeClog() {
      simulation.purgeClog();
    },
  };
}

void boot();
