import type { BotVisualState, Direction, FlowNode, LevelDef, RunStatus, StepEvent } from '../types';

const DIR_DELTA: Record<Direction, { dx: number; dy: number }> = {
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
  N: { dx: 0, dy: -1 },
};

const DIR_ORDER: Direction[] = ['E', 'S', 'W', 'N'];

export class FlowchartInterpreter {
  public level: LevelDef;
  public patches: Record<string, string> = {};
  public vars: Record<string, number> = {};
  public currentNodeId: string = 'start';
  public previousNodeId: string | null = null;
  public iteration: number = 0;
  public stepCount: number = 0;
  public status: RunStatus = 'ready';
  public frozenNodeIds: string[] = [];
  public bot: BotVisualState;
  public lastAlert: { title: string; message: string } | null = null;

  constructor(level: LevelDef) {
    this.level = level;
    this.bot = this.createInitialBot(level);
    this.initDefaultPatches();
    this.resetRun();
  }

  private createInitialBot(level: LevelDef): BotVisualState {
    return {
      x: level.startPos.x,
      y: level.startPos.y,
      dir: level.startPos.dir,
      cargo: 0,
      cratesCollected: [],
    };
  }

  public loadLevel(level: LevelDef): void {
    this.level = level;
    this.initDefaultPatches();
    this.resetRun();
  }

  private initDefaultPatches(): void {
    this.patches = {};
    for (const node of this.level.nodes) {
      if (node.patch) {
        const opt = node.patch.options[node.patch.initialIndex] ?? node.patch.options[0];
        this.patches[node.id] = opt.value;
      }
    }
  }

  public resetRun(): void {
    this.vars = {};
    for (const k of this.level.watchVars) {
      this.vars[k] = 0;
    }
    this.currentNodeId = 'start';
    this.previousNodeId = null;
    this.iteration = 0;
    this.stepCount = 0;
    this.status = 'ready';
    this.frozenNodeIds = [];
    this.lastAlert = null;
    this.bot = this.createInitialBot(this.level);
  }

  public getPatchValue(nodeId: string): string | undefined {
    return this.patches[nodeId];
  }

  public getPatchLabel(node: FlowNode): string {
    if (!node.patch) return '';
    const activeVal = this.patches[node.id];
    const opt = node.patch.options.find((o) => o.value === activeVal) ?? node.patch.options[0];
    return opt.label;
  }

  public cyclePatch(nodeId: string, explicitValue?: string): boolean {
    const node = this.level.nodes.find((n) => n.id === nodeId);
    if (!node || !node.patch) return false;
    const opts = node.patch.options;
    if (explicitValue !== undefined) {
      const match = opts.find((o) => o.value === explicitValue);
      if (!match) return false;
      this.patches[nodeId] = match.value;
    } else {
      const curIdx = opts.findIndex((o) => o.value === this.patches[nodeId]);
      const nextIdx = (curIdx + 1) % opts.length;
      this.patches[nodeId] = opts[nextIdx].value;
    }
    // Reset run state so the player can immediately trace the newly patched flowchart
    this.resetRun();
    return true;
  }

  public isTerminal(): boolean {
    return (
      this.status === 'victory' ||
      this.status === 'crashed' ||
      this.status === 'infinite_loop' ||
      this.status === 'short_stop' ||
      this.status === 'missing_cargo'
    );
  }

  private getNode(id: string): FlowNode | undefined {
    return this.level.nodes.find((n) => n.id === id);
  }

  private evalCompare(left: number, op: string, right: number): boolean {
    switch (op) {
      case '<':
        return left < right;
      case '<=':
        return left <= right;
      case '>':
        return left > right;
      case '>=':
        return left >= right;
      case '==':
        return left === right;
      case '!=':
        return left !== right;
      default:
        return left < right;
    }
  }

