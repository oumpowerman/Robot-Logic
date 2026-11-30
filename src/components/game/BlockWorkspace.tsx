import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  RotateCcw,
  Trash2,
  Lightbulb,
  ChevronUp,
  ChevronDown,
  Workflow,
  X,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import type { BlockType, CodeBlock } from '../../types/game.ts';
import { countCodeBlocks } from '../../game/engine.ts';
import { formatCodeBlocksThai } from '../../game/stageSolutions.ts';
import { soundEngine } from '../../game/sound.ts';
import { emitTapFeedback } from '../common/TapFeedbackLayer.tsx';
import { BLOCK_CATALOG, BLOCK_TO_FEEDBACK, makeBlock } from './blockCatalog.tsx';

interface BlockWorkspaceProps {
  stageNumber: number;
  isDaily?: boolean;
  isTeacher?: boolean;
  allowedBlocks: BlockType[];
  program: CodeBlock[];
  fn1Program: CodeBlock[];
  maxBlocks: number;
  parBlocks: number;
  isRunning: boolean;
  activeBlockId: string | null;
  hintText: string;
  onChangeProgram: (next: CodeBlock[]) => void;
  onChangeFn1Program: (next: CodeBlock[]) => void;
  onLoadTeacherSolution?: () => void;
  onRun: () => void;
  onReset: () => void;
}

function hasBlockId(list: CodeBlock[], id: string | null): boolean {
  if (!id) return false;
  return list.some(
    (b) => b.id === id || (b.children ? hasBlockId(b.children, id) : false)
  );
}

