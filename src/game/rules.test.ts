import test from 'node:test';
import assert from 'node:assert/strict';
import { getStage, getDailyChallengeStage, getAllStagesSummary } from './stages.ts';
import {
  simulateProgram,
  countCodeBlocks,
  calculateStageRewards,
  turnLeft,
  turnRight,
} from './engine.ts';
import { getDuelQuestions, getQuizForStage } from './quizzes.ts';
import { STAGE_SOLUTIONS_MAP, getStageSolutionCloned, formatCodeBlocksThai } from './stageSolutions.ts';
import type { BlockType, CodeBlock } from '../types/game.ts';

let seq = 1;
const b = (type: BlockType): CodeBlock => ({ id: `t-${seq++}`, type });
const rep = (count: number, children: CodeBlock[]): CodeBlock => ({
  id: `t-${seq++}`,
  type: 'REPEAT',
  repeatCount: count,
  children,
});

const F = () => b('MOVE_FORWARD');
const L = () => b('TURN_LEFT');
const R = () => b('TURN_RIGHT');
const C = () => b('COLLECT');
const FN1 = () => b('CALL_FN1');
const IC = () => b('IF_CRYSTAL');

test('all 100 stages generate deterministically with valid start and goal', () => {
  const summary = getAllStagesSummary();
  assert.equal(summary.length, 100);
  for (let i = 1; i <= 100; i++) {
    const stage = getStage(i);
    assert.equal(stage.stageNumber, i);
    assert.equal(stage.grid[stage.start.row][stage.start.col], 'start');
    assert.equal(stage.grid[stage.goal.row][stage.goal.col], 'goal');
    assert.ok(stage.parBlocks >= 4);
    assert.ok(stage.maxBlocks >= stage.parBlocks);
  }
});

test('Phase 1 stages 1-50 step up gradeTag and allowedBlocks across 5-stage tiers', () => {
  assert.equal(getStage(1).gradeTag, 'ม.1');
  assert.equal(getStage(10).allowedBlocks.includes('REPEAT'), false);
  assert.equal(getStage(11).allowedBlocks.includes('REPEAT'), true);
  assert.equal(getStage(16).gradeTag, 'ม.2');
  assert.equal(getStage(16).allowedBlocks.includes('JUMP_OVER'), true);
  assert.equal(getStage(26).allowedBlocks.includes('IF_WALL_RIGHT'), true);
  assert.equal(getStage(35).gradeTag, 'ม.3');
  assert.equal(getStage(36).allowedBlocks.includes('CALL_FN1'), true);
  assert.equal(getStage(41).gradeTag, 'ม.4');
  assert.equal(getStage(42).allowedBlocks.includes('IF_CRYSTAL'), true);
  assert.equal(getStage(42).allowedBlocks.includes('IF_PIT'), true);
  assert.equal(getStage(50).gradeTag, 'ม.4');
  assert.equal(getQuizForStage(45).gradeLevel, 'ม.4');
  assert.equal(getQuizForStage(85).gradeLevel, 'ม.5');
});

test('all 100 handcrafted stages (1-100) are solvable within parBlocks for 3 stars', () => {
  for (let stageNum = 1; stageNum <= 100; stageNum++) {
    const stage = getStage(stageNum);
    const sol = STAGE_SOLUTIONS_MAP[stageNum];
    assert.ok(sol, `Missing solution for stage ${stageNum}`);

    const cloned = getStageSolutionCloned(stageNum);
    assert.ok(cloned);
    assert.ok(formatCodeBlocksThai(cloned.main).length > 0);

    const quizKeys: string[] = [];
    for (let r = 0; r < stage.rows; r++) {
      for (let c = 0; c < stage.cols; c++) {
        if (stage.grid[r][c] === 'quiz_gate') quizKeys.push(`${r},${c}`);
      }
    }

    if (quizKeys.length > 0) {
      const blocked = simulateProgram(stage, sol.main, [], sol.fn1 ?? []);
      assert.equal(blocked.status, 'needs_quiz', `Stage ${stageNum} should pause at quiz gate`);
    }

    const res = simulateProgram(stage, sol.main, quizKeys, sol.fn1 ?? []);
    assert.equal(
      res.status,
      'victory',
      `Stage ${stageNum} failed: ${res.failureReason ?? res.status}`
    );
    assert.equal(
      res.crystalsCollected,
      res.totalCrystals,
      `Stage ${stageNum} missed crystals (${res.crystalsCollected}/${res.totalCrystals})`
    );
    assert.ok(
      res.blocksUsed <= stage.parBlocks,
      `Stage ${stageNum} used ${res.blocksUsed} > par ${stage.parBlocks}`
    );
    assert.equal(res.stars, 3, `Stage ${stageNum} did not earn 3 stars`);
  }
});

