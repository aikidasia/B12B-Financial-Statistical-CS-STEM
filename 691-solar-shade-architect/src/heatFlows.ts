import * as THREE from 'three';
import type { DesignParams, SimState } from './types';

interface ArrowUnit {
  group: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
  phase: number;
  lane: number;
}

/**
 * Animated 3D Heat-Flow Arrows visualizing:
 *  - Solar Radiation (golden-orange arrows from sun onto roof & windows)
 *  - Conduction (crimson arrows penetrating roof & exterior walls inward)
 *  - Convection (curved airflow arrows sweeping through cross-ventilation louvers)
 */
export class HeatFlowVisualizer {
  public readonly worldGroup = new THREE.Group();
  public readonly houseLocalGroup = new THREE.Group();

  private radArrows: ArrowUnit[] = [];
  private condArrows: ArrowUnit[] = [];
  private convArrows: ArrowUnit[] = [];

  private radMat: THREE.MeshBasicMaterial;
  private condMat: THREE.MeshBasicMaterial;
  private convMat: THREE.MeshBasicMaterial;

  private tmpStart = new THREE.Vector3();
  private tmpEnd = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();
  private upVec = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.radMat = new THREE.MeshBasicMaterial({
      color: '#ffd23f',
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });
    this.condMat = new THREE.MeshBasicMaterial({
      color: '#ff3b5c',
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });
    this.convMat = new THREE.MeshBasicMaterial({
      color: '#38f0b8',
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });

