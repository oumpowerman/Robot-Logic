import React, { useEffect, useState } from 'react';
import { Building2, Cloud, LogIn, LogOut, UserRound } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal.tsx';
import type { UserProfile } from '../../types/game.ts';
import { RobotSprite } from '../game/RobotSprite.tsx';
import { getPlanDefinition } from '../../shared/schoolPlans.ts';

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
  onOpenSchoolLogin: () => void;
  onGoLanding: () => void;
  onLogout: () => void;
}

const CLASSROOMS = ['ม.1/1', 'ม.1/2', 'ม.2/1', 'ม.2/2', 'ม.3/1', 'ม.3/2', 'ม.4/1', 'ม.5/1'];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  authError,
  onSaveProfile,
  onOpenSchoolLogin,
  onGoLanding,
  onLogout,
}) => {
  const [name, setName] = useState(profile.displayName);
  const [classroom, setClassroom] = useState(profile.classroom);
  const [role, setRole] = useState<'student' | 'teacher'>(profile.role);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(profile.displayName);
      setClassroom(profile.classroom);
      setRole(profile.role);
    }
  }, [isOpen, profile.displayName, profile.classroom, profile.role]);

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

  const plan = profile.planTier ? getPlanDefinition(profile.planTier) : null;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="ข้อมูลบัญชีและโรงเรียน"
      size="sm"
      compact
    >
      <div className="space-y-3">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F4F6FF] border border-[#DCE3FA]">
          <RobotSprite config={profile.robotConfig} size={44} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-slate-800 truncate">
              {profile.displayName}
            </div>
            <div className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5 truncate">
              {profile.isCloudSynced ? (
                <>
                  <Building2 className="w-3.5 h-3.5 text-[#5658E5] shrink-0" />
                  <span className="truncate">
                    {profile.schoolName || 'โรงเรียนในระบบ'}
                    {profile.schoolCode ? ` (${profile.schoolCode})` : ''}
                  </span>
                </>
              ) : (
                <>
                  <Cloud className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">โหมดทดลองเล่นสาธิต (ยังไม่ผูกโรงเรียน)</span>
                </>
              )}
            </div>
            {profile.isCloudSynced && plan && (
              <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
                ห้อง {profile.classroom} · แพ็คเกจ {plan.nameEn} ({plan.nameTh})
              </div>
            )}
          </div>
        </div>

        {authError && (
          <div className="p-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
            {authError}
          </div>
        )}

        {!profile.isCloudSynced ? (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-600 leading-relaxed">
              ขณะนี้คุณกำลังใช้งานโหมดสาธิตในเครื่อง หากต้องการบันทึกคะแนนเข้าห้องเรียนจริงของโรงเรียน
              กรุณาเข้าสู่ระบบด้วย <strong>Join Code 6 หลัก</strong> หรือ{' '}
              <strong>รหัสโรงเรียน</strong>
            </p>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSchoolLogin();
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-xs sm:text-sm min-h-[40px]"
            >
              <LogIn className="w-4 h-4" />
              เข้าสู่ระบบโรงเรียน / กรอก Join Code
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onGoLanding();
              }}
              className="w-full py-2 px-3 rounded-xl bg-[#F3F6FD] hover:bg-[#E5ECFA] text-slate-700 font-semibold text-xs min-h-[36px]"
            >
              กลับหน้าแรกและดูแพ็คเกจโรงเรียน
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmitProfileUpdate} className="space-y-2.5">
              <div>
                <label
                  htmlFor="profile-name-edit"
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  ชื่อที่แสดงในโรงเรียน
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
                  <label
                    htmlFor="profile-class-edit"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    ห้องเรียน
                  </label>
                  <select
                    id="profile-class-edit"
                    value={CLASSROOMS.includes(classroom) ? classroom : CLASSROOMS[0]}
                    onChange={(e) => setClassroom(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#D6E0F2] text-xs sm:text-sm bg-white"
                  >
                    {!CLASSROOMS.includes(classroom) && (
                      <option value={classroom}>{classroom}</option>
                    )}
                    {CLASSROOMS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="profile-role-edit"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    บทบาท
                  </label>
                  <input
                    id="profile-role-edit"
                    type="text"
                    readOnly
                    value={role === 'teacher' ? 'คุณครูผู้สอน' : 'นักเรียน'}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-[#E2E8F5] bg-slate-50 text-slate-600 text-xs sm:text-sm"
                  />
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

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoLanding();
                }}
                className="py-2 px-3 rounded-xl bg-[#F3F6FD] hover:bg-[#E5ECFA] text-slate-700 font-semibold text-xs min-h-[36px]"
              >
                หน้าหลักแพลตฟอร์ม
              </button>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-rose-700 font-semibold text-xs min-h-[36px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            </div>
          </>
        )}
      </div>
    </BaseModal>
  );
};
