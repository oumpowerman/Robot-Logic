import type {
  BlockType,
  CodeBlock,
  Direction,
  SimulationResult,
  SimulationStep,
  StageDefinition,
} from '../types/game.ts';

const DIR_ORDER: Direction[] = ['N', 'E', 'S', 'W'];

const DIR_DELTA: Record<Direction, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 },
};

export function turnLeft(dir: Direction): Direction {
  const idx = DIR_ORDER.indexOf(dir);
  return DIR_ORDER[(idx + 3) % 4];
}

export function turnRight(dir: Direction): Direction {
  const idx = DIR_ORDER.indexOf(dir);
  return DIR_ORDER[(idx + 1) % 4];
}

export function countCodeBlocks(blocks: CodeBlock[], fn1Blocks: CodeBlock[] = []): number {
  const countList = (list: CodeBlock[]): number => {
    let count = 0;
    for (const b of list) {
      count += 1;
      if (b.children && b.children.length > 0) {
        count += countList(b.children);
      }
    }
    return count;
  };
  return countList(blocks) + (fn1Blocks.length > 0 ? countList(fn1Blocks) : 0);
}

interface FlatInstruction {
  blockId: string;
  type: Exclude<BlockType, 'REPEAT' | 'CALL_FN1'>;
}

function flattenBlocks(
  blocks: CodeBlock[],
  fn1Blocks: CodeBlock[] = [],
  limit = 160
): FlatInstruction[] {
  const out: FlatInstruction[] = [];
  const walk = (list: CodeBlock[], fnDepth: number) => {
    for (const block of list) {
      if (out.length >= limit) return;
      if (block.type === 'REPEAT') {
        const times = Math.max(1, Math.min(6, block.repeatCount ?? 2));
        for (let i = 0; i < times; i++) {
          if (out.length >= limit) return;
          walk(block.children ?? [], fnDepth);
        }
      } else if (block.type === 'CALL_FN1') {
        if (fnDepth < 8 && fn1Blocks.length > 0) {
          walk(fn1Blocks, fnDepth + 1);
        }
      } else {
        out.push({ blockId: block.id, type: block.type });
      }
    }
  };
  walk(blocks, 0);
  return out;
}

export function calculateStageRewards(params: {
  blocksUsed: number;
  parBlocks: number;
  crystalsCollected: number;
  totalCrystals: number;
  isDaily?: boolean;
}): { stars: number; scoreEarned: number; coinsEarned: number } {
  const { blocksUsed, parBlocks, crystalsCollected, totalCrystals, isDaily } = params;
  const allCrystals = totalCrystals === 0 || crystalsCollected >= totalCrystals;

  let stars = 1;
  if (allCrystals && blocksUsed <= parBlocks) {
    stars = 3;
  } else if (allCrystals || blocksUsed <= parBlocks + 2) {
    stars = 2;
  }

  const baseScore = isDaily ? 150 : 60;
  const starBonus = stars * 30;
  const crystalBonus = crystalsCollected * 20;
  const scoreEarned = baseScore + starBonus + crystalBonus;
  const coinsEarned = (isDaily ? 60 : 20) + stars * 10 + crystalsCollected * 5;

  return { stars, scoreEarned, coinsEarned };
}

