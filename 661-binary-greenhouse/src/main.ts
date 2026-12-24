import { BinaryGreenhouseGame } from './game';

async function bootstrap(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness failures
    }
  }

  const canvas = document.getElementById('board-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Missing #board-canvas element');
  }

  const game = new BinaryGreenhouseGame(canvas);
  await game.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void bootstrap();
  });
} else {
  void bootstrap();
}
