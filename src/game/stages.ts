import type {
  BlockType,
  Direction,
  GridPoint,
  StageDefinition,
  TileType,
  WorldId,
} from '../types/game.ts';
import { countCodeBlocks } from './engine.ts';
import { getQuizForStage } from './quizzes.ts';
import { solveProceduralStage } from './stageSolutions.ts';
import {
  buildStageFromBlueprint,
  getWorldForStage,
  WORLDS,
  type WorldMetadata,
} from './blueprintParser.ts';
import { BLUEPRINTS_TIER_1_TO_5 } from './blueprintsTier1to5.ts';
import { BLUEPRINTS_TIER_6_TO_10 } from './blueprintsTier6to10.ts';
import { BLUEPRINTS_TIER_11_TO_12 } from './blueprintsTier11to12.ts';
import { BLUEPRINTS_TIER_13_TO_14 } from './blueprintsTier13to14.ts';
import { BLUEPRINTS_TIER_15_TO_16 } from './blueprintsTier15to16.ts';
import { BLUEPRINTS_TIER_17_TO_18 } from './blueprintsTier17to18.ts';
import { BLUEPRINTS_TIER_19_TO_20 } from './blueprintsTier19to20.ts';

export { WORLDS, type WorldMetadata };

const PHASE1_BLUEPRINT_MAP = new Map(
  [
    ...BLUEPRINTS_TIER_1_TO_5,
    ...BLUEPRINTS_TIER_6_TO_10,
    ...BLUEPRINTS_TIER_11_TO_12,
    ...BLUEPRINTS_TIER_13_TO_14,
    ...BLUEPRINTS_TIER_15_TO_16,
    ...BLUEPRINTS_TIER_17_TO_18,
    ...BLUEPRINTS_TIER_19_TO_20,
  ].map((bp) => [bp.stageNumber, bp])
);

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createEmptyGrid(rows: number, cols: number): TileType[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 'empty' as TileType)
  );
}

function hasPathBfs(
  grid: TileType[][],
  start: GridPoint,
  target: GridPoint,
  passableSet: Set<TileType>
): boolean {
  const rows = grid.length;
  const cols = grid[0].length;
  const visited = new Set<string>();
  const queue: GridPoint[] = [start];
  visited.add(`${start.row},${start.col}`);

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.row === target.row && cur.col === target.col) return true;
    for (const [dr, dc] of dirs) {
      const nr = cur.row + dr;
      const nc = cur.col + dc;
      const key = `${nr},${nc}`;
      if (
        nr >= 0 &&
        nr < rows &&
        nc >= 0 &&
        nc < cols &&
        !visited.has(key) &&
        passableSet.has(grid[nr][nc])
      ) {
        visited.add(key);
        queue.push({ row: nr, col: nc });
      }
    }
  }
  return false;
}

function buildHandcraftedStage(stageNumber: number): StageDefinition | null {
  const blueprint = PHASE1_BLUEPRINT_MAP.get(stageNumber);
  if (blueprint) {
    return buildStageFromBlueprint(blueprint);
  }
  return null;
}

function carveGuaranteedPath(
  rows: number,
  cols: number,
  rand: () => number
): { path: GridPoint[]; startDir: Direction } {
  const startRow = 1 + Math.floor(rand() * (rows - 2));
  const startCol = 0;
  const path: GridPoint[] = [{ row: startRow, col: startCol }];
  const visited = new Set<string>([`${startRow},${startCol}`]);

  let curRow = startRow;
  let curCol = startCol;
  const targetCol = cols - 1;

  // Deterministic meandering path to the right side with bends
  let guard = 0;
  while (curCol < targetCol && guard < 80) {
    guard++;
    const candidates: GridPoint[] = [];
    // Prefer moving East, or North/South turns for maze feel
    if (curCol + 1 < cols && !visited.has(`${curRow},${curCol + 1}`)) {
      candidates.push({ row: curRow, col: curCol + 1 });
      candidates.push({ row: curRow, col: curCol + 1 });
    }
    if (curRow - 1 >= 0 && !visited.has(`${curRow - 1},${curCol}`)) {
      candidates.push({ row: curRow - 1, col: curCol });
    }
    if (curRow + 1 < rows && !visited.has(`${curRow + 1},${curCol}`)) {
      candidates.push({ row: curRow + 1, col: curCol });
    }

    if (candidates.length === 0) {
      // Force step East if boxed in
      if (curCol + 1 < cols) {
        curCol += 1;
        path.push({ row: curRow, col: curCol });
        visited.add(`${curRow},${curCol}`);
      } else {
        break;
      }
    } else {
      const next = candidates[Math.floor(rand() * candidates.length)];
      curRow = next.row;
      curCol = next.col;
      path.push({ row: curRow, col: curCol });
      visited.add(`${curRow},${curCol}`);
    }
  }

  let startDir: Direction = 'E';
  if (path.length >= 2) {
    const dr = path[1].row - path[0].row;
    const dc = path[1].col - path[0].col;
    if (dc === 1) startDir = 'E';
    else if (dr === -1) startDir = 'N';
    else if (dr === 1) startDir = 'S';
  }
  return { path, startDir };
}

