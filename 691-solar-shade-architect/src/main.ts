import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createAudio } from '@pillowfort/web-kit/audio';
import type {
  DesignParams,
  GameScreen,
  SimState,
  ThermalViewMode,
} from './types';
import {
  createInitialDesign,
  createInitialSimState,
  INSULATION_TIERS,
  PCM_COST,
  ROOF_TIERS,
  stepSimulation,
} from './physics';
import { buildHouseScene, type HouseSceneRig } from './houseBuilder';
import { HeatFlowVisualizer } from './heatFlows';
import { BlueprintHud } from './hud';
import { warmupShaders } from './shaderWarmup';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;

  // 1. Three.js Renderer & Scene
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#0c1a2e', 0.015);

  const camera = new THREE.PerspectiveCamera(
    44,
    window.innerWidth / window.innerHeight,
    0.1,
    180
  );
  camera.position.set(10.8, 7.6, 11.4);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(0.2, 1.5, 0.0);
  controls.minDistance = 6.5;
  controls.maxDistance = 24.0;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minPolarAngle = 0.22;

  // 2. Atmospheric Gradient Sky Dome (shifts dynamically with solar cycle & heatwaves)
  const skyUniforms = {
    uZenith: { value: new THREE.Color('#132c54') },
    uHorizon: { value: new THREE.Color('#4778a8') },
    uGround: { value: new THREE.Color('#091424') },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(mat3(modelMatrix) * position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, -1.0, 1.0);
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(max(h, 1e-4), 0.55))
          : mix(uHorizon, uGround, pow(max(-h, 1e-4), 0.45));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(85, 32, 20), skyMat);
  scene.add(skyDome);

  // 3. Balanced 3-Point Architectural Lighting Rig
  const hemiLight = new THREE.HemisphereLight('#b8dcff', '#28384c', 1.25);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff2d6', 2.6);
  sunLight.position.set(10, 14, 8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 42;
  const sBounds = 11.5;
  sunLight.shadow.camera.left = -sBounds;
  sunLight.shadow.camera.right = sBounds;
  sunLight.shadow.camera.top = sBounds;
  sunLight.shadow.camera.bottom = -sBounds;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight('#62c4f5', 0.65);
  rimLight.position.set(-10, 8, -10);
  scene.add(rimLight);

  // 4. Build 3D Cutaway House + Heat-Flow Arrows
  const textureLoader = new THREE.TextureLoader();
  const houseRig: HouseSceneRig = await buildHouseScene(textureLoader);
  scene.add(houseRig.root);

  const heatFlows = new HeatFlowVisualizer();
  scene.add(heatFlows.worldGroup);
  houseRig.houseGroup.add(heatFlows.houseLocalGroup);

  // 5. Audio Manager (@pillowfort/web-kit/audio)
  const audio = createAudio({
    bgmVolume: 0.34,
    sfxVolume: 0.62,
    defaultSfxMinGapMs: 70,
  });
  const audioLoadPromise = audio.load({
    bgm: 'assets/audio/bgm_blueprint.mp3',
    click: 'assets/audio/sfx_click.wav',
    upgrade: 'assets/audio/sfx_upgrade.wav',
    thermal: 'assets/audio/sfx_thermal.wav',
    alarm: 'assets/audio/sfx_alarm.wav',
    heatwave: 'assets/audio/sfx_heatwave.wav',
    complete: 'assets/audio/sfx_complete.wav',
  });

  let audioStarted = false;
  const ensureAudioStarted = () => {
    audio.unlock();
    if (!audioStarted) {
      audioStarted = true;
      audioLoadPromise.then(() => {
        audio.playBgm('bgm', { loop: true, fadeMs: 600 });
      });
    }
  };

  // 6. Game State & Upgrade Ownership
  let screen: GameScreen = 'title';
  let thermalMode: ThermalViewMode = 'arch';
  let thermalBlendCurrent = 0.0;
  let thermalBlendTarget = 0.0;

  let design: DesignParams = createInitialDesign();
  let simState: SimState = createInitialSimState();
  let ownedRoofMax = 0;
  let ownedInsMax = 0;
  let pcmOwned = false;
  let lastSpeed = 1;

  const setThermalMode = (mode: ThermalViewMode, playSound = true) => {
    thermalMode = mode;
    thermalBlendTarget = mode === 'arch' ? 0.0 : mode === 'hybrid' ? 0.56 : 1.0;
    if (playSound && audioStarted) audio.playSfx('thermal', { rate: 1.0 });
  };

  const resetRun = () => {
    design = createInitialDesign();
    simState = createInitialSimState();
    ownedRoofMax = 0;
    ownedInsMax = 0;
    pcmOwned = false;
    lastSpeed = 1;
    setThermalMode('arch', false);
    hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    hud.updateTelemetry(simState, design, thermalMode);
  };

  const frameGameplayCamera = () => {
    camera.position.set(9.8, 7.6, 11.4);
    controls.target.set(1.1, 1.5, 0.0);
    controls.update();
  };

  const hud = new BlueprintHud({
    onStart: () => {
      ensureAudioStarted();
      audio.playSfx('upgrade');
      screen = 'playing';
      frameGameplayCamera();
      hud.setScreen('playing');
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onRestart: () => {
      ensureAudioStarted();
      audio.playSfx('click');
      resetRun();
      screen = 'playing';
      frameGameplayCamera();
      hud.setScreen('playing');
    },
    onContinueSandbox: () => {
      ensureAudioStarted();
      audio.playSfx('upgrade');
      simState.sandbox = true;
      simState.day += 1;
      simState.timeOfDay = 6.5;
      simState.simSpeed = 1;
      simState.budget += 4000;
      screen = 'playing';
      hud.setScreen('playing');
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onCycleThermal: () => {
      ensureAudioStarted();
      const next: ThermalViewMode =
        thermalMode === 'arch' ? 'hybrid' : thermalMode === 'hybrid' ? 'ir' : 'arch';
      setThermalMode(next, true);
    },
    onCycleSpeed: () => {
      ensureAudioStarted();
      audio.playSfx('click');
      if (simState.simSpeed === 1) {
        simState.simSpeed = 2;
        lastSpeed = 2;
      } else if (simState.simSpeed === 2) {
        simState.simSpeed = 0;
      } else {
        simState.simSpeed = 1;
        lastSpeed = 1;
      }
    },
    onToggleMute: () => {
      ensureAudioStarted();
      const muted = audio.toggleMute();
      hud.setMuteState(muted);
    },
    onDesignChange: (partial, isSlider) => {
      ensureAudioStarted();
      Object.assign(design, partial);
      if (isSlider) audio.playSfx('click', { volume: 0.35, minGapMs: 90 });
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onPurchaseRoof: (tierId) => {
      ensureAudioStarted();
      const tier = ROOF_TIERS[tierId];
      if (!tier) return;
      if (tierId <= ownedRoofMax) {
        design.roofTier = tierId;
        audio.playSfx('click');
      } else if (simState.budget >= tier.cost) {
        simState.budget -= tier.cost;
        simState.spent += tier.cost;
        ownedRoofMax = Math.max(ownedRoofMax, tierId);
        design.roofTier = tierId;
        audio.playSfx('upgrade');
      }
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onPurchaseInsulation: (tierId) => {
      ensureAudioStarted();
      const tier = INSULATION_TIERS[tierId];
      if (!tier) return;
      if (tierId <= ownedInsMax) {
        design.insulationTier = tierId;
        audio.playSfx('click');
      } else if (simState.budget >= tier.cost) {
        simState.budget -= tier.cost;
        simState.spent += tier.cost;
        ownedInsMax = Math.max(ownedInsMax, tierId);
        design.insulationTier = tierId;
        audio.playSfx('upgrade');
      }
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onTogglePcm: () => {
      ensureAudioStarted();
      if (pcmOwned) {
        design.pcmEnabled = !design.pcmEnabled;
        audio.playSfx('click');
      } else if (simState.budget >= PCM_COST) {
        simState.budget -= PCM_COST;
        simState.spent += PCM_COST;
        pcmOwned = true;
        design.pcmEnabled = true;
        audio.playSfx('upgrade');
      }
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
  });

  hud.setMuteState(audio.isMuted());
  hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (screen !== 'playing') return;
    if (e.code === 'KeyT') {
      const next: ThermalViewMode =
        thermalMode === 'arch' ? 'hybrid' : thermalMode === 'hybrid' ? 'ir' : 'arch';
      setThermalMode(next, true);
    } else if (e.code === 'Space') {
      e.preventDefault();
      simState.simSpeed = simState.simSpeed > 0 ? 0 : lastSpeed;
      audio.playSfx('click');
    } else if (e.code === 'KeyR') {
      camera.position.set(10.8, 7.6, 11.4);
      controls.target.set(0.2, 1.5, 0.0);
    }
  });

  // 7. Resize & WebGL Context Lost Handling
  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener('resize', handleResize);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  // 8. Expose window.game handle for deterministic testing & debugging
  const syncWindowState = () => {
    if (!window.game) return;
    const s = window.game.state;
    s.screen = screen;
    s.score = simState.efficiencyScore;
    s.lives = simState.stars;
    s.day = simState.day;
    s.timeOfDay = Number(simState.timeOfDay.toFixed(2));
    s.outdoorTemp = Number(simState.outdoorTemp.toFixed(1));
    s.indoorTemp = Number(simState.indoorTemp.toFixed(1));
    s.totalKwh = Number(simState.totalKwh.toFixed(2));
    s.budget = Math.round(simState.budget);
    s.thermalMode = thermalMode;
    s.alarms = simState.alarms.length;
    s.heatwaveActive = simState.heatwave.active;
    s.player = {
      x: Number(camera.position.x.toFixed(2)),
      y: Number(camera.position.y.toFixed(2)),
      z: Number(camera.position.z.toFixed(2)),
    };
  };

  window.game = {
    state: {
      screen,
      score: 100,
      lives: 3,
      day: 1,
      timeOfDay: 7.5,
      outdoorTemp: 25.5,
      indoorTemp: 23.8,
      totalKwh: 0,
      budget: simState.budget,
      thermalMode,
      alarms: 0,
      heatwaveActive: false,
      player: { x: 10.8, y: 7.6, z: 11.4 },
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        const res = stepSimulation(simState, design, dt);
        if (res.challengeCompleted) {
          screen = 'summary';
          hud.showSummary(simState);
          break;
        }
      }
      houseRig.updateFromState(simState, design, thermalBlendCurrent, 0);
      hud.updateTelemetry(simState, design, thermalMode);
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
      syncWindowState();
    },
    pause() {
      simState.simSpeed = 0;
    },
    resume() {
      simState.simSpeed = lastSpeed || 1;
    },
    setThermalMode(mode: ThermalViewMode) {
      setThermalMode(mode, false);
      thermalBlendCurrent = thermalBlendTarget;
      syncWindowState();
    },
    setDesign(partial: Partial<DesignParams>) {
      Object.assign(design, partial);
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
      syncWindowState();
    },
    startGame() {
      screen = 'playing';
      frameGameplayCamera();
      hud.setScreen('playing');
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
      syncWindowState();
    },
  };

  // Initial pose & WebGL2 Shader Warmup before enabling Start CTA
  houseRig.updateFromState(simState, design, 0, 0);
  await warmupShaders({ renderer, scene, camera });
  hud.setReady();

  // 9. Main Render & Simulation Loop (THREE.Timer)
  const timer = new THREE.Timer();
  let elapsed = 0;
  let hudAccum = 0;
  let alarmBeepCooldown = 0;

  const zenithDay = new THREE.Color('#194680');
  const horizonDay = new THREE.Color('#6ca8d4');
  const zenithHot = new THREE.Color('#472038');
  const horizonHot = new THREE.Color('#d9783e');
  const zenithNight = new THREE.Color('#091326');
  const horizonNight = new THREE.Color('#182e4d');
  const tmpColor = new THREE.Color();

  const animate = (now: number) => {
    requestAnimationFrame(animate);
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);
    elapsed += dt;
    alarmBeepCooldown = Math.max(0, alarmBeepCooldown - dt);

    // Smoothly blend Thermal Camera shader uniform
    thermalBlendCurrent += (thermalBlendTarget - thermalBlendCurrent) * Math.min(1, dt * 8.0);

    if (screen === 'title') {
      // Gentle cinematic sway framing the open cutaway corner on the right side of the title screen
      const angle = 0.78 + Math.sin(elapsed * 0.28) * 0.32;
      camera.position.set(Math.cos(angle) * 14.5, 7.6, Math.sin(angle) * 14.5);
      camera.lookAt(-1.6, 1.5, 0.2);
    } else {
      controls.update();
    }

    if (screen === 'playing') {
      const stepRes = stepSimulation(simState, design, dt);
      if (stepRes.heatwaveWarningStarted || stepRes.heatwaveStarted) {
        audio.playSfx('heatwave');
      }
      if (stepRes.newCriticalAlarm && alarmBeepCooldown <= 0) {
        audio.playSfx('alarm');
        alarmBeepCooldown = 4.0;
      }
      if (stepRes.dayCompleted && !stepRes.challengeCompleted) {
        audio.playSfx('complete');
        hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
      }
      if (stepRes.challengeCompleted) {
        audio.playSfx('complete');
        screen = 'summary';
        hud.showSummary(simState);
      }
    }

    // Update dynamic lighting & sky atmosphere from solar elevation + heatwave
    const dayFactor = Math.max(0, Math.min(1, (simState.sunElevationDeg + 6) / 42));
    const heatFactor = simState.heatwave.active ? 0.65 : simState.heatwave.warning ? 0.25 : 0;

    tmpColor.copy(zenithNight).lerp(zenithDay, dayFactor).lerp(zenithHot, heatFactor * dayFactor);
    skyUniforms.uZenith.value.copy(tmpColor);

    tmpColor.copy(horizonNight).lerp(horizonDay, dayFactor).lerp(horizonHot, heatFactor * dayFactor);
    skyUniforms.uHorizon.value.copy(tmpColor);
    (scene.fog as THREE.FogExp2).color.copy(tmpColor).multiplyScalar(0.45);

    const [sx, sy, sz] = simState.sunDir;
    sunLight.position.set(sx * 18, Math.max(3.5, sy * 18), sz * 18);
    sunLight.intensity = 0.55 + dayFactor * (2.3 + heatFactor * 0.7);
    sunLight.color.setHSL(0.11 - heatFactor * 0.05, 0.35 + (1 - dayFactor) * 0.45, 0.92);
    hemiLight.intensity = 0.85 + dayFactor * 0.55;

    // Update 3D House & Animated Heat-Flow Arrows
    houseRig.updateFromState(simState, design, thermalBlendCurrent, elapsed);
    heatFlows.update(simState, design, dt, thermalBlendCurrent);

    renderer.render(scene, camera);

    // Update HUD at ~15 Hz + projected alarm pins every frame
    if (screen === 'playing') {
      hud.updateAlarmPins(simState, camera, houseRig.getWorldPoint);
      hudAccum += dt;
      if (hudAccum >= 0.065) {
        hudAccum = 0;
        hud.updateTelemetry(simState, design, thermalMode);
        syncWindowState();
      }
    }
  };

  requestAnimationFrame(animate);
}

bootstrap();
