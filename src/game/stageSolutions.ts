import type { BlockType, CodeBlock, Direction, StageDefinition } from '../types/game.ts';

export interface StageSolutionEntry {
  main: CodeBlock[];
  fn1?: CodeBlock[];
}

let seq = 1;
const b = (type: BlockType): CodeBlock => ({ id: `sol-${seq++}`, type });
const rep = (count: number, children: CodeBlock[]): CodeBlock => ({
  id: `sol-${seq++}`,
  type: 'REPEAT',
  repeatCount: count,
  children,
});

const F = () => b('MOVE_FORWARD');
const L = () => b('TURN_LEFT');
const R = () => b('TURN_RIGHT');
const C = () => b('COLLECT');
const J = () => b('JUMP_OVER');
const WR = () => b('IF_WALL_RIGHT');
const WL = () => b('IF_WALL_LEFT');
const FN1 = () => b('CALL_FN1');
const IC = () => b('IF_CRYSTAL');
const IP = () => b('IF_PIT');

export const STAGE_SOLUTIONS_MAP: Record<number, StageSolutionEntry> = {
  // Tier 1 (1-5)
  1: { main: [F(), F(), C(), F()] },
  2: { main: [F(), F(), C(), L(), F(), F()] },
  3: { main: [F(), F(), F(), C(), R(), F(), F()] },
  4: { main: [F(), F(), C(), L(), F(), F(), C(), R(), F(), F()] },
  5: { main: [F(), F(), F(), C(), R(), F(), F(), C(), R(), F(), F(), F()] },
  // Tier 2 (6-10)
  6: { main: [F(), R(), F(), C(), L(), F(), F(), R(), F(), C(), F()] },
  7: { main: [F(), R(), F(), F(), C(), L(), F(), F(), F()] },
  8: { main: [F(), F(), F(), C(), R(), F(), F(), C(), R(), F(), F()] },
  9: { main: [F(), L(), F(), F(), C(), R(), R(), F(), F(), L(), F(), F(), C(), F()] },
  10: { main: [F(), F(), C(), F(), R(), F(), F(), C(), R(), F(), F()] },
  // Tier 3 (11-15)
  11: { main: [rep(5, [F()]), C(), F()] },
  12: { main: [rep(4, [F()]), C(), R(), rep(3, [F()])] },
  13: { main: [rep(3, [F(), L(), F(), R()]), C(), F()] },
  14: { main: [rep(3, [F(), F(), C()]), F()] },
  15: { main: [rep(2, [F(), F(), C(), F()]), R(), rep(3, [F()])] },
  // Tier 4 (16-20)
  16: { main: [F(), J(), C(), F()] },
  17: { main: [rep(2, [F(), J()]), C(), F()] },
  18: { main: [rep(3, [J(), C()]), F()] },
  19: { main: [J(), C(), R(), F(), J(), C(), F()] },
  20: { main: [rep(2, [J(), C()]), F(), F(), R(), F(), J()] },
  // Tier 5 (21-25)
  21: { main: [rep(3, [F()]), C(), R(), rep(3, [F()])] },
  22: { main: [rep(3, [F(), F(), F(), C(), R()])] },
  23: { main: [rep(3, [J(), C(), R()])] },
  24: { main: [rep(3, [F(), R(), F(), L(), C()]), F()] },
  25: { main: [rep(3, [F(), F(), C(), R()])] },
  // Tier 6 (26-30)
  26: { main: [rep(2, [F(), F(), WR()]), F(), C(), F()] },
  27: { main: [rep(2, [F(), F(), WL()]), F(), C(), F()] },
  28: { main: [rep(6, [WR(), F()]), rep(6, [WR(), F()])] },
  29: { main: [rep(4, [WR(), F()]), J(), C(), F()] },
  30: { main: [rep(4, [WR(), F()]), C(), WR(), F(), F()] },
  // Tier 7 (31-35)
  31: { main: [F(), C(), rep(3, [F()])] },
  32: { main: [F(), F(), L(), rep(3, [F()]), C(), R(), R(), rep(3, [F()]), L(), F(), C(), F(), F()] },
  33: { main: [J(), C(), R(), rep(3, [F()]), L(), F(), F(), C(), F()] },
  34: { main: [F(), C(), rep(3, [F()]), C(), R(), F(), F(), C(), F()] },
  35: { main: [rep(2, [F()]), C(), rep(4, [F()]), C(), R(), rep(2, [F()])] },
  // Tier 8 (36-40)
  36: {
    fn1: [F(), L(), F(), C(), R()],
    main: [FN1(), rep(2, [F()]), FN1(), F(), FN1(), F()],
  },
  37: {
    fn1: [J(), C(), R(), F(), L()],
    main: [rep(2, [FN1(), F()]), FN1()],
  },
  38: {
    fn1: [rep(3, [F()]), C(), R()],
    main: [FN1(), F(), FN1(), F(), F(), FN1()],
  },
  39: {
    fn1: [L(), F(), C(), L(), L(), F(), L()],
    main: [rep(3, [F(), F(), FN1()]), F()],
  },
  40: {
    fn1: [J(), C(), F(), R()],
    main: [FN1(), F(), FN1(), FN1(), F()],
  },
  // Tier 9 (41-45)
  41: { main: [rep(3, [F()]), C(), F()] },
  42: {
    fn1: [rep(3, [F(), IC()])],
    main: [FN1(), R(), FN1(), L(), F(), FN1()],
  },
  43: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), R(), FN1()],
  },
  44: {
    fn1: [WR(), IP(), IC()],
    main: [rep(4, [FN1()]), rep(4, [FN1()])],
  },
  45: {
    fn1: [WL(), IP(), IC()],
    main: [rep(4, [FN1()]), rep(3, [FN1()])],
  },
  // Tier 10 (46-50)
  46: {
    fn1: [rep(4, [IP(), IC()])],
    main: [FN1(), C(), R(), FN1()],
  },
  47: {
    fn1: [WL(), IP(), IC()],
    main: [rep(5, [FN1()]), rep(4, [FN1()])],
  },
  48: {
    fn1: [L(), IP(), IC(), R(), R(), IP(), L()],
    main: [rep(3, [F(), F(), FN1()]), F()],
  },
  49: {
    fn1: [IP(), IC()],
    main: [rep(2, [FN1()]), C(), R(), rep(4, [FN1()]), R(), rep(2, [FN1()])],
  },
  50: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), R(), FN1(), F(), R(), FN1()],
  },
  // Tier 11 (51-55)
  51: {
    main: [rep(2, [F()]), C(), F(), F(), C(), F()],
  },
  52: {
    fn1: [IP(), IC(), F()],
    main: [FN1(), FN1()],
  },
  53: {
    fn1: [rep(3, [IP(), IC()])],
    main: [F(), C(), F(), FN1()],
  },
  54: {
    fn1: [WR(), IP(), IC()],
    main: [rep(6, [FN1()])],
  },
  55: {
    fn1: [WL(), IP(), IC()],
    main: [rep(6, [FN1()])],
  },
  // Tier 12 (56-60)
  56: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1()],
  },
  57: {
    fn1: [WR(), IP(), IC()],
    main: [rep(4, [FN1()]), rep(4, [FN1()])],
  },
  58: {
    fn1: [L(), IP(), IC(), R(), R(), IP(), L()],
    main: [rep(3, [F(), FN1(), F()])],
  },
  59: {
    fn1: [WL(), IP(), IC()],
    main: [F(), C(), FN1(), rep(4, [FN1()])],
  },
  60: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), R(), FN1()],
  },
  // Tier 13 (61-65)
  61: {
    main: [F(), C(), rep(3, [F()])],
  },
  62: {
    fn1: [WR(), IP(), IC()],
    main: [rep(3, [FN1()]), C(), L(), L(), rep(4, [FN1()])],
  },
  63: {
    fn1: [rep(3, [IP(), IC()])],
    main: [L(), F(), R(), F(), C(), L(), L(), F(), L(), F(), L(), FN1()],
  },
  64: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), R(), FN1()],
  },
  65: {
    fn1: [WL(), IP(), IC()],
    main: [rep(2, [FN1()]), C(), rep(5, [FN1()])],
  },
  // Tier 14 (66-70)
  66: {
    fn1: [IP(), IC(), F(), R()],
    main: [rep(4, [FN1()])],
  },
  67: {
    fn1: [IP(), IC(), R(), IP(), IC(), L()],
    main: [rep(3, [FN1()])],
  },
  68: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), R(), F()],
  },
  69: {
    fn1: [WR(), IP(), IC()],
    main: [rep(5, [FN1()]), rep(5, [FN1()])],
  },
  70: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), L(), FN1()],
  },
  // Tier 15 (71-75)
  71: {
    fn1: [WR(), IP(), IC()],
    main: [rep(4, [FN1()]), C(), L(), L(), rep(5, [FN1()])],
  },
  72: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), R(), FN1()],
  },
  73: {
    fn1: [rep(2, [IP(), IC()]), R()],
    main: [rep(4, [FN1()])],
  },
  74: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1()],
  },
  75: {
    fn1: [WL(), IP(), IC()],
    main: [rep(2, [FN1()]), C(), rep(6, [FN1()])],
  },
  // Tier 16 (76-80)
  76: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), FN1()],
  },
  77: {
    fn1: [WL(), IP(), IC()],
    main: [rep(5, [FN1()]), rep(5, [FN1()])],
  },
  78: {
    fn1: [L(), IP(), IC(), R(), R(), IP(), L()],
    main: [rep(3, [F(), FN1(), F()])],
  },
  79: {
    fn1: [IP(), IC()],
    main: [rep(2, [FN1()]), C(), F(), rep(3, [FN1()]), R(), rep(2, [FN1()])],
  },
  80: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), R(), FN1(), R(), FN1()],
  },
  // Tier 17 (81-85)
  81: {
    fn1: [rep(4, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1()],
  },
  82: {
    fn1: [WR(), IP(), IC()],
    main: [rep(3, [FN1()]), C(), L(), L(), rep(6, [FN1()])],
  },
  83: {
    fn1: [rep(3, [IP(), IC()]), R()],
    main: [rep(4, [FN1()])],
  },
  84: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), R(), FN1(), L(), FN1()],
  },
  85: {
    fn1: [WL(), IP(), IC()],
    main: [rep(3, [FN1()]), C(), rep(6, [FN1()])],
  },
  // Tier 18 (86-90)
  86: {
    fn1: [L(), IP(), IC(), R(), R(), IP(), L()],
    main: [rep(3, [IP(), FN1(), F()])],
  },
  87: {
    fn1: [WR(), IP(), IC()],
    main: [rep(6, [FN1()]), rep(6, [FN1()])],
  },
  88: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), R(), F(), R(), FN1()],
  },
  89: {
    fn1: [IP(), IC(), R(), IP(), IC(), L()],
    main: [rep(4, [FN1()])],
  },
  90: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), R(), FN1(), R(), FN1()],
  },
  // Tier 19 (91-95)
  91: {
    fn1: [rep(4, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1()],
  },
  92: {
    fn1: [WL(), IP(), IC()],
    main: [rep(3, [FN1()]), C(), L(), L(), rep(6, [FN1()])],
  },
  93: {
    fn1: [rep(3, [IP(), IC()]), R()],
    main: [rep(4, [FN1()])],
  },
  94: {
    fn1: [L(), IP(), IC(), R(), R(), IP(), L()],
    main: [rep(4, [F(), FN1(), F()])],
  },
  95: {
    fn1: [WR(), IP(), IC()],
    main: [rep(3, [FN1()]), C(), rep(6, [FN1()])],
  },
  // Tier 20 (96-100)
  96: {
    fn1: [WL(), IP(), IC()],
    main: [rep(6, [FN1()]), rep(6, [FN1()])],
  },
  97: {
    fn1: [IP(), IC(), R(), IP(), IC(), L()],
    main: [rep(4, [FN1()])],
  },
  98: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), R(), F(), R(), FN1()],
  },
  99: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), R(), FN1(), L(), FN1()],
  },
  100: {
    fn1: [rep(3, [IP(), IC()])],
    main: [FN1(), C(), F(), FN1(), R(), FN1(), R(), FN1()],
  },
};

