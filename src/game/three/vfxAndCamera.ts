import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { RobotCosmetics } from '../../types/game.ts';

export type CameraPresetMode = 'orbit' | 'top' | 'follow';
export type CutsceneType = 'idle' | 'intro_flyover' | 'victory_orbit';

interface ParticleSlot {
  active: boolean;
  age: number;
  life: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  baseScale: number;
  spin: number;
  color: THREE.Color;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  maxScale: number;
}

const MAX_PARTICLES = 220;
const MAX_SHOCKWAVES = 6;

const _dummy = new THREE.Object3D();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _colorTmp = new THREE.Color();

const TRAIL_PALETTES: Record<RobotCosmetics['trail'], number[]> = {
  spark: [0x67e8f9, 0x38bdf8, 0xfef08a],
  hearts: [0xfb7185, 0xf472b6, 0xfda4af],
  bubbles: [0xbae6fd, 0x7dd3fc, 0xe0f2fe],
  rainbow: [0xf43f5e, 0xf59e0b, 0x10b981, 0x3b82f6, 0xa855f7],
};

export class VfxSystem4D {
  public readonly group = new THREE.Group();
  private instanced: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private shockwaves: ShockwaveSlot[] = [];
  private warpBeam: THREE.Mesh;
  private warpBeamMat: THREE.MeshBasicMaterial;
  private warpBeamAge = 99;
  private cursor = 0;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    this.group.name = 'VfxSystem4D';

