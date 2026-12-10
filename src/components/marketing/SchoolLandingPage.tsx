import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Copy,
  FileText,
  KeyRound,
  Layers,
  Lock,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  SCHOOL_PLAN_LIST,
  UNLIMITED_QUOTA,
  type SchoolPlanTier,
} from '../../shared/schoolPlans.ts';
import type {
  SchoolClassroom,
  SchoolRecord,
  UserProfile,
} from '../../types/game.ts';
import { apiUrl } from '../../lib/apiBase.ts';
import { BaseModal } from '../ui/BaseModal.tsx';
import { RobotSprite } from '../game/RobotSprite.tsx';

interface SchoolLandingPageProps {
  profile: UserProfile;
  authLoading: boolean;
  onEnterDemo: () => void;
  onOpenSchoolLogin: (initialTab?: 'student' | 'school') => void;
  onRegisterTrialSchool: (params: {
    schoolName: string;
    contactName: string;
    contactEmail: string;
    contactPhone?: string;
    firstClassroomName: string;
    gradeLevel: string;
    adminUsername: string;
    adminPassword: string;
  }) => Promise<{
    school: SchoolRecord;
    classroom: SchoolClassroom;
    profile: UserProfile;
  }>;
  onEnterSchoolDashboard: () => void;
  onOpenSuperAdmin: () => void;
}

