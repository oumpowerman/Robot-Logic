import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Code2,
  Download,
  FileCheck2,
  FileText,
  Printer,
} from 'lucide-react';
import {
  CODEBASE_AUDIT_REPORT,
  COMMAND_BUTTONS_REFERENCE,
  CURRICULUM_EXAM_QUESTIONS,
  CURRICULUM_STAGE_RANGES,
  PRACTICAL_CODING_RUBRICS,
  TILE_MECHANICS_REFERENCE,
} from '../../game/teachingDocumentData.ts';
import {
  downloadCurriculumPdfFile,
  type DocumentEdition,
} from '../../utils/thaiPdfExporter.ts';

interface TeachingDocumentPanelProps {
  defaultEdition?: DocumentEdition;
}

const CHOICE_LABELS = ['ก', 'ข', 'ค', 'ง'];

export const TeachingDocumentPanel: React.FC<TeachingDocumentPanelProps> = ({
  defaultEdition = 'teacher',
}) => {
  const [edition, setEdition] = useState<DocumentEdition>(defaultEdition);
  const [sectionFilter, setSectionFilter] = useState<
    'all' | 'audit' | 'curriculum' | 'exam' | 'rubric'
  >('all');
  const [downloadingEdition, setDownloadingEdition] =
    useState<DocumentEdition | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const handleDownloadPdf = async (targetEdition: DocumentEdition) => {
    setDownloadingEdition(targetEdition);
    setDownloadStatus(null);
    try {
      const result = await downloadCurriculumPdfFile(targetEdition);
      setDownloadStatus(
        `ดาวน์โหลดไฟล์ ${result.fileName} (${result.pageCount} หน้า A4) สำเร็จแล้ว`
      );
    } catch (err) {
      console.error('PDF export error:', err);
      setDownloadStatus('เกิดข้อผิดพลาดในการสร้างไฟล์ PDF กรุณาลองใหม่อีกครั้ง');
    } finally {
      setDownloadingEdition(null);
    }
  };

  const handlePrintPage = () => {
    window.print();
  };

  const showAudit =
    edition === 'teacher' && (sectionFilter === 'all' || sectionFilter === 'audit');
  const showCurriculum =
    sectionFilter === 'all' || sectionFilter === 'curriculum';
  const showExam = sectionFilter === 'all' || sectionFilter === 'exam';
  const showRubric = sectionFilter === 'all' || sectionFilter === 'rubric';

  return (
    <div className="space-y-6 pb-10">
      {/* Control Deck: Edition Switcher + Dual PDF Download Actions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span>ศูนย์เอกสารหลักสูตรวิทยาการคำนวณ</span>
              <span aria-hidden="true">·</span>
              <span>ระดับชั้น ม.1 ถึง ม.5</span>
              <span aria-hidden="true">·</span>
              <span>มาตรฐานกระดาษ A4</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              รายงานตรวจสอบโครงสร้างโค้ด แผนการสอน ใบความรู้ และคลังข้อสอบ PDF
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              เลือกสลับดูตัวอย่างเอกสารบนหน้าจอ หรือกดดาวน์โหลดเป็นไฟล์ .pdf แยกฉบับครูผู้สอน (พร้อมเฉลยละเอียดและโครงสร้างโค้ด) และฉบับนักเรียน (ใบความรู้และกระดาษคำถาม)
            </p>
          </div>

          {/* Primary PDF Download Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={downloadingEdition !== null}
              onClick={() => handleDownloadPdf('teacher')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4648CC] hover:bg-[#3730A3] disabled:opacity-60 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>
                {downloadingEdition === 'teacher'
                  ? 'กำลังสร้าง PDF ฉบับครู...'
                  : 'ดาวน์โหลด PDF ฉบับครู (.pdf)'}
              </span>
            </button>

            <button
              type="button"
              disabled={downloadingEdition !== null}
              onClick={() => handleDownloadPdf('student')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span>
                {downloadingEdition === 'student'
                  ? 'กำลังสร้าง PDF ฉบับนักเรียน...'
                  : 'ดาวน์โหลด PDF ฉบับนักเรียน (.pdf)'}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePrintPage}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>พิมพ์ A4</span>
            </button>
          </div>
        </div>

        {/* Status Notification */}
        {downloadStatus && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{downloadStatus}</span>
          </div>
        )}

        {/* Interactive Segmented Filters: Edition Preview & Section Filter */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setEdition('teacher')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                edition === 'teacher'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              แสดงตัวอย่าง: ฉบับครูผู้สอน (มีเฉลย + โครงสร้างโค้ด)
            </button>
            <button
              type="button"
              onClick={() => {
                setEdition('student');
                if (sectionFilter === 'audit') setSectionFilter('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                edition === 'student'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              แสดงตัวอย่าง: ฉบับนักเรียน (ใบความรู้ + ข้อสอบซ่อนเฉลย)
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            <button
              type="button"
              onClick={() => setSectionFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sectionFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ทุกหมวด
            </button>
            {edition === 'teacher' && (
              <button
                type="button"
                onClick={() => setSectionFilter('audit')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  sectionFilter === 'audit'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                01. โครงสร้างโค้ด
              </button>
            )}
            <button
              type="button"
              onClick={() => setSectionFilter('curriculum')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sectionFilter === 'curriculum'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              02. แผนการสอน & ปุ่มคำสั่ง
            </button>
            <button
              type="button"
              onClick={() => setSectionFilter('exam')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sectionFilter === 'exam'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              03. ข้อสอบปรนัย 15 ข้อ
            </button>
            <button
              type="button"
              onClick={() => setSectionFilter('rubric')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                sectionFilter === 'rubric'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              04. เกณฑ์ให้คะแนนปฏิบัติ
            </button>
          </div>
        </div>
      </div>

      {/* Simulated A4 Paper Workbook Sheet */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-8 max-w-[1060px] mx-auto">
        {/* Document Masthead */}
        <div className="pb-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span>ROBOLOCIC STUDIO CURRICULUM</span>
              <span aria-hidden="true">·</span>
              <span>
                {edition === 'teacher'
                  ? 'สำหรับครูผู้สอนและผู้ดูแลระบบ'
                  : 'สำหรับนักเรียนระดับชั้น ม.1–ม.5'}
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900">
              {edition === 'teacher'
                ? 'คู่มือโครงสร้างการเขียนโค้ด แผนการจัดการเรียนรู้ และข้อสอบพร้อมเฉลย'
                : 'ใบความรู้การเขียนโปรแกรมหุ่นยนต์ และแบบทดสอบวัดผลวิทยาการคำนวณ'}
            </h3>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            <span>จำนวนด่านหลัก 100 ด่าน</span>
            <span aria-hidden="true"> · </span>
            <span>7 บทเรียน</span>
            <span aria-hidden="true"> · </span>
            <span>ข้อสอบ 15 ข้อ</span>
          </div>
        </div>

        {/* Student Name / Class / Number Box when in Student Edition */}
        {edition === 'student' && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs sm:text-sm font-semibold text-slate-800">
            <div className="sm:col-span-6">
              ชื่อ-นามสกุล: <span className="text-slate-400">____________________________________</span>
            </div>
            <div className="sm:col-span-3">
              ชั้นมัธยมศึกษาปีที่: <span className="text-slate-400">___________</span>
            </div>
            <div className="sm:col-span-3">
              เลขที่: <span className="text-slate-400">___________</span>
            </div>
          </div>
        )}

        {/* Section 01: Codebase Architecture Audit (Teacher Edition) */}
        {showAudit && (
          <section className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4648CC]">
                <Code2 className="w-4 h-4" />
                <span>ส่วนที่ 1 · รายงานตรวจสอบโครงสร้างการเขียนโค้ด</span>
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900">
                01. {CODEBASE_AUDIT_REPORT.title}
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {CODEBASE_AUDIT_REPORT.overallVerdict}
              </p>
            </div>

            {/* Key Engineering Highlights */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-slate-800">
                จุดเด่นทางสถาปัตยกรรมและความเสถียรของโค้ดชุดนี้:
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                {CODEBASE_AUDIT_REPORT.highlights.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* 5 Architectural Layers Table */}
            <div className="grid grid-cols-1 gap-3">
              {CODEBASE_AUDIT_REPORT.layers.map((layer) => (
                <div
                  key={layer.id}
                  className="border border-slate-200 rounded-xl p-4 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <h5 className="text-sm font-bold text-slate-900">
                      {layer.layerName}
                    </h5>
                    <span className="text-xs font-mono text-slate-500">
                      โมดูลหลัก: {layer.modulesSummary}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    <strong>หน้าที่รับผิดชอบ:</strong> {layer.responsibility}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    <strong>ความแข็งแกร่งของโค้ด:</strong> {layer.architecturalStrength}
                  </p>
                  <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                    <strong>แนวทางการแก้ไข/ต่อยอด:</strong> {layer.extensionGuideline}
                  </p>
                </div>
              ))}
            </div>

            {/* Workflow for creating new stages safely */}
            <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 space-y-2">
              <div className="text-xs sm:text-sm font-bold text-amber-950">
                ขั้นตอนการสร้างด่านใหม่โดยไม่กระทบระบบหลัก (Isolated Stage Creation Workflow):
              </div>
              <ul className="space-y-1 text-xs sm:text-sm text-amber-900">
                {CODEBASE_AUDIT_REPORT.howToCreateNewStageSteps.map((step, i) => (
                  <li key={i} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Section 02: 7 Curriculum Chapters & 11 Command Buttons */}
        {showCurriculum && (
          <section className="space-y-5 pt-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4648CC]">
                <BookOpen className="w-4 h-4" />
                <span>ส่วนที่ 2 · โครงสร้างเนื้อหาการสอนและใบความรู้</span>
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900">
                02. แผนการสอนและใบความรู้ 7 บทเรียน (ด่าน 1–100 แยกตามระดับชั้น ม.1–ม.5)
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {CURRICULUM_STAGE_RANGES.map((ch) => (
                <div
                  key={ch.id}
                  className="border border-slate-200 rounded-xl p-4 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 tabular-nums">
                      <span className="font-bold text-slate-900">{ch.rangeLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>ระดับชั้น {ch.gradeTag}</span>
                      <span aria-hidden="true">·</span>
                      <span>เปิดใช้ {ch.unlockedBlocks.length} ปุ่มคำสั่ง</span>
                    </div>
                    <h5 className="text-sm sm:text-base font-bold text-slate-900">
                      {ch.title}
                    </h5>
                    <p className="text-xs font-semibold text-slate-700">
                      หัวใจหลัก: {ch.coreConcept}
                    </p>
                    <ul className="space-y-1 text-xs text-slate-600 list-disc list-inside">
                      {ch.whatItTeaches.map((pt, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {pt}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                    <div className="font-mono text-[11px] text-slate-500">
                      ปุ่มคำสั่ง: {ch.unlockedBlocks.join(', ')}
                    </div>
                    {edition === 'teacher' && (
                      <div className="text-slate-600">
                        <strong>แนวทางออกแบบโจทย์:</strong> {ch.designGuide}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* 11 Command Buttons Table */}
            <div className="space-y-2.5 pt-2">
              <h5 className="text-sm sm:text-base font-bold text-slate-900">
                ตารางอ้างอิงปุ่มฟังก์ชันคำสั่งหุ่นยนต์ทั้ง 11 ปุ่มในเกม
              </h5>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      <th className="py-2.5 px-3 font-bold">ชื่อปุ่มคำสั่ง</th>
                      <th className="py-2.5 px-3 font-bold">รหัสบล็อก</th>
                      <th className="py-2.5 px-3 font-bold">ด่านที่ปลดล็อก</th>
                      <th className="py-2.5 px-3 font-bold">การทำงานของหุ่นยนต์</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {COMMAND_BUTTONS_REFERENCE.map((cmd) => (
                      <tr key={cmd.type} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                          {cmd.shortLabel} ({cmd.name})
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                          {cmd.type}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap tabular-nums">
                          {cmd.unlockRange}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 leading-relaxed">
                          {cmd.behavior}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 11 Board Mechanics Table */}
            <div className="space-y-2.5 pt-2">
              <h5 className="text-sm sm:text-base font-bold text-slate-900">
                ตารางสัญลักษณ์ช่องกระดานและรหัสแผนที่ ASCII ทั้ง 11 ชนิด
              </h5>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      <th className="py-2.5 px-3 font-bold">รหัส ASCII</th>
                      <th className="py-2.5 px-3 font-bold">ชื่อช่องบนกระดาน</th>
                      <th className="py-2.5 px-3 font-bold">กติกาและกลไกการทำงาน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {TILE_MECHANICS_REFERENCE.map((tile) => (
                      <tr key={tile.tile} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">
                          &apos;{tile.asciiChar}&apos; ({tile.tile})
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-800 whitespace-nowrap">
                          {tile.name}
                        </td>
                        <td className="py-2 px-3 text-slate-700 leading-relaxed">
                          {tile.ruleSummary}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Section 03: 15-Question 4-Choice Exam Bank */}
        {showExam && (
          <section className="space-y-4 pt-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4648CC]">
                <FileCheck2 className="w-4 h-4" />
                <span>
                  ส่วนที่ 3 ·{' '}
                  {edition === 'teacher'
                    ? 'ข้อสอบวัดผลปรนัย 4 ตัวเลือก พร้อมเฉลยและคำอธิบาย'
                    : 'กระดาษคำถามแบบทดสอบปรนัย 4 ตัวเลือก (15 ข้อ)'}
                </span>
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900">
                03. ข้อสอบมาตรฐานวิชาวิทยาการคำนวณ (จำนวน 15 ข้อ ครอบคลุม ม.1–ม.5)
              </h4>
            </div>

            <div className="space-y-3.5">
              {CURRICULUM_EXAM_QUESTIONS.map((q) => (
                <div
                  key={q.number}
                  className="border border-slate-200 rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-bold text-slate-900 tabular-nums">
                      ข้อที่ {q.number} · {q.topic}
                    </span>
                    <span className="tabular-nums">
                      {q.chapterRange} · ระดับชั้น {q.gradeLevel}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-relaxed">
                    {q.question}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {q.options.map((opt, idx) => {
                      const isCorrect = idx === q.correctIndex;
                      const highlightCorrect = edition === 'teacher' && isCorrect;
                      return (
                        <div
                          key={idx}
                          className={`px-3 py-2 rounded-lg border text-xs leading-relaxed ${
                            highlightCorrect
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                              : 'bg-slate-50/70 border-slate-200 text-slate-800'
                          }`}
                        >
                          <span className="font-mono mr-1.5">
                            {highlightCorrect ? '[✓]' : '[ ]'} {CHOICE_LABELS[idx]}.
                          </span>
                          <span>{opt}</span>
                        </div>
                      );
                    })}
                  </div>

                  {edition === 'teacher' && (
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-700 leading-relaxed">
                      <strong className="text-emerald-800">
                        เฉลยข้อ {CHOICE_LABELS[q.correctIndex]}:
                      </strong>{' '}
                      {q.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Section 04: 100-Point 3-Star Practical Coding Rubric */}
        {showRubric && (
          <section className="space-y-4 pt-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[#4648CC]">
                <CheckCircle2 className="w-4 h-4" />
                <span>ส่วนที่ 4 · เกณฑ์การวัดผลสอบปฏิบัติ (Scoring Rubric)</span>
              </div>
              <h4 className="text-base sm:text-lg font-bold text-slate-900">
                04. ตารางเกณฑ์การให้คะแนนสอบปฏิบัติเขียนโปรแกรมหุ่นยนต์ (เต็ม 100 คะแนน)
              </h4>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-800">
                    <th className="py-3 px-3 font-bold">ประเด็นการประเมิน</th>
                    <th className="py-3 px-3 font-bold whitespace-nowrap">น้ำหนัก</th>
                    <th className="py-3 px-3 font-bold">ดีเยี่ยม (3 ดาว)</th>
                    <th className="py-3 px-3 font-bold">ดี (2 ดาว)</th>
                    <th className="py-3 px-3 font-bold">พอใช้ (1 ดาว)</th>
                    <th className="py-3 px-3 font-bold">ต้องปรับปรุง</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {PRACTICAL_CODING_RUBRICS.map((rub, idx) => (
                    <tr key={idx} className="align-top hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-bold text-slate-900">
                        {rub.criterion}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {rub.weightPoints} คะแนน
                      </td>
                      <td className="py-3 px-3 text-emerald-900 leading-relaxed">
                        {rub.excellent3Star}
                      </td>
                      <td className="py-3 px-3 text-slate-700 leading-relaxed">
                        {rub.good2Star}
                      </td>
                      <td className="py-3 px-3 text-slate-600 leading-relaxed">
                        {rub.fair1Star}
                      </td>
                      <td className="py-3 px-3 text-slate-500 leading-relaxed">
                        {rub.needsImprovement}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
