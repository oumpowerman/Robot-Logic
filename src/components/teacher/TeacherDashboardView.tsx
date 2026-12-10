import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Download,
  FileText,
  GraduationCap,
  Plus,
  Search,
  Star,
  Users,
} from 'lucide-react';
import type {
  HomeworkAssignment,
  HomeworkSubmission,
  LeaderboardEntry,
} from '../../types/game.ts';
import { BaseModal } from '../ui/BaseModal.tsx';
import { RobotSprite } from '../game/RobotSprite.tsx';
import { TeacherSolutionGuideModal } from '../modals/TeacherSolutionGuideModal.tsx';
import { TeachingDocumentPanel } from '../sandbox/TeachingDocumentPanel.tsx';
import { SchoolClassroomManager } from './SchoolClassroomManager.tsx';
import type { UserProfile } from '../../types/game.ts';

interface TeacherDashboardViewProps {
  profile?: UserProfile;
  authFetch?: (url: string, init?: RequestInit) => Promise<any>;
  students: LeaderboardEntry[];
  assignments: HomeworkAssignment[];
  submissions: HomeworkSubmission[];
  onlineCount: number;
  onCreateAssignment: (payload: {
    title: string;
    description: string;
    classroom: string;
    targetStage: number;
    maxBlocks: number;
    dueDate: string;
  }) => Promise<void>;
  onGradeSubmission: (payload: {
    submissionId: number;
    grade: number;
    teacherFeedback: string;
  }) => Promise<void>;
  onLoadStageSolution: (target: number | 'daily') => void;
}

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  profile,
  authFetch,
  students,
  assignments,
  submissions,
  onlineCount,
  onCreateAssignment,
  onGradeSubmission,
  onLoadStageSolution,
}) => {
  const [gradeFilter, setGradeFilter] = useState<'ทุกห้อง' | 'ม.1' | 'ม.2' | 'ม.3' | 'ม.4' | 'ม.5'>('ทุกห้อง');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectStudent, setInspectStudent] = useState<LeaderboardEntry | null>(null);
  const [solutionGuideOpen, setSolutionGuideOpen] = useState(false);
  const [curriculumDocOpen, setCurriculumDocOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwClass, setHwClass] = useState('ม.1/1');
  const [hwStage, setHwStage] = useState(5);
  const [hwMaxBlocks, setHwMaxBlocks] = useState(10);
  const [hwDue, setHwDue] = useState('2026-12-20');
  const [formError, setFormError] = useState<string | null>(null);

  const [gradingSub, setGradingSub] = useState<HomeworkSubmission | null>(null);
  const [gradeScore, setGradeScore] = useState(95);
  const [gradeNote, setGradeNote] = useState('ออกแบบอัลกอริทึมได้กระชับและมีประสิทธิภาพดีมาก!');

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const matchGrade = gradeFilter === 'ทุกห้อง' || s.classroom.startsWith(gradeFilter);
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        s.displayName.toLowerCase().includes(q) ||
        s.classroom.toLowerCase().includes(q);
      return matchGrade && matchQuery;
    });
  }, [students, gradeFilter, searchQuery]);

  const avgStage = useMemo(() => {
    if (filteredStudents.length === 0) return 0;
    const sum = filteredStudents.reduce((acc, s) => acc + s.highestStage, 0);
    return Math.round(sum / filteredStudents.length);
  }, [filteredStudents]);

  const avgStars = useMemo(() => {
    if (filteredStudents.length === 0) return 0;
    const sum = filteredStudents.reduce((acc, s) => acc + s.totalStars, 0);
    return Math.round(sum / filteredStudents.length);
  }, [filteredStudents]);

  const pendingCount = submissions.filter((s) => s.status !== 'graded').length;

  const exportCsv = () => {
    const header = 'ชื่อนักเรียน,ห้องเรียน,ด่านสูงสุด,ดาวสะสม,คะแนนรวม,ชนะ1v1,สถิติรายวัน\n';
    const rows = filteredStudents
      .map(
        (s) =>
          `"${s.displayName.replace(/"/g, '""')}",${s.classroom},${s.highestStage},${s.totalStars},${s.totalScore},${s.duelWins},${s.dailyStreak}`
      )
      .join('\n');
    const blob = new Blob([`\uFEFF${header}${rows}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `robologic-progress-${gradeFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateHw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim() || !hwDesc.trim()) {
      setFormError('กรุณากรอกชื่อใบงานและคำชี้แจงให้ครบถ้วน');
      return;
    }
    setFormError(null);
    await onCreateAssignment({
      title: hwTitle.trim(),
      description: hwDesc.trim(),
      classroom: hwClass,
      targetStage: hwStage,
      maxBlocks: hwMaxBlocks,
      dueDate: hwDue,
    });
    setHwTitle('');
    setHwDesc('');
    setCreateOpen(false);
  };

  const handleSaveGrade = async () => {
    if (!gradingSub) return;
    await onGradeSubmission({
      submissionId: gradingSub.id,
      grade: gradeScore,
      teacherFeedback: gradeNote.trim(),
    });
    setGradingSub(null);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-3.5 sm:space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="text-lg sm:text-2xl font-bold text-slate-800 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6 text-[#0F766E] shrink-0" />
            แดชบอร์ดสรุปผลการเรียนสำหรับคุณครู
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            ติดตามพัฒนาการตรรกะการเขียนโปรแกรมรายบุคคล สมุดเฉลย 100 ด่าน ตรวจการบ้าน และส่งออกรายงานผล
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setCurriculumDocOpen(true)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs sm:text-sm font-bold min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4 shrink-0" />
            <span>เอกสารการสอน & ข้อสอบ PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setSolutionGuideOpen(true)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#0F766E] hover:bg-[#0D9488] text-white text-xs sm:text-sm font-bold min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>สมุดเฉลย 100 ด่าน</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs sm:text-sm font-bold min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>สั่งการบ้านใหม่</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0] text-xs sm:text-sm font-semibold min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>ดาวน์โหลด CSV</span>
          </button>
        </div>
      </div>

      {/* School Package Quota & Classroom Join Code Manager */}
      {profile && authFetch && (
        <SchoolClassroomManager profile={profile} authFetch={authFetch} />
      )}

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-4">
          <div className="text-xs font-medium text-slate-500">นักเรียนในรายการ</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-slate-800 tabular-nums mt-1">
            {filteredStudents.length}
          </div>
          <div className="text-[11px] sm:text-xs text-emerald-600 mt-1 tabular-nums">
            ออนไลน์ขณะนี้ {onlineCount} คน
          </div>
        </div>
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-4">
          <div className="text-xs font-medium text-slate-500">ด่านเฉลี่ยที่ผ่าน</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-[#5658E5] tabular-nums mt-1">
            {avgStage}/100
          </div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1">ความก้าวหน้ารวมห้องเรียน</div>
        </div>
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-4">
          <div className="text-xs font-medium text-slate-500">ดาวสะสมเฉลี่ย</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-amber-500 tabular-nums mt-1">
            {avgStars}
          </div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1">วัดความกระชับของอัลกอริทึม</div>
        </div>
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-4">
          <div className="text-xs font-medium text-slate-500">การบ้านรอตรวจ</div>
          <div className="font-display text-2xl sm:text-3xl font-bold text-rose-500 tabular-nums mt-1">
            {pendingCount}
          </div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1">
            ใบงานทั้งหมด {assignments.length} ชิ้น
          </div>
        </div>
      </div>

      {/* Individual Student Progress Table */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <h3 className="text-sm sm:text-base font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-[#5658E5]" />
            พัฒนาการนักเรียนรายบุคคล
          </h3>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial min-w-[180px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <label htmlFor="teacher-student-search" className="sr-only">
                ค้นหานักเรียน
              </label>
              <input
                id="teacher-student-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อหรือห้อง..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8FAFF] border border-[#D6E0F2] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#5658E5] min-h-[40px]"
              />
            </div>

            <div className="grid grid-cols-6 sm:flex items-center gap-1 p-1 bg-[#F3F6FD] rounded-xl border border-[#E2E8F5] w-full sm:w-auto">
              {(['ทุกห้อง', 'ม.1', 'ม.2', 'ม.3', 'ม.4', 'ม.5'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`px-2 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-center truncate min-h-[34px] ${
                    gradeFilter === g ? 'bg-white text-[#5658E5] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="py-12 px-4 text-center text-slate-400">
            <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-600">ยังไม่มีข้อมูลนักเรียนในห้องเรียนนี้</p>
            <p className="text-xs text-slate-400 mt-1">
              เมื่อนักเรียนเข้าสู่ระบบหรือเริ่มส่งงาน ข้อมูลผลการเรียนจะปรากฏขึ้นที่นี่โดยอัตโนมัติ
            </p>
          </div>
        ) : (
          <>
            {/* Mobile View: Clean Card Rows with Zero Horizontal Scroll */}
            <div className="md:hidden divide-y divide-[#F1F5FA]">
              {filteredStudents.map((stu) => {
                const pct = Math.min(100, Math.round((stu.highestStage / 100) * 100));
                return (
                  <div
                key={stu.uid}
                className="py-3 flex flex-col gap-2 hover:bg-[#FAFBFD]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <RobotSprite config={stu.robotConfig} size={36} />
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 text-xs sm:text-sm truncate">
                        {stu.displayName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {stu.classroom} · {stu.totalScore.toLocaleString()} แต้ม
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectStudent(stu)}
                    className="px-3 py-1.5 rounded-xl bg-[#F3F6FD] hover:bg-[#E4ECFA] text-xs font-semibold text-slate-700 min-h-[36px] shrink-0"
                  >
                    ดูรายงาน
                  </button>
                </div>
                <div className="flex items-center gap-2 pl-1">
                  <div className="flex-1 h-2 rounded-full bg-[#EEF2FA] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#5658E5]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-600 shrink-0">
                    ด่าน {stu.highestStage}/100 ({pct}%)
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tablet / Desktop View: Full Data Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EEF2FA] text-xs font-semibold text-slate-500">
                <th className="py-3 px-3">นักเรียน</th>
                <th className="py-3 px-3">ห้อง</th>
                <th className="py-3 px-3">ความคืบหน้า (100 ด่าน)</th>
                <th className="py-3 px-3 text-right">ดาว</th>
                <th className="py-3 px-3 text-right">คะแนนรวม</th>
                <th className="py-3 px-3 text-right">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5FA] text-sm">
              {filteredStudents.map((stu) => {
                const pct = Math.min(100, Math.round((stu.highestStage / 100) * 100));
                return (
                  <tr key={stu.uid} className="hover:bg-[#FAFBFD]">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <RobotSprite config={stu.robotConfig} size={36} />
                        <span className="font-semibold text-slate-800">{stu.displayName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{stu.classroom}</td>
                    <td className="py-3 px-3 w-64">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2.5 rounded-full bg-[#EEF2FA] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#5658E5]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono-num text-slate-600 shrink-0 tabular-nums">
                          ด่าน {stu.highestStage}/100 ({pct}%)
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-amber-600">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {stu.totalStars}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-bold text-[#5658E5]">
                      {stu.totalScore.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setInspectStudent(stu)}
                        className="px-3 py-1.5 rounded-xl bg-[#F3F6FD] hover:bg-[#E4ECFA] text-xs font-semibold text-slate-700 min-h-[36px]"
                      >
                        ดูรายงาน
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
        )}
      </div>

      {/* Homework Submissions Review Queue */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-5 space-y-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-800 flex items-center gap-2">
          <CheckSquare className="w-5 h-5 text-[#10B981]" />
          รายการส่งการบ้านจากนักเรียน ({submissions.length})
        </h3>
        {submissions.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            ยังไม่มีงานที่นักเรียนส่งเข้ามาในขณะนี้
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="p-3.5 sm:p-4 rounded-2xl border border-[#E2E8F5] bg-[#FAFBFD] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-800 truncate">
                    {sub.studentName} ({sub.classroom})
                  </div>
                  <div className="text-xs text-slate-500">
                    ด่าน #{sub.stageNumber} · ใช้ไป {sub.blocksCount} บล็อก ·{' '}
                    {sub.status === 'graded' ? `ตรวจแล้ว (${sub.grade}/100)` : 'รอตรวจ'}
                  </div>
                  {sub.note && (
                    <p className="text-xs text-slate-600 mt-1 truncate">{sub.note}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGradingSub(sub);
                    setGradeScore(sub.grade ?? 95);
                    setGradeNote(sub.teacherFeedback || 'ออกแบบลำดับคำสั่งได้ดีมาก!');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#5658E5] text-white text-xs font-bold shrink-0 min-h-[40px]"
                >
                  {sub.status === 'graded' ? 'แก้คะแนน' : 'ตรวจให้คะแนน'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Individual Student Report Modal */}
      <BaseModal
        isOpen={Boolean(inspectStudent)}
        onClose={() => setInspectStudent(null)}
        title={`รายงานพัฒนาการ: ${inspectStudent?.displayName ?? ''}`}
        subtitle={`ห้องเรียน ${inspectStudent?.classroom ?? ''}`}
        size="sm"
        compact
      >
        {inspectStudent && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F4F6FF] border border-[#DCE3FA]">
              <RobotSprite config={inspectStudent.robotConfig} size={46} />
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-bold text-slate-800 truncate">{inspectStudent.displayName}</div>
                <div className="text-[11px] text-slate-600 font-mono-num tabular-nums">
                  ด่าน {inspectStudent.highestStage}/100 · คะแนน {inspectStudent.totalScore.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-600 tabular-nums">
                  ชนะ 1v1: {inspectStudent.duelWins} ครั้ง · ต่อเนื่อง {inspectStudent.dailyStreak} วัน
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-700">ประเมินทักษะวิทยาการคำนวณ</div>
              {[
                { label: 'ลำดับคำสั่งพื้นฐาน (Sequence)', val: Math.min(100, inspectStudent.highestStage * 5) },
                { label: 'การวนซ้ำและรูปแบบ (Loops)', val: Math.min(100, Math.max(20, (inspectStudent.highestStage - 15) * 4)) },
                { label: 'ตรรกะและประตูคำถาม (Logic Quiz)', val: Math.min(100, Math.max(15, (inspectStudent.highestStage - 30) * 3.5)) },
                { label: 'เงื่อนไขและฟังก์ชัน (If & Fn1)', val: Math.min(100, Math.max(10, (inspectStudent.highestStage - 50) * 3)) },
              ].map((skill) => (
                <div key={skill.label} className="space-y-0.5">
                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span>{skill.label}</span>
                    <span className="font-mono-num font-semibold tabular-nums">{Math.round(skill.val)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#EEF2FA] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#10B981]"
                      style={{ width: `${Math.round(skill.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </BaseModal>

      {/* Create Homework Assignment Modal */}
      <BaseModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="สร้างใบงานการบ้านใหม่"
        size="sm"
        compact
      >
        <form onSubmit={handleCreateHw} className="space-y-2.5">
          {formError && (
            <div className="p-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
              {formError}
            </div>
          )}
          <div>
            <label htmlFor="hw-title" className="block text-[11px] font-bold text-slate-700 mb-0.5">
              ชื่อใบงาน
            </label>
            <input
              id="hw-title"
              type="text"
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder="เช่น ใบงานที่ 4: เขาวงกตและเงื่อนไข"
              className="w-full px-3 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm"
            />
          </div>
          <div>
            <label htmlFor="hw-desc" className="block text-[11px] font-bold text-slate-700 mb-0.5">
              คำชี้แจง
            </label>
            <textarea
              id="hw-desc"
              rows={2}
              value={hwDesc}
              onChange={(e) => setHwDesc(e.target.value)}
              placeholder="ระบุเป้าหมายของด่านหรือเทคนิคที่ต้องการให้นักเรียนฝึก"
              className="w-full px-3 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label htmlFor="hw-class" className="block text-[11px] font-bold text-slate-700 mb-0.5">ห้อง</label>
              <select
                id="hw-class"
                value={hwClass}
                onChange={(e) => setHwClass(e.target.value)}
                className="w-full px-2 py-1.5 rounded-xl border border-[#D6E0F2] text-xs bg-white"
              >
                <option value="ทุกห้อง">ทุกห้อง</option>
                <option value="ม.1/1">ม.1/1</option>
                <option value="ม.2/1">ม.2/1</option>
                <option value="ม.3/1">ม.3/1</option>
                <option value="ม.4/1">ม.4/1</option>
                <option value="ม.5/1">ม.5/1</option>
              </select>
            </div>
            <div>
              <label htmlFor="hw-stage" className="block text-[11px] font-bold text-slate-700 mb-0.5">ด่าน</label>
              <input
                id="hw-stage"
                type="number"
                min={1}
                max={100}
                value={hwStage}
                onChange={(e) => setHwStage(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded-xl border border-[#D6E0F2] text-xs font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="hw-max" className="block text-[11px] font-bold text-slate-700 mb-0.5">บล็อกสูงสุด</label>
              <input
                id="hw-max"
                type="number"
                min={3}
                max={30}
                value={hwMaxBlocks}
                onChange={(e) => setHwMaxBlocks(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded-xl border border-[#D6E0F2] text-xs font-mono-num"
              />
            </div>
            <div>
              <label htmlFor="hw-due" className="block text-[11px] font-bold text-slate-700 mb-0.5">กำหนดส่ง</label>
              <input
                id="hw-due"
                type="date"
                value={hwDue}
                onChange={(e) => setHwDue(e.target.value)}
                className="w-full px-1.5 py-1.5 rounded-xl border border-[#D6E0F2] text-[11px] font-mono-num"
              />
            </div>
          </div>
          <div className="flex justify-end gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 min-h-[36px]"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#5658E5] text-white text-xs sm:text-sm font-bold min-h-[38px]"
            >
              ประกาศการบ้าน
            </button>
          </div>
        </form>
      </BaseModal>

      {/* Grade Submission Modal */}
      <BaseModal
        isOpen={Boolean(gradingSub)}
        onClose={() => setGradingSub(null)}
        title={`ตรวจงานของ ${gradingSub?.studentName ?? ''}`}
        subtitle={`ด่าน #${gradingSub?.stageNumber ?? ''} · ใช้ไป ${gradingSub?.blocksCount ?? 0} บล็อก`}
        size="sm"
        compact
        footer={
          <button
            type="button"
            onClick={handleSaveGrade}
            className="px-4 py-2 rounded-xl bg-[#10B981] text-white text-xs sm:text-sm font-bold min-h-[38px]"
          >
            บันทึกคะแนน
          </button>
        }
      >
        <div className="space-y-2.5">
          <div>
            <label htmlFor="grade-score" className="block text-[11px] font-bold text-slate-700 mb-0.5">
              คะแนน (0–100)
            </label>
            <input
              id="grade-score"
              type="number"
              min={0}
              max={100}
              value={gradeScore}
              onChange={(e) => setGradeScore(Number(e.target.value))}
              className="w-full px-3 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm font-mono-num"
            />
          </div>
          <div>
            <label htmlFor="grade-feedback" className="block text-[11px] font-bold text-slate-700 mb-0.5">
              ข้อเสนอแนะถึงนักเรียน
            </label>
            <textarea
              id="grade-feedback"
              rows={2}
              value={gradeNote}
              onChange={(e) => setGradeNote(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm"
            />
          </div>
        </div>
      </BaseModal>

      {/* 100-Stage Solution Guidebook Modal */}
      <TeacherSolutionGuideModal
        isOpen={solutionGuideOpen}
        onClose={() => setSolutionGuideOpen(false)}
        onLoadAndJumpToStage={onLoadStageSolution}
      />

      {/* Codebase Audit, Curriculum Lesson Plans & Dual-Edition PDF Exam Suite Modal */}
      <BaseModal
        isOpen={curriculumDocOpen}
        onClose={() => setCurriculumDocOpen(false)}
        title="รายงานโครงสร้างโค้ด แผนการสอน ใบความรู้ และข้อสอบ PDF (ฉบับครู & นักเรียน)"
        size="5xl"
      >
        <TeachingDocumentPanel defaultEdition="teacher" />
      </BaseModal>
    </div>
  );
};
