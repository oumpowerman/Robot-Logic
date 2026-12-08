import * as THREE from 'three';
import type { Direction, StageDefinition } from '../../types/game.ts';
import {
  createHazardStripeTexture,
  createTileSurfaceTexture,
  WORLD_3D_THEMES,
  type WorldBiomeTheme,
} from './biomeThemes.ts';
import { SEASON_VISUAL_PROFILES, type SeasonId } from './seasonWeather.ts';

const _whiteColor = new THREE.Color(0xffffff);
const _targetFloorColor = new THREE.Color();
const _targetWallCapColor = new THREE.Color();
const _targetPlinthTopColor = new THREE.Color();
const _targetPropAccentColor = new THREE.Color();
const _targetPropBodyColor = new THREE.Color();
const _seasonColorTmp = new THREE.Color();

export function gridToWorld(
  row: number,
  col: number,
  rows: number,
  cols: number,
  target = new THREE.Vector3()
): THREE.Vector3 {
  return target.set(col - (cols - 1) / 2, 0, row - (rows - 1) / 2);
}

export function directionToYaw(dir: Direction): number {
  switch (dir) {
    case 'S':
      return 0;
    case 'E':
      return Math.PI / 2;
    case 'N':
      return Math.PI;
    case 'W':
      return -Math.PI / 2;
  }
}

interface CrystalProp {
  key: string;
  group: THREE.Group;
  gem: THREE.Mesh;
  ring: THREE.Mesh;
  baseY: number;
  absorbProgress: number;
}

interface SwitchProp {
  key: string;
  plate: THREE.Mesh;
  plateMat: THREE.MeshStandardMaterial;
}

interface DoorProp {
  key: string;
  position: THREE.Vector3;
  beams: THREE.Mesh[];
  beamMat: THREE.MeshStandardMaterial;
  leftPillarCap: THREE.MeshStandardMaterial;
  openProgress: number;
}

interface PortalProp {
  key: string;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  disc: THREE.Mesh;
}

interface QuizGateProp {
  key: string;
  leftMonolith: THREE.Mesh;
  rightMonolith: THREE.Mesh;
  prism: THREE.Mesh;
  prismMat: THREE.MeshStandardMaterial;
  openProgress: number;
}

export interface StageDioramaHandle {
  root: THREE.Group;
  theme: WorldBiomeTheme;
  doorWorldPositions: THREE.Vector3[];
  update: (
    elapsed: number,
    dt: number,
    state: {
      collectedCrystals: Set<string>;
      switchesPressed: Set<string>;
      doorsOpened: boolean;
      unlockedQuizGates: Set<string>;
      robotRow: number;
      robotCol: number;
      robotDir: Direction;
      season: SeasonId;
    }
  ) => void;
  dispose: () => void;
}

