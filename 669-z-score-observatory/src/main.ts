import { ZScoreObservatoryGame } from './game';
import type { GameHandle } from './types';

function boot(): void {
  const canvas = document.getElementById('observatory-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Missing #observatory-canvas element');
  }

  const game = new ZScoreObservatoryGame(canvas);

  const handle: GameHandle = {
    get state() {
      return game.getSnapshot();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.ceil(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        game.update(dt);
      }
      game.render();
    },
    pause() {
      game.pause();
    },
    resume() {
      game.resume();
    },
  };

  window.game = handle;

  window.addEventListener('resize', () => {
    game.resize();
  });

  // Re-render once custom fonts finish loading
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      game.resize();
      game.render();
    });
  }

  let lastTime = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    game.update(dt);
    game.render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
