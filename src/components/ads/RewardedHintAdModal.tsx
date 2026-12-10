import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Clock, Lightbulb, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../../game/sound.ts';
import { AdSlot } from './AdSlot.tsx';

export interface RewardedHintAdModalProps {
  isOpen: boolean;
  stageNumber: number;
  stageKey: string;
  hintText: string;
  isTeacher?: boolean;
  isAlreadyUnlocked: boolean;
  countdownSeconds?: number;
  onUnlocked: (stageKey: string) => void;
  onClose: () => void;
}

export const RewardedHintAdModal: React.FC<RewardedHintAdModalProps> = ({
  isOpen,
  stageNumber,
  stageKey,
  hintText,
  isTeacher = false,
  isAlreadyUnlocked,
  countdownSeconds = 5,
  onUnlocked,
  onClose,
}) => {
  const totalMs = Math.max(1, countdownSeconds) * 1000;
  const [remainingMs, setRemainingMs] = useState(totalMs);
  const [isPaused, setIsPaused] = useState(false);

  // Reset timer whenever opening a locked stage hint
  useEffect(() => {
    if (!isOpen) return;
    if (isAlreadyUnlocked) {
      setRemainingMs(0);
      return;
    }
    setRemainingMs(totalMs);
    setIsPaused(document.visibilityState !== 'visible');
  }, [isOpen, stageKey, isAlreadyUnlocked, totalMs]);

  // Pause countdown cleanly when user switches browser tabs
  useEffect(() => {
    if (!isOpen || isAlreadyUnlocked) return;
    const handleVisibility = () => {
      setIsPaused(document.visibilityState !== 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isOpen, isAlreadyUnlocked]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // Smooth 100ms countdown tick
  useEffect(() => {
    if (!isOpen || isAlreadyUnlocked || isPaused) return;
    if (remainingMs <= 0) return;

    const timer = window.setInterval(() => {
      setRemainingMs((prev) => {
        const next = Math.max(0, prev - 100);
        if (next === 0) {
          window.clearInterval(timer);
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(timer);
  }, [isOpen, isAlreadyUnlocked, isPaused, remainingMs]);

  // Trigger unlock side-effect once countdown finishes
  useEffect(() => {
    if (!isOpen || isAlreadyUnlocked) return;
    if (remainingMs === 0) {
      soundEngine.playCollect();
      onUnlocked(stageKey);
    }
  }, [isOpen, isAlreadyUnlocked, remainingMs, onUnlocked, stageKey]);

  if (!isOpen || typeof document === 'undefined') return null;

  const unlocked = isAlreadyUnlocked || remainingMs === 0;
  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPct = unlocked
    ? 100
    : Math.min(100, Math.max(0, ((totalMs - remainingMs) / totalMs) * 100));

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rewarded-hint-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playClick();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#DCE4F5] shadow-xl overflow-hidden flex flex-col">
        {/* Clean Header */}
        <div className="px-4 py-3 border-b border-[#EEF2FA] flex items-center justify-between gap-2 bg-[#FAFBFD]">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                unlocked
                  ? 'bg-[#ECFDF5] text-[#059669]'
                  : 'bg-[#FFF7E0] text-[#D97706]'
              }`}
            >
              {unlocked ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Lightbulb className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="rewarded-hint-modal-title"
                className="text-sm font-bold text-slate-900 truncate"
              >
                {unlocked
                  ? `คำใบ้ด่านที่ ${stageNumber}`
                  : `ปลดล็อกคำใบ้ด่านที่ ${stageNumber}`}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {unlocked
                  ? 'ปลดล็อกแล้ว · เปิดดูซ้ำได้ฟรีตลอดด่านนี้'
                  : 'รอชมพื้นที่ผู้สนับสนุนสักครู่เพื่อเปิดดูคำใบ้'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="ปิดหน้าต่างคำใบ้"
            className="w-8 h-8 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5">
          {unlocked ? (
            <>
              <div className="p-3.5 rounded-xl bg-[#FFFDF2] border border-[#FDE68A] space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#B45309]">
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                  <span>คำแนะนำสำหรับด่านนี้</span>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed font-medium">
                  {hintText}
                </p>
              </div>

              <AdSlot variant="compact" disclosureLabel="ผู้สนับสนุน" />
            </>
          ) : (
            <>
              {/* Live Countdown & Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <Clock className="w-3.5 h-3.5 text-[#5658E5]" />
                    {isPaused
                      ? 'หยุดนับชั่วคราว (กลับมาที่หน้าจอนี้เพื่อทำต่อ)'
                      : 'กำลังปลดล็อกคำใบ้...'}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[#5658E5]">
                    {secondsLeft} วินาที
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#EEF2FA] overflow-hidden">
                  <div
                    className="h-full bg-[#5658E5] transition-all duration-100 ease-linear"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Dedicated Responsive Ad Container */}
              <AdSlot variant="rectangle" disclosureLabel="พื้นที่โฆษณาเพื่อรับคำใบ้ฟรี" />
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-[#EEF2FA] bg-[#FAFBFD] flex items-center justify-between gap-2">
          {!unlocked && isTeacher ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playCollect();
                onUnlocked(stageKey);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#047857] bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>ข้ามทันที (โหมดครู)</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">
              {unlocked ? 'พร้อมกลับไปต่อบล็อกคำสั่ง' : 'คำใบ้จะเปิดให้อัตโนมัติเมื่อครบเวลา'}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
              unlocked
                ? 'bg-[#5658E5] hover:bg-[#4648CC] text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            {unlocked ? 'เข้าใจแล้ว กลับไปเขียนโค้ด' : 'ปิดหน้าต่าง'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
