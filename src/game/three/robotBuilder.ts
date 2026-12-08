import * as THREE from 'three';
import type { RobotCosmetics } from '../../types/game.ts';
import { CHASSIS_PALETTE } from '../shopCatalog.ts';

export interface ProceduralRobotHandle {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftWheel: THREE.Mesh;
  rightWheel: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  thrusterRings: THREE.Mesh[];
  headAccessory: THREE.Group;
  contactShadow: THREE.Mesh;
  directionChevron: THREE.Mesh;
  dispose: () => void;
}

function buildRoundedBodyGeometry(): THREE.ExtrudeGeometry {
  const w = 0.56;
  const h = 0.58;
  const r = 0.16;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2);
  shape.lineTo(w / 2 - r, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  shape.lineTo(w / 2, h / 2 - r);
  shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  shape.lineTo(-w / 2 + r, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  shape.lineTo(-w / 2, -h / 2 + r);
  shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.06,
  });
  geo.center();
  return geo;
}

function createVisorFaceTexture(visor: RobotCosmetics['visor']): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Glossy dark obsidian LCD background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(1, '#1E293B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle glass reflection sheen
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.16, w * 0.42, h * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (visor === 'happy') {
    ctx.strokeStyle = '#67E8F9';
    ctx.shadowColor = '#22D3EE';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 14;
    // Left happy arch
    ctx.beginPath();
    ctx.arc(82, 74, 20, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    // Right happy arch
    ctx.beginPath();
    ctx.arc(174, 74, 20, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    // Smile
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 102, 22, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  } else if (visor === 'star') {
    ctx.fillStyle = '#FDE047';
    ctx.shadowColor = '#FACC15';
    ctx.shadowBlur = 18;
    const drawStar = (cx: number, cy: number, outerR: number, innerR: number) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI / 5) * i - Math.PI / 2;
        const rad = i % 2 === 0 ? outerR : innerR;
        const x = cx + Math.cos(ang) * rad;
        const y = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    };
    drawStar(82, 68, 22, 10);
    drawStar(174, 68, 22, 10);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 102, 22, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  } else if (visor === 'cyber') {
    ctx.fillStyle = '#34D399';
    ctx.shadowColor = '#10B981';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.roundRect(42, 56, 172, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#ECFDF5';
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.roundRect(62, 66, 54, 14, 7);
    ctx.fill();
  } else {
    // wink
    ctx.fillStyle = '#FDA4AF';
    ctx.strokeStyle = '#FDA4AF';
    ctx.shadowColor = '#FB7185';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(82, 68, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(154, 68);
    ctx.lineTo(194, 68);
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 102, 22, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildProceduralRobot(
  config: RobotCosmetics,
  shadowTexture: THREE.CanvasTexture
): ProceduralRobotHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const palette = CHASSIS_PALETTE[config.chassis] ?? CHASSIS_PALETTE.mint;
  const root = new THREE.Group();
  root.name = 'ProceduralRobotRoot';

  // Ground contact shadow seated at y = 0.015 (zero Z-fighting)
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  const shadowGeo = track(new THREE.PlaneGeometry(0.95, 0.95));
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  root.add(contactShadow);

  // Forward ground chevron pointer (+Z is robot forward in local space)
  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(0, 0.2);
  chevronShape.lineTo(0.16, -0.06);
  chevronShape.lineTo(0.06, -0.06);
  chevronShape.lineTo(0, 0.05);
  chevronShape.lineTo(-0.06, -0.06);
  chevronShape.lineTo(-0.16, -0.06);
  chevronShape.closePath();

  const chevronGeo = track(new THREE.ShapeGeometry(chevronShape));
  const chevronMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x5658e5,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const directionChevron = new THREE.Mesh(chevronGeo, chevronMat);
  directionChevron.rotation.x = Math.PI / 2;
  directionChevron.position.set(0, 0.025, 0.44);
  root.add(directionChevron);

  // Articulated upper body group (bobs/leans cleanly above grounded shadow)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.46;
  root.add(bodyGroup);

  // Materials with intentional PBR roughness & metalness contrast (>= 0.25 delta)
  const chassisMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.body),
      roughness: 0.26,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    })
  );
  const accentMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.accent),
      roughness: 0.22,
      metalness: 0.78,
    })
  );
  const darkSlateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.72,
      metalness: 0.28,
    })
  );
  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const whiteTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.1,
    })
  );
  const reactorGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.1,
    })
  );

  // 1. Primary Rounded Chassis Hull
  const bodyGeo = track(buildRoundedBodyGeometry());
  const mainHull = new THREE.Mesh(bodyGeo, chassisMat);
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  bodyGroup.add(mainHull);

  // 2. Glossy Recessed Visor Screen (+Z front face)
  const visorBezelGeo = track(new THREE.BoxGeometry(0.46, 0.3, 0.06));
  const visorBezel = new THREE.Mesh(visorBezelGeo, darkSlateMat);
  visorBezel.position.set(0, 0.04, 0.225);
  bodyGroup.add(visorBezel);

  const faceTex = track(createVisorFaceTexture(config.visor));
  const visorScreenMat = track(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      emissiveMap: faceTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.85,
      roughness: 0.1,
      metalness: 0.05,
    })
  );
  const visorScreenGeo = track(new THREE.PlaneGeometry(0.41, 0.25));
  const visorScreen = new THREE.Mesh(visorScreenGeo, visorScreenMat);
  visorScreen.position.set(0, 0.04, 0.258);
  bodyGroup.add(visorScreen);

  // 3. Chest Core Strip
  const chestGeo = track(new THREE.BoxGeometry(0.22, 0.06, 0.04));
  const chestStrip = new THREE.Mesh(chestGeo, whiteTrimMat);
  chestStrip.position.set(0, -0.18, 0.235);
  bodyGroup.add(chestStrip);

  // 4. Back Armor Plate + Glowing Power Reactor Core (-Z rear face)
  const backPlateGeo = track(new THREE.BoxGeometry(0.4, 0.36, 0.05));
  const backPlate = new THREE.Mesh(backPlateGeo, whiteTrimMat);
  backPlate.position.set(0, 0.02, -0.235);
  backPlate.castShadow = true;
  bodyGroup.add(backPlate);

  const reactorRingGeo = track(new THREE.TorusGeometry(0.1, 0.025, 12, 24));
  const reactorRing = new THREE.Mesh(reactorRingGeo, accentMetalMat);
  reactorRing.position.set(0, 0.03, -0.265);
  bodyGroup.add(reactorRing);

  const reactorCoreGeo = track(new THREE.SphereGeometry(0.075, 16, 16));
  const reactorCore = new THREE.Mesh(reactorCoreGeo, reactorGlowMat);
  reactorCore.position.set(0, 0.03, -0.26);
  reactorCore.scale.set(1, 1, 0.45);
  bodyGroup.add(reactorCore);

  // 5. Twin Rear Rocket Boosters (Bottom-Back)
  const thrusterGeo = track(new THREE.CylinderGeometry(0.055, 0.075, 0.12, 16));
  const thrusterGlowGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16));
  const thrusterGlowMat = track(
    new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
  );
  const thrusterRings: THREE.Mesh[] = [];

  for (const sx of [-0.14, 0.14]) {
    const nozzle = new THREE.Mesh(thrusterGeo, darkSlateMat);
    nozzle.position.set(sx, -0.25, -0.22);
    nozzle.rotation.x = 0.28;
    nozzle.castShadow = true;
    bodyGroup.add(nozzle);

    const glow = new THREE.Mesh(thrusterGlowGeo, thrusterGlowMat);
    glow.position.set(sx, -0.31, -0.24);
    glow.rotation.x = 0.28;
    bodyGroup.add(glow);
    thrusterRings.push(glow);
  }

  // 6. Twin Side Drive Wheels with Metallic Hubcaps
  const wheelGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 20));
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = track(new THREE.CylinderGeometry(0.095, 0.095, 0.115, 16));
  hubGeo.rotateZ(Math.PI / 2);

  const buildWheel = (xPos: number) => {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(xPos, -0.26, 0.02);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, accentMetalMat);
    tire.add(hub);
    bodyGroup.add(tire);
    return tire;
  };
  const leftWheel = buildWheel(-0.37);
  const rightWheel = buildWheel(0.37);

  // 7. Articulated Side Shoulder/Arm Pods
  const armGeo = track(new THREE.CapsuleGeometry(0.065, 0.14, 6, 12));
  const buildArm = (xPos: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xPos, 0.04, 0.02);
    const armMesh = new THREE.Mesh(armGeo, accentMetalMat);
    armMesh.position.y = -0.08;
    armMesh.castShadow = true;
    armPivot.add(armMesh);
    bodyGroup.add(armPivot);
    return armPivot;
  };
  const leftArm = buildArm(-0.38);
  const rightArm = buildArm(0.38);

  // 8. Procedural Head Accessories (All 6 Shop Hats)
  const headAccessory = new THREE.Group();
  headAccessory.position.set(0, 0.34, 0);
  bodyGroup.add(headAccessory);

  if (config.hat === 'none') {
    const stalkGeo = track(new THREE.CylinderGeometry(0.018, 0.024, 0.18, 10));
    const stalk = new THREE.Mesh(stalkGeo, darkSlateMat);
    stalk.position.y = 0.09;
    headAccessory.add(stalk);

    const orbGeo = track(new THREE.SphereGeometry(0.055, 16, 16));
    const orbMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfb7185,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.y = 0.2;
    orb.castShadow = true;
    headAccessory.add(orb);
  } else if (config.hat === 'cap') {
    const capMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.45,
        metalness: 0.1,
      })
    );
    const brimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.5,
        metalness: 0.12,
      })
    );
    const domeGeo = track(
      new THREE.SphereGeometry(0.26, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54)
    );
    const dome = new THREE.Mesh(domeGeo, capMat);
    dome.scale.set(1.08, 0.85, 1.0);
    dome.position.y = -0.01;
    dome.castShadow = true;
    headAccessory.add(dome);

    const brimGeo = track(new THREE.CylinderGeometry(0.24, 0.26, 0.035, 18));
    const brim = new THREE.Mesh(brimGeo, brimMat);
    brim.position.set(0, 0.02, 0.17);
    brim.scale.set(0.9, 1, 0.85);
    brim.rotation.x = 0.12;
    headAccessory.add(brim);
  } else if (config.hat === 'cat_ears') {
    const earMat = track(
      new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.4 })
    );
    const innerMat = track(
      new THREE.MeshStandardMaterial({ color: 0xfce7f3, roughness: 0.5 })
    );
    const earGeo = track(new THREE.ConeGeometry(0.11, 0.24, 4));
    const innerGeo = track(new THREE.ConeGeometry(0.065, 0.15, 4));
    for (const sx of [-0.18, 0.18]) {
      const ear = new THREE.Mesh(earGeo, earMat);
      ear.position.set(sx, 0.09, 0.02);
      ear.rotation.z = sx < 0 ? 0.26 : -0.26;
      ear.rotation.y = Math.PI / 4;
      ear.castShadow = true;
      headAccessory.add(ear);

      const inner = new THREE.Mesh(innerGeo, innerMat);
      inner.position.set(sx * 0.98, 0.08, 0.055);
      inner.rotation.z = sx < 0 ? 0.26 : -0.26;
      inner.rotation.y = Math.PI / 4;
      headAccessory.add(inner);
    }
  } else if (config.hat === 'headphones') {
    const bandMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x7c3aed,
        roughness: 0.25,
        metalness: 0.65,
      })
    );
    const cupMat = track(
      new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.35, metalness: 0.2 })
    );
    const bandGeo = track(new THREE.TorusGeometry(0.35, 0.032, 12, 28, Math.PI));
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.y = -0.28;
    band.castShadow = true;
    headAccessory.add(band);

    const cupGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 16));
    cupGeo.rotateZ(Math.PI / 2);
    for (const sx of [-0.36, 0.36]) {
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(sx, -0.28, 0.02);
      cup.castShadow = true;
      headAccessory.add(cup);
    }
  } else if (config.hat === 'crown') {
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.2,
        metalness: 0.9,
      })
    );
    const rubyMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.6,
        roughness: 0.15,
      })
    );
    const baseRingGeo = track(new THREE.CylinderGeometry(0.21, 0.18, 0.11, 16));
    const baseRing = new THREE.Mesh(baseRingGeo, goldMat);
    baseRing.position.y = 0.06;
    baseRing.castShadow = true;
    headAccessory.add(baseRing);

    const spikeGeo = track(new THREE.ConeGeometry(0.055, 0.14, 4));
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, goldMat);
      spike.position.set(Math.sin(ang) * 0.18, 0.16, Math.cos(ang) * 0.18);
      spike.castShadow = true;
      headAccessory.add(spike);
    }

    const gemGeo = track(new THREE.OctahedronGeometry(0.045, 0));
    const gem = new THREE.Mesh(gemGeo, rubyMat);
    gem.position.set(0, 0.07, 0.2);
    headAccessory.add(gem);
  } else if (config.hat === 'halo') {
    const haloMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.25,
        roughness: 0.1,
        metalness: 0.2,
      })
    );
    const haloGeo = track(new THREE.TorusGeometry(0.24, 0.032, 14, 32));
    haloGeo.rotateX(Math.PI / 2);
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.y = 0.22;
    headAccessory.add(halo);
  }

  return {
    root,
    bodyGroup,
    leftWheel,
    rightWheel,
    leftArm,
    rightArm,
    thrusterRings,
    headAccessory,
    contactShadow,
    directionChevron,
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