let cloneCounter = 1;

function cloneBlocks(list: CodeBlock[]): CodeBlock[] {
  return list.map((blk) => ({
    id: `tsol-${Date.now()}-${cloneCounter++}`,
    type: blk.type,
    repeatCount: blk.repeatCount,
    children: blk.children ? cloneBlocks(blk.children) : undefined,
  }));
}

const DIR_ORDER: Direction[] = ['N', 'E', 'S', 'W'];
const DIR_STEP: Record<Direction, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 },
};

function compressAtomicBlocks(actions: BlockType[]): CodeBlock[] {
  const result: CodeBlock[] = [];
  let i = 0;
  while (i < actions.length) {
    if (actions[i] === 'MOVE_FORWARD') {
      let run = 0;
      while (i + run < actions.length && actions[i + run] === 'MOVE_FORWARD' && run < 5) {
        run++;
      }
      if (run >= 3) {
        result.push(rep(run, [F()]));
        i += run;
        continue;
      }
    }
    result.push(b(actions[i]));
    i++;
  }
  return result;
}

export function solveProceduralStage(stage: StageDefinition): StageSolutionEntry {
  const crystalKeys: string[] = [];
  let hasDoor = false;
  for (let r = 0; r < stage.rows; r++) {
    for (let c = 0; c < stage.cols; c++) {
      if (stage.grid[r][c] === 'crystal') crystalKeys.push(`${r},${c}`);
      if (stage.grid[r][c] === 'door') hasDoor = true;
    }
  }
  const allMask = (1 << crystalKeys.length) - 1;

  interface BfsNode {
    row: number;
    col: number;
    dir: Direction;
    mask: number;
    doorOpen: boolean;
    actions: BlockType[];
  }

  const queue: BfsNode[] = [
    {
      row: stage.start.row,
      col: stage.start.col,
      dir: stage.startDir,
      mask: 0,
      doorOpen: !hasDoor,
      actions: [],
    },
  ];
  const visited = new Set<string>([
    `${stage.start.row},${stage.start.col},${stage.startDir},0,${!hasDoor ? 1 : 0}`,
  ]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.row === stage.goal.row && cur.col === stage.goal.col && cur.mask === allMask) {
      return { main: compressAtomicBlocks(cur.actions), fn1: [] };
    }

    const tile = stage.grid[cur.row][cur.col];
    const posKey = `${cur.row},${cur.col}`;
    const cIdx = crystalKeys.indexOf(posKey);
    if (tile === 'crystal' && cIdx !== -1 && (cur.mask & (1 << cIdx)) === 0) {
      const nextMask = cur.mask | (1 << cIdx);
      const stateKey = `${cur.row},${cur.col},${cur.dir},${nextMask},${cur.doorOpen ? 1 : 0}`;
      if (!visited.has(stateKey)) {
        visited.add(stateKey);
        queue.push({ ...cur, mask: nextMask, actions: [...cur.actions, 'COLLECT'] });
      }
      continue;
    }

    if (tile === 'switch' && !cur.doorOpen) {
      const stateKey = `${cur.row},${cur.col},${cur.dir},${cur.mask},1`;
      if (!visited.has(stateKey)) {
        visited.add(stateKey);
        queue.push({ ...cur, doorOpen: true, actions: [...cur.actions, 'COLLECT'] });
      }
      continue;
    }

    // Try MOVE_FORWARD
    const { dr, dc } = DIR_STEP[cur.dir];
    const nr = cur.row + dr;
    const nc = cur.col + dc;
    if (nr >= 0 && nr < stage.rows && nc >= 0 && nc < stage.cols) {
      const nextTile = stage.grid[nr][nc];
      const canEnter =
        nextTile !== 'wall' &&
        nextTile !== 'pit' &&
        (nextTile !== 'door' || cur.doorOpen) &&
        (nextTile !== 'goal' || cur.mask === allMask);
      if (canEnter) {
        const stateKey = `${nr},${nc},${cur.dir},${cur.mask},${cur.doorOpen ? 1 : 0}`;
        if (!visited.has(stateKey)) {
          visited.add(stateKey);
          queue.push({
            ...cur,
            row: nr,
            col: nc,
            actions: [...cur.actions, 'MOVE_FORWARD'],
          });
        }
      }
    }

    // Try TURN_LEFT and TURN_RIGHT
    const dirIdx = DIR_ORDER.indexOf(cur.dir);
    const leftDir = DIR_ORDER[(dirIdx + 3) % 4];
    const leftKey = `${cur.row},${cur.col},${leftDir},${cur.mask},${cur.doorOpen ? 1 : 0}`;
    if (!visited.has(leftKey)) {
      visited.add(leftKey);
      queue.push({ ...cur, dir: leftDir, actions: [...cur.actions, 'TURN_LEFT'] });
    }

    const rightDir = DIR_ORDER[(dirIdx + 1) % 4];
    const rightKey = `${cur.row},${cur.col},${rightDir},${cur.mask},${cur.doorOpen ? 1 : 0}`;
    if (!visited.has(rightKey)) {
      visited.add(rightKey);
      queue.push({ ...cur, dir: rightDir, actions: [...cur.actions, 'TURN_RIGHT'] });
    }
  }

  return { main: [F()], fn1: [] };
}