function generateProceduralStage(
  stageNumber: number,
  seedOverride?: number,
  isDaily = false,
  dailyDate?: string
): StageDefinition {
  const world = isDaily ? WORLDS[2] : getWorldForStage(stageNumber);
  const rand = createSeededRandom(seedOverride ?? stageNumber * 7919 + 42);

  const rows = stageNumber <= 20 ? 5 : stageNumber <= 60 ? 6 : 7;
  const cols = stageNumber <= 20 ? 6 : stageNumber <= 60 ? 7 : 8;
  const grid = createEmptyGrid(rows, cols);

  const { path, startDir } = carveGuaranteedPath(rows, cols, rand);
  const pathSet = new Set(path.map((p) => `${p.row},${p.col}`));

  const start = path[0];
  const goal = path[path.length - 1];

  // Populate walls outside guaranteed path based on world complexity
  const wallDensity =
    world.id === 1 ? 0.22 : world.id === 2 ? 0.36 : world.id === 3 ? 0.34 : 0.4;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!pathSet.has(`${r},${c}`) && rand() < wallDensity) {
        grid[r][c] = 'wall';
      }
    }
  }

  grid[start.row][start.col] = 'start';
  grid[goal.row][goal.col] = 'goal';

  // Place crystals along the path
  const crystalCount = world.id === 1 ? 1 : Math.min(2, Math.max(1, Math.floor(path.length / 4)));
  const usedIndices = new Set<number>([0, path.length - 1]);

  // Quiz gate for World 3, World 5, or Daily Challenge (and every 5th stage after 10)
  const needsQuizGate =
    isDaily || world.id === 3 || world.id === 5 || (stageNumber >= 10 && stageNumber % 5 === 0);
  if (needsQuizGate && path.length >= 4) {
    const qIdx = Math.floor(path.length * 0.55);
    const qp = path[qIdx];
    grid[qp.row][qp.col] = 'quiz_gate';
    usedIndices.add(qIdx);
  }

  // Switch & Door for World 4 and World 5
  const needsSwitchDoor = (world.id === 4 || world.id === 5) && path.length >= 6;
  if (needsSwitchDoor) {
    const swIdx = Math.max(1, Math.floor(path.length * 0.25));
    const drIdx = Math.min(path.length - 2, Math.floor(path.length * 0.78));
    if (!usedIndices.has(swIdx) && !usedIndices.has(drIdx) && swIdx < drIdx) {
      grid[path[swIdx].row][path[swIdx].col] = 'switch';
      grid[path[drIdx].row][path[drIdx].col] = 'door';
      usedIndices.add(swIdx);
      usedIndices.add(drIdx);
    }
  }

  // Place crystals on remaining interior path spots
  let placedCrystals = 0;
  for (let i = 1; i < path.length - 1 && placedCrystals < crystalCount; i++) {
    const candidateIdx = Math.min(
      path.length - 2,
      Math.max(1, Math.floor((path.length / (crystalCount + 1)) * (placedCrystals + 1)))
    );
    if (!usedIndices.has(candidateIdx)) {
      const cp = path[candidateIdx];
      grid[cp.row][cp.col] = 'crystal';
      usedIndices.add(candidateIdx);
      placedCrystals++;
    }
  }

  // Verify BFS reachability across passable + interactive tiles
  const passable = new Set<TileType>([
    'empty',
    'start',
    'goal',
    'crystal',
    'quiz_gate',
    'switch',
    'door',
    'portal_a',
    'portal_b',
  ]);
  if (!hasPathBfs(grid, start, goal, passable)) {
    for (const p of path) {
      if (grid[p.row][p.col] === 'wall') grid[p.row][p.col] = 'empty';
    }
  }

  const allowedBlocks: BlockType[] =
    world.id === 1
      ? ['MOVE_FORWARD', 'TURN_LEFT', 'TURN_RIGHT', 'COLLECT', 'REPEAT']
      : world.id === 2
        ? ['MOVE_FORWARD', 'TURN_LEFT', 'TURN_RIGHT', 'COLLECT', 'REPEAT', 'JUMP_OVER']
        : [
            'MOVE_FORWARD',
            'TURN_LEFT',
            'TURN_RIGHT',
            'COLLECT',
            'REPEAT',
            'JUMP_OVER',
            'IF_WALL_RIGHT',
            'IF_WALL_LEFT',
            'CALL_FN1',
            'IF_CRYSTAL',
            'IF_PIT',
          ];

  const parBlocks = Math.max(4, Math.min(14, Math.ceil(path.length * 0.85)));
  const maxBlocks = Math.max(parBlocks + 6, 16);

  const stageTitles = [
    'เส้นทางโค้ดพาสเทล',
    'เขาวงกตตรรกะ',
    'ภารกิจเก็บคริสตัล',
    'โค้งหักศอกอัลกอริทึม',
    'ปริศนาประตูรหัส',
    'ลูปประหยัดพลังงาน',
    'กลไกสวิตช์ลับ',
    'เส้นทางนักพัฒนา',
  ];

  const title = isDaily
    ? `ชาเลนจ์รายวัน (${dailyDate})`
    : `${stageTitles[(stageNumber - 1) % stageTitles.length]} #${stageNumber}`;

  const subtitle = needsQuizGate
    ? 'นำทางหุ่นยนต์ผ่านประตูคำถามตรรกะ เก็บคริสตัล และเข้าสู่เส้นชัย'
    : needsSwitchDoor
      ? 'สับสวิตช์เพื่อเปิดประตูกล เก็บคริสตัล และเดินสู่เส้นชัย'
      : 'เรียงลำดับบล็อกคำสั่งพาหุ่นยนต์เก็บคริสตัลและถึงธงเส้นชัย';

  const hint = needsQuizGate
    ? 'เมื่อหุ่นยนต์เดินถึงช่องประตูคำถาม (สีม่วง) ให้ตอบคำถามให้ถูกเพื่อปลดล็อกทางเดิน'
    : needsSwitchDoor
      ? 'อย่าลืมวางบล็อก "เก็บ/สับสวิตช์" เมื่อยืนบนช่องสวิตช์ เพื่อเปิดประตูกลข้างหน้า'
      : 'ลองสังเกตทางเดินที่ตรงยาวแล้วใช้บล็อก "วนซ้ำ (Repeat)" เพื่อลดจำนวนบล็อกและรับ 3 ดาว';

  return {
    stageNumber,
    worldId: world.id,
    worldName: isDaily ? 'ชาเลนจ์รายวันพิเศษ' : world.name,
    title,
    subtitle,
    hint,
    gradeTag: world.gradeTag,
    rows,
    cols,
    grid,
    start,
    startDir,
    goal,
    parBlocks,
    maxBlocks,
    allowedBlocks,
    quizQuestion: needsQuizGate ? getQuizForStage(seedOverride ?? stageNumber) : undefined,
    isDaily,
    dailyDate,
  };
}

