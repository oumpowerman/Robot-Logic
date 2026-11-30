import React, { useMemo, useState } from 'react';
import { BookOpen, Calendar, CheckCircle2, HelpCircle, Play, Search, Star, Workflow } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal.tsx';
import { getDailyChallengeStage, getStage, getTodayDateKey, WORLDS } from '../../game/stages.ts';
import {
  formatCodeBlocksThai,
  solveProceduralStage,
  STAGE_SOLUTIONS_MAP,
} from '../../game/stageSolutions.ts';
import { countCodeBlocks } from '../../game/engine.ts';
import type { WorldId } from '../../types/game.ts';

interface TeacherSolutionGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadAndJumpToStage: (target: number | 'daily') => void;
}

export const TeacherSolutionGuideModal: React.FC<TeacherSolutionGuideModalProps> = ({
  isOpen,
  onClose,
  onLoadAndJumpToStage,
}) => {
  const [selectedWorld, setSelectedWorld] = useState<WorldId>(1);
  const [searchQuery, setSearchQuery] = useState('');

  const dailyDoc = useMemo(() => {
    const todayKey = getTodayDateKey();
    const stage = getDailyChallengeStage(todayKey);
    const sol = solveProceduralStage(stage);
    const mainText = formatCodeBlocksThai(sol.main);
    const usedBlocks = countCodeBlocks(sol.main, sol.fn1 ?? []);
    return {
      dateKey: todayKey,
      title: stage.title,
      parBlocks: stage.parBlocks,
      usedBlocks,
      mainText,
      quizQuestion: stage.quizQuestion,
    };
  }, []);

  const allStageDocs = useMemo(() => {
    const list = [];
    for (let i = 1; i <= 100; i++) {
      const stage = getStage(i);
      const sol = STAGE_SOLUTIONS_MAP[i];
      const mainText = sol ? formatCodeBlocksThai(sol.main) : '-';
      const fn1Text = sol?.fn1 && sol.fn1.length > 0 ? formatCodeBlocksThai(sol.fn1) : null;
      const usedBlocks = sol ? countCodeBlocks(sol.main, sol.fn1 ?? []) : stage.parBlocks;
      list.push({
        stageNumber: i,
        worldId: stage.worldId,
        title: stage.title,
        subtitle: stage.subtitle,
        gradeTag: stage.gradeTag,
        parBlocks: stage.parBlocks,
        usedBlocks,
        mainText,
        fn1Text,
        quizQuestion: stage.quizQuestion,
      });
    }
    return list;
  }, []);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStageDocs.filter((item) => {
      if (q) {
        return (
          String(item.stageNumber).includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.gradeTag.toLowerCase().includes(q)
        );
      }
      return item.worldId === selectedWorld;
    });
  }, [allStageDocs, selectedWorld, searchQuery]);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="สมุดคู่มือรวมเฉลย 3 ดาว (100 ด่าน + ชาเลนจ์รายวัน)"
      subtitle="สำหรับคุณครูผู้สอน: ตรวจสอบลำดับคำสั่ง Fn1 โปรแกรมหลัก และกดโหลดลงกระดานเพื่อสาธิต"
      size="lg"
      compact
    >
      <div className="space-y-2.5">
        {/* Search & 5-World Range Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <label htmlFor="teacher-guide-search" className="sr-only">
              ค้นหาหมายเลขด่านหรือชื่อด่าน
            </label>
            <input
              id="teacher-guide-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาเลขด่าน (1-100) หรือชื่อด่าน..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F8FAFF] border border-[#D6E0F2] text-xs focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[34px]"
            />
          </div>

          <div className="grid grid-cols-5 gap-1 shrink-0">
            {WORLDS.map((w) => {
              const active = !searchQuery.trim() && w.id === selectedWorld;
              const rangeText = w.rangeLabel.replace('ด่าน ', '');
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedWorld(w.id);
                  }}
                  className={`px-2 py-1 rounded-xl text-[11px] font-bold border transition-colors min-h-[32px] font-mono-num tabular-nums ${
                    active
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-[#F8FAFF] text-slate-600 border-[#E2E8F5] hover:bg-[#ECFDF5]'
                  }`}
                >
                  {rangeText}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Stage Solution Cards List */}
        <div className="space-y-2 max-h-[58dvh] overflow-y-auto pr-0.5">
          {/* Today's Daily Challenge Card */}
          <div className="p-2.5 sm:p-3 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-900 truncate">
                  <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="truncate">{dailyDoc.title}</span>
                </div>
                <div className="text-[11px] text-amber-700 flex items-center gap-1.5 font-mono-num tabular-nums">
                  <span>เปลี่ยนโจทย์อัตโนมัติทุกวัน</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 font-semibold">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" />3 ดาว ({dailyDoc.usedBlocks}/{dailyDoc.parBlocks} บล็อก)
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onLoadAndJumpToStage('daily');
                  onClose();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shrink-0 min-h-[32px]"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>โหลดชาเลนจ์รายวัน</span>
              </button>
            </div>

            <div className="space-y-1 pt-0.5">
              <div className="px-2.5 py-1.5 rounded-lg bg-white/90 border border-[#FDE68A] text-[11px] text-amber-950 flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <strong className="mr-1">โปรแกรมหลัก:</strong>
                  <span className="font-medium break-words">{dailyDoc.mainText}</span>
                </div>
              </div>

              {dailyDoc.quizQuestion && (
                <div className="px-2.5 py-1 rounded-lg bg-white/90 border border-[#FDE68A] text-[11px] text-amber-900 flex items-start gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <strong className="mr-1">เฉลยประตูคำถาม:</strong>
                    <span>
                      ตัวเลือก {['ก.', 'ข.', 'ค.', 'ง.'][dailyDoc.quizQuestion.correctIndex]}{' '}
                      {dailyDoc.quizQuestion.options[dailyDoc.quizQuestion.correctIndex]}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              <BookOpen className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
              ไม่พบด่านที่ค้นหา ลองระบุตัวเลข 1–100
            </div>
          ) : (
            filteredDocs.map((doc) => (
              <div
                key={doc.stageNumber}
                className="p-2.5 sm:p-3 rounded-xl border border-[#E2E8F5] bg-[#FAFBFD] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-800 truncate">
                      <span className="font-mono-num text-[#0F766E] shrink-0">
                        ด่าน {doc.stageNumber}.
                      </span>
                      <span className="truncate">{doc.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 font-mono-num tabular-nums">
                      <span>ระดับ {doc.gradeTag}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />3 ดาว ({doc.usedBlocks}/{doc.parBlocks} บล็อก)
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onLoadAndJumpToStage(doc.stageNumber);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] text-white text-[11px] font-bold shrink-0 min-h-[32px]"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>โหลดลงกระดาน</span>
                  </button>
                </div>

                {/* Fn1 + Main Code Sequence */}
                <div className="space-y-1 pt-0.5">
                  {doc.fn1Text && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-[11px] text-[#312E81] flex items-start gap-1.5">
                      <Workflow className="w-3.5 h-3.5 text-[#4338CA] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <strong className="mr-1">Fn1:</strong>
                        <span className="font-medium break-words">{doc.fn1Text}</span>
                      </div>
                    </div>
                  )}

                  <div className="px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] text-[#065F46] flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <strong className="mr-1">โปรแกรมหลัก:</strong>
                      <span className="font-medium break-words">{doc.mainText}</span>
                    </div>
                  </div>

                  {doc.quizQuestion && (
                    <div className="px-2.5 py-1 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[11px] text-[#5B21B6] flex items-start gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-[#6D28D9] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <strong className="mr-1">เฉลยประตูคำถาม:</strong>
                        <span>
                          ตัวเลือก {['ก.', 'ข.', 'ค.', 'ง.'][doc.quizQuestion.correctIndex]}{' '}
                          {doc.quizQuestion.options[doc.quizQuestion.correctIndex]}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </BaseModal>
  );
};
