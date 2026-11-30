import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, MessageSquare, Play, Send } from 'lucide-react';
import type {
  ChatMessage,
  CodeBlock,
  HomeworkAssignment,
  HomeworkSubmission,
  UserProfile,
} from '../../types/game.ts';
import { countCodeBlocks } from '../../game/engine.ts';
import { BaseModal } from '../ui/BaseModal.tsx';
import { soundEngine } from '../../game/sound.ts';

interface ClassroomHubViewProps {
  profile: UserProfile;
  assignments: HomeworkAssignment[];
  submissions: HomeworkSubmission[];
  chatByGroup: Record<string, ChatMessage[]>;
  currentStage: number;
  currentProgram: CodeBlock[];
  activeGroup: string;
  onSelectGroup: (groupId: string) => void;
  onSendMessage: (groupId: string, text: string) => Promise<void>;
  onSubmitHomework: (params: {
    assignmentId: number;
    stageNumber: number;
    blocksJson: string;
    blocksCount: number;
    note: string;
  }) => Promise<void>;
  onJumpToStage: (stageNumber: number) => void;
}

export const CHAT_GROUPS = [
  { id: 'm1-group', label: 'กลุ่มย่อย ม.1/1' },
  { id: 'm2-group', label: 'กลุ่มย่อย ม.2/1' },
  { id: 'm3-group', label: 'กลุ่มย่อย ม.3/1' },
  { id: 'm4-group', label: 'กลุ่มย่อย ม.4/1' },
  { id: 'm5-group', label: 'กลุ่มย่อย ม.5/1' },
  { id: 'teacher-clinic', label: 'ห้องปรึกษาครู' },
];

