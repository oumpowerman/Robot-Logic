import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  KeyRound,
  Plus,
  Power,
  Sparkles,
} from 'lucide-react';
import type { SchoolQuotaSummary, UserProfile } from '../../types/game.ts';
import {
  formatQuotaCount,
  getPlanDefinition,
  isQuotaExceeded,
} from '../../shared/schoolPlans.ts';
import { apiUrl } from '../../lib/apiBase.ts';
import { BaseModal } from '../ui/BaseModal.tsx';

interface SchoolClassroomManagerProps {
  profile: UserProfile;
  authFetch: (url: string, init?: RequestInit) => Promise<any>;
}

export const SchoolClassroomManager: React.FC<SchoolClassroomManagerProps> = ({
  profile,
  authFetch,
}) => {
  const [summary, setSummary] = useState<SchoolQuotaSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('ม.1');
  const [creating, setCreating] = useState(false);

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradePlan, setUpgradePlan] = useState<'starter' | 'school' | 'enterprise'>('school');
  const [upgradeMessage, setUpgradeMessage] = useState('');
  const [upgradeSent, setUpgradeSent] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!profile.isCloudSynced) return;
    setLoading(true);
    setError(null);
    try {
      const data = await authFetch('/api/school/classrooms');
      setSummary(data as SchoolQuotaSummary);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลห้องเรียนได้');
    } finally {
      setLoading(false);
    }
  }, [authFetch, profile.isCloudSynced]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleCopy = (text: string) => {
    try {
      navigator.clipboard?.writeText(text);
      setCopiedCode(text);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {}
  };

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const data = await authFetch('/api/school/classrooms', {
        method: 'POST',
        body: JSON.stringify({
          name: roomName.trim(),
          gradeLevel,
        }),
      });
      if (data.summary) setSummary(data.summary as SchoolQuotaSummary);
      setRoomName('');
      setCreateOpen(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'สร้างห้องเรียนไม่สำเร็จ');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleClassroom = async (classroomId: number, nextActive: boolean) => {
    try {
      await authFetch(`/api/school/classrooms/${classroomId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextActive }),
      });
      await loadSummary();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'เปลี่ยนสถานะห้องเรียนไม่สำเร็จ');
    }
  };

  const handleRequestUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary) return;
    try {
      await fetch(apiUrl('/api/schools/inquiries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolName: `${summary.school.name} (${summary.school.code})`,
          contactName: profile.displayName,
          contactEmail: summary.school.contactEmail || profile.email || 'teacher@school.local',
          contactPhone: summary.school.contactPhone || '',
          requestedPlan: upgradePlan,
          estimatedClassrooms: Math.max(3, summary.usedClassrooms + 3),
          message: upgradeMessage || 'ต้องการอัปเกรดเพิ่มโควต้าห้องเรียนจากแดชบอร์ดครู',
        }),
      });
      setUpgradeSent(true);
    } catch {}
  };

  if (!profile.isCloudSynced) {
    return (
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#DCE4F5] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#5658E5]" />
            โหมดสาธิต (ยังไม่ผูกบัญชีโรงเรียน)
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            เข้าสู่ระบบด้วยบัญชีคุณครูของโรงเรียนเพื่อสร้างห้องเรียน รับรหัส Join Code 6 หลัก และตรวจสอบโควต้าแพ็คเกจ
          </p>
        </div>
      </div>
    );
  }

  if (loading && !summary) {
    return (
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#DCE4F5] p-5 text-sm text-slate-500">
        กำลังโหลดสิทธิ์แพ็คเกจและห้องเรียนของโรงเรียน...
      </div>
    );
  }

  if (!summary) return null;

  const plan = getPlanDefinition(summary.school.planTier);
  const roomsFull = isQuotaExceeded(summary.usedClassrooms, summary.school.maxClassrooms);
  const studentsFull = isQuotaExceeded(summary.usedStudents, summary.school.maxStudents);

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#DCE4F5] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#5658E5]" />
              {summary.school.name}
            </h3>
            <span className="text-xs font-mono-num font-semibold text-[#5658E5]">
              รหัสโรงเรียน {summary.school.code}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            แพ็คเกจปัจจุบัน: <strong className="text-slate-700">{plan.nameEn} ({plan.nameTh})</strong> ·{' '}
            ห้องเรียน:{' '}
            <strong
              className={`font-mono-num ${roomsFull ? 'text-rose-600' : 'text-slate-800'}`}
            >
              {formatQuotaCount(summary.usedClassrooms, summary.school.maxClassrooms)}
            </strong>{' '}
            · นักเรียน:{' '}
            <strong
              className={`font-mono-num ${studentsFull ? 'text-rose-600' : 'text-slate-800'}`}
            >
              {formatQuotaCount(summary.usedStudents, summary.school.maxStudents)}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {profile.role === 'teacher' && (
            <button
              type="button"
              disabled={roomsFull}
              onClick={() => {
                setError(null);
                setCreateOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold min-h-[38px] ${
                roomsFull
                  ? 'bg-slate-100 text-slate-400'
                  : 'bg-[#5658E5] hover:bg-[#4648CC] text-white'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>{roomsFull ? 'ครบโควต้าห้องเรียนแล้ว' : 'สร้างห้องเรียน + Join Code'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setUpgradeSent(false);
              setUpgradeOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3F6FD] hover:bg-[#E4ECFA] text-[#4648CC] text-xs font-semibold min-h-[38px]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>ขออัปเกรดแพ็คเกจ</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Classrooms List with Join Codes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {summary.classrooms.map((room) => (
          <div
            key={room.id}
            className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
              room.isActive
                ? 'bg-[#FAFBFD] border-[#DCE4F5]'
                : 'bg-slate-50 border-slate-200 opacity-75'
            }`}
          >
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                ห้อง {room.name}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({room.gradeLevel})
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-xs">
                <KeyRound className="w-3.5 h-3.5 text-[#5658E5]" />
                <span className="text-slate-500">Join Code:</span>
                <span className="font-mono-num font-bold text-[#5658E5] tracking-wider">
                  {room.joinCode}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                นักเรียน {room.studentCount ?? 0} คน ·{' '}
                {room.isActive ? 'เปิดรับนักเรียน' : 'ปิดรับชั่วคราว'}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(room.joinCode)}
                className="p-2 rounded-xl bg-white border border-[#DCE4F5] hover:bg-[#EEF2FF] text-slate-700"
                aria-label={`คัดลอก Join Code ห้อง ${room.name}`}
              >
                {copiedCode === room.joinCode ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
              {profile.role === 'teacher' && (
                <button
                  type="button"
                  onClick={() => handleToggleClassroom(room.id, !room.isActive)}
                  className="p-2 rounded-xl bg-white border border-[#DCE4F5] hover:bg-slate-100 text-slate-600"
                  aria-label={room.isActive ? 'ปิดรับนักเรียนชั่วคราว' : 'เปิดรับนักเรียน'}
                >
                  <Power className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create Classroom Modal */}
      <BaseModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="สร้างห้องเรียนใหม่"
        subtitle="ระบบจะออกรหัส Join Code 6 หลักสำหรับแจกนักเรียนในห้องนี้โดยอัตโนมัติ"
        size="sm"
        compact
      >
        <form onSubmit={handleCreateClassroom} className="space-y-3">
          <div>
            <label
              htmlFor="new-classroom-name"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              ชื่อห้องเรียน
            </label>
            <input
              id="new-classroom-name"
              type="text"
              required
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="เช่น ม.1/2 หรือ ม.3/5"
              className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="new-classroom-grade"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              ระดับชั้น
            </label>
            <select
              id="new-classroom-grade"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm bg-white"
            >
              {['ม.1', 'ม.2', 'ม.3', 'ม.4', 'ม.5'].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="w-full py-2.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[40px]"
          >
            {creating ? 'กำลังสร้างห้องเรียน...' : 'สร้างห้องและออก Join Code'}
          </button>
        </form>
      </BaseModal>

      {/* Request Plan Upgrade Modal */}
      <BaseModal
        isOpen={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        title="ส่งคำขออัปเกรดแพ็คเกจโรงเรียน"
        subtitle={`${summary.school.name} (${summary.school.code})`}
        size="sm"
        compact
      >
        {upgradeSent ? (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs">
              ส่งคำขออัปเกรดแพ็คเกจถึง Super Admin เรียบร้อยแล้ว
            </div>
            <button
              type="button"
              onClick={() => setUpgradeOpen(false)}
              className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        ) : (
          <form onSubmit={handleRequestUpgrade} className="space-y-3">
            <div>
              <label
                htmlFor="upgrade-plan-select"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                แพ็คเกจที่ต้องการอัปเกรด
              </label>
              <select
                id="upgrade-plan-select"
                value={upgradePlan}
                onChange={(e) =>
                  setUpgradePlan(e.target.value as 'starter' | 'school' | 'enterprise')
                }
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm bg-white"
              >
                <option value="starter">Starter (3 ห้อง · 150 นักเรียน · ฿1,490/เดือน)</option>
                <option value="school">School (15 ห้อง · 750 นักเรียน · ฿3,900/เดือน)</option>
                <option value="enterprise">Enterprise (ไม่จำกัดห้องเรียนและนักเรียน)</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="upgrade-msg"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                หมายเหตุเพิ่มเติม
              </label>
              <textarea
                id="upgrade-msg"
                rows={2}
                value={upgradeMessage}
                onChange={(e) => setUpgradeMessage(e.target.value)}
                placeholder="เช่น ต้องการเพิ่มห้องสำหรับภาคเรียนใหม่"
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[40px]"
            >
              ส่งคำขออัปเกรดถึงผู้ดูแลระบบ
            </button>
          </form>
        )}
      </BaseModal>
    </div>
  );
};