export function simulateProgram(
  stage: StageDefinition,
  blocks: CodeBlock[],
  unlockedQuizGatesInitial: string[] = [],
  fn1Blocks: CodeBlock[] = []
): SimulationResult {
  const totalCrystals = stage.grid
    .flat()
    .filter((tile) => tile === 'crystal').length;

  const instructions = flattenBlocks(blocks, fn1Blocks, 180);
  const blocksUsed = countCodeBlocks(blocks, fn1Blocks);

  let row = stage.start.row;
  let col = stage.start.col;
  let dir: Direction = stage.startDir;

  const collectedCrystals = new Set<string>();
  const switchesPressed = new Set<string>();
  const unlockedQuizGates = new Set<string>(unlockedQuizGatesInitial);
  let doorsOpened = false;

  const steps: SimulationStep[] = [];

  const snapshot = (
    blockId: string,
    event: SimulationStep['event'],
    message: string
  ) => {
    steps.push({
      stepIndex: steps.length,
      blockId,
      row,
      col,
      dir,
      collectedCrystals: Array.from(collectedCrystals),
      switchesPressed: Array.from(switchesPressed),
      doorsOpened,
      unlockedQuizGates: Array.from(unlockedQuizGates),
      event,
      message,
    });
  };

  const isBlockedTile = (r: number, c: number): boolean => {
    if (r < 0 || r >= stage.rows || c < 0 || c >= stage.cols) return true;
    const tile = stage.grid[r][c];
    if (tile === 'wall') return true;
    if (tile === 'door' && !doorsOpened) return true;
    return false;
  };

  let portalA: { row: number; col: number } | null = null;
  let portalB: { row: number; col: number } | null = null;
  for (let r = 0; r < stage.rows; r++) {
    for (let c = 0; c < stage.cols; c++) {
      if (stage.grid[r][c] === 'portal_a') portalA = { row: r, col: c };
      else if (stage.grid[r][c] === 'portal_b') portalB = { row: r, col: c };
    }
  }

  for (const instr of instructions) {
    if (instr.type === 'TURN_LEFT') {
      dir = turnLeft(dir);
      snapshot(instr.blockId, 'turn', 'หุ่นยนต์หมุนซ้าย 90°');
      continue;
    }

    if (instr.type === 'TURN_RIGHT') {
      dir = turnRight(dir);
      snapshot(instr.blockId, 'turn', 'หุ่นยนต์หมุนขวา 90°');
      continue;
    }

    if (instr.type === 'IF_WALL_RIGHT' || instr.type === 'IF_WALL_LEFT') {
      const { dr, dc } = DIR_DELTA[dir];
      if (isBlockedTile(row + dr, col + dc)) {
        dir = instr.type === 'IF_WALL_RIGHT' ? turnRight(dir) : turnLeft(dir);
        snapshot(
          instr.blockId,
          'turn',
          instr.type === 'IF_WALL_RIGHT'
            ? 'ตรวจพบกำแพงด้านหน้า -> เลี้ยวขวาอัตโนมัติ'
            : 'ตรวจพบกำแพงด้านหน้า -> เลี้ยวซ้ายอัตโนมัติ'
        );
      } else {
        snapshot(instr.blockId, 'move', 'ด้านหน้าว่าง ไม่ต้องเปลี่ยนทิศทาง');
      }
      continue;
    }

    if (instr.type === 'IF_CRYSTAL') {
      const currentTile = stage.grid[row][col];
      const key = `${row},${col}`;
      if (currentTile === 'crystal' && !collectedCrystals.has(key)) {
        collectedCrystals.add(key);
        snapshot(instr.blockId, 'collect', 'พบคริสตัล! เก็บเข้าคลังสำเร็จ');
      }
      continue;
    }

    if (instr.type === 'COLLECT') {
      const currentTile = stage.grid[row][col];
      const key = `${row},${col}`;
      if (currentTile === 'crystal' && !collectedCrystals.has(key)) {
        collectedCrystals.add(key);
        snapshot(instr.blockId, 'collect', 'เก็บคริสตัลพลังงานสำเร็จ!');
      } else if (currentTile === 'switch' && !switchesPressed.has(key)) {
        switchesPressed.add(key);
        doorsOpened = true;
        snapshot(instr.blockId, 'switch', 'สับสวิตช์สำเร็จ! ประตูกลเปิดออกแล้ว');
      } else {
        snapshot(instr.blockId, 'collect', 'ไม่มีคริสตัลหรือสวิตช์ในช่องนี้');
      }
      continue;
    }

    if (
      instr.type === 'MOVE_FORWARD' ||
      instr.type === 'JUMP_OVER' ||
      instr.type === 'IF_PIT'
    ) {
      const { dr, dc } = DIR_DELTA[dir];
      const aheadRow = row + dr;
      const aheadCol = col + dc;
      const aheadIsPit =
        aheadRow >= 0 &&
        aheadRow < stage.rows &&
        aheadCol >= 0 &&
        aheadCol < stage.cols &&
        stage.grid[aheadRow][aheadCol] === 'pit';

      const shouldJump = instr.type === 'JUMP_OVER' || (instr.type === 'IF_PIT' && aheadIsPit);
      const distance = shouldJump ? 2 : 1;
      const nextRow = row + dr * distance;
      const nextCol = col + dc * distance;

      if (isBlockedTile(nextRow, nextCol)) {
        const outOfBounds =
          nextRow < 0 ||
          nextRow >= stage.rows ||
          nextCol < 0 ||
          nextCol >= stage.cols;
        const isLockedDoor =
          !outOfBounds && stage.grid[nextRow][nextCol] === 'door' && !doorsOpened;

        const reason = isLockedDoor
          ? 'ประตูกลยังล็อกอยู่! ต้องเดินไปสับสวิตช์ก่อน'
          : outOfBounds
            ? 'หุ่นยนต์เดินออกนอกขอบสนาม!'
            : 'หุ่นยนต์ชนกำแพง! ลองตรวจสอบทิศทางอีกครั้ง';

        snapshot(instr.blockId, 'bump_wall', reason);
        return {
          steps,
          status: 'failed',
          finalRow: row,
          finalCol: col,
          finalDir: dir,
          crystalsCollected: collectedCrystals.size,
          totalCrystals,
          blocksUsed,
          stars: 0,
          scoreEarned: 0,
          coinsEarned: 0,
          failureReason: reason,
        };
      }

      const nextTile = stage.grid[nextRow][nextCol];
      if (nextTile === 'pit') {
        row = nextRow;
        col = nextCol;
        snapshot(instr.blockId, 'fell_pit', 'หุ่นยนต์ตกลงหลุม! ใช้บล็อกกระโดดข้าม');
        return {
          steps,
          status: 'failed',
          finalRow: row,
          finalCol: col,
          finalDir: dir,
          crystalsCollected: collectedCrystals.size,
          totalCrystals,
          blocksUsed,
          stars: 0,
          scoreEarned: 0,
          coinsEarned: 0,
          failureReason: 'หุ่นยนต์ตกลงหลุม! ลองใช้บล็อกกระโดดข้าม 2 ช่อง',
        };
      }

      const gateKey = `${nextRow},${nextCol}`;
      if (nextTile === 'quiz_gate' && !unlockedQuizGates.has(gateKey)) {
        snapshot(
          instr.blockId,
          'quiz_gate',
          'พบประตูคำถามตรรกะ! ตอบคำถามให้ถูกต้องเพื่อปลดล็อกทางผ่าน'
        );
        return {
          steps,
          status: 'needs_quiz',
          quizGateKey: gateKey,
          finalRow: row,
          finalCol: col,
          finalDir: dir,
          crystalsCollected: collectedCrystals.size,
          totalCrystals,
          blocksUsed,
          stars: 0,
          scoreEarned: 0,
          coinsEarned: 0,
        };
      }

      row = nextRow;
      col = nextCol;

      if (nextTile === 'goal') {
        const rewards = calculateStageRewards({
          blocksUsed,
          parBlocks: stage.parBlocks,
          crystalsCollected: collectedCrystals.size,
          totalCrystals,
          isDaily: stage.isDaily,
        });
        snapshot(instr.blockId, 'goal', 'เย้! หุ่นยนต์เข้าถึงเส้นชัยสำเร็จ!');
        return {
          steps,
          status: 'victory',
          finalRow: row,
          finalCol: col,
          finalDir: dir,
          crystalsCollected: collectedCrystals.size,
          totalCrystals,
          blocksUsed,
          stars: rewards.stars,
          scoreEarned: rewards.scoreEarned,
          coinsEarned: rewards.coinsEarned,
        };
      }

      snapshot(
        instr.blockId,
        shouldJump ? 'jump' : 'move',
        instr.type === 'IF_PIT'
          ? shouldJump
            ? 'ตรวจพบหลุม! กระโดดข้าม 2 ช่องอัตโนมัติ'
            : 'ไม่มีหลุมด้านหน้า -> เดินหน้า 1 ช่อง'
          : shouldJump
            ? 'กระโดดข้าม 2 ช่องสำเร็จ'
            : 'เดินหน้า 1 ช่อง'
      );

      if (nextTile === 'portal_a' && portalB) {
        row = portalB.row;
        col = portalB.col;
        snapshot(instr.blockId, 'portal', 'วาร์ปข้ามมิติจากพอร์ทัล A ไปยังพอร์ทัล B!');
      } else if (nextTile === 'portal_b' && portalA) {
        row = portalA.row;
        col = portalA.col;
        snapshot(instr.blockId, 'portal', 'วาร์ปข้ามมิติจากพอร์ทัล B ไปยังพอร์ทัล A!');
      }
    }
  }

  return {
    steps,
    status: 'incomplete',
    finalRow: row,
    finalCol: col,
    finalDir: dir,
    crystalsCollected: collectedCrystals.size,
    totalCrystals,
    blocksUsed,
    stars: 0,
    scoreEarned: 0,
    coinsEarned: 0,
    failureReason: 'คำสั่งหมดก่อนถึงเส้นชัย ลองเพิ่มบล็อกคำสั่งดูนะ!',
  };
}
