import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUp,
  Check,
  Compass,
  CornerUpLeft,
  CornerUpRight,
  FastForward,
  Gem,
  GitBranch,
  Lightbulb,
  Map as MapIcon,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
  Volume2,
  VolumeX,
  Workflow,
  X,
} from 'lucide-react';
import { triggerHaptic, type HapticPattern } from '../../utils/haptics.ts';

export type TapFeedbackKind =
  | 'tap'
  | 'move'
  | 'turn_left'
  | 'turn_right'
  | 'collect'
  | 'repeat'
  | 'jump'
  | 'if_wall'
  | 'call_fn1'
  | 'if_crystal'
  | 'if_pit'
  | 'run'
  | 'reset'
  | 'delete'
  | 'hint'
  | 'zoom_in'
  | 'zoom_out'
  | 'center'
  | 'mode_3d'
  | 'sound_on'
  | 'sound_off'
  | 'pause'
  | 'map'
  | 'profile'
  | 'tab';

export interface TapFeedbackOptions {
  kind?: TapFeedbackKind;
  badgeText?: string;
  color?: string;
  bg?: string;
  haptic?: HapticPattern | false;
}

interface TapBurst {
  id: number;
  x: number;
  y: number;
  kind: TapFeedbackKind;
  badgeText?: string;
  color: string;
  bg: string;
}

const KIND_STYLE: Record<TapFeedbackKind, { color: string; bg: string }> = {
  tap: { color: '#5658E5', bg: '#EEF0FF' },
  move: { color: '#1D4ED8', bg: '#E8F4FF' },
  turn_left: { color: '#6D28D9', bg: '#F3EEFF' },
  turn_right: { color: '#6D28D9', bg: '#F3EEFF' },
  collect: { color: '#047857', bg: '#E7FAF2' },
  repeat: { color: '#C2410C', bg: '#FFF4E6' },
  jump: { color: '#BE185D', bg: '#FFF0F5' },
  if_wall: { color: '#A16207', bg: '#FEF9C3' },
  call_fn1: { color: '#4338CA', bg: '#EEF2FF' },
  if_crystal: { color: '#0F766E', bg: '#E6FFFA' },
  if_pit: { color: '#9D174D', bg: '#FCE7F3' },
  run: { color: '#4338CA', bg: '#EEF2FF' },
  reset: { color: '#475569', bg: '#F1F5FD' },
  delete: { color: '#E11D48', bg: '#FFF0F3' },
  hint: { color: '#B45309', bg: '#FFF7E0' },
  zoom_in: { color: '#475569', bg: '#F1F5F9' },
  zoom_out: { color: '#475569', bg: '#F1F5F9' },
  center: { color: '#5658E5', bg: '#F2EFFF' },
  mode_3d: { color: '#5658E5', bg: '#EEF0FF' },
  sound_on: { color: '#047857', bg: '#E7FAF2' },
  sound_off: { color: '#64748B', bg: '#F1F5F9' },
  pause: { color: '#475569', bg: '#F1F5FD' },
  map: { color: '#4648CC', bg: '#EEF0FF' },
  profile: { color: '#0369A1', bg: '#F0F9FF' },
  tab: { color: '#5658E5', bg: '#EEF0FF' },
};