    const geo = new THREE.OctahedronGeometry(0.085, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    });
    this.disposables.push(geo, mat);

    this.instanced = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.instanced.frustumCulled = false;
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        age: 0,
        life: 1,
        px: 0,
        py: -10,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        baseScale: 1,
        spin: 4,
        color: new THREE.Color(0xffffff),
      });
      this.instanced.setMatrixAt(i, zeroMatrix);
      this.instanced.setColorAt(i, _colorTmp.setHex(0xffffff));
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }
    this.group.add(this.instanced);

    // Pooled 4D expanding shockwave torus rings
    const ringGeo = new THREE.TorusGeometry(0.42, 0.042, 10, 32);
    ringGeo.rotateX(Math.PI / 2);
    this.disposables.push(ringGeo);

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(rMat);
      const mesh = new THREE.Mesh(ringGeo, rMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.shockwaves.push({
        mesh,
        mat: rMat,
        active: false,
        age: 0,
        life: 0.65,
        maxScale: 2.2,
      });
    }

    // Reusable vertical 4D warp beam column
    const beamGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 20, 1, true);
    this.warpBeamMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposables.push(beamGeo, this.warpBeamMat);
    this.warpBeam = new THREE.Mesh(beamGeo, this.warpBeamMat);
    this.warpBeam.visible = false;
    this.group.add(this.warpBeam);
  }

  private spawnParticle(params: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    scale: number;
    gravity?: number;
    hex: number;
  }) {
    const slot = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    slot.active = true;
    slot.age = 0;
    slot.life = params.life;
    slot.px = params.x;
    slot.py = params.y;
    slot.pz = params.z;
    slot.vx = params.vx;
    slot.vy = params.vy;
    slot.vz = params.vz;
    slot.gravity = params.gravity ?? -2.4;
    slot.baseScale = params.scale;
    slot.spin = 3 + Math.random() * 5;
    slot.color.setHex(params.hex);
  }

  private spawnShockwave(x: number, y: number, z: number, hex: number, maxScale = 2.2, life = 0.65) {
    const slot =
      this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.maxScale = maxScale;
    slot.mat.color.setHex(hex);
    slot.mat.opacity = 0.9;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(0.2);
    slot.mesh.visible = true;
  }

  public emitTrail(x: number, y: number, z: number, style: RobotCosmetics['trail']) {
    const colors = TRAIL_PALETTES[style] ?? TRAIL_PALETTES.spark;
    const hex = colors[Math.floor(Math.random() * colors.length)];
    this.spawnParticle({
      x: x + (Math.random() - 0.5) * 0.22,
      y: y + 0.16 + Math.random() * 0.1,
      z: z + (Math.random() - 0.5) * 0.22,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 0.45 + Math.random() * 0.55,
      vz: (Math.random() - 0.5) * 0.5,
      life: 0.45 + Math.random() * 0.25,
      scale: style === 'bubbles' ? 1.15 : 0.78,
      gravity: style === 'bubbles' ? 0.5 : -0.4,
      hex,
    });
  }

  public emitJumpBurst(x: number, z: number) {
    this.spawnShockwave(x, 0.08, z, 0x38bdf8, 1.85, 0.55);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      this.spawnParticle({
        x,
        y: 0.16,
        z,
        vx: Math.cos(ang) * (1.2 + Math.random() * 0.8),
        vy: 0.8 + Math.random() * 1.1,
        vz: Math.sin(ang) * (1.2 + Math.random() * 0.8),
        life: 0.55,
        scale: 0.9,
        gravity: -2.8,
        hex: i % 2 === 0 ? 0x67e8f9 : 0x5658e5,
      });
    }
  }

  public emitCrystalBurst(x: number, z: number) {
    this.spawnShockwave(x, 0.35, z, 0x38bdf8, 2.0, 0.6);
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 1.8;
      this.spawnParticle({
        x,
        y: 0.42,
        z,
        vx: Math.cos(ang) * spd,
        vy: 1.6 + Math.random() * 1.9,
        vz: Math.sin(ang) * spd,
        life: 0.75 + Math.random() * 0.25,
        scale: 1.05,
        gravity: -3.2,
        hex: i % 3 === 0 ? 0xfef08a : 0x38bdf8,
      });
    }
  }

  public emitSwitchAndDoorsBurst(x: number, z: number, doorPositions: THREE.Vector3[]) {
    this.spawnShockwave(x, 0.12, z, 0x10b981, 2.3, 0.7);
    for (const dp of doorPositions) {
      this.spawnShockwave(dp.x, 0.35, dp.z, 0x34d399, 2.1, 0.7);
      for (let i = 0; i < 14; i++) {
        this.spawnParticle({
          x: dp.x + (Math.random() - 0.5) * 0.4,
          y: 0.25 + Math.random() * 0.45,
          z: dp.z + (Math.random() - 0.5) * 0.2,
          vx: (Math.random() - 0.5) * 2.2,
          vy: 1.4 + Math.random() * 1.8,
          vz: (Math.random() - 0.5) * 2.2,
          life: 0.7,
          scale: 0.9,
          gravity: -3.8,
          hex: i % 2 === 0 ? 0x34d399 : 0xfde047,
        });
      }
    }
  }

  public emitWarp4DBurst(x: number, z: number) {
    this.spawnShockwave(x, 0.18, z, 0xc084fc, 2.7, 0.8);
    this.spawnShockwave(x, 0.65, z, 0x38bdf8, 2.1, 0.65);
    this.warpBeam.position.set(x, 1.5, z);
    this.warpBeam.visible = true;
    this.warpBeamAge = 0;

    for (let i = 0; i < 32; i++) {
      const ang = (i / 32) * Math.PI * 2;
      this.spawnParticle({
        x: x + Math.cos(ang) * 0.22,
        y: 0.1 + Math.random() * 0.9,
        z: z + Math.sin(ang) * 0.22,
        vx: Math.cos(ang) * 1.4,
        vy: 1.8 + Math.random() * 2.2,
        vz: Math.sin(ang) * 1.4,
        life: 0.8,
        scale: 1.1,
        gravity: -1.2,
        hex: i % 2 === 0 ? 0xc084fc : 0x38bdf8,
      });
    }
  }

  public emitBumpSparks(x: number, z: number) {
    this.spawnShockwave(x, 0.3, z, 0xf43f5e, 1.6, 0.45);
    for (let i = 0; i < 18; i++) {
      this.spawnParticle({
        x,
        y: 0.4,
        z,
        vx: (Math.random() - 0.5) * 3.0,
        vy: 1.2 + Math.random() * 1.6,
        vz: (Math.random() - 0.5) * 3.0,
        life: 0.55,
        scale: 0.85,
        gravity: -4.5,
        hex: i % 2 === 0 ? 0xf43f5e : 0xfb923c,
      });
    }
  }

  public emitVictoryFountain(x: number, z: number, burstCount = 8) {
    const colors = [0xfacc15, 0x38bdf8, 0xf472b6, 0x34d399, 0xa78bfa];
    for (let i = 0; i < burstCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.6;
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 0.25,
        y: 0.65,
        z: z + (Math.random() - 0.5) * 0.25,
        vx: Math.cos(ang) * spd,
        vy: 2.8 + Math.random() * 2.2,
        vz: Math.sin(ang) * spd,
        life: 1.15 + Math.random() * 0.45,
        scale: 1.15,
        gravity: -3.2,
        hex: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  public update(dt: number) {
    let anyActive = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.instanced.setMatrixAt(i, _dummy.matrix);
        anyActive = true;
        continue;
      }

      anyActive = true;
      p.vy += p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;

      const t = p.age / p.life;
      const s = p.baseScale * (1 - t * t);
      _dummy.position.set(p.px, Math.max(0.02, p.py), p.pz);
      _dummy.rotation.set(p.age * p.spin, p.age * p.spin * 0.7, 0);
      _dummy.scale.setScalar(Math.max(0.001, s));
      _dummy.updateMatrix();
      this.instanced.setMatrixAt(i, _dummy.matrix);
      this.instanced.setColorAt(i, p.color);
    }

    if (anyActive) {
      this.instanced.instanceMatrix.needsUpdate = true;
      if (this.instanced.instanceColor) {
        this.instanced.instanceColor.needsUpdate = true;
      }
    }

    // Update shockwave rings
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.age += dt;
      if (sw.age >= sw.life) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const t = sw.age / sw.life;
      const eased = 1 - Math.pow(1 - t, 3);
      sw.mesh.scale.setScalar(0.2 + eased * sw.maxScale);
      sw.mat.opacity = 0.88 * (1 - t);
    }

    // Update warp beam
    if (this.warpBeam.visible) {
      this.warpBeamAge += dt;
      const duration = 0.65;
      if (this.warpBeamAge >= duration) {
        this.warpBeam.visible = false;
      } else {
        const t = this.warpBeamAge / duration;
        this.warpBeamMat.opacity = 0.6 * (1 - t);
        const radScale = 1 - t * 0.65;
        this.warpBeam.scale.set(radScale, 1 + t * 0.4, radScale);
      }
    }
  }

  public dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}

