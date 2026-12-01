import React from 'react';
import {
  BookOpen,
  Cpu,
  Grid,
  Layers,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  COMMAND_BUTTONS_REFERENCE,
  CURRICULUM_STAGE_RANGES,
  TILE_MECHANICS_REFERENCE,
} from '../../game/curriculumCatalog.ts';
import { BLOCK_CATALOG } from '../game/blockCatalog.tsx';

interface CurriculumBlueprintPanelProps {
  onSelectChapterToPlay: (chapterId: string) => void;
}

export const CurriculumBlueprintPanel: React.FC<CurriculumBlueprintPanelProps> = ({
  onSelectChapterToPlay,
}) => {
  return (
    <div className="space-y-6 pb-8">
      {/* Intro Banner */}
      <div className="bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#DCE4F5] rounded-3xl p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/90 border border-indigo-200 text-indigo-700 text-xs font-bold mb-2">
              <BookOpen className="w-3.5 h-3.5" />
              คู่มือออกแบบด่าน & โครงสร้างหลักสูตร 100 ด่าน
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-800">
              สรุปแต่ละช่วงของด่านสอนเรื่องอะไรบ้าง + ปุ่มคำสั่งและกลไกทั้งหมดในเกม
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              ใช้เป็นคัมภีร์อ้างอิงเวลาสร้างด่านใหม่ๆ เพื่อไม่ให้เนื้อหาซ้ำซ้อน และสามารถกดปุ่ม &ldquo;สุ่มสร้างด่านช่วงนี้&rdquo; เพื่อทดลองเล่นในโหมดไร้ขีดจำกัดได้ทันทีโดยไม่กระทบระบบหลัก
            </p>
          </div>
        </div>
      </div>

      {/* Section 1: 7 Curriculum Stage Ranges (1-100) */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#5658E5]" />
          <h3 className="text-base sm:text-lg font-extrabold text-slate-800">
            1. สรุปโครงสร้างหลักสูตรแต่ละช่วงด่าน (ด่าน 1–100 แบ่งเป็น 7 ช่วงการเรียนรู้)
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {CURRICULUM_STAGE_RANGES.map((ch) => (
            <div
              key={ch.id}
              className="bg-white rounded-2xl border border-[#E2E8F5] p-4 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2.5 py-1 rounded-lg text-xs font-extrabold"
                      style={{ backgroundColor: ch.badgeBg, color: ch.accentHex }}
                    >
                      {ch.rangeLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                      ระดับ {ch.gradeTag}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectChapterToPlay(ch.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs font-bold transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    สุ่มสร้างด่านช่วงนี้ ∞
                  </button>
                </div>

                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-800">
                    {ch.title}
                  </h4>
                  <p className="text-xs font-semibold text-indigo-600 mt-0.5">
                    หัวใจหลัก: {ch.coreConcept}
                  </p>
                </div>

                <ul className="space-y-1 text-xs text-slate-600 list-disc list-inside bg-slate-50/80 rounded-xl p-2.5 border border-slate-100">
                  {ch.whatItTeaches.map((point, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {point}
                    </li>
                  ))}
                </ul>

                <div>
                  <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                    ปุ่มคำสั่งที่เปิดใช้งานในช่วงนี้ ({ch.unlockedBlocks.length} ปุ่ม):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ch.unlockedBlocks.map((bType) => {
                      const meta = BLOCK_CATALOG[bType];
                      return (
                        <span
                          key={bType}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border"
                          style={{
                            backgroundColor: meta.bg,
                            borderColor: meta.border,
                            color: meta.text,
                          }}
                        >
                          {meta.icon}
                          {meta.shortLabel}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-start gap-1.5 text-[11px] text-slate-600">
                <Wrench className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-700">แนวทางเวลาสร้างด่านใหม่:</strong>{' '}
                  {ch.designGuide}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: All 11 Command Buttons in the Game */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-[#5658E5]" />
          <h3 className="text-base sm:text-lg font-extrabold text-slate-800">
            2. สรุปปุ่มฟังก์ชันคำสั่งทั้งหมดที่มีในเกม (ครบทั้ง 11 ปุ่มคำสั่ง)
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {COMMAND_BUTTONS_REFERENCE.map((doc) => {
            const meta = BLOCK_CATALOG[doc.type];
            return (
              <div
                key={doc.type}
                className="bg-white rounded-2xl border border-[#E2E8F5] p-3.5 shadow-sm flex flex-col justify-between gap-2"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold border"
                      style={{
                        backgroundColor: meta.bg,
                        borderColor: meta.border,
                        color: meta.text,
                      }}
                    >
                      {meta.dockIcon}
                      {doc.shortLabel} ({doc.name})
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold whitespace-nowrap">
                      {doc.unlockRange}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono text-slate-400">
                    รหัสบล็อก: <strong className="text-slate-600">{doc.type}</strong> • หมวด{doc.category}
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>การทำงาน:</strong> {doc.behavior}
                  </p>
                </div>

                <div className="bg-amber-50/70 border border-amber-200/70 rounded-xl p-2 text-[11px] text-amber-900">
                  <strong>ทริคออกข้อสอบ/สร้างด่าน:</strong> {doc.tipWhenDesigningStage}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 3: All 11 Board Tile Mechanics & Blueprint ASCII Codes */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Grid className="w-5 h-5 text-[#5658E5]" />
          <h3 className="text-base sm:text-lg font-extrabold text-slate-800">
            3. สรุปกลไกช่องกระดาน & รหัสแผนที่ ASCII สำหรับสร้างด่านใหม่ (11 ชนิด)
          </h3>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F5] overflow-hidden shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-200">
            {TILE_MECHANICS_REFERENCE.map((item) => (
              <div key={item.tile} className="bg-white p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                    {item.name}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono text-xs font-extrabold">
                    สัญลักษณ์: &apos;{item.asciiChar}&apos;
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  TileType: {item.tile}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.ruleSummary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
