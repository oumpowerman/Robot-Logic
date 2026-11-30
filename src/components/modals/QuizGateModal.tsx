import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal.tsx';
import type { QuizQuestion } from '../../types/game.ts';
import { soundEngine } from '../../game/sound.ts';

interface QuizGateModalProps {
  isOpen: boolean;
  question: QuizQuestion | null;
  onClose: () => void;
  onSolved: () => void;
}

export const QuizGateModal: React.FC<QuizGateModalProps> = ({
  isOpen,
  question,
  onClose,
  onSolved,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [wrongAttempt, setWrongAttempt] = useState(false);

  if (!question) return null;

  const isCorrect = selectedIdx === question.correctIndex;

  const handleChoose = (idx: number) => {
    setSelectedIdx(idx);
    if (idx === question.correctIndex) {
      setWrongAttempt(false);
      soundEngine.playVictory();
    } else {
      setWrongAttempt(true);
      soundEngine.playBump();
    }
  };

  const handleContinue = () => {
    setSelectedIdx(null);
    setWrongAttempt(false);
    onSolved();
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={() => {
        setSelectedIdx(null);
        setWrongAttempt(false);
        onClose();
      }}
      title="ประตูคำถามตรรกะวิทยาการคำนวณ"
      subtitle={`หัวข้อ: ${question.topic} · ระดับ ${question.gradeLevel}`}
      size="sm"
      compact
      footer={
        isCorrect ? (
          <button
            type="button"
            onClick={handleContinue}
            className="px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white font-bold text-xs sm:text-sm min-h-[38px]"
          >
            ปลดล็อกประตูและเดินต่อ
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSelectedIdx(null);
              setWrongAttempt(false);
              onClose();
            }}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 min-h-[36px]"
          >
            กลับไปดูแผนที่
          </button>
        )
      }
    >
      <div className="space-y-2.5">
        <div className="p-2.5 sm:p-3 rounded-xl bg-[#F4F1FF] border border-[#DDD6FE] flex items-start gap-2.5">
          <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#6D28D9] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
            {question.question}
          </p>
        </div>

        <div className="space-y-1.5">
          {question.options.map((opt, idx) => {
            const chosen = selectedIdx === idx;
            const correctChoice = chosen && idx === question.correctIndex;
            const wrongChoice = chosen && idx !== question.correctIndex;
            return (
              <button
                key={idx}
                type="button"
                disabled={isCorrect}
                onClick={() => handleChoose(idx)}
                className={`w-full text-left px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition-colors min-h-[38px] ${
                  correctChoice
                    ? 'bg-[#DCFCE7] border-[#22C55E] text-[#14532D]'
                    : wrongChoice
                      ? 'bg-[#FFE4E6] border-[#F43F5E] text-[#881337]'
                      : 'bg-white border-[#E2E8F5] hover:bg-[#F7F9FF] text-slate-700'
                }`}
              >
                <span className="leading-snug">
                  <strong className="mr-1.5 font-mono-num">
                    {['ก.', 'ข.', 'ค.', 'ง.'][idx]}
                  </strong>
                  {opt}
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

        {wrongAttempt && !isCorrect && (
          <div className="p-2.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#9F1239] leading-snug">
            ยังไม่ถูกนะ ลองอ่านโจทย์และเลือกคำตอบใหม่อีกครั้งได้เลย!
          </div>
        )}
      </div>
    </BaseModal>
  );
};