export class CameraDirector4D {
  public mode: CameraPresetMode = 'orbit';
  public cutscene: CutsceneType = 'idle';
  private cutsceneElapsed = 0;
  private cutsceneDuration = 2.6;
  private transitionActive = false;
  private desiredPos = new THREE.Vector3(6, 7, 7);
  private desiredTarget = new THREE.Vector3(0, 0.2, 0);
  private introStartPos = new THREE.Vector3();
  private introGoalPos = new THREE.Vector3();
  private stageRadius = 6;
  private shakeStrength = 0;
  private victoryCenter = new THREE.Vector3();
  private onCutsceneChange?: (next: CutsceneType) => void;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private controls: OrbitControls,
    isSoftwareGl: boolean,
    onCutsceneChange?: (next: CutsceneType) => void
  ) {
    this.onCutsceneChange = onCutsceneChange;
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = true;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.95;

    // Respect user agency: any manual drag cancels scripted camera transitions immediately
    this.controls.addEventListener('start', () => {
      this.transitionActive = false;
      if (this.cutscene !== 'idle') {
        this.setCutscene('idle');
      }
    });
  }

  private setCutscene(next: CutsceneType) {
    if (this.cutscene !== next) {
      this.cutscene = next;
      this.onCutsceneChange?.(next);
    }
  }

  public configureStageBounds(rows: number, cols: number) {
    this.stageRadius = Math.max(rows, cols) * 0.72 + 2.2;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = this.stageRadius * 2.9;
  }

  public applyPreset(preset: CameraPresetMode, instant = false) {
    this.mode = preset;
    this.setCutscene('idle');
    const dist = this.stageRadius * 1.45;

    if (preset === 'orbit') {
      this.desiredPos.set(dist * 0.62, dist * 0.88, dist * 0.92);
      this.desiredTarget.set(0, 0.15, 0);
    } else if (preset === 'top') {
      this.desiredPos.set(0, dist * 1.38, dist * 0.16);
      this.desiredTarget.set(0, 0, 0);
    }
    this.transitionActive = !instant;

    if (instant && preset !== 'follow') {
      this.camera.position.copy(this.desiredPos);
      this.controls.target.copy(this.desiredTarget);
      this.controls.update();
    }
  }

  public startIntroFlyover(startPos: THREE.Vector3, goalPos: THREE.Vector3) {
    this.introStartPos.copy(startPos);
    this.introGoalPos.copy(goalPos);
    this.cutsceneElapsed = 0;
    this.cutsceneDuration = 2.5;
    this.transitionActive = false;
    this.setCutscene('intro_flyover');

    // Start high above the goal beacon sweeping dramatically across the diorama
    this.camera.position.set(
      goalPos.x + this.stageRadius * 0.8,
      this.stageRadius * 1.15,
      goalPos.z + this.stageRadius * 0.95
    );
    this.controls.target.copy(goalPos);
    this.controls.update();
  }

  public startVictoryOrbit(robotWorldPos: THREE.Vector3) {
    this.victoryCenter.copy(robotWorldPos);
    this.cutsceneElapsed = 0;
    this.transitionActive = false;
    this.setCutscene('victory_orbit');
  }

  public skipCutscene() {
    if (this.cutscene !== 'idle') {
      this.applyPreset(this.mode === 'follow' ? 'follow' : 'orbit', false);
    }
  }

  public triggerShake(intensity = 0.22) {
    this.shakeStrength = Math.max(this.shakeStrength, intensity);
  }

  public update(dt: number, robotPos: THREE.Vector3, robotYaw: number) {
    if (this.cutscene === 'intro_flyover') {
      this.cutsceneElapsed += dt;
      const rawT = Math.min(1, this.cutsceneElapsed / this.cutsceneDuration);
      const t = rawT * rawT * (3 - 2 * rawT); // smoothstep

      const dist = this.stageRadius * 1.45;
      const finalPos = _v1.set(dist * 0.62, dist * 0.88, dist * 0.92);

      // Sweeping orbital arc from Goal view -> Mid aerial sweep -> Final studio diorama view
      const sweepAngle = (1 - t) * Math.PI * 0.85;
      const sweepRadius = THREE.MathUtils.lerp(this.stageRadius * 1.2, dist * 1.12, t);
      const camX = Math.sin(sweepAngle) * sweepRadius * 0.85 + finalPos.x * t;
      const camY = THREE.MathUtils.lerp(this.stageRadius * 0.65, finalPos.y, t) + Math.sin(t * Math.PI) * 1.2;
      const camZ = Math.cos(sweepAngle) * sweepRadius * 0.85 + finalPos.z * t;

      _v2.set(camX, camY, camZ);
      this.camera.position.lerp(_v2, 1 - Math.exp(-6.5 * dt));

      // Focus glides from Goal -> Start -> Board Center
      _v3.copy(this.introGoalPos).lerp(this.introStartPos, Math.min(1, t * 1.4));
      _v3.lerp(_v1.set(0, 0.15, 0), Math.max(0, (t - 0.5) * 2));
      this.controls.target.lerp(_v3, 1 - Math.exp(-7 * dt));

      if (rawT >= 1) {
        this.setCutscene('idle');
      }
    } else if (this.cutscene === 'victory_orbit') {
      this.cutsceneElapsed += dt;
      const angle = this.cutsceneElapsed * 0.85;
      const radius = 3.2;
      _v1.set(
        this.victoryCenter.x + Math.sin(angle) * radius,
        2.05 + Math.sin(this.cutsceneElapsed * 1.6) * 0.25,
        this.victoryCenter.z + Math.cos(angle) * radius
      );
      this.camera.position.lerp(_v1, 1 - Math.exp(-4.5 * dt));
      _v2.set(this.victoryCenter.x, 0.65, this.victoryCenter.z);
      this.controls.target.lerp(_v2, 1 - Math.exp(-6 * dt));
    } else if (this.mode === 'follow') {
      // 3rd-Person Chase Camera smoothly trailing behind robot's facing heading
      const backX = -Math.sin(robotYaw);
      const backZ = -Math.cos(robotYaw);
      const chaseDist = 3.1;
      const chaseHeight = 2.45;
      _v1.set(
        robotPos.x + backX * chaseDist,
        robotPos.y + chaseHeight,
        robotPos.z + backZ * chaseDist
      );
      _v2.set(
        robotPos.x + Math.sin(robotYaw) * 0.75,
        robotPos.y + 0.45,
        robotPos.z + Math.cos(robotYaw) * 0.75
      );
      const dampAlpha = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(_v1, dampAlpha);
      this.controls.target.lerp(_v2, dampAlpha);
    } else if (this.transitionActive) {
      const dampAlpha = 1 - Math.exp(-7.5 * dt);
      this.camera.position.lerp(this.desiredPos, dampAlpha);
      this.controls.target.lerp(this.desiredTarget, dampAlpha);
      if (
        this.camera.position.distanceToSquared(this.desiredPos) < 0.002 &&
        this.controls.target.distanceToSquared(this.desiredTarget) < 0.002
      ) {
        this.transitionActive = false;
      }
    }

    // Apply decaying micro-shake on collisions
    if (this.shakeStrength > 0.003) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeStrength;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeStrength * 0.7;
      this.shakeStrength *= Math.exp(-10 * dt);
    } else {
      this.shakeStrength = 0;
    }

    this.controls.update();
  }
}
