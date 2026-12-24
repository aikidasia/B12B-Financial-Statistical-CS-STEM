import Phaser from 'phaser';
import { TrafficSimulation } from './simulation';
import { AudioController } from './audio';
import { HudController } from './hud';
import { TransitScene } from './scenes/TransitScene';
import type { GameHandle, JunctionMode } from './types';

function enableTileSpriteHardwareRepeat(game: Phaser.Game): void {
  const nodes = (game.renderer as unknown as { renderNodes?: { getNode?: (k: string) => any } })?.renderNodes;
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

async function bootstrap(): Promise<void> {
  try {
    await document.fonts.ready;
  } catch {
    // Proceed cleanly if fonts API unavailable
  }

  const sim = new TrafficSimulation();
  const audio = new AudioController();
  void audio.preload();

  const hud = new HudController(sim, audio);
  const transitScene = new TransitScene();
  transitScene.bindSystems(sim, audio, () => {
    hud.markSceneReady();
  });

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#0a101b',
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR'
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER
    },
    scene: [transitScene],
    callbacks: {
      postBoot: (g) => {
        enableTileSpriteHardwareRepeat(g);
        const canvas = g.canvas;
        if (canvas) {
          canvas.addEventListener('webglcontextlost', (ev) => {
            ev.preventDefault();
            sim.paused = true;
          });
          canvas.addEventListener('webglcontextrestored', () => {
            sim.paused = false;
          });
        }
      }
    }
  });

  // Expose deterministic handle for playtesting and inspection
  const handle: GameHandle = {
    get state() {
      const snap = sim.getSnapshot();
      return {
        screen: snap.screen,
        score: snap.pph,
        lives: snap.rating,
        player: {
          sectorIndex: snap.sectorIndex,
          selectedJunctionId: sim.selectedJunctionId,
          pph: snap.pph,
          rating: snap.rating,
          stabilizeProgress: snap.stabilizeProgress
        },
        gridlockCount: snap.gridlockCount,
        paxPerLaneMin: snap.paxPerLaneMin
      };
    },
    sim(seconds: number) {
      sim.sim(seconds);
    },
    pause() {
      sim.paused = true;
    },
    resume() {
      sim.paused = false;
    },
    selectSector(index: number) {
      sim.loadSector(index, 'playing');
    },
    selectJunction(id: string) {
      sim.selectJunction(id);
    },
    toggleBusLane(segId: string) {
      sim.toggleBusLane(segId);
    },
    setJunctionMode(id: string, mode: JunctionMode) {
      sim.setJunctionMode(id, mode);
    },
    setJunctionOffset(id: string, offset: number) {
      sim.setJunctionOffset(id, offset);
    },
    setJunctionSplit(id: string, split: number) {
      sim.setJunctionSplit(id, split);
    }
  };

  window.game = handle;

  // Hardware gamepad polling for junction cycling & offset tuning
  let lastPadTime = 0;
  const pollGamepad = (now: number) => {
    if (sim.screen === 'playing' && now - lastPadTime > 180) {
      const pads = navigator.getGamepads?.() ?? [];
      const pad = pads[0];
      if (pad) {
        const idx = sim.junctions.findIndex((j) => j.id === sim.selectedJunctionId);
        if (pad.buttons[4]?.pressed && idx >= 0) {
          sim.selectJunction(sim.junctions[(idx - 1 + sim.junctions.length) % sim.junctions.length].id);
          lastPadTime = now;
        } else if (pad.buttons[5]?.pressed && idx >= 0) {
          sim.selectJunction(sim.junctions[(idx + 1) % sim.junctions.length].id);
          lastPadTime = now;
        } else if (pad.buttons[14]?.pressed) {
          const j = sim.getJunction(sim.selectedJunctionId);
          if (j) sim.setJunctionOffset(j.id, j.offset - 1);
          lastPadTime = now;
        } else if (pad.buttons[15]?.pressed) {
          const j = sim.getJunction(sim.selectedJunctionId);
          if (j) sim.setJunctionOffset(j.id, j.offset + 1);
          lastPadTime = now;
        }
      }
    }
    requestAnimationFrame(pollGamepad);
  };
  requestAnimationFrame(pollGamepad);

  // Clean up on page unload
  window.addEventListener('beforeunload', () => {
    audio.dispose();
    game.destroy(true);
  });
}

void bootstrap();
