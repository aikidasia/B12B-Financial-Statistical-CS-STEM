import Phaser from 'phaser';
import EventEmitter from 'eventemitter3';
import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import { BenchScene } from './scenes/BenchScene';
import { LabAudio } from './audio';
import { BenchUI } from './ui';
import { SaveData } from './types';
import { TRACKS } from './tracks';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  unlockedTrack: 0,
  currentTrack: 0,
  records: {},
  totalScore: 0,
};

function enableTileSpriteHardwareRepeat(game: Phaser.Game): void {
  const nodes = (game.renderer as any)?.renderNodes;
  const submitter = nodes?.getNode?.('SubmitterTileSprite');
  const texturer = nodes?.getNode?.('TexturerTileSprite');
  if (!submitter || !texturer || texturer._hwRepeatPatched) return;
  texturer._hwRepeatPatched = true;
  const origRun = texturer.run;
  texturer.run = function (this: any, ctx: any, go: any, el: any) {
    origRun.call(this, ctx, go, el);
    const f = this.frame;
    const glTex = f?.source?.glTexture;
    const hwRepeat =
      !go.isCropped &&
      glTex?.wrapS === Phaser.Textures.WrapMode.REPEAT &&
      glTex?.wrapT === Phaser.Textures.WrapMode.REPEAT &&
      f.u0 === 0 &&
      f.v0 === 1 &&
      f.u1 === 1 &&
      f.v1 === 0;
    submitter._renderOptions.wrapFrame = !hwRepeat;
    if (hwRepeat) {
      const q = this.uvMatrix.quad;
      q[1] = 1 - q[1];
      q[3] = 1 - q[3];
      q[5] = 1 - q[5];
      q[7] = 1 - q[7];
    }
  };
}

function hydrateSave(raw: Partial<SaveData> | null | undefined): SaveData {
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_SAVE);
  const currentTrack =
    Number.isFinite(raw.currentTrack) && raw.currentTrack! >= 0 && raw.currentTrack! < TRACKS.length
      ? Math.floor(raw.currentTrack!)
      : 0;
  const unlockedTrack =
    Number.isFinite(raw.unlockedTrack) && raw.unlockedTrack! >= 0 && raw.unlockedTrack! < TRACKS.length
      ? Math.floor(raw.unlockedTrack!)
      : 0;
  return {
    schemaVersion: 1,
    unlockedTrack,
    currentTrack,
    records: raw.records && typeof raw.records === 'object' ? { ...raw.records } : {},
    totalScore: Number.isFinite(raw.totalScore) ? raw.totalScore! : 0,
  };
}

async function boot(): Promise<void> {
  // Wait for bundled OFL fonts before rendering canvas text
  if (document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => setTimeout(resolve, 1200)),
      ]);
    } catch {
      // proceed with fallback font metrics
    }
  }

  const rawSave = await loadState<SaveData>('pid_bench_save_v1', DEFAULT_SAVE);
  const saveData = hydrateSave(rawSave);

  const bus = new EventEmitter();
  const audio = new LabAudio();
  void audio.preload();

  const benchScene = new BenchScene();
  let ui: BenchUI | null = null;

  const persistSave = () => {
    void saveState('pid_bench_save_v1', saveData);
  };

  registerAutoSave(
    () => ({
      pid_bench_save_v1: {
        ...saveData,
        currentTrack: benchScene.trackIndex,
        totalScore: Math.max(saveData.totalScore, benchScene.totalScore),
      },
    }),
    { intervalMs: 15000 }
  );

  const container = document.getElementById('game-container')!;

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: container,
    backgroundColor: '#050a14',
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: window.innerWidth,
      height: window.innerHeight,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    callbacks: {
      postBoot: (g) => {
        enableTileSpriteHardwareRepeat(g);
        g.canvas?.addEventListener('webglcontextlost', (ev) => {
          ev.preventDefault();
        });
      },
    },
    scene: [benchScene],
  });

  // Start BenchScene with injected dependencies
  game.scene.start('BenchScene', {
    bus,
    audio,
    trackIndex: saveData.currentTrack,
    totalScore: saveData.totalScore,
  });

  // Enable title CTA only after BenchScene finishes create()
  const startBtn = document.getElementById('btn-start') as HTMLButtonElement | null;
  if (startBtn) startBtn.disabled = true;

  bus.once('scene:ready', () => {
    ui = new BenchUI(benchScene, bus, saveData, persistSave);
    if (startBtn) startBtn.disabled = false;
  });

  // Expose deterministic window.game handle for pf-inspect / pf-playtest
  window.game = {
    get state() {
      const m = benchScene.sim?.getMetrics();
      const trk = TRACKS[benchScene.trackIndex] ?? TRACKS[0];
      return {
        screen: benchScene.screen,
        score: benchScene.totalScore,
        lives: 1,
        trackIndex: benchScene.trackIndex,
        trackName: trk.name,
        fineMode: benchScene.fineMode,
        gains: benchScene.sim ? { ...benchScene.sim.gains } : { ...trk.initialGains },
        error: m ? Number(m.error.toFixed(2)) : 0,
        status: m ? m.status : 'settling',
        lockProgress: m ? Number(m.lockProgress.toFixed(3)) : 0,
        passed: m ? m.passed : false,
        player: {
          x: m ? Number(m.x.toFixed(1)) : 0,
          y: m ? Number(m.y.toFixed(1)) : 0,
          vy: m ? Number(m.vy.toFixed(1)) : 0,
          angle: m ? Number(m.angle.toFixed(3)) : 0,
        },
      };
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        benchScene.stepSimulation(dt);
      }
    },
    pause() {
      benchScene.paused = true;
    },
    resume() {
      benchScene.paused = false;
    },
    startGame() {
      benchScene.startGame();
    },
    selectTrack(index: number) {
      benchScene.selectTrack(index, false);
    },
    resetTrack() {
      benchScene.resetTrack(false);
    },
    setGains(partial) {
      benchScene.setGains(partial);
    },
    toggleFine(force?: boolean) {
      const next = typeof force === 'boolean' ? force : !benchScene.fineMode;
      if (ui) {
        ui.setFineMode(next);
      } else {
        benchScene.fineMode = next;
      }
    },
  };
}

void boot();
