import type {
  CircleTheoremDiagram,
  CoordCircleDiagram,
  ParallelLinesDiagram,
  Point2D,
  Puzzle,
  PuzzleCategory,
  RightTriangleDiagram,
  TargetNode,
} from './types';

// --- Utility helpers ---

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function buildChoices(correct: string, distractors: string[]): string[] {
  const unique = new Set<string>([correct]);
  for (const d of distractors) {
    if (d !== correct && unique.size < 4) {
      unique.add(d);
    }
  }
  return shuffle(Array.from(unique));
}

function midPoint(a: Point2D, b: Point2D, offset = 0): Point2D {
  const mx = (a.x + b.x) * 0.5;
  const my = (a.y + b.y) * 0.5;
  if (offset === 0) return { x: mx, y: my };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  // Outward perpendicular
  return { x: mx - (dy / len) * offset, y: my + (dx / len) * offset };
}

let puzzleCounter = 0;
function nextId(prefix: string): string {
  puzzleCounter += 1;
  return `${prefix}_${puzzleCounter}`;
}

// --- 1. Special Right Triangles (30-60-90 & 45-45-90) ---

function createSpecialRightPuzzle(): Puzzle {
  const variant = Math.floor(Math.random() * 3);

  if (variant === 0) {
    // 30-60-90 chained: Given hypotenuse 2k -> Step 1: short leg (k), Step 2: long leg (k√3)
    const k = pick([3, 4, 5, 6, 7, 8]);
    const hyp = k * 2;
    const A: Point2D = { x: -0.52, y: 0.48 }; // right angle
    const B: Point2D = { x: 0.58, y: 0.48 }; // 30 deg
    const C: Point2D = { x: -0.52, y: -0.22 }; // 60 deg

    const shortPos = midPoint(C, A, 0.14);
    const longPos = midPoint(A, B, 0.14);

    const n1: TargetNode = {
      id: 'n1',
      x: shortPos.x,
      y: shortPos.y,
      prompt: 'Short leg opposite 30°',
      answer: `${k}`,
      choices: buildChoices(`${k}`, [`${k}√2`, `${k}√3`, `${hyp - 2}`, `${k + 2}`]),
      theorem: '30-60-90: SHORT = ½ HYP',
      solved: false,
      solveAnim: 0,
      unlockAnim: 1,
    };

    const n2: TargetNode = {
      id: 'n2',
      x: longPos.x,
      y: longPos.y,
      prompt: 'Long leg opposite 60°',
      answer: `${k}√3`,
      choices: buildChoices(`${k}√3`, [`${k}√2`, `${hyp}√3`, `${k * 2 - 1}`, `${k + 3}`]),
      theorem: '30-60-90: LONG = SHORT·√3',
      requires: 'n1',
      solved: false,
      solveAnim: 0,
      unlockAnim: 0,
    };

    const diagram: RightTriangleDiagram = {
      kind: 'right_triangle',
      A,
      B,
      C,
      sideLabels: [
        { from: B, to: C, text: `${hyp}`, offset: -0.11 },
        { from: C, to: A, text: `${k}`, offset: 0.14, nodeId: 'n1' },
        { from: A, to: B, text: `${k}√3`, offset: 0.14, nodeId: 'n2' },
      ],
      angleArcs: [
        { vertex: A, p1: B, p2: C, label: '90°', isRight: true },
        { vertex: B, p1: C, p2: A, label: '30°' },
        { vertex: C, p1: A, p2: B, label: '60°' },
      ],
    };

    return {
      id: nextId('sr30'),
      category: 'special_right',
      categoryLabel: 'SPECIAL RIGHT Δ',
      title: '30-60-90 Ratio Chain',
      diagram,
      nodes: [n1, n2],
    };
  }

  if (variant === 1) {
    // 45-45-90 chained: Given leg k -> Step 1: missing acute angle (45°), Step 2: hypotenuse (k√2)
    const k = pick([4, 5, 6, 7, 8, 9, 10]);
    const A: Point2D = { x: -0.44, y: 0.46 };
    const B: Point2D = { x: 0.46, y: 0.46 };
    const C: Point2D = { x: -0.44, y: -0.44 };

    const hypPos = midPoint(B, C, 0.14);
    const angleCPos: Point2D = { x: C.x + 0.15, y: C.y + 0.25 };

    const n1: TargetNode = {
      id: 'n1',
      x: angleCPos.x,
      y: angleCPos.y,
      prompt: 'Isosceles right angle',
      answer: '45°',
      choices: buildChoices('45°', ['30°', '60°', '50°']),
      theorem: 'ISOSCELES RIGHT → 45°-45°-90°',
      solved: false,
      solveAnim: 0,
      unlockAnim: 1,
    };

    const n2: TargetNode = {
      id: 'n2',
      x: hypPos.x,
      y: hypPos.y,
      prompt: 'Hypotenuse of 45-45-90 Δ',
      answer: `${k}√2`,
      choices: buildChoices(`${k}√2`, [`${k}√3`, `${k * 2}`, `${k + 2}√2`]),
      theorem: '45-45-90: HYP = LEG·√2',
      requires: 'n1',
      solved: false,
      solveAnim: 0,
      unlockAnim: 0,
    };

    const diagram: RightTriangleDiagram = {
      kind: 'right_triangle',
      A,
      B,
      C,
      sideLabels: [
        { from: A, to: B, text: `${k}`, offset: 0.13 },
        { from: C, to: A, text: `${k}`, offset: 0.13 },
        { from: B, to: C, text: `${k}√2`, offset: 0.14, nodeId: 'n2' },
      ],
      angleArcs: [
        { vertex: A, p1: B, p2: C, label: '90°', isRight: true },
        { vertex: C, p1: A, p2: B, label: '45°', nodeId: 'n1' },
      ],
      ticks: [
        { from: A, to: B, count: 1 },
        { from: C, to: A, count: 1 },
      ],
    };

    return {
      id: nextId('sr45'),
      category: 'special_right',
      categoryLabel: 'SPECIAL RIGHT Δ',
      title: '45-45-90 Isosceles Truss',
      diagram,
      nodes: [n1, n2],
    };
  }

  // Variant 2: 30-60-90 given long leg k√3 -> solve short leg k, then hypotenuse 2k
  const k = pick([3, 4, 5, 6, 8]);
  const A: Point2D = { x: -0.52, y: 0.48 };
  const B: Point2D = { x: 0.56, y: 0.48 };
  const C: Point2D = { x: -0.52, y: -0.2 };

  const shortPos = midPoint(C, A, 0.14);
  const hypPos = midPoint(B, C, 0.14);

  const n1: TargetNode = {
    id: 'n1',
    x: shortPos.x,
    y: shortPos.y,
    prompt: 'Short leg opposite 30°',
    answer: `${k}`,
    choices: buildChoices(`${k}`, [`${k * 2}`, `${k}√2`, `${k + 2}`]),
    theorem: '30-60-90: SHORT = LONG ÷ √3',
    solved: false,
    solveAnim: 0,
    unlockAnim: 1,
  };

  const n2: TargetNode = {
    id: 'n2',
    x: hypPos.x,
    y: hypPos.y,
    prompt: 'Hypotenuse (2 × short leg)',
    answer: `${k * 2}`,
    choices: buildChoices(`${k * 2}`, [`${k * 2}√3`, `${k * 3}`, `${k * 2 + 2}`]),
    theorem: '30-60-90: HYP = 2·SHORT',
    requires: 'n1',
    solved: false,
    solveAnim: 0,
    unlockAnim: 0,
  };

  const diagram: RightTriangleDiagram = {
    kind: 'right_triangle',
    A,
    B,
    C,
    sideLabels: [
      { from: A, to: B, text: `${k}√3`, offset: 0.13 },
      { from: C, to: A, text: `${k}`, offset: 0.14, nodeId: 'n1' },
      { from: B, to: C, text: `${k * 2}`, offset: 0.14, nodeId: 'n2' },
    ],
    angleArcs: [
      { vertex: A, p1: B, p2: C, label: '90°', isRight: true },
      { vertex: B, p1: C, p2: A, label: '30°' },
    ],
  };

  return {
    id: nextId('sr30r'),
    category: 'special_right',
    categoryLabel: 'SPECIAL RIGHT Δ',
    title: '30-60-90 Reverse Unlock',
    diagram,
    nodes: [n1, n2],
  };
}

