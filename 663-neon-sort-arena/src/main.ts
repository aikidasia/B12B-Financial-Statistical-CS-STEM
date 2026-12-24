import Phaser from 'phaser';
import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import { ArenaScene } from './scenes/ArenaScene';
import { ArenaAudio } from './audio';
import { HudController } from './ui/HudController';
import { DEFAULT_SAVE, type AlgoId, type SaveData } from './types';

function enableTileSpriteHardwareRepeat(game: Phaser.Game): void {
  const nodes = (game.renderer as unknown as { renderNodes?: { getNode?: (name: string) => unknown } })?.renderNodes;
  const submitter = nodes?.getNode?.('SubmitterTileSprite') as { _renderOptions?: { wrapFrame: boolean } } | undefined;
  const texturer = nodes?.getNode?.('TexturerTileSprite') as
    | {
        _hwRepeatPatched?: boolean;
        run: (ctx: unknown, go: { isCropped?: boolean }, el: unknown) => void;
        frame?: { u0: number; v0: number; u1: number; v1: number; source?: { glTexture?: { wrapS: number; wrapT: number } } };
        uvMatrix?: { quad: number[] };
      }
    | undefined;
  if (!submitter || !texturer || texturer._hwRepeatPatched) return;
  texturer._hwRepeatPatched = true;
  const origRun = texturer.run;
  texturer.run = function (ctx, go, el) {
    origRun.call(this, ctx, go, el);
    const f = this.frame;
    const glTex = f?.source?.glTexture;
    const hwRepeat =
      !go.isCropped &&
      glTex?.wrapS === Phaser.Textures.WrapMode.REPEAT &&
      glTex?.wrapT === Phaser.Textures.WrapMode.REPEAT &&
      f?.u0 === 0 &&
      f?.v0 === 1 &&
      f?.u1 === 1 &&
      f?.v1 === 0;
    if (submitter._renderOptions) {
      submitter._renderOptions.wrapFrame = !hwRepeat;
    }
    if (hwRepeat && this.uvMatrix) {
      const q = this.uvMatrix.quad;
      q[1] = 1 - q[1];
      q[3] = 1 - q[3];
      q[5] = 1 - q[5];
      q[7] = 1 - q[7];
    }
  };
}

function hydrateSave(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SAVE, masteredAlgos: [] };
  const r = raw as Partial<SaveData>;
  return {
    schemaVersion: 1,
    highScore: Number.isFinite(r.highScore) ? (r.highScore as number) : 0,
    masteredAlgos: Array.isArray(r.masteredAlgos) ? [...r.masteredAlgos] : [],
    racesCompleted: Number.isFinite(r.racesCompleted) ? (r.racesCompleted as number) : 0,
    bestGrade: typeof r.bestGrade === 'string' ? r.bestGrade : '-',
  };
}

async function boot(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const savedRaw = await loadState<SaveData>('neon_sort_arena_save', DEFAULT_SAVE);
  const saveData = hydrateSave(savedRaw);

  const audio = new ArenaAudio();
  const arenaScene = new ArenaScene();
  let hud: HudController | null = null;

  arenaScene.configure(
    audio,
    saveData.highScore,
    (score: number, grade: string, masteredAlgo?: AlgoId, raceCompleted?: boolean) => {
      if (score > saveData.highScore) saveData.highScore = score;
      if (masteredAlgo && !saveData.masteredAlgos.includes(masteredAlgo)) {
        saveData.masteredAlgos.push(masteredAlgo);
      }
      if (raceCompleted) saveData.racesCompleted++;
      const order = ['-', 'B', 'A', 'S', 'S+'];
      if (order.indexOf(grade) > order.indexOf(saveData.bestGrade)) {
        saveData.bestGrade = grade;
      }
      hud?.updateSave(saveData);
      void saveState('neon_sort_arena_save', saveData);
    }
  );

  hud = new HudController(arenaScene, audio, saveData);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#060c18',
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
      postBoot: enableTileSpriteHardwareRepeat,
    },
    scene: [arenaScene],
  });

  // Handle WebGL context loss gracefully
  game.canvas?.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
  });

  registerAutoSave(() => ({ neon_sort_arena_save: saveData }), { intervalMs: 15000 });

  window.game = {
    get state() {
      return arenaScene.getStateSnapshot();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        arenaScene.stepSimulation(dt);
      }
    },
    pause() {
      game.loop.sleep();
    },
    resume() {
      game.loop.wake();
    },
    startManual(algo?: AlgoId, n?: number) {
      arenaScene.startManualMode(algo, n);
    },
    startRace(algos?: AlgoId[], n?: 16 | 128) {
      arenaScene.startRaceMode(algos, n, true);
    },
    returnToTitle() {
      arenaScene.returnToTitle();
    },
  };
}

void boot();
