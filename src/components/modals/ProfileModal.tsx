import React, { useEffect, useState } from 'react';
import { Cloud, KeyRound, LogIn, LogOut, UserRound } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal.tsx';
import type { UserProfile } from '../../types/game.ts';
import { RobotSprite } from '../game/RobotSprite.tsx';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  authLoading: boolean;
  authError: string | null;
  onSaveProfile: (updates: {
    displayName: string;
    classroom: string;
    role: 'student' | 'teacher';
  }) => Promise<void>;
  onSignInClassroom: (params: {
    username: string;
    password: string;
    classroom: string;
    role: 'student' | 'teacher';
  }) => Promise<UserProfile>;
  onSignInGoogle: () => void;
  onLogout: () => void;
}

const CLASSROOMS = ['ม.1/1', 'ม.1/2', 'ม.2/1', 'ม.2/2', 'ม.3/1', 'ม.3/2', 'ม.4/1', 'ม.5/1'];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  authLoading,
  authError,
  onSaveProfile,
  onSignInClassroom,
  onSignInGoogle,
  onLogout,
}) => {
  const [name, setName] = useState(profile.displayName);
  const [password, setPassword] = useState('');
  const [classroom, setClassroom] = useState(profile.classroom);
  const [role, setRole] = useState<'student' | 'teacher'>(profile.role);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName(profile.displayName === 'นักเรียน' ? '' : profile.displayName);
      setClassroom(profile.classroom);
      setRole(profile.role);
      setLocalError(null);
    }
  }, [isOpen, profile.displayName, profile.classroom, profile.role]);

  const handleClassroomAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setLocalError('กรุณาตั้งชื่ออย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (password.length < 4) {
      setLocalError('กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร');
      return;
    }
    setSaving(true);
    try {
      await onSignInClassroom({
        username: cleanName,
        password,
        classroom,
        role,
      });
      setPassword('');
      onClose();
    } catch {
      // authError is displayed from hook
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: cleanName,
        classroom,
        role,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="ตั้งชื่อและเข้าห้องเรียนออนไลน์"
      size="sm"
      compact
    >
      <div className="space-y-2.5">
        <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F4F6FF] border border-[#DCE3FA]">
          <RobotSprite config={profile.robotConfig} size={42} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-slate-800 truncate">{profile.displayName}</div>
            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 truncate">
              <Cloud className="w-3 h-3 text-[#5658E5] shrink-0" />
              <span className="truncate">
                {profile.isCloudSynced
                  ? `ออนไลน์ในห้องเรียนแล้ว (${profile.classroom})`
                  : 'ยังไม่ได้เข้าห้องเรียนออนไลน์'}
              </span>
            </div>
          </div>
        </div>

        {(localError || authError) && (
          <div className="p-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
            {localError || authError}
          </div>
        )}

        {!profile.isCloudSynced ? (
          <>
            <form onSubmit={handleClassroomAuth} className="space-y-2 pt-1">
              <div className="text-[11px] font-bold text-[#4338CA]">
                ตั้งชื่อ + รหัสผ่าน เพื่อออนไลน์เจอกับเพื่อนในห้อง (ไม่ต้องใช้ Google)
              </div>
              <div>
                <label htmlFor="profile-name" className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  ชื่อเล่น / ชื่อที่ใช้ในห้องเรียน
                </label>
                <div className="relative">
                  <UserRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="เช่น น้องภูมิ ม.1 หรือ ด.ญ.ฟ้า"
                    maxLength={50}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile-pass" className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  รหัสผ่าน (4 ตัวขึ้นไป ใช้ล็อกอินเครื่องอื่นได้)
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-pass"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="ตั้งรหัสผ่านอย่างน้อย 4 ตัว"
                    maxLength={40}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="profile-class" className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    ห้องเรียน
                  </label>
                  <select
                    id="profile-class"
                    value={classroom}
                    onChange={(e) => setClassroom(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm bg-white"
                  >
                    {CLASSROOMS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="profile-role" className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    บทบาท
                  </label>
                  <select
                    id="profile-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value === 'teacher' ? 'teacher' : 'student')}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm bg-white"
                  >
                    <option value="student">นักเรียน ม.1–ม.5</option>
                    <option value="teacher">คุณครูผู้สอน</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || authLoading}
                className="w-full py-2 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-xs sm:text-sm min-h-[38px]"
              >
                {saving || authLoading ? 'กำลังเข้าห้องเรียน...' : 'เข้าห้องเรียนออนไลน์ด้วยชื่อ + รหัสผ่าน'}
              </button>
            </form>

            <div className="pt-2 border-t border-[#EEF2FA] flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignInGoogle}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-[#F8FAFF] hover:bg-[#EEF2FF] text-slate-700 border border-[#D6E0F2] font-semibold text-xs min-h-[36px]"
              >
                <LogIn className="w-3.5 h-3.5 text-[#5658E5]" />
                หรือใช้บัญชี Google
              </button>
            </div>
          </>
        ) : (
          <>
            <form onSubmit={handleSubmitProfileUpdate} className="space-y-2.5 pt-1">
              <div>
                <label htmlFor="profile-name-edit" className="block text-[11px] font-bold text-slate-700 mb-1">
                  ชื่อที่แสดงในห้องเรียน
                </label>
                <div className="relative">
                  <UserRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-name-edit"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={50}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="profile-class-edit" className="block text-[11px] font-bold text-slate-700 mb-1">
                    ห้องเรียน
                  </label>
                  <select
                    id="profile-class-edit"
                    value={classroom}
                    onChange={(e) => setClassroom(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm bg-white"
                  >
                    {CLASSROOMS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="profile-role-edit" className="block text-[11px] font-bold text-slate-700 mb-1">
                    บทบาท
                  </label>
                  <select
                    id="profile-role-edit"
                    value={role}
                    onChange={(e) => setRole(e.target.value === 'teacher' ? 'teacher' : 'student')}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm bg-white"
                  >
                    <option value="student">นักเรียน ม.1–ม.5</option>
                    <option value="teacher">คุณครูผู้สอน</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="w-full py-2 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white font-bold text-xs sm:text-sm min-h-[38px]"
              >
                {saving ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}
              </button>
            </form>

            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-rose-700 font-semibold text-xs min-h-[36px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออกจากระบบบัญชีออนไลน์
            </button>
          </>
        )}
      </div>
    </BaseModal>
  );
};