// --- 2. Pythagorean Triples (including scaled & chained double-triangle trusses) ---

function createPythagoreanPuzzle(): Puzzle {
  const isChained = Math.random() < 0.55;

  if (isChained) {
    // Shared-leg chained truss: Left Δ is 3-4-5 (legs 3, 4 -> shared hyp 5),
    // Right Δ uses that 5 as a leg with 12 -> hyp 13! (Or scaled x2: 6-8-10 -> 10-24-26)
    const scale = pick([1, 2]);
    const a1 = 3 * scale;
    const b1 = 4 * scale;
    const shared = 5 * scale;
    const b2 = 12 * scale;
    const c2 = 13 * scale;

    const A: Point2D = { x: -0.68, y: 0.44 }; // right angle 1
    const B: Point2D = { x: -0.05, y: 0.44 }; // bottom middle
    const C: Point2D = { x: -0.68, y: -0.18 }; // top left
    const D: Point2D = { x: 0.68, y: -0.34 }; // outer right vertex (right angle at B or C)

    // Let's place right angle 1 at A(-0.66, 0.45), legs AB=b1, AC=a1, hyp BC=shared
    // Second right triangle shares BC as leg, with right angle at C, leg CD=b2, hyp BD=c2
    const pA: Point2D = { x: -0.66, y: 0.46 };
    const pB: Point2D = { x: -0.06, y: 0.46 };
    const pC: Point2D = { x: -0.66, y: -0.04 };
    // Perpendicular to BC from C: BC = (0.60, 0.50), perp = (0.50, -0.60)
    const pD: Point2D = { x: 0.24, y: -0.46 };

    const sharedPos = midPoint(pB, pC, -0.11);
    const outerHypPos = midPoint(pB, pD, 0.13);

    const n1: TargetNode = {
      id: 'n1',
      x: sharedPos.x,
      y: sharedPos.y,
      prompt: 'Shared hypotenuse (3-4-5)',
      answer: `${shared}`,
      choices: buildChoices(`${shared}`, [
        `${shared + 1}`,
        `${shared + 2}`,
        `${b1 + a1}`,
        `${shared - 1}`,
      ]),
      theorem: scale === 1 ? '3-4-5 TRIPLE' : '6-8-10 SCALED TRIPLE',
      solved: false,
      solveAnim: 0,
      unlockAnim: 1,
    };

    const n2: TargetNode = {
      id: 'n2',
      x: outerHypPos.x,
      y: outerHypPos.y,
      prompt: 'Outer truss hypotenuse',
      answer: `${c2}`,
      choices: buildChoices(`${c2}`, [
        `${c2 + 2}`,
        `${c2 - 1}`,
        `${b2 + shared}`,
        `${c2 + 4}`,
      ]),
      theorem: scale === 1 ? '5-12-13 TRIPLE' : '10-24-26 SCALED TRIPLE',
      requires: 'n1',
      solved: false,
      solveAnim: 0,
      unlockAnim: 0,
    };

    const diagram: RightTriangleDiagram = {
      kind: 'right_triangle',
      A: pA,
      B: pB,
      C: pC,
      D: pD,
      secondRightAt: 'C',
      sideLabels: [
        { from: pC, to: pA, text: `${a1}`, offset: 0.12 },
        { from: pA, to: pB, text: `${b1}`, offset: 0.12 },
        { from: pB, to: pC, text: `${shared}`, offset: -0.11, nodeId: 'n1' },
        { from: pC, to: pD, text: `${b2}`, offset: -0.11 },
        { from: pB, to: pD, text: `${c2}`, offset: 0.13, nodeId: 'n2' },
      ],
      angleArcs: [
        { vertex: pA, p1: pB, p2: pC, label: '90°', isRight: true },
        { vertex: pC, p1: pB, p2: pD, label: '90°', isRight: true },
      ],
    };

    return {
      id: nextId('pyth_chain'),
      category: 'pythagorean',
      categoryLabel: 'PYTHAGOREAN TRIPLE',
      title: 'Chained Truss Triples',
      diagram,
      nodes: [n1, n2],
    };
  }

  // Single rapid-recognition Pythagorean triple (including scaled multiples & missing leg)
  const triples: Array<[number, number, number, string]> = [
    [3, 4, 5, '3-4-5 TRIPLE'],
    [6, 8, 10, '3-4-5 ×2 TRIPLE'],
    [9, 12, 15, '3-4-5 ×3 TRIPLE'],
    [15, 20, 25, '3-4-5 ×5 TRIPLE'],
    [5, 12, 13, '5-12-13 TRIPLE'],
    [10, 24, 26, '5-12-13 ×2 TRIPLE'],
    [8, 15, 17, '8-15-17 TRIPLE'],
    [7, 24, 25, '7-24-25 TRIPLE'],
  ];
  const [a, b, c, tag] = pick(triples);
  const askHyp = Math.random() < 0.5;

  const A: Point2D = { x: -0.5, y: 0.46 };
  const B: Point2D = { x: 0.56, y: 0.46 };
  const C: Point2D = { x: -0.5, y: -0.34 };

  const targetVal = askHyp ? c : b;
  const targetPos = askHyp ? midPoint(B, C, 0.14) : midPoint(A, B, 0.13);

  const n1: TargetNode = {
    id: 'n1',
    x: targetPos.x,
    y: targetPos.y,
    prompt: askHyp ? 'Missing hypotenuse' : 'Missing base leg',
    answer: `${targetVal}`,
    choices: buildChoices(`${targetVal}`, [
      `${targetVal + 1}`,
      `${targetVal - 2}`,
      `${targetVal + 2}`,
      `${Math.max(2, targetVal - 1)}`,
    ]),
    theorem: tag,
    solved: false,
    solveAnim: 0,
    unlockAnim: 1,
  };

  const diagram: RightTriangleDiagram = {
    kind: 'right_triangle',
    A,
    B,
    C,
    sideLabels: [
      { from: C, to: A, text: `${a}`, offset: 0.13 },
      {
        from: A,
        to: B,
        text: `${b}`,
        offset: 0.13,
        nodeId: askHyp ? undefined : 'n1',
      },
      {
        from: B,
        to: C,
        text: `${c}`,
        offset: 0.14,
        nodeId: askHyp ? 'n1' : undefined,
      },
    ],
    angleArcs: [{ vertex: A, p1: B, p2: C, label: '90°', isRight: true }],
  };

  return {
    id: nextId('pyth'),
    category: 'pythagorean',
    categoryLabel: 'PYTHAGOREAN TRIPLE',
    title: 'Instant Triple Recognition',
    diagram,
    nodes: [n1],
  };
}

