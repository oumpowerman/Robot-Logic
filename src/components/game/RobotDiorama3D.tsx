import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  CloudRain,
  Eye,
  Flower2,
  Leaf,
  Maximize2,
  Minimize2,
  Orbit,
  Play,
  RotateCcw,
  SkipForward,
  Snowflake,
  Sparkles,
  Sun,
  Video,
} from 'lucide-react';
import type {
  Direction,
  RobotCosmetics,
  StageDefinition,
} from '../../types/game.ts';
import {
  createContactShadowTexture,
  WORLD_3D_THEMES,
} from '../../game/three/biomeThemes.ts';
import {
  buildProceduralRobot,
  type ProceduralRobotHandle,
} from '../../game/three/robotBuilder.ts';
import {
  buildStageDiorama,
  directionToYaw,
  gridToWorld,
  type StageDioramaHandle,
} from '../../game/three/dioramaBuilder.ts';
import {
  CameraDirector4D,
  VfxSystem4D,
  type CameraPresetMode,
  type CutsceneType,
} from '../../game/three/vfxAndCamera.ts';
import {
  resolveSeasonForStage,
  SEASON_OPTIONS,
  SEASON_VISUAL_PROFILES,
  SeasonWeatherSystem,
  type SeasonId,
  type SeasonSelection,
} from '../../game/three/seasonWeather.ts';
import { soundEngine } from '../../game/sound.ts';

export interface RobotDiorama3DProps {
  stage: StageDefinition;
  robotRow: number;
  robotCol: number;
  robotDir: Direction;
  robotConfig: RobotCosmetics;
  collectedCrystals: string[];
  switchesPressed: string[];
  doorsOpened: boolean;
  unlockedQuizGates: string[];
  statusEvent?: string;
  isCinemaExpanded?: boolean;
  onToggleCinemaExpanded?: () => void;
  onFallbackTo2D?: () => void;
  onRun?: () => void;
  onReset?: () => void;
  isRunning?: boolean;
}

const _targetPos = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _startWorldPos = new THREE.Vector3();
const _goalWorldPos = new THREE.Vector3();

// Pre-allocated scratch colors for zero-GC seasonal sky, fog & light interpolation
const _skyTarget = new THREE.Color();
const _fogTarget = new THREE.Color();
const _keyTarget = new THREE.Color();
const _hemiSkyTarget = new THREE.Color();
const _hemiGroundTarget = new THREE.Color();
const _rimTarget = new THREE.Color();
const _seasonScratch = new THREE.Color();

const SEASON_PREF_KEY = 'robot_4d_season_pref';
const VALID_SELECTIONS: ReadonlySet<string> = new Set([
  'auto',
  'spring',
  'summer',
  'rainy',
  'autumn',
  'winter',
]);

function loadSavedSeasonPref(): SeasonSelection {
  try {
    const raw = window.localStorage.getItem(SEASON_PREF_KEY);
    if (raw && VALID_SELECTIONS.has(raw)) {
      return raw as SeasonSelection;
    }
  } catch {
    // Ignore storage errors in restricted iframes
  }
  return 'auto';
}

