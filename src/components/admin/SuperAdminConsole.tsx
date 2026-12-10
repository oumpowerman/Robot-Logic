import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  KeyRound,
  LogOut,
  Mail,
  Plus,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import {
  formatQuotaCount,
  getPlanDefinition,
  SCHOOL_PLAN_LIST,
  type SchoolPlanTier,
} from '../../shared/schoolPlans.ts';
import type {
  SchoolClassroom,
  SchoolInquiry,
  SchoolRecord,
} from '../../types/game.ts';
import { apiUrl } from '../../lib/apiBase.ts';
import { BaseModal } from '../ui/BaseModal.tsx';

interface SuperAdminConsoleProps {
  onBackToLanding: () => void;
}

export const SuperAdminConsole: React.FC<SuperAdminConsoleProps> = ({
  onBackToLanding,
}) => {
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    configured: boolean;
    mode: 'env' | 'claimed' | 'unclaimed';
    authenticated: boolean;
  }>({
    loading: true,
    configured: false,
    mode: 'unclaimed',
    authenticated: false,
  });

  // Keep Super Admin token strictly in memory (never localStorage)
  const adminTokenRef = useRef<string | null>(null);

  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<'schools' | 'inquiries'>('schools');
  const [schoolsList, setSchoolsList] = useState<SchoolRecord[]>([]);
  const [inquiriesList, setInquiriesList] = useState<SchoolInquiry[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Create School Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newContactName, setNewContactName] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newPlanTier, setNewPlanTier] = useState<SchoolPlanTier>('school');
  const [newRoomName, setNewRoomName] = useState('ม.1/1');
  const [newAdminUser, setNewAdminUser] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  const [createdBanner, setCreatedBanner] = useState<{
    school: SchoolRecord;
    classroom: SchoolClassroom;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Edit School Plan/Quota Modal
  const [editingSchool, setEditingSchool] = useState<SchoolRecord | null>(null);
  const [editPlanTier, setEditPlanTier] = useState<SchoolPlanTier>('school');
  const [editMaxRooms, setEditMaxRooms] = useState<number>(15);
  const [editMaxStudents, setEditMaxStudents] = useState<number>(750);
  const [editStatus, setEditStatus] = useState<'active' | 'suspended'>('active');

  // Approve Inquiry Modal
  const [approvingInquiry, setApprovingInquiry] = useState<SchoolInquiry | null>(null);
  const [approveAdminUser, setApproveAdminUser] = useState('');
  const [approveAdminPass, setApproveAdminPass] = useState('');
  const [approvePlanTier, setApprovePlanTier] = useState<SchoolPlanTier>('school');

  const adminFetch = useCallback(async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (adminTokenRef.current) {
      headers.set('Authorization', `Bearer ${adminTokenRef.current}`);
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(apiUrl(path), {
      ...init,
      headers,
      credentials: 'include',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Super Admin');
    }
    return data;
  }, []);

  const loadDashboardData = useCallback(async () => {
    setDataLoading(true);
    setActionError(null);
    try {
      const data = await adminFetch('/api/admin/schools');
      setSchoolsList(Array.isArray(data.schools) ? data.schools : []);
      setInquiriesList(Array.isArray(data.inquiries) ? data.inquiries : []);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ');
    } finally {
      setDataLoading(false);
    }
  }, [adminFetch]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(apiUrl('/api/admin/auth/status'), {
          credentials: 'include',
        });
        const data = await res.json();
        if (cancelled) return;
        setAuthStatus({
          loading: false,
          configured: Boolean(data.configured),
          mode: data.mode ?? 'unclaimed',
          authenticated: Boolean(data.authenticated),
        });
        if (data.authenticated) {
          void loadDashboardData();
        }
      } catch {
        if (!cancelled) {
          setAuthStatus((prev) => ({ ...prev, loading: false }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadDashboardData]);

  const handleCopy = (val: string) => {
    try {
      navigator.clipboard?.writeText(val);
      setCopiedKey(val);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {}
  };

  const handleClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!authStatus.configured) {
      if (passwordInput.length < 8) {
        setAuthError('กรุณาตั้งรหัสผ่าน Super Admin อย่างน้อย 8 ตัวอักษร');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
        return;
      }
    }
    setAuthSubmitting(true);
    try {
      const endpoint = authStatus.configured
        ? '/api/admin/auth/login'
        : '/api/admin/auth/claim';
      const res = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'ยืนยันสิทธิ์ไม่สำเร็จ');
      }
      if (typeof data.token === 'string') {
        adminTokenRef.current = data.token;
      }
      setPasswordInput('');
      setConfirmPasswordInput('');
      setAuthStatus((prev) => ({
        ...prev,
        configured: true,
        authenticated: true,
      }));
      await loadDashboardData();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'ยืนยันสิทธิ์ไม่สำเร็จ');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminLogout = async () => {
    try {
      await fetch(apiUrl('/api/admin/auth/logout'), {
        method: 'POST',
        credentials: 'include',
      });
    } catch {}
    adminTokenRef.current = null;
    setAuthStatus((prev) => ({ ...prev, authenticated: false }));
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      const data = await adminFetch('/api/admin/schools', {
        method: 'POST',
        body: JSON.stringify({
          schoolName: newSchoolName,
          contactName: newContactName,
          contactEmail: newContactEmail,
          planTier: newPlanTier,
          firstClassroomName: newRoomName,
          adminUsername: newAdminUser,
          adminPassword: newAdminPass,
        }),
      });
      setCreatedBanner({ school: data.school, classroom: data.classroom });
      setNewSchoolName('');
      setNewContactName('');
      setNewContactEmail('');
      setNewAdminUser('');
      setNewAdminPass('');
      setCreateOpen(false);
      await loadDashboardData();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'สร้างโรงเรียนไม่สำเร็จ');
    }
  };

  const handleSaveSchoolEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSchool) return;
    setActionError(null);
    try {
      await adminFetch(`/api/admin/schools/${editingSchool.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          planTier: editPlanTier,
          maxClassrooms: editMaxRooms,
          maxStudents: editMaxStudents,
          status: editStatus,
        }),
      });
      setEditingSchool(null);
      await loadDashboardData();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'บันทึกแพ็คเกจไม่สำเร็จ');
    }
  };

  const handleApproveInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingInquiry) return;
    setActionError(null);
    try {
      const data = await adminFetch(
        `/api/admin/inquiries/${approvingInquiry.id}/approve`,
        {
          method: 'POST',
          body: JSON.stringify({
            schoolName: approvingInquiry.schoolName,
            contactName: approvingInquiry.contactName,
            contactEmail: approvingInquiry.contactEmail,
            contactPhone: approvingInquiry.contactPhone,
            planTier: approvePlanTier,
            adminUsername: approveAdminUser,
            adminPassword: approveAdminPass,
          }),
        }
      );
      setCreatedBanner({ school: data.school, classroom: data.classroom });
      setApprovingInquiry(null);
      setApproveAdminUser('');
      setApproveAdminPass('');
      setActiveTab('schools');
      await loadDashboardData();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'อนุมัติคำขอไม่สำเร็จ');
    }
  };

  const handleUpdateInquiryStatus = async (
    id: number,
    status: 'contacted' | 'closed'
  ) => {
    try {
      await adminFetch(`/api/admin/inquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadDashboardData();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'อัปเดตสถานะคำขอไม่สำเร็จ');
    }
  };

  const totalClassrooms = schoolsList.reduce(
    (sum, s) => sum + (s.classroomCount ?? 0),
    0
  );
  const totalStudents = schoolsList.reduce(
    (sum, s) => sum + (s.studentCount ?? 0),
    0
  );
  const newInquiriesCount = inquiriesList.filter((i) => i.status === 'new').length;

  // Auth Gate Screen
  if (!authStatus.authenticated) {
    return (
      <div className="min-h-[100dvh] bg-[#F7F9FF] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#DCE4F5] p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold text-slate-900">
                  Super Admin Console
                </h1>
                <p className="text-xs text-slate-500">
                  ศูนย์ควบคุมลิขสิทธิ์และโควต้าโรงเรียน
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackToLanding}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              กลับ
            </button>
          </div>

          {authStatus.loading ? (
            <div className="py-8 text-center text-sm text-slate-500">
              กำลังตรวจสอบสิทธิ์ระบบ...
            </div>
          ) : (
            <form onSubmit={handleClaimOrLogin} className="space-y-4">
              {!authStatus.configured ? (
                <div className="p-3.5 rounded-2xl bg-[#F4F6FF] border border-[#DCE3FA] text-xs text-slate-700 leading-relaxed">
                  <strong>การตั้งค่าเจ้าของแพลตฟอร์มครั้งแรก:</strong>{' '}
                  ตั้งรหัสผ่านหลักสำหรับ Super Admin (อย่างน้อย 8 ตัวอักษร)
                  รหัสจะถูกเข้ารหัสเก็บฝั่งเซิร์ฟเวอร์และล็อกสิทธิ์ทันที
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  กรอกรหัสผ่าน Super Admin เพื่อจัดการโรงเรียน โควต้าห้องเรียน และคำขอใบเสนอราคา
                </p>
              )}

              {authError && (
                <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
                  {authError}
                </div>
              )}

              <div>
                <label
                  htmlFor="super-admin-pass"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  รหัสผ่าน Super Admin
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="super-admin-pass"
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={
                      authStatus.configured
                        ? 'กรอกรหัสผ่าน Super Admin'
                        : 'ตั้งรหัสผ่านอย่างน้อย 8 ตัวอักษร'
                    }
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                  />
                </div>
              </div>

              {!authStatus.configured && (
                <div>
                  <label
                    htmlFor="super-admin-pass-confirm"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    ยืนยันรหัสผ่านอีกครั้ง
                  </label>
                  <input
                    id="super-admin-pass-confirm"
                    type="password"
                    required
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="กรอกรหัสผ่านให้ตรงกัน"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D6E0F2] text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm min-h-[44px]"
              >
                {authSubmitting
                  ? 'กำลังตรวจสอบ...'
                  : authStatus.configured
                    ? 'เข้าสู่ระบบ Super Admin'
                    : 'บันทึกรหัสผ่านและเข้าสู่ศูนย์ควบคุม'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Authenticated Super Admin SaaS Console
  return (
    <div className="min-h-[100dvh] bg-[#F7F9FF] text-slate-900 flex flex-col">
      <header className="bg-white border-b border-[#DCE4F5] pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToLanding}
              className="p-2 rounded-xl bg-[#F4F7FE] hover:bg-[#E6ECF8] text-slate-700"
              aria-label="กลับหน้าหลัก"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900">
                Super Admin Console
              </h1>
              <p className="text-[11px] text-slate-500">
                บริหารจัดการโรงเรียน แพ็คเกจ และโควต้าห้องเรียนทั้งหมด
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs sm:text-sm font-semibold min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มโรงเรียนใหม่</span>
            </button>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold min-h-[40px]"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">ออก</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1">
        {createdBanner && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-emerald-950 space-y-0.5">
              <div className="font-bold">
                สร้างโรงเรียน {createdBanner.school.name} เรียบร้อยแล้ว
              </div>
              <div>
                รหัสโรงเรียน:{' '}
                <strong className="font-mono-num">{createdBanner.school.code}</strong> ·
                Join Code ห้อง {createdBanner.classroom.name}:{' '}
                <strong className="font-mono-num">
                  {createdBanner.classroom.joinCode}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    `โรงเรียน: ${createdBanner.school.name}\nรหัสโรงเรียน (ครู): ${createdBanner.school.code}\nJoin Code ห้อง ${createdBanner.classroom.name} (นักเรียน): ${createdBanner.classroom.joinCode}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-semibold"
              >
                {copiedKey ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>คัดลอกข้อมูลส่งให้โรงเรียน</span>
              </button>
              <button
                type="button"
                onClick={() => setCreatedBanner(null)}
                className="text-xs text-emerald-700 hover:underline px-2"
              >
                ปิด
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">
            {actionError}
          </div>
        )}

        {/* 4 SaaS KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#DCE4F5] p-4">
            <div className="text-xs text-slate-500">โรงเรียนในระบบ</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              {schoolsList.length}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#DCE4F5] p-4">
            <div className="text-xs text-slate-500">ห้องเรียนทั้งหมด</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-[#5658E5] mt-1">
              {totalClassrooms}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#DCE4F5] p-4">
            <div className="text-xs text-slate-500">นักเรียนทั้งหมด</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-emerald-700 mt-1">
              {totalStudents}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#DCE4F5] p-4">
            <div className="text-xs text-slate-500">คำขอใบเสนอราคาใหม่</div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-amber-600 mt-1">
              {newInquiriesCount}
            </div>
          </div>
        </div>

        {/* View Switcher */}
        <div className="flex items-center gap-2 border-b border-[#DCE4F5]">
          <button
            type="button"
            onClick={() => setActiveTab('schools')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'schools'
                ? 'border-[#5658E5] text-[#5658E5]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="w-4 h-4" />
              รายชื่อโรงเรียนและแพ็คเกจ ({schoolsList.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inquiries')}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'inquiries'
                ? 'border-[#5658E5] text-[#5658E5]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-4 h-4" />
              คำขอใบเสนอราคา ({inquiriesList.length})
            </span>
          </button>
        </div>

        {dataLoading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            กำลังโหลดข้อมูลโรงเรียน...
          </div>
        ) : activeTab === 'schools' ? (
          <div className="bg-white rounded-2xl border border-[#DCE4F5] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFF] border-b border-[#E2E8F5] text-xs font-semibold text-slate-500">
                    <th className="py-3 px-4">รหัส / โรงเรียน</th>
                    <th className="py-3 px-4">แพ็คเกจ</th>
                    <th className="py-3 px-4 text-right">โควต้าห้องเรียน</th>
                    <th className="py-3 px-4 text-right">โควต้านักเรียน</th>
                    <th className="py-3 px-4">สถานะ</th>
                    <th className="py-3 px-4 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5FA]">
                  {schoolsList.map((school) => {
                    const plan = getPlanDefinition(school.planTier);
                    return (
                      <tr key={school.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">{school.name}</div>
                          <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                            {school.code}
                            {school.contactEmail ? ` · ${school.contactEmail}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">{plan.nameEn}</div>
                          <div className="text-xs text-slate-500">{plan.nameTh}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num text-slate-700">
                          {formatQuotaCount(
                            school.classroomCount ?? 0,
                            school.maxClassrooms
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num text-slate-700">
                          {formatQuotaCount(
                            school.studentCount ?? 0,
                            school.maxStudents
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-xs font-semibold ${
                              school.status === 'active'
                                ? 'text-emerald-700'
                                : 'text-rose-600'
                            }`}
                          >
                            {school.status === 'active' ? 'ใช้งานปกติ' : 'ระงับสิทธิ์'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSchool(school);
                              setEditPlanTier(school.planTier);
                              setEditMaxRooms(school.maxClassrooms);
                              setEditMaxStudents(school.maxStudents);
                              setEditStatus(school.status);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F3F6FD] hover:bg-[#E4ECFA] text-slate-800 text-xs font-semibold min-h-[34px]"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>ปรับแพ็คเกจ</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#DCE4F5] divide-y divide-[#F1F5FA]">
            {inquiriesList.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                ยังไม่มีคำขอใบเสนอราคาเข้ามาในขณะนี้
              </div>
            ) : (
              inquiriesList.map((inq) => (
                <div
                  key={inq.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{inq.schoolName}</span>
                      <span className="text-xs font-mono-num text-[#5658E5] font-semibold">
                        แพ็คเกจ {getPlanDefinition(inq.requestedPlan).nameEn} ·{' '}
                        {inq.estimatedClassrooms} ห้อง
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        ({inq.status})
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      ผู้ติดต่อ: {inq.contactName} · {inq.contactEmail}
                      {inq.contactPhone ? ` · ${inq.contactPhone}` : ''}
                    </div>
                    {inq.message && (
                      <p className="text-xs text-slate-500">{inq.message}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {inq.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          setApprovingInquiry(inq);
                          setApprovePlanTier(inq.requestedPlan);
                          setApproveAdminUser(inq.contactName);
                          setApproveAdminPass('');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white text-xs font-semibold min-h-[36px]"
                      >
                        อนุมัติและสร้างโรงเรียน
                      </button>
                    )}
                    {inq.status === 'new' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateInquiryStatus(inq.id, 'contacted')}
                        className="px-3 py-2 rounded-xl bg-[#F3F6FD] hover:bg-[#E4ECFA] text-slate-700 text-xs font-semibold min-h-[36px]"
                      >
                        ทำเครื่องหมายว่าติดต่อแล้ว
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Create School Modal */}
      <BaseModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="สร้างโรงเรียนใหม่และกำหนดแพ็คเกจ"
        size="md"
      >
        <form onSubmit={handleCreateSchool} className="space-y-3">
          <div>
            <label
              htmlFor="admin-new-school"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              ชื่อโรงเรียน
            </label>
            <input
              id="admin-new-school"
              type="text"
              required
              value={newSchoolName}
              onChange={(e) => setNewSchoolName(e.target.value)}
              placeholder="เช่น โรงเรียนสาธิตวิทยาการ"
              className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-new-plan"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                แพ็คเกจลิขสิทธิ์
              </label>
              <select
                id="admin-new-plan"
                value={newPlanTier}
                onChange={(e) => setNewPlanTier(e.target.value as SchoolPlanTier)}
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm bg-white"
              >
                {SCHOOL_PLAN_LIST.map((p) => (
                  <option key={p.tier} value={p.tier}>
                    {p.nameEn} — {p.nameTh}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="admin-new-room"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                ชื่อห้องเรียนเริ่มต้น
              </label>
              <input
                id="admin-new-room"
                type="text"
                required
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-new-contact"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                ชื่อผู้ติดต่อ
              </label>
              <input
                id="admin-new-contact"
                type="text"
                value={newContactName}
                onChange={(e) => setNewContactName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="admin-new-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                อีเมลติดต่อ
              </label>
              <input
                id="admin-new-email"
                type="email"
                value={newContactEmail}
                onChange={(e) => setNewContactEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EEF2FA]">
            <div>
              <label
                htmlFor="admin-new-user"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                ชื่อผู้ใช้ครูผู้ดูแลโรงเรียน
              </label>
              <input
                id="admin-new-user"
                type="text"
                required
                value={newAdminUser}
                onChange={(e) => setNewAdminUser(e.target.value)}
                placeholder="เช่น ครูหัวหน้ากลุ่มสาระ"
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="admin-new-pass"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                รหัสผ่านเริ่มต้น (6 ตัวขึ้นไป)
              </label>
              <input
                id="admin-new-pass"
                type="password"
                required
                minLength={6}
                value={newAdminPass}
                onChange={(e) => setNewAdminPass(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[42px]"
          >
            สร้างโรงเรียนและออกรหัสทันที
          </button>
        </form>
      </BaseModal>

      {/* Edit School Plan & Quota Modal */}
      <BaseModal
        isOpen={Boolean(editingSchool)}
        onClose={() => setEditingSchool(null)}
        title={`ปรับแพ็คเกจ: ${editingSchool?.name ?? ''}`}
        subtitle={`รหัสโรงเรียน ${editingSchool?.code ?? ''}`}
        size="sm"
        compact
      >
        <form onSubmit={handleSaveSchoolEdit} className="space-y-3">
          <div>
            <label
              htmlFor="edit-plan-tier"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              แพ็คเกจ
            </label>
            <select
              id="edit-plan-tier"
              value={editPlanTier}
              onChange={(e) => {
                const nextTier = e.target.value as SchoolPlanTier;
                setEditPlanTier(nextTier);
                const def = getPlanDefinition(nextTier);
                setEditMaxRooms(def.maxClassrooms);
                setEditMaxStudents(def.maxStudents);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm bg-white"
            >
              {SCHOOL_PLAN_LIST.map((p) => (
                <option key={p.tier} value={p.tier}>
                  {p.nameEn} ({p.nameTh})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="edit-max-rooms"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                โควต้าห้อง (-1 = ไม่จำกัด)
              </label>
              <input
                id="edit-max-rooms"
                type="number"
                value={editMaxRooms}
                onChange={(e) => setEditMaxRooms(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm font-mono-num"
              />
            </div>
            <div>
              <label
                htmlFor="edit-max-students"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                นักเรียนสูงสุด (-1 = ไม่จำกัด)
              </label>
              <input
                id="edit-max-students"
                type="number"
                value={editMaxStudents}
                onChange={(e) => setEditMaxStudents(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm font-mono-num"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="edit-school-status"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              สถานะการใช้งาน
            </label>
            <select
              id="edit-school-status"
              value={editStatus}
              onChange={(e) =>
                setEditStatus(e.target.value === 'suspended' ? 'suspended' : 'active')
              }
              className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm bg-white"
            >
              <option value="active">ใช้งานปกติ (Active)</option>
              <option value="suspended">ระงับสิทธิ์ชั่วคราว (Suspended)</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[40px]"
          >
            บันทึกการเปลี่ยนแปลง
          </button>
        </form>
      </BaseModal>

      {/* Approve Inquiry to Live School Modal */}
      <BaseModal
        isOpen={Boolean(approvingInquiry)}
        onClose={() => setApprovingInquiry(null)}
        title={`อนุมัติเปิดโรงเรียน: ${approvingInquiry?.schoolName ?? ''}`}
        subtitle="ตั้งบัญชีครูผู้ดูแลเริ่มต้นเพื่อสร้าง Tenant และรหัสห้องเรียนให้โรงเรียนนี้"
        size="sm"
        compact
      >
        <form onSubmit={handleApproveInquiry} className="space-y-3">
          <div>
            <label
              htmlFor="approve-plan"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              แพ็คเกจที่อนุมัติ
            </label>
            <select
              id="approve-plan"
              value={approvePlanTier}
              onChange={(e) => setApprovePlanTier(e.target.value as SchoolPlanTier)}
              className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm bg-white"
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
              htmlFor="approve-user"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              ชื่อผู้ใช้ครูผู้ดูแล
            </label>
            <input
              id="approve-user"
              type="text"
              required
              value={approveAdminUser}
              onChange={(e) => setApproveAdminUser(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="approve-pass"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              รหัสผ่านเริ่มต้น (6 ตัวขึ้นไป)
            </label>
            <input
              id="approve-pass"
              type="password"
              required
              minLength={6}
              value={approveAdminPass}
              onChange={(e) => setApproveAdminPass(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D6E0F2] text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm min-h-[40px]"
          >
            ยืนยันอนุมัติและสร้างโรงเรียน
          </button>
        </form>
      </BaseModal>
    </div>
  );
};