// --- 3. Parallel-Line Angles (Chained alternate interior / corresponding / supplementary) ---

function createParallelLinesPuzzle(): Puzzle {
  const acute = pick([38, 42, 48, 52, 56, 62, 65, 68, 72, 74]);
  const obtuse = 180 - acute;

  const yTop = -0.32;
  const yBot = 0.34;
  // Transversal angled nicely from top-right to bottom-left
  const topInt: Point2D = { x: 0.18, y: yTop };
  const botInt: Point2D = { x: -0.18, y: yBot };
  const transAngle = Math.atan2(botInt.y - topInt.y, botInt.x - topInt.x); // ~ 118 deg (2.06 rad)
  // Upper-right of topInt is acute-ish visually; let's compute exact canvas angles:
  // Rightward horizontal = 0 rad, Leftward horizontal = PI rad
  // Transversal going down-left from topInt has angle = transAngle (~ 2.06 rad)
  // Transversal going up-right from topInt has angle = transAngle - PI (~ -1.08 rad)

  const variant = Math.floor(Math.random() * 2);

  if (variant === 0) {
    // Given top-right exterior acute angle ->
    // Step 1: Corresponding angle (botInt, upper-right) = acute
    // Step 2: Supplementary linear pair (botInt, upper-left) = obtuse
    const n1Pos: Point2D = { x: botInt.x + 0.22, y: botInt.y - 0.15 };
    const n2Pos: Point2D = { x: botInt.x - 0.24, y: botInt.y - 0.15 };

    const n1: TargetNode = {
      id: 'n1',
      x: n1Pos.x,
      y: n1Pos.y,
      prompt: 'Corresponding angle',
      answer: `${acute}°`,
      choices: buildChoices(`${acute}°`, [`${obtuse}°`, `${90 - acute}°`, `${acute + 10}°`]),
      theorem: 'CORRESPONDING ∠ ARE EQUAL',
      solved: false,
      solveAnim: 0,
      unlockAnim: 1,
    };

    const n2: TargetNode = {
      id: 'n2',
      x: n2Pos.x,
      y: n2Pos.y,
      prompt: 'Linear-pair supplement',
      answer: `${obtuse}°`,
      choices: buildChoices(`${obtuse}°`, [`${acute}°`, `${obtuse - 10}°`, `${180 - obtuse + 20}°`]),
      theorem: 'LINEAR PAIR = 180°',
      requires: 'n1',
      solved: false,
      solveAnim: 0,
      unlockAnim: 0,
    };

    const diagram: ParallelLinesDiagram = {
      kind: 'parallel_lines',
      yTop,
      yBot,
      topInt,
      botInt,
      angles: [
        {
          center: topInt,
          startRad: transAngle - Math.PI,
          endRad: 0,
          label: `${acute}°`,
          color: 'white',
        },
        {
          center: botInt,
          startRad: transAngle - Math.PI,
          endRad: 0,
          label: `${acute}°`,
          color: 'cyan',
          nodeId: 'n1',
        },
        {
          center: botInt,
          startRad: -Math.PI,
          endRad: transAngle - Math.PI,
          label: `${obtuse}°`,
          color: 'amber',
          nodeId: 'n2',
        },
      ],
    };

    return {
      id: nextId('par_corr'),
      category: 'parallel_lines',
      categoryLabel: 'PARALLEL LINES',
      title: 'Transversal Angle Chain',
      diagram,
      nodes: [n1, n2],
    };
  }

  // Variant 1: Given top-left interior acute? Let's give top-bottom-left interior angle (between PI and transAngle -> acute!)
  // Wait: from topInt, leftward is PI (3.14), down-left is transAngle (~2.06), so between transAngle and PI is acute!
  // Alternate interior angle is at botInt between transAngle - PI (~ -1.08) and 0 (rightward) -> acute!
  // Co-interior / supplementary is at botInt between -PI and transAngle - PI -> obtuse!
  const n1Pos: Point2D = { x: botInt.x + 0.22, y: botInt.y - 0.15 };
  const n2Pos: Point2D = { x: topInt.x + 0.24, y: topInt.y + 0.15 };

  const n1: TargetNode = {
    id: 'n1',
    x: n1Pos.x,
    y: n1Pos.y,
    prompt: 'Alternate interior angle',
    answer: `${acute}°`,
    choices: buildChoices(`${acute}°`, [`${obtuse}°`, `${90 - acute}°`, `${acute + 12}°`]),
    theorem: 'ALT INTERIOR ∠ ARE EQUAL',
    solved: false,
    solveAnim: 0,
    unlockAnim: 1,
  };

  const n2: TargetNode = {
    id: 'n2',
    x: n2Pos.x,
    y: n2Pos.y,
    prompt: 'Same-side interior angle',
    answer: `${obtuse}°`,
    choices: buildChoices(`${obtuse}°`, [`${acute}°`, `${obtuse + 10}°`, `${obtuse - 12}°`]),
    theorem: 'CO-INTERIOR ∠ SUM TO 180°',
    requires: 'n1',
    solved: false,
    solveAnim: 0,
    unlockAnim: 0,
  };

  const diagram: ParallelLinesDiagram = {
    kind: 'parallel_lines',
    yTop,
    yBot,
    topInt,
    botInt,
    angles: [
      {
        center: topInt,
        startRad: transAngle,
        endRad: Math.PI,
        label: `${acute}°`,
        color: 'white',
      },
      {
        center: botInt,
        startRad: transAngle - Math.PI,
        endRad: 0,
        label: `${acute}°`,
        color: 'cyan',
        nodeId: 'n1',
      },
      {
        center: topInt,
        startRad: 0,
        endRad: transAngle,
        label: `${obtuse}°`,
        color: 'amber',
        nodeId: 'n2',
      },
    ],
  };

  return {
    id: nextId('par_alt'),
    category: 'parallel_lines',
    categoryLabel: 'PARALLEL LINES',
    title: 'Alternate Interior Chain',
    diagram,
    nodes: [n1, n2],
  };
}

