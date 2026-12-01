import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type {
  CodeBlock,
  Direction,
  GameShellState,
  SimulationResult,
  StageDefinition,
  StageProgressRecord,
  UserProfile,
} from '../types/game.ts';
import { simulateProgram } from '../game/engine.ts';
import { getStageSolutionCloned } from '../game/stageSolutions.ts';
import { soundEngine } from '../game/sound.ts';

interface UseStageExecutionParams {
  activeStage: StageDefinition;
  profile: UserProfile;
  setProfile: Dispatch<SetStateAction<UserProfile>>;
  stageProgressMap: Record<number, StageProgressRecord>;
  setStageProgressMap: Dispatch<SetStateAction<Record<number, StageProgressRecord>>>;
  authFetch: (path: string, init?: RequestInit) => Promise<any>;
  setShellState: Dispatch<SetStateAction<GameShellState>>;
  setOutcomeMode: Dispatch<SetStateAction<'victory' | 'failed' | 'paused' | null>>;
  setQuizModalOpen: Dispatch<SetStateAction<boolean>>;
  onRollbackStage?: (targetStage: number) => void;
}

export function useStageExecution({
  activeStage,
  profile,
  setProfile,
  stageProgressMap,
  setStageProgressMap,
  authFetch,
  setShellState,
  setOutcomeMode,
  setQuizModalOpen,
  onRollbackStage,
}: UseStageExecutionParams) {
  const [program, setProgram] = useState<CodeBlock[]>([]);
  const [fn1Program, setFn1Program] = useState<CodeBlock[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [robotRow, setRobotRow] = useState(activeStage.start.row);
  const [robotCol, setRobotCol] = useState(activeStage.start.col);
  const [robotDir, setRobotDir] = useState<Direction>(activeStage.startDir);
  const [collectedCrystals, setCollectedCrystals] = useState<string[]>([]);
  const [switchesPressed, setSwitchesPressed] = useState<string[]>([]);
  const [doorsOpened, setDoorsOpened] = useState(false);
  const [unlockedQuizGates, setUnlockedQuizGates] = useState<string[]>([]);
  const [pendingQuizGateKey, setPendingQuizGateKey] = useState<string | null>(null);
  const [statusEvent, setStatusEvent] = useState<string | undefined>(undefined);
  const [liveMessage, setLiveMessage] = useState(activeStage.subtitle);
  const [lastResult, setLastResult] = useState<SimulationResult | null>(null);

  const timersRef = useRef<number[]>([]);
  const pendingAutoSolutionRef = useRef<number | 'daily' | null>(null);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  }, []);

  const resetBoardToStage = useCallback(
    (stage = activeStage, keepQuizUnlocked = false) => {
      clearTimers();
      setIsRunning(false);
      setActiveBlockId(null);
      setRobotRow(stage.start.row);
      setRobotCol(stage.start.col);
      setRobotDir(stage.startDir);
      setCollectedCrystals([]);
      setSwitchesPressed([]);
      setDoorsOpened(false);
      if (!keepQuizUnlocked) {
        setUnlockedQuizGates([]);
        setPendingQuizGateKey(null);
      }
      setStatusEvent(undefined);
      setLiveMessage(stage.subtitle);
    },
    [activeStage, clearTimers]
  );

  useEffect(() => {
    resetBoardToStage(activeStage, false);
    setLastResult(null);

    const matchesPending =
      (activeStage.isDaily && pendingAutoSolutionRef.current === 'daily') ||
      (!activeStage.isDaily && pendingAutoSolutionRef.current === activeStage.stageNumber);

    if (matchesPending) {
      pendingAutoSolutionRef.current = null;
      const sol = getStageSolutionCloned(activeStage);
      if (sol) {
        setProgram(sol.main);
        setFn1Program(sol.fn1);
        setLiveMessage(
          activeStage.isDaily
            ? 'โหลดเฉลย 3 ดาวของชาเลนจ์รายวันเรียบร้อย กด "รันโค้ด" เพื่อสาธิตได้เลย!'
            : `โหลดเฉลย 3 ดาวของด่านที่ ${activeStage.stageNumber} เรียบร้อย กด "รันโค้ด" เพื่อสาธิตได้เลย!`
        );
        return;
      }
    }

    setProgram([]);
    setFn1Program([]);
  }, [activeStage.stageNumber, activeStage.isDaily]);

  const loadTeacherSolution = useCallback(
    (target: number | 'daily' = activeStage.isDaily ? 'daily' : activeStage.stageNumber) => {
      const isAlreadyOnTarget =
        (target === 'daily' && activeStage.isDaily) ||
        (typeof target === 'number' && !activeStage.isDaily && target === activeStage.stageNumber);

      if (isAlreadyOnTarget) {
        const sol = getStageSolutionCloned(activeStage);
        if (!sol) return;
        resetBoardToStage(activeStage, false);
        setLastResult(null);
        setProgram(sol.main);
        setFn1Program(sol.fn1);
        setLiveMessage(
          activeStage.isDaily
            ? 'โหลดเฉลย 3 ดาวของชาเลนจ์รายวันเรียบร้อย กด "รันโค้ด" เพื่อสาธิตได้เลย!'
            : `โหลดเฉลย 3 ดาวของด่านที่ ${activeStage.stageNumber} เรียบร้อย กด "รันโค้ด" เพื่อสาธิตได้เลย!`
        );
      } else {
        pendingAutoSolutionRef.current = target;
      }
    },
    [activeStage, resetBoardToStage]
  );

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const executeSimulation = useCallback(
    (unlockedList: string[]) => {
      if (program.length === 0) return;
      clearTimers();
      resetBoardToStage(activeStage, true);
      setIsRunning(true);

      const sim = simulateProgram(activeStage, program, unlockedList, fn1Program);
      setLastResult(sim);

      const stepMs = 360;
      sim.steps.forEach((step, idx) => {
        const t = window.setTimeout(() => {
          setActiveBlockId(step.blockId);
          setRobotRow(step.row);
          setRobotCol(step.col);
          setRobotDir(step.dir);
          setCollectedCrystals(step.collectedCrystals);
          setSwitchesPressed(step.switchesPressed);
          setDoorsOpened(step.doorsOpened);
          setStatusEvent(step.event);
          setLiveMessage(step.message);

          if (step.event === 'move' || step.event === 'jump') soundEngine.playMove();
          else if (step.event === 'turn') soundEngine.playTurn();
          else if (step.event === 'collect' || step.event === 'switch' || step.event === 'portal') soundEngine.playCollect();
          else if (step.event === 'bump_wall' || step.event === 'fell_pit') soundEngine.playBump();
          else if (step.event === 'quiz_gate') soundEngine.playQuizOpen();
          else if (step.event === 'goal') soundEngine.playVictory();
        }, (idx + 1) * stepMs);
        timersRef.current.push(t);
      });

      const finalTimer = window.setTimeout(async () => {
        setIsRunning(false);
        setActiveBlockId(null);

        if (sim.status === 'needs_quiz' && sim.quizGateKey) {
          setPendingQuizGateKey(sim.quizGateKey);
          setQuizModalOpen(true);
          return;
        }

        if (sim.status === 'victory') {
          setShellState('gameover');
          setOutcomeMode('victory');

          if (activeStage.isDaily && activeStage.dailyDate) {
            setProfile((prev) => ({
              ...prev,
              totalScore: prev.totalScore + sim.scoreEarned,
              coins: prev.coins + sim.coinsEarned,
              dailyStreak:
                prev.lastDailyDate === activeStage.dailyDate
                  ? prev.dailyStreak
                  : prev.dailyStreak + 1,
              lastDailyDate: activeStage.dailyDate ?? prev.lastDailyDate,
            }));

            if (profile.isCloudSynced) {
              try {
                const res = await authFetch('/api/progress/daily', {
                  method: 'POST',
                  body: JSON.stringify({
                    challengeDate: activeStage.dailyDate,
                    score: sim.scoreEarned,
                    blocksUsed: sim.blocksUsed,
                    coinsEarned: sim.coinsEarned,
                  }),
                });
                if (res.profile) setProfile(res.profile);
              } catch (err) {
                console.error(err);
              }
            }
          } else {
            const prevRec = stageProgressMap[activeStage.stageNumber];
            const starsDelta = Math.max(0, sim.stars - (prevRec?.stars ?? 0));
            setStageProgressMap((prev) => ({
              ...prev,
              [activeStage.stageNumber]: {
                stageNumber: activeStage.stageNumber,
                stars: Math.max(prevRec?.stars ?? 0, sim.stars),
                bestBlocks: Math.min(prevRec?.bestBlocks ?? 99, sim.blocksUsed),
                bestScore: Math.max(prevRec?.bestScore ?? 0, sim.scoreEarned),
                attempts: (prevRec?.attempts ?? 0) + 1,
              },
            }));

            setProfile((prev) => ({
              ...prev,
              totalScore: prev.totalScore + sim.scoreEarned,
              coins: prev.coins + sim.coinsEarned,
              totalStars: prev.totalStars + starsDelta,
              highestStage: Math.max(
                prev.highestStage,
                Math.min(100, activeStage.stageNumber + 1)
              ),
            }));

            if (profile.isCloudSynced) {
              try {
                const res = await authFetch('/api/progress/stage', {
                  method: 'POST',
                  body: JSON.stringify({
                    stageNumber: activeStage.stageNumber,
                    stars: sim.stars,
                    blocksUsed: sim.blocksUsed,
                    scoreEarned: sim.scoreEarned,
                    coinsEarned: sim.coinsEarned,
                  }),
                });
                if (res.profile) setProfile(res.profile);
              } catch (err) {
                console.error(err);
              }
            }
          }
          return;
        }

        setShellState('gameover');
        setOutcomeMode('failed');
      }, (sim.steps.length + 1) * stepMs + 160);
      timersRef.current.push(finalTimer);
    },
    [
      activeStage,
      authFetch,
      clearTimers,
      fn1Program,
      profile.isCloudSynced,
      program,
      resetBoardToStage,
      setOutcomeMode,
      setProfile,
      setQuizModalOpen,
      setShellState,
      setStageProgressMap,
      stageProgressMap,
    ]
  );

  const handleQuizSolved = useCallback(() => {
    setQuizModalOpen(false);
    const nextUnlocked = pendingQuizGateKey
      ? Array.from(new Set([...unlockedQuizGates, pendingQuizGateKey]))
      : unlockedQuizGates;
    setUnlockedQuizGates(nextUnlocked);
    setPendingQuizGateKey(null);
    executeSimulation(nextUnlocked);
  }, [executeSimulation, pendingQuizGateKey, setQuizModalOpen, unlockedQuizGates]);

  const handleQuizFailed = useCallback(async () => {
    setQuizModalOpen(false);
    resetBoardToStage(activeStage, false);

    if (activeStage.isDaily) {
      setLiveMessage(
        'ตอบคำถามไม่ถูกต้อง! หุ่นยนต์ถูกส่งกลับจุดเริ่มต้น กด "รันโค้ด" เพื่อลองใหม่'
      );
      return;
    }

    const rollbackStage = Math.max(1, activeStage.stageNumber - 9);

    let nextStarsTotal = 0;
    setStageProgressMap((prev) => {
      const next: Record<number, StageProgressRecord> = {};
      for (const [key, rec] of Object.entries(prev)) {
        const sNum = Number(key);
        if (sNum < rollbackStage) {
          next[sNum] = rec;
          nextStarsTotal += rec.stars;
        }
      }
      return next;
    });

    setProfile((prev) => ({
      ...prev,
      highestStage: rollbackStage,
      totalStars: nextStarsTotal,
    }));

    if (onRollbackStage) {
      onRollbackStage(rollbackStage);
    }

    if (profile.isCloudSynced) {
      try {
        const res = await authFetch('/api/progress/quiz-penalty', {
          method: 'POST',
          body: JSON.stringify({ rollbackStage }),
        });
        if (res.profile) setProfile(res.profile);
        if (Array.isArray(res.progress)) {
          const syncedMap: Record<number, StageProgressRecord> = {};
          for (const p of res.progress) {
            syncedMap[p.stageNumber] = {
              stageNumber: p.stageNumber,
              stars: p.stars,
              bestBlocks: p.bestBlocks,
              bestScore: p.bestScore,
              attempts: p.attempts,
            };
          }
          setStageProgressMap(syncedMap);
        }
      } catch (err) {
        console.error('Quiz penalty sync error:', err);
      }
    }
  }, [
    activeStage,
    authFetch,
    onRollbackStage,
    profile.isCloudSynced,
    resetBoardToStage,
    setProfile,
    setQuizModalOpen,
    setStageProgressMap,
  ]);

  return {
    program,
    setProgram,
    fn1Program,
    setFn1Program,
    isRunning,
    activeBlockId,
    robotRow,
    robotCol,
    robotDir,
    collectedCrystals,
    switchesPressed,
    doorsOpened,
    unlockedQuizGates,
    statusEvent,
    liveMessage,
    lastResult,
    resetBoardToStage,
    executeSimulation,
    handleQuizSolved,
    handleQuizFailed,
    loadTeacherSolution,
  };
}