export const ClassroomHubView: React.FC<ClassroomHubViewProps> = ({
  profile,
  assignments,
  submissions,
  chatByGroup,
  currentStage,
  currentProgram,
  activeGroup,
  onSelectGroup,
  onSendMessage,
  onSubmitHomework,
  onJumpToStage,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const [submitTarget, setSubmitTarget] = useState<HomeworkAssignment | null>(null);
  const [submitNote, setSubmitNote] = useState('');
  const [submittingHw, setSubmittingHw] = useState(false);
  const [hwFeedback, setHwFeedback] = useState<string | null>(null);

  const messagesFeedRef = useRef<HTMLDivElement | null>(null);
  const messages = chatByGroup[activeGroup] ?? [];

  useEffect(() => {
    const el = messagesFeedRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, activeGroup]);

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || sendingChat) return;
    setSendingChat(true);
    try {
      await onSendMessage(activeGroup, trimmed);
      setChatInput('');
      soundEngine.playClick();
    } finally {
      setSendingChat(false);
    }
  };

  const handleConfirmHomework = async () => {
    if (!submitTarget) return;
    setSubmittingHw(true);
    try {
      const blocksToSend = currentProgram;
      await onSubmitHomework({
        assignmentId: submitTarget.id,
        stageNumber: submitTarget.targetStage,
        blocksJson: JSON.stringify(blocksToSend),
        blocksCount: countCodeBlocks(blocksToSend),
        note: submitNote.trim() || `ส่งคำตอบจากด่านที่ ${currentStage}`,
      });
      soundEngine.playVictory();
      setHwFeedback(`ส่ง "${submitTarget.title}" เรียบร้อยแล้ว!`);
      setSubmitTarget(null);
      setSubmitNote('');
    } finally {
      setSubmittingHw(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5">
      {/* Left: Homework Assignments & Submissions */}
      <div className="lg:col-span-6 bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-5 flex flex-col gap-3.5 sm:gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#5658E5] shrink-0" />
              ระบบส่งการบ้านห้องเรียน
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แนบบล็อกโค้ดจากด่านที่เขียนส่งให้คุณครูตรวจและให้คะแนนได้ทันที
            </p>
          </div>
        </div>

        {hwFeedback && (
          <div className="p-3 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs sm:text-sm font-medium text-[#065F46] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{hwFeedback}</span>
          </div>
        )}

        <div className="space-y-3 overflow-y-auto scroll-touch max-h-[420px] lg:max-h-[calc(100dvh-230px)] pr-1">
          {assignments.length === 0 ? (
            <div className="py-12 px-4 rounded-2xl border-2 border-dashed border-[#E2E8F5] bg-[#FAFBFD] text-center text-slate-400">
              <BookOpen className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-600">ยังไม่มีการบ้านที่สั่งในขณะนี้</p>
              <p className="text-xs text-slate-400 mt-1">
                เมื่อคุณครูสั่งการบ้านใหม่ผ่านแดชบอร์ด จะปรากฏขึ้นที่นี่โดยอัตโนมัติ
              </p>
            </div>
          ) : (
            assignments.map((hw) => {
            const mySub = submissions.find(
              (s) => s.assignmentId === hw.id && s.studentUid === profile.uid
            );
            return (
              <div
                key={hw.id}
                className="p-4 rounded-2xl bg-[#FAFBFD] border border-[#E2E8F5] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500">
                      {hw.classroom} · ด่านเป้าหมาย #{hw.targetStage} · ส่งภายใน {hw.dueDate}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-800 mt-0.5">
                      {hw.title}
                    </h3>
                  </div>
                  {mySub && (
                    <span className="text-xs font-bold text-emerald-700 whitespace-nowrap">
                      {mySub.status === 'graded' ? `ได้ ${mySub.grade}/100` : 'ส่งแล้ว'}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {hw.description}
                </p>

                {mySub?.teacherFeedback && (
                  <div className="p-2.5 rounded-xl bg-[#EEF2FF] text-xs text-slate-700">
                    <strong>ความเห็นคุณครู:</strong> {mySub.teacherFeedback}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onJumpToStage(hw.targetStage)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#D6E0F2] hover:bg-[#EEF2FF] text-slate-700 text-xs font-semibold min-h-[40px]"
                  >
                    <Play className="w-3.5 h-3.5 text-[#5658E5]" />
                    เปิดด่าน #{hw.targetStage}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmitTarget(hw)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs font-bold min-h-[40px]"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {mySub ? 'ส่งแก้ไขใหม่' : 'ส่งการบ้าน'}
                  </button>
                </div>
              </div>
            );
          })
        )}
        </div>
      </div>

      {/* Right: Real-Time Small-Group Chat */}
      <div className="lg:col-span-6 bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-5 flex flex-col h-[460px] sm:h-[540px] lg:h-[calc(100dvh-132px)] min-h-[420px]">
        <div className="space-y-2.5 pb-3 border-b border-[#EEF2FA]">
          <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-[#10B981] shrink-0" />
            แชทกลุ่มย่อยและห้องปรึกษาครู
          </h2>
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 pb-1">
            {CHAT_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGroup(g.id)}
                className={`px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors min-h-[38px] text-center truncate ${
                  activeGroup === g.id
                    ? 'bg-[#10B981] text-white border-[#10B981]'
                    : 'bg-[#F8FAFF] text-slate-600 border-[#E2E8F5] hover:bg-[#ECFDF5]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Messages Feed */}
        <div
          ref={messagesFeedRef}
          className="flex-1 min-h-0 overflow-y-auto scroll-touch py-3 sm:py-4 space-y-3 pr-1"
        >
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-400">
              เริ่มพิมพ์คำถามหรือแลกเปลี่ยนไอเดียกับเพื่อนและคุณครูได้เลย
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderUid === profile.uid;
              const isTeacher = msg.senderRole === 'teacher';
              return (
                <div
                  key={String(msg.id)}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="text-[11px] text-slate-500 mb-1 px-1">
                    {msg.senderName} {isTeacher ? '· คุณครู' : ''}
                  </div>
                  <div
                    className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                      isMine
                        ? 'bg-[#5658E5] text-white rounded-br-md'
                        : isTeacher
                          ? 'bg-[#ECFDF5] border border-[#A7F3D0] text-slate-800 rounded-bl-md'
                          : 'bg-[#F3F6FD] text-slate-800 rounded-bl-md'
                    }`}
                  >
                    {msg.message}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Composer */}
        <form onSubmit={handleChatSubmit} className="pt-3 border-t border-[#EEF2FA] flex gap-2">
          <label htmlFor="group-chat-input" className="sr-only">
            พิมพ์ข้อความถึงกลุ่มย่อย
          </label>
          <input
            id="group-chat-input"
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="พิมพ์ข้อความปรึกษาเพื่อนหรือคุณครู..."
            maxLength={350}
            className="flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl bg-[#F8FAFF] border border-[#D6E0F2] text-sm focus:outline-none focus:ring-2 focus:ring-[#5658E5]"
          />
          <button
            type="submit"
            disabled={!chatInput.trim() || sendingChat}
            className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-[#5658E5] hover:bg-[#4648CC] disabled:opacity-45 text-white font-bold text-sm min-h-[46px] whitespace-nowrap shrink-0"
          >
            ส่งข้อความ
          </button>
        </form>
      </div>

      {/* Homework Submission Modal (BaseModal) */}
      <BaseModal
        isOpen={Boolean(submitTarget)}
        onClose={() => setSubmitTarget(null)}
        title="ส่งการบ้านพร้อมโค้ดบล็อก"
        subtitle={submitTarget?.title}
        size="sm"
        compact
        footer={
          <>
            <button
              type="button"
              onClick={() => setSubmitTarget(null)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 min-h-[36px]"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={submittingHw}
              onClick={handleConfirmHomework}
              className="px-4 py-2 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs sm:text-sm font-bold min-h-[38px]"
            >
              {submittingHw ? 'กำลังส่ง...' : 'ยืนยันส่งการบ้าน'}
            </button>
          </>
        }
      >
        <div className="space-y-2.5">
          <div className="p-2.5 rounded-xl bg-[#F4F6FF] border border-[#DCE3FA] text-xs text-slate-700 leading-snug">
            <div>
              <strong>ด่านเป้าหมาย:</strong> ด่านที่ {submitTarget?.targetStage} (เกณฑ์ ≤{' '}
              {submitTarget?.maxBlocks} บล็อก)
            </div>
            <div className="mt-0.5">
              <strong>บล็อกโค้ดที่แนบ:</strong>{' '}
              {countCodeBlocks(currentProgram) > 0
                ? `${countCodeBlocks(currentProgram)} บล็อก`
                : 'ชุดคำสั่งพื้นฐาน 4 บล็อก'}
            </div>
          </div>

          <div>
            <label
              htmlFor="hw-student-note"
              className="block text-[11px] font-bold text-slate-700 mb-1"
            >
              อธิบายแนวคิดอัลกอริทึม (ไม่บังคับ)
            </label>
            <textarea
              id="hw-student-note"
              rows={2}
              value={submitNote}
              onChange={(e) => setSubmitNote(e.target.value)}
              placeholder="เช่น ใช้บล็อกวนซ้ำ 3 รอบแทนการเดินหน้าทีละช่องเพื่อลดจำนวนบล็อก"
              className="w-full px-3 py-2 rounded-xl bg-[#FAFBFD] border border-[#D6E0F2] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#5658E5]"
            />
          </div>
        </div>
      </BaseModal>
    </div>
  );
};