// --- 4. Circle Theorems & Arc/Sector Ratios ---

function createCircleTheoremPuzzle(): Puzzle {
  const variant = Math.floor(Math.random() * 3);
  const center: Point2D = { x: 0, y: 0.03 };
  const radius = 0.62;

  if (variant === 0) {
    // Inscribed Angle = 1/2 Central Angle
    const inscribed = pick([32, 36, 40, 44, 48, 52, 55, 58, 64]);
    const central = inscribed * 2;
    const askInscribed = Math.random() < 0.65;

    const pA = 0.32; // bottom-right
    const pB = Math.PI - 0.32; // bottom-left
    const pC = -Math.PI / 2 - 0.18; // top-leftish

    const cPt = {
      x: center.x + Math.cos(pC) * radius,
      y: center.y + Math.sin(pC) * radius,
    };

    const nodePos = askInscribed
      ? { x: cPt.x + 0.06, y: cPt.y + 0.24 }
      : { x: center.x, y: center.y + 0.2 };

    const answer = askInscribed ? `${inscribed}°` : `${central}°`;
    const distractors = askInscribed
      ? [`${central}°`, `${inscribed + 10}°`, `${90 - inscribed}°`, `${inscribed - 8}°`]
      : [`${inscribed}°`, `${central + 20}°`, `${180 - inscribed}°`, `${central - 10}°`];

    const n1: TargetNode = {
      id: 'n1',
      x: nodePos.x,
      y: nodePos.y,
      prompt: askInscribed ? 'Inscribed angle (½ central)' : 'Central angle (2 × inscribed)',
      answer,
      choices: buildChoices(answer, distractors),
      theorem: askInscribed ? 'INSCRIBED ∠ = ½ CENTRAL ∠' : 'CENTRAL ∠ = 2 × INSCRIBED ∠',
      solved: false,
      solveAnim: 0,
      unlockAnim: 1,
    };

    const diagram: CircleTheoremDiagram = {
      kind: 'circle_theorem',
      center,
      radius,
      points: { A: pA, B: pB, C: pC },
      segments: [
        { from: 'O', to: 'A', dashed: true },
        { from: 'O', to: 'B', dashed: true },
        { from: 'C', to: 'A' },
        { from: 'C', to: 'B' },
      ],
      sector: { startRad: pA, endRad: pB },
      angleArcs: [
        {
          vertex: 'O',
          p1: 'A',
          p2: 'B',
          label: `${central}°`,
          nodeId: askInscribed ? undefined : 'n1',
        },
        {
          vertex: 'C',
          p1: 'A',
          p2: 'B',
          label: `${inscribed}°`,
          nodeId: askInscribed ? 'n1' : undefined,
        },
      ],
    };

    return {
      id: nextId('circ_ins'),
      category: 'circle_theorems',
      categoryLabel: 'CIRCLE THEOREM',
      title: 'Inscribed & Central Angle',
      diagram,
      nodes: [n1],
    };
  }

  if (variant === 1) {
    // Chained Arc / Sector Ratio: Given central angle theta and radius r ->
    // Step 1: Fraction of circle (theta/360), Step 2: Arc length (fraction * 2πr)
    const configs = [
      { deg: 60, frac: '1/6', r: 6, arc: '2π', fracDist: ['1/4', '1/3', '1/8'], arcDist: ['3π', '6π', 'π'] },
      { deg: 90, frac: '1/4', r: 8, arc: '4π', fracDist: ['1/3', '1/6', '1/2'], arcDist: ['2π', '8π', '6π'] },
      { deg: 120, frac: '1/3', r: 6, arc: '4π', fracDist: ['1/4', '1/6', '2/3'], arcDist: ['2π', '6π', '3π'] },
      { deg: 45, frac: '1/8', r: 8, arc: '2π', fracDist: ['1/6', '1/4', '1/12'], arcDist: ['4π', 'π', '3π'] },
      { deg: 120, frac: '1/3', r: 9, arc: '6π', fracDist: ['1/4', '1/6', '1/2'], arcDist: ['3π', '9π', '4π'] },
    ];
    const cfg = pick(configs);
    const startRad = -cfg.deg * (Math.PI / 180) * 0.5;
    const endRad = cfg.deg * (Math.PI / 180) * 0.5;

    const n1: TargetNode = {
      id: 'n1',
      x: center.x + 0.34,
      y: center.y,
      prompt: `Sector fraction (${cfg.deg}° / 360°)`,
      answer: cfg.frac,
      choices: buildChoices(cfg.frac, cfg.fracDist),
      theorem: `SECTOR RATIO = ${cfg.deg}°/360°`,
      solved: false,
      solveAnim: 0,
      unlockAnim: 1,
    };

    const n2: TargetNode = {
      id: 'n2',
      x: center.x + radius + 0.16,
      y: center.y,
      prompt: `Arc length (r = ${cfg.r})`,
      answer: cfg.arc,
      choices: buildChoices(cfg.arc, cfg.arcDist),
      theorem: 'ARC = FRACTION × 2πr',
      requires: 'n1',
      solved: false,
      solveAnim: 0,
      unlockAnim: 0,
    };

    const diagram: CircleTheoremDiagram = {
      kind: 'circle_theorem',
      center,
      radius,
      points: { A: startRad, B: endRad },
      segments: [
        { from: 'O', to: 'A', label: `r=${cfg.r}` },
        { from: 'O', to: 'B' },
      ],
      sector: { startRad, endRad, label: cfg.arc, nodeId: 'n2' },
      angleArcs: [{ vertex: 'O', p1: 'A', p2: 'B', label: `${cfg.deg}°` }],
      givenBadge: `C = ${cfg.r * 2}π`,
    };

    return {
      id: nextId('circ_arc'),
      category: 'circle_theorems',
      categoryLabel: 'ARC & SECTOR RATIO',
      title: 'Sector Ratio → Arc Length',
      diagram,
      nodes: [n1, n2],
    };
  }

  // Variant 2: Thales' Semicircle Theorem (Chained!)
  // Diameter AB -> Step 1: Inscribed angle C = 90°, Step 2: Third angle B = 90° - angleA
  const angleA = pick([28, 32, 35, 38, 42, 54, 58, 62]);
  const angleB = 90 - angleA;
  const pA = Math.PI;
  const pB = 0;
  const pC = -Math.PI * 0.64;

  const cPt = {
    x: center.x + Math.cos(pC) * radius,
    y: center.y + Math.sin(pC) * radius,
  };
  const bPt = {
    x: center.x + Math.cos(pB) * radius,
    y: center.y + Math.sin(pB) * radius,
  };

  const n1: TargetNode = {
    id: 'n1',
    x: cPt.x + 0.08,
    y: cPt.y + 0.2,
    prompt: 'Angle inscribed on diameter',
    answer: '90°',
    choices: buildChoices('90°', ['60°', '120°', `${180 - angleA}°`]),
    theorem: 'THALES: DIAMETER → 90° ∠',
    solved: false,
    solveAnim: 0,
    unlockAnim: 1,
  };

  const n2: TargetNode = {
    id: 'n2',
    x: bPt.x - 0.24,
    y: bPt.y - 0.14,
    prompt: 'Complementary angle at B',
    answer: `${angleB}°`,
    choices: buildChoices(`${angleB}°`, [`${angleA}°`, `${angleB + 10}°`, `${180 - angleA}°`]),
    theorem: 'RIGHT Δ ACUTE ∠ SUM = 90°',
    requires: 'n1',
    solved: false,
    solveAnim: 0,
    unlockAnim: 0,
  };

  const diagram: CircleTheoremDiagram = {
    kind: 'circle_theorem',
    center,
    radius,
    points: { A: pA, B: pB, C: pC },
    segments: [
      { from: 'A', to: 'B', dashed: true },
      { from: 'A', to: 'C' },
      { from: 'C', to: 'B' },
    ],
    angleArcs: [
      { vertex: 'A', p1: 'C', p2: 'B', label: `${angleA}°` },
      { vertex: 'C', p1: 'A', p2: 'B', label: '90°', isRight: true, nodeId: 'n1' },
      { vertex: 'B', p1: 'C', p2: 'A', label: `${angleB}°`, nodeId: 'n2' },
    ],
    givenBadge: 'AB = DIAMETER',
  };

  return {
    id: nextId('circ_thales'),
    category: 'circle_theorems',
    categoryLabel: 'CIRCLE THEOREM',
    title: 'Semicircle Right-Angle Chain',
    diagram,
    nodes: [n1, n2],
  };
}

