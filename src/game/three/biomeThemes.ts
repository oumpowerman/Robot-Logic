import * as THREE from 'three';
import type { WorldId } from '../../types/game.ts';

export interface WorldBiomeTheme {
  id: WorldId;
  name: string;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  keyLightHex: number;
  keyIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  rimLightHex: number;
  floorLightHex: number;
  floorDarkHex: number;
  floorGridLine: string;
  plinthTopHex: number;
  plinthSideHex: number;
  plinthTrimHex: number;
  wallMainHex: number;
  wallCapHex: number;
  wallTrimHex: number;
  accentGlowHex: number;
  sceneryKind: 'botanical' | 'radar' | 'obelisk' | 'turbine' | 'orbital';
}

export const WORLD_3D_THEMES: Record<WorldId, WorldBiomeTheme> = {
  1: {
    id: 1,
    name: 'สวนมินต์อัลกอริทึม',
    skyHex: 0xeef9f5,
    fogHex: 0xeef9f5,
    fogDensity: 0.022,
    keyLightHex: 0xfff5e4,
    keyIntensity: 2.1,
    hemiSkyHex: 0xdff6ff,
    hemiGroundHex: 0xb7e4cf,
    hemiIntensity: 1.05,
    rimLightHex: 0x7ee8c9,
    floorLightHex: 0xf4fbf8,
    floorDarkHex: 0xe4f4ed,
    floorGridLine: '#B8E0CE',
    plinthTopHex: 0xd9f2e6,
    plinthSideHex: 0x9ecdb8,
    plinthTrimHex: 0x52b788,
    wallMainHex: 0x9fe0c5,
    wallCapHex: 0xdbf7ec,
    wallTrimHex: 0x3b9d75,
    accentGlowHex: 0x34d399,
    sceneryKind: 'botanical',
  },
  2: {
    id: 2,
    name: 'อ่าวเทคโนโลยีฟ้า',
    skyHex: 0xebf4ff,
    fogHex: 0xebf4ff,
    fogDensity: 0.022,
    keyLightHex: 0xfff6e8,
    keyIntensity: 2.15,
    hemiSkyHex: 0xd9edff,
    hemiGroundHex: 0xb4d1f2,
    hemiIntensity: 1.05,
    rimLightHex: 0x60a5fa,
    floorLightHex: 0xf3f8ff,
    floorDarkHex: 0xe3efff,
    floorGridLine: '#B5D3F8',
    plinthTopHex: 0xd9e9ff,
    plinthSideHex: 0x95bbe8,
    plinthTrimHex: 0x3b82f6,
    wallMainHex: 0x93c5fd,
    wallCapHex: 0xdbeafe,
    wallTrimHex: 0x2563eb,
    accentGlowHex: 0x38bdf8,
    sceneryKind: 'radar',
  },
  3: {
    id: 3,
    name: 'ปราสาทลาเวนเดอร์',
    skyHex: 0xf3efff,
    fogHex: 0xf3efff,
    fogDensity: 0.024,
    keyLightHex: 0xfff0f5,
    keyIntensity: 2.05,
    hemiSkyHex: 0xe9e1ff,
    hemiGroundHex: 0xc8b8f0,
    hemiIntensity: 1.05,
    rimLightHex: 0xa78bfa,
    floorLightHex: 0xf8f5ff,
    floorDarkHex: 0xebe4ff,
    floorGridLine: '#CFC0F6',
    plinthTopHex: 0xe5dcff,
    plinthSideHex: 0xb09de2,
    plinthTrimHex: 0x7c3aed,
    wallMainHex: 0xc4b5fd,
    wallCapHex: 0xede9fe,
    wallTrimHex: 0x6d28d9,
    accentGlowHex: 0xa855f7,
    sceneryKind: 'obelisk',
  },
  4: {
    id: 4,
    name: 'หุบเขาพลังงานพีช',
    skyHex: 0xfff5ec,
    fogHex: 0xfff5ec,
    fogDensity: 0.022,
    keyLightHex: 0xfff0d4,
    keyIntensity: 2.2,
    hemiSkyHex: 0xffebd6,
    hemiGroundHex: 0xecc4a1,
    hemiIntensity: 1.0,
    rimLightHex: 0xfb923c,
    floorLightHex: 0xfff8f2,
    floorDarkHex: 0xfeecdc,
    floorGridLine: '#F5CBA4',
    plinthTopHex: 0xffe4cc,
    plinthSideHex: 0xdfad83,
    plinthTrimHex: 0xea580c,
    wallMainHex: 0xfdba74,
    wallCapHex: 0xffedd5,
    wallTrimHex: 0xc2410c,
    accentGlowHex: 0xf97316,
    sceneryKind: 'turbine',
  },
  5: {
    id: 5,
    name: 'หอคอยจักรวาลกุหลาบ',
    skyHex: 0xfff0f5,
    fogHex: 0xfff0f5,
    fogDensity: 0.023,
    keyLightHex: 0xfff3eb,
    keyIntensity: 2.15,
    hemiSkyHex: 0xfee2ec,
    hemiGroundHex: 0xdfb2c4,
    hemiIntensity: 1.05,
    rimLightHex: 0xf472b6,
    floorLightHex: 0xfff6f9,
    floorDarkHex: 0xfce7ef,
    floorGridLine: '#F5B9CE',
    plinthTopHex: 0xfcdbe7,
    plinthSideHex: 0xd99ab2,
    plinthTrimHex: 0xe11d48,
    wallMainHex: 0xf9a8d4,
    wallCapHex: 0xfce7f3,
    wallTrimHex: 0xbe185d,
    accentGlowHex: 0xf43f5e,
    sceneryKind: 'orbital',
  },
};

export function createTileSurfaceTexture(
  baseColorHex: number,
  gridLineColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseColorHex);
  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural tile bevel gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, 'rgba(255,255,255,0.42)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1, 'rgba(15,23,42,0.06)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Outer panel seam
  ctx.strokeStyle = gridLineColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  // Subtle hi-tech corner anchor dots
  ctx.fillStyle = gridLineColor;
  const offsets = [22, size - 22];
  for (const ox of offsets) {
    for (const oy of offsets) {
      ctx.beginPath();
      ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine inner crosshair circuit line
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createHazardStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FB7185';
  ctx.lineWidth = 22;
  for (let i = -size; i < size * 2; i += 52) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
  }

  // Dark inner pit cavity
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(28, 28, size - 56, size - 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.48)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.2)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
