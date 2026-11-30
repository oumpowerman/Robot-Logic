import React from 'react';
import {
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  FastForward,
  Gem,
  GitBranch,
  Repeat,
  ShieldAlert,
  Workflow,
} from 'lucide-react';
import type { BlockType, CodeBlock } from '../../types/game.ts';
import type { TapFeedbackKind } from '../common/TapFeedbackLayer.tsx';

export interface BlockMeta {
  label: string;
  shortLabel: string;
  shortDesc: string;
  bg: string;
  border: string;
  text: string;
  icon: React.ReactNode;
  dockIcon: React.ReactNode;
}

export const BLOCK_CATALOG: Record<BlockType, BlockMeta> = {
  MOVE_FORWARD: {
    label: 'เดินหน้า 1 ช่อง',
    shortLabel: 'เดิน',
    shortDesc: 'เคลื่อนที่ไปข้างหน้า',
    bg: '#E8F4FF',
    border: '#93C5FD',
    text: '#1D4ED8',
    icon: <ArrowUp className="w-3.5 h-3.5" />,
    dockIcon: <ArrowUp className="w-4 h-4" />,
  },
  TURN_LEFT: {
    label: 'เลี้ยวซ้าย 90°',
    shortLabel: 'ซ้าย',
    shortDesc: 'หมุนทวนเข็มนาฬิกา',
    bg: '#F3EEFF',
    border: '#C4B5FD',
    text: '#6D28D9',
    icon: <CornerUpLeft className="w-3.5 h-3.5" />,
    dockIcon: <CornerUpLeft className="w-4 h-4" />,
  },
  TURN_RIGHT: {
    label: 'เลี้ยวขวา 90°',
    shortLabel: 'ขวา',
    shortDesc: 'หมุนตามเข็มนาฬิกา',
    bg: '#F3EEFF',
    border: '#C4B5FD',
    text: '#6D28D9',
    icon: <CornerUpRight className="w-3.5 h-3.5" />,
    dockIcon: <CornerUpRight className="w-4 h-4" />,
  },
  COLLECT: {
    label: 'เก็บ / สวิตช์',
    shortLabel: 'เก็บ',
    shortDesc: 'เก็บไอเทมหรือสับสวิตช์',
    bg: '#E7FAF2',
    border: '#6EE7B7',
    text: '#047857',
    icon: <Gem className="w-3.5 h-3.5" />,
    dockIcon: <Gem className="w-4 h-4" />,
  },
  REPEAT: {
    label: 'วนซ้ำ (Loop)',
    shortLabel: 'วนซ้ำ',
    shortDesc: 'ทำคำสั่งด้านในซ้ำหลายรอบ',
    bg: '#FFF4E6',
    border: '#FDBA74',
    text: '#C2410C',
    icon: <Repeat className="w-3.5 h-3.5" />,
    dockIcon: <Repeat className="w-4 h-4" />,
  },
  JUMP_OVER: {
    label: 'กระโดดข้าม',
    shortLabel: 'กระโดด',
    shortDesc: 'กระโดดข้ามหลุมหรือสิ่งกีดขวาง',
    bg: '#FFF0F5',
    border: '#F9A8D4',
    text: '#BE185D',
    icon: <FastForward className="w-3.5 h-3.5" />,
    dockIcon: <FastForward className="w-4 h-4" />,
  },
  IF_WALL_RIGHT: {
    label: 'ถ้าชน -> เลี้ยวขวา',
    shortLabel: 'ชนขวา',
    shortDesc: 'เงื่อนไขหลบสิ่งกีดขวาง',
    bg: '#FEF9C3',
    border: '#FDE047',
    text: '#A16207',
    icon: <ShieldAlert className="w-3.5 h-3.5" />,
    dockIcon: (
      <span className="inline-flex items-center gap-0.5">
        <ShieldAlert className="w-3.5 h-3.5" />
        <CornerUpRight className="w-3 h-3" />
      </span>
    ),
  },
  IF_WALL_LEFT: {
    label: 'ถ้าชน -> เลี้ยวซ้าย',
    shortLabel: 'ชนซ้าย',
    shortDesc: 'เงื่อนไขหลบสิ่งกีดขวาง',
    bg: '#FEF9C3',
    border: '#FDE047',
    text: '#A16207',
    icon: <ShieldAlert className="w-3.5 h-3.5" />,
    dockIcon: (
      <span className="inline-flex items-center gap-0.5">
        <ShieldAlert className="w-3.5 h-3.5" />
        <CornerUpLeft className="w-3 h-3" />
      </span>
    ),
  },
  CALL_FN1: {
    label: 'เรียกใช้ฟังก์ชัน Fn1',
    shortLabel: 'Fn1',
    shortDesc: 'รันชุดคำสั่งที่เขียนไว้ในแท็บ Fn1',
    bg: '#EEF2FF',
    border: '#A5B4FC',
    text: '#4338CA',
    icon: <Workflow className="w-3.5 h-3.5" />,
    dockIcon: <Workflow className="w-4 h-4" />,
  },
  IF_CRYSTAL: {
    label: 'ถ้ามีเพชร -> เก็บ',
    shortLabel: 'ถ้าเพชร',
    shortDesc: 'เก็บคริสตัลเฉพาะเมื่อยืนบนช่องเพชร',
    bg: '#E6FFFA',
    border: '#5EEAD4',
    text: '#0F766E',
    icon: <Gem className="w-3.5 h-3.5" />,
    dockIcon: (
      <span className="inline-flex items-center gap-0.5">
        <GitBranch className="w-3 h-3" />
        <Gem className="w-3.5 h-3.5" />
      </span>
    ),
  },
  IF_PIT: {
    label: 'ถ้ามีหลุม -> ข้าม / เดิน',
    shortLabel: 'ถ้าหลุม',
    shortDesc: 'ข้าม 2 ช่องเมื่อหน้ามีหลุม ไม่งั้นเดิน 1 ช่อง',
    bg: '#FCE7F3',
    border: '#F472B6',
    text: '#9D174D',
    icon: <GitBranch className="w-3.5 h-3.5" />,
    dockIcon: (
      <span className="inline-flex items-center gap-0.5">
        <GitBranch className="w-3.5 h-3.5" />
        <FastForward className="w-3 h-3" />
      </span>
    ),
  },
};

export const BLOCK_TO_FEEDBACK: Record<BlockType, TapFeedbackKind> = {
  MOVE_FORWARD: 'move',
  TURN_LEFT: 'turn_left',
  TURN_RIGHT: 'turn_right',
  COLLECT: 'collect',
  REPEAT: 'repeat',
  JUMP_OVER: 'jump',
  IF_WALL_RIGHT: 'if_wall',
  IF_WALL_LEFT: 'if_wall',
  CALL_FN1: 'call_fn1',
  IF_CRYSTAL: 'if_crystal',
  IF_PIT: 'if_pit',
};

export function makeBlock(type: BlockType): CodeBlock {
  const id = `blk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  if (type === 'REPEAT') {
    return { id, type, repeatCount: 3, children: [] };
  }
  return { id, type };
}