    const shaftGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.92, 8);
    const headGeo = new THREE.ConeGeometry(0.175, 0.42, 10);

    const makeArrow = (mat: THREE.MeshBasicMaterial, lane: number, phase: number): ArrowUnit => {
      const group = new THREE.Group();
      const shaft = new THREE.Mesh(shaftGeo, mat);
      shaft.position.y = -0.22;
      const head = new THREE.Mesh(headGeo, mat);
      head.position.y = 0.42;
      group.add(shaft, head);
      return { group, shaft, head, lane, phase };
    };

    // 8 Solar Radiation arrows (in world space coming from sun direction)
    for (let i = 0; i < 8; i++) {
      const a = makeArrow(this.radMat, i, (i * 0.27) % 1);
      this.worldGroup.add(a.group);
      this.radArrows.push(a);
    }

    // 8 Conduction arrows (in house-local space penetrating roof & walls downward/inward)
    for (let i = 0; i < 8; i++) {
      const a = makeArrow(this.condMat, i, (i * 0.31) % 1);
      this.houseLocalGroup.add(a.group);
      this.condArrows.push(a);
    }

    // 9 Convection airflow arrows (in house-local space entering East louvers -> crossing interior -> exiting North clerestory)
    for (let i = 0; i < 9; i++) {
      const a = makeArrow(this.convMat, i, (i * 0.33) % 1);
      this.houseLocalGroup.add(a.group);
      this.convArrows.push(a);
    }
  }

  private orientArrow(group: THREE.Group, pos: THREE.Vector3, dir: THREE.Vector3, scale: number) {
    group.position.copy(pos);
    this.tmpDir.copy(dir).normalize();
    group.quaternion.setFromUnitVectors(this.upVec, this.tmpDir);
    group.scale.setScalar(scale);
  }

  public update(state: SimState, design: DesignParams, dt: number, thermalBlend: number) {
    const boost = 1 + thermalBlend * 0.18;

    // 1. SOLAR RADIATION ARROWS (World space, streaming from sun onto roof & windows)
    const solarStrength = Math.min(1, state.solarIrradiance / 850);
    const showRad = state.sunElevationDeg > 4 && solarStrength > 0.05;
    const radSpeed = 0.45 + solarStrength * 0.9;
    const radScale = (0.55 + solarStrength * 0.65) * boost;
    const [sx, sy, sz] = state.sunDir;
    const sunVec = new THREE.Vector3(sx, Math.max(0.18, sy), sz).normalize();
    const downDir = sunVec.clone().negate();

    // Targets spread across roof and sunlit area
    const radTargets: Array<[number, number, number]> = [
      [-2.4, 3.6, -1.2],
      [0.0, 3.6, -0.4],
      [2.2, 3.6, -1.0],
      [-1.5, 3.6, 1.4],
      [1.2, 3.6, 1.3],
      [-2.0, 1.9, 2.8],
      [0.4, 1.9, 2.8],
      [-3.8, 1.9, 0.2],
    ];

    this.radMat.opacity = 0.35 + solarStrength * 0.55;
    for (let i = 0; i < this.radArrows.length; i++) {
      const arrow = this.radArrows[i];
      arrow.group.visible = showRad;
      if (!showRad) continue;
      arrow.phase = (arrow.phase + dt * radSpeed) % 1;
      const [tx, ty, tz] = radTargets[i];
      this.tmpEnd.set(tx, ty, tz);
      this.tmpStart.copy(this.tmpEnd).addScaledVector(sunVec, 4.4);
      const pos = this.tmpStart.lerp(this.tmpEnd, arrow.phase);
      // Scale down window rays when well shaded
      const isWinRay = i >= 5;
      const winMult = isWinRay ? Math.max(0.25, 1 - state.flows.windowShadeFactor * 0.75) : 1.0;
      this.orientArrow(arrow.group, pos, downDir, radScale * winMult);
    }

    // 2. CONDUCTION ARROWS (House-local, penetrating roof & exterior walls)
    const condNorm = Math.min(1, Math.abs(state.flows.conductionW) / 2600);
    const showCond = condNorm > 0.06;
    const condInward = state.flows.conductionW >= 0;
    const condSpeed = 0.35 + condNorm * 0.85;
    const condScale = (0.48 + condNorm * 0.72) * boost;
    this.condMat.color.set(condInward ? '#ff4757' : '#42cef5');
    this.condMat.opacity = 0.28 + condNorm * 0.65;

    const condPaths: Array<[[number, number, number], [number, number, number]]> = [
      // Roof conduction (4 points)
      [[-2.2, 3.8, -1.2], [-2.2, 2.4, -1.2]],
      [[0.2, 3.8, -0.6], [0.2, 2.4, -0.6]],
      [[2.2, 3.8, -1.2], [2.2, 2.4, -1.2]],
      [[-0.8, 3.8, 1.2], [-0.8, 2.4, 1.2]],
      // West & South wall conduction (4 points)
      [[-4.5, 2.1, -1.2], [-3.2, 2.1, -1.2]],
      [[-4.5, 1.6, 1.3], [-3.2, 1.6, 1.3]],
      [[-2.2, 1.4, 3.5], [-2.2, 1.4, 2.2]],
      [[0.2, 1.5, -3.5], [0.2, 1.5, -2.2]],
    ];

    for (let i = 0; i < this.condArrows.length; i++) {
      const arrow = this.condArrows[i];
      arrow.group.visible = showCond;
      if (!showCond) continue;
      arrow.phase = (arrow.phase + dt * condSpeed) % 1;
      const [p0, p1] = condPaths[i];
      if (condInward) {
        this.tmpStart.set(p0[0], p0[1], p0[2]);
        this.tmpEnd.set(p1[0], p1[1], p1[2]);
      } else {
        this.tmpStart.set(p1[0], p1[1], p1[2]);
        this.tmpEnd.set(p0[0], p0[1], p0[2]);
      }
      this.tmpDir.subVectors(this.tmpEnd, this.tmpStart);
      const pos = this.tmpStart.clone().lerp(this.tmpEnd, arrow.phase);
      this.orientArrow(arrow.group, pos, this.tmpDir, condScale);
    }

    // 3. CONVECTION CROSS-VENTILATION ARROWS (House-local, East louvers -> Interior -> North clerestory)
    const showConv = design.louverOpenness > 0.05;
    const convStrength = design.louverOpenness * Math.min(1, state.windSpeed / 4.2);
    const isCoolingBreeze = state.outdoorTemp <= state.indoorTemp + 0.3;
    const convSpeed = 0.4 + convStrength * 0.95;
    const convScale = (0.5 + convStrength * 0.65) * boost;

    // Cool mint-cyan when flushing heat out; hot amber-orange when hot outdoor air infiltrates!
    this.convMat.color.set(isCoolingBreeze ? '#38e8b0' : '#ff8c2e');
    this.convMat.opacity = 0.35 + convStrength * 0.55;

    for (let i = 0; i < this.convArrows.length; i++) {
      const arrow = this.convArrows[i];
      arrow.group.visible = showConv;
      if (!showConv) continue;
      arrow.phase = (arrow.phase + dt * convSpeed) % 1;
      const lane = i % 3; // 3 parallel airflow streams across the room
      const u = arrow.phase;

      // Quadratic Bezier curve from East louvers (+4.8, 1.9, z) -> Center (0, 1.8, z) -> North high exhaust (-1.5, 2.8, -3.5)
      const zStart = -2.2 + lane * 0.9;
      const xEnd = -2.2 + lane * 1.8;

      const p0x = 4.9, p0y = 1.85 + (lane - 1) * 0.25, p0z = zStart;
      const p1x = 0.8, p1y = 1.65 + (lane - 1) * 0.15, p1z = 0.4 - lane * 0.4;
      const p2x = xEnd, p2y = 2.85, p2z = -3.7;

      const omt = 1 - u;
      const px = omt * omt * p0x + 2 * omt * u * p1x + u * u * p2x;
      const py = omt * omt * p0y + 2 * omt * u * p1y + u * u * p2y;
      const pz = omt * omt * p0z + 2 * omt * u * p1z + u * u * p2z;

      // Derivative for smooth tangent orientation
      const tx = 2 * omt * (p1x - p0x) + 2 * u * (p2x - p1x);
      const ty = 2 * omt * (p1y - p0y) + 2 * u * (p2y - p1y);
      const tz = 2 * omt * (p1z - p0z) + 2 * u * (p2z - p1z);

      this.tmpStart.set(px, py, pz);
      this.tmpDir.set(tx, ty, tz);
      this.orientArrow(arrow.group, this.tmpStart, this.tmpDir, convScale);
    }
  }
}
