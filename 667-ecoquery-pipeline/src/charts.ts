import type { ChallengeChartConfig, DataRow } from './types';

const PALETTE = ['#06B6D4', '#10B981', '#F59E0B', '#8B5CF6', '#38BDF8', '#EC4899'];

export function renderInteractiveChart(
  container: HTMLElement,
  rows: DataRow[],
  config: ChallengeChartConfig
): void {
  const items = rows.map((row, idx) => ({
    label: String(row[config.labelColumn] ?? `Item ${idx + 1}`),
    value: Number(row[config.valueColumn] ?? 0),
    color: PALETTE[idx % PALETTE.length],
  }));

  const total = items.reduce((sum, item) => sum + item.value, 0) || 1;
  const maxVal = Math.max(...items.map((i) => i.value), 1);

  container.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'chart-header';
  header.innerHTML = `
    <div>
      <div class="chart-title">${config.title}</div>
      <div class="chart-subtitle">${config.subtitle}</div>
    </div>
    <div class="chart-active-readout" id="chart-readout">
      Select a segment to inspect
    </div>
  `;
  container.appendChild(header);

  const readoutEl = header.querySelector('#chart-readout') as HTMLElement;

  const setActiveReadout = (label: string, value: number, color: string) => {
    const pct = Math.round((value / total) * 1000) / 10;
    readoutEl.innerHTML = `<span class="readout-dot" style="background:${color}"></span><strong>${label}</strong>: ${value} ${config.unit} (${pct}%)`;
  };

  if (items.length > 0) {
    setActiveReadout(items[0].label, items[0].value, items[0].color);
  }

  if (config.type === 'bar') {
    const barWrap = document.createElement('div');
    barWrap.className = 'chart-bars';
    items.forEach((item, idx) => {
      const pctWidth = Math.max(8, Math.round((item.value / maxVal) * 100));
      const sharePct = Math.round((item.value / total) * 100);
      const rowEl = document.createElement('button');
      rowEl.type = 'button';
      rowEl.className = `chart-bar-row${idx === 0 ? ' is-active' : ''}`;
      rowEl.innerHTML = `
        <span class="chart-bar-label">${item.label}</span>
        <span class="chart-bar-track">
          <span class="chart-bar-fill" style="width:${pctWidth}%; background: linear-gradient(90deg, ${item.color}, ${item.color}cc); box-shadow: 0 0 12px ${item.color}55;"></span>
        </span>
        <span class="chart-bar-val">${item.value} <small>(${sharePct}%)</small></span>
      `;
      const activate = () => {
        barWrap.querySelectorAll('.chart-bar-row').forEach((el) => el.classList.remove('is-active'));
        rowEl.classList.add('is-active');
        setActiveReadout(item.label, item.value, item.color);
      };
      rowEl.addEventListener('mouseenter', activate);
      rowEl.addEventListener('click', activate);
      barWrap.appendChild(rowEl);
    });
    container.appendChild(barWrap);
  } else {
    // Interactive SVG Donut Chart
    const donutLayout = document.createElement('div');
    donutLayout.className = 'chart-donut-layout';

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 160 160');
    svg.setAttribute('class', 'chart-donut-svg');

    const cx = 80;
    const cy = 80;
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let cumulative = 0;

    const centerVal = document.createElementNS(svgNS, 'text');
    centerVal.setAttribute('x', '80');
    centerVal.setAttribute('y', '77');
    centerVal.setAttribute('text-anchor', 'middle');
    centerVal.setAttribute('class', 'donut-center-num');
    centerVal.textContent = String(total);

    const centerSub = document.createElementNS(svgNS, 'text');
    centerSub.setAttribute('x', '80');
    centerSub.setAttribute('y', '95');
    centerSub.setAttribute('text-anchor', 'middle');
    centerSub.setAttribute('class', 'donut-center-sub');
    centerSub.textContent = 'TOTAL';

    const legend = document.createElement('div');
    legend.className = 'chart-donut-legend';

    items.forEach((item, idx) => {
      const fraction = item.value / total;
      const dashLen = Math.max(4, fraction * circumference - 3);
      const dashOffset = -cumulative * circumference;
      cumulative += fraction;

      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('cx', String(cx));
      circle.setAttribute('cy', String(cy));
      circle.setAttribute('r', String(radius));
      circle.setAttribute('fill', 'none');
      circle.setAttribute('stroke', item.color);
      circle.setAttribute('stroke-width', idx === 0 ? '20' : '16');
      circle.setAttribute('stroke-dasharray', `${dashLen} ${circumference}`);
      circle.setAttribute('stroke-dashoffset', String(dashOffset));
      circle.setAttribute('transform', 'rotate(-90 80 80)');
      circle.setAttribute('class', 'donut-segment');

      const legendBtn = document.createElement('button');
      legendBtn.type = 'button';
      legendBtn.className = `donut-legend-item${idx === 0 ? ' is-active' : ''}`;
      const pct = Math.round(fraction * 100);
      legendBtn.innerHTML = `
        <span class="readout-dot" style="background:${item.color}"></span>
        <span class="donut-legend-name">${item.label}</span>
        <span class="donut-legend-val">${item.value} (${pct}%)</span>
      `;

      const activate = () => {
        svg.querySelectorAll('.donut-segment').forEach((s) => s.setAttribute('stroke-width', '16'));
        circle.setAttribute('stroke-width', '21');
        legend.querySelectorAll('.donut-legend-item').forEach((l) => l.classList.remove('is-active'));
        legendBtn.classList.add('is-active');
        centerVal.textContent = String(item.value);
        centerSub.textContent = item.label.toUpperCase().slice(0, 10);
        setActiveReadout(item.label, item.value, item.color);
      };

      circle.addEventListener('mouseenter', activate);
      circle.addEventListener('click', activate);
      legendBtn.addEventListener('mouseenter', activate);
      legendBtn.addEventListener('click', activate);

      svg.appendChild(circle);
      legend.appendChild(legendBtn);
    });

    svg.appendChild(centerVal);
    svg.appendChild(centerSub);
    donutLayout.appendChild(svg);
    donutLayout.appendChild(legend);
    container.appendChild(donutLayout);
  }

  const insight = document.createElement('div');
  insight.className = 'chart-insight';
  insight.textContent = config.insight;
  container.appendChild(insight);
}
