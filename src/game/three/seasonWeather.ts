import * as THREE from 'three';
import type { WorldId } from '../../types/game.ts';

export type SeasonId = 'spring' | 'summer' | 'rainy' | 'autumn' | 'winter';
export type SeasonSelection = 'auto' | SeasonId;

export interface SeasonMeta {
  id: SeasonId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
}

export interface SeasonAtmosphereProfile {
  id: SeasonId;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  skyBlend: number;
  keyLightHex: number;
  keyIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  rimLightHex: number;
  floorTintHex: number;
  floorTintBlend: number;
  floorRoughness: number;
  floorMetalness: number;
  wallCapTintHex: number;
  wallCapBlend: number;
  sceneryTintHex: number;
  sceneryTintBlend: number;
  snowCapAmount: number;
}

export const SEASON_OPTIONS: SeasonMeta[] = [
  {
    id: 'spring',
    label: 'ฤดูใบไม้ผลิ',
    shortLabel: 'ใบไม้ผลิ',
    description: 'กลีบซากุระปลิว แสงเช้าพาสเทล',
    accentHex: '#F472B6',
  },
  {
    id: 'summer',
    label: 'ฤดูร้อน',
    shortLabel: 'ฤดูร้อน',
    description: 'แดดสดใส ละอองแสงทองอบอุ่น',
    accentHex: '#F59E0B',
  },
  {
    id: 'rainy',
    label: 'ฤดูฝน',
    shortLabel: 'ฤดูฝน',
    description: 'สายฝนโปรย วงน้ำกระเพื่อม พื้นเปียกเงา',
    accentHex: '#0EA5E9',
  },
  {
    id: 'autumn',
    label: 'ฤดูใบไม้ร่วง',
    shortLabel: 'ใบไม้ร่วง',
    description: 'ใบไม้สีส้มทองร่วง แสงสนธยาอบอุ่น',
    accentHex: '#EA580C',
  },
  {
    id: 'winter',
    label: 'ฤดูหนาว',
    shortLabel: 'ฤดูหนาว',
    description: 'หิมะตก เกล็ดน้ำแข็ง และหิมะคลุมกำแพง',
    accentHex: '#38BDF8',
  },
];

