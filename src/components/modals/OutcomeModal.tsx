import React from 'react';
import { ArrowRight, Coins, Home, Play, RotateCcw, Send, Star, Trophy } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal.tsx';
import type { SimulationResult } from '../../types/game.ts';

interface OutcomeModalProps {
  mode: 'victory' | 'failed' | 'paused' | null;
  stageNumber: number;
  isDaily?: boolean;
  result: SimulationResult | null;
  onClose: () => void;
  onRetry: () => void;
  onNextStage: () => void;
  onGoTitle: () => void;
  onOpenHomeworkSubmit: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  mode,
  stageNumber,
  isDaily,
  result,
  onClose,
  onRetry,
  onNextStage,
  onGoTitle,
  onOpenHomeworkSubmit,
}) => {
  if (!mode) return null;

  if (mode === 'paused') {
    return (
      <BaseModal
        isOpen
        onClose={onClose}
        title="พักเกมชั่วคราว"
        subtitle={isDaily ? 'ชาเลนจ์รายวัน' : `กำลังเล่นด่านที่ ${stageNumber}`}
        size="sm"
        compact
      >
        <div className="space-y-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-xs sm:text-sm min-h-[40px]"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            เล่นต่อ
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRetry();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#F1F5FD] hover:bg-[#E4ECFA] text-slate-700 font-semibold text-xs sm:text-sm min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            เริ่มด่านนี้ใหม่
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoTitle();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white border border-[#E2E8F5] hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm min-h-[40px]"
          >
            <Home className="w-3.5 h-3.5" />
            กลับสู่หน้าหลัก
          </button>
        </div>
      </BaseModal>
    );
  }

  if (mode === 'failed') {
    return (
      <BaseModal
        isOpen
        onClose={onClose}
        title="เกือบสำเร็จแล้ว! ลองปรับโค้ดอีกนิด"
        subtitle={result?.failureReason || 'หุ่นยนต์ยังไม่ถึงเส้นชัย'}
        size="sm"
        compact
        footer={
          <button
            type="button"
            data-start="true"
            onClick={() => {
              onClose();
              onRetry();
            }}
            className="px-4 py-2 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-xs sm:text-sm min-h-[38px]"
          >
            แก้ไขโค้ดและลองใหม่
          </button>
        }
      >
        <div className="p-3 rounded-xl bg-[#FFF4F6] border border-[#FECDD3] text-xs sm:text-sm text-slate-700 leading-snug">
          <p className="font-semibold text-[#BE123C]">สาเหตุที่หยุดทำงาน:</p>
          <p className="mt-0.5">{result?.failureReason}</p>
          <p className="text-[11px] text-slate-500 mt-2 font-mono-num tabular-nums">
            คริสตัล: {result?.crystalsCollected ?? 0}/{result?.totalCrystals ?? 0} · ใช้ไป {result?.blocksUsed ?? 0} บล็อก
          </p>
        </div>
      </BaseModal>
    );
  }

  // Compact Victory Modal
  return (
    <BaseModal
      isOpen
      onClose={onClose}
      title={isDaily ? 'พิชิตชาเลนจ์รายวันสำเร็จ!' : `ผ่านด่านที่ ${stageNumber} สำเร็จ!`}
      size="sm"
      compact
      footer={
        <div className="w-full flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenHomeworkSubmit();
            }}
            aria-label="ส่งโค้ดเป็นการบ้าน"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#047857] text-xs font-semibold min-h-[38px]"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span>ส่งการบ้าน</span>
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onRetry();
              }}
              className="px-3 py-2 rounded-xl bg-[#F1F5FD] hover:bg-[#E4ECFA] text-slate-700 text-xs font-semibold min-h-[38px]"
            >
              เล่นซ้ำ
            </button>
            {!isDaily && stageNumber < 100 && (
              <button
                type="button"
                data-start="true"
                onClick={() => {
                  onClose();
                  onNextStage();
                }}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs sm:text-sm font-bold min-h-[38px]"
              >
                <span>ด่านถัดไป</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-2.5">
        {/* Compact Horizontal Trophy + Stars Banner */}
        <div className="flex items-center justify-center gap-3 py-1.5 px-3 rounded-xl bg-[#FAFBFD] border border-[#EEF2FA]">
          <img
            src="/src/assets/images/trophy_reward_emblem_1795537895408.jpg"
            alt="ถ้วยรางวัลผ่านด่าน"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-xl object-cover border border-[#FDE68A] shadow-2xs shrink-0"
          />
          <div className="flex flex-col items-start gap-0.5">
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`w-6 h-6 ${
                    (result?.stars ?? 0) >= s
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-200 fill-slate-200'
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              บันทึกคะแนนและเหรียญดาวแล้ว
            </span>
          </div>
        </div>

        {/* Slim 3-Column KPI Strip */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="py-2 px-2 rounded-xl bg-[#F4F3FF] border border-[#E0DCFF] text-center">
            <div className="flex items-center justify-center gap-1 text-[#5658E5]">
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span className="font-display text-sm sm:text-base font-bold text-slate-800 tabular-nums leading-none">
                +{result?.scoreEarned ?? 0}
              </span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">แต้มสะสม</div>
          </div>
          <div className="py-2 px-2 rounded-xl bg-[#FFF8E6] border border-[#FDE68A] text-center">
            <div className="flex items-center justify-center gap-1 text-[#D97706]">
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span className="font-display text-sm sm:text-base font-bold text-slate-800 tabular-nums leading-none">
                +{result?.coinsEarned ?? 0}
              </span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">เหรียญดาว</div>
          </div>
          <div className="py-2 px-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-center">
            <div className="font-display text-sm sm:text-base font-bold text-slate-800 tabular-nums leading-none">
              {result?.blocksUsed ?? 0}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">บล็อกที่ใช้</div>
          </div>
        </div>
      </div>
    </BaseModal>
  );
};