// --- 5. Coordinate-Plane Circle Equations (Standard & Completing-the-Square) ---

function formatSignedTerm(variable: string, val: number): string {
  if (val === 0) return `${variable}²`;
  return val > 0 ? `(${variable} - ${val})²` : `(${variable} + ${Math.abs(val)})²`;
}

function formatLinearTerm(variable: string, coeff: number): string {
  if (coeff === 0) return '';
  return coeff > 0 ? ` + ${coeff}${variable}` : ` - ${Math.abs(coeff)}${variable}`;
}

function createCoordCirclePuzzle(): Puzzle {
  const h = pick([-4, -3, -2, -1, 1, 2, 3, 4]);
  const k = pick([-3, -2, -1, 1, 2, 3]);
  const r = pick([2, 3, 4, 5]);
  const gridMax = 7;

  // 50% standard form, 50% completing-the-square form!
  const completingSquare = Math.random() < 0.5;
  let equation: string;
  if (!completingSquare) {
    equation = `${formatSignedTerm('x', h)} + ${formatSignedTerm('y', k)} = ${r * r}`;
  } else {
    // (x - h)^2 + (y - k)^2 = r^2  =>  x^2 - 2hx + y^2 - 2ky = r^2 - h^2 - k^2
    const rhs = r * r - h * h - k * k;
    equation = `x²${formatLinearTerm('x', -2 * h)} + y²${formatLinearTerm('y', -2 * k)} = ${rhs}`;
  }

  // Normalized positions on the coordinate plot (which sits in [-0.72, 0.72] x [-0.54, 0.76])
  const plotCenterX = 0;
  const plotCenterY = 0.12;
  const plotHalfSize = 0.64;
  const toNormX = (gx: number) => plotCenterX + (gx / gridMax) * plotHalfSize;
  const toNormY = (gy: number) => plotCenterY - (gy / gridMax) * plotHalfSize;

  const cx = toNormX(h);
  const cy = toNormY(k);
  const dirX = h > 2 ? -1 : 1;
  const dirY = k > 1 ? -1 : 1;
  const rx = toNormX(h + dirX * Math.max(r * 0.78, 2.3));
  const ry = toNormY(k + dirY * Math.max(r * 0.55, 1.8));

  const centerStr = `(${h}, ${k})`;
  const centerDistractors = [
    `(${-h}, ${-k})`,
    `(${h}, ${-k})`,
    `(${-h}, ${k})`,
    `(${k}, ${h})`,
  ];

  const n1: TargetNode = {
    id: 'n1',
    x: cx,
    y: cy,
    prompt: completingSquare ? 'Center (half & flip signs)' : 'Circle center (h, k)',
    answer: centerStr,
    choices: buildChoices(centerStr, centerDistractors),
    theorem: completingSquare ? 'COMPLETE SQUARE: (-D/2, -E/2)' : 'STANDARD FORM CENTER (h, k)',
    solved: false,
    solveAnim: 0,
    unlockAnim: 1,
  };

  const n2: TargetNode = {
    id: 'n2',
    x: rx,
    y: ry,
    prompt: 'Circle radius r',
    answer: `${r}`,
    choices: buildChoices(`${r}`, [`${r * r}`, `${r + 1}`, `${Math.max(1, r - 1)}`, `${r * 2}`]),
    theorem: completingSquare ? 'r = √(RHS + h² + k²)' : 'RADIUS r = √(r²)',
    requires: 'n1',
    solved: false,
    solveAnim: 0,
    unlockAnim: 0,
  };

  const diagram: CoordCircleDiagram = {
    kind: 'coord_circle',
    h,
    k,
    r,
    gridMax,
    equation,
    centerNodeId: 'n1',
    radiusNodeId: 'n2',
  };

  return {
    id: nextId('coord'),
    category: 'coord_circle',
    categoryLabel: 'COORDINATE CIRCLE',
    title: completingSquare ? 'Complete-the-Square Sight' : 'Circle Equation Sight',
    diagram,
    nodes: [n1, n2],
  };
}

// --- Balanced Deck Generator (cycles through all 5 categories without immediate repeats) ---

const ALL_CATEGORIES: PuzzleCategory[] = [
  'special_right',
  'pythagorean',
  'parallel_lines',
  'circle_theorems',
  'coord_circle',
];

export class PuzzleDeck {
  private queue: PuzzleCategory[] = [];
  private lastCategory: PuzzleCategory | null = null;

  public reset(): void {
    this.queue = [];
    this.lastCategory = null;
  }

  public next(): Puzzle {
    if (this.queue.length === 0) {
      let batch = shuffle([...ALL_CATEGORIES]);
      if (this.lastCategory && batch[0] === this.lastCategory) {
        [batch[0], batch[batch.length - 1]] = [batch[batch.length - 1], batch[0]];
      }
      this.queue = batch;
    }
    const cat = this.queue.shift()!;
    this.lastCategory = cat;

    switch (cat) {
      case 'special_right':
        return createSpecialRightPuzzle();
      case 'pythagorean':
        return createPythagoreanPuzzle();
      case 'parallel_lines':
        return createParallelLinesPuzzle();
      case 'circle_theorems':
        return createCircleTheoremPuzzle();
      case 'coord_circle':
        return createCoordCirclePuzzle();
    }
  }
}