export const SEASON_VISUAL_PROFILES: Record<SeasonId, SeasonAtmosphereProfile> = {
  spring: {
    id: 'spring',
    skyHex: 0xfff1f6,
    fogHex: 0xfff1f6,
    fogDensity: 0.02,
    skyBlend: 0.65,
    keyLightHex: 0xfff3eb,
    keyIntensity: 2.15,
    hemiSkyHex: 0xffe4f0,
    hemiGroundHex: 0xc5ebd8,
    hemiIntensity: 1.08,
    rimLightHex: 0xf9a8d4,
    floorTintHex: 0xfff7fa,
    floorTintBlend: 0.28,
    floorRoughness: 0.56,
    floorMetalness: 0.06,
    wallCapTintHex: 0xfce7f3,
    wallCapBlend: 0.68,
    sceneryTintHex: 0xf9a8d4,
    sceneryTintBlend: 0.72,
    snowCapAmount: 0,
  },
  summer: {
    id: 'summer',
    skyHex: 0xe6f5ff,
    fogHex: 0xe6f5ff,
    fogDensity: 0.017,
    skyBlend: 0.72,
    keyLightHex: 0xfff5cc,
    keyIntensity: 2.45,
    hemiSkyHex: 0xd8f1ff,
    hemiGroundHex: 0xfde68a,
    hemiIntensity: 1.12,
    rimLightHex: 0xfbbf24,
    floorTintHex: 0xfffdf2,
    floorTintBlend: 0.25,
    floorRoughness: 0.45,
    floorMetalness: 0.08,
    wallCapTintHex: 0xfef3c7,
    wallCapBlend: 0.52,
    sceneryTintHex: 0x34d399,
    sceneryTintBlend: 0.55,
    snowCapAmount: 0,
  },
  rainy: {
    id: 'rainy',
    skyHex: 0xdbe7f5,
    fogHex: 0xdbe7f5,
    fogDensity: 0.032,
    skyBlend: 0.85,
    keyLightHex: 0xdce8fa,
    keyIntensity: 1.68,
    hemiSkyHex: 0xcbdcf0,
    hemiGroundHex: 0x94b2d0,
    hemiIntensity: 1.15,
    rimLightHex: 0x38bdf8,
    floorTintHex: 0xdbeafe,
    floorTintBlend: 0.42,
    floorRoughness: 0.16, // Wet reflective puddle sheen!
    floorMetalness: 0.28,
    wallCapTintHex: 0xcbe2fa,
    wallCapBlend: 0.62,
    sceneryTintHex: 0x38bdf8,
    sceneryTintBlend: 0.55,
    snowCapAmount: 0,
  },
  autumn: {
    id: 'autumn',
    skyHex: 0xffeedd,
    fogHex: 0xffeedd,
    fogDensity: 0.024,
    skyBlend: 0.82,
    keyLightHex: 0xffd199,
    keyIntensity: 2.25,
    hemiSkyHex: 0xffe0bd,
    hemiGroundHex: 0xe09f74,
    hemiIntensity: 1.02,
    rimLightHex: 0xfb923c,
    floorTintHex: 0xfff2e0,
    floorTintBlend: 0.45,
    floorRoughness: 0.58,
    floorMetalness: 0.07,
    wallCapTintHex: 0xfed7aa,
    wallCapBlend: 0.78,
    sceneryTintHex: 0xf97316,
    sceneryTintBlend: 0.82,
    snowCapAmount: 0,
  },
  winter: {
    id: 'winter',
    skyHex: 0xe8f4fc,
    fogHex: 0xe8f4fc,
    fogDensity: 0.027,
    skyBlend: 0.88,
    keyLightHex: 0xf0f9ff,
    keyIntensity: 2.05,
    hemiSkyHex: 0xe0f2fe,
    hemiGroundHex: 0xc7def0,
    hemiIntensity: 1.2,
    rimLightHex: 0x7dd3fc,
    floorTintHex: 0xf0f9ff,
    floorTintBlend: 0.58,
    floorRoughness: 0.3, // Frosted ice-crystal sheen
    floorMetalness: 0.16,
    wallCapTintHex: 0xffffff,
    wallCapBlend: 0.9,
    sceneryTintHex: 0xbae6fd,
    sceneryTintBlend: 0.85,
    snowCapAmount: 1,
  },
};

export function resolveSeasonForStage(
  selection: SeasonSelection,
  worldId: WorldId
): SeasonId {
  if (selection !== 'auto') return selection;
  switch (worldId) {
    case 1:
      return 'spring';
    case 2:
      return 'summer';
    case 3:
      return 'rainy';
    case 4:
      return 'autumn';
    case 5:
      return 'winter';
    default:
      return 'spring';
  }
}

interface WeatherSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spin: number;
  sizeJitter: number;
  colorIndex: number;
}

interface RainRippleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
}

