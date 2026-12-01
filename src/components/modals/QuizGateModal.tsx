import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, RotateCcw, XCircle } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal.tsx';
import type { QuizQuestion } from '../../types/game.ts';
import { soundEngine } from '../../game/sound.ts';

interface QuizGateModalProps {
  isOpen: boolean;
  question: QuizQuestion | null;
  stageNumber: number;
  isDaily?: boolean;
  onClose: () => void;
  onSolved: () => void;
  onFailed: () => void;
}

interface ShuffledOption {
  text: string;
  isCorrect: boolean;
}

export const QuizGateModal: React.FC<QuizGateModalProps> = ({
  isOpen,
  question,
  stageNumber,
  isDaily = false,
  onClose,
  onSolved,
  onFailed,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [wrongAttempt, setWrongAttempt] = useState(false);
  const [shuffledOptions, setShuffledOptions] = useState<ShuffledOption[]>([]);

  useEffect(() => {
    if (isOpen && question) {
      setSelectedIdx(null);
      setWrongAttempt(false);
      const items: ShuffledOption[] = question.options.map((text, idx) => ({
        text,
        isCorrect: idx === question.correctIndex,
      }));
      // Fisher-Yates shuffle so option positions change on every run
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = items[i];
        items[i] = items[j];
        items[j] = temp;
      }
      setShuffledOptions(items);
    }
  }, [isOpen, question]);

  if (!question) return null;

  const rollbackStage = Math.max(1, stageNumber - 9);
  const chosenOption = selectedIdx !== null ? shuffledOptions[selectedIdx] : null;
  const isCorrect = Boolean(chosenOption?.isCorrect);

  const handleChoose = (idx: number) => {
    if (selectedIdx !== null) return;
    setSelectedIdx(idx);
    if (shuffledOptions[idx]?.isCorrect) {
      setWrongAttempt(false);
      soundEngine.playVictory();
    } else {
      setWrongAttempt(true);
      soundEngine.playBump();
    }
  };

  const handleContinueSuccess = () => {
    setSelectedIdx(null);
    setWrongAttempt(false);
    onSolved();
  };

  const handleConfirmFailPenalty = () => {
    setSelectedIdx(null);
    setWrongAttempt(false);
    onFailed();
  };

  const handleDismissModal = () => {
    if (wrongAttempt) {
      handleConfirmFailPenalty();
      return;
    }
    setSelectedIdx(null);
    setWrongAttempt(false);
    onClose();
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleDismissModal}
      title="ประตูคำถามตรรกะวิทยาการคำนวณ (Checkpoint)"
      subtitle={
        isDaily
          ? `หัวข้อ: ${question.topic} · ตอบได้ 1 ครั้ง (สุ่มสลับตัวเลือกทุกครั้ง)`
          : `ด่านที่ ${stageNumber} · ตอบผิดต้องถอยกลับ 10 ด่านไปเริ่มใหม่ที่ด่าน ${rollbackStage}`
      }
      size="sm"
      compact
      footer={
        isCorrect ? (
          <button
            type="button"
            onClick={handleContinueSuccess}
            className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white font-bold text-xs sm:text-sm min-h-[38px]"
          >
            ปลดล็อกประตูและเดินต่อ
          </button>
        ) : wrongAttempt ? (
          <button
            type="button"
            onClick={handleConfirmFailPenalty}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm min-h-[38px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {isDaily
                ? 'กลับจุดเริ่มต้นและลองใหม่'
                : `ถอยกลับไปเริ่มด่านที่ ${rollbackStage}`}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleDismissModal}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 min-h-[36px]"
          >
            กลับไปตรวจโค้ดก่อนตอบ
          </button>
        )
      }
    >
      <div className="space-y-2.5">
        <div className="p-2.5 sm:p-3 rounded-xl bg-[#F4F1FF] border border-[#DDD6FE] flex items-start gap-2.5">
          <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#6D28D9] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
              {question.question}
            </p>
            <p className="text-[11px] font-medium text-[#6D28D9]">
              คิดให้รอบคอบก่อนเลือก! มีโอกาสตอบเพียง 1 ครั้งเท่านั้น
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          {shuffledOptions.map((opt, idx) => {
            const chosen = selectedIdx === idx;
            const correctChoice = chosen && opt.isCorrect;
            const wrongChoice = chosen && !opt.isCorrect;
            return (
              <button
                key={idx}
                type="button"
                disabled={selectedIdx !== null}
                onClick={() => handleChoose(idx)}
                className={`w-full text-left px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition-colors min-h-[38px] ${
                  correctChoice
                    ? 'bg-[#DCFCE7] border-[#22C55E] text-[#14532D]'
                    : wrongChoice
                      ? 'bg-[#FFE4E6] border-[#F43F5E] text-[#881337]'
                      : selectedIdx !== null
                        ? 'bg-slate-50 border-[#E2E8F5] text-slate-400 opacity-75'
                        : 'bg-white border-[#E2E8F5] hover:bg-[#F7F9FF] text-slate-700'
                }`}
              >
                <span className="leading-snug">
                  <strong className="mr-1.5 font-mono-num">
                    {['ก.', 'ข.', 'ค.', 'ง.'][idx]}
                  </strong>
                  {opt.text}
                </span>
                {correctChoice && <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />}
                {wrongChoice && <XCircle className="w-4 h-4 text-[#E11D48] shrink-0" />}
              </button>
            );
          })}
        </div>

        {isCorrect && (
          <div className="p-2.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46] leading-snug">
            <strong>ถูกต้อง!</strong> {question.explanation}
          </div>
        )}

        {wrongAttempt && (
          <div className="p-2.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239] space-y-1 leading-snug">
            <div className="font-bold flex items-center gap-1.5 text-rose-700">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isDaily
                  ? 'คำตอบยังไม่ถูกต้อง! หุ่นยนต์ต้องกลับไปเริ่มเดินใหม่'
                  : `คำตอบยังไม่ถูกต้อง! ถอยกลับ 10 ด่าน ไปเริ่มใหม่ที่ด่าน ${rollbackStage}`}
              </span>
            </div>
            <p className="text-[#881337]">
              <strong>แนวคิดที่ควรจำ:</strong> {question.explanation}
            </p>
          </div>
        )}
      </div>
    </BaseModal>
  );
};
