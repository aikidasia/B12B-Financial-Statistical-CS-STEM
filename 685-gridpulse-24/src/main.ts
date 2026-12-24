import Phaser from 'phaser';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { GridAudio } from './audio';
import { HudController } from './hud';
import { GridSimulation } from './sim';
import { GridScene } from './scenes/GridScene';
import type { SaveData, SwitchState } from './types';

async function boot(): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const audio = new GridAudio();
  void audio.init();

  const sim = new GridSimulation();

  let saveData: SaveData = await loadState<SaveData>('gridpulse24_records', {
    bestScore: 0,
    highestDay: 1,
  });

  // Wire audio & persistence events from simulation
  sim.on('switchChanged', (_name, active) => {
    audio.play(active ? 'switch_on' : 'switch_off');
  });
  sim.on('storageModeChanged', () => {
    audio.play('storage_mode');
  });
  sim.on('stormStart', () => {
    audio.play('storm_alert');
  });
  sim.on('warningPulse', () => {
    audio.play('warning', { minGapMs: 1800 });
  });
  sim.on('upgradeBought', () => {
    audio.play('upgrade');
  });
  sim.on('victory', (snap) => {
    audio.play('victory');
    const updated: SaveData = {
      bestScore: Math.max(saveData.bestScore, snap.score),
      highestDay: Math.max(saveData.highestDay, snap.day + 1),
    };
    saveData = updated;
    void saveState('gridpulse24_records', updated);
  });
  sim.on('gameover', () => {
    audio.play('blackout');
  });

  const startDay = (day: number) => {
    sim.startDay(day);
    hud.update(sim.getSnapshot());
    syncWindowGame();
  };

  const hud = new HudController(sim, audio, startDay);

  const syncWindowGame = () => {
    const snap = sim.getSnapshot();
    if (!window.game) return;
    window.game.state = {
      screen: snap.screen,
      score: snap.score,
      lives: snap.screen === 'gameover' ? 0 : 1,
      day: snap.day,
      hour: Number(snap.hour.toFixed(2)),
      storedKwh: Math.round(snap.storedKwh),
      hospitalStability: Math.round(snap.hospitalStability),
      curtailedKwh: Math.round(snap.curtailedKwh),
      totalSupplyKw: Math.round(snap.totalSupplyKw),
      totalDemandKw: Math.round(snap.totalDemandKw),
      player: { x: 0.5, y: 0.44 },
      switches: { ...snap.switches },
      upgrades: { ...snap.upgrades },
    };
  };

  window.game = {
    state: {
      screen: 'title',
      score: 0,
      lives: 1,
      day: 1,
      hour: 0,
      storedKwh: 260,
      hospitalStability: 100,
      curtailedKwh: 0,
      totalSupplyKw: 0,
      totalDemandKw: 0,
      player: { x: 0.5, y: 0.44 },
      switches: { ...sim.getSnapshot().switches },
      upgrades: { ...sim.getSnapshot().upgrades },
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds / 0.1));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        sim.step(dt, true);
      }
      hud.update(sim.getSnapshot());
      syncWindowGame();
    },
    pause() {
      sim.setSpeed(0);
      syncWindowGame();
    },
    resume() {
      sim.setSpeed(1);
      syncWindowGame();
    },
    startGame() {
      startDay(1);
    },
    toggleSwitch(name: keyof SwitchState) {
      sim.toggleSwitch(name);
      hud.update(sim.getSnapshot());
      syncWindowGame();
    },
    buyUpgrade(name: 'ai' | 'inverter' | 'capbank') {
      sim.buyOrToggleUpgrade(name);
      hud.update(sim.getSnapshot());
      syncWindowGame();
    },
  };

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#070d19',
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scene: [],
  });

  // Handle WebGL context loss gracefully
  game.canvas?.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
  });

  game.scene.add('GridScene', GridScene, true, {
    sim,
    audio,
    onFrameUpdate: (snap: ReturnType<GridSimulation['getSnapshot']>) => {
      hud.update(snap);
      syncWindowGame();
    },
  });

  // Keyboard shortcuts for desktop dispatchers (Space = Pause/Resume, 1/2 = Speed, B = Backup, S = Storage Cycle)
  window.addEventListener('keydown', (e) => {
    const snap = sim.getSnapshot();
    if (snap.screen !== 'playing') return;
    if (e.code === 'Space') {
      e.preventDefault();
      sim.setSpeed(snap.speed === 0 ? 1 : 0);
    } else if (e.key === '1') {
      sim.setSpeed(1);
    } else if (e.key === '2') {
      sim.setSpeed(2);
    } else if (e.key === 'b' || e.key === 'B') {
      sim.toggleSwitch('backupToGrid');
    } else if (e.key === 's' || e.key === 'S') {
      sim.toggleSwitch('storageMode');
    }
  });

  hud.update(sim.getSnapshot());
  syncWindowGame();
}

void boot();
