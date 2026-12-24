import type { LevelDef, RunStatus } from '../types';

export class WatchView {
  private tableBody: HTMLElement;
  private iterValueEl: HTMLElement;
  private stepValueEl: HTMLElement;
  private statusBadgeEl: HTMLElement;
  private valueCells: Map<string, HTMLElement> = new Map();
  private flashTimers: Map<string, number> = new Map();

  constructor(
    tableBody: HTMLElement,
    iterValueEl: HTMLElement,
    stepValueEl: HTMLElement,
    statusBadgeEl: HTMLElement
  ) {
    this.tableBody = tableBody;
    this.iterValueEl = iterValueEl;
    this.stepValueEl = stepValueEl;
    this.statusBadgeEl = statusBadgeEl;
  }

  public initLevel(level: LevelDef, vars: Record<string, number>): void {
    this.clearTimers();
    this.tableBody.innerHTML = '';
    this.valueCells.clear();

    for (const varName of level.watchVars) {
      const row = document.createElement('tr');
      row.className = 'watch-row';

      const nameTd = document.createElement('td');
      nameTd.className = 'watch-var-name';
      nameTd.textContent = varName;

      const valTd = document.createElement('td');
      valTd.className = 'watch-var-val';
      valTd.textContent = String(vars[varName] ?? 0);

      row.appendChild(nameTd);
      row.appendChild(valTd);
      this.tableBody.appendChild(row);
      this.valueCells.set(varName, valTd);
    }

    this.update(vars, [], 0, 0, 'ready');
  }

  public update(
    vars: Record<string, number>,
    changedVars: string[],
    iteration: number,
    stepCount: number,
    status: RunStatus
  ): void {
    for (const [key, cell] of this.valueCells.entries()) {
      const val = vars[key] ?? 0;
      cell.textContent = String(val);

      if (changedVars.includes(key)) {
        this.flashCell(key, cell);
      }
    }

    this.iterValueEl.textContent = String(iteration);
    this.stepValueEl.textContent = String(stepCount);

    const statusMeta: Record<RunStatus, { text: string; cls: string }> = {
      ready: { text: 'READY', cls: 'badge-ready' },
      running: { text: 'RUNNING', cls: 'badge-running' },
      paused: { text: 'PAUSED', cls: 'badge-paused' },
      infinite_loop: { text: 'LOOP FROZEN', cls: 'badge-error' },
      crashed: { text: 'CRASHED', cls: 'badge-error' },
      short_stop: { text: 'SHORT STOP', cls: 'badge-warn' },
      missing_cargo: { text: 'NO CARGO', cls: 'badge-warn' },
      victory: { text: 'DELIVERED', cls: 'badge-victory' },
    };

    const m = statusMeta[status];
    this.statusBadgeEl.textContent = m.text;
    this.statusBadgeEl.className = `watch-status-badge ${m.cls}`;
  }

  private flashCell(key: string, cell: HTMLElement): void {
    const existing = this.flashTimers.get(key);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    cell.classList.remove('flash-green');
    // Force reflow so rapid consecutive updates re-trigger the bright green glow
    void cell.offsetWidth;
    cell.classList.add('flash-green');

    const timer = window.setTimeout(() => {
      cell.classList.remove('flash-green');
      this.flashTimers.delete(key);
    }, 650);
    this.flashTimers.set(key, timer);
  }

  private clearTimers(): void {
    for (const id of this.flashTimers.values()) {
      window.clearTimeout(id);
    }
    this.flashTimers.clear();
  }
}
