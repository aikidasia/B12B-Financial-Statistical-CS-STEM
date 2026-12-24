import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { DesignParams, SimState } from './types';
import { INSULATION_TIERS, ROOF_TIERS } from './physics';
import {
  createThermalStandardMaterial,
  type ThermalMaterialEntry,
} from './thermalMaterial';

export interface HouseSceneRig {
  root: THREE.Group;
  houseGroup: THREE.Group;
  sunOrb: THREE.Mesh;
  sunArcLine: THREE.Line;
  updateFromState(state: SimState, design: DesignParams, thermalBlend: number, elapsed: number): void;
  getWorldPoint(localPos: [number, number, number], target: THREE.Vector3): THREE.Vector3;
}

function makeCompassLabel(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(9, 20, 36, 0.85)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 67);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.15, 1.15, 1.15);
  return sprite;
}

export async function buildHouseScene(
  textureLoader: THREE.TextureLoader
): Promise<HouseSceneRig> {
  const root = new THREE.Group();
  const houseGroup = new THREE.Group();
  root.add(houseGroup);

  // Load tileable PBR textures
  const loadTex = (url: string, rx: number, ry: number) => {
    const tex = textureLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = 4;
    return tex;
  };

  const stuccoTex = loadTex('assets/textures/stucco_wall.jpg', 2.5, 1.5);
  const roofTex = loadTex('assets/textures/roof_shingle.jpg', 4.5, 3.5);
  const woodTex = loadTex('assets/textures/wood_floor.jpg', 3.5, 3.0);

  // 1. Blueprint Drafting Grid Floor (world space, non-rotating)
  const blueprintMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uThermalBlend: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uThermalBlend;
      varying vec3 vWorld;
      void main() {
        float dist = length(vWorld.xz);
        float fade = 1.0 - smoothstep(13.0, 26.0, dist);
        vec2 gMinor = abs(fract(vWorld.xz - 0.5) - 0.5) / fwidth(vWorld.xz);
        float minorLine = 1.0 - min(min(gMinor.x, gMinor.y), 1.0);
        vec2 gMajor = abs(fract(vWorld.xz * 0.25 - 0.5) - 0.5) / fwidth(vWorld.xz * 0.25);
        float majorLine = 1.0 - min(min(gMajor.x, gMajor.y), 1.0);

        // Turntable compass ring at r = 7.6m
        float ring = 1.0 - smoothstep(0.03, 0.08, abs(dist - 7.6));

        vec3 baseCol = mix(vec3(0.04, 0.09, 0.16), vec3(0.03, 0.05, 0.11), uThermalBlend);
        vec3 lineCol = mix(vec3(0.18, 0.72, 0.94), vec3(0.95, 0.25, 0.65), uThermalBlend * 0.55);

        vec3 col = baseCol;
        col = mix(col, lineCol, minorLine * 0.16);
        col = mix(col, lineCol, majorLine * 0.36);
        col = mix(col, vec3(0.32, 0.90, 1.0), ring * 0.65);

        gl_FragColor = vec4(col, fade * 0.96);
      }
    `,
  });
  const gridPlane = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), blueprintMat);
  gridPlane.rotation.x = -Math.PI / 2;
  gridPlane.position.y = -0.02;
  root.add(gridPlane);

  // Subtle solid shadow-catcher architectural base pad beneath the blueprint
  const basePad = new THREE.Mesh(
    new THREE.CylinderGeometry(7.55, 7.75, 0.18, 48),
    new THREE.MeshStandardMaterial({
      color: '#132236',
      roughness: 0.75,
      metalness: 0.18,
    })
  );
  basePad.position.y = -0.11;
  basePad.receiveShadow = true;
  root.add(basePad);

  // Compass markers (N = -Z, S = +Z, E = +X, W = -X)
  const compassPoints: Array<[string, number, number, string]> = [
    ['N', 0, -8.5, '#42cef5'],
    ['S', 0, 8.5, '#ffbe3b'],
    ['E', 8.5, 0, '#93b3cc'],
    ['W', -8.5, 0, '#ff8c42'],
  ];
  for (const [label, cx, cz, color] of compassPoints) {
    const sp = makeCompassLabel(label, color);
    sp.position.set(cx, 0.55, cz);
    root.add(sp);
  }

  // 2. 3D Sun Path Arc & Glowing Sun Orb
  const arcPts: THREE.Vector3[] = [];
  const sunArcRadius = 19.5;
  for (let i = 0; i <= 48; i++) {
    const p = i / 48;
    const elev = Math.sin(p * Math.PI) * (72 * Math.PI / 180);
    const az = ((82 + p * 196) * Math.PI) / 180;
    const cosE = Math.cos(elev);
    arcPts.push(
      new THREE.Vector3(
        Math.sin(az) * cosE * sunArcRadius,
        Math.sin(elev) * sunArcRadius,
        -Math.cos(az) * cosE * sunArcRadius
      )
    );
  }
  const sunArcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
  const sunArcMat = new THREE.LineDashedMaterial({
    color: '#ffbe3b',
    dashSize: 0.65,
    gapSize: 0.4,
    transparent: true,
    opacity: 0.48,
  });
  const sunArcLine = new THREE.Line(sunArcGeo, sunArcMat);
  sunArcLine.computeLineDistances();
  root.add(sunArcLine);

  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 24, 24),
    new THREE.MeshBasicMaterial({ color: '#ffe57f', toneMapped: false })
  );
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 20, 20),
    new THREE.MeshBasicMaterial({
      color: '#ffae33',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      toneMapped: false,
    })
  );
  sunOrb.add(sunHalo);
  root.add(sunOrb);

  // 3. Thermal-Enabled Architectural Materials
  const thermalMats = {
    roof: createThermalStandardMaterial(
      { map: roofTex, color: '#353a42', roughness: 0.72, metalness: 0.12 },
      30
    ),
    wallSouth: createThermalStandardMaterial(
      { map: stuccoTex, color: '#f3eee4', roughness: 0.82, metalness: 0.02 },
      26
    ),
    wallWest: createThermalStandardMaterial(
      { map: stuccoTex, color: '#f3eee4', roughness: 0.82, metalness: 0.02 },
      26
    ),
    wallEast: createThermalStandardMaterial(
      { map: stuccoTex, color: '#f0ebe0', roughness: 0.82, metalness: 0.02 },
      26
    ),
    wallNorth: createThermalStandardMaterial(
      { map: stuccoTex, color: '#ece6da', roughness: 0.82, metalness: 0.02 },
      25
    ),
    floor: createThermalStandardMaterial(
      { map: woodTex, color: '#e5c9a4', roughness: 0.65, metalness: 0.04 },
      24
    ),
    windowSouth: createThermalStandardMaterial(
      {
        color: '#6ec4e8',
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.52,
      },
      26
    ),
    windowWest: createThermalStandardMaterial(
      {
        color: '#6ec4e8',
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.52,
      },
      26
    ),
  };

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#232c38',
    roughness: 0.42,
    metalness: 0.55,
  });
  const concretePlinthMat = new THREE.MeshStandardMaterial({
    color: '#8c959e',
    roughness: 0.88,
    metalness: 0.05,
  });
  const insulationMat = new THREE.MeshStandardMaterial({
    color: '#f2c14e', // warm mineral wool insulation cutaway highlight
    roughness: 0.9,
    metalness: 0.0,
  });
  const pcmMat = new THREE.MeshStandardMaterial({
    color: '#22c4f0',
    emissive: '#0c7ca8',
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.2,
  });
  const louverMat = new THREE.MeshStandardMaterial({
    color: '#b8824c',
    roughness: 0.55,
    metalness: 0.15,
  });

  // 4. Tropical Cutaway Pavilion Geometry (8.2m wide X, 6.2m deep Z, 3.3m tall Y)
  // Foundation Deck
  const foundation = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.32, 7.2),
    concretePlinthMat
  );
  foundation.position.set(0, 0.16, 0);
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  houseGroup.add(foundation);

  // Teak Interior Floor Slab
  const floorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(8.0, 0.1, 6.0),
    thermalMats.floor.material
  );
  floorMesh.position.set(0, 0.36, 0);
  floorMesh.receiveShadow = true;
  houseGroup.add(floorMesh);

  // Interior room divider stub (adds clean architectural cutaway depth)
  const dividerWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 2.75, 2.5),
    thermalMats.wallNorth.material
  );
  dividerWall.position.set(-0.6, 1.78, -1.65);
  dividerWall.castShadow = true;
  dividerWall.receiveShadow = true;
  houseGroup.add(dividerWall);

  // NORTH WALL (Back, z = -3.0, full width with high clerestory exhaust louvers)
  const wallNorthLower = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 2.15, 0.24),
    thermalMats.wallNorth.material
  );
  wallNorthLower.position.set(0, 1.44, -3.0);
  wallNorthLower.castShadow = true;
  wallNorthLower.receiveShadow = true;
  houseGroup.add(wallNorthLower);

  const wallNorthTop = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.35, 0.24),
    thermalMats.wallNorth.material
  );
  wallNorthTop.position.set(0, 3.18, -3.0);
  wallNorthTop.castShadow = true;
  houseGroup.add(wallNorthTop);

  // WEST WALL (Left, x = -4.0, has large afternoon-sun window)
  const wallWestSill = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.65, 6.0),
    thermalMats.wallWest.material
  );
  wallWestSill.position.set(-4.0, 0.72, 0);
  wallWestSill.castShadow = true;
  wallWestSill.receiveShadow = true;
  houseGroup.add(wallWestSill);

  const wallWestLintel = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.55, 6.0),
    thermalMats.wallWest.material
  );
  wallWestLintel.position.set(-4.0, 3.08, 0);
  wallWestLintel.castShadow = true;
  houseGroup.add(wallWestLintel);

  const wallWestPierN = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.85, 1.35),
    thermalMats.wallWest.material
  );
  wallWestPierN.position.set(-4.0, 1.92, -2.32);
  wallWestPierN.castShadow = true;
  houseGroup.add(wallWestPierN);

  const wallWestPierS = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.85, 1.25),
    thermalMats.wallWest.material
  );
  wallWestPierS.position.set(-4.0, 1.92, 2.38);
  wallWestPierS.castShadow = true;
  houseGroup.add(wallWestPierS);

  const winWest = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.82, 3.4),
    thermalMats.windowWest.material
  );
  winWest.position.set(-4.0, 1.92, 0.05);
  houseGroup.add(winWest);

  // SOUTH WALL (Front, z = +3.0 — Left 62% has panoramic window, Right 38% is OPEN CUTAWAY!)
  const wallSouthSill = new THREE.Mesh(
    new THREE.BoxGeometry(5.1, 0.65, 0.24),
    thermalMats.wallSouth.material
  );
  wallSouthSill.position.set(-1.55, 0.72, 3.0);
  wallSouthSill.castShadow = true;
  wallSouthSill.receiveShadow = true;
  houseGroup.add(wallSouthSill);

  const wallSouthLintel = new THREE.Mesh(
    new THREE.BoxGeometry(5.1, 0.55, 0.24),
    thermalMats.wallSouth.material
  );
  wallSouthLintel.position.set(-1.55, 3.08, 3.0);
  wallSouthLintel.castShadow = true;
  houseGroup.add(wallSouthLintel);

  const wallSouthCorner = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 1.85, 0.24),
    thermalMats.wallSouth.material
  );
  wallSouthCorner.position.set(-3.78, 1.92, 3.0);
  wallSouthCorner.castShadow = true;
  houseGroup.add(wallSouthCorner);

  const winSouth = new THREE.Mesh(
    new THREE.BoxGeometry(4.35, 1.82, 0.06),
    thermalMats.windowSouth.material
  );
  winSouth.position.set(-1.25, 1.92, 3.0);
  houseGroup.add(winSouth);

  // Dark aluminum mullions on South & West windows
  const mullionS = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.14), trimMat);
  mullionS.position.set(-1.25, 1.92, 3.0);
  houseGroup.add(mullionS);

  const mullionW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.85, 0.08), trimMat);
  mullionW.position.set(-4.0, 1.92, 0.05);
  houseGroup.add(mullionW);

  // EAST WALL (Right, x = +4.0 — Back 55% solid + articulated cross-ventilation louvers, Front 45% CUTAWAY!)
  const wallEastSill = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.95, 3.5),
    thermalMats.wallEast.material
  );
  wallEastSill.position.set(4.0, 0.88, -1.35);
  wallEastSill.castShadow = true;
  houseGroup.add(wallEastSill);

  const wallEastTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.45, 3.5),
    thermalMats.wallEast.material
  );
  wallEastTop.position.set(4.0, 3.12, -1.35);
  wallEastTop.castShadow = true;
  houseGroup.add(wallEastTop);

  // Cutaway Structural Column at front-right corner
  const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.95, 0.18), trimMat);
  cornerPost.position.set(4.0, 1.88, 3.0);
  cornerPost.castShadow = true;
  houseGroup.add(cornerPost);

  // 5. Cutaway Wall Insulation & PCM Thermal Mass Visual Indicators
  // Placed right along the cutaway edge of South & East walls so the player sees R-Value & PCM upgrades!
  const insulationCutSouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 2.9, 0.22),
    insulationMat
  );
  insulationCutSouth.position.set(1.04, 1.86, 3.0);
  houseGroup.add(insulationCutSouth);

  const insulationCutEast = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 2.9, 0.12),
    insulationMat
  );
  insulationCutEast.position.set(4.0, 1.86, 0.44);
  houseGroup.add(insulationCutEast);

  // Phase-Change Thermal Mass Core (glowing architectural thermal slab strip inside floor & north wall)
  const pcmSlabGroup = new THREE.Group();
  const pcmFloorBand = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.08, 0.18), pcmMat);
  pcmFloorBand.position.set(0, 0.34, 3.02);
  pcmSlabGroup.add(pcmFloorBand);

  const pcmWallPanel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.7, 0.1), pcmMat);
  pcmWallPanel.position.set(0.2, 1.45, -2.84);
  pcmSlabGroup.add(pcmWallPanel);
  pcmSlabGroup.visible = false;
  houseGroup.add(pcmSlabGroup);

  // 6. Articulated Cross-Ventilation Louver Slats (East intake + North high clerestory exhaust)
  const eastLouvers: THREE.Mesh[] = [];
  const slatGeoE = new THREE.BoxGeometry(0.22, 0.04, 3.2);
  for (let i = 0; i < 8; i++) {
    const slat = new THREE.Mesh(slatGeoE, louverMat);
    slat.position.set(4.0, 1.46 + i * 0.19, -1.35);
    slat.castShadow = true;
    houseGroup.add(slat);
    eastLouvers.push(slat);
  }

  const northLouvers: THREE.Mesh[] = [];
  const slatGeoN = new THREE.BoxGeometry(7.6, 0.04, 0.22);
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(slatGeoN, louverMat);
    slat.position.set(0, 2.62 + i * 0.15, -3.0);
    houseGroup.add(slat);
    northLouvers.push(slat);
  }

  // 7. Roof Assembly + Articulated Overhangs (South & West)
  // Roof cutaway leaves a crisp corner reveal on the front-right so interior stays visible from above!
  const roofMain = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.24, 6.4),
    thermalMats.roof.material
  );
  roofMain.position.set(0, 3.48, 0);
  roofMain.castShadow = true;
  roofMain.receiveShadow = true;
  houseGroup.add(roofMain);

  // Roof Insulation Under-layer (thickens visually with R-Value)
  const roofInsLayer = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.12, 6.1),
    insulationMat
  );
  roofInsLayer.position.set(0, 3.33, 0);
  houseGroup.add(roofInsLayer);

  // Articulated South Overhang Pivot (attached at z = +3.2, y = 3.48)
  const overhangSouthPivot = new THREE.Group();
  overhangSouthPivot.position.set(0, 3.48, 3.18);
  const overhangSouthMesh = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.14, 1.0),
    thermalMats.roof.material
  );
  overhangSouthMesh.position.set(0, 0, 0.5);
  overhangSouthMesh.castShadow = true;
  overhangSouthMesh.receiveShadow = true;
  overhangSouthPivot.add(overhangSouthMesh);
  houseGroup.add(overhangSouthPivot);

  // Articulated West Overhang Pivot (attached at x = -4.25, y = 3.48)
  const overhangWestPivot = new THREE.Group();
  overhangWestPivot.position.set(-4.22, 3.48, 0);
  const overhangWestMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.14, 6.4),
    thermalMats.roof.material
  );
  overhangWestMesh.position.set(-0.5, 0, 0);
  overhangWestMesh.castShadow = true;
  overhangWestMesh.receiveShadow = true;
  overhangWestPivot.add(overhangWestMesh);
  houseGroup.add(overhangWestPivot);

  // 8. Load Blender .glb Architectural Props (Interior Furniture, AC Unit, Tropical Palms, Plant)
  const gltfLoader = new GLTFLoader();
  const loadGlb = async (path: string) => {
    const gltf = await gltfLoader.loadAsync(path);
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return gltf.scene;
  };

  try {
    const [living, acUnit, palm1, plant] = await Promise.all([
      loadGlb('assets/models/interior_living.glb'),
      loadGlb('assets/models/ac_unit.glb'),
      loadGlb('assets/models/tropical_palm.glb'),
      loadGlb('assets/models/indoor_plant.glb'),
    ]);

    // Place sofa & coffee table inside the cutaway living room
    living.position.set(1.4, 0.41, 0.65);
    living.rotation.y = -Math.PI * 0.2;
    houseGroup.add(living);

    // Place potted plant in the sunlit corner
    plant.position.set(-2.9, 0.41, 1.9);
    houseGroup.add(plant);

    // Place exterior AC condenser on the North/East side
    acUnit.position.set(4.55, 0.0, -2.1);
    acUnit.rotation.y = Math.PI * 0.5;
    houseGroup.add(acUnit);

    // Place 2 stylized tropical palms on the blueprint plinth (world space outside turntable)
    palm1.position.set(-6.4, 0.0, -4.8);
    palm1.scale.setScalar(1.05);
    root.add(palm1);

    const palm2 = palm1.clone();
    palm2.position.set(6.8, 0.0, -4.2);
    palm2.rotation.y = 2.1;
    palm2.scale.setScalar(0.88);
    root.add(palm2);
  } catch (err) {
    console.warn('GLB prop load fallback:', err);
  }

  const allThermalEntries: Array<[keyof typeof thermalMats, ThermalMaterialEntry]> = Object.entries(
    thermalMats
  ) as Array<[keyof typeof thermalMats, ThermalMaterialEntry]>;

  const updateFromState = (
    state: SimState,
    design: DesignParams,
    thermalBlend: number,
    elapsed: number
  ) => {
    // Rotate house turntable smoothly toward houseOrientation
    const targetRotY = (design.houseOrientation * Math.PI) / 180;
    houseGroup.rotation.y = targetRotY;

    // Update roof albedo color
    const roofCfg = ROOF_TIERS[design.roofTier] ?? ROOF_TIERS[0];
    thermalMats.roof.material.color.set(roofCfg.colorHex);

    // Update overhang depth & pitch angle (casts real shadows!)
    overhangSouthMesh.scale.z = design.overhangDepth;
    overhangSouthMesh.position.z = design.overhangDepth * 0.5;
    overhangSouthPivot.rotation.x = (design.overhangAngle * Math.PI) / 180;

    overhangWestMesh.scale.x = design.overhangDepth;
    overhangWestMesh.position.x = -design.overhangDepth * 0.5;
    overhangWestPivot.rotation.z = (design.overhangAngle * Math.PI) / 180;

    // Update louver slats angle (0 = closed vertical, 1 = open horizontal)
    const slatAngle = (1 - design.louverOpenness) * (Math.PI * 0.44);
    for (const slat of eastLouvers) {
      slat.rotation.z = slatAngle;
    }
    for (const slat of northLouvers) {
      slat.rotation.x = slatAngle;
    }

    // Update visual insulation thickness on cutaway edges
    const insCfg = INSULATION_TIERS[design.insulationTier] ?? INSULATION_TIERS[0];
    const thickScale = insCfg.thicknessVisual / 0.16;
    insulationCutSouth.scale.x = thickScale;
    insulationCutEast.scale.z = thickScale;
    roofInsLayer.scale.y = thickScale;
    roofInsLayer.position.y = 3.35 - (thickScale - 1) * 0.05;

    // Update PCM thermal mass core visibility & charge glow
    pcmSlabGroup.visible = design.pcmEnabled;
    if (design.pcmEnabled) {
      pcmMat.emissiveIntensity = 0.25 + state.pcmCharge * 0.85;
      pcmMat.color.setHSL(0.54 - state.pcmCharge * 0.14, 0.85, 0.54);
    }

    // Update sun orb position along arc
    const [sx, sy, sz] = state.sunDir;
    sunOrb.position.set(sx * sunArcRadius, Math.max(-1.2, sy * sunArcRadius), sz * sunArcRadius);
    sunOrb.visible = state.sunElevationDeg > -4;

    // Update blueprint grid shader
    blueprintMat.uniforms.uTime.value = elapsed;
    blueprintMat.uniforms.uThermalBlend.value = thermalBlend;

    // Update per-surface thermal IR shader uniforms (zero recompiles!)
    const tempMap: Record<keyof typeof thermalMats, number> = {
      roof: state.surfaces.roof,
      wallSouth: state.surfaces.wallSouth,
      wallWest: state.surfaces.wallWest,
      wallEast: state.surfaces.wallEast,
      wallNorth: state.surfaces.wallNorth,
      floor: state.surfaces.floor,
      windowSouth: state.surfaces.windowSouth,
      windowWest: state.surfaces.windowWest,
    };

    for (const [key, entry] of allThermalEntries) {
      entry.uniforms.uThermalBlend.value = thermalBlend;
      entry.uniforms.uSurfaceTemp.value = tempMap[key];
      entry.uniforms.uTime.value = elapsed;
    }
  };

  const getWorldPoint = (localPos: [number, number, number], target: THREE.Vector3) => {
    target.set(localPos[0], localPos[1], localPos[2]);
    houseGroup.updateWorldMatrix(true, false);
    return target.applyMatrix4(houseGroup.matrixWorld);
  };

  return {
    root,
    houseGroup,
    sunOrb,
    sunArcLine,
    updateFromState,
    getWorldPoint,
  };
}