export function getSolutionForStage(
  stageOrNumber: number | StageDefinition
): StageSolutionEntry | null {
  if (typeof stageOrNumber === 'number') {
    return STAGE_SOLUTIONS_MAP[stageOrNumber] ?? null;
  }
  if (stageOrNumber.isDaily) {
    return solveProceduralStage(stageOrNumber);
  }
  return STAGE_SOLUTIONS_MAP[stageOrNumber.stageNumber] ?? solveProceduralStage(stageOrNumber);
}

export function getStageSolutionCloned(stageOrNumber: number | StageDefinition): {
  main: CodeBlock[];
  fn1: CodeBlock[];
} | null {
  const entry = getSolutionForStage(stageOrNumber);
  if (!entry) return null;
  return {
    main: cloneBlocks(entry.main),
    fn1: entry.fn1 ? cloneBlocks(entry.fn1) : [],
  };
}

const SHORT_NAMES: Record<BlockType, string> = {
  MOVE_FORWARD: 'เดิน',
  TURN_LEFT: 'ซ้าย',
  TURN_RIGHT: 'ขวา',
  COLLECT: 'เก็บ',
  REPEAT: 'วนซ้ำ',
  JUMP_OVER: 'โดด',
  IF_WALL_RIGHT: 'ชนขวา',
  IF_WALL_LEFT: 'ชนซ้าย',
  CALL_FN1: 'Fn1',
  IF_CRYSTAL: 'ถ้าเพชร',
  IF_PIT: 'ถ้าหลุม',
};

export function formatCodeBlocksThai(list: CodeBlock[]): string {
  if (!list || list.length === 0) return '-';
  return list
    .map((blk) => {
      if (blk.type === 'REPEAT') {
        const inner = formatCodeBlocksThai(blk.children ?? []);
        return `วนซ้ำ (${blk.repeatCount ?? 2}x) [${inner}]`;
      }
      return SHORT_NAMES[blk.type] ?? blk.type;
    })
    .join(' → ');
}