  public step(): StepEvent {
    const node = this.getNode(this.currentNodeId);
    if (!node || this.isTerminal()) {
      return {
        nodeId: this.currentNodeId,
        previousNodeId: this.previousNodeId,
        vars: { ...this.vars },
        changedVars: [],
        iteration: this.iteration,
        stepCount: this.stepCount,
        status: this.status,
        botAction: 'none',
        bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] },
        alertTitle: this.lastAlert?.title,
        alertMessage: this.lastAlert?.message,
        frozenNodeIds: this.frozenNodeIds.length > 0 ? [...this.frozenNodeIds] : undefined,
      };
    }

    const prevNodeId = this.currentNodeId;
    const changedVars: string[] = [];
    let branchTaken: 'true' | 'false' | undefined;
    let botAction: StepEvent['botAction'] = 'none';
    let alertTitle: string | undefined;
    let alertMessage: string | undefined;

    this.stepCount += 1;

    switch (node.op.kind) {
      case 'start':
        break;

      case 'init': {
        for (const [k, v] of Object.entries(node.op.vars)) {
          this.vars[k] = v;
          changedVars.push(k);
        }
        break;
      }

      case 'compare': {
        const leftVal = this.vars[node.op.leftVar] ?? 0;
        let opStr = node.op.defaultOp;
        let rightVal: number;

        // Patch can either override the operator ('<', '<=', '>', '==') or the numeric literal ('1', '2', '3')
        const patchVal = this.patches[node.id];
        if (patchVal !== undefined) {
          if (/^-?\d+$/.test(patchVal)) {
            rightVal = Number(patchVal);
          } else {
            opStr = patchVal;
            rightVal =
              typeof node.op.rightVarOrNum === 'string'
                ? this.vars[node.op.rightVarOrNum] ?? 0
                : node.op.rightVarOrNum;
          }
        } else {
          rightVal =
            typeof node.op.rightVarOrNum === 'string'
              ? this.vars[node.op.rightVarOrNum] ?? 0
              : node.op.rightVarOrNum;
        }

        const result = this.evalCompare(leftVal, opStr, rightVal);
        branchTaken = result ? 'true' : 'false';
        break;
      }

      case 'turn': {
        const action = (this.patches[node.id] as 'turnLeft' | 'turnRight' | 'straight') ?? node.op.defaultAction;
        const idx = DIR_ORDER.indexOf(this.bot.dir);
        if (action === 'turnRight') {
          this.bot.dir = DIR_ORDER[(idx + 1) % 4];
          botAction = 'turn';
        } else if (action === 'turnLeft') {
          this.bot.dir = DIR_ORDER[(idx + 3) % 4];
          botAction = 'turn';
        }
        break;
      }

      case 'move': {
        const count = node.op.steps ?? 1;
        const delta = DIR_DELTA[this.bot.dir];
        for (let s = 0; s < count; s++) {
          const nx = this.bot.x + delta.dx;
          const ny = this.bot.y + delta.dy;
          const outOfBounds = nx < 0 || ny < 0 || nx >= this.level.gridCols || ny >= this.level.gridRows;
          const tile = outOfBounds ? 'void' : this.level.tiles[ny][nx];

          if (outOfBounds || tile === 'void' || tile === 'wall' || tile === 'hazard') {
            // Clamp inside grid so the bot visually collides with the hazard tile
            if (!outOfBounds) {
              this.bot.x = nx;
              this.bot.y = ny;
            }
            this.status = 'crashed';
            botAction = 'crash';
            alertTitle = tile === 'hazard' ? 'HAZARD COLLISION!' : 'OFF-TRACK CRASH!';
            alertMessage =
              tile === 'hazard'
                ? `Bot overshot into the laser hazard at (${this.bot.x}, ${this.bot.y})! Check the Variable Watch and patch the bug.`
                : `Bot drove off the track at (${nx}, ${ny})! Inspect the branch or loop boundary.`;
            this.lastAlert = { title: alertTitle, message: alertMessage };
            this.frozenNodeIds = [node.id];
            this.previousNodeId = prevNodeId;
            return {
              nodeId: this.currentNodeId,
              previousNodeId: prevNodeId,
              vars: { ...this.vars },
              changedVars,
              iteration: this.iteration,
              stepCount: this.stepCount,
              botAction,
              status: this.status,
              alertTitle,
              alertMessage,
              frozenNodeIds: [...this.frozenNodeIds],
              bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] },
            };
          }

          this.bot.x = nx;
          this.bot.y = ny;
          botAction = 'move';
        }
        break;
      }

      case 'loadCargo': {
        const nextVal = (this.vars[node.op.varName] ?? 0) + node.op.delta;
        this.vars[node.op.varName] = nextVal;
        this.bot.cargo += node.op.delta;
        changedVars.push(node.op.varName);
        botAction = 'load';
        break;
      }

      case 'pickupCrate': {
        const key = `${this.bot.x},${this.bot.y}`;
        const hasCrate =
          this.level.crates?.some((c) => c.x === this.bot.x && c.y === this.bot.y) &&
          !this.bot.cratesCollected.includes(key);
        if (hasCrate) {
          this.bot.cratesCollected.push(key);
          this.bot.cargo += 1;
          this.vars[node.op.varName] = (this.vars[node.op.varName] ?? 0) + 1;
          changedVars.push(node.op.varName);
          botAction = 'pickup';
        }
        break;
      }

      case 'increment': {
        const patchVal = this.patches[node.id];
        const delta = patchVal !== undefined ? Number(patchVal) : node.op.defaultDelta;
        const prev = this.vars[node.op.varName] ?? 0;
        const next = prev + delta;
        this.vars[node.op.varName] = next;
        if (next !== prev) {
          changedVars.push(node.op.varName);
        }
        break;
      }

      case 'noop':
        break;

      case 'end': {
        const onPad = this.bot.x === this.level.padPos.x && this.bot.y === this.level.padPos.y;
        const reqCargo = this.level.requiredCargo ?? 0;
        if (!onPad) {
          this.status = 'short_stop';
          alertTitle = 'STOPPED SHORT OF PAD';
          alertMessage = `Bot halted at (${this.bot.x}, ${this.bot.y}) instead of the Delivery Pad (${this.level.padPos.x}, ${this.level.padPos.y}). Patch the loop boundary!`;
          this.lastAlert = { title: alertTitle, message: alertMessage };
        } else if (reqCargo > 0 && this.bot.cargo < reqCargo) {
          this.status = 'missing_cargo';
          alertTitle = 'MISSING CARGO';
          alertMessage = `Reached the pad with ${this.bot.cargo}/${reqCargo} cargo! Check the Variable Watch and patch the flowchart.`;
          this.lastAlert = { title: alertTitle, message: alertMessage };
        } else {
          this.status = 'victory';
          botAction = 'victory';
          alertTitle = 'DELIVERY COMPLETE!';
          alertMessage = `Route verified in ${this.stepCount} steps (${this.iteration} loop cycles). Great debugging!`;
          this.lastAlert = { title: alertTitle, message: alertMessage };
        }
        this.previousNodeId = prevNodeId;
        return {
          nodeId: this.currentNodeId,
          previousNodeId: prevNodeId,
          vars: { ...this.vars },
          changedVars,
          iteration: this.iteration,
          stepCount: this.stepCount,
          botAction,
          status: this.status,
          alertTitle,
          alertMessage,
          bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] },
        };
      }
    }

    // Find next edge
    const outgoing = this.level.edges.filter((e) => e.from === node.id);
    const chosenEdge = branchTaken
      ? outgoing.find((e) => e.branch === branchTaken) ?? outgoing[0]
      : outgoing[0];

    this.previousNodeId = prevNodeId;

    if (chosenEdge) {
      if (chosenEdge.isLoopBack) {
        this.iteration += 1;
        if (this.iteration >= this.level.maxIterations) {
          this.currentNodeId = chosenEdge.to;
          this.status = 'infinite_loop';
          this.frozenNodeIds =
            this.level.loopHighlightNodeIds.length > 0
              ? [...this.level.loopHighlightNodeIds]
              : [chosenEdge.to, node.id];
          alertTitle = 'INFINITE LOOP FROZEN!';
          alertMessage = `Loop repeated ${this.iteration} times without exiting! Inspect the red highlighted node and patch the counter or condition.`;
          this.lastAlert = { title: alertTitle, message: alertMessage };
          return {
            nodeId: this.currentNodeId,
            previousNodeId: prevNodeId,
            vars: { ...this.vars },
            changedVars,
            iteration: this.iteration,
            stepCount: this.stepCount,
            branchTaken,
            botAction: 'crash',
            status: this.status,
            alertTitle,
            alertMessage,
            frozenNodeIds: [...this.frozenNodeIds],
            bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] },
          };
        }
      }
      this.currentNodeId = chosenEdge.to;
    }

    return {
      nodeId: this.currentNodeId,
      previousNodeId: prevNodeId,
      vars: { ...this.vars },
      changedVars,
      iteration: this.iteration,
      stepCount: this.stepCount,
      branchTaken,
      botAction,
      status: this.status,
      bot: { ...this.bot, cratesCollected: [...this.bot.cratesCollected] },
    };
  }
}
