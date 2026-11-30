import type {
  BlockType,
  Direction,
  GridPoint,
  StageDefinition,
  TileType,
  WorldId,
} from '../types/game.ts';
import { getQuizForStage } from './quizzes.ts';

export interface WorldMetadata {
  id: WorldId;
  name: string;
  englishTag: string;
  rangeLabel: string;
  gradeTag: 'ม.1' | 'ม.2' | 'ม.3' | 'ม.4' | 'ม.5';
  description: string;
  pastelBg: string;
  accentHex: string;
}

export const WORLDS: WorldMetadata[] = [
  {
    id: 1,
    name: 'สวนพาสเทลเริ่มต้น',
    englishTag: 'Pastel Garden',
    rangeLabel: 'ด่าน 1–20',
    gradeTag: 'ม.1',
    description: 'ปูพื้นฐานลำดับคำสั่ง ทางเลี้ยว วนซ้ำ (Loop) และกระโดดข้ามหลุม (ม.1–ม.2)',
    pastelBg: '#EBF9F3',
    accentHex: '#10B981',
  },
  {
    id: 2,
    name: 'เขาวงกตคริสตัล',
    englishTag: 'Crystal Maze',
    rangeLabel: 'ด่าน 21–40',
    gradeTag: 'ม.3',
    description: 'ลูปหลายช่วง เซนเซอร์ตรวจกำแพง สวิตช์-ประตูกล และฟังก์ชันย่อย Fn1 (ม.2–ม.3)',
    pastelBg: '#EDF6FF',
    accentHex: '#3B82F6',
  },
  {
    id: 3,
    name: 'หอคอยฟังก์ชันและเงื่อนไข',
    englishTag: 'Logic & Function Tower',
    rangeLabel: 'ด่าน 41–60',
    gradeTag: 'ม.4',
    description: 'ผสาน Fn1 กับเงื่อนไขอัจฉริยะ (ถ้าเพชร / ถ้าหลุม) พอร์ทัลวาร์ป A-B และประตูคำถาม ม.4',
    pastelBg: '#F2EFFF',
    accentHex: '#6366F1',
  },
  {
    id: 4,
    name: 'ห้องทดลองตรรกะขั้นสูง',
    englishTag: 'Condition Lab',
    rangeLabel: 'ด่าน 61–80',
    gradeTag: 'ม.4',
    description: 'ควบคุมสวิตช์ เปิดประตูกล พอร์ทัล และลูปเงื่อนไขซับซ้อน (ม.4)',
    pastelBg: '#FFF4EB',
    accentHex: '#F59E0B',
  },
  {
    id: 5,
    name: 'สนามประลองอัลกอริทึม ม.5',
    englishTag: 'Algorithm Arena',
    rangeLabel: 'ด่าน 81–100',
    gradeTag: 'ม.5',
    description: 'บททดสอบอัลกอริทึมระดับ ม.5 ผสานหลายกลไกและจำกัดบล็อกเข้มข้น',
    pastelBg: '#FFF0F4',
    accentHex: '#EC4899',
  },
];

export function getWorldForStage(stageNumber: number): WorldMetadata {
  const idx = Math.min(4, Math.max(0, Math.floor((stageNumber - 1) / 20)));
  return WORLDS[idx];
}

const CHAR_TO_TILE: Record<string, TileType> = {
  '.': 'empty',
  '#': 'wall',
  S: 'start',
  G: 'goal',
  '*': 'crystal',
  Q: 'quiz_gate',
  W: 'switch',
  D: 'door',
  P: 'pit',
  A: 'portal_a',
  B: 'portal_b',
};

export interface StageBlueprintInput {
  stageNumber: number;
  title: string;
  subtitle: string;
  hint: string;
  gradeTag: 'ม.1' | 'ม.2' | 'ม.3' | 'ม.4' | 'ม.5';
  startDir: Direction;
  map: string[];
  parBlocks: number;
  maxBlocks: number;
  allowedBlocks: BlockType[];
  hasQuiz?: boolean;
}

export function buildStageFromBlueprint(bp: StageBlueprintInput): StageDefinition {
  const world = getWorldForStage(bp.stageNumber);
  const rows = bp.map.length;
  const cols = bp.map[0].length;
  let start: GridPoint = { row: 0, col: 0 };
  let goal: GridPoint = { row: rows - 1, col: cols - 1 };
  let foundQuiz = Boolean(bp.hasQuiz);

  const grid: TileType[][] = bp.map.map((line, r) =>
    line.split('').map((ch, c) => {
      const tile = CHAR_TO_TILE[ch] ?? 'empty';
      if (tile === 'start') start = { row: r, col: c };
      if (tile === 'goal') goal = { row: r, col: c };
      if (tile === 'quiz_gate') foundQuiz = true;
      return tile;
    })
  );

  return {
    stageNumber: bp.stageNumber,
    worldId: world.id,
    worldName: world.name,
    title: bp.title,
    subtitle: bp.subtitle,
    hint: bp.hint,
    gradeTag: bp.gradeTag,
    rows,
    cols,
    grid,
    start,
    startDir: bp.startDir,
    goal,
    parBlocks: bp.parBlocks,
    maxBlocks: bp.maxBlocks,
    allowedBlocks: bp.allowedBlocks,
    quizQuestion: foundQuiz ? getQuizForStage(bp.stageNumber) : undefined,
  };
}