const stageCache = new Map<number, StageDefinition>();

export function getStage(stageNumber: number): StageDefinition {
  const clamped = Math.max(1, Math.min(100, Math.floor(stageNumber)));
  const cached = stageCache.get(clamped);
  if (cached) return cached;

  const handcrafted = buildHandcraftedStage(clamped);
  const stage = handcrafted ?? generateProceduralStage(clamped);
  stageCache.set(clamped, stage);
  return stage;
}

export function getAllStagesSummary(): Array<{
  stageNumber: number;
  worldId: WorldId;
  worldName: string;
  title: string;
  gradeTag: 'ม.1' | 'ม.2' | 'ม.3' | 'ม.4' | 'ม.5';
  hasQuiz: boolean;
}> {
  const list = [];
  for (let i = 1; i <= 100; i++) {
    const s = getStage(i);
    list.push({
      stageNumber: s.stageNumber,
      worldId: s.worldId,
      worldName: s.worldName,
      title: s.title,
      gradeTag: s.gradeTag,
      hasQuiz: Boolean(s.quizQuestion),
    });
  }
  return list;
}

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyChallengeStage(dateKey = getTodayDateKey()): StageDefinition {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = (Math.abs(hash) % 100000) + 1000;
  const stage = generateProceduralStage(101, seed, true, dateKey);
  const solved = solveProceduralStage(stage);
  const solvedCount = countCodeBlocks(solved.main, solved.fn1 ?? []);
  const calibratedPar = Math.max(4, solvedCount);
  return {
    ...stage,
    parBlocks: calibratedPar,
    maxBlocks: Math.max(calibratedPar + 6, 16),
  };
}