export function buildStageDiorama(
  stage: StageDefinition,
  maxAnisotropy: number,
  shadowTexture: THREE.CanvasTexture
): StageDioramaHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const theme = WORLD_3D_THEMES[stage.worldId] ?? WORLD_3D_THEMES[1];
  const root = new THREE.Group();
  root.name = `StageDiorama_${stage.stageNumber}`;

  const boardW = stage.cols;
  const boardD = stage.rows;

  // 1. Multi-Tier Floating Architectural Plinth (grounded island base)
  const plinthMatTop = track(
    new THREE.MeshStandardMaterial({
      color: theme.plinthTopHex,
      roughness: 0.55,
      metalness: 0.08,
    })
  );
  const plinthMatSide = track(
    new THREE.MeshStandardMaterial({
      color: theme.plinthSideHex,
      roughness: 0.65,
      metalness: 0.14,
    })
  );
  const plinthTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.plinthTrimHex,
      roughness: 0.25,
      metalness: 0.72,
    })
  );

  // Outer deck slab surrounding the playable grid
  const deckGeo = track(new THREE.BoxGeometry(boardW + 1.15, 0.34, boardD + 1.15));
  const deckMesh = new THREE.Mesh(deckGeo, plinthMatTop);
  deckMesh.position.y = -0.22;
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = true;
  root.add(deckMesh);

  // Metallic accent band around plinth
  const bandGeo = track(new THREE.BoxGeometry(boardW + 1.24, 0.09, boardD + 1.24));
  const bandMesh = new THREE.Mesh(bandGeo, plinthTrimMat);
  bandMesh.position.y = -0.24;
  root.add(bandMesh);

  // Tapered lower architectural foundation skirt
  const lowerGeo = track(new THREE.BoxGeometry(boardW + 0.55, 0.45, boardD + 0.55));
  const lowerMesh = new THREE.Mesh(lowerGeo, plinthMatSide);
  lowerMesh.position.y = -0.58;
  lowerMesh.castShadow = true;
  root.add(lowerMesh);

  // Subtle under-island floating stabilizer core glow
  const coreGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: theme.accentGlowHex,
      transparent: true,
      opacity: 0.55,
    })
  );
  const coreRingGeo = track(
    new THREE.TorusGeometry(Math.min(boardW, boardD) * 0.32, 0.04, 10, 32)
  );
  coreRingGeo.rotateX(Math.PI / 2);
  const coreRing = new THREE.Mesh(coreRingGeo, coreGlowMat);
  coreRing.position.y = -0.82;
  root.add(coreRing);

  // 2. Biome Perimeter Scenery Props seated flush on the outer plinth ledge
  const scenerySpinners: THREE.Object3D[] = [];
  const halfX = boardW / 2 + 0.36;
  const halfZ = boardD / 2 + 0.36;
  const cornerSpots: Array<[number, number]> = [
    [-halfX, -halfZ],
    [halfX, -halfZ],
    [-halfX, halfZ],
    [halfX, halfZ],
  ];

  const propAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.accentGlowHex,
      emissive: theme.accentGlowHex,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.3,
    })
  );
  const propBodyMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.wallCapHex,
      roughness: 0.4,
      metalness: 0.2,
    })
  );
  const propStemMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.wallTrimHex,
      roughness: 0.35,
      metalness: 0.65,
    })
  );

  // Winter snow cap material & pooled snow cushions (revealed smoothly in winter)
  const snowCapMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.14,
      roughness: 0.4,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
    })
  );
  const cornerSnowGeo = track(new THREE.CylinderGeometry(0.22, 0.34, 0.08, 12));
  const wallSnowSlabGeo = track(new THREE.BoxGeometry(0.76, 0.09, 0.76));
  const wallSnowMoundGeo = track(new THREE.CylinderGeometry(0.24, 0.34, 0.06, 10));
  const snowCaps: THREE.Object3D[] = [];

  for (const [cx, cz] of cornerSpots) {
    const cornerDrift = new THREE.Mesh(cornerSnowGeo, snowCapMat);
    cornerDrift.position.set(cx, -0.02, cz);
    cornerDrift.scale.set(1, 0.001, 1);
    cornerDrift.visible = false;
    cornerDrift.receiveShadow = true;
    root.add(cornerDrift);
    snowCaps.push(cornerDrift);
  }

  for (const [cx, cz] of cornerSpots) {
    const propGroup = new THREE.Group();
    propGroup.position.set(cx, -0.05, cz);

    if (theme.sceneryKind === 'botanical') {
      // Layered pastel cyber-tree
      const trunk = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.05, 0.075, 0.32, 10)),
        propStemMat
      );
      trunk.position.y = 0.16;
      trunk.castShadow = true;
      propGroup.add(trunk);

      const canopy1 = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.24, 0.38, 7)),
        propBodyMat
      );
      canopy1.position.y = 0.44;
      canopy1.castShadow = true;
      propGroup.add(canopy1);

      const canopy2 = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.17, 0.3, 7)),
        propAccentMat
      );
      canopy2.position.y = 0.66;
      canopy2.castShadow = true;
      propGroup.add(canopy2);
    } else if (theme.sceneryKind === 'radar') {
      const mast = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.04, 0.08, 0.52, 12)),
        propStemMat
      );
      mast.position.y = 0.26;
      mast.castShadow = true;
      propGroup.add(mast);

      const dishPivot = new THREE.Group();
      dishPivot.position.y = 0.56;
      const dish = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45)),
        propBodyMat
      );
      dish.rotation.x = Math.PI * 0.72;
      dishPivot.add(dish);
      const tip = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.045, 10, 10)),
        propAccentMat
      );
      tip.position.set(0, 0.06, 0.08);
      dishPivot.add(tip);
      propGroup.add(dishPivot);
      scenerySpinners.push(dishPivot);
    } else if (theme.sceneryKind === 'obelisk') {
      const base = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.16, 0.2, 0.14, 6)),
        propStemMat
      );
      base.position.y = 0.07;
      propGroup.add(base);

      const spire = new THREE.Mesh(
        track(new THREE.OctahedronGeometry(0.16, 0)),
        propAccentMat
      );
      spire.scale.set(0.75, 2.2, 0.75);
      spire.position.y = 0.54;
      spire.castShadow = true;
      propGroup.add(spire);
      scenerySpinners.push(spire);
    } else if (theme.sceneryKind === 'turbine') {
      const tower = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.04, 0.085, 0.62, 10)),
        propBodyMat
      );
      tower.position.y = 0.31;
      tower.castShadow = true;
      propGroup.add(tower);

      const rotor = new THREE.Group();
      rotor.position.set(0, 0.62, 0.06);
      const bladeGeo = track(new THREE.BoxGeometry(0.045, 0.28, 0.015));
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(bladeGeo, propAccentMat);
        const angle = (b / 3) * Math.PI * 2;
        blade.position.set(Math.cos(angle) * 0.12, Math.sin(angle) * 0.12, 0);
        blade.rotation.z = angle - Math.PI / 2;
        rotor.add(blade);
      }
      propGroup.add(rotor);
      scenerySpinners.push(rotor);
    } else {
      // Orbital spire
      const pylon = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.055, 0.11, 0.45, 10)),
        propStemMat
      );
      pylon.position.y = 0.22;
      pylon.castShadow = true;
      propGroup.add(pylon);

      const ringPivot = new THREE.Group();
      ringPivot.position.y = 0.58;
      const ring = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.18, 0.025, 10, 24)),
        propAccentMat
      );
      ring.rotation.x = Math.PI * 0.35;
      ringPivot.add(ring);
      const orb = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.075, 14, 14)),
        propBodyMat
      );
      ringPivot.add(orb);
      propGroup.add(ringPivot);
      scenerySpinners.push(ringPivot);
    }

    root.add(propGroup);
  }

  // 3. Shared Floor Tile Geometries & Textures
  const tileTexLight = track(
    createTileSurfaceTexture(theme.floorLightHex, theme.floorGridLine, maxAnisotropy)
  );
  const tileTexDark = track(
    createTileSurfaceTexture(theme.floorDarkHex, theme.floorGridLine, maxAnisotropy)
  );
  const hazardTex = track(createHazardStripeTexture(maxAnisotropy));

  const floorMatLight = track(
    new THREE.MeshStandardMaterial({
      map: tileTexLight,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  const floorMatDark = track(
    new THREE.MeshStandardMaterial({
      map: tileTexDark,
      roughness: 0.62,
      metalness: 0.06,
    })
  );
  const floorGeo = track(new THREE.BoxGeometry(0.95, 0.1, 0.95));

  // Shared Wall Materials & Geometries (3-part architectural block)
  const wallBaseMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.wallTrimHex,
      roughness: 0.32,
      metalness: 0.65,
    })
  );
  const wallMainMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.wallMainHex,
      roughness: 0.52,
      metalness: 0.1,
    })
  );
  const wallCapMat = track(
    new THREE.MeshStandardMaterial({
      color: theme.wallCapHex,
      roughness: 0.28,
      metalness: 0.25,
    })
  );
  const wallBaseGeo = track(new THREE.BoxGeometry(0.92, 0.1, 0.92));
  const wallMainGeo = track(new THREE.BoxGeometry(0.84, 0.56, 0.84));
  const wallCapGeo = track(new THREE.BoxGeometry(0.72, 0.08, 0.72));

  // Pit Materials
  const pitRimMat = track(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.55,
      metalness: 0.2,
    })
  );
  const pitAbyssMat = track(
    new THREE.MeshBasicMaterial({ color: 0x090d16 })
  );
  const pitGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.6,
    })
  );

  // Dynamic Interactive Prop Registries
  const crystals: CrystalProp[] = [];
  const switches: SwitchProp[] = [];
  const doors: DoorProp[] = [];
  const portals: PortalProp[] = [];
  const quizGates: QuizGateProp[] = [];
  let goalOuterRing: THREE.Mesh | null = null;
  let goalInnerRing: THREE.Mesh | null = null;
  let goalSpire: THREE.Mesh | null = null;
  let goalBeam: THREE.Mesh | null = null;

  const crystalGemGeo = track(new THREE.OctahedronGeometry(0.22, 0));
  const crystalRingGeo = track(new THREE.TorusGeometry(0.28, 0.022, 10, 24));
  const crystalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      iridescence: 0.75,
    })
  );
  const crystalRingMat = track(
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 })
  );
  const crystalShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.35,
    })
  );
  const smallShadowGeo = track(new THREE.PlaneGeometry(0.56, 0.56));

  // 4. Populate Grid Tiles & Mechanics
  const posTmp = new THREE.Vector3();
  for (let r = 0; r < stage.rows; r++) {
    for (let c = 0; c < stage.cols; c++) {
      const tile = stage.grid[r][c];
      const key = `${r},${c}`;
      gridToWorld(r, c, stage.rows, stage.cols, posTmp);

      // Floor Tile (all except pit get standard flush floor slab top at y = 0)
      if (tile === 'pit') {
        const pitRim = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.95, 0.1, 0.95)),
          pitRimMat
        );
        pitRim.position.set(posTmp.x, -0.05, posTmp.z);
        pitRim.receiveShadow = true;
        root.add(pitRim);

        const abyss = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.66, 0.11, 0.66)),
          pitAbyssMat
        );
        abyss.position.set(posTmp.x, -0.048, posTmp.z);
        root.add(abyss);

        const pitRing = new THREE.Mesh(
          track(new THREE.RingGeometry(0.22, 0.28, 20)),
          pitGlowMat
        );
        pitRing.rotation.x = -Math.PI / 2;
        pitRing.position.set(posTmp.x, 0.015, posTmp.z);
        root.add(pitRing);
      } else {
        const isAlt = (r + c) % 2 === 1;
        const floorMesh = new THREE.Mesh(
          floorGeo,
          isAlt ? floorMatDark : floorMatLight
        );
        floorMesh.position.set(posTmp.x, -0.05, posTmp.z);
        floorMesh.receiveShadow = true;
        root.add(floorMesh);
      }

      if (tile === 'wall') {
        const wallGroup = new THREE.Group();
        wallGroup.position.set(posTmp.x, 0, posTmp.z);

        const base = new THREE.Mesh(wallBaseGeo, wallBaseMat);
        base.position.y = 0.05;
        base.castShadow = true;
        base.receiveShadow = true;
        wallGroup.add(base);

        const main = new THREE.Mesh(wallMainGeo, wallMainMat);
        main.position.y = 0.36;
        main.castShadow = true;
        main.receiveShadow = true;
        wallGroup.add(main);

        const cap = new THREE.Mesh(wallCapGeo, wallCapMat);
        cap.position.y = 0.67;
        cap.castShadow = true;
        cap.receiveShadow = true;
        wallGroup.add(cap);

        // Winter snow cushion resting cleanly on top of the wall cap (y = 0.71)
        const snowCapGroup = new THREE.Group();
        snowCapGroup.position.y = 0.71;
        snowCapGroup.scale.set(1, 0.001, 1);
        snowCapGroup.visible = false;

        const snowSlab = new THREE.Mesh(wallSnowSlabGeo, snowCapMat);
        snowSlab.position.y = 0.045;
        snowSlab.castShadow = true;
        snowSlab.receiveShadow = true;
        snowCapGroup.add(snowSlab);

        const snowMound = new THREE.Mesh(wallSnowMoundGeo, snowCapMat);
        snowMound.position.y = 0.1;
        snowMound.receiveShadow = true;
        snowCapGroup.add(snowMound);

        wallGroup.add(snowCapGroup);
        snowCaps.push(snowCapGroup);

        root.add(wallGroup);
      } else if (tile === 'start') {
        const startRing = new THREE.Mesh(
          track(new THREE.RingGeometry(0.28, 0.39, 28)),
          track(
            new THREE.MeshBasicMaterial({
              color: 0x10b981,
              transparent: true,
              opacity: 0.85,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          )
        );
        startRing.rotation.x = -Math.PI / 2;
        startRing.position.set(posTmp.x, 0.014, posTmp.z);
        root.add(startRing);
      } else if (tile === 'crystal') {
        const group = new THREE.Group();
        group.position.set(posTmp.x, 0, posTmp.z);

        const gem = new THREE.Mesh(crystalGemGeo, crystalMat);
        gem.position.y = 0.44;
        gem.scale.set(0.85, 1.35, 0.85);
        gem.castShadow = true;
        group.add(gem);

        const ring = new THREE.Mesh(crystalRingGeo, crystalRingMat);
        ring.position.y = 0.44;
        ring.rotation.x = Math.PI * 0.38;
        group.add(ring);

        const shadow = new THREE.Mesh(smallShadowGeo, crystalShadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.015;
        group.add(shadow);

        root.add(group);
        crystals.push({
          key,
          group,
          gem,
          ring,
          baseY: 0.44,
          absorbProgress: 0,
        });
      } else if (tile === 'goal') {
        const goalGroup = new THREE.Group();
        goalGroup.position.set(posTmp.x, 0, posTmp.z);

        const padMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            roughness: 0.25,
            metalness: 0.78,
          })
        );
        const pad = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.4, 0.45, 0.08, 24)),
          padMat
        );
        pad.position.y = 0.04;
        pad.receiveShadow = true;
        pad.castShadow = true;
        goalGroup.add(pad);

        const glowGoldMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xfde047,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.0,
            roughness: 0.15,
            metalness: 0.5,
          })
        );
        goalSpire = new THREE.Mesh(
          track(new THREE.OctahedronGeometry(0.18, 0)),
          glowGoldMat
        );
        goalSpire.scale.set(0.9, 1.5, 0.9);
        goalSpire.position.y = 0.52;
        goalSpire.castShadow = true;
        goalGroup.add(goalSpire);

        goalOuterRing = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.36, 0.025, 12, 32)),
          glowGoldMat
        );
        goalOuterRing.position.y = 0.52;
        goalGroup.add(goalOuterRing);

        goalInnerRing = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.27, 0.02, 10, 28)),
          glowGoldMat
        );
        goalInnerRing.position.y = 0.52;
        goalGroup.add(goalInnerRing);

        // Rising translucent holographic beacon pillar
        const beamMat = track(
          new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
        goalBeam = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.24, 0.36, 1.85, 20, 1, true)),
          beamMat
        );
        goalBeam.position.y = 0.95;
        goalGroup.add(goalBeam);

        root.add(goalGroup);
      } else if (tile === 'switch') {
        const swGroup = new THREE.Group();
        swGroup.position.set(posTmp.x, 0, posTmp.z);

        const bezel = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.36, 0.4, 0.07, 20)),
          wallBaseMat
        );
        bezel.position.y = 0.035;
        bezel.receiveShadow = true;
        swGroup.add(bezel);

        const plateMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xfb923c,
            emissive: 0xea580c,
            emissiveIntensity: 0.55,
            roughness: 0.3,
            metalness: 0.25,
          })
        );
        const plate = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.28, 0.3, 0.09, 20)),
          plateMat
        );
        plate.position.y = 0.1;
        plate.castShadow = true;
        swGroup.add(plate);

        root.add(swGroup);
        switches.push({ key, plate, plateMat });
      } else if (tile === 'door') {
        const doorGroup = new THREE.Group();
        doorGroup.position.set(posTmp.x, 0, posTmp.z);

        const pillarMat = track(
          new THREE.MeshStandardMaterial({
            color: 0x334155,
            roughness: 0.45,
            metalness: 0.65,
          })
        );
        const capMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xf43f5e,
            emissive: 0xe11d48,
            emissiveIntensity: 0.9,
            roughness: 0.2,
          })
        );
        const pillarGeo = track(new THREE.BoxGeometry(0.14, 0.72, 0.16));
        const pillarCapGeo = track(new THREE.BoxGeometry(0.16, 0.08, 0.18));

        for (const sx of [-0.38, 0.38]) {
          const p = new THREE.Mesh(pillarGeo, pillarMat);
          p.position.set(sx, 0.36, 0);
          p.castShadow = true;
          doorGroup.add(p);

          const cMesh = new THREE.Mesh(pillarCapGeo, capMat);
          cMesh.position.set(sx, 0.74, 0);
          doorGroup.add(cMesh);
        }

        const beamMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xfb7185,
            emissive: 0xf43f5e,
            emissiveIntensity: 1.5,
            transparent: true,
            opacity: 0.92,
            roughness: 0.1,
          })
        );
        const beamGeo = track(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 12));
        beamGeo.rotateZ(Math.PI / 2);

        const beams: THREE.Mesh[] = [];
        for (const by of [0.2, 0.4, 0.6]) {
          const beam = new THREE.Mesh(beamGeo, beamMat);
          beam.position.set(0, by, 0);
          doorGroup.add(beam);
          beams.push(beam);
        }

        root.add(doorGroup);
        doors.push({
          key,
          position: posTmp.clone(),
          beams,
          beamMat,
          leftPillarCap: capMat,
          openProgress: 0,
        });
      } else if (tile === 'portal_a' || tile === 'portal_b') {
        const isA = tile === 'portal_a';
        const pColor = isA ? 0x38bdf8 : 0xc084fc;
        const pEmissive = isA ? 0x0284c7 : 0x7e22ce;

        const pGroup = new THREE.Group();
        pGroup.position.set(posTmp.x, 0, posTmp.z);

        const ringMat = track(
          new THREE.MeshStandardMaterial({
            color: pColor,
            emissive: pEmissive,
            emissiveIntensity: 1.0,
            roughness: 0.18,
            metalness: 0.7,
          })
        );
        const outerRing = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.38, 0.04, 12, 32)),
          ringMat
        );
        outerRing.rotation.x = Math.PI / 2;
        outerRing.position.y = 0.06;
        pGroup.add(outerRing);

        const innerRing = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.25, 0.024, 10, 28)),
          ringMat
        );
        innerRing.rotation.x = Math.PI / 2;
        innerRing.position.y = 0.18;
        pGroup.add(innerRing);

        const disc = new THREE.Mesh(
          track(new THREE.CircleGeometry(0.32, 24)),
          track(
            new THREE.MeshBasicMaterial({
              color: pColor,
              transparent: true,
              opacity: 0.35,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          )
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 0.04;
        pGroup.add(disc);

        root.add(pGroup);
        portals.push({ key, outerRing, innerRing, disc });
      } else if (tile === 'quiz_gate') {
        const qGroup = new THREE.Group();
        qGroup.position.set(posTmp.x, 0, posTmp.z);

        const monoMat = track(
          new THREE.MeshStandardMaterial({
            color: 0x8b5cf6,
            roughness: 0.25,
            metalness: 0.55,
          })
        );
        const monoGeo = track(new THREE.BoxGeometry(0.22, 0.78, 0.22));
        const leftMonolith = new THREE.Mesh(monoGeo, monoMat);
        leftMonolith.position.set(-0.24, 0.39, 0);
        leftMonolith.castShadow = true;
        qGroup.add(leftMonolith);

        const rightMonolith = new THREE.Mesh(monoGeo, monoMat);
        rightMonolith.position.set(0.24, 0.39, 0);
        rightMonolith.castShadow = true;
        qGroup.add(rightMonolith);

        const prismMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xa78bfa,
            emissive: 0x7c3aed,
            emissiveIntensity: 1.1,
            roughness: 0.15,
            metalness: 0.2,
          })
        );
        const prism = new THREE.Mesh(
          track(new THREE.OctahedronGeometry(0.18, 0)),
          prismMat
        );
        prism.position.y = 0.58;
        prism.castShadow = true;
        qGroup.add(prism);

        root.add(qGroup);
        quizGates.push({
          key,
          leftMonolith,
          rightMonolith,
          prism,
          prismMat,
          openProgress: 0,
        });
      }
    }
  }

  // 5. Crisp Forward Target Reticle hovering just above the tile ahead of the robot
  const reticleMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x5658e5,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const reticleMesh = new THREE.Mesh(
    track(new THREE.RingGeometry(0.32, 0.4, 4)),
    reticleMat
  );
  reticleMesh.rotation.x = -Math.PI / 2;
  reticleMesh.rotation.z = Math.PI / 4;
  reticleMesh.position.y = 0.03;
  root.add(reticleMesh);

  const deltaMap: Record<Direction, [number, number]> = {
    N: [-1, 0],
    E: [0, 1],
    S: [1, 0],
    W: [0, -1],
  };

  const baseWallCapColor = new THREE.Color(theme.wallCapHex);
  const basePlinthTopColor = new THREE.Color(theme.plinthTopHex);
  const basePropAccentColor = new THREE.Color(theme.accentGlowHex);
  let snowCapProgress = 0;

  return {
    root,
    theme,
    doorWorldPositions: doors.map((d) => d.position.clone()),
    update: (elapsed, dt, state) => {
      // Smoothly transition seasonal floor wet/frost sheen, wall caps, scenery & winter snow caps
      const seasonProfile = SEASON_VISUAL_PROFILES[state.season];
      const seasonAlpha = 1 - Math.exp(-4.5 * dt);

      _seasonColorTmp.setHex(seasonProfile.floorTintHex);
      _targetFloorColor.copy(_whiteColor).lerp(_seasonColorTmp, seasonProfile.floorTintBlend);
      floorMatLight.color.lerp(_targetFloorColor, seasonAlpha);
      floorMatDark.color.lerp(_targetFloorColor, seasonAlpha);
      floorMatLight.roughness = THREE.MathUtils.damp(
        floorMatLight.roughness,
        seasonProfile.floorRoughness,
        4.5,
        dt
      );
      floorMatDark.roughness = THREE.MathUtils.damp(
        floorMatDark.roughness,
        seasonProfile.floorRoughness,
        4.5,
        dt
      );
      floorMatLight.metalness = THREE.MathUtils.damp(
        floorMatLight.metalness,
        seasonProfile.floorMetalness,
        4.5,
        dt
      );
      floorMatDark.metalness = THREE.MathUtils.damp(
        floorMatDark.metalness,
        seasonProfile.floorMetalness,
        4.5,
        dt
      );

      _seasonColorTmp.setHex(seasonProfile.wallCapTintHex);
      _targetWallCapColor.copy(baseWallCapColor).lerp(_seasonColorTmp, seasonProfile.wallCapBlend);
      wallCapMat.color.lerp(_targetWallCapColor, seasonAlpha);
      _targetPlinthTopColor
        .copy(basePlinthTopColor)
        .lerp(_seasonColorTmp, seasonProfile.wallCapBlend * 0.65);
      plinthMatTop.color.lerp(_targetPlinthTopColor, seasonAlpha);
      plinthMatTop.roughness = THREE.MathUtils.damp(
        plinthMatTop.roughness,
        seasonProfile.floorRoughness,
        4.5,
        dt
      );
      plinthMatTop.metalness = THREE.MathUtils.damp(
        plinthMatTop.metalness,
        seasonProfile.floorMetalness * 0.8,
        4.5,
        dt
      );

      _seasonColorTmp.setHex(seasonProfile.sceneryTintHex);
      _targetPropAccentColor
        .copy(basePropAccentColor)
        .lerp(_seasonColorTmp, seasonProfile.sceneryTintBlend);
      propAccentMat.color.lerp(_targetPropAccentColor, seasonAlpha);
      propAccentMat.emissive.lerp(_targetPropAccentColor, seasonAlpha);
      _targetPropBodyColor
        .copy(baseWallCapColor)
        .lerp(_seasonColorTmp, seasonProfile.sceneryTintBlend * 0.45);
      propBodyMat.color.lerp(_targetPropBodyColor, seasonAlpha);

      snowCapProgress = THREE.MathUtils.damp(
        snowCapProgress,
        seasonProfile.snowCapAmount,
        4.2,
        dt
      );
      const showSnow = snowCapProgress > 0.015;
      for (const cap of snowCaps) {
        cap.visible = showSnow;
        if (showSnow) {
          const xz = 0.86 + 0.14 * snowCapProgress;
          cap.scale.set(xz, snowCapProgress, xz);
        }
      }

      // Animate ambient perimeter scenery
      for (const s of scenerySpinners) {
        s.rotation.y = elapsed * 0.7;
      }

      // Animate floating crystals + smooth shrink/rise absorb when collected
      for (const c of crystals) {
        const isCollected = state.collectedCrystals.has(c.key);
        const targetAbsorb = isCollected ? 1 : 0;
        c.absorbProgress = THREE.MathUtils.damp(c.absorbProgress, targetAbsorb, 9, dt);
        const visScale = Math.max(0.001, 1 - c.absorbProgress);
        c.group.visible = visScale > 0.02;
        if (c.group.visible) {
          c.gem.rotation.y = elapsed * 2.2;
          c.gem.position.y =
            c.baseY + Math.sin(elapsed * 3.1 + c.group.position.x) * 0.06 + c.absorbProgress * 0.7;
          c.gem.scale.set(0.85 * visScale, 1.35 * visScale, 0.85 * visScale);
          c.ring.rotation.z = elapsed * 2.8;
          c.ring.position.y = c.gem.position.y;
          c.ring.scale.setScalar(visScale);
        }
      }

      // Animate goal beacon rings & spire
      if (goalSpire && goalOuterRing && goalInnerRing && goalBeam) {
        goalSpire.rotation.y = elapsed * 1.8;
        goalSpire.position.y = 0.52 + Math.sin(elapsed * 2.6) * 0.06;
        goalOuterRing.rotation.x = elapsed * 1.1;
        goalOuterRing.rotation.y = elapsed * 0.9;
        goalInnerRing.rotation.x = -elapsed * 1.4;
        goalInnerRing.rotation.z = elapsed * 1.2;
        (goalBeam.material as THREE.MeshBasicMaterial).opacity =
          0.16 + Math.sin(elapsed * 2.8) * 0.05;
      }

      // Animate pressure switches
      for (const sw of switches) {
        const pressed = state.switchesPressed.has(sw.key);
        const targetY = pressed ? 0.055 : 0.105;
        sw.plate.position.y = THREE.MathUtils.damp(sw.plate.position.y, targetY, 14, dt);
        sw.plateMat.color.setHex(pressed ? 0x10b981 : 0xfb923c);
        sw.plateMat.emissive.setHex(pressed ? 0x059669 : 0xea580c);
      }

      // Animate laser security doors retracting smoothly
      for (const door of doors) {
        const targetOpen = state.doorsOpened ? 1 : 0;
        door.openProgress = THREE.MathUtils.damp(door.openProgress, targetOpen, 10, dt);
        const beamScale = Math.max(0.001, 1 - door.openProgress);
        door.beamMat.opacity = 0.92 * beamScale;
        for (const b of door.beams) {
          b.visible = beamScale > 0.03;
          b.scale.set(1, beamScale, 1);
        }
        door.leftPillarCap.color.setHex(state.doorsOpened ? 0x34d399 : 0xf43f5e);
        door.leftPillarCap.emissive.setHex(state.doorsOpened ? 0x10b981 : 0xe11d48);
      }

      // Animate 4D dimensional portals
      for (const portal of portals) {
        portal.outerRing.rotation.z = elapsed * 1.4;
        portal.innerRing.rotation.z = -elapsed * 2.4;
        portal.innerRing.position.y = 0.16 + Math.sin(elapsed * 3.5) * 0.05;
        portal.disc.rotation.z = elapsed * 1.8;
      }

      // Animate crystalline Logic Quiz Gates parting open
      for (const qg of quizGates) {
        const unlocked = state.unlockedQuizGates.has(qg.key);
        const targetOpen = unlocked ? 1 : 0;
        qg.openProgress = THREE.MathUtils.damp(qg.openProgress, targetOpen, 9, dt);
        const sep = 0.24 + qg.openProgress * 0.22;
        qg.leftMonolith.position.x = -sep;
        qg.rightMonolith.position.x = sep;
        qg.leftMonolith.scale.y = 1 - qg.openProgress * 0.45;
        qg.rightMonolith.scale.y = 1 - qg.openProgress * 0.45;
        qg.leftMonolith.position.y = 0.39 * qg.leftMonolith.scale.y;
        qg.rightMonolith.position.y = 0.39 * qg.rightMonolith.scale.y;
        qg.prism.rotation.y = elapsed * 2.1;
        qg.prism.position.y = 0.58 + Math.sin(elapsed * 3.0) * 0.05 + qg.openProgress * 0.4;
        qg.prism.scale.setScalar(Math.max(0.001, 1 - qg.openProgress));
        qg.prism.visible = qg.openProgress < 0.96;
        qg.prismMat.color.setHex(unlocked ? 0x34d399 : 0xa78bfa);
      }

      // Position forward target reticle
      const [dr, dc] = deltaMap[state.robotDir];
      const tr = state.robotRow + dr;
      const tc = state.robotCol + dc;
      const inBounds = tr >= 0 && tr < stage.rows && tc >= 0 && tc < stage.cols;
      reticleMesh.visible = inBounds;
      if (inBounds) {
        gridToWorld(tr, tc, stage.rows, stage.cols, posTmp);
        reticleMesh.position.set(posTmp.x, 0.032, posTmp.z);
        const tileAhead = stage.grid[tr][tc];
        if (tileAhead === 'wall') {
          reticleMat.color.setHex(0xf43f5e);
        } else if (tileAhead === 'pit') {
          reticleMat.color.setHex(0xf59e0b);
        } else {
          reticleMat.color.setHex(0x5658e5);
        }
        const pulseScale = 0.95 + Math.sin(elapsed * 4.5) * 0.05;
        reticleMesh.scale.setScalar(pulseScale);
      }
    },
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
