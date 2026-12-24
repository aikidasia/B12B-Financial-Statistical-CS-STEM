import { LabAudio } from './audio';
import { ResidualDetectiveGame } from './game';

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required DOM element: #${id}`);
  return el as T;
}

async function boot(): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // proceed with fallback font
    }
  }

  const audio = new LabAudio();
  void audio.init();

  const game = new ResidualDetectiveGame(
    {
      titleOverlay: getEl('title-overlay'),
      startBtn: getEl<HTMLButtonElement>('start-btn'),
      titleBestScore: getEl('title-best-score'),
      summaryOverlay: getEl('summary-overlay'),
      summaryBadge: getEl('summary-badge'),
      summaryTitle: getEl('summary-title'),
      summaryBody: getEl('summary-body'),
      summaryStats: getEl('summary-stats'),
      summaryNextBtn: getEl<HTMLButtonElement>('summary-next-btn'),
      gameoverOverlay: getEl('gameover-overlay'),
      gameoverRank: getEl('gameover-rank'),
      gameoverScore: getEl('gameover-score'),
      gameoverBest: getEl('gameover-best'),
      gameoverStats: getEl('gameover-stats'),
      restartBtn: getEl<HTMLButtonElement>('restart-btn'),

      hudCaseBadge: getEl('hud-case-badge'),
      hudCaseTitle: getEl('hud-case-title'),
      hudTimer: getEl('hud-timer'),
      hudStreak: getEl('hud-streak'),
      hudScore: getEl('hud-score'),
      hudRank: getEl('hud-rank'),
      muteBtn: getEl<HTMLButtonElement>('mute-btn'),

      mainCanvas: getEl<HTMLCanvasElement>('main-canvas'),
      residualCanvas: getEl<HTMLCanvasElement>('residual-canvas'),

      rValue: getEl('r-value'),
      rStrength: getEl('r-strength'),
      rNeedle: getEl('r-needle'),
      ssrValue: getEl('ssr-value'),
      fitPctValue: getEl('fit-pct-value'),
      fitBarFill: getEl('fit-bar-fill'),
      eqValue: getEl('eq-value'),
      residualBadge: getEl('residual-badge'),

      actionPrompt: getEl('action-prompt'),
      actionButtons: getEl('action-buttons'),
    },
    audio,
  );

  game.startLoop();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void boot());
} else {
  void boot();
}
