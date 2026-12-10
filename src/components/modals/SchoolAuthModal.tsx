import React, { useEffect, useState } from 'react';
import { Building2, KeyRound, LogIn, UserRound, Users } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal.tsx';
import type { UserProfile } from '../../types/game.ts';

interface SchoolAuthModalProps {
  isOpen: boolean;
  initialTab?: 'student' | 'school';
  authLoading: boolean;
  authError: string | null;
  onClose: () => void;
  onJoinByCode: (params: {
    joinCode: string;
    username: string;
    password: string;
  }) => Promise<UserProfile>;
  onSignInSchool: (params: {
    schoolCode: string;
    username: string;
    password: string;
    classroom: string;
    role: 'student' | 'teacher';
  }) => Promise<UserProfile>;
  onSignInGoogle: () => void;
  onSuccess?: (profile: UserProfile) => void;
}

export const SchoolAuthModal: React.FC<SchoolAuthModalProps> = ({
  isOpen,
  initialTab = 'student',
  authLoading,
  authError,
  onClose,
  onJoinByCode,
  onSignInSchool,
  onSignInGoogle,
  onSuccess,
}) => {
  const [tab, setTab] = useState<'student' | 'school'>(initialTab);
  const [joinCode, setJoinCode] = useState('');
  const [schoolCode, setSchoolCode] = useState('DEMO-01');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [classroom, setClassroom] = useState('ม.1/1');
  const [role, setRole] = useState<'student' | 'teacher'>('teacher');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setLocalError(null);
    }
  }, [isOpen, initialTab]);

  const handleJoinStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (joinCode.trim().length < 4) {
      setLocalError('กรุณากรอกรหัสห้องเรียน 6 หลัก (เช่น DEMO01)');
      return;
    }
    if (username.trim().length < 2) {
      setLocalError('กรุณากรอกชื่อเล่นอย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (password.length < 4) {
      setLocalError('กรุณากรอกรหัสผ่านอย่างน้อย 4 ตัวอักษร');
      return;
    }
    setSubmitting(true);
    try {
      const profile = await onJoinByCode({
        joinCode: joinCode.trim().toUpperCase(),
        username: username.trim(),
        password,
      });
      setPassword('');
      onClose();
      onSuccess?.(profile);
    } catch {
      // authError displays from hook
    } finally {
      setSubmitting(false);
    }
  };

  const handleSchoolLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (schoolCode.trim().length < 3) {
      setLocalError('กรุณากรอกรหัสโรงเรียน (เช่น DEMO-01 หรือ SCH-XXXX)');
      return;
    }
    if (username.trim().length < 2) {
      setLocalError('กรุณากรอกชื่อผู้ใช้อย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (password.length < 4) {
      setLocalError('กรุณากรอกรหัสผ่านอย่างน้อย 4 ตัวอักษร');
      return;
    }
    setSubmitting(true);
    try {
      const profile = await onSignInSchool({
        schoolCode: schoolCode.trim().toUpperCase(),
        username: username.trim(),
        password,
        classroom,
        role,
      });
      setPassword('');
      onClose();
      onSuccess?.(profile);
    } catch {
      // authError displays from hook
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="เข้าสู่ระบบโรงเรียน RoboLogic"
      subtitle="ข้อมูลการเรียน การบ้าน และกระดานคะแนนจะแยกเฉพาะโรงเรียนของคุณเท่านั้น"
      size="sm"
      compact
    >
      <div className="space-y-3">
        {/* Clean 2-Tab Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F3F6FD] border border-[#E2E8F5]">
          <button
            type="button"
            onClick={() => {
              setTab('student');
              setLocalError(null);
            }}
            className={`py-2 px-2 rounded-lg text-xs font-semibold min-h-[36px] ${
              tab === 'student'
                ? 'bg-white text-[#5658E5] shadow-sm'
                : 'text-slate-600'
            }`}
          >
            นักเรียน (Join Code)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('school');
              setLocalError(null);
            }}
            className={`py-2 px-2 rounded-lg text-xs font-semibold min-h-[36px] ${
              tab === 'school'
                ? 'bg-white text-[#5658E5] shadow-sm'
                : 'text-slate-600'
            }`}
          >
            คุณครู / รหัสโรงเรียน
          </button>
        </div>

        {(localError || authError) && (
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
            {localError || authError}
          </div>
        )}

        {tab === 'student' ? (
          <form onSubmit={handleJoinStudent} className="space-y-2.5">
            <div>
              <label
                htmlFor="auth-join-code"
                className="block text-[11px] font-bold text-slate-700 mb-1"
              >
                รหัสห้องเรียน 6 หลัก (Join Code จากคุณครู)
              </label>
              <div className="relative">
                <Users className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-join-code"
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="เช่น K4M9P2 (หรือ DEMO01 เพื่อทดสอบ)"
                  maxLength={10}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#D6E0F2] text-sm font-mono-num tracking-wider uppercase"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-stu-name"
                className="block text-[11px] font-bold text-slate-700 mb-1"
              >
                ชื่อเล่น / ชื่อที่ใช้ในห้องเรียน
              </label>
              <div className="relative">
                <UserRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-stu-name"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="เช่น น้องภูมิ12"
                  maxLength={50}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-stu-pass"
                className="block text-[11px] font-bold text-slate-700 mb-1"
              >
                รหัสผ่าน (4 ตัวขึ้นไป)
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-stu-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านของคุณ"
                  maxLength={40}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || authLoading}
              className="w-full py-2.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[42px]"
            >
              {submitting || authLoading ? 'กำลังเข้าห้องเรียน...' : 'เข้าห้องเรียนด้วย Join Code'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSchoolLogin} className="space-y-2.5">
            <div>
              <label
                htmlFor="auth-school-code"
                className="block text-[11px] font-bold text-slate-700 mb-1"
              >
                รหัสโรงเรียน (School Code)
              </label>
              <div className="relative">
                <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-school-code"
                  type="text"
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                  placeholder="เช่น SCH-4821 หรือ DEMO-01"
                  maxLength={16}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#D6E0F2] text-sm font-mono-num uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="auth-staff-role"
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  บทบาท
                </label>
                <select
                  id="auth-staff-role"
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value === 'teacher' ? 'teacher' : 'student')
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-[#D6E0F2] text-xs bg-white"
                >
                  <option value="teacher">คุณครูผู้สอน</option>
                  <option value="student">นักเรียน</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="auth-staff-room"
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  ห้องหลัก
                </label>
                <input
                  id="auth-staff-room"
                  type="text"
                  value={classroom}
                  onChange={(e) => setClassroom(e.target.value)}
                  placeholder="ม.1/1"
                  maxLength={24}
                  className="w-full px-2.5 py-2 rounded-xl border border-[#D6E0F2] text-xs"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-staff-user"
                className="block text-[11px] font-bold text-slate-700 mb-1"
              >
                ชื่อผู้ใช้
              </label>
              <div className="relative">
                <UserRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-staff-user"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ชื่อคุณครูหรือชื่อผู้ใช้"
                  maxLength={50}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-staff-pass"
                className="block text-[11px] font-bold text-slate-700 mb-1"
              >
                รหัสผ่าน
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-staff-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่าน"
                  maxLength={40}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || authLoading}
              className="w-full py-2.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[42px]"
            >
              {submitting || authLoading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบโรงเรียน'}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-[#EEF2FA]">
          <button
            type="button"
            disabled={authLoading}
            onClick={onSignInGoogle}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#F8FAFF] hover:bg-[#EEF2FF] text-slate-700 border border-[#D6E0F2] font-semibold text-xs min-h-[38px]"
          >
            <LogIn className="w-3.5 h-3.5 text-[#5658E5]" />
            หรือเข้าด้วยบัญชี Google (โรงเรียนสาธิต)
          </button>
        </div>
      </div>
    </BaseModal>
  );
};
