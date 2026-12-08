import React from 'react';
import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import {
  AlertTriangle,
  Compass,
  Flag,
  Gem,
  HelpCircle,
  KeyRound,
  Lock,
  LockOpen,
  MapPin,
  Maximize2,
  Minus,
  Orbit,
  Plus,
  X,
  Zap,
} from 'lucide-react';
import type {
  Direction,
  RobotCosmetics,
  StageDefinition,
  TileType,
} from '../../types/game.ts';
import { RobotSprite } from './RobotSprite.tsx';
import { soundEngine } from '../../game/sound.ts';
import { emitTapFeedback } from '../common/TapFeedbackLayer.tsx';

const RobotDiorama3D = React.lazy(() =>
  import('./RobotDiorama3D.tsx').then((m) => ({ default: m.RobotDiorama3D }))
);

interface GameBoardProps {
  stage: StageDefinition;
  robotRow: number;
  robotCol: number;
  robotDir: Direction;
  robotConfig: RobotCosmetics;
  collectedCrystals: string[];
  switchesPressed: string[];
  doorsOpened: boolean;
  unlockedQuizGates: string[];
  statusEvent?: string;
  liveMessage: string;
  onRun?: () => void;
  onReset?: () => void;
  isRunning?: boolean;
}

const WORLD_TILE_TINTS: Record<
  number,
  { floor: string; floorBorder: string; wall: string; wallBorder: string }
> = {
  1: { floor: '#F4FAF7', floorBorder: '#A7D9C3', wall: '#C2E5D6', wallBorder: '#78B89C' },
  2: { floor: '#F1F7FF', floorBorder: '#A9CEF8', wall: '#BED9FA', wallBorder: '#6EA0E8' },
  3: { floor: '#F7F4FF', floorBorder: '#C8BBF5', wall: '#D1C2F7', wallBorder: '#937BE0' },
  4: { floor: '#FFF7F0', floorBorder: '#F5C498', wall: '#F8CFAB', wallBorder: '#DF8E49' },
  5: { floor: '#FFF2F6', floorBorder: '#F8B4C9', wall: '#F7BFD0', wallBorder: '#DC7193' },
};

const DIR_COMPASS_META: Record<Direction, { label: string; arrow: string; badgeCls: string }> = {
  N: { label: 'ทิศเหนือ', arrow: '⬆', badgeCls: 'text-[#4338CA] bg-[#EEF2FF] border-[#C7D2FE]' },
  E: { label: 'ทิศตะวันออก', arrow: '➡', badgeCls: 'text-[#0369A1] bg-[#F0F9FF] border-[#BAE6FD]' },
  S: { label: 'ทิศใต้', arrow: '⬇', badgeCls: 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]' },
  W: { label: 'ทิศตะวันตก', arrow: '⬅', badgeCls: 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]' },
};

