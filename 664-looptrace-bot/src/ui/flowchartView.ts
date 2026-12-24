import type { FlowEdge, FlowNode, LevelDef, RunStatus } from '../types';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {}
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export class FlowchartView {
  private container: HTMLElement;
  private svg: SVGSVGElement | null = null;
  private level: LevelDef | null = null;
  private nodeGroups: Map<string, SVGGElement> = new Map();
  private nodeTextEls: Map<string, SVGTextElement> = new Map();
  private patchBadgeEls: Map<string, SVGGElement> = new Map();
  private tokenGroup: SVGGElement | null = null;
  private onPatchClick: (nodeId: string) => void;

  constructor(container: HTMLElement, onPatchClick: (nodeId: string) => void) {
    this.container = container;
    this.onPatchClick = onPatchClick;
  }

  public render(
    level: LevelDef,
    patches: Record<string, string>,
    activeNodeId: string,
    frozenNodeIds: string[],
    status: RunStatus
  ): void {
    this.level = level;
    this.container.innerHTML = '';
    this.nodeGroups.clear();
    this.nodeTextEls.clear();
    this.patchBadgeEls.clear();

    const { width, height } = level.viewBox;
    const svg = svgEl('svg', {
      viewBox: `0 0 ${width} ${height}`,
      preserveAspectRatio: 'xMidYMid meet',
      class: 'flowchart-svg',
      role: 'img',
      'aria-label': `Flowchart for ${level.title}`,
    });

    // Defs: arrow markers + glow filters
    const defs = svgEl('defs');
    defs.appendChild(this.makeArrowMarker('arrow-default', '#38bdf8'));
    defs.appendChild(this.makeArrowMarker('arrow-true', '#4ade80'));
    defs.appendChild(this.makeArrowMarker('arrow-false', '#f59e0b'));
    defs.appendChild(this.makeArrowMarker('arrow-loop', '#818cf8'));
    defs.appendChild(this.makeArrowMarker('arrow-error', '#ef4444'));

    const glow = svgEl('filter', { id: 'token-glow', x: '-60%', y: '-60%', width: '220%', height: '220%' });
    const blur = svgEl('feGaussianBlur', { stdDeviation: '4', result: 'blur' });
    const merge = svgEl('feMerge');
    merge.appendChild(svgEl('feMergeNode', { in: 'blur' }));
    merge.appendChild(svgEl('feMergeNode', { in: 'SourceGraphic' }));
    glow.appendChild(blur);
    glow.appendChild(merge);
    defs.appendChild(glow);
    svg.appendChild(defs);

    // 1. Edges layer
    const edgesLayer = svgEl('g', { class: 'fc-edges' });
    for (const edge of level.edges) {
      this.drawEdge(edgesLayer, level, edge, frozenNodeIds, status);
    }
    svg.appendChild(edgesLayer);

    // 2. Nodes layer
    const nodesLayer = svgEl('g', { class: 'fc-nodes' });
    for (const node of level.nodes) {
      this.drawNode(nodesLayer, node, patches);
    }
    svg.appendChild(nodesLayer);

    // 3. Glowing execution token layer
    const token = svgEl('g', { class: 'fc-token', filter: 'url(#token-glow)' });
    token.appendChild(
      svgEl('circle', {
        r: 9,
        fill: '#38bdf8',
        stroke: '#e0f2fe',
        'stroke-width': 2.5,
        class: 'fc-token-core',
      })
    );
    token.appendChild(
      svgEl('circle', {
        r: 15,
        fill: 'none',
        stroke: '#38bdf8',
        'stroke-width': 2,
        opacity: 0.65,
        class: 'fc-token-ring',
      })
    );
    svg.appendChild(token);
    this.tokenGroup = token;

    this.svg = svg;
    this.container.appendChild(svg);
    this.updateState(activeNodeId, patches, frozenNodeIds, status);
  }

  private makeArrowMarker(id: string, color: string): SVGMarkerElement {
    const marker = svgEl('marker', {
      id,
      viewBox: '0 0 10 10',
      refX: 8.5,
      refY: 5,
      markerWidth: 6.5,
      markerHeight: 6.5,
      orient: 'auto-start-reverse',
    });
    marker.appendChild(svgEl('path', { d: 'M 0 1.2 L 9 5 L 0 8.8 z', fill: color }));
    return marker;
  }

  private getNodeBounds(node: FlowNode, patches?: Record<string, string>): { hw: number; hh: number } {
    switch (node.type) {
      case 'start':
      case 'end':
        return { hw: 58, hh: 19 };
      case 'decision':
        return { hw: 92, hh: 38 };
      case 'process':
      default: {
        const text = patches ? this.formatNodeLabel(node, patches) : node.label;
        const hw = Math.max(92, Math.ceil(text.length * 4.5) + 18);
        return { hw, hh: 24 };
      }
    }
  }

  private drawEdge(
    layer: SVGGElement,
    level: LevelDef,
    edge: FlowEdge,
    frozenNodeIds: string[],
    status: RunStatus
  ): void {
    const fromNode = level.nodes.find((n) => n.id === edge.from);
    const toNode = level.nodes.find((n) => n.id === edge.to);
    if (!fromNode || !toNode) return;

    const isErrorLoop =
      status === 'infinite_loop' &&
      edge.isLoopBack &&
      (frozenNodeIds.includes(edge.from) || frozenNodeIds.includes(edge.to));

    let stroke = '#38bdf8';
    let markerId = 'arrow-default';
    if (isErrorLoop) {
      stroke = '#ef4444';
      markerId = 'arrow-error';
    } else if (edge.isLoopBack) {
      stroke = '#818cf8';
      markerId = 'arrow-loop';
    } else if (edge.branch === 'true') {
      stroke = '#4ade80';
      markerId = 'arrow-true';
    } else if (edge.branch === 'false') {
      stroke = '#f59e0b';
      markerId = 'arrow-false';
    }

    let pathD: string;
    if (edge.points && edge.points.length >= 2) {
      pathD = edge.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
    } else {
      const fb = this.getNodeBounds(fromNode);
      const tb = this.getNodeBounds(toNode);
      const dx = toNode.x - fromNode.x;
      const dy = toNode.y - fromNode.y;
      let x1 = fromNode.x;
      let y1 = fromNode.y;
      let x2 = toNode.x;
      let y2 = toNode.y;

      if (Math.abs(dx) > Math.abs(dy)) {
        x1 += Math.sign(dx) * fb.hw;
        x2 -= Math.sign(dx) * (tb.hw + 4);
      } else {
        y1 += Math.sign(dy) * fb.hh;
        y2 -= Math.sign(dy) * (tb.hh + 4);
      }
      pathD = `M ${x1} ${y1} L ${x2} ${y2}`;
    }

    const path = svgEl('path', {
      d: pathD,
      fill: 'none',
      stroke,
      'stroke-width': edge.isLoopBack ? 2.6 : 2.2,
      'stroke-dasharray': edge.isLoopBack ? '7 4' : 'none',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'marker-end': `url(#${markerId})`,
      class: edge.isLoopBack ? 'fc-edge fc-edge-loop' : 'fc-edge',
    });
    layer.appendChild(path);

    if (edge.branch) {
      const lx = edge.labelPos ? edge.labelPos[0] : (fromNode.x + toNode.x) / 2 + 14;
      const ly = edge.labelPos ? edge.labelPos[1] : (fromNode.y + toNode.y) / 2;
      const pill = svgEl('rect', {
        x: lx - 22,
        y: ly - 9,
        width: 44,
        height: 17,
        rx: 4,
        fill: edge.branch === 'true' ? '#052e16' : '#451a03',
        stroke: edge.branch === 'true' ? '#4ade80' : '#f59e0b',
        'stroke-width': 1.2,
      });
      const txt = svgEl('text', {
        x: lx,
        y: ly + 3,
        'text-anchor': 'middle',
        fill: edge.branch === 'true' ? '#86efac' : '#fde68a',
        class: 'fc-branch-label',
      });
      txt.textContent = edge.branch === 'true' ? 'TRUE' : 'FALSE';
      layer.appendChild(pill);
      layer.appendChild(txt);
    }

    if (edge.isLoopBack && edge.points && edge.points.length >= 2) {
      const midY = (edge.points[1][1] + edge.points[2][1]) / 2;
      const lx = edge.points[1][0] - 12;
      const loopTag = svgEl('text', {
        x: lx,
        y: midY,
        'text-anchor': 'middle',
        fill: isErrorLoop ? '#fca5a5' : '#a5b4fc',
        transform: `rotate(-90 ${lx} ${midY})`,
        class: 'fc-loop-label',
      });
      loopTag.textContent = 'LOOP';
      layer.appendChild(loopTag);
    }
  }

  private drawNode(layer: SVGGElement, node: FlowNode, patches: Record<string, string>): void {
    const g = svgEl('g', {
      class: `fc-node fc-node-${node.type}${node.patch ? ' fc-patchable' : ''}`,
      transform: `translate(${node.x}, ${node.y})`,
      'data-node-id': node.id,
    });

    const { hw, hh } = this.getNodeBounds(node, patches);

    if (node.type === 'start' || node.type === 'end') {
      g.appendChild(
        svgEl('rect', {
          x: -hw,
          y: -hh,
          width: hw * 2,
          height: hh * 2,
          rx: hh,
          class: 'fc-shape',
        })
      );
    } else if (node.type === 'decision') {
      g.appendChild(
        svgEl('polygon', {
          points: `0,${-hh} ${hw},0 0,${hh} ${-hw},0`,
          class: 'fc-shape',
        })
      );
    } else {
      g.appendChild(
        svgEl('rect', {
          x: -hw,
          y: -hh,
          width: hw * 2,
          height: hh * 2,
          rx: 7,
          class: 'fc-shape',
        })
      );
    }

    const labelText = this.formatNodeLabel(node, patches);
    const txt = svgEl('text', {
      x: 0,
      y: node.sublabel ? -2 : 4,
      'text-anchor': 'middle',
      class: 'fc-node-label',
    });
    txt.textContent = labelText;
    g.appendChild(txt);
    this.nodeTextEls.set(node.id, txt);

    if (node.sublabel) {
      const sub = svgEl('text', {
        x: 0,
        y: 14,
        'text-anchor': 'middle',
        class: 'fc-node-sublabel',
      });
      sub.textContent = node.sublabel;
      g.appendChild(sub);
    }

    if (node.patch) {
      // Interactive "PATCH" pill tag on top-right corner of patchable node
      const badge = svgEl('g', {
        class: 'fc-patch-badge',
        transform: `translate(${hw - 12}, ${-hh - 4})`,
      });
      badge.appendChild(
        svgEl('rect', {
          x: -26,
          y: -9,
          width: 52,
          height: 18,
          rx: 9,
          fill: '#f59e0b',
          stroke: '#fef3c7',
          'stroke-width': 1.2,
        })
      );
      const bTxt = svgEl('text', {
        x: 0,
        y: 3.5,
        'text-anchor': 'middle',
        fill: '#0f172a',
        class: 'fc-patch-badge-text',
      });
      bTxt.textContent = 'PATCH';
      badge.appendChild(bTxt);
      g.appendChild(badge);
      this.patchBadgeEls.set(node.id, badge);

      g.style.cursor = 'pointer';
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', `Patch node ${labelText}`);

      const triggerPatch = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.onPatchClick(node.id);
      };
      g.addEventListener('click', triggerPatch);
      g.addEventListener('keydown', (ev: KeyboardEvent) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          triggerPatch(ev);
        }
      });
    }

    layer.appendChild(g);
    this.nodeGroups.set(node.id, g);
  }

  private formatNodeLabel(node: FlowNode, patches: Record<string, string>): string {
    if (!node.patch) return node.label;
    const activeVal = patches[node.id];
    const opt = node.patch.options.find((o) => o.value === activeVal) ?? node.patch.options[0];
    return node.label.replace('{patch}', `[ ${opt.label} ]`);
  }

  public updateState(
    activeNodeId: string,
    patches: Record<string, string>,
    frozenNodeIds: string[],
    status: RunStatus
  ): void {
    if (!this.level) return;

    for (const node of this.level.nodes) {
      const g = this.nodeGroups.get(node.id);
      if (!g) continue;
      const isActive = node.id === activeNodeId;
      const isFrozen = frozenNodeIds.includes(node.id);

      g.classList.toggle('is-active', isActive && !isFrozen);
      g.classList.toggle('is-frozen', isFrozen);
      g.classList.toggle('is-victory', status === 'victory' && node.type === 'end');

      const txt = this.nodeTextEls.get(node.id);
      if (txt && node.patch) {
        txt.textContent = this.formatNodeLabel(node, patches);
      }
    }

    // Move glowing execution token to top-left corner of active node
    if (this.tokenGroup) {
      const activeNode = this.level.nodes.find((n) => n.id === activeNodeId);
      if (activeNode) {
        const { hw, hh } = this.getNodeBounds(activeNode);
        const tx = activeNode.x - hw + 8;
        const ty = activeNode.type === 'decision' ? activeNode.y : activeNode.y - hh + 6;
        this.tokenGroup.setAttribute('transform', `translate(${tx}, ${ty})`);
        const isError = status === 'infinite_loop' || status === 'crashed';
        const isWin = status === 'victory';
        this.tokenGroup.classList.toggle('is-error', isError);
        this.tokenGroup.classList.toggle('is-victory', isWin);
      }
    }

    // Re-color loopback edges if infinite loop triggered
    if (this.svg) {
      this.svg.classList.toggle('is-frozen-loop', status === 'infinite_loop');
    }
  }
}
