import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Play, LogIn, GraduationCap, UserRound, KeyRound } from 'lucide-react';
import type { UserProfile } from '../../types/game.ts';
import { PWAInstallButton } from '../common/PWAInstallButton.tsx';

interface TitleScreenProps {
  profile: UserProfile;
  onlineCount: number;
  authLoading: boolean;
  authError?: string | null;
  onStart: (mode?: 'play' | 'teacher') => void;
  onSignInGoogle: () => void;
  onSignInClassroom: (params: {
    username: string;
    password: string;
    classroom: string;
    role: 'student' | 'teacher';
  }) => Promise<UserProfile>;
  onSwitchRole: (role: 'student' | 'teacher') => void;
}

const CLASSROOMS = ['ม.1/1', 'ม.1/2', 'ม.2/1', 'ม.2/2', 'ม.3/1', 'ม.3/2', 'ม.4/1', 'ม.5/1'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  onlineCount,
  authLoading,
  authError,
  onStart,
  onSignInGoogle,
  onSignInClassroom,
  onSwitchRole,
}) => {
  const [username, setUsername] = useState(
    profile.displayName === 'นักเรียน' ? '' : profile.displayName
  );
  const [password, setPassword] = useState('');
  const [classroom, setClassroom] = useState(profile.classroom || 'ม.1/1');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        onStart(profile.role === 'teacher' ? 'teacher' : 'play');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart, profile.role]);

  const handleClassroomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleanName = username.trim();
    if (cleanName.length < 2) {
      setLocalError('กรุณาตั้งชื่ออย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (password.length < 4) {
      setLocalError('กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร');
      return;
    }
    try {
      const synced = await onSignInClassroom({
        username: cleanName,
        password,
        classroom,
        role: profile.role,
      });
      onStart(synced.role === 'teacher' ? 'teacher' : 'play');
    } catch {
      // authError handled by hook
    }
  };

  return (
    <main className="relative w-full min-h-[100dvh] overflow-y-auto overflow-x-hidden bg-[#F7F9FF] flex flex-col justify-between scroll-touch">
      {/* Illustrated Key-Art Backdrop */}
      <div className="fixed inset-0 pointer-events-none">
        <img
          src="/src/assets/images/title_pastel_workshop_1795537895926.jpg"
          alt="สวนหุ่นยนต์ฝึกเขียนโค้ดพาสเทล RoboLogic Studio"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[72%_center] sm:object-right"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-[#FFFDF9]/92 via-[#F7FAFF]/86 to-[#F7FAFF]/82 md:bg-gradient-to-r md:from-[#FFFDF9]/96 md:via-[#F7FAFF]/80 md:to-transparent lg:via-[#F7FAFF]/55"
          aria-hidden="true"
        />
      </div>

      {/* Main Asymmetric Split Content over Calm Negative Space */}
      <div className="relative z-10 flex-1 flex items-center px-5 sm:px-10 md:px-12 lg:px-16 py-5 sm:py-8 max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-xl space-y-4 sm:space-y-5"
        >
          {/* Bespoke Inline SVG Title Lockup */}
          <div className="space-y-2.5">
            <svg
              viewBox="0 0 460 112"
              className="w-full max-w-[300px] sm:max-w-[390px] h-auto overflow-visible"
              role="img"
              aria-label="RoboLogic Studio"
            >
              <rect x="4" y="14" width="76" height="76" rx="22" fill="#99E9D2" stroke="#0F766E" strokeWidth="3.5" />
              <rect x="18" y="32" width="48" height="30" rx="11" fill="#1E293B" />
              <circle cx="33" cy="47" r="4.5" fill="#67E8F9" />
              <circle cx="51" cy="47" r="4.5" fill="#67E8F9" />
              <path d="M36 55C39 58 45 58 48 55" stroke="#67E8F9" strokeWidth="3" strokeLinecap="round" />
              <line x1="42" y1="14" x2="42" y2="4" stroke="#0F766E" strokeWidth="3.5" strokeLinecap="round" />
              <circle cx="42" cy="4" r="4.5" fill="#FB7185" />

              <text
                x="98"
                y="56"
                fill="#1E293B"
                fontFamily="Fredoka, Prompt, sans-serif"
                fontWeight="700"
                fontSize="44"
                letterSpacing="-0.5"
              >
                RoboLogic
              </text>
              <text
                x="100"
                y="88"
                fill="#5658E5"
                fontFamily="Fredoka, Prompt, sans-serif"
                fontWeight="600"
                fontSize="24"
                letterSpacing="2"
              >
                STUDIO · 100 STAGES
              </text>
            </svg>

            <p className="text-xs sm:text-sm md:text-base text-slate-700 leading-relaxed max-w-md font-medium">
              เกมลากวางบล็อกเขียนโค้ดหุ่นยนต์ 100 ด่าน สำหรับนักเรียน ม.1–ม.5
              ตั้งชื่อและรหัสผ่านเพื่อเล่นออนไลน์พร้อมเพื่อนทั้งห้อง 40–50 คนได้ทันที
            </p>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600 font-medium">
              <span className="tabular-nums">100 ด่าน 5 ดินแดน</span>
              <span aria-hidden="true">·</span>
              <span>ชาเลนจ์รายวัน &amp; ประลอง 1v1</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-[#0F766E] font-bold">ออนไลน์ {onlineCount} คน</span>
            </div>
          </div>

          {/* Role Toggle (Student / Teacher) */}
          <div className="grid grid-cols-2 sm:inline-flex items-center p-1 bg-white/95 border border-[#DCE4F5] rounded-2xl shadow-sm w-full sm:w-auto">
            <button
              type="button"
              onClick={() => onSwitchRole('student')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors min-h-[40px] ${
                profile.role === 'student'
                  ? 'bg-[#5658E5] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserRound className="w-4 h-4 shrink-0" />
              โหมดนักเรียน
            </button>
            <button
              type="button"
              onClick={() => onSwitchRole('teacher')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors min-h-[40px] ${
                profile.role === 'teacher'
                  ? 'bg-[#0F766E] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              โหมดคุณครู
            </button>
          </div>

          {/* Classroom Quick Name + Password Login Card (No Google Needed) */}
          {!profile.isCloudSynced ? (
            <form
              onSubmit={handleClassroomSubmit}
              className="p-3 sm:p-4 rounded-2xl bg-white/95 border border-[#DCE4F5] shadow-sm space-y-2.5 max-w-lg"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  ตั้งชื่อ + รหัสผ่าน เข้าห้องเรียนออนไลน์ (ไม่ต้องใช้ Google)
                </span>
              </div>

              {(localError || authError) && (
                <div className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
                  {localError || authError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="relative sm:col-span-5">
                  <UserRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <label htmlFor="title-username" className="sr-only">
                    ชื่อเล่นหรือชื่อผู้ใช้
                  </label>
                  <input
                    id="title-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={profile.role === 'teacher' ? 'ชื่อคุณครู (เช่น ครูสมศรี)' : 'ตั้งชื่อ (เช่น น้องภูมิ ม.1)'}
                    maxLength={50}
                    className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-[#D6E0F2] bg-[#F8FAFF] text-xs sm:text-sm min-h-[40px]"
                  />
                </div>

                <div className="relative sm:col-span-4">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <label htmlFor="title-password" className="sr-only">
                    รหัสผ่าน 4 ตัวขึ้นไป
                  </label>
                  <input
                    id="title-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="รหัสผ่าน (4 ตัว+)"
                    maxLength={40}
                    className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-[#D6E0F2] bg-[#F8FAFF] text-xs sm:text-sm min-h-[40px]"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label htmlFor="title-classroom" className="sr-only">
                    ห้องเรียน
                  </label>
                  <select
                    id="title-classroom"
                    value={classroom}
                    onChange={(e) => setClassroom(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-[#D6E0F2] bg-[#F8FAFF] text-xs sm:text-sm min-h-[40px] font-semibold text-slate-700"
                  >
                    {CLASSROOMS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-0.5">
                <button
                  type="submit"
                  disabled={authLoading}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-sm font-bold shadow-sm transition-colors min-h-[44px]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {authLoading
                    ? 'กำลังเข้าห้องเรียน...'
                    : profile.role === 'teacher'
                      ? 'เข้าแดชบอร์ดครูออนไลน์'
                      : 'เข้าเล่นออนไลน์ด้วยชื่อนี้'}
                </button>

                <button
                  type="button"
                  data-start="true"
                  onClick={() => onStart(profile.role === 'teacher' ? 'teacher' : 'play')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F3F6FD] hover:bg-[#E4ECFA] text-slate-700 text-xs font-semibold min-h-[44px]"
                >
                  เล่นทันที (ไม่ล็อกอิน)
                </button>

                <button
                  type="button"
                  onClick={onSignInGoogle}
                  disabled={authLoading}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F2EFFF] text-slate-700 border border-[#D7DFF2] text-xs font-semibold min-h-[44px]"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#5658E5]" />
                  Google
                </button>

                <PWAInstallButton />
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                data-start="true"
                onClick={() => onStart(profile.role === 'teacher' ? 'teacher' : 'play')}
                className="inline-flex items-center justify-center gap-2.5 px-6 sm:px-7 py-3.5 sm:py-4 rounded-2xl bg-[#5658E5] hover:bg-[#4648CC] active:scale-[0.98] text-white text-base sm:text-lg font-bold shadow-[0_12px_28px_rgba(86,88,229,0.32)] transition-all whitespace-nowrap min-h-[52px]"
              >
                <Play className="w-5 h-5 fill-current" />
                {profile.role === 'teacher'
                  ? `เข้าแดชบอร์ดครู (${profile.displayName})`
                  : `เล่นต่อในชื่อ ${profile.displayName}`}
              </button>
              <PWAInstallButton />
            </div>
          )}
        </motion.div>
      </div>

      {/* Single Flat Borderless Control Hint Line in Bottom Safe Margin */}
      <div className="relative z-10 px-5 sm:px-10 md:px-12 lg:px-16 pb-safe pt-2">
        <p className="text-[11px] sm:text-sm text-slate-600 font-medium">
          ลากหรือแตะบล็อกเพื่อสร้างโค้ด · กด Enter เพื่อเริ่มเล่น · Esc พักเกม · M เปิด/ปิดเสียง
        </p>
      </div>
    </main>
  );
};