function renderSeasonIcon(season: SeasonId, className = 'w-3 h-3 shrink-0') {
  switch (season) {
    case 'spring':
      return <Flower2 className={className} />;
    case 'summer':
      return <Sun className={className} />;
    case 'rainy':
      return <CloudRain className={className} />;
    case 'autumn':
      return <Leaf className={className} />;
    case 'winter':
      return <Snowflake className={className} />;
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleDelta(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export const RobotDiorama3D: React.FC<RobotDiorama3DProps> = ({
  stage,
  robotRow,
  robotCol,
  robotDir,
  robotConfig,
  collectedCrystals,
  switchesPressed,
  doorsOpened,
  unlockedQuizGates,
  statusEvent,
  isCinemaExpanded = false,
  onToggleCinemaExpanded,
  onFallbackTo2D,
  onRun,
  onReset,
  isRunning = false,
}) => {
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const [cameraMode, setCameraMode] = useState<CameraPresetMode>('orbit');
  const [activeCutscene, setActiveCutscene] = useState<CutsceneType>('idle');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [seasonSelection, setSeasonSelection] = useState<SeasonSelection>(loadSavedSeasonPref);
  const [seasonMenuOpen, setSeasonMenuOpen] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const activeSeason: SeasonId = resolveSeasonForStage(seasonSelection, stage.worldId);
  const activeSeasonMeta =
    SEASON_OPTIONS.find((opt) => opt.id === activeSeason) ?? SEASON_OPTIONS[0];

  // Mutable refs for live game props so React renders never recreate the WebGL scene
  const livePropsRef = useRef({
    stage,
    robotRow,
    robotCol,
    robotDir,
    robotConfig,
    collectedSet: new Set(collectedCrystals),
    switchesSet: new Set(switchesPressed),
    doorsOpened,
    unlockedQuizSet: new Set(unlockedQuizGates),
    statusEvent,
    activeSeason,
  });
  livePropsRef.current = {
    stage,
    robotRow,
    robotCol,
    robotDir,
    robotConfig,
    collectedSet: new Set(collectedCrystals),
    switchesSet: new Set(switchesPressed),
    doorsOpened,
    unlockedQuizSet: new Set(unlockedQuizGates),
    statusEvent,
    activeSeason,
  };

  // Handles exposed from the persistent WebGL lifecycle
  const sceneCtrlRef = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    keyLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    rimLight: THREE.DirectionalLight;
    director: CameraDirector4D;
    vfx: VfxSystem4D;
    shadowTex: THREE.CanvasTexture;
    diorama: StageDioramaHandle | null;
    robot: ProceduralRobotHandle | null;
    robotCurrentPos: THREE.Vector3;
    robotCurrentYaw: number;
    jumpProgress: number;
    bumpProgress: number;
    pitFallProgress: number;
    victoryMode: boolean;
    victoryConfettiAcc: number;
    trailAcc: number;
    lastStageKey: string;
    lastRobotKey: string;
    lastEventKey: string;
    lastCoords: { r: number; c: number };
    rebuildStage: (st: StageDefinition, playIntro: boolean) => void;
    rebuildRobot: (cfg: RobotCosmetics) => void;
  } | null>(null);

  // Initialize Three.js WebGLRenderer, Lights, Controls & Render Loop ONCE
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = host.getBoundingClientRect();
    const initW = Math.max(120, rect.width || 480);
    const initH = Math.max(120, rect.height || 320);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    host.appendChild(renderer.domElement);

    // WebGL Context Loss & Restore Safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const initTheme = WORLD_3D_THEMES[livePropsRef.current.stage.worldId] ?? WORLD_3D_THEMES[1];
    scene.background = new THREE.Color(initTheme.skyHex);
    scene.fog = new THREE.FogExp2(initTheme.fogHex, initTheme.fogDensity);

    // Mandatory Studio PBR Environment Map (RoomEnvironment + PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // 3-Point Pastel Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      initTheme.hemiSkyHex,
      initTheme.hemiGroundHex,
      initTheme.hemiIntensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      initTheme.keyLightHex,
      initTheme.keyIntensity
    );
    keyLight.position.set(7.5, 13.5, 8.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    const shadowBound = 8.5;
    keyLight.shadow.camera.left = -shadowBound;
    keyLight.shadow.camera.right = shadowBound;
    keyLight.shadow.camera.top = shadowBound;
    keyLight.shadow.camera.bottom = -shadowBound;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initTheme.rimLightHex, 0.75);
    rimLight.position.set(-8, 6.5, -8.5);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 120);
    const controls = new OrbitControls(camera, renderer.domElement);
    const director = new CameraDirector4D(
      camera,
      controls,
      isSoftwareGl,
      (nextCutscene) => setActiveCutscene(nextCutscene)
    );

    const vfx = new VfxSystem4D();
    scene.add(vfx.group);

    const weather = new SeasonWeatherSystem(isSoftwareGl);
    scene.add(weather.group);

    const shadowTex = createContactShadowTexture();
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const ctrl = {
      scene,
      renderer,
      camera,
      keyLight,
      hemiLight,
      rimLight,
      director,
      vfx,
      shadowTex,
      diorama: null as StageDioramaHandle | null,
      robot: null as ProceduralRobotHandle | null,
      robotCurrentPos: new THREE.Vector3(),
      robotCurrentYaw: directionToYaw(livePropsRef.current.robotDir),
      jumpProgress: 1,
      bumpProgress: 1,
      pitFallProgress: 1,
      victoryMode: false,
      victoryConfettiAcc: 0,
      trailAcc: 0,
      lastStageKey: '',
      lastRobotKey: '',
      lastEventKey: '',
      lastCoords: {
        r: livePropsRef.current.robotRow,
        c: livePropsRef.current.robotCol,
      },
      rebuildStage: (st: StageDefinition, playIntro: boolean) => {
        if (ctrl.diorama) {
          scene.remove(ctrl.diorama.root);
          ctrl.diorama.dispose();
        }
        const built = buildStageDiorama(st, maxAnisotropy, shadowTex);
        ctrl.diorama = built;
        scene.add(built.root);

        // Sync blended biome + seasonal atmosphere & 3-point lights cleanly on stage load
        const sp = SEASON_VISUAL_PROFILES[livePropsRef.current.activeSeason];
        _skyTarget
          .setHex(built.theme.skyHex)
          .lerp(_seasonScratch.setHex(sp.skyHex), sp.skyBlend);
        scene.background = _skyTarget.clone();
        _fogTarget
          .setHex(built.theme.fogHex)
          .lerp(_seasonScratch.setHex(sp.fogHex), sp.skyBlend);
        scene.fog = new THREE.FogExp2(
          _fogTarget.getHex(),
          THREE.MathUtils.lerp(built.theme.fogDensity, sp.fogDensity, sp.skyBlend)
        );
        keyLight.color
          .setHex(built.theme.keyLightHex)
          .lerp(_seasonScratch.setHex(sp.keyLightHex), 0.72);
        keyLight.intensity = THREE.MathUtils.lerp(built.theme.keyIntensity, sp.keyIntensity, 0.72);
        hemiLight.color
          .setHex(built.theme.hemiSkyHex)
          .lerp(_seasonScratch.setHex(sp.hemiSkyHex), 0.72);
        hemiLight.groundColor
          .setHex(built.theme.hemiGroundHex)
          .lerp(_seasonScratch.setHex(sp.hemiGroundHex), 0.72);
        hemiLight.intensity = THREE.MathUtils.lerp(
          built.theme.hemiIntensity,
          sp.hemiIntensity,
          0.72
        );
        rimLight.color
          .setHex(built.theme.rimLightHex)
          .lerp(_seasonScratch.setHex(sp.rimLightHex), 0.65);

        director.configureStageBounds(st.rows, st.cols);
        weather.configureBounds(st.rows, st.cols);
        weather.setSeason(livePropsRef.current.activeSeason, true);

        gridToWorld(
          livePropsRef.current.robotRow,
          livePropsRef.current.robotCol,
          st.rows,
          st.cols,
          ctrl.robotCurrentPos
        );
        ctrl.robotCurrentYaw = directionToYaw(livePropsRef.current.robotDir);
        ctrl.victoryMode = false;
        ctrl.jumpProgress = 1;
        ctrl.bumpProgress = 1;
        ctrl.pitFallProgress = 1;

        if (ctrl.robot) {
          ctrl.robot.root.position.copy(ctrl.robotCurrentPos);
          ctrl.robot.root.rotation.y = ctrl.robotCurrentYaw;
        }

        if (playIntro) {
          gridToWorld(st.start.row, st.start.col, st.rows, st.cols, _startWorldPos);
          gridToWorld(st.goal.row, st.goal.col, st.rows, st.cols, _goalWorldPos);
          director.startIntroFlyover(_startWorldPos, _goalWorldPos);
        } else {
          director.applyPreset(director.mode, true);
        }
      },
      rebuildRobot: (cfg: RobotCosmetics) => {
        if (ctrl.robot) {
          scene.remove(ctrl.robot.root);
          ctrl.robot.dispose();
        }
        const built = buildProceduralRobot(cfg, shadowTex);
        ctrl.robot = built;
        built.root.position.copy(ctrl.robotCurrentPos);
        built.root.rotation.y = ctrl.robotCurrentYaw;
        scene.add(built.root);
      },
    };

    sceneCtrlRef.current = ctrl;

    // Initial build + Intro Flyover Cutscene
    const initialStage = livePropsRef.current.stage;
    ctrl.lastStageKey = `${initialStage.stageNumber}-${initialStage.isDaily ? 'daily' : 'main'}-${initialStage.rows}x${initialStage.cols}`;
    ctrl.lastRobotKey = JSON.stringify(livePropsRef.current.robotConfig);
    ctrl.rebuildRobot(livePropsRef.current.robotConfig);
    ctrl.rebuildStage(initialStage, true);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ResizeObserver for crisp viewport fit (supports both split pane & fullscreen cinema toggle)
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(120, Math.floor(entry.contentRect.width));
      const h = Math.max(120, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(host);

    // Render loop with software-WebGL fence pacing (afterDraw)
    const clock = new THREE.Clock();
    let disposed = false;
    let frameId = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;

      const dt = Math.min(0.05, clock.getDelta() || 0.016);
      const elapsed = clock.getElapsedTime();
      const live = livePropsRef.current;

      // Smoothly interpolate robot position & facing yaw
      gridToWorld(
        live.robotRow,
        live.robotCol,
        live.stage.rows,
        live.stage.cols,
        _targetPos
      );
      _prevPos.copy(ctrl.robotCurrentPos);

      const moveAlpha = 1 - Math.exp(-12 * dt);
      ctrl.robotCurrentPos.lerp(_targetPos, moveAlpha);

      const moveDist = _prevPos.distanceTo(ctrl.robotCurrentPos);
      const targetYaw = directionToYaw(live.robotDir);
      const yawDelta = shortestAngleDelta(ctrl.robotCurrentYaw, targetYaw);
      ctrl.robotCurrentYaw += yawDelta * (1 - Math.exp(-14 * dt));

      if (ctrl.robot) {
        const rb = ctrl.robot;
        rb.root.position.set(
          ctrl.robotCurrentPos.x,
          0,
          ctrl.robotCurrentPos.z
        );
        rb.root.rotation.y = ctrl.robotCurrentYaw;

        // Wheel spin & arm swing proportional to motion
        const speedSpin = moveDist * 14;
        rb.leftWheel.rotation.x += speedSpin;
        rb.rightWheel.rotation.x += speedSpin;

        // Idle hover breathing + jump arc + bump recoil + pit fall + victory spin-jump
        let bodyY = 0.46 + Math.sin(elapsed * 3.2) * 0.025;
        let tiltX = Math.min(0.22, moveDist * 1.4);
        let tiltZ = THREE.MathUtils.clamp(-yawDelta * 0.35, -0.25, 0.25);

        if (ctrl.jumpProgress < 1) {
          ctrl.jumpProgress = Math.min(1, ctrl.jumpProgress + dt * 2.5);
          const arc = Math.sin(ctrl.jumpProgress * Math.PI);
          bodyY += arc * 0.92;
          tiltX = -0.22 * (1 - ctrl.jumpProgress);
          rb.contactShadow.scale.setScalar(1 - arc * 0.38);
        } else if (ctrl.pitFallProgress < 1) {
          ctrl.pitFallProgress = Math.min(1, ctrl.pitFallProgress + dt * 2.2);
          const drop = Math.sin(ctrl.pitFallProgress * Math.PI);
          bodyY -= drop * 0.55;
          tiltX = drop * 0.6;
        } else {
          rb.contactShadow.scale.setScalar(1);
        }

        if (ctrl.bumpProgress < 1) {
          ctrl.bumpProgress = Math.min(1, ctrl.bumpProgress + dt * 3.5);
          const recoil = Math.sin(ctrl.bumpProgress * Math.PI * 2) * (1 - ctrl.bumpProgress);
          tiltX = -recoil * 0.4;
        }

        if (ctrl.victoryMode) {
          const hop = Math.abs(Math.sin(elapsed * 5.2)) * 0.42;
          bodyY = 0.48 + hop;
          rb.bodyGroup.rotation.y = Math.sin(elapsed * 3.8) * 0.7;
          rb.leftArm.rotation.x = -Math.PI * 0.75 + Math.sin(elapsed * 8) * 0.2;
          rb.rightArm.rotation.x = -Math.PI * 0.75 - Math.sin(elapsed * 8) * 0.2;
          ctrl.victoryConfettiAcc += dt;
          if (ctrl.victoryConfettiAcc > 0.22) {
            ctrl.victoryConfettiAcc = 0;
            vfx.emitVictoryFountain(ctrl.robotCurrentPos.x, ctrl.robotCurrentPos.z, 6);
          }
        } else {
          rb.bodyGroup.rotation.y = THREE.MathUtils.damp(rb.bodyGroup.rotation.y, 0, 10, dt);
          const armSwing = Math.sin(elapsed * 9) * Math.min(0.45, moveDist * 3.5);
          rb.leftArm.rotation.x = armSwing;
          rb.rightArm.rotation.x = -armSwing;
        }

        rb.bodyGroup.position.y = bodyY;
        rb.bodyGroup.rotation.x = THREE.MathUtils.damp(rb.bodyGroup.rotation.x, tiltX, 12, dt);
        rb.bodyGroup.rotation.z = THREE.MathUtils.damp(rb.bodyGroup.rotation.z, tiltZ, 12, dt);

        // Animate halo / antenna subtle bobbing
        if (live.robotConfig.hat === 'halo') {
          rb.headAccessory.rotation.y = elapsed * 1.4;
          rb.headAccessory.position.y = 0.34 + Math.sin(elapsed * 3.8) * 0.035;
        } else if (live.robotConfig.hat === 'none') {
          rb.headAccessory.rotation.z = Math.sin(elapsed * 4.5) * 0.08 + tiltZ * 0.6;
        }

        // Emit cosmetic trail particles while moving
        if (moveDist > 0.015 || ctrl.jumpProgress < 1) {
          ctrl.trailAcc += dt;
          if (ctrl.trailAcc > 0.045) {
            ctrl.trailAcc = 0;
            const backX = ctrl.robotCurrentPos.x - Math.sin(ctrl.robotCurrentYaw) * 0.32;
            const backZ = ctrl.robotCurrentPos.z - Math.cos(ctrl.robotCurrentYaw) * 0.32;
            vfx.emitTrail(backX, bodyY - 0.35, backZ, live.robotConfig.trail);
          }
        }
      }

      // Smoothly transition sky, fog & 3-point lighting toward active season
      if (ctrl.diorama) {
        const theme = ctrl.diorama.theme;
        const sp = SEASON_VISUAL_PROFILES[live.activeSeason];
        const atmoAlpha = 1 - Math.exp(-4.0 * dt);

        _skyTarget
          .setHex(theme.skyHex)
          .lerp(_seasonScratch.setHex(sp.skyHex), sp.skyBlend);
        if (scene.background instanceof THREE.Color) {
          scene.background.lerp(_skyTarget, atmoAlpha);
        }

        if (scene.fog instanceof THREE.FogExp2) {
          _fogTarget
            .setHex(theme.fogHex)
            .lerp(_seasonScratch.setHex(sp.fogHex), sp.skyBlend);
          scene.fog.color.lerp(_fogTarget, atmoAlpha);
          const targetDensity = THREE.MathUtils.lerp(
            theme.fogDensity,
            sp.fogDensity,
            sp.skyBlend
          );
          scene.fog.density = THREE.MathUtils.damp(scene.fog.density, targetDensity, 4.0, dt);
        }

        _keyTarget
          .setHex(theme.keyLightHex)
          .lerp(_seasonScratch.setHex(sp.keyLightHex), 0.72);
        keyLight.color.lerp(_keyTarget, atmoAlpha);
        keyLight.intensity = THREE.MathUtils.damp(
          keyLight.intensity,
          THREE.MathUtils.lerp(theme.keyIntensity, sp.keyIntensity, 0.72),
          4.0,
          dt
        );

        _hemiSkyTarget
          .setHex(theme.hemiSkyHex)
          .lerp(_seasonScratch.setHex(sp.hemiSkyHex), 0.72);
        hemiLight.color.lerp(_hemiSkyTarget, atmoAlpha);
        _hemiGroundTarget
          .setHex(theme.hemiGroundHex)
          .lerp(_seasonScratch.setHex(sp.hemiGroundHex), 0.72);
        hemiLight.groundColor.lerp(_hemiGroundTarget, atmoAlpha);
        hemiLight.intensity = THREE.MathUtils.damp(
          hemiLight.intensity,
          THREE.MathUtils.lerp(theme.hemiIntensity, sp.hemiIntensity, 0.72),
          4.0,
          dt
        );

        _rimTarget
          .setHex(theme.rimLightHex)
          .lerp(_seasonScratch.setHex(sp.rimLightHex), 0.65);
        rimLight.color.lerp(_rimTarget, atmoAlpha);
      }

      // Update stage interactive 3D props & seasonal surfaces (wet sheen, snow caps)
      ctrl.diorama?.update(elapsed, dt, {
        collectedCrystals: live.collectedSet,
        switchesPressed: live.switchesSet,
        doorsOpened: live.doorsOpened,
        unlockedQuizGates: live.unlockedQuizSet,
        robotRow: live.robotRow,
        robotCol: live.robotCol,
        robotDir: live.robotDir,
        season: live.activeSeason,
      });

      // Update 4D particle VFX, Seasonal Weather & Camera Director
      weather.setSeason(live.activeSeason);
      weather.update(elapsed, dt);
      vfx.update(dt);
      director.update(dt, ctrl.robotCurrentPos, ctrl.robotCurrentYaw);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      ctrl.diorama?.dispose();
      ctrl.robot?.dispose();
      weather.dispose();
      vfx.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      sceneCtrlRef.current = null;
    };
  }, []);

  // React to Stage changes without tearing down WebGL context
  useEffect(() => {
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;
    const nextKey = `${stage.stageNumber}-${stage.isDaily ? 'daily' : 'main'}-${stage.rows}x${stage.cols}`;
    if (nextKey !== ctrl.lastStageKey) {
      ctrl.lastStageKey = nextKey;
      ctrl.lastCoords = { r: robotRow, c: robotCol };
      ctrl.rebuildStage(stage, true);
    }
  }, [stage, robotRow, robotCol]);

  // React to Robot Cosmetic changes in real time
  useEffect(() => {
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;
    const nextKey = JSON.stringify(robotConfig);
    if (nextKey !== ctrl.lastRobotKey) {
      ctrl.lastRobotKey = nextKey;
      ctrl.rebuildRobot(robotConfig);
    }
  }, [robotConfig]);

  // React to Game Simulation Events -> Trigger 4D VFX & Cutscenes!
  useEffect(() => {
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;

    const eventKey = `${stage.stageNumber}:${robotRow},${robotCol}:${statusEvent ?? ''}:${collectedCrystals.length}:${switchesPressed.length}:${doorsOpened ? 1 : 0}`;
    if (eventKey === ctrl.lastEventKey) return;
    ctrl.lastEventKey = eventKey;

    gridToWorld(robotRow, robotCol, stage.rows, stage.cols, _targetPos);
    const prevR = ctrl.lastCoords.r;
    const prevC = ctrl.lastCoords.c;
    ctrl.lastCoords = { r: robotRow, c: robotCol };

    if (!statusEvent) {
      ctrl.victoryMode = false;
      return;
    }

    if (statusEvent === 'jump') {
      ctrl.jumpProgress = 0;
      ctrl.vfx.emitJumpBurst(_targetPos.x, _targetPos.z);
    } else if (statusEvent === 'collect') {
      ctrl.vfx.emitCrystalBurst(_targetPos.x, _targetPos.z);
    } else if (statusEvent === 'switch') {
      ctrl.vfx.emitSwitchAndDoorsBurst(
        _targetPos.x,
        _targetPos.z,
        ctrl.diorama?.doorWorldPositions ?? []
      );
    } else if (statusEvent === 'portal') {
      // Emit 4D shockwave at origin AND snap robot into destination with warp beam
      gridToWorld(prevR, prevC, stage.rows, stage.cols, _prevPos);
      ctrl.vfx.emitWarp4DBurst(_prevPos.x, _prevPos.z);
      ctrl.robotCurrentPos.copy(_targetPos);
      ctrl.vfx.emitWarp4DBurst(_targetPos.x, _targetPos.z);
    } else if (statusEvent === 'bump_wall') {
      ctrl.bumpProgress = 0;
      ctrl.director.triggerShake(0.2);
      ctrl.vfx.emitBumpSparks(_targetPos.x, _targetPos.z);
    } else if (statusEvent === 'fell_pit') {
      ctrl.pitFallProgress = 0;
      ctrl.director.triggerShake(0.26);
      ctrl.vfx.emitBumpSparks(_targetPos.x, _targetPos.z);
    } else if (statusEvent === 'goal') {
      ctrl.victoryMode = true;
      ctrl.vfx.emitVictoryFountain(_targetPos.x, _targetPos.z, 26);
      ctrl.director.startVictoryOrbit(_targetPos);
    }
  }, [
    stage.stageNumber,
    stage.rows,
    stage.cols,
    robotRow,
    robotCol,
    statusEvent,
    collectedCrystals.length,
    switchesPressed.length,
    doorsOpened,
  ]);

  const handleSelectCamera = useCallback((mode: CameraPresetMode) => {
    soundEngine.playClick();
    setCameraMode(mode);
    sceneCtrlRef.current?.director.applyPreset(mode, false);
  }, []);

  const handleReplayCutscene = useCallback(() => {
    soundEngine.playClick();
    const ctrl = sceneCtrlRef.current;
    if (!ctrl) return;
    const st = livePropsRef.current.stage;
    gridToWorld(st.start.row, st.start.col, st.rows, st.cols, _startWorldPos);
    gridToWorld(st.goal.row, st.goal.col, st.rows, st.cols, _goalWorldPos);
    ctrl.director.startIntroFlyover(_startWorldPos, _goalWorldPos);
  }, []);

  const handleResetView = useCallback(() => {
    soundEngine.playClick();
    setCameraMode('orbit');
    sceneCtrlRef.current?.director.applyPreset('orbit', false);
  }, []);

  const handleSkipCutscene = useCallback(() => {
    soundEngine.playClick();
    sceneCtrlRef.current?.director.skipCutscene();
  }, []);

  const handleSelectSeason = useCallback((next: SeasonSelection) => {
    soundEngine.playClick();
    setSeasonSelection(next);
    setSeasonMenuOpen(false);
    try {
      window.localStorage.setItem(SEASON_PREF_KEY, next);
    } catch {
      // Ignore storage errors in restricted iframes
    }
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 bg-[#F4F7FE] text-center">
        <p className="text-sm font-bold text-slate-700">
          อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการแสดงผล 3D WebGL ชั่วคราว
        </p>
        {onFallbackTo2D && (
          <button
            type="button"
            onClick={onFallbackTo2D}
            className="px-4 py-2 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs font-bold transition-colors"
          >
            สลับกลับเป็นมุมมอง 2D
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#EEF6FF]">
      {/* Dedicated Isolated WebGL Canvas Host (zero sibling React churn inside) */}
      <div ref={canvasHostRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Cutscene Indicator (Only visible while Cutscene is actively running) */}
      {activeCutscene !== 'idle' && (
        <div
          className="absolute top-2.5 left-2.5 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#DCE4F5] shadow-sm text-xs font-semibold text-slate-800"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
        >
          <Clapperboard className="w-3.5 h-3.5 text-[#5658E5] shrink-0" />
          <span className="whitespace-nowrap">
            {activeCutscene === 'intro_flyover'
              ? 'คัทซีนสำรวจด่าน 4D'
              : 'คัทซีนฉลองชัยชนะ'}
          </span>
          <button
            type="button"
            onClick={handleSkipCutscene}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EEF0FF] hover:bg-[#DFE3FF] text-[#4648CC] text-[11px] font-bold transition-colors whitespace-nowrap"
          >
            <SkipForward className="w-3 h-3" />
            ข้าม
          </button>
        </div>
      )}

      {/* Cinema Mode Quick Playback Controls (Only shown when Expanded Fullscreen) */}
      {isCinemaExpanded && (onRun || onReset) && (
        <div
          className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 p-1.5 rounded-xl border border-[#DCE4F5] shadow-sm"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.94)' }}
        >
          {onRun && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => {
                soundEngine.playClick();
                onRun();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isRunning ? 'กำลังรัน...' : 'รันโค้ด'}
            </button>
          )}
          {onReset && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onReset();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              รีเซ็ต
            </button>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Center Occlusion, No backdrop-filter) */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96%]">
        {/* Compact Season Picker Popover Bar (Opens right above the dock when toggled) */}
        {!dockCollapsed && seasonMenuOpen && (
          <div
            className="mb-1.5 flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl border border-[#D7E0F4] shadow-md"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.96)' }}
            role="radiogroup"
            aria-label="เลือกฤดูกาลในฉาก 4D"
          >
            <button
              type="button"
              onClick={() => handleSelectSeason('auto')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                seasonSelection === 'auto'
                  ? 'bg-[#5658E5] text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-[#F1F5FB] hover:text-slate-900'
              }`}
              title={`ปรับฤดูกาลอัตโนมัติตามดินแดน (ด่านนี้: ${activeSeasonMeta.label})`}
            >
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>อัตโนมัติ</span>
            </button>

            <div className="w-px h-4 bg-[#DCE4F5] mx-0.5" aria-hidden="true" />

            {SEASON_OPTIONS.map((opt) => {
              const isSelected = seasonSelection === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectSeason(opt.id)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-[#F1F5FB] hover:text-slate-950'
                  }`}
                  style={isSelected ? { backgroundColor: opt.accentHex } : undefined}
                  title={`${opt.label} — ${opt.description}`}
                >
                  {renderSeasonIcon(opt.id, 'w-3 h-3 shrink-0')}
                  <span>{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setDockCollapsed((prev) => {
              const next = !prev;
              if (next) setSeasonMenuOpen(false);
              return next;
            });
          }}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-t-lg border border-b-0 border-[#D7E0F4] text-[10px] font-semibold text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
          aria-label={dockCollapsed ? 'แสดงแถบควบคุมกล้อง 4D' : 'ซ่อนแถบควบคุมกล้อง 4D'}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>กล้อง 4D · {activeSeasonMeta.shortLabel}</span>
            </>
          ) : (
            <ChevronDown className="w-3 h-3" />
          )}
        </button>

        {!dockCollapsed && (
          <div
            className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-1 p-1 rounded-xl border border-[#D7E0F4] shadow-md"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.94)' }}
          >
            {/* Camera Mode Segmented Control */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F1F5FB]">
              <button
                type="button"
                onClick={() => handleSelectCamera('orbit')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  cameraMode === 'orbit'
                    ? 'bg-[#5658E5] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="ลากหมุนรอบแผนที่ 360 องศา และซูมเข้า-ออกได้อิสระ"
              >
                <Orbit className="w-3 h-3 shrink-0" />
                <span>อิสระ 360°</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectCamera('top')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  cameraMode === 'top'
                    ? 'bg-[#5658E5] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="มุมสูงสำหรับวางแผนเส้นทาง"
              >
                <Eye className="w-3 h-3 shrink-0" />
                <span>มุมสูง</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectCamera('follow')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  cameraMode === 'follow'
                    ? 'bg-[#5658E5] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="กล้องมุมมองบุคคลที่ 3 วิ่งตามหลังหุ่นยนต์"
              >
                <Video className="w-3 h-3 shrink-0" />
                <span>ตามหลังหุ่น</span>
              </button>
            </div>

            <div className="hidden sm:block w-px h-5 bg-[#DCE4F5]" aria-hidden="true" />

            {/* Season Selector Toggle Button */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSeasonMenuOpen((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap border ${
                seasonMenuOpen
                  ? 'border-[#5658E5] bg-[#EEF0FF] text-[#4648CC]'
                  : 'border-[#DCE4F5] bg-[#F8FAFF] text-slate-700 hover:bg-[#EEF2FF]'
              }`}
              title={`ฤดูกาลปัจจุบัน: ${activeSeasonMeta.label} (${
                seasonSelection === 'auto' ? 'อัตโนมัติตามดินแดน' : 'เลือกเอง'
              }) — กดเพื่อเปลี่ยนฤดูกาล`}
            >
              <span style={{ color: activeSeasonMeta.accentHex }}>
                {renderSeasonIcon(activeSeason, 'w-3.5 h-3.5 shrink-0')}
              </span>
              <span>{activeSeasonMeta.shortLabel}</span>
              {seasonSelection === 'auto' && (
                <span className="text-[9px] font-bold text-slate-400">อัตโนมัติ</span>
              )}
            </button>

            <div className="hidden sm:block w-px h-5 bg-[#DCE4F5]" aria-hidden="true" />

            {/* Cutscene, Reset, and Fullscreen Cinema Controls */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleReplayCutscene}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-700 hover:bg-[#EEF2FF] hover:text-[#4648CC] transition-colors whitespace-nowrap"
                title="เล่นคัทซีนบินสำรวจด่าน"
              >
                <Clapperboard className="w-3 h-3 shrink-0" />
                <span className="hidden sm:inline">คัทซีน</span>
              </button>

              <button
                type="button"
                onClick={handleResetView}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-700 hover:bg-[#EEF2FF] hover:text-[#4648CC] transition-colors whitespace-nowrap"
                title="จัดกึ่งกลางมุมกล้อง"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span className="hidden md:inline">รีเซ็ต</span>
              </button>

              {onToggleCinemaExpanded && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onToggleCinemaExpanded();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-[#EEF0FF] hover:bg-[#E0E4FF] text-[#4648CC] transition-colors whitespace-nowrap"
                  title={isCinemaExpanded ? 'ออกจากโหมดเต็มจอ' : 'ขยายดูฉาก 4D เต็มจอ'}
                >
                  {isCinemaExpanded ? (
                    <>
                      <Minimize2 className="w-3 h-3 shrink-0" />
                      <span>ย่อจอ</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3 h-3 shrink-0" />
                      <span className="hidden sm:inline">เต็มจอ</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