export const SchoolLandingPage: React.FC<SchoolLandingPageProps> = ({
  profile,
  authLoading,
  onEnterDemo,
  onOpenSchoolLogin,
  onRegisterTrialSchool,
  onEnterSchoolDashboard,
  onOpenSuperAdmin,
}) => {
  // Trial Signup Modal State
  const [trialOpen, setTrialOpen] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [firstClassroomName, setFirstClassroomName] = useState('ม.1/1');
  const [gradeLevel, setGradeLevel] = useState('ม.1');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [trialError, setTrialError] = useState<string | null>(null);
  const [trialSubmitting, setTrialSubmitting] = useState(false);
  const [createdTrial, setCreatedTrial] = useState<{
    school: SchoolRecord;
    classroom: SchoolClassroom;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Quote Inquiry Modal State
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inqSchoolName, setInqSchoolName] = useState('');
  const [inqContactName, setInqContactName] = useState('');
  const [inqEmail, setInqEmail] = useState('');
  const [inqPhone, setInqPhone] = useState('');
  const [inqPlan, setInqPlan] = useState<SchoolPlanTier>('school');
  const [inqClassrooms, setInqClassrooms] = useState(8);
  const [inqMessage, setInqMessage] = useState('');
  const [inqSubmitting, setInqSubmitting] = useState(false);
  const [inqError, setInqError] = useState<string | null>(null);
  const [inqSuccess, setInqSuccess] = useState(false);

  const handleCopy = (val: string) => {
    try {
      navigator.clipboard?.writeText(val);
      setCopiedCode(val);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {}
  };

  const handleTrialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrialError(null);
    setTrialSubmitting(true);
    try {
      const result = await onRegisterTrialSchool({
        schoolName,
        contactName,
        contactEmail,
        contactPhone,
        firstClassroomName,
        gradeLevel,
        adminUsername,
        adminPassword,
      });
      setCreatedTrial({
        school: result.school,
        classroom: result.classroom,
      });
    } catch (err: unknown) {
      setTrialError(
        err instanceof Error ? err.message : 'ไม่สามารถเปิดโรงเรียนทดลองใช้ได้'
      );
    } finally {
      setTrialSubmitting(false);
    }
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInqError(null);
    setInqSubmitting(true);
    try {
      const res = await fetch(apiUrl('/api/schools/inquiries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolName: inqSchoolName,
          contactName: inqContactName,
          contactEmail: inqEmail,
          contactPhone: inqPhone,
          requestedPlan: inqPlan,
          estimatedClassrooms: inqClassrooms,
          message: inqMessage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'ส่งคำขอใบเสนอราคาไม่สำเร็จ');
      }
      setInqSuccess(true);
    } catch (err: unknown) {
      setInqError(
        err instanceof Error ? err.message : 'ส่งคำขอใบเสนอราคาไม่สำเร็จ'
      );
    } finally {
      setInqSubmitting(false);
    }
  };

  const openQuoteForPlan = (tier: SchoolPlanTier) => {
    setInqPlan(tier);
    setInqClassrooms(tier === 'starter' ? 3 : tier === 'school' ? 12 : 25);
    setInqSuccess(false);
    setInqError(null);
    setInquiryOpen(true);
  };

  return (
    <div className="min-h-[100dvh] bg-[#F7F9FF] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#DCE4F5] pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Pure Brand Name */}
          <a
            href="#top"
            className="flex items-center gap-2.5 text-slate-900 font-display font-bold text-lg tracking-tight shrink-0"
          >
            <span className="w-8 h-8 rounded-xl bg-[#5658E5] text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <span>RoboLogic Studio</span>
          </a>

          {/* Zone 2: Clean Center Nav Links (4 items) */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a href="#features" className="hover:text-[#5658E5] transition-colors">
              จุดเด่นหลักสูตร
            </a>
            <a href="#isolation" className="hover:text-[#5658E5] transition-colors">
              แยกข้อมูลโรงเรียน
            </a>
            <a href="#pricing" className="hover:text-[#5658E5] transition-colors">
              แพ็คเกจโรงเรียน
            </a>
            <button
              type="button"
              onClick={onEnterDemo}
              className="hover:text-[#5658E5] transition-colors"
            >
              ทดลองเล่น
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={() =>
              profile.isCloudSynced
                ? onEnterSchoolDashboard()
                : onOpenSchoolLogin('student')
            }
            className="px-4 py-2.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-sm font-semibold min-h-[42px] whitespace-nowrap shrink-0"
          >
            {profile.isCloudSynced ? 'เข้าสู่ห้องเรียนของฉัน' : 'เข้าสู่ระบบโรงเรียน'}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.14em] text-[#5658E5]">
                แพลตฟอร์มสอนเขียนโค้ดหุ่นยนต์ 3D สำหรับโรงเรียน ม.1–ม.5
              </p>

              <h1
                className="font-display font-bold text-slate-900 tracking-tight leading-[1.12]"
                style={{
                  fontSize: 'clamp(2.15rem, 4.2vw, 3.6rem)',
                  textWrap: 'balance',
                }}
              >
                สอนเด็กเขียนโค้ด 100 ด่าน แยกห้องเรียนทุกโรงเรียนเป็นระบบ
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                RoboLogic Studio เปลี่ยนคาบเรียนวิทยาการคำนวณ สสวท. ให้สนุกจับต้องได้ด้วยหุ่นยนต์
                3D/4D พร้อมรหัสเข้าห้องเรียน 6 หลัก ระบบจำกัดสิทธิ์ตามแพ็คเกจ การบ้าน-ข้อสอบ PDF
                และสถาปัตยกรรมฐานข้อมูลแยกโรงเรียน 100% รองรับทั้งเว็บ แท็บเล็ต และแอป Android/iOS
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCreatedTrial(null);
                    setTrialError(null);
                    setTrialOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-semibold text-sm sm:text-base min-h-[48px]"
                >
                  <span>เปิดทดลองใช้ฟรี 1 ห้องเรียน</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-[#D4DDF2] font-semibold text-sm sm:text-base min-h-[48px]"
                >
                  <Play className="w-4 h-4 text-[#5658E5]" />
                  <span>ทดลองเล่นโหมดสาธิต</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E2E8F5] max-w-lg">
                <div>
                  <div className="font-mono-num text-xl sm:text-2xl font-bold text-slate-900">
                    100 ด่าน
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">หลักสูตร ม.1–ม.5</div>
                </div>
                <div>
                  <div className="font-mono-num text-xl sm:text-2xl font-bold text-slate-900">
                    100%
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">แยกข้อมูลตามโรงเรียน</div>
                </div>
                <div>
                  <div className="font-mono-num text-xl sm:text-2xl font-bold text-slate-900">
                    10 วิ
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">เด็กเข้าเรียนด้วย Join Code</div>
                </div>
              </div>
            </div>

            {/* Right Visual Showcase: Clean Structural School Architecture Preview */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-3xl border border-[#DCE4F5] p-6 space-y-5 shadow-[0_20px_50px_-24px_rgba(30,41,59,0.14)]">
                <div className="flex items-center justify-between border-b border-[#EEF2FA] pb-4">
                  <div className="flex items-center gap-3">
                    <RobotSprite
                      config={{
                        chassis: 'lavender',
                        hat: 'crown',
                        visor: 'happy',
                        trail: 'spark',
                      }}
                      size={52}
                    />
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        ห้องเรียนวิทยาการคำนวณ 3D
                      </div>
                      <div className="text-xs text-slate-500">
                        ลากวางบล็อกโค้ด · คำถาม สสวท. · ประลอง 1v1
                      </div>
                    </div>
                  </div>
                </div>

                {/* Strict Tenant Boundary Illustration */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    ตัวอย่างการแยกข้อมูลแต่ละโรงเรียน
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#F5F7FF] border border-[#DCE3FA] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        โรงเรียนสาธิต A
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        แพ็คเกจ School · ใช้ห้องเรียน{' '}
                        <span className="font-mono-num font-semibold text-[#5658E5]">
                          11 / 15
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">รหัสห้อง ม.1/1</div>
                      <div className="font-mono-num text-sm font-bold text-slate-900 tracking-wider">
                        K4M9P2
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#F2FBF7] border border-[#CBEFE0] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        โรงเรียนมัธยม B
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        แพ็คเกจ Starter · ใช้ห้องเรียน{' '}
                        <span className="font-mono-num font-semibold text-emerald-700">
                          3 / 3
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">รหัสห้อง ม.2/1</div>
                      <div className="font-mono-num text-sm font-bold text-slate-900 tracking-wider">
                        R7T2N8
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#EEF2FA] flex items-center justify-between text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    ข้อมูลเด็ก การบ้าน และแชทไม่ข้ามโรงเรียน 100%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Bento Feature Grid */}
        <section
          id="features"
          className="bg-white border-y border-[#E2E8F5] py-16 lg:py-24"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5658E5]">
                ออกแบบเพื่อโรงเรียนไทยโดยเฉพาะ
              </p>
              <h2
                className="font-display text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                ครบทั้งสื่อการสอน เครื่องมือครู และระบบบริหารลิขสิทธิ์
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* 8-col Feature 1 */}
              <div className="md:col-span-8 rounded-3xl border border-[#DCE4F5] bg-[#F8FAFF] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#EEF0FF] text-[#5658E5] flex items-center justify-center">
                    <Layers className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    100 ด่านหุ่นยนต์ 3D/4D พร้อมระบบลากวางบล็อกโค้ด
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                    ครอบคลุมตั้งแต่ลำดับคำสั่ง (Sequence), การวนซ้ำ (Repeat Loop), เงื่อนไข
                    (If-Wall / If-Crystal / If-Pit) ไปจนถึงฟังก์ชันย่อย (Fn1)
                    พร้อมประตูคำถามวิทยาการคำนวณไม่ซ้ำด่านและโหมดกดค้างลากวางลื่นไหลทั้งบนคอมพิวเตอร์และจอสัมผัส
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs text-slate-700 font-medium">
                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F5]">
                    ม.1: ลำดับคำสั่ง & ผังงาน
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F5]">
                    ม.2: วนซ้ำ & รูปแบบ
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F5]">
                    ม.3: เงื่อนไข & เซ็นเซอร์
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F5]">
                    ม.4–5: ฟังก์ชัน & อัลกอริทึม
                  </div>
                </div>
              </div>

              {/* 4-col Feature 2 */}
              <div className="md:col-span-4 rounded-3xl border border-[#DCE4F5] bg-white p-6 sm:p-8 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    เข้าเรียนด้วย Join Code 6 หลัก
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    ครูสร้างห้องแล้วคัดลอกรหัส 6 หลักแจกนักเรียนหน้าห้อง เด็กกรอกรหัสห้อง +
                    ชื่อเล่น + รหัสผ่านก็เริ่มเรียนได้ทันที ไม่ต้องมีอีเมลหรือบัญชี Google
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F4F7FE] border border-[#E2E8F5] flex items-center justify-between">
                  <span className="text-xs text-slate-500">รหัสห้องสาธิต</span>
                  <span className="font-mono-num text-sm font-bold text-[#5658E5]">
                    DEMO01
                  </span>
                </div>
              </div>

              {/* 4-col Feature 3 */}
              <div className="md:col-span-4 rounded-3xl border border-[#DCE4F5] bg-white p-6 sm:p-8 space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  แดชบอร์ดครู + ข้อสอบ PDF
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  สั่งการบ้านเฉพาะห้อง ตรวจโค้ดนักเรียน ดาวน์โหลดรายงานคะแนน CSV
                  เปิดดูสมุดเฉลยครบ 100 ด่าน และพิมพ์ข้อสอบพร้อมเฉลยเป็น PDF ได้ในคลิกเดียว
                </p>
              </div>

              {/* 8-col Feature 4: Security & Isolation + Mobile */}
              <div
                id="isolation"
                className="md:col-span-8 rounded-3xl border border-[#DCE4F5] bg-slate-900 text-white p-6 sm:p-8 flex flex-col justify-between gap-6"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-white/10 text-emerald-300 flex items-center justify-center">
                      <Lock className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-xl font-bold">
                      แยกข้อมูลแต่ละโรงเรียนเข้มงวด
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      ทุกตารางข้อมูลบน Supabase PostgreSQL ผูกสิทธิ์ด้วย{' '}
                      <span className="font-mono-num text-white">school_id</span>{' '}
                      และเปิด Row-Level Security (RLS) ทำให้ชื่อนักเรียน คะแนน การบ้าน แชท
                      และห้องประลอง 1v1 ไม่ปะปนหรือรั่วไหลข้ามโรงเรียน
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-white/10 text-indigo-300 flex items-center justify-center">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-xl font-bold">
                      พร้อม Build แอป Android & iOS
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      โครงสร้าง PWA + Capacitor-Ready แยกชั้น API Base URL และรองรับ Safe-Area
                      เต็มจอ นำไปสั่ง Build ขึ้น Google Play และ App Store ได้จากโค้ดชุดเดียวกัน
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Tier School Pricing Section */}
        <section id="pricing" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
          <div className="max-w-2xl space-y-2 mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5658E5]">
              แพ็คเกจลิขสิทธิ์สำหรับโรงเรียน
            </p>
            <h2
              className="font-display text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              เลือกแพ็คเกจตามจำนวนห้องเรียนที่ใช้งานจริง
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              คุมโควต้าจำนวนห้องเรียนและนักเรียนอัตโนมัติในระบบ พร้อมอัปเกรดเพิ่มห้องได้ตลอดปีการศึกษา
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {SCHOOL_PLAN_LIST.map((plan) => {
              const isHighlighted = Boolean(plan.recommended);
              return (
                <div
                  key={plan.tier}
                  className={`rounded-3xl p-6 flex flex-col justify-between gap-6 border ${
                    isHighlighted
                      ? 'bg-white border-2 border-[#5658E5] shadow-[0_18px_40px_-20px_rgba(86,88,229,0.28)]'
                      : 'bg-white border-[#DCE4F5]'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-bold text-slate-900">
                          {plan.nameEn}
                        </h3>
                        {isHighlighted && (
                          <span className="text-[11px] font-bold text-[#5658E5]">
                            แนะนำสำหรับโรงเรียน
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium text-slate-500 mt-0.5">
                        {plan.nameTh}
                      </div>
                    </div>

                    <div>
                      <div className="font-mono-num text-3xl font-bold text-slate-900">
                        {plan.priceLabel}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">{plan.billingUnit}</div>
                    </div>

                    {/* Quota Strip */}
                    <div className="p-3 rounded-2xl bg-[#F6F8FF] border border-[#E5EAF8] space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">โควต้าห้องเรียน</span>
                        <span className="font-mono-num font-bold text-slate-900">
                          {plan.maxClassrooms === UNLIMITED_QUOTA
                            ? 'ไม่จำกัด'
                            : `${plan.maxClassrooms} ห้อง`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">นักเรียนสูงสุด</span>
                        <span className="font-mono-num font-bold text-slate-900">
                          {plan.maxStudents === UNLIMITED_QUOTA
                            ? 'ไม่จำกัด'
                            : `${plan.maxStudents.toLocaleString()} คน`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">บัญชีคุณครู</span>
                        <span className="font-mono-num font-bold text-slate-900">
                          {plan.maxTeachers === UNLIMITED_QUOTA
                            ? 'ไม่จำกัด'
                            : `${plan.maxTeachers} ท่าน`}
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-2.5 text-xs text-slate-600">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2 leading-relaxed">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    {plan.tier === 'trial' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCreatedTrial(null);
                          setTrialError(null);
                          setTrialOpen(true);
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold min-h-[44px]"
                      >
                        เปิดทดลองใช้ฟรีทันที
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openQuoteForPlan(plan.tier)}
                        className={`w-full py-3 px-4 rounded-xl text-sm font-semibold min-h-[44px] ${
                          isHighlighted
                            ? 'bg-[#5658E5] hover:bg-[#4648CC] text-white'
                            : 'bg-[#F3F6FD] hover:bg-[#E5ECFA] text-slate-900'
                        }`}
                      >
                        {plan.tier === 'enterprise'
                          ? 'ติดต่อขอใบเสนอราคา'
                          : `เลือกแพ็คเกจ ${plan.nameEn}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="bg-white border-t border-[#E2E8F5] py-8 pb-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <div className="font-display font-bold text-slate-800 text-sm">
              RoboLogic Studio for Schools
            </div>
            <div>
              รหัสโรงเรียนสาธิต:{' '}
              <span className="font-mono-num font-semibold text-slate-700">DEMO-01</span> ·
              รหัสห้องสาธิต:{' '}
              <span className="font-mono-num font-semibold text-slate-700">DEMO01</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenSchoolLogin('school')}
              className="hover:text-[#5658E5] font-medium"
            >
              เข้าสู่ระบบสำหรับคุณครู
            </button>
            <button
              type="button"
              onClick={() => openQuoteForPlan('school')}
              className="hover:text-[#5658E5] font-medium"
            >
              ขอใบเสนอราคาโรงเรียน
            </button>
            <button
              type="button"
              onClick={onOpenSuperAdmin}
              className="hover:text-slate-900 font-medium text-slate-400"
            >
              Super Admin Console
            </button>
          </div>
        </div>
      </footer>

      {/* Self-Serve Free Trial Modal */}
      <BaseModal
        isOpen={trialOpen}
        onClose={() => setTrialOpen(false)}
        title={
          createdTrial
            ? 'เปิดบัญชีโรงเรียนทดลองใช้เรียบร้อย!'
            : 'เปิดทดลองใช้ฟรี 30 วัน (1 ห้องเรียน)'
        }
        subtitle={
          createdTrial
            ? 'จดรหัสโรงเรียนและรหัสห้องเรียนไว้แจกนักเรียนได้เลย'
            : 'ระบบสร้างฐานข้อมูลแยกเฉพาะโรงเรียนและรหัสเข้าห้องเรียน 6 หลักให้ทันที'
        }
        size="md"
      >
        {createdTrial ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="text-sm font-bold text-emerald-900">
                {createdTrial.school.name}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-white border border-emerald-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">รหัสโรงเรียน (สำหรับครู)</div>
                    <div className="font-mono-num text-base font-bold text-slate-900">
                      {createdTrial.school.code}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(createdTrial.school.code)}
                    className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                    aria-label="คัดลอกรหัสโรงเรียน"
                  >
                    {copiedCode === createdTrial.school.code ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-white border border-emerald-200 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">
                      Join Code ห้อง {createdTrial.classroom.name} (แจกนักเรียน)
                    </div>
                    <div className="font-mono-num text-base font-bold text-[#5658E5]">
                      {createdTrial.classroom.joinCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(createdTrial.classroom.joinCode)}
                    className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                    aria-label="คัดลอก Join Code"
                  >
                    {copiedCode === createdTrial.classroom.joinCode ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTrialOpen(false);
                onEnterSchoolDashboard();
              }}
              className="w-full py-3 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[44px]"
            >
              เข้าสู่แดชบอร์ดครูของโรงเรียนทันที
            </button>
          </div>
        ) : (
          <form onSubmit={handleTrialSubmit} className="space-y-3">
            {trialError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
                {trialError}
              </div>
            )}

            <div>
              <label
                htmlFor="trial-school-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                ชื่อโรงเรียน / สถาบัน
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="trial-school-name"
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  placeholder="เช่น โรงเรียนวิทยาการคอมพิวเตอร์ศึกษา"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="trial-contact-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  ชื่อคุณครู / ผู้ประสานงาน
                </label>
                <input
                  id="trial-contact-name"
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="เช่น ครูสมชาย ใจดี"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="trial-contact-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  อีเมลติดต่อ
                </label>
                <input
                  id="trial-contact-email"
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="teacher@school.ac.th"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="trial-room-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  ชื่อห้องเรียนแรก
                </label>
                <input
                  id="trial-room-name"
                  type="text"
                  required
                  value={firstClassroomName}
                  onChange={(e) => setFirstClassroomName(e.target.value)}
                  placeholder="ม.1/1"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="trial-grade"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  ระดับชั้น
                </label>
                <select
                  id="trial-grade"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm bg-white"
                >
                  {['ม.1', 'ม.2', 'ม.3', 'ม.4', 'ม.5'].map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label
                  htmlFor="trial-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  เบอร์โทร (ไม่บังคับ)
                </label>
                <input
                  id="trial-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="08x-xxx-xxxx"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#EEF2FA] grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="trial-admin-user"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  ชื่อผู้ใช้ครูผู้ดูแล
                </label>
                <input
                  id="trial-admin-user"
                  type="text"
                  required
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="เช่น ครูสมชาย"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="trial-admin-pass"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  ตั้งรหัสผ่าน (6 ตัวขึ้นไป)
                </label>
                <input
                  id="trial-admin-pass"
                  type="password"
                  required
                  minLength={6}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={trialSubmitting || authLoading}
              className="w-full py-3 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[44px]"
            >
              {trialSubmitting ? 'กำลังสร้างฐานข้อมูลโรงเรียน...' : 'สร้างโรงเรียนทดลองใช้ฟรี 30 วัน'}
            </button>
          </form>
        )}
      </BaseModal>

      {/* Quote Inquiry Modal */}
      <BaseModal
        isOpen={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        title="ขอใบเสนอราคา / สั่งซื้อแพ็คเกจโรงเรียน"
        subtitle="ทีมงานจะติดต่อกลับพร้อมใบเสนอราคาและเปิดสิทธิ์โควต้าห้องเรียนให้ทันที"
        size="md"
      >
        {inqSuccess ? (
          <div className="space-y-4 py-2">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              บันทึกคำขอใบเสนอราคาของ <strong>{inqSchoolName}</strong> เรียบร้อยแล้ว
              เจ้าหน้าที่จะตรวจสอบและอนุมัติแพ็คเกจให้ผ่านระบบทันที
            </div>
            <button
              type="button"
              onClick={() => setInquiryOpen(false)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold min-h-[42px]"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        ) : (
          <form onSubmit={handleInquirySubmit} className="space-y-3">
            {inqError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
                {inqError}
              </div>
            )}

            <div>
              <label
                htmlFor="inq-school"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                ชื่อโรงเรียน / หน่วยงาน
              </label>
              <input
                id="inq-school"
                type="text"
                required
                value={inqSchoolName}
                onChange={(e) => setInqSchoolName(e.target.value)}
                placeholder="เช่น โรงเรียนมัธยมตัวอย่าง"
                className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inq-contact"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  ชื่อผู้ติดต่อ
                </label>
                <input
                  id="inq-contact"
                  type="text"
                  required
                  value={inqContactName}
                  onChange={(e) => setInqContactName(e.target.value)}
                  placeholder="ชื่อ-นามสกุล หรือตำแหน่ง"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="inq-email"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  อีเมล
                </label>
                <input
                  id="inq-email"
                  type="email"
                  required
                  value={inqEmail}
                  onChange={(e) => setInqEmail(e.target.value)}
                  placeholder="admin@school.ac.th"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="inq-plan"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  แพ็คเกจที่สนใจ
                </label>
                <select
                  id="inq-plan"
                  value={inqPlan}
                  onChange={(e) => setInqPlan(e.target.value as SchoolPlanTier)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm bg-white"
                >
                  {SCHOOL_PLAN_LIST.map((p) => (
                    <option key={p.tier} value={p.tier}>
                      {p.nameEn} ({p.nameTh})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="inq-rooms"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  จำนวนห้องเรียนโดยประมาณ
                </label>
                <input
                  id="inq-rooms"
                  type="number"
                  min={1}
                  max={500}
                  value={inqClassrooms}
                  onChange={(e) => setInqClassrooms(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm font-mono-num"
                />
              </div>
              <div>
                <label
                  htmlFor="inq-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  เบอร์โทรศัพท์
                </label>
                <input
                  id="inq-phone"
                  type="tel"
                  value={inqPhone}
                  onChange={(e) => setInqPhone(e.target.value)}
                  placeholder="08x-xxx-xxxx"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="inq-message"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                รายละเอียดเพิ่มเติม (เช่น ต้องการเอกสารจัดซื้อ หรือจำนวนนักเรียน)
              </label>
              <textarea
                id="inq-message"
                rows={2}
                value={inqMessage}
                onChange={(e) => setInqMessage(e.target.value)}
                placeholder="ระบุช่วงเวลาที่สะดวกให้ติดต่อกลับหรือรายละเอียดเพิ่มเติม"
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={inqSubmitting}
              className="w-full py-3 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[44px]"
            >
              {inqSubmitting ? 'กำลังส่งคำขอ...' : 'ส่งคำขอใบเสนอราคา'}
            </button>
          </form>
        )}
      </BaseModal>
    </div>
  );
};