test('daily challenge generates deterministically by calendar date and is solvable with 3 stars via teacher solution', () => {
  const d1 = getDailyChallengeStage('2026-11-24');
  const d2 = getDailyChallengeStage('2026-11-24');
  const d3 = getDailyChallengeStage('2026-11-25');
  assert.equal(d1.isDaily, true);
  assert.deepEqual(d1.grid, d2.grid);
  assert.ok(d1.quizQuestion);
  assert.notEqual(d1.dailyDate, d3.dailyDate);

  for (const dateKey of ['2026-11-24', '2026-11-25', '2026-11-30', '2026-12-01']) {
    const dailyStage = getDailyChallengeStage(dateKey);
    const sol = getStageSolutionCloned(dailyStage);
    assert.ok(sol, `Daily stage ${dateKey} missing solution`);
    const quizKeys: string[] = [];
    for (let r = 0; r < dailyStage.rows; r++) {
      for (let c = 0; c < dailyStage.cols; c++) {
        if (dailyStage.grid[r][c] === 'quiz_gate') quizKeys.push(`${r},${c}`);
      }
    }
    const res = simulateProgram(dailyStage, sol.main, quizKeys, sol.fn1);
    assert.equal(res.status, 'victory', `Daily ${dateKey} failed: ${res.failureReason}`);
    assert.equal(res.crystalsCollected, res.totalCrystals);
    assert.equal(res.stars, 3, `Daily ${dateKey} should earn 3 stars`);
  }
});

test('stage 61 switch opens locked door', () => {
  const stage61 = getStage(61);
  const blockedRun = simulateProgram(stage61, [F(), F(), F()]);
  assert.equal(blockedRun.status, 'failed');

  const successRun = simulateProgram(stage61, [F(), C(), rep(3, [F()])]);
  assert.equal(successRun.status, 'victory');
});

test('CALL_FN1 handles depth guard and IF_CRYSTAL skips empty tiles cleanly', () => {
  const stage42 = getStage(42);
  const res = simulateProgram(
    stage42,
    [FN1(), R(), FN1(), L(), F(), FN1()],
    [],
    [rep(3, [F(), IC()])]
  );
  assert.equal(res.status, 'victory');
  assert.equal(countCodeBlocks([FN1()], [F(), IC()]), 3);
});

test('direction helpers and duel question deck are deterministic', () => {
  assert.equal(turnRight('N'), 'E');
  assert.equal(turnLeft('N'), 'W');
  const qA = getDuelQuestions(42, 5);
  const qB = getDuelQuestions(42, 5);
  assert.equal(qA.length, 5);
  assert.deepEqual(
    qA.map((q) => q.id),
    qB.map((q) => q.id)
  );
  const rewards = calculateStageRewards({
    blocksUsed: 4,
    parBlocks: 5,
    crystalsCollected: 1,
    totalCrystals: 1,
    isDaily: true,
  });
  assert.equal(rewards.stars, 3);
  assert.equal(rewards.scoreEarned, 260);
});

test('all checkpoint quiz gates across stages 1-100 have 100% unique questions and balanced A-D answer indices', () => {
  const seenIds = new Map<string, number>();
  const answerCounts = [0, 0, 0, 0];
  let quizStageCount = 0;

  for (let stageNum = 1; stageNum <= 100; stageNum++) {
    const stage = getStage(stageNum);
    if (!stage.quizQuestion) continue;
    quizStageCount++;

    const q = stage.quizQuestion;
    assert.ok(
      !seenIds.has(q.id),
      `Duplicate quiz ${q.id} detected on Stage ${stageNum} (already used on Stage ${seenIds.get(q.id)})`
    );
    seenIds.set(q.id, stageNum);

    assert.equal(q.options.length, 4, `Stage ${stageNum} quiz must have 4 options`);
    assert.ok(
      q.correctIndex >= 0 && q.correctIndex < 4,
      `Stage ${stageNum} quiz has invalid correctIndex ${q.correctIndex}`
    );
    assert.ok(q.options[q.correctIndex].length > 0);
    answerCounts[q.correctIndex]++;

    const expectedGrade =
      stageNum <= 15
        ? 'ม.1'
        : stageNum <= 25
          ? 'ม.2'
          : stageNum <= 40
            ? 'ม.3'
            : stageNum <= 70
              ? 'ม.4'
              : 'ม.5';
    assert.equal(
      q.gradeLevel,
      expectedGrade,
      `Stage ${stageNum} expected ${expectedGrade} quiz, got ${q.gradeLevel}`
    );
  }

  assert.equal(quizStageCount, 20, 'Expected 20 checkpoint quiz stages across 1-100');
  for (let idx = 0; idx < 4; idx++) {
    assert.ok(
      answerCounts[idx] >= 2,
      `Answer option index ${idx} appeared only ${answerCounts[idx]} times across 20 checkpoints: ${JSON.stringify(answerCounts)}`
    );
  }
});

