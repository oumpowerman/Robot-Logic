import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileText,
  Infinity as InfinityIcon,
  Layers,
  Play,
  RefreshCw,
  Sliders,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  CodeBlock,
  Direction,
  RobotCosmetics,
  SimulationStep,
  StageDefinition,
} from '../../types/game.ts';
import { countCodeBlocks, simulateProgram } from '../../game/engine.ts';
import { buildStageFromBlueprint } from '../../game/blueprintParser.ts';
import { solveProceduralStage } from '../../game/stageSolutions.ts';
import {
  CURRICULUM_STAGE_RANGES,
  generateIsolatedEndlessStage,
} from '../../game/curriculumCatalog.ts';
import { soundEngine } from '../../game/sound.ts';
import { GameBoard } from '../game/GameBoard.tsx';
import { BlockWorkspace } from '../game/BlockWorkspace.tsx';
import { CurriculumBlueprintPanel } from './CurriculumBlueprintPanel.tsx';
import { TeachingDocumentPanel } from './TeachingDocumentPanel.tsx';

interface EndlessSandboxViewProps {
  robotConfig: RobotCosmetics;
  isTeacher?: boolean;
}

export const EndlessSandboxView: React.FC<EndlessSandboxViewProps> = ({
  robotConfig,
  isTeacher,
}) => {
  const [subTab, setSubTab] = useState<'play' | 'blueprint' | 'pdf_docs'>('play');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    CURRICULUM_STAGE_RANGES[1].id
  );
  const [endlessCounter, setEndlessCounter] = useState<number>(1);
  const [endlessClearedCount, setEndlessClearedCount] = useState<number>(0);
  const [seed, setSeed] = useState<number>(() => Date.now() % 100000);

  // Custom mechanic toggles
  const [includeCrystals, setIncludeCrystals] = useState(true);
  const [includePits, setIncludePits] = useState(true);
  const [includeSwitchDoor, setIncludeSwitchDoor] = useState(false);

  // Optional custom ASCII map builder drawer (isolated from main 100 stages)
  const [showCustomBuilder, setShowCustomBuilder] = useState(false);
  const [customTitle, setCustomTitle] = useState('ด่านทดลองสร้างใหม่');
  const [customStartDir, setCustomStartDir] = useState<Direction>('E');
  const [customAsciiMap, setCustomAsciiMap] = useState<string>(
    ['......', '.S.*..', '.###..', '...*G.', '......'].join('\n')
  );
  const [customStageOverride, setCustomStageOverride] =
    useState<StageDefinition | null>(null);
  const [customBuilderNotice, setCustomBuilderNotice] = useState<string | null>(
    null
  );

  const generatedBundle = useMemo(() => {
    if (customStageOverride) {
      return {
        stage: customStageOverride,
        solution: solveProceduralStage(customStageOverride),
      };
    }
    return generateIsolatedEndlessStage({
      chapterId: selectedChapterId,
      endlessCounter,
      seed,
      includeCrystals,
      includePits,
      includeSwitchDoor,
      includePortals: false,
      includeQuizGate: false,
    });
  }, [
    customStageOverride,
    selectedChapterId,
    endlessCounter,
    seed,
    includeCrystals,
    includePits,
    includeSwitchDoor,
  ]);

  const activeStage = generatedBundle.stage;
  const activeChapter = useMemo(
    () =>
      CURRICULUM_STAGE_RANGES.find((c) => c.id === selectedChapterId) ??
      CURRICULUM_STAGE_RANGES[0],
    [selectedChapterId]
  );

  // Isolated simulation state (never touches main 100-stage progress)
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
  const [statusEvent, setStatusEvent] = useState<string | undefined>(undefined);
  const [liveMessage, setLiveMessage] = useState<string>(
    'โหมดไร้ขีดจำกัด (แยกส่วนอิสระ): ต่อบล็อกคำสั่งแล้วกดรันได้เลย!'
  );
  const [victoryBanner, setVictoryBanner] = useState<{
    stars: number;
    blocksUsed: number;
  } | null>(null);

  const timerIdsRef = useRef<number[]>([]);
  const clearTimers = useCallback(() => {
    for (const id of timerIdsRef.current) {
      window.clearTimeout(id);
    }
    timerIdsRef.current = [];
  }, []);

  const resetSandboxBoard = useCallback(
    (targetStage: StageDefinition, clearCode = false) => {
      clearTimers();
      setIsRunning(false);
      setActiveBlockId(null);
      setRobotRow(targetStage.start.row);
      setRobotCol(targetStage.start.col);
      setRobotDir(targetStage.startDir);
      setCollectedCrystals([]);
      setSwitchesPressed([]);
      setDoorsOpened(false);
      setStatusEvent(undefined);
      setVictoryBanner(null);
      setLiveMessage(targetStage.subtitle);
      if (clearCode) {
        setProgram([]);
        setFn1Program([]);
      }
    },
    [clearTimers]
  );

  useEffect(() => {
    resetSandboxBoard(activeStage, true);
  }, [activeStage, resetSandboxBoard]);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const handleRunSandbox = useCallback(() => {
    if (program.length === 0) {
      setLiveMessage('วางบล็อกคำสั่งอย่างน้อย 1 บล็อกก่อนกดรัน');
      return;
    }
    resetSandboxBoard(activeStage, false);
    setIsRunning(true);
    soundEngine.playClick();

    const sim = simulateProgram(activeStage, program, [], fn1Program);
    if (sim.steps.length === 0) {
      setIsRunning(false);
      setLiveMessage(sim.failureReason || 'ไม่มีคำสั่งที่ทำงานได้');
      return;
    }

    const stepDelay = 300;
    sim.steps.forEach((step: SimulationStep, idx: number) => {
      const tid = window.setTimeout(() => {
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
        else if (step.event === 'collect' || step.event === 'switch')
          soundEngine.playCollect();
        else if (step.event === 'bump_wall' || step.event === 'fell_pit')
          soundEngine.playBump();

        if (idx === sim.steps.length - 1) {
          const endTid = window.setTimeout(() => {
            setIsRunning(false);
            setActiveBlockId(null);
            if (sim.status === 'victory') {
              soundEngine.playVictory();
              setEndlessClearedCount((c) => c + 1);
              setVictoryBanner({
                stars: sim.stars,
                blocksUsed: sim.blocksUsed,
              });
              setLiveMessage(
                `สำเร็จ! ผ่านด่านไร้ขีดจำกัดด้วย ${sim.blocksUsed} บล็อก (${sim.stars} ดาว)`
              );
            } else {
              soundEngine.playBump();
              setLiveMessage(sim.failureReason || 'ยังไม่ถึงเป้าหมาย ลองปรับบล็อกใหม่นะ!');
            }
          }, 260);
          timerIdsRef.current.push(endTid);
        }
      }, (idx + 1) * stepDelay);
      timerIdsRef.current.push(tid);
    });
  }, [program, fn1Program, activeStage, resetSandboxBoard]);

  const handleNextEndlessStage = useCallback(() => {
    soundEngine.playClick();
    setCustomStageOverride(null);
    setEndlessCounter((c) => c + 1);
    setSeed((s) => (s + 7919) % 100000);
  }, []);

  const handleLoadSolution = useCallback(() => {
    resetSandboxBoard(activeStage, false);
    const cloneBlocks = (blocks: CodeBlock[]): CodeBlock[] =>
      blocks.map((b, i) => ({
        id: `sbx-sol-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        type: b.type,
        repeatCount: b.repeatCount,
        children: b.children ? cloneBlocks(b.children) : undefined,
      }));
    const mainClone = cloneBlocks(generatedBundle.solution.main);
    const fn1Clone = generatedBundle.solution.fn1
      ? cloneBlocks(generatedBundle.solution.fn1)
      : [];
    setProgram(mainClone);
    setFn1Program(fn1Clone);
    const totalCount = countCodeBlocks(mainClone, fn1Clone);
    setLiveMessage(
      `โหลดชุดคำสั่งเฉลย 3 ดาวแล้ว (รวม ${totalCount} บล็อก กดปุ่ม "เริ่มทำงาน (Run)" เพื่อดูหุ่นยนต์เดินได้เลย)`
    );
  }, [activeStage, generatedBundle.solution, resetSandboxBoard]);

  const handleApplyCustomAsciiMap = useCallback(() => {
    const rawLines = customAsciiMap
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (rawLines.length < 3 || rawLines.length > 8) {
      setCustomBuilderNotice('แผนที่ต้องมีความสูง 3 ถึง 8 แถว');
      return;
    }
    const cols = rawLines[0].length;
    if (cols < 4 || cols > 9 || rawLines.some((l) => l.length !== cols)) {
      setCustomBuilderNotice(
        'ทุกแถวของแผนที่ต้องมีความยาวตัวอักษรเท่ากัน (4 ถึง 9 คอลัมน์)'
      );
      return;
    }
    const joined = rawLines.join('');
    if (!joined.includes('S') || !joined.includes('G')) {
      setCustomBuilderNotice(
        "แผนที่ต้องมีจุดเริ่มต้น 'S' และธงเส้นชัย 'G' อย่างละ 1 จุด"
      );
      return;
    }

    const built = buildStageFromBlueprint({
      stageNumber: 1000 + endlessCounter,
      title: customTitle.trim() || `ด่านสร้างเอง #${endlessCounter}`,
      subtitle: 'ด่านทดสอบจากตัวสร้างแผนที่ ASCII แบบแยกอิสระ (ไม่กระทบระบบหลัก)',
      hint: 'ตรวจสอบเส้นทางและคริสตัลบนกระดาน',
      gradeTag: activeChapter.gradeTag,
      startDir: customStartDir,
      map: rawLines,
      parBlocks: 8,
      maxBlocks: 18,
      allowedBlocks: activeChapter.unlockedBlocks,
    });

    const solved = solveProceduralStage(built);
    const optCount = countCodeBlocks(solved.main, solved.fn1 ?? []);
    const testSim = simulateProgram(
      built,
      solved.main,
      [],
      solved.fn1 ?? []
    );

    const calibrated: StageDefinition = {
      ...built,
      parBlocks: Math.max(3, optCount),
      maxBlocks: Math.max(optCount + 6, 16),
    };
    setCustomStageOverride(calibrated);

    if (testSim.status === 'victory') {
      setCustomBuilderNotice(
        `สร้างด่านสำเร็จ! ระบบตรวจพบทางแก้ 3 ดาว (${optCount} บล็อก) พร้อมเล่นทันที`
      );
    } else {
      setCustomBuilderNotice(
        'สร้างกระดานแล้ว (คำเตือน: ระบบตรวจอัตโนมัติยังไม่พบทางเดินถึงเส้นชัย ลองเช็กกำแพง # หรือเพิ่มบล็อกคำสั่งในบทเรียนที่สูงขึ้น)'
      );
    }
  }, [
    customAsciiMap,
    customTitle,
    customStartDir,
    endlessCounter,
    activeChapter,
  ]);

  return (
    <div className="h-full w-full max-w-[1440px] mx-auto flex flex-col gap-2.5 overflow-y-auto pr-0.5">
      {/* Top Subcomponent Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F5] px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-[#4648CC] text-xs font-extrabold">
            <InfinityIcon className="w-4 h-4" />
            โหมดไร้ขีดจำกัด & สร้างด่านแยกส่วน
          </span>
          <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
            แยกเป็น Subcomponent อิสระ 100% • เล่นหรือสร้างด่านใหม่ได้ไม่จำกัดโดยไม่กระทบสถิติ 100 ด่านหลัก
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('play')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === 'play'
                ? 'bg-[#5658E5] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>เล่นด่านไร้ขีดจำกัด / สร้างด่าน</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('blueprint')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === 'blueprint'
                ? 'bg-[#5658E5] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>สรุปแต่ละช่วงด่าน & ปุ่มในเกม</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('pdf_docs')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === 'pdf_docs'
                ? 'bg-[#5658E5] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>เอกสารการสอน & ข้อสอบ PDF</span>
          </button>
        </div>
      </div>

      {subTab === 'pdf_docs' ? (
        <TeachingDocumentPanel defaultEdition={isTeacher ? 'teacher' : 'student'} />
      ) : subTab === 'blueprint' ? (
        <CurriculumBlueprintPanel
          onSelectChapterToPlay={(chapterId) => {
            setSelectedChapterId(chapterId);
            setCustomStageOverride(null);
            setEndlessCounter((c) => c + 1);
            setSeed((s) => (s + 3571) % 100000);
            setSubTab('play');
          }}
        />
      ) : (
        <div className="flex flex-col gap-2.5 flex-1 min-h-0">
          {/* Generator Controls Strip */}
          <div className="bg-white rounded-2xl border border-[#E2E8F5] p-2.5 sm:p-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#5658E5]" />
                <label
                  htmlFor="sandbox-chapter-select"
                  className="text-xs font-bold text-slate-700"
                >
                  เลือกรูปแบบช่วงด่าน:
                </label>
              </div>
              <select
                id="sandbox-chapter-select"
                value={selectedChapterId}
                onChange={(e) => {
                  setSelectedChapterId(e.target.value);
                  setCustomStageOverride(null);
                  setSeed((s) => (s + 4219) % 100000);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-[#F4F7FE] border border-[#DCE4F5] text-xs font-bold text-slate-800"
              >
                {CURRICULUM_STAGE_RANGES.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.rangeLabel} ({ch.gradeTag}) — {ch.title}
                  </option>
                ))}
              </select>

              {/* Mechanic Toggles */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setIncludeCrystals((v) => !v);
                    setCustomStageOverride(null);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors ${
                    includeCrystals
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  คริสตัล (*) {includeCrystals ? 'เปิด' : 'ปิด'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIncludePits((v) => !v);
                    setCustomStageOverride(null);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors ${
                    includePits
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  หลุมพราง (P) {includePits ? 'เปิด' : 'ปิด'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIncludeSwitchDoor((v) => !v);
                    setCustomStageOverride(null);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors ${
                    includeSwitchDoor
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  สวิตช์+ประตูกล (W/D) {includeSwitchDoor ? 'เปิด' : 'ปิด'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-extrabold">
                ผ่านแล้ว {endlessClearedCount} ด่าน ∞
              </span>
              <button
                type="button"
                onClick={() => setShowCustomBuilder((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold"
              >
                <Wrench className="w-3.5 h-3.5" />
                {showCustomBuilder ? 'ซ่อนตัวสร้างแผนที่เอง' : 'ออกแบบแผนที่ด่านเอง'}
              </button>
              <button
                type="button"
                onClick={handleNextEndlessStage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs font-bold shadow-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                สุ่มด่านใหม่ทันที (#{endlessCounter + 1})
              </button>
            </div>
          </div>

          {/* Chapter Learning Summary Pill */}
          <div className="bg-[#F8FAFF] border border-[#DCE4F5] rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-extrabold text-[#4648CC]">
                {activeChapter.rangeLabel} ({activeChapter.gradeTag}):
              </span>
              <span className="font-bold text-slate-800">
                {activeChapter.coreConcept}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLoadSolution}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-800 font-bold text-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              ดูตัวอย่างเฉลย 3 ดาวของด่านนี้
            </button>
          </div>

          {/* Custom ASCII Stage Builder Drawer */}
          {showCustomBuilder && (
            <div className="bg-white rounded-2xl border-2 border-amber-200 p-3.5 space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-600" />
                  <h4 className="text-xs sm:text-sm font-extrabold text-slate-800">
                    ตัวสร้างและทดสอบด่านใหม่ด้วยรหัสแผนที่ ASCII (ไม่กระทบ 100 ด่านหลัก)
                  </h4>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  S=เริ่ม | G=เส้นชัย | .=พื้น | #=กำแพง | *=เพชร | P=หลุม | W=สวิตช์ | D=ประตู | A,B=วาร์ป
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-4 space-y-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ชื่อด่านทดสอบ:
                    </label>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ทิศเริ่มต้นของหุ่นยนต์:
                    </label>
                    <select
                      value={customStartDir}
                      onChange={(e) => setCustomStartDir(e.target.value as Direction)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                    >
                      <option value="E">ตะวันออก (หันขวา →)</option>
                      <option value="S">ใต้ (หันลง ↓)</option>
                      <option value="N">เหนือ (หันขึ้น ↑)</option>
                      <option value="W">ตะวันตก (หันซ้าย ←)</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCustomAsciiMap}
                    className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-xs"
                  >
                    สร้างกระดาน & ตรวจทางแก้ 3 ดาว
                  </button>
                </div>

                <div className="md:col-span-8 space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-600">
                    พิมพ์ผังกระดาน (แต่ละแถวต้องยาวเท่ากัน):
                  </label>
                  <textarea
                    rows={5}
                    value={customAsciiMap}
                    onChange={(e) => setCustomAsciiMap(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 font-mono text-xs bg-slate-50 leading-relaxed"
                  />
                  {customBuilderNotice && (
                    <div className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-1.5">
                      {customBuilderNotice}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Inline Victory Banner for Endless Mode */}
          {victoryBanner && (
            <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-extrabold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  ยอดเยี่ยม! ผ่านด่านไร้ขีดจำกัด #{endlessCounter} รับ{' '}
                  {victoryBanner.stars} ดาว (ใช้ {victoryBanner.blocksUsed} บล็อก)
                </span>
              </div>
              <button
                type="button"
                onClick={handleNextEndlessStage}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs"
              >
                ลุยด่านไร้ขีดจำกัดถัดไป (#{endlessCounter + 1}) →
              </button>
            </div>
          )}

          {/* Isolated GameBoard + BlockWorkspace Split Pane */}
          <div className="flex-1 min-h-[420px] grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
            <div className="md:col-span-7 flex flex-col min-h-[260px]">
              <GameBoard
                stage={activeStage}
                robotRow={robotRow}
                robotCol={robotCol}
                robotDir={robotDir}
                robotConfig={robotConfig}
                collectedCrystals={collectedCrystals}
                switchesPressed={switchesPressed}
                doorsOpened={doorsOpened}
                unlockedQuizGates={[]}
                statusEvent={statusEvent}
                liveMessage={liveMessage}
                onRun={handleRunSandbox}
                onReset={() => resetSandboxBoard(activeStage, false)}
                isRunning={isRunning}
              />
            </div>

            <div className="md:col-span-5 flex flex-col min-h-[300px]">
              <BlockWorkspace
                stageNumber={activeStage.stageNumber}
                isDaily={false}
                isTeacher={isTeacher}
                allowedBlocks={activeStage.allowedBlocks}
                program={program}
                fn1Program={fn1Program}
                maxBlocks={activeStage.maxBlocks}
                parBlocks={activeStage.parBlocks}
                isRunning={isRunning}
                activeBlockId={activeBlockId}
                hintText={activeStage.hint}
                onChangeProgram={setProgram}
                onChangeFn1Program={setFn1Program}
                onLoadTeacherSolution={handleLoadSolution}
                onRun={handleRunSandbox}
                onReset={() => resetSandboxBoard(activeStage, false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