export const GameBoard: React.FC<GameBoardProps> = ({
  stage,
  robotRow,
  robotCol,
  robotDir,
  robotConfig,
  collectedCrystals,
  switchesPressed,
  doorsOpened,
  unlockedQuizGates,
  statusEvent,
  liveMessage,
  onRun,
  onReset,
  isRunning = false,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = React.useState<{ width: number; height: number }>({
    width: 360,
    height: 220,
  });

  // Switchable 2D (crisp classic grid) ↔ 3D/4D (Three.js PBR Interactive Diorama)
  const [is3DMode, setIs3DMode] = React.useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('robot_view_mode_3d');
      return saved !== null ? saved === 'true' : false;
    } catch {
      return false;
    }
  });
  const [isCinemaExpanded, setIsCinemaExpanded] = React.useState<boolean>(false);

  // Close fullscreen 4D Cinema Mode on Escape key
  React.useEffect(() => {
    if (!isCinemaExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsCinemaExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isCinemaExpanded]);

  // Touch and Gesture Interaction State (2D mode)
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const [zoom, setZoom] = React.useState<number>(1);
  const [isZoomExpanded, setIsZoomExpanded] = React.useState<boolean>(false);

  // Auto-collapse zoom controls after 5 seconds of inactivity so it never blocks the board
  React.useEffect(() => {
    if (!isZoomExpanded) return;
    const timer = setTimeout(() => setIsZoomExpanded(false), 5000);
    return () => clearTimeout(timer);
  }, [isZoomExpanded, zoom]);

  // Subtle 2.5D Parallax Tilt with finger drag (calm & stable)
  const dynamicRotateY = useTransform(panX, [-140, 140], [-4, 4]);
  const dynamicRotateX = useTransform(panY, [-120, 120], [15, 9]);

  const currentRotateX = is3DMode ? dynamicRotateX : 0;
  const currentRotateY = is3DMode ? dynamicRotateY : 0;

  // Track 2D container dimensions to fit board with zero clipping
  React.useEffect(() => {
    if (is3DMode) return;
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [is3DMode]);

  // Reset pan and zoom when stage changes
  React.useEffect(() => {
    panX.set(0);
    panY.set(0);
    setZoom(1);
  }, [stage.stageNumber, panX, panY]);

  const resetView = (e?: React.MouseEvent<HTMLElement>) => {
    soundEngine.playClick();
    emitTapFeedback(e, { kind: 'center', haptic: 'tap' });
    animate(panX, 0, { type: 'spring', stiffness: 320, damping: 26 });
    animate(panY, 0, { type: 'spring', stiffness: 320, damping: 26 });
    setZoom(1);
  };

  const handleZoomIn = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const next = Math.min(1.4, Number((zoom + 0.15).toFixed(2)));
    soundEngine.playClick();
    emitTapFeedback(e, { kind: 'zoom_in', badgeText: `${Math.round(next * 100)}%`, haptic: 'tap' });
    setZoom(next);
  };

  const handleZoomOut = (e?: React.MouseEvent<HTMLButtonElement>) => {
    const next = Math.max(0.75, Number((zoom - 0.15).toFixed(2)));
    soundEngine.playClick();
    emitTapFeedback(e, { kind: 'zoom_out', badgeText: `${Math.round(next * 100)}%`, haptic: 'tap' });
    setZoom(next);
  };

  const toggle3DMode = (e?: React.MouseEvent<HTMLButtonElement>) => {
    soundEngine.playClick();
    setIs3DMode((prev) => {
      const next = !prev;
      if (!next) setIsCinemaExpanded(false);
      emitTapFeedback(e, { kind: 'mode_3d', badgeText: next ? '4D' : '2D', haptic: 'snap' });
      try {
        localStorage.setItem('robot_view_mode_3d', String(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  };

  // Calculate pixel-exact board dimensions that fit 100% inside container viewport
  const boardDimensions = React.useMemo(() => {
    const pad = 12;
    const availW = Math.max(120, containerSize.width - pad);
    const availH = Math.max(120, containerSize.height - pad);
    const maxW = stage.cols <= 6 ? 420 : stage.cols <= 7 ? 460 : 500;
    const ratio = stage.cols / stage.rows;

    let w = availW;
    let h = availW / ratio;

    if (h > availH) {
      h = availH;
      w = availH * ratio;
    }

    if (w > maxW) {
      w = maxW;
      h = maxW / ratio;
    }

    return { width: Math.round(w), height: Math.round(h) };
  }, [containerSize, stage.cols, stage.rows]);

  const palette = WORLD_TILE_TINTS[stage.worldId] ?? WORLD_TILE_TINTS[1];
  const collectedSet = new Set(collectedCrystals);
  const switchSet = new Set(switchesPressed);
  const quizUnlockedSet = new Set(unlockedQuizGates);
  const dirMeta = DIR_COMPASS_META[robotDir];

  // Calculate forward target step position in front of the robot
  const targetTilePos = React.useMemo(() => {
    const deltas: Record<Direction, [number, number]> = {
      N: [-1, 0],
      E: [0, 1],
      S: [1, 0],
      W: [0, -1],
    };
    const [dr, dc] = deltas[robotDir];
    const tr = robotRow + dr;
    const tc = robotCol + dc;
    const inBounds = tr >= 0 && tr < stage.rows && tc >= 0 && tc < stage.cols;
    const tileType = inBounds ? stage.grid[tr]?.[tc] : null;
    return { r: tr, c: tc, inBounds, tileType };
  }, [robotRow, robotCol, robotDir, stage.rows, stage.cols, stage.grid]);

  const renderTileInner = (tile: TileType, r: number, c: number) => {
    const key = `${r},${c}`;
    const isTarget = targetTilePos.inBounds && targetTilePos.r === r && targetTilePos.c === c;

    let content: React.ReactNode = null;

    if (tile === 'wall') {
      content = (
        <div
          className="w-full h-full rounded-md flex flex-col items-center justify-center p-1 transition-transform"
          style={{
            backgroundColor: palette.wall,
            border: `1.5px solid ${palette.wallBorder}`,
            boxShadow: is3DMode
              ? `0 3px 0 ${palette.wallBorder}, 0 4px 6px rgba(15,23,42,0.1)`
              : 'inset 0 1px 2px rgba(255,255,255,0.7)',
            transform: is3DMode ? 'translateY(-2px)' : 'none',
          }}
        >
          <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded border border-black/10 bg-white/40 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-500/30" />
          </div>
        </div>
      );
    } else if (tile === 'pit') {
      content = (
        <div
          title="หลุมพราง (ใช้บล็อกกระโดดข้าม)"
          className="w-full h-full rounded-md bg-slate-800 border border-slate-700 flex flex-col items-center justify-center gap-0.5 overflow-hidden"
          style={{
            boxShadow: 'inset 0 3px 6px rgba(0,0,0,0.7)',
          }}
        >
          <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400 shrink-0" />
          <span className="hidden md:block text-[8px] font-bold text-rose-300 leading-none whitespace-nowrap">
            หลุม
          </span>
        </div>
      );
    } else if (tile === 'goal') {
      content = (
        <div
          title="เส้นชัย"
          className="w-full h-full rounded-md bg-[#FEF3C7] border-2 border-[#F59E0B] flex flex-col items-center justify-center gap-0.5 overflow-hidden"
          style={{
            boxShadow: is3DMode
              ? '0 3px 0 #D97706, 0 5px 8px rgba(217,119,6,0.18)'
              : 'inset 0 1px 2px rgba(255,255,255,0.8)',
            transform: is3DMode ? 'translateY(-2px)' : 'none',
          }}
        >
          <Flag className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-[#D97706] fill-[#FBBF24] shrink-0" />
          <span className="hidden md:block text-[8px] font-bold text-[#92400E] leading-none whitespace-nowrap">
            เส้นชัย
          </span>
        </div>
      );
    } else if (tile === 'crystal' && !collectedSet.has(key)) {
      content = (
        <div title="คริสตัลพลังงาน" className="relative w-full h-full flex items-center justify-center">
          <motion.div
            animate={{ y: [0, -3, 0] }}
            transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
            className="w-full h-full rounded-md bg-[#E0F2FE] border border-[#7DD3FC] flex items-center justify-center shadow-xs overflow-hidden"
          >
            <Gem className="w-4 h-4 sm:w-5 sm:h-5 text-[#0284C7] fill-[#7DD3FC] shrink-0" />
          </motion.div>
        </div>
      );
    } else if (tile === 'quiz_gate') {
      const unlocked = quizUnlockedSet.has(key);
      content = (
        <div
          title={unlocked ? 'ประตูคำถามปลดล็อกแล้ว' : 'ประตูคำถามตรรกะ'}
          className={`w-full h-full rounded-md border flex flex-col items-center justify-center gap-0.5 overflow-hidden ${
            unlocked
              ? 'bg-[#DCFCE7] border-[#4ADE80] text-[#15803D]'
              : 'bg-[#EDE9FE] border-[#7C3AED] text-[#5B21B6]'
          }`}
          style={{
            transform: is3DMode && !unlocked ? 'translateY(-2px)' : undefined,
          }}
        >
          {unlocked ? (
            <LockOpen className="w-4 h-4 shrink-0" />
          ) : (
            <>
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span className="hidden md:block text-[8px] font-bold leading-none whitespace-nowrap">
                คำถาม
              </span>
            </>
          )}
        </div>
      );
    } else if (tile === 'switch') {
      const pressed = switchSet.has(key);
      content = (
        <div
          title={pressed ? 'สวิตช์ทำงานแล้ว' : 'สวิตช์เปิดประตูกล'}
          className={`w-full h-full rounded-md border flex flex-col items-center justify-center gap-0.5 overflow-hidden ${
            pressed
              ? 'bg-[#D1FAE5] border-[#10B981] text-[#047857]'
              : 'bg-[#FFEDD5] border-[#FB923C] text-[#C2410C]'
          }`}
        >
          <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="hidden md:block text-[8px] font-bold leading-none whitespace-nowrap">
            {pressed ? 'เปิด' : 'สวิตช์'}
          </span>
        </div>
      );
    } else if (tile === 'door') {
      content = (
        <div
          title={doorsOpened ? 'ประตูกลเปิดแล้ว' : 'ประตูกลล็อกอยู่'}
          className={`w-full h-full rounded-md border flex flex-col items-center justify-center gap-0.5 overflow-hidden ${
            doorsOpened
              ? 'bg-[#ECFDF5] border-dashed border-[#34D399] text-[#059669]'
              : 'bg-[#FFE4E6] border-[#F43F5E] text-[#BE123C]'
          }`}
        >
          {doorsOpened ? (
            <KeyRound className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          ) : (
            <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          )}
          <span className="hidden md:block text-[8px] font-bold leading-none whitespace-nowrap">
            {doorsOpened ? 'เปิด' : 'ประตู'}
          </span>
        </div>
      );
    } else if (tile === 'portal_a' || tile === 'portal_b') {
      const isA = tile === 'portal_a';
      content = (
        <div
          title={isA ? 'ประตูมิติวาร์ป A' : 'ประตูมิติวาร์ป B'}
          className={`w-full h-full rounded-md border flex flex-col items-center justify-center gap-0.5 overflow-hidden ${
            isA
              ? 'bg-[#E0F2FE] border-[#38BDF8] text-[#0369A1]'
              : 'bg-[#F3E8FF] border-[#C084FC] text-[#7E22CE]'
          }`}
        >
          <Orbit className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="hidden md:block text-[8px] font-bold leading-none whitespace-nowrap">
            {isA ? 'วาร์ป A' : 'วาร์ป B'}
          </span>
        </div>
      );
    } else if (tile === 'start') {
      const robotHere = robotRow === r && robotCol === c;
      content = (
        <div
          title="จุดเริ่มต้น"
          className="w-full h-full rounded-md bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center overflow-hidden"
        >
          {!robotHere && (
            <MapPin className="w-3.5 h-3.5 text-[#047857] opacity-75 shrink-0" />
          )}
        </div>
      );
    }

    return (
      <div className="relative w-full h-full flex items-center justify-center">
        {content}

        {/* Crisp Non-Intrusive Target Beacon (leaves underlying tile visible) */}
        {isTarget && (
          <div
            className={`absolute inset-0 pointer-events-none rounded-md border-2 border-dashed z-10 flex items-center justify-center ${
              tile === 'wall'
                ? 'border-rose-500 bg-rose-500/15 text-rose-600'
                : tile === 'pit'
                  ? 'border-amber-500 bg-amber-500/20 text-amber-700'
                  : 'border-[#5658E5] bg-[#5658E5]/10 text-[#5658E5]'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white/95 shadow-xs flex items-center justify-center text-[10px] font-black animate-pulse">
              {tile === 'wall' ? '✕' : tile === 'pit' ? '!' : dirMeta.arrow}
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      data-testid="robot-game-board"
      className={
        isCinemaExpanded && is3DMode
          ? 'fixed inset-0 z-50 flex flex-col bg-white overflow-hidden'
          : 'flex flex-col h-full bg-white rounded-2xl border border-[#E2E8F5] shadow-sm overflow-hidden'
      }
    >
      {/* Compact Stage Header inside Board Frame */}
      <div className="px-2 sm:px-3 py-1 border-b border-[#EEF2FA] bg-[#FAFBFD] flex items-center justify-between gap-1 shrink-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-x-1.5 text-[9px] sm:text-[11px] font-medium text-slate-500 truncate">
            <span className="truncate">{stage.worldName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#5658E5] shrink-0">ระดับ {stage.gradeTag}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num shrink-0">เป้า ≤ {stage.parBlocks}</span>
          </div>
          <h2 className="text-xs sm:text-sm font-bold text-slate-800 truncate leading-tight">
            {stage.isDaily ? stage.title : `ด่าน ${stage.stageNumber}: ${stage.title}`}
          </h2>
        </div>

        {/* Direction HUD Indicator & 2D / 4D View Mode Toggle */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Compass Indicator */}
          <div
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded-lg border text-[10px] sm:text-xs font-semibold ${dirMeta.badgeCls}`}
            title={`หุ่นยนต์กำลังหันไปทาง ${dirMeta.label}`}
          >
            <Compass className="w-3 h-3" />
            <span className="font-black">{dirMeta.arrow}</span>
            <span className="hidden xs:inline">{dirMeta.label}</span>
          </div>

          {/* 2D / 3D-4D Mode Toggle Button */}
          <button
            type="button"
            onClick={(e) => toggle3DMode(e)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] sm:text-xs font-bold transition-all whitespace-nowrap ${
              is3DMode
                ? 'bg-[#5658E5] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
            title="สลับมุมมอง 2D มุมบนชัดเจน / 4D ไดโอรามาหมุนซูม 360° พร้อมคัทซีน"
          >
            <span>{is3DMode ? '◈ 4D' : '⊞ 2D'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Viewport: True Three.js 3D/4D Diorama OR Classic 2D Draggable Grid */}
      {is3DMode ? (
        <div className="flex-1 relative min-h-0 overflow-hidden bg-[#EEF6FF]">
          <React.Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center bg-[#EEF6FF] text-xs font-semibold text-slate-600">
                กำลังเตรียมฉากไดโอรามา 4D...
              </div>
            }
          >
            <RobotDiorama3D
              stage={stage}
              robotRow={robotRow}
              robotCol={robotCol}
              robotDir={robotDir}
              robotConfig={robotConfig}
              collectedCrystals={collectedCrystals}
              switchesPressed={switchesPressed}
              doorsOpened={doorsOpened}
              unlockedQuizGates={unlockedQuizGates}
              statusEvent={statusEvent}
              isCinemaExpanded={isCinemaExpanded}
              onToggleCinemaExpanded={() => setIsCinemaExpanded((prev) => !prev)}
              onFallbackTo2D={() => {
                setIs3DMode(false);
                setIsCinemaExpanded(false);
              }}
              onRun={onRun}
              onReset={onReset}
              isRunning={isRunning}
            />
          </React.Suspense>
        </div>
      ) : (
      <div
        ref={containerRef}
        className="flex-1 relative flex items-center justify-center p-1.5 sm:p-2 bg-[#FAFBFD] overflow-hidden min-h-0 touch-none select-none"
      >
        {/* Collapsible Mini Controls (Collapsed by default so it never blocks the board) */}
        <div className="absolute bottom-1.5 left-1.5 z-30">
          {!isZoomExpanded ? (
            <button
              type="button"
              onClick={(e) => {
                soundEngine.playClick();
                emitTapFeedback(e, { kind: 'center', haptic: 'tap' });
                setIsZoomExpanded(true);
              }}
              className="w-5 h-5 rounded bg-white/70 hover:bg-white text-slate-500 hover:text-slate-800 flex items-center justify-center border border-[#E2E8F5] shadow-2xs transition-colors backdrop-blur-xs"
              title="เปิดเครื่องมือย่อ/ขยายมุมมอง"
              aria-label="Open zoom controls"
            >
              <Maximize2 className="w-2.5 h-2.5" />
            </button>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex items-center gap-0.5 bg-white/95 backdrop-blur-xs p-0.5 rounded-lg border border-[#E2E8F5] shadow-sm"
            >
              <button
                type="button"
                onClick={(e) => handleZoomOut(e)}
                className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold transition-colors"
                title="ซูมออก (-)"
                aria-label="Zoom out"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-mono-num text-[9px] text-slate-600 px-1 select-none">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={(e) => handleZoomIn(e)}
                className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold transition-colors"
                title="ซูมเข้า (+)"
                aria-label="Zoom in"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => resetView(e)}
                className="w-5 h-5 rounded bg-[#F2EFFF] hover:bg-[#E6E0FF] text-[#5658E5] flex items-center justify-center text-xs font-bold transition-colors"
                title="จัดกึ่งกลางมุมมอง"
                aria-label="Reset view"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  soundEngine.playClick();
                  emitTapFeedback(e, { kind: 'tap', haptic: 'tap' });
                  setIsZoomExpanded(false);
                }}
                className="w-5 h-5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center transition-colors ml-0.5"
                title="ย่อเก็บเครื่องมือ"
                aria-label="Collapse zoom controls"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          )}
        </div>

        {/* Crisp Draggable Board Grid */}
        <motion.div
          drag
          dragConstraints={{ left: -140, right: 140, top: -100, bottom: 100 }}
          dragElastic={0.2}
          dragMomentum={false}
          onDoubleClick={(e) => resetView(e)}
          style={{
            x: panX,
            y: panY,
            scale: zoom,
            rotateX: currentRotateX,
            rotateY: currentRotateY,
            transformStyle: is3DMode ? 'preserve-3d' : 'flat',
            width: boardDimensions.width,
            height: boardDimensions.height,
            gridTemplateColumns: `repeat(${stage.cols}, minmax(0, 1fr))`,
            boxShadow: is3DMode
              ? '0 6px 0 #CBD5E1, 0 10px 18px rgba(15,23,42,0.1)'
              : '0 1px 4px rgba(15,23,42,0.06)',
            cursor: 'grab',
          }}
          whileDrag={{ cursor: 'grabbing' }}
          className="board-grid-shell relative grid rounded-xl bg-white border border-[#CBD5E1] select-none transition-shadow duration-200"
        >
          {stage.grid.map((rowTiles, r) =>
            rowTiles.map((tile, c) => (
              <div
                key={`${r}-${c}`}
                data-tile={tile}
                className="relative aspect-square rounded-md border flex items-center justify-center min-w-0 min-h-0 transition-colors"
                style={{
                  backgroundColor: palette.floor,
                  borderColor: palette.floorBorder,
                }}
              >
                {renderTileInner(tile, r, c)}
              </div>
            ))
          )}

          {/* Smooth Animated Robot Overlay with 2.5D Billboard Alignment */}
          <motion.div
            animate={{
              x: `calc(${robotCol} * (100% + var(--tile-gap)))`,
              y: `calc(${robotRow} * (100% + var(--tile-gap)))`,
              scale:
                statusEvent === 'bump_wall'
                  ? [1, 0.86, 1.08, 1]
                  : statusEvent === 'goal'
                    ? [1, 1.18, 0.95, 1.05, 1]
                    : statusEvent === 'jump'
                      ? [1, 1.16, 1]
                      : 1,
            }}
            transition={{
              x: { type: 'spring', stiffness: 360, damping: 28 },
              y: { type: 'spring', stiffness: 360, damping: 28 },
              scale: { duration: 0.32, ease: 'easeOut' },
            }}
            className="pointer-events-none absolute z-20 flex items-center justify-center aspect-square"
            style={{
              top: 'var(--board-pad)',
              left: 'var(--board-pad)',
              width: `calc((100% - (2 * var(--board-pad)) - (${stage.cols - 1} * var(--tile-gap))) / ${stage.cols})`,
            }}
          >
            <RobotSprite
              config={robotConfig}
              direction={robotDir}
              size={stage.cols <= 6 ? 48 : 38}
              className="w-[90%] h-[90%] max-w-[90%] max-h-[90%]"
              is3D={is3DMode}
              showDirectionBadge
            />
          </motion.div>
        </motion.div>
      </div>
      )}

      {/* Bottom Status & Direction Bar */}
      <div className="px-2 sm:px-3 py-0.5 border-t border-[#EEF2FA] bg-white flex items-center justify-between gap-1 text-[9px] sm:text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-x-1.5 truncate">
          <span className="text-[#5658E5] font-medium truncate">
            {liveMessage || stage.subtitle}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0 font-mono-num text-slate-600">
          <span>พิกัด ({robotCol + 1}, {robotRow + 1})</span>
          <span aria-hidden="true">·</span>
          <span>{dirMeta.label} {dirMeta.arrow}</span>
        </div>
      </div>
    </div>
  );
};
