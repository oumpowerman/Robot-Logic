import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  GripVertical,
} from 'lucide-react';
import type { BlockType, CodeBlock } from '../../types/game.ts';
import { countCodeBlocks } from '../../game/engine.ts';
import { formatCodeBlocksThai } from '../../game/stageSolutions.ts';
import { soundEngine } from '../../game/sound.ts';
import { emitTapFeedback } from '../common/TapFeedbackLayer.tsx';
import { BLOCK_CATALOG, BLOCK_TO_FEEDBACK, makeBlock } from './blockCatalog.tsx';
import {
  useBlockPointerDrag,
  type BlockDragSource,
  type BlockDropTarget,
} from '../../hooks/useBlockPointerDrag.ts';
import { RewardedHintAdModal } from '../ads/RewardedHintAdModal.tsx';

interface BlockWorkspaceProps {
  stageNumber: number;
  isDaily?: boolean;
  isTeacher?: boolean;
  isAdFree?: boolean;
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

const UNLOCKED_HINTS_STORAGE_KEY = 'robologic_unlocked_hints_v1';

function loadUnlockedHintKeys(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(UNLOCKED_HINTS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === 'string'));
    }
  } catch {
    // Ignore storage access errors in restricted iframes
  }
  return new Set();
}

function saveUnlockedHintKeys(keys: Set<string>) {
  try {
    window.sessionStorage.setItem(
      UNLOCKED_HINTS_STORAGE_KEY,
      JSON.stringify(Array.from(keys))
    );
  } catch {
    // Ignore storage access errors
  }
}

function hasBlockId(list: CodeBlock[], id: string | null): boolean {
  if (!id) return false;
  return list.some(
    (b) => b.id === id || (b.children ? hasBlockId(b.children, id) : false)
  );
}

const InsertionLine: React.FC<{ variant?: 'main' | 'loop' }> = ({
  variant = 'main',
}) => {
  const accentColor = variant === 'loop' ? '#EA580C' : '#5658E5';
  return (
    <div
      className="relative h-1.5 my-0.5 flex items-center pointer-events-none"
      aria-hidden="true"
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: accentColor }}
      />
      <span
        className="flex-1 h-[3px] rounded-full"
        style={{ backgroundColor: accentColor }}
      />
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: accentColor }}
      />
    </div>
  );
};