const WEATHER_PALETTES: Record<SeasonId, number[]> = {
  spring: [0xf9a8d4, 0xfbcfe8, 0xfda4af, 0xfff1f2],
  summer: [0xfde047, 0xfef08a, 0xfffbeb, 0x7dd3fc],
  rainy: [0xbae6fd, 0x7dd3fc, 0xe0f2fe, 0x93c5fd],
  autumn: [0xf97316, 0xea580c, 0xf59e0b, 0xe11d48, 0xfacc15],
  winter: [0xffffff, 0xf0f9ff, 0xe0f2fe, 0xbae6fd],
};

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class SeasonWeatherSystem {
  public readonly group = new THREE.Group();
  private instanced: THREE.InstancedMesh;
  private slots: WeatherSlot[] = [];
  private ripples: RainRippleSlot[] = [];
  private activeCount: number;
  private season: SeasonId = 'spring';
  private boundsW = 8;
  private boundsD = 8;
  private rippleAcc = 0;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(isSoftwareGl: boolean) {
    this.group.name = 'SeasonWeatherSystem';
    this.activeCount = isSoftwareGl ? 80 : 150;

    // Octahedron base scaled per-season into petals, raindrops, leaves, motes, or snowflakes
    const geo = new THREE.OctahedronGeometry(0.5, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.disposables.push(geo, mat);

    this.instanced = new THREE.InstancedMesh(geo, mat, this.activeCount);
    this.instanced.frustumCulled = false;
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < this.activeCount; i++) {
      this.slots.push({
        x: (Math.random() - 0.5) * 10,
        y: Math.random() * 6.5,
        z: (Math.random() - 0.5) * 10,
        vx: 0,
        vy: -1,
        vz: 0,
        phase: Math.random() * Math.PI * 2,
        rotX: Math.random() * Math.PI,
        rotY: Math.random() * Math.PI,
        rotZ: Math.random() * Math.PI,
        spin: 1 + Math.random() * 2.5,
        sizeJitter: 0.78 + Math.random() * 0.45,
        colorIndex: i,
      });
    }
    this.group.add(this.instanced);

    // Pooled water ripple rings for Rainy season
    const rippleGeo = new THREE.RingGeometry(0.14, 0.18, 22);
    rippleGeo.rotateX(-Math.PI / 2);
    this.disposables.push(rippleGeo);

    const rippleCount = isSoftwareGl ? 7 : 14;
    for (let i = 0; i < rippleCount; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposables.push(rMat);
      const mesh = new THREE.Mesh(rippleGeo, rMat);
      mesh.visible = false;
      this.group.add(mesh);
      this.ripples.push({
        mesh,
        mat: rMat,
        active: false,
        age: 0,
        life: 0.7,
      });
    }

    this.setSeason('spring', true);
  }

  public configureBounds(rows: number, cols: number) {
    this.boundsW = Math.max(6, cols + 4.5);
    this.boundsD = Math.max(6, rows + 4.5);
  }

  public setSeason(next: SeasonId, resetPositions = false) {
    const changed = this.season !== next;
    this.season = next;
    if (!changed && !resetPositions) return;

    const palette = WEATHER_PALETTES[next];
    for (let i = 0; i < this.activeCount; i++) {
      const s = this.slots[i];
      if (resetPositions) {
        s.x = (Math.random() - 0.5) * this.boundsW;
        s.y = 0.25 + Math.random() * 6.2;
        s.z = (Math.random() - 0.5) * this.boundsD;
      }

      if (next === 'spring') {
        s.vx = 0.35 + Math.random() * 0.25;
        s.vy = -(0.55 + Math.random() * 0.4);
        s.vz = 0.15 + Math.random() * 0.2;
      } else if (next === 'summer') {
        s.vx = (Math.random() - 0.5) * 0.25;
        s.vy = 0.22 + Math.random() * 0.3;
        s.vz = (Math.random() - 0.5) * 0.25;
      } else if (next === 'rainy') {
        s.vx = -0.85;
        s.vy = -(7.8 + Math.random() * 2.8);
        s.vz = 0.25;
      } else if (next === 'autumn') {
        s.vx = 0.45 + Math.random() * 0.35;
        s.vy = -(0.85 + Math.random() * 0.45);
        s.vz = (Math.random() - 0.5) * 0.3;
      } else {
        // winter
        s.vx = (Math.random() - 0.5) * 0.22;
        s.vy = -(0.65 + Math.random() * 0.45);
        s.vz = (Math.random() - 0.5) * 0.22;
      }

      const hex = palette[s.colorIndex % palette.length];
      this.instanced.setColorAt(i, _color.setHex(hex));
    }

    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }

    // Hide rain ripples immediately when leaving rainy season
    if (next !== 'rainy') {
      for (const r of this.ripples) {
        r.active = false;
        r.mesh.visible = false;
      }
    }
  }

  public update(elapsed: number, dt: number) {
    const halfW = this.boundsW * 0.5;
    const halfD = this.boundsD * 0.5;
    const maxY = 6.6;

    for (let i = 0; i < this.activeCount; i++) {
      const s = this.slots[i];

      if (this.season === 'spring') {
        s.x += (s.vx + Math.sin(elapsed * 1.6 + s.phase) * 0.35) * dt;
        s.y += s.vy * dt;
        s.z += (s.vz + Math.cos(elapsed * 1.3 + s.phase) * 0.28) * dt;
        s.rotX += s.spin * dt;
        s.rotY += s.spin * 0.8 * dt;
        s.rotZ += s.spin * 0.6 * dt;
      } else if (this.season === 'summer') {
        s.x += (s.vx + Math.sin(elapsed * 1.1 + s.phase) * 0.22) * dt;
        s.y += (s.vy + Math.sin(elapsed * 2.2 + s.phase) * 0.14) * dt;
        s.z += (s.vz + Math.cos(elapsed * 1.0 + s.phase) * 0.22) * dt;
        s.rotY += s.spin * 0.9 * dt;
      } else if (this.season === 'rainy') {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.rotX = 0.04;
        s.rotY = 0;
        s.rotZ = -0.14;
      } else if (this.season === 'autumn') {
        s.x += (s.vx + Math.sin(elapsed * 2.1 + s.phase) * 0.55) * dt;
        s.y += s.vy * dt;
        s.z += (s.vz + Math.cos(elapsed * 1.8 + s.phase) * 0.42) * dt;
        s.rotX += s.spin * 1.2 * dt;
        s.rotY += s.spin * 1.1 * dt;
        s.rotZ += Math.sin(elapsed * 3.0 + s.phase) * 1.6 * dt;
      } else {
        // winter snow
        s.x += (s.vx + Math.sin(elapsed * 1.2 + s.phase) * 0.28) * dt;
        s.y += s.vy * dt;
        s.z += (s.vz + Math.cos(elapsed * 1.1 + s.phase) * 0.26) * dt;
        s.rotY += s.spin * 0.7 * dt;
        s.rotX += s.spin * 0.4 * dt;
      }

      // Wrap bounds seamlessly
      if (this.season === 'summer') {
        if (s.y > maxY) {
          s.y = 0.15;
          s.x = (Math.random() - 0.5) * this.boundsW;
          s.z = (Math.random() - 0.5) * this.boundsD;
        }
      } else if (s.y < 0.04) {
        s.y = maxY - Math.random() * 0.8;
        s.x = (Math.random() - 0.5) * this.boundsW;
        s.z = (Math.random() - 0.5) * this.boundsD;
      }
      if (s.x > halfW) s.x = -halfW;
      if (s.x < -halfW) s.x = halfW;
      if (s.z > halfD) s.z = -halfD;
      if (s.z < -halfD) s.z = halfD;

      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.rotX, s.rotY, s.rotZ);

      const j = s.sizeJitter;
      if (this.season === 'spring') {
        _dummy.scale.set(0.14 * j, 0.025 * j, 0.1 * j);
      } else if (this.season === 'summer') {
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 3.8 + s.phase);
        _dummy.scale.setScalar(0.08 * j * twinkle);
      } else if (this.season === 'rainy') {
        _dummy.scale.set(0.02 * j, 0.42 * j, 0.02 * j);
      } else if (this.season === 'autumn') {
        _dummy.scale.set(0.17 * j, 0.024 * j, 0.12 * j);
      } else {
        _dummy.scale.setScalar(0.095 * j);
      }

      _dummy.updateMatrix();
      this.instanced.setMatrixAt(i, _dummy.matrix);
    }

    this.instanced.instanceMatrix.needsUpdate = true;

    // Rainy season floor impact ripples
    if (this.season === 'rainy') {
      this.rippleAcc += dt;
      if (this.rippleAcc > 0.07) {
        this.rippleAcc = 0;
        const slot = this.ripples.find((r) => !r.active);
        if (slot) {
          slot.active = true;
          slot.age = 0;
          slot.life = 0.55 + Math.random() * 0.25;
          const innerW = Math.max(2, this.boundsW - 4.8);
          const innerD = Math.max(2, this.boundsD - 4.8);
          slot.mesh.position.set(
            (Math.random() - 0.5) * innerW,
            0.022,
            (Math.random() - 0.5) * innerD
          );
          slot.mesh.scale.setScalar(0.25);
          slot.mat.opacity = 0.65;
          slot.mesh.visible = true;
        }
      }

      for (const r of this.ripples) {
        if (!r.active) continue;
        r.age += dt;
        if (r.age >= r.life) {
          r.active = false;
          r.mesh.visible = false;
          continue;
        }
        const t = r.age / r.life;
        r.mesh.scale.setScalar(0.25 + t * 2.1);
        r.mat.opacity = 0.62 * (1 - t);
      }
    }
  }

  public dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