const renderKindIcon = (kind: TapFeedbackKind) => {
  const cls = 'w-3.5 h-3.5';
  switch (kind) {
    case 'move':
      return <ArrowUp className={cls} />;
    case 'turn_left':
      return <CornerUpLeft className={cls} />;
    case 'turn_right':
      return <CornerUpRight className={cls} />;
    case 'collect':
      return <Gem className={cls} />;
    case 'repeat':
      return <Repeat className={cls} />;
    case 'jump':
      return <FastForward className={cls} />;
    case 'if_wall':
      return <ShieldAlert className={cls} />;
    case 'call_fn1':
      return <Workflow className={cls} />;
    case 'if_crystal':
      return <Gem className={cls} />;
    case 'if_pit':
      return <GitBranch className={cls} />;
    case 'run':
      return <Play className={`${cls} fill-current`} />;
    case 'reset':
      return <RotateCcw className={cls} />;
    case 'delete':
      return <Trash2 className={cls} />;
    case 'hint':
      return <Lightbulb className={cls} />;
    case 'zoom_in':
      return <Plus className={cls} />;
    case 'zoom_out':
      return <Minus className={cls} />;
    case 'center':
      return <Maximize2 className={cls} />;
    case 'mode_3d':
      return <Compass className={cls} />;
    case 'sound_on':
      return <Volume2 className={cls} />;
    case 'sound_off':
      return <VolumeX className={cls} />;
    case 'pause':
      return <Pause className={cls} />;
    case 'map':
      return <MapIcon className={cls} />;
    case 'profile':
      return <User className={cls} />;
    case 'tab':
      return <Check className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
};

const TAP_EVENT_NAME = 'robot-tap-feedback';
let nextBurstId = 1;

function extractPoint(
  target?: React.MouseEvent | React.PointerEvent | MouseEvent | HTMLElement | null
): { x: number; y: number } | null {
  if (typeof window === 'undefined') return null;

  if (target && 'clientX' in target) {
    const cx = target.clientX;
    const cy = target.clientY;
    if (cx > 0 || cy > 0) {
      return { x: cx, y: cy };
    }
    const el = target.currentTarget as HTMLElement | null;
    if (el && typeof el.getBoundingClientRect === 'function') {
      const rect = el.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
  }

  if (target && 'getBoundingClientRect' in target) {
    const rect = target.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

export function emitTapFeedback(
  target?: React.MouseEvent | React.PointerEvent | MouseEvent | HTMLElement | null,
  options: TapFeedbackOptions = {}
): void {
  const kind = options.kind ?? 'tap';
  if (options.haptic !== false) {
    triggerHaptic(options.haptic ?? 'tap');
  }

  if (typeof window === 'undefined') return;
  const pt = extractPoint(target);
  if (!pt) return;

  const style = KIND_STYLE[kind] ?? KIND_STYLE.tap;
  const burst: TapBurst = {
    id: nextBurstId++,
    x: Math.max(20, Math.min(window.innerWidth - 20, pt.x)),
    y: Math.max(20, Math.min(window.innerHeight - 20, pt.y)),
    kind,
    badgeText: options.badgeText,
    color: options.color ?? style.color,
    bg: options.bg ?? style.bg,
  };

  window.dispatchEvent(new CustomEvent<TapBurst>(TAP_EVENT_NAME, { detail: burst }));
}

export const TapFeedbackLayer: React.FC = () => {
  const [bursts, setBursts] = useState<TapBurst[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const timers = new Map<number, number>();

    const handleBurst = (event: Event) => {
      const detail = (event as CustomEvent<TapBurst>).detail;
      if (!detail) return;

      setBursts((prev) => [...prev.slice(-7), detail]);
      const timer = window.setTimeout(() => {
        setBursts((prev) => prev.filter((item) => item.id !== detail.id));
        timers.delete(detail.id);
      }, 420);
      timers.set(detail.id, timer);
    };

    window.addEventListener(TAP_EVENT_NAME, handleBurst);
    return () => {
      window.removeEventListener(TAP_EVENT_NAME, handleBurst);
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, []);

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden"
    >
      <AnimatePresence>
        {bursts.map((burst) => (
          <div
            key={burst.id}
            style={{
              position: 'fixed',
              left: burst.x,
              top: burst.y,
              transform: 'translate(-50%, -50%)',
            }}
          >
            {/* Soft Tap Ripple Ring */}
            <motion.span
              initial={{ scale: 0.4, opacity: 0.55 }}
              animate={{ scale: 1.7, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.34, ease: 'easeOut' }}
              className="block w-7 h-7 rounded-full border-2"
              style={{ borderColor: burst.color }}
            />

            {/* Floating Pastel Micro-Icon Chip */}
            <motion.div
              initial={{ y: -2, scale: 0.65, opacity: 0 }}
              animate={{ y: -28, scale: 1, opacity: 1 }}
              exit={{ y: -40, scale: 0.85, opacity: 0 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="absolute left-1/2 top-0 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full shadow-sm border whitespace-nowrap"
              style={{
                backgroundColor: burst.bg,
                borderColor: burst.color,
                color: burst.color,
              }}
            >
              {burst.kind === 'delete' ? <X className="w-3 h-3" /> : renderKindIcon(burst.kind)}
              {burst.badgeText && (
                <span className="text-[10px] font-bold font-mono-num leading-none">
                  {burst.badgeText}
                </span>
              )}
            </motion.div>
          </div>
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
};
