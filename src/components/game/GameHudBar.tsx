import React from 'react';
import {
  CalendarCheck,
  Coins,
  GraduationCap,
  Infinity as InfinityIcon,
  Map as MapIcon,
  MessageSquare,
  Palette,
  Pause,
  PlayCircle,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppScreenMode, UserProfile } from '../../types/game.ts';
import { RobotSprite } from './RobotSprite.tsx';
import { soundEngine } from '../../game/sound.ts';
import { emitTapFeedback } from '../common/TapFeedbackLayer.tsx';
import { PWAInstallButton } from '../common/PWAInstallButton.tsx';

interface GameHudBarProps {
  mode: AppScreenMode;
  profile: UserProfile;
  currentStage: number;
  onlineCount: number;
  muted: boolean;
  onChangeMode: (next: AppScreenMode) => void;
  onOpenStageMap: () => void;
  onOpenProfile: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const NAV_MODES: Array<{
  id: AppScreenMode;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  { id: 'play', label: '100 ด่าน', shortLabel: '100 ด่าน', icon: <PlayCircle className="w-4 h-4" /> },
  { id: 'daily', label: 'ชาเลนจ์รายวัน', shortLabel: 'รายวัน', icon: <CalendarCheck className="w-4 h-4" /> },
  { id: 'sandbox', label: 'ไร้ขีดจำกัด/คู่มือ', shortLabel: 'ไร้ขีดจำกัด', icon: <InfinityIcon className="w-4 h-4" /> },
  { id: 'duel', label: 'ประลอง 1v1', shortLabel: '1v1', icon: <Swords className="w-4 h-4" /> },
  { id: 'leaderboard', label: 'กระดานผู้นำ', shortLabel: 'อันดับ', icon: <Trophy className="w-4 h-4" /> },
  { id: 'shop', label: 'แต่งหุ่นยนต์', shortLabel: 'แต่งหุ่น', icon: <Palette className="w-4 h-4" /> },
  { id: 'classroom', label: 'การบ้าน/แชท', shortLabel: 'การบ้าน', icon: <MessageSquare className="w-4 h-4" /> },
  { id: 'teacher', label: 'แดชบอร์ดครู', shortLabel: 'ครู', icon: <GraduationCap className="w-4 h-4" /> },
];

export const GameHudBar: React.FC<GameHudBarProps> = ({
  mode,
  profile,
  currentStage,
  onlineCount,
  muted,
  onChangeMode,
  onOpenStageMap,
  onOpenProfile,
  onToggleMute,
  onPause,
}) => {
  return (
    <div className="w-full bg-white border-b border-[#E2E8F5] px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2 shrink-0 compact-on-mobile-landscape">
      {/* Left: Stage Map Trigger + Tablet/Desktop Mode Strip */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={(e) => {
            soundEngine.playClick();
            emitTapFeedback(e, { kind: 'map', haptic: 'tap' });
            onOpenStageMap();
          }}
          aria-label="เปิดแผนที่ 100 ด่าน"
          className="inline-flex items-center gap-1.5 px-2 sm:px-3 py-1 sm:py-2 rounded-xl sm:rounded-2xl bg-[#EEF0FF] hover:bg-[#E1E5FF] text-[#4648CC] font-bold text-xs whitespace-nowrap shrink-0 min-h-[32px] sm:min-h-[42px]"
        >
          <MapIcon className="w-4 h-4 shrink-0" />
          <span className="font-mono-num">ด่าน {currentStage}/100</span>
        </button>

        {/* Tablet & Desktop Horizontal Mode Strip (hidden on mobile where Bottom Thumb Bar handles nav) */}
        <nav
          aria-label="สลับโหมดเกม"
          className="hidden md:flex items-center gap-0.5 p-1 rounded-2xl bg-[#F4F7FE] border border-[#E6ECF8] overflow-x-auto scroll-touch min-w-0"
        >
          {NAV_MODES.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  emitTapFeedback(e, { kind: 'tab', haptic: 'tap' });
                  onChangeMode(item.id);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[36px] ${
                  active
                    ? 'bg-[#5658E5] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                {item.icon}
                <span className="hidden lg:inline">{item.label}</span>
                <span className="inline lg:hidden">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        {/* Compact Score & Coins on Mobile directly in Top Bar */}
        <div className="flex md:hidden items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#FAFBFD] border border-[#E6ECF8] text-[11px] font-bold whitespace-nowrap shrink-0 hud-score-pill">
          <span className="inline-flex items-center gap-1 font-mono-num text-[#5658E5]">
            <Trophy className="w-3 h-3" />
            {profile.totalScore.toLocaleString()}
          </span>
          <span aria-hidden="true" className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1 font-mono-num text-amber-600">
            <Coins className="w-3 h-3" />
            {profile.coins}
          </span>
        </div>
      </div>

      {/* Right: Numeric Score/Coin Readouts + Avatar + Utility Square Buttons */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <div className="hidden lg:flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-[#FAFBFD] border border-[#E6ECF8] text-xs font-semibold text-slate-600 whitespace-nowrap">
          <span className="inline-flex items-center gap-1 font-mono-num text-[#5658E5]">
            <Trophy className="w-3.5 h-3.5" />
            {profile.totalScore.toLocaleString()}
          </span>
          <span aria-hidden="true" className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1 font-mono-num text-amber-600">
            <Coins className="w-3.5 h-3.5" />
            {profile.coins}
          </span>
          <span aria-hidden="true" className="text-slate-300 hidden xl:inline">|</span>
          <span className="tabular-nums text-emerald-700 hidden xl:inline">
            ออนไลน์ {onlineCount}
          </span>
        </div>

        <PWAInstallButton compact />

        <button
          type="button"
          onClick={(e) => {
            soundEngine.playClick();
            emitTapFeedback(e, { kind: 'profile', haptic: 'tap' });
            onOpenProfile();
          }}
          aria-label="เปิดโปรไฟล์และตั้งค่าบัญชี"
          className="inline-flex items-center gap-1.5 px-1.5 sm:pl-1.5 sm:pr-2.5 py-1 rounded-2xl bg-[#F7F9FF] hover:bg-[#EEF2FF] border border-[#DCE4F5] min-h-[34px] min-w-[34px] sm:min-h-[42px] sm:min-w-[42px] justify-center shrink-0 hud-square-btn"
        >
          <RobotSprite config={profile.robotConfig} size={24} />
          <span className="text-xs font-bold text-slate-700 max-w-[84px] truncate hidden xl:inline">
            {profile.displayName}
          </span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            const willMute = !muted;
            emitTapFeedback(e, {
              kind: willMute ? 'sound_off' : 'sound_on',
              haptic: willMute ? false : 'tap',
            });
            onToggleMute();
          }}
          aria-label={muted ? 'เปิดเสียงเกม [M]' : 'ปิดเสียงเกม [M]'}
          className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#F4F7FE] hover:bg-[#E6ECF8] text-slate-700 flex items-center justify-center shrink-0 hud-square-btn"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            soundEngine.playClick();
            emitTapFeedback(e, { kind: 'pause', haptic: 'tap' });
            onPause();
          }}
          aria-label="พักเกม [Esc]"
          className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#F4F7FE] hover:bg-[#E6ECF8] text-slate-700 flex items-center justify-center shrink-0 hud-square-btn"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

interface MobileBottomNavProps {
  mode: AppScreenMode;
  onChangeMode: (next: AppScreenMode) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  mode,
  onChangeMode,
}) => {
  return (
    <nav
      aria-label="แถบสลับโหมดบนมือถือ"
      className="md:hidden hide-on-mobile-landscape w-full bg-white/95 border-t border-[#E2E8F5] px-1 pt-1 pb-safe shrink-0 z-30"
    >
      <div className="grid grid-cols-8 gap-0.5 w-full">
        {NAV_MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={(e) => {
                emitTapFeedback(e, { kind: 'tab', haptic: 'tap' });
                onChangeMode(item.id);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-xl text-[10px] leading-tight font-semibold transition-colors min-h-[46px] ${
                active
                  ? 'bg-[#EEF0FF] text-[#5658E5]'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {item.icon}
              <span className="truncate w-full text-center text-[9px] sm:text-[10px]">{item.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