export const BlockWorkspace: React.FC<BlockWorkspaceProps> = ({
  stageNumber,
  isDaily,
  isTeacher,
  isAdFree,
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
  const [hintModalOpen, setHintModalOpen] = useState(false);
  const [unlockedHintKeys, setUnlockedHintKeys] = useState<Set<string>>(
    loadUnlockedHintKeys
  );
  const [showTeacherSolutionInfo, setShowTeacherSolutionInfo] = useState(false);

  const trackContainerRef = useRef<HTMLDivElement>(null);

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
    setHintModalOpen(false);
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

  const stageHintKey = `${isDaily ? 'daily' : 'stage'}-${stageNumber}`;
  const isHintUnlocked = Boolean(isAdFree) || unlockedHintKeys.has(stageHintKey);

  const handleUnlockHint = useCallback((key: string) => {
    setUnlockedHintKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      saveUnlockedHintKeys(next);
      return next;
    });
  }, []);

  const switchTab = (
    nextTab: 'main' | 'fn1',
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (nextTab === activeTab) return;
    soundEngine.playClick();
    emitTapFeedback(e, { kind: 'tab', haptic: 'tap' });
    setSelectedLoopId(null);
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

  const removeTopBlock = (
    id: string,
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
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
          ? {
              ...b,
              children: (b.children ?? []).filter((c) => c.id !== childId),
            }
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
    emitTapFeedback(e, {
      kind: 'tap',
      badgeText: delta < 0 ? '↑' : '↓',
      haptic: 'tap',
    });
    const copy = [...currentList];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setCurrentList(copy);
  };

  const cycleRepeatCount = (
    id: string,
    e?: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (isRunning) return;
    soundEngine.playClick();
    const current = currentList.find((b) => b.id === id)?.repeatCount ?? 2;
    const nextCount = current >= 6 ? 2 : current + 1;
    emitTapFeedback(e, {
      kind: 'repeat',
      badgeText: `${nextCount}x`,
      haptic: 'tap',
    });
    setCurrentList(
      currentList.map((b) =>
        b.id === id ? { ...b, repeatCount: nextCount } : b
      )
    );
  };

  // Unified atomic drop commit for palette, top-level reorder, loop in/out, loop reorder & trash
  const handleCommitDrop = useCallback(
    (source: BlockDragSource, target: BlockDropTarget) => {
      if (isRunning) return;

      // 1. Trash Drop Zone
      if (target.zone === 'trash') {
        if (source.kind === 'top') {
          soundEngine.playClick();
          if (selectedLoopId === source.blockId) setSelectedLoopId(null);
          setCurrentList(currentList.filter((b) => b.id !== source.blockId));
        } else if (source.kind === 'loop-child') {
          soundEngine.playClick();
          setCurrentList(
            currentList.map((b) =>
              b.id === source.loopId
                ? {
                    ...b,
                    children: (b.children ?? []).filter(
                      (c) => c.id !== source.blockId
                    ),
                  }
                : b
            )
          );
        }
        return;
      }

      // 2. Dragging new block from Palette
      if (source.kind === 'palette') {
        if (!canAddMore) return;
        if (activeTab === 'fn1' && source.blockType === 'CALL_FN1') return;

        const newBlock = makeBlock(source.blockType);

        if (target.zone === 'loop-children') {
          if (source.blockType === 'REPEAT') return;
          soundEngine.playBlockSnap();
          setCurrentList(
            currentList.map((b) => {
              if (b.id !== target.loopId || b.type !== 'REPEAT') return b;
              const children = [...(b.children ?? [])];
              const idx = Math.max(
                0,
                Math.min(target.insertIndex, children.length)
              );
              children.splice(idx, 0, newBlock);
              return { ...b, children };
            })
          );
          return;
        }

        // Main track insertion from palette
        soundEngine.playBlockSnap();
        const copy = [...currentList];
        const idx = Math.max(0, Math.min(target.insertIndex, copy.length));
        copy.splice(idx, 0, newBlock);
        setCurrentList(copy);
        if (newBlock.type === 'REPEAT') {
          setSelectedLoopId(newBlock.id);
        }
        return;
      }

      // 3. Moving an existing top-level block
      if (source.kind === 'top') {
        if (target.zone === 'main-track') {
          let dest = target.insertIndex;
          if (source.fromIndex < dest) dest -= 1;
          dest = Math.max(0, Math.min(dest, currentList.length - 1));
          if (dest === source.fromIndex) return;

          soundEngine.playBlockSnap();
          const copy = [...currentList];
          const [moved] = copy.splice(source.fromIndex, 1);
          if (!moved) return;
          copy.splice(dest, 0, moved);
          setCurrentList(copy);
          return;
        }

        if (target.zone === 'loop-children') {
          if (
            source.block.type === 'REPEAT' ||
            source.blockId === target.loopId
          ) {
            return;
          }
          const movedBlock = currentList.find((b) => b.id === source.blockId);
          if (!movedBlock) return;

          soundEngine.playBlockSnap();
          const withoutSource = currentList.filter(
            (b) => b.id !== source.blockId
          );
          const updated = withoutSource.map((b) => {
            if (b.id !== target.loopId || b.type !== 'REPEAT') return b;
            const children = [...(b.children ?? [])];
            const idx = Math.max(
              0,
              Math.min(target.insertIndex, children.length)
            );
            children.splice(idx, 0, movedBlock);
            return { ...b, children };
          });
          setCurrentList(updated);
          return;
        }
      }

      // 4. Moving an existing block inside a REPEAT loop
      if (source.kind === 'loop-child') {
        const originLoop = currentList.find((b) => b.id === source.loopId);
        const movedChild = originLoop?.children?.find(
          (c) => c.id === source.blockId
        );
        if (!movedChild) return;

        if (target.zone === 'loop-children') {
          if (source.loopId === target.loopId) {
            // Reorder within the same loop
            const curChildren = originLoop?.children ?? [];
            let dest = target.insertIndex;
            if (source.fromChildIndex < dest) dest -= 1;
            dest = Math.max(0, Math.min(dest, curChildren.length - 1));
            if (dest === source.fromChildIndex) return;

            soundEngine.playBlockSnap();
            setCurrentList(
              currentList.map((b) => {
                if (b.id !== source.loopId) return b;
                const nextChildren = [...(b.children ?? [])];
                const [item] = nextChildren.splice(source.fromChildIndex, 1);
                if (!item) return b;
                nextChildren.splice(dest, 0, item);
                return { ...b, children: nextChildren };
              })
            );
            return;
          }

          // Move from loop A to loop B
          soundEngine.playBlockSnap();
          setCurrentList(
            currentList.map((b) => {
              if (b.id === source.loopId) {
                return {
                  ...b,
                  children: (b.children ?? []).filter(
                    (c) => c.id !== source.blockId
                  ),
                };
              }
              if (b.id === target.loopId && b.type === 'REPEAT') {
                const nextChildren = [...(b.children ?? [])];
                const idx = Math.max(
                  0,
                  Math.min(target.insertIndex, nextChildren.length)
                );
                nextChildren.splice(idx, 0, movedChild);
                return { ...b, children: nextChildren };
              }
              return b;
            })
          );
          return;
        }

        // Pull child out of loop into main track at exact insertion index
        if (target.zone === 'main-track') {
          soundEngine.playBlockSnap();
          const cleaned = currentList.map((b) =>
            b.id === source.loopId
              ? {
                  ...b,
                  children: (b.children ?? []).filter(
                    (c) => c.id !== source.blockId
                  ),
                }
              : b
          );
          const idx = Math.max(0, Math.min(target.insertIndex, cleaned.length));
          cleaned.splice(idx, 0, movedChild);
          setCurrentList(cleaned);
        }
      }
    },
    [
      isRunning,
      canAddMore,
      activeTab,
      selectedLoopId,
      currentList,
      setCurrentList,
    ]
  );

  const { activeDrag, holdingKey, startHold, shouldSuppressClick } =
    useBlockPointerDrag({
      disabled: isRunning,
      trackContainerRef,
      onCommitDrop: handleCommitDrop,
    });

  const isDraggingExisting = Boolean(
    activeDrag && activeDrag.source.kind !== 'palette'
  );
  const isOverTrash = activeDrag?.dropTarget?.zone === 'trash';
  const mainInsertIndex =
    activeDrag?.dropTarget?.zone === 'main-track'
      ? activeDrag.dropTarget.insertIndex
      : null;

  const draggedBlockMeta = activeDrag
    ? BLOCK_CATALOG[
        activeDrag.source.kind === 'palette'
          ? activeDrag.source.blockType
          : activeDrag.source.block.type
      ]
    : null;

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
                  แตะเพิ่ม หรือกดค้างลากวาง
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
                    emitTapFeedback(e, {
                      kind: 'hint',
                      badgeText: '3 ดาว',
                      haptic: 'snap',
                    });
                    onLoadTeacherSolution();
                    setShowTeacherSolutionInfo(true);
                  }}
                  aria-label="วางบล็อกเฉลย 3 ดาวสำหรับคุณครู"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] hover:bg-[#D1FAE5] disabled:opacity-45 transition-colors whitespace-nowrap"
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
                  setHintModalOpen(true);
                }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition-colors whitespace-nowrap ${
                  isHintUnlocked
                    ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] hover:bg-[#D1FAE5]'
                    : 'bg-[#FFF7E0] text-[#B45309] border-[#FDE68A] hover:bg-[#FEF0C7]'
                }`}
              >
                <Lightbulb className="w-3 h-3" />
                <span>{isHintUnlocked ? 'ดูคำใบ้' : 'คำใบ้'}</span>
              </button>
            </div>
          </div>

          {showTeacherSolutionInfo && isTeacher && program.length > 0 && (
            <div className="mx-2 mb-1.5 px-2 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] text-[#065F46] leading-snug flex items-start justify-between gap-1.5">
              <div className="min-w-0">
                <strong>โหลดเฉลยครูแล้ว:</strong>{' '}
                {fn1Program.length > 0
                  ? `Fn1: ${formatCodeBlocksThai(fn1Program)} | `
                  : ''}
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

          {/* Slideable Horizontal Icon Dock (Tap to add OR Long-Press to Drag & Drop) */}
          <div className="flex items-center gap-1.5 px-2 pb-1.5 overflow-x-auto scroll-touch flex-nowrap">
            {visiblePaletteBlocks.map((type) => {
              const meta = BLOCK_CATALOG[type];
              const isHolding = holdingKey === `palette:${type}`;
              return (
                <button
                  key={type}
                  type="button"
                  aria-label={meta.label}
                  title={`${meta.label} (แตะเพิ่ม หรือกดค้างเพื่อลากวาง)`}
                  onPointerDown={(e) => {
                    if (!isRunning && canAddMore) {
                      startHold(e, { kind: 'palette', blockType: type });
                    }
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={(e) => {
                    if (shouldSuppressClick()) {
                      e.preventDefault();
                      return;
                    }
                    addBlock(type, e);
                  }}
                  disabled={isRunning || !canAddMore}
                  className={`shrink-0 min-w-[48px] px-2 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 select-none transition-transform disabled:opacity-45 cursor-grab active:cursor-grabbing ${
                    isHolding ? 'scale-95 ring-2 ring-[#5658E5]/60' : 'active:scale-[0.94]'
                  }`}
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
                {activeTab === 'fn1'
                  ? 'กล่องบล็อกสำหรับฟังก์ชัน Fn1'
                  : 'กล่องบล็อกคำสั่ง'}
              </h3>
              <p className="text-[10px] text-slate-500 truncate">
                {selectedLoopId
                  ? 'กำลังเพิ่มเข้าลูป (แตะลูปอีกครั้งเพื่อออก หรือกดค้างลากวางได้)'
                  : activeTab === 'fn1'
                    ? 'แตะหรือกดค้างลากบล็อกลง Fn1 แล้วเรียกใช้ในหน้าหลัก'
                    : 'แตะเพื่อเพิ่ม หรือกดค้างที่บล็อกเพื่อลากวางแทรก/เข้าลูป'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isTeacher && onLoadTeacherSolution && (
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={(e) => {
                    soundEngine.playClick();
                    emitTapFeedback(e, {
                      kind: 'hint',
                      badgeText: '3 ดาว',
                      haptic: 'snap',
                    });
                    onLoadTeacherSolution();
                    setShowTeacherSolutionInfo(true);
                  }}
                  aria-label="วางบล็อกเฉลย 3 ดาวสำหรับคุณครู"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] hover:bg-[#D1FAE5] disabled:opacity-45 transition-colors whitespace-nowrap"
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
                  setHintModalOpen(true);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                  isHintUnlocked
                    ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0] hover:bg-[#D1FAE5]'
                    : 'bg-[#FFF7E0] text-[#B45309] border-[#FDE68A] hover:bg-[#FEF0C7]'
                }`}
              >
                <Lightbulb className="w-3 h-3" />
                <span>{isHintUnlocked ? 'ดูคำใบ้' : 'คำใบ้'}</span>
              </button>
            </div>
          </div>

          {showTeacherSolutionInfo && isTeacher && program.length > 0 && (
            <div className="mb-1.5 px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] text-[#065F46] leading-snug flex items-start justify-between gap-2">
              <div className="min-w-0">
                <strong>โหลดเฉลยครู (3 ดาว) แล้ว:</strong>{' '}
                {fn1Program.length > 0
                  ? `Fn1: ${formatCodeBlocksThai(fn1Program)} | `
                  : ''}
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

          {/* Compact Grid of Block Cards (Tap to add OR Long-Press to Drag & Drop) */}
          <div className="grid grid-cols-2 gap-1.5">
            {visiblePaletteBlocks.map((type) => {
              const meta = BLOCK_CATALOG[type];
              const isHolding = holdingKey === `palette:${type}`;
              return (
                <button
                  key={type}
                  type="button"
                  title={`${meta.label} (แตะเพื่อเพิ่ม หรือกดค้างเพื่อลากวาง)`}
                  onPointerDown={(e) => {
                    if (!isRunning && canAddMore) {
                      startHold(e, { kind: 'palette', blockType: type });
                    }
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={(e) => {
                    if (shouldSuppressClick()) {
                      e.preventDefault();
                      return;
                    }
                    addBlock(type, e);
                  }}
                  disabled={isRunning || !canAddMore}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl text-left text-[11px] font-semibold border select-none transition-transform disabled:opacity-50 min-h-[34px] cursor-grab active:cursor-grabbing ${
                    isHolding ? 'scale-[0.97] ring-2 ring-[#5658E5]/60' : 'active:scale-[0.98]'
                  }`}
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
        ref={trackContainerRef}
        data-drop-main-track="true"
        className={`flex-1 overflow-y-auto scroll-touch min-h-0 p-2 sm:p-3 space-y-1.5 transition-colors ${
          activeDrag?.dropTarget?.zone === 'main-track'
            ? 'bg-[#F5F7FF]'
            : 'bg-[#FCFDFE]'
        }`}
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
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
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
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                  activeTab === 'fn1'
                    ? 'bg-white text-[#4338CA] shadow-xs'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                <Workflow className="w-3 h-3" />
                <span>Fn1 ({countCodeBlocks(fn1Program)})</span>
                {isFn1Executing && (
                  <span className="text-[10px] font-bold text-[#5658E5]">· รัน</span>
                )}
              </button>
            </div>
          ) : (
            <span className="font-semibold text-slate-700">
              ลำดับคำสั่ง{' '}
              <span className="font-normal text-[10px] text-slate-400 hidden sm:inline">
                · กดค้างที่บล็อกเพื่อลากสลับหรือเข้าลูป
              </span>
            </span>
          )}

          <span className="font-mono-num tabular-nums whitespace-nowrap">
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
          <div
            className={`h-24 sm:h-28 rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center px-3 transition-colors ${
              mainInsertIndex !== null
                ? 'border-[#5658E5] bg-[#EEF2FF]/70 text-[#4338CA]'
                : 'border-[#D6E0F2] bg-white text-slate-400'
            }`}
          >
            <p className="text-xs font-semibold">
              {mainInsertIndex !== null
                ? 'ปล่อยนิ้วเพื่อวางบล็อกที่นี่'
                : activeTab === 'fn1'
                  ? 'ฟังก์ชัน Fn1 ยังว่างอยู่'
                  : 'ยังไม่มีบล็อกคำสั่ง'}
            </p>
            <p className="text-[10px] mt-0.5">
              {mainInsertIndex !== null
                ? 'ระบบจะแทรกบล็อกลงในพื้นที่เขียนโปรแกรมทันที'
                : activeTab === 'fn1'
                  ? 'แตะหรือกดค้างลากบล็อกมาวางใน Fn1 แล้วกลับไปแท็บ "หลัก" เพื่อเรียกใช้'
                  : 'แตะหรือกดค้างลากบล็อกคำสั่งด้านบนมาวางที่นี่'}
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {currentList.map((block, index) => {
              const meta = BLOCK_CATALOG[block.type];
              const isActive = activeBlockId === block.id;
              const isSelectedLoop = selectedLoopId === block.id;
              const isBeingDragged =
                activeDrag?.source.kind === 'top' &&
                activeDrag.source.blockId === block.id;
              const isHoldingBlock = holdingKey === `block:${block.id}`;

              const isLoopHovered =
                activeDrag?.dropTarget?.zone === 'loop-children' &&
                activeDrag.dropTarget.loopId === block.id;
              const loopInsertIdx =
                isLoopHovered && activeDrag?.dropTarget?.zone === 'loop-children'
                  ? activeDrag.dropTarget.insertIndex
                  : null;

              return (
                <React.Fragment key={block.id}>
                  {mainInsertIndex === index && <InsertionLine variant="main" />}

                  <motion.div
                    layout
                    data-top-block-index={index}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{
                      opacity: isBeingDragged ? 0.32 : 1,
                      y: 0,
                      scale: isHoldingBlock ? 0.985 : 1,
                    }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.14 }}
                    onPointerDown={(e) => {
                      if (!isRunning) {
                        startHold(e, {
                          kind: 'top',
                          blockId: block.id,
                          block,
                          fromIndex: index,
                        });
                      }
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`rounded-xl border p-1.5 select-none transition-shadow ${
                      !isRunning ? 'cursor-grab active:cursor-grabbing' : ''
                    } ${
                      isActive
                        ? 'ring-2 ring-[#5658E5] shadow-xs'
                        : isSelectedLoop
                          ? 'ring-2 ring-[#FB923C]'
                          : isHoldingBlock
                            ? 'ring-2 ring-[#5658E5]/60 shadow-sm'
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
                        {!isRunning && (
                          <GripVertical
                            className="w-3.5 h-3.5 opacity-45 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-mono-num tabular-nums text-[10px] font-bold opacity-70 w-3.5 text-center shrink-0">
                          {index + 1}
                        </span>
                        <span className="shrink-0">{meta.icon}</span>
                        <span className="text-xs font-bold truncate">
                          {meta.label}
                        </span>
                        {block.type === 'REPEAT' && (
                          <button
                            type="button"
                            data-no-drag="true"
                            onClick={(e) => cycleRepeatCount(block.id, e)}
                            disabled={isRunning}
                            className="px-1.5 py-0.5 rounded-md bg-white/90 border border-[#FDBA74] text-[11px] font-mono-num tabular-nums font-bold text-[#C2410C]"
                          >
                            {block.repeatCount ?? 2}x
                          </button>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        data-no-drag="true"
                      >
                        {block.type === 'REPEAT' && (
                          <button
                            type="button"
                            data-no-drag="true"
                            onClick={(e) => {
                              soundEngine.playClick();
                              emitTapFeedback(e, {
                                kind: 'repeat',
                                haptic: 'tap',
                              });
                              setSelectedLoopId(isSelectedLoop ? null : block.id);
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${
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
                          data-no-drag="true"
                          onClick={(e) => moveBlock(index, -1, e)}
                          disabled={isRunning || index === 0}
                          aria-label={`เลื่อนบล็อกที่ ${index + 1} ขึ้น`}
                          className="w-6 h-6 rounded bg-white/75 hover:bg-white flex items-center justify-center disabled:opacity-30"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-no-drag="true"
                          onClick={(e) => moveBlock(index, 1, e)}
                          disabled={isRunning || index === currentList.length - 1}
                          aria-label={`เลื่อนบล็อกที่ ${index + 1} ลง`}
                          className="w-6 h-6 rounded bg-white/75 hover:bg-white flex items-center justify-center disabled:opacity-30"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-no-drag="true"
                          onClick={(e) => removeTopBlock(block.id, e)}
                          disabled={isRunning}
                          aria-label={`ลบบล็อก ${meta.label}`}
                          className="w-6 h-6 rounded bg-white/75 hover:bg-rose-100 text-rose-600 flex items-center justify-center"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Nested Children Drop Zone for REPEAT Loop */}
                    {block.type === 'REPEAT' && (
                      <div
                        data-drop-loop-id={block.id}
                        className={`mt-1.5 ml-3 pl-2 py-1.5 pr-1.5 rounded-lg border border-dashed space-y-1 transition-colors ${
                          isLoopHovered
                            ? 'bg-[#FFF7ED] border-[#EA580C] ring-2 ring-[#FB923C]/50'
                            : 'bg-white/80 border-[#FDBA74]'
                        }`}
                      >
                        {(block.children ?? []).length === 0 ? (
                          <p className="text-[10px] text-amber-800/80 py-0.5">
                            {isLoopHovered
                              ? 'ปล่อยเพื่อใส่คำสั่งนี้ลงในลูป'
                              : 'กดค้างลากบล็อกมาวางในลูป หรือแตะ "+ ใส่ลูป"'}
                          </p>
                        ) : (
                          <>
                            {(block.children ?? []).map((child, childIdx) => {
                              const cMeta = BLOCK_CATALOG[child.type];
                              const isChildActive = activeBlockId === child.id;
                              const isChildDragged =
                                activeDrag?.source.kind === 'loop-child' &&
                                activeDrag.source.blockId === child.id;
                              const isChildHolding =
                                holdingKey === `block:${child.id}`;

                              return (
                                <React.Fragment key={child.id}>
                                  {loopInsertIdx === childIdx && (
                                    <InsertionLine variant="loop" />
                                  )}
                                  <div
                                    data-loop-child-of={block.id}
                                    onPointerDown={(e) => {
                                      e.stopPropagation();
                                      if (!isRunning) {
                                        startHold(e, {
                                          kind: 'loop-child',
                                          loopId: block.id,
                                          blockId: child.id,
                                          block: child,
                                          fromChildIndex: childIdx,
                                        });
                                      }
                                    }}
                                    onContextMenu={(e) => e.preventDefault()}
                                    className={`flex items-center justify-between gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold select-none transition-all ${
                                      !isRunning
                                        ? 'cursor-grab active:cursor-grabbing'
                                        : ''
                                    } ${
                                      isChildDragged ? 'opacity-30' : ''
                                    } ${
                                      isChildActive
                                        ? 'ring-2 ring-[#5658E5]'
                                        : isChildHolding
                                          ? 'ring-2 ring-[#EA580C]/60 scale-[0.98]'
                                          : ''
                                    }`}
                                    style={{
                                      backgroundColor: cMeta.bg,
                                      borderColor: cMeta.border,
                                      color: cMeta.text,
                                    }}
                                  >
                                    <span className="flex items-center gap-1 truncate">
                                      {!isRunning && (
                                        <GripVertical
                                          className="w-3 h-3 opacity-45 shrink-0"
                                          aria-hidden="true"
                                        />
                                      )}
                                      {cMeta.icon}
                                      <span className="truncate">
                                        {cMeta.label}
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      data-no-drag="true"
                                      onClick={(e) =>
                                        removeChildBlock(block.id, child.id, e)
                                      }
                                      disabled={isRunning}
                                      aria-label={`ลบคำสั่งย่อย ${cMeta.label}`}
                                      className="w-5 h-5 rounded bg-white/80 hover:bg-rose-100 text-rose-600 flex items-center justify-center shrink-0"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                </React.Fragment>
                              );
                            })}
                            {loopInsertIdx === (block.children ?? []).length && (
                              <InsertionLine variant="loop" />
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </motion.div>
                </React.Fragment>
              );
            })}
            {mainInsertIndex === currentList.length && (
              <InsertionLine variant="main" />
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Bottom Action Bar: Transforms into Contextual Drop-to-Trash Zone while dragging an existing block */}
      {isDraggingExisting ? (
        <div
          data-drop-trash="true"
          className={`p-1.5 sm:p-2 border-t flex items-center justify-center gap-2 shrink-0 min-h-[42px] sm:min-h-[48px] transition-colors ${
            isOverTrash
              ? 'bg-[#FFE4E6] border-[#F43F5E] text-[#BE123C]'
              : 'bg-[#FFF1F2] border-[#FECDD3] text-[#E11D48]'
          }`}
        >
          <Trash2 className="w-4 h-4 shrink-0" />
          <span className="text-xs font-bold whitespace-nowrap">
            {isOverTrash ? 'ปล่อยนิ้วเพื่อลบบล็อกนี้' : 'ลากมาวางที่นี่เพื่อลบบล็อก'}
          </span>
        </div>
      ) : (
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
            className="inline-flex items-center justify-center gap-1 px-2 py-1 sm:py-1.5 rounded-lg bg-[#F1F5FD] hover:bg-[#E4ECFA] text-slate-700 font-semibold text-xs min-h-[32px] sm:min-h-[36px] shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            รีเซ็ต
          </button>

          <button
            type="button"
            onClick={(e) => {
              soundEngine.playClick();
              emitTapFeedback(e, {
                kind: 'delete',
                badgeText: 'ล้าง',
                haptic: 'remove',
              });
              setSelectedLoopId(null);
              onChangeProgram([]);
              onChangeFn1Program([]);
              onReset();
            }}
            disabled={
              isRunning || (program.length === 0 && fn1Program.length === 0)
            }
            aria-label="ล้างบล็อกทั้งหมด"
            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#FFF0F3] hover:bg-[#FFE0E7] text-rose-600 disabled:opacity-40 min-h-[32px] min-w-[32px] shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Floating Lifted Ghost Card Portal (Compositor-Only Transform, Offset Above Touch Finger) */}
      {activeDrag && draggedBlockMeta && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed top-0 left-0 z-[70] pointer-events-none select-none"
              style={{
                transform: `translate3d(${activeDrag.pointerX}px, ${
                  activeDrag.pointerY -
                  (activeDrag.pointerType === 'touch' ? 42 : 16)
                }px, 0) translate(-50%, -50%) rotate(-1.5deg) scale(1.04)`,
              }}
            >
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 shadow-lg text-xs font-bold whitespace-nowrap ${
                  isOverTrash ? 'ring-2 ring-[#F43F5E]' : 'ring-2 ring-[#5658E5]/50'
                }`}
                style={{
                  backgroundColor: isOverTrash ? '#FFF1F2' : draggedBlockMeta.bg,
                  borderColor: isOverTrash ? '#F43F5E' : draggedBlockMeta.border,
                  color: isOverTrash ? '#BE123C' : draggedBlockMeta.text,
                }}
              >
                <GripVertical className="w-3.5 h-3.5 opacity-60 shrink-0" />
                <span className="shrink-0">{draggedBlockMeta.icon}</span>
                <span>{draggedBlockMeta.label}</span>
                {activeDrag.source.kind === 'top' &&
                  activeDrag.source.block.type === 'REPEAT' && (
                    <span className="px-1.5 py-0.5 rounded bg-white/90 text-[10px] font-mono-num font-bold text-[#C2410C]">
                      {activeDrag.source.block.repeatCount ?? 2}x
                    </span>
                  )}
              </div>
            </div>,
            document.body
          )
        : null}

      {/* Rewarded Hint Ad Modal (Countdown + Pluggable AdSlot + Unlocked Hint Reveal) */}
      <RewardedHintAdModal
        isOpen={hintModalOpen}
        stageNumber={stageNumber}
        stageKey={stageHintKey}
        hintText={hintText}
        isTeacher={isTeacher}
        isAlreadyUnlocked={isHintUnlocked}
        countdownSeconds={5}
        onUnlocked={handleUnlockHint}
        onClose={() => setHintModalOpen(false)}
      />
    </div>
  );
};
