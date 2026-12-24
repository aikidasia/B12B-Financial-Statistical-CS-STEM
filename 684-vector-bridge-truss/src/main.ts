import { VectorBridgeGame } from './game';

async function bootstrap(): Promise<void> {
  // Wait for bundled OFL fonts before first canvas draw
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts if needed
    }
  }

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Missing #game-canvas element');
  }

  const game = new VectorBridgeGame(canvas);
  await game.init();
}

void bootstrap();