export const BlockWorkspace: React.FC<BlockWorkspaceProps> = ({
  stageNumber,
  isDaily,
  isTeacher,
  allowedBlocks,
  program,
  fn1Program,
  maxBlocks,
  parBlocks,
  isRunning,
  activeBlockId,
  hintText,
  onChangeProgram,
  onChangeFn1Program,
  onLoadTeacherSolution,
  onRun,
  onReset,
}) => {
  const supportsFn1 = allowedBlocks.includes('CALL_FN1');
  const [activeTab, setActiveTab] = useState<'main' | 'fn1'>('main');
  const [selectedLoopId, setSelectedLoopId] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [showTeacherSolutionInfo, setShowTeacherSolutionInfo] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [isCompactLayout, setIsCompactLayout] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768 || window.innerHeight <= 560;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsCompactLayout(window.innerWidth < 768 || window.innerHeight <= 560);
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!supportsFn1 && activeTab !== 'main') {
      setActiveTab('main');
    }
    setSelectedLoopId(null);
    setShowTeacherSolutionInfo(false);
  }, [supportsFn1, allowedBlocks, stageNumber]);

  const currentList = activeTab === 'fn1' && supportsFn1 ? fn1Program : program;
  const setCurrentList =
    activeTab === 'fn1' && supportsFn1 ? onChangeFn1Program : onChangeProgram;

  const visiblePaletteBlocks = useMemo(() => {
    if (activeTab === 'fn1') {
      return allowedBlocks.filter((type) => type !== 'CALL_FN1');
    }
    return allowedBlocks;
  }, [allowedBlocks, activeTab]);

  const totalBlocks = countCodeBlocks(program, fn1Program);
  const canAddMore = totalBlocks < maxBlocks;
  const isFn1Executing = hasBlockId(fn1Program, activeBlockId);

  const switchTab = (nextTab: 'main' | 'fn1', e?: React.MouseEvent<HTMLButtonElement>) => {
    if (nextTab === activeTab) return;
    soundEngine.playClick();
    emitTapFeedback(e, { kind: 'tab', haptic: 'tap' });
    setSelectedLoopId(null);
    setDragIndex(null);
    setActiveTab(nextTab);
  };

  const addBlock = (type: BlockType, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (isRunning || !canAddMore) return;
    if (activeTab === 'fn1' && type === 'CALL_FN1') return;

    soundEngine.playBlockSnap();
    emitTapFeedback(e, {
      kind: BLOCK_TO_FEEDBACK[type],
      badgeText: '+1',
      haptic: 'snap',
    });
    const newBlock = makeBlock(type);

    if (selectedLoopId && type !== 'REPEAT') {
      const updated = currentList.map((b) =>
        b.id === selectedLoopId && b.type === 'REPEAT'
          ? { ...b, children: [...(b.children ?? []), newBlock] }
          : b
      );
      setCurrentList(updated);
      return;
    }

    setCurrentList([...currentList, newBlock]);
    if (type === 'REPEAT') {
      setSelectedLoopId(newBlock.id);
    }
  };

  const removeTopBlock = (id: string, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (isRunning) return;
    soundEngine.playClick();
    emitTapFeedback(e, { kind: 'delete', haptic: 'remove' });
    if (selectedLoopId === id) setSelectedLoopId(null);
    setCurrentList(currentList.filter((b) => b.id !== id));
  };

  const removeChildBlock = (
    loopId: string,
    childId: string,
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (isRunning) return;
    soundEngine.playClick();
    emitTapFeedback(e, { kind: 'delete', haptic: 'remove' });
    setCurrentList(
      currentList.map((b) =>
        b.id === loopId
          ? { ...b, children: (b.children ?? []).filter((c) => c.id !== childId) }
          : b
      )
    );
  };

  const moveBlock = (
    index: number,
    delta: -1 | 1,
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (isRunning) return;
    const target = index + delta;
    if (target < 0 || target >= currentList.length) return;
    soundEngine.playClick();
    emitTapFeedback(e, { kind: 'tap', badgeText: delta < 0 ? '↑' : '↓', haptic: 'tap' });
    const copy = [...currentList];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setCurrentList(copy);
  };

  const cycleRepeatCount = (id: string, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (isRunning) return;
    soundEngine.playClick();
    const current = currentList.find((b) => b.id === id)?.repeatCount ?? 2;
    const nextCount = current >= 6 ? 2 : current + 1;
    emitTapFeedback(e, { kind: 'repeat', badgeText: `${nextCount}x`, haptic: 'tap' });
    setCurrentList(
      currentList.map((b) =>
        b.id === id ? { ...b, repeatCount: nextCount } : b
      )
    );
  };

  const handlePaletteDragStart = (e: React.DragEvent, type: BlockType) => {
    if (isRunning || !canAddMore) return;
    e.dataTransfer.setData('text/plain', JSON.stringify({ source: 'palette', type }));
  };

  const handleTrackDrop = (e: React.DragEvent, targetLoopId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (isRunning || !canAddMore) return;

    const raw = e.dataTransfer.getData('text/plain');
    if (!raw) return;

    let payload: { source?: string; type?: BlockType } = {};
    try {
      payload = JSON.parse(raw);
    } catch {
      return;
    }

    if (payload.source === 'palette' && payload.type) {
      if (activeTab === 'fn1' && payload.type === 'CALL_FN1') return;
      soundEngine.playBlockSnap();
      const newBlock = makeBlock(payload.type);

      if (targetLoopId) {
        if (payload.type === 'REPEAT') return;
        setCurrentList(
          currentList.map((b) =>
            b.id === targetLoopId && b.type === 'REPEAT'
              ? { ...b, children: [...(b.children ?? []), newBlock] }
              : b
          )
        );
      } else {
        setCurrentList([...currentList, newBlock]);
      }
      return;
    }

    if (dragIndex !== null && !targetLoopId) {
      setDragIndex(null);
    }
  };

  const handleReorderDrop = (e: React.DragEvent, dropIdx: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragIndex === null || dragIndex === dropIdx || isRunning) return;
    const copy = [...currentList];
    const [moved] = copy.splice(dragIndex, 1);
    copy.splice(dropIdx, 0, moved);
    setDragIndex(null);
    setCurrentList(copy);
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-[#E2E8F5] shadow-sm overflow-hidden">
      {/* Palette Section: Slideable Horizontal Icon Dock on Compact/Mobile, Grid on Desktop */}
      {isCompactLayout ? (
        <div
          className={`border-b shrink-0 transition-colors ${
            selectedLoopId
              ? 'bg-[#FFF8F1] border-[#FDBA74]'
              : activeTab === 'fn1'
                ? 'bg-[#F5F7FF] border-[#C7D2FE]'
                : 'bg-[#FAFBFD] border-[#EEF2FA]'
          }`}
        >
          <div className="px-2 pt-1.5 pb-1 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-bold text-slate-700 whitespace-nowrap">
                {activeTab === 'fn1' ? 'คำสั่ง Fn1' : 'คำสั่ง'}
              </span>
              {selectedLoopId ? (
                <button
                  type="button"
                  onClick={(e) => {
                    soundEngine.playClick();
                    emitTapFeedback(e, { kind: 'repeat', haptic: 'tap' });
                    setSelectedLoopId(null);
                  }}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#EA580C] text-white text-[10px] font-bold whitespace-nowrap"
                >
                  <span>กำลังใส่ในลูป</span>
                  <X className="w-2.5 h-2.5" />
                </button>
              ) : (
                <span className="text-[10px] text-slate-400 truncate">
                  เลื่อนซ้าย-ขวาแล้วแตะ
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isTeacher && onLoadTeacherSolution && (
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={(e) => {
                    soundEngine.playClick();
                    emitTapFeedback(e, { kind: 'hint', badgeText: '3 ดาว', haptic: 'snap' });
                    onLoadTeacherSolution();
                    setShowTeacherSolutionInfo(true);
                  }}
                  aria-label="วางบล็อกเฉลย 3 ดาวสำหรับคุณครู"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] hover:bg-[#D1FAE5] disabled:opacity-45 transition-colors"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>เฉลย 3 ดาว</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  soundEngine.playClick();
                  emitTapFeedback(e, { kind: 'hint', haptic: 'tap' });
                  setShowHint((v) => !v);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-[#FFF7E0] text-[#B45309] border border-[#FDE68A] hover:bg-[#FEF0C7] transition-colors"
              >
                <Lightbulb className="w-3 h-3" />
                <span>คำใบ้</span>
              </button>
            </div>
          </div>

          {showTeacherSolutionInfo && isTeacher && program.length > 0 && (
            <div className="mx-2 mb-1.5 px-2 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] text-[#065F46] leading-snug flex items-start justify-between gap-1.5">
              <div className="min-w-0">
                <strong>โหลดเฉลยครูแล้ว:</strong>{' '}
                {fn1Program.length > 0 ? `Fn1: ${formatCodeBlocksThai(fn1Program)} | ` : ''}
                หลัก: {formatCodeBlocksThai(program)}
              </div>
              <button
                type="button"
                aria-label="ซ่อนแถบอธิบายเฉลย"
                onClick={() => setShowTeacherSolutionInfo(false)}
                className="text-[#047857] hover:text-[#064E3B] shrink-0 mt-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {showHint && (
            <div className="mx-2 mb-1.5 px-2 py-1 rounded-lg bg-[#FFFDF2] border border-[#FDE68A] text-[10px] text-slate-700 leading-relaxed">
              {hintText}
            </div>
          )}

          {/* Slideable Horizontal Icon Dock (Vector Icons Only, Short Thai Labels) */}
          <div className="flex items-center gap-1.5 px-2 pb-1.5 overflow-x-auto scroll-touch flex-nowrap">
            {visiblePaletteBlocks.map((type) => {
              const meta = BLOCK_CATALOG[type];
              return (
                <button
                  key={type}
                  type="button"
                  aria-label={meta.label}
                  title={meta.label}
                  draggable={!isRunning && canAddMore}
                  onDragStart={(e) => handlePaletteDragStart(e, type)}
                  onClick={(e) => addBlock(type, e)}
                  disabled={isRunning || !canAddMore}
                  className="shrink-0 min-w-[48px] px-2 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-[0.94] disabled:opacity-45"
                  style={{
                    backgroundColor: meta.bg,
                    borderColor: meta.border,
                    color: meta.text,
                  }}
                >
                  <span className="flex items-center justify-center h-4">
                    {meta.dockIcon}
                  </span>
                  <span className="text-[10px] font-bold leading-tight whitespace-nowrap">
                    {meta.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className={`p-3 border-b overflow-y-auto scroll-touch shrink-0 transition-colors ${
            activeTab === 'fn1'
              ? 'bg-[#F5F7FF] border-[#C7D2FE]'
              : 'bg-[#FAFBFD] border-[#EEF2FA]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-slate-800">
                {activeTab === 'fn1' ? 'กล่องบล็อกสำหรับฟังก์ชัน Fn1' : 'กล่องบล็อกคำสั่ง'}
              </h3>
              <p className="text-[10px] text-slate-500 truncate">
                {selectedLoopId
                  ? 'กำลังเพิ่มเข้าลูป (แตะลูปอีกครั้งเพื่อออก)'
                  : activeTab === 'fn1'
                    ? 'วางคำสั่งย่อยไว้ใน Fn1 แล้วเรียกใช้ในหน้าหลัก'
                    : 'แตะเพื่อเพิ่มบล็อกลงในโค้ด'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isTeacher && onLoadTeacherSolution && (
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={(e) => {
                    soundEngine.playClick();
                    emitTapFeedback(e, { kind: 'hint', badgeText: '3 ดาว', haptic: 'snap' });
                    onLoadTeacherSolution();
                    setShowTeacherSolutionInfo(true);
                  }}
                  aria-label="วางบล็อกเฉลย 3 ดาวสำหรับคุณครู"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] hover:bg-[#D1FAE5] disabled:opacity-45 transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>เฉลย 3 ดาว</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  soundEngine.playClick();
                  emitTapFeedback(e, { kind: 'hint', haptic: 'tap' });
                  setShowHint((v) => !v);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-[#FFF7E0] text-[#B45309] border border-[#FDE68A] hover:bg-[#FEF0C7] transition-colors"
              >
                <Lightbulb className="w-3 h-3" />
                คำใบ้
              </button>
            </div>
          </div>

          {showTeacherSolutionInfo && isTeacher && program.length > 0 && (
            <div className="mb-1.5 px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] text-[#065F46] leading-snug flex items-start justify-between gap-2">
              <div className="min-w-0">
                <strong>โหลดเฉลยครู (3 ดาว) แล้ว:</strong>{' '}
                {fn1Program.length > 0 ? `Fn1: ${formatCodeBlocksThai(fn1Program)} | ` : ''}
                หลัก: {formatCodeBlocksThai(program)}
              </div>
              <button
                type="button"
                aria-label="ซ่อนแถบอธิบายเฉลย"
                onClick={() => setShowTeacherSolutionInfo(false)}
                className="text-[#047857] hover:text-[#064E3B] shrink-0 mt-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {showHint && (
            <div className="mb-1.5 px-2 py-1 rounded-lg bg-[#FFFDF2] border border-[#FDE68A] text-[11px] text-slate-700 leading-relaxed">
              {hintText}
            </div>
          )}

          {/* Compact Grid of Block Cards */}
          <div className="grid grid-cols-2 gap-1.5">
            {visiblePaletteBlocks.map((type) => {
              const meta = BLOCK_CATALOG[type];
              return (
                <button
                  key={type}
                  type="button"
                  draggable={!isRunning && canAddMore}
                  onDragStart={(e) => handlePaletteDragStart(e, type)}
                  onClick={(e) => addBlock(type, e)}
                  disabled={isRunning || !canAddMore}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-left text-[11px] font-semibold border transition-transform active:scale-[0.98] disabled:opacity-50 min-h-[34px]"
                  style={{
                    backgroundColor: meta.bg,
                    borderColor: meta.border,
                    color: meta.text,
                  }}
                >
                  <span className="shrink-0">{meta.icon}</span>
                  <span className="truncate flex-1">{meta.label}</span>
                  <Plus className="w-3 h-3 shrink-0 opacity-60" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Program Drop Track Header + Compact [หลัก | Fn1] Switcher */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => handleTrackDrop(e)}
        className="flex-1 overflow-y-auto scroll-touch min-h-0 p-2 sm:p-3 space-y-1.5 bg-[#FCFDFE]"
      >
        <div className="flex items-center justify-between gap-1.5 text-[11px] text-slate-500 mb-0.5">
          {supportsFn1 ? (
            <div
              role="tablist"
              aria-label="สลับพื้นที่เขียนโค้ดหลักและฟังก์ชัน Fn1"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#EEF2FA] border border-[#DCE3F5]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'main'}
                onClick={(e) => switchTab('main', e)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                  activeTab === 'main'
                    ? 'bg-white text-[#4338CA] shadow-xs'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                หลัก ({countCodeBlocks(program)})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'fn1'}
                onClick={(e) => switchTab('fn1', e)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                  activeTab === 'fn1'
                    ? 'bg-white text-[#4338CA] shadow-xs'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                <Workflow className="w-3 h-3" />
                <span>Fn1 ({countCodeBlocks(fn1Program)})</span>
                {isFn1Executing && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5658E5] animate-pulse" />
                )}
              </button>
            </div>
          ) : (
            <span className="font-semibold text-slate-700">ลำดับคำสั่ง</span>
          )}

          <span className="font-mono-num whitespace-nowrap">
            ใช้ไป{' '}
            <strong
              className={
                totalBlocks > parBlocks ? 'text-amber-600' : 'text-emerald-600'
              }
            >
              {totalBlocks}
            </strong>{' '}
            / {maxBlocks}
          </span>
        </div>

        {currentList.length === 0 ? (
          <div className="h-24 sm:h-28 rounded-xl border-2 border-dashed border-[#D6E0F2] bg-white flex flex-col items-center justify-center text-center px-3 text-slate-400">
            <p className="text-xs font-semibold text-slate-500">
              {activeTab === 'fn1'
                ? 'ฟังก์ชัน Fn1 ยังว่างอยู่'
                : 'ยังไม่มีบล็อกคำสั่ง'}
            </p>
            <p className="text-[10px] mt-0.5">
              {activeTab === 'fn1'
                ? 'แตะบล็อกด้านบนเพื่อกำหนดชุดคำสั่งให้ Fn1 แล้วกลับไปแท็บ "หลัก" เพื่อเรียกใช้'
                : 'แตะบล็อกคำสั่งด้านบนเพื่อเริ่มเขียนโปรแกรม'}
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {currentList.map((block, index) => {
              const meta = BLOCK_CATALOG[block.type];
              const isActive = activeBlockId === block.id;
              const isSelectedLoop = selectedLoopId === block.id;

              return (
                <motion.div
                  key={block.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.14 }}
                  draggable={!isRunning}
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleReorderDrop(e, index)}
                  className={`rounded-xl border p-1.5 ${
                    isActive
                      ? 'ring-2 ring-[#5658E5] shadow-xs'
                      : isSelectedLoop
                        ? 'ring-2 ring-[#FB923C]'
                        : ''
                  }`}
                  style={{
                    backgroundColor: meta.bg,
                    borderColor: meta.border,
                    color: meta.text,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="font-mono-num text-[10px] font-bold opacity-70 w-3.5 text-center shrink-0">
                        {index + 1}
                      </span>
                      <span className="shrink-0">{meta.icon}</span>
                      <span className="text-xs font-bold truncate">{meta.label}</span>
                      {block.type === 'REPEAT' && (
                        <button
                          type="button"
                          onClick={(e) => cycleRepeatCount(block.id, e)}
                          disabled={isRunning}
                          className="px-1.5 py-0.5 rounded-md bg-white/90 border border-[#FDBA74] text-[11px] font-mono-num font-bold text-[#C2410C]"
                        >
                          {block.repeatCount ?? 2}x
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {block.type === 'REPEAT' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            soundEngine.playClick();
                            emitTapFeedback(e, { kind: 'repeat', haptic: 'tap' });
                            setSelectedLoopId(isSelectedLoop ? null : block.id);
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            isSelectedLoop
                              ? 'bg-[#EA580C] text-white'
                              : 'bg-white/80 text-[#C2410C]'
                          }`}
                        >
                          {isSelectedLoop ? 'กำลังใส่' : '+ ใส่ลูป'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => moveBlock(index, -1, e)}
                        disabled={isRunning || index === 0}
                        aria-label={`เลื่อนบล็อกที่ ${index + 1} ขึ้น`}
                        className="w-6 h-6 rounded bg-white/75 hover:bg-white flex items-center justify-center disabled:opacity-30"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => moveBlock(index, 1, e)}
                        disabled={isRunning || index === currentList.length - 1}
                        aria-label={`เลื่อนบล็อกที่ ${index + 1} ลง`}
                        className="w-6 h-6 rounded bg-white/75 hover:bg-white flex items-center justify-center disabled:opacity-30"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => removeTopBlock(block.id, e)}
                        disabled={isRunning}
                        aria-label={`ลบบล็อก ${meta.label}`}
                        className="w-6 h-6 rounded bg-white/75 hover:bg-rose-100 text-rose-600 flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Nested Children Area for REPEAT Loop */}
                  {block.type === 'REPEAT' && (
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleTrackDrop(e, block.id)}
                      className="mt-1.5 ml-3 pl-2 py-1 pr-1.5 rounded-lg bg-white/80 border border-dashed border-[#FDBA74] space-y-1"
                    >
                      {(block.children ?? []).length === 0 ? (
                        <p className="text-[10px] text-amber-700/80">
                          แตะปุ่ม &ldquo;+ ใส่ลูป&rdquo; แล้วเลือกคำสั่ง
                        </p>
                      ) : (
                        (block.children ?? []).map((child) => {
                          const cMeta = BLOCK_CATALOG[child.type];
                          const isChildActive = activeBlockId === child.id;
                          return (
                            <div
                              key={child.id}
                              className={`flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                                isChildActive ? 'ring-2 ring-[#5658E5]' : ''
                              }`}
                              style={{
                                backgroundColor: cMeta.bg,
                                borderColor: cMeta.border,
                                color: cMeta.text,
                              }}
                            >
                              <span className="flex items-center gap-1 truncate">
                                {cMeta.icon}
                                {cMeta.label}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => removeChildBlock(block.id, child.id, e)}
                                disabled={isRunning}
                                aria-label={`ลบคำสั่งย่อย ${cMeta.label}`}
                                className="w-5 h-5 rounded bg-white/80 hover:bg-rose-100 text-rose-600 flex items-center justify-center"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Slim & Ultra-Compact Execution Action Bar */}
      <div className="p-1 sm:p-2 border-t border-[#EEF2FA] bg-white flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            emitTapFeedback(e, { kind: 'run', haptic: 'snap' });
            onRun();
          }}
          disabled={isRunning || program.length === 0}
          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1 sm:py-1.5 rounded-lg bg-[#5658E5] hover:bg-[#4648CC] active:scale-[0.98] disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-xs transition-all min-h-[32px] sm:min-h-[36px] whitespace-nowrap"
        >
          <Play className="w-3 h-3 fill-current" />
          {isRunning ? 'กำลังทำงาน...' : 'เริ่มทำงาน (Run)'}
        </button>

        <button
          type="button"
          onClick={(e) => {
            soundEngine.playClick();
            emitTapFeedback(e, { kind: 'reset', haptic: 'tap' });
            onReset();
          }}
          aria-label="รีเซ็ตตำแหน่งหุ่นยนต์"
          className="inline-flex items-center justify-center gap-1 px-2 py-1 sm:py-1.5 rounded-lg bg-[#F1F5FD] hover:bg-[#E4ECFA] text-slate-700 font-semibold text-xs min-h-[32px] sm:min-h-[36px] shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          รีเซ็ต
        </button>

        <button
          type="button"
          onClick={(e) => {
            soundEngine.playClick();
            emitTapFeedback(e, { kind: 'delete', badgeText: 'ล้าง', haptic: 'remove' });
            setSelectedLoopId(null);
            onChangeProgram([]);
            onChangeFn1Program([]);
            onReset();
          }}
          disabled={isRunning || (program.length === 0 && fn1Program.length === 0)}
          aria-label="ล้างบล็อกทั้งหมด"
          className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#FFF0F3] hover:bg-[#FFE0E7] text-rose-600 disabled:opacity-40 min-h-[32px] min-w-[32px] shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
