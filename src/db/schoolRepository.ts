import crypto from 'crypto';
import { and, count, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  schoolClassrooms,
  schoolInquiries,
  schools,
  systemSettings,
  users,
} from './schema.ts';
import {
  getPlanDefinition,
  isQuotaExceeded,
  isValidPlanTier,
  type SchoolPlanTier,
} from '../shared/schoolPlans.ts';
import type {
  SchoolClassroom,
  SchoolInquiry,
  SchoolQuotaSummary,
  SchoolRecord,
  UserProfile,
} from '../types/game.ts';
import {
  hashClassroomPassword,
  timingSafeSecretEquals,
  verifyClassroomPassword,
} from '../middleware/auth.ts';
import { mapDbUserToProfile } from './repository.ts';

const SUPER_ADMIN_HASH_KEY = 'super_admin_password_hash';
const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class QuotaExceededError extends Error {
  statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'QuotaExceededError';
  }
}

export class TenantAccessError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = 'TenantAccessError';
    this.statusCode = statusCode;
  }
}

function randomCode(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += JOIN_CODE_ALPHABET[bytes[i] % JOIN_CODE_ALPHABET.length];
  }
  return out;
}

export function mapDbSchool(
  row: typeof schools.$inferSelect,
  counts?: { classroomCount?: number; studentCount?: number; teacherCount?: number }
): SchoolRecord {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    planTier: isValidPlanTier(row.planTier) ? row.planTier : 'trial',
    maxClassrooms: row.maxClassrooms,
    maxStudents: row.maxStudents,
    maxTeachers: row.maxTeachers,
    status: row.status === 'suspended' ? 'suspended' : 'active',
    contactName: row.contactName,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    classroomCount: counts?.classroomCount,
    studentCount: counts?.studentCount,
    teacherCount: counts?.teacherCount,
  };
}

export function mapDbClassroom(
  row: typeof schoolClassrooms.$inferSelect,
  studentCount?: number
): SchoolClassroom {
  return {
    id: row.id,
    schoolId: row.schoolId,
    name: row.name,
    gradeLevel: row.gradeLevel,
    joinCode: row.joinCode,
    teacherUid: row.teacherUid ?? null,
    isActive: row.isActive,
    studentCount,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapDbInquiry(row: typeof schoolInquiries.$inferSelect): SchoolInquiry {
  const status =
    row.status === 'contacted' || row.status === 'approved' || row.status === 'closed'
      ? row.status
      : 'new';
  return {
    id: row.id,
    schoolName: row.schoolName,
    contactName: row.contactName,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    requestedPlan: isValidPlanTier(row.requestedPlan) ? row.requestedPlan : 'school',
    estimatedClassrooms: row.estimatedClassrooms,
    message: row.message,
    status,
    createdAt: row.createdAt.toISOString(),
  };
}

export function assertSchoolActive(school: typeof schools.$inferSelect) {
  if (school.status !== 'active') {
    throw new TenantAccessError(
      'บัญชีโรงเรียนนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ',
      403
    );
  }
  if (school.expiresAt && school.expiresAt.getTime() < Date.now()) {
    throw new TenantAccessError(
      'สิทธิ์แพ็คเกจของโรงเรียนนี้หมดอายุแล้ว กรุณาต่ออายุหรืออัปเกรดแพ็คเกจ',
      403
    );
  }
}

export async function generateUniqueSchoolCode(): Promise<string> {
  for (let i = 0; i < 12; i++) {
    const candidate = `SCH-${randomCode(4)}`;
    const existing = await db
      .select({ id: schools.id })
      .from(schools)
      .where(eq(schools.code, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
  }
  return `SCH-${randomCode(6)}`;
}

export async function generateUniqueJoinCode(): Promise<string> {
  for (let i = 0; i < 16; i++) {
    const candidate = randomCode(6);
    const existing = await db
      .select({ id: schoolClassrooms.id })
      .from(schoolClassrooms)
      .where(eq(schoolClassrooms.joinCode, candidate))
      .limit(1);
    if (existing.length === 0) return candidate;
  }
  return randomCode(8);
}

export async function ensureDefaultDemoSchool() {
  const existing = await db
    .select()
    .from(schools)
    .where(eq(schools.code, 'DEMO-01'))
    .limit(1);

  let demoSchool = existing[0];
  if (!demoSchool) {
    const inserted = await db
      .insert(schools)
      .values({
        code: 'DEMO-01',
        name: 'โรงเรียนสาธิต RoboLogic',
        planTier: 'school',
        maxClassrooms: 15,
        maxStudents: 750,
        maxTeachers: 15,
        status: 'active',
        contactName: 'ผู้ดูแลระบบสาธิต',
        contactEmail: 'demo@robologic.local',
      })
      .onConflictDoNothing()
      .returning();
    demoSchool =
      inserted[0] ??
      (await db.select().from(schools).where(eq(schools.code, 'DEMO-01')).limit(1))[0];
  }

  if (demoSchool) {
    const existingRoom = await db
      .select()
      .from(schoolClassrooms)
      .where(eq(schoolClassrooms.joinCode, 'DEMO01'))
      .limit(1);
    if (!existingRoom[0]) {
      await db
        .insert(schoolClassrooms)
        .values({
          schoolId: demoSchool.id,
          name: 'ม.1/1',
          gradeLevel: 'ม.1',
          joinCode: 'DEMO01',
          isActive: true,
        })
        .onConflictDoNothing();
    }
  }
  return demoSchool;
}

export async function getSchoolById(schoolId: number) {
  const rows = await db
    .select()
    .from(schools)
    .where(eq(schools.id, schoolId))
    .limit(1);
  return rows[0] ?? null;
}

export async function getSchoolByCode(rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;
  const rows = await db
    .select()
    .from(schools)
    .where(eq(schools.code, code))
    .limit(1);
  return rows[0] ?? null;
}

export async function getClassroomByJoinCode(rawJoinCode: string) {
  const joinCode = rawJoinCode.trim().toUpperCase();
  if (!joinCode) return null;
  const rows = await db
    .select()
    .from(schoolClassrooms)
    .where(eq(schoolClassrooms.joinCode, joinCode))
    .limit(1);
  return rows[0] ?? null;
}

export async function getSchoolQuotaSummary(schoolId: number): Promise<SchoolQuotaSummary> {
  const school = await getSchoolById(schoolId);
  if (!school) {
    throw new TenantAccessError('ไม่พบข้อมูลโรงเรียนในระบบ', 404);
  }

  const classrooms = await db
    .select()
    .from(schoolClassrooms)
    .where(eq(schoolClassrooms.schoolId, schoolId))
    .orderBy(desc(schoolClassrooms.createdAt));

  const schoolUsers = await db
    .select({
      role: users.role,
      classroomId: users.classroomId,
      classroom: users.classroom,
    })
    .from(users)
    .where(eq(users.schoolId, schoolId));

  let usedStudents = 0;
  let usedTeachers = 0;
  const countByClassroomId = new Map<number, number>();
  const countByClassroomName = new Map<string, number>();

  for (const u of schoolUsers) {
    if (u.role === 'teacher') {
      usedTeachers += 1;
    } else {
      usedStudents += 1;
      if (u.classroomId) {
        countByClassroomId.set(u.classroomId, (countByClassroomId.get(u.classroomId) ?? 0) + 1);
      } else if (u.classroom) {
        countByClassroomName.set(u.classroom, (countByClassroomName.get(u.classroom) ?? 0) + 1);
      }
    }
  }

  const mappedClassrooms = classrooms.map((room) =>
    mapDbClassroom(
      room,
      (countByClassroomId.get(room.id) ?? 0) + (countByClassroomName.get(room.name) ?? 0)
    )
  );

  return {
    school: mapDbSchool(school, {
      classroomCount: classrooms.length,
      studentCount: usedStudents,
      teacherCount: usedTeachers,
    }),
    usedClassrooms: classrooms.length,
    usedStudents,
    usedTeachers,
    classrooms: mappedClassrooms,
  };
}

export async function createClassroomForSchool(params: {
  schoolId: number;
  name: string;
  gradeLevel: string;
  teacherUid: string;
}): Promise<SchoolClassroom> {
  const school = await getSchoolById(params.schoolId);
  if (!school) {
    throw new TenantAccessError('ไม่พบโรงเรียนที่ระบุ', 404);
  }
  assertSchoolActive(school);

  const cleanName = params.name.trim().slice(0, 30);
  if (cleanName.length < 2) {
    throw new Error('กรุณากรอกชื่อห้องเรียนอย่างน้อย 2 ตัวอักษร (เช่น ม.1/1)');
  }

  const [{ value: existingCount }] = await db
    .select({ value: count() })
    .from(schoolClassrooms)
    .where(eq(schoolClassrooms.schoolId, params.schoolId));

  if (isQuotaExceeded(Number(existingCount), school.maxClassrooms)) {
    throw new QuotaExceededError(
      `แพ็คเกจ ${getPlanDefinition(school.planTier).nameTh} สร้างห้องเรียนได้สูงสุด ${school.maxClassrooms} ห้อง กรุณาอัปเกรดแพ็คเกจเพื่อเพิ่มห้องเรียน`
    );
  }

  const joinCode = await generateUniqueJoinCode();
  const inserted = await db
    .insert(schoolClassrooms)
    .values({
      schoolId: params.schoolId,
      name: cleanName,
      gradeLevel: (params.gradeLevel || 'ม.1').slice(0, 12),
      joinCode,
      teacherUid: params.teacherUid,
      isActive: true,
    })
    .returning();

  return mapDbClassroom(inserted[0], 0);
}

export async function updateClassroomForSchool(params: {
  schoolId: number;
  classroomId: number;
  isActive?: boolean;
  name?: string;
}): Promise<SchoolClassroom> {
  const patch: Partial<typeof schoolClassrooms.$inferInsert> = {};
  if (typeof params.isActive === 'boolean') patch.isActive = params.isActive;
  if (typeof params.name === 'string' && params.name.trim().length >= 2) {
    patch.name = params.name.trim().slice(0, 30);
  }

  const updated = await db
    .update(schoolClassrooms)
    .set(patch)
    .where(
      and(
        eq(schoolClassrooms.id, params.classroomId),
        eq(schoolClassrooms.schoolId, params.schoolId)
      )
    )
    .returning();

  if (!updated[0]) {
    throw new TenantAccessError('ไม่พบห้องเรียนนี้ในโรงเรียนของคุณ', 404);
  }
  return mapDbClassroom(updated[0]);
}

export async function createSchoolWithAdmin(params: {
  schoolName: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  planTier?: SchoolPlanTier;
  firstClassroomName?: string;
  gradeLevel?: string;
  adminUsername: string;
  adminPassword: string;
  customMaxClassrooms?: number;
  customMaxStudents?: number;
  customMaxTeachers?: number;
}): Promise<{
  school: SchoolRecord;
  classroom: SchoolClassroom;
  adminProfile: UserProfile;
}> {
  const cleanSchoolName = params.schoolName.trim().slice(0, 100);
  const cleanContactName = params.contactName.trim().slice(0, 80);
  const cleanContactEmail = params.contactEmail.trim().slice(0, 120);
  const cleanAdminUsername = params.adminUsername.trim().slice(0, 50);

  if (cleanSchoolName.length < 2) {
    throw new Error('กรุณากรอกชื่อโรงเรียนอย่างน้อย 2 ตัวอักษร');
  }
  if (cleanAdminUsername.length < 2) {
    throw new Error('กรุณาตั้งชื่อผู้ใช้คุณครูผู้ดูแลอย่างน้อย 2 ตัวอักษร');
  }
  if (!params.adminPassword || params.adminPassword.length < 6) {
    throw new Error('กรุณาตั้งรหัสผ่านผู้ดูแลโรงเรียนอย่างน้อย 6 ตัวอักษร');
  }

  const plan = getPlanDefinition(params.planTier ?? 'trial');
  const schoolCode = await generateUniqueSchoolCode();
  const joinCode = await generateUniqueJoinCode();
  const expiresAt =
    plan.tier === 'trial'
      ? new Date(Date.now() + (plan.trialDays ?? 30) * 24 * 60 * 60 * 1000)
      : null;

  const [schoolRow] = await db
    .insert(schools)
    .values({
      code: schoolCode,
      name: cleanSchoolName,
      planTier: plan.tier,
      maxClassrooms: params.customMaxClassrooms ?? plan.maxClassrooms,
      maxStudents: params.customMaxStudents ?? plan.maxStudents,
      maxTeachers: params.customMaxTeachers ?? plan.maxTeachers,
      status: 'active',
      contactName: cleanContactName || cleanAdminUsername,
      contactEmail: cleanContactEmail || `${schoolCode.toLowerCase()}@school.local`,
      contactPhone: (params.contactPhone ?? '').trim().slice(0, 30),
      expiresAt,
    })
    .returning();

  const normalizedKey = cleanAdminUsername.toLowerCase().replace(/\s+/g, '_');
  const adminUid = `cls-s${schoolRow.id}-${normalizedKey}`;
  const firstClassName = (params.firstClassroomName || 'ม.1/1').trim().slice(0, 30);

  const [classroomRow] = await db
    .insert(schoolClassrooms)
    .values({
      schoolId: schoolRow.id,
      name: firstClassName,
      gradeLevel: (params.gradeLevel || 'ม.1').slice(0, 12),
      joinCode,
      teacherUid: adminUid,
      isActive: true,
    })
    .returning();

  const [adminRow] = await db
    .insert(users)
    .values({
      uid: adminUid,
      schoolId: schoolRow.id,
      classroomId: classroomRow.id,
      isSchoolAdmin: true,
      email: cleanContactEmail || `${normalizedKey}@${schoolCode.toLowerCase()}.local`,
      displayName: cleanAdminUsername,
      passwordHash: hashClassroomPassword(params.adminPassword),
      role: 'teacher',
      classroom: firstClassName,
    })
    .returning();

  const schoolMapped = mapDbSchool(schoolRow, {
    classroomCount: 1,
    studentCount: 0,
    teacherCount: 1,
  });

  return {
    school: schoolMapped,
    classroom: mapDbClassroom(classroomRow, 0),
    adminProfile: mapDbUserToProfile(adminRow, schoolRow),
  };
}

export async function authenticateOrJoinByClassroomCode(params: {
  joinCode: string;
  username: string;
  password: string;
}): Promise<UserProfile> {
  const cleanJoinCode = params.joinCode.trim().toUpperCase();
  const cleanName = params.username.trim().slice(0, 50);

  if (!cleanJoinCode || cleanJoinCode.length < 4) {
    throw new Error('กรุณากรอกรหัสห้องเรียน (Join Code 6 หลัก) ที่ได้รับจากคุณครู');
  }
  if (cleanName.length < 2) {
    throw new Error('กรุณาตั้งชื่ออย่างน้อย 2 ตัวอักษร');
  }
  if (!params.password || params.password.length < 4) {
    throw new Error('กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร');
  }

  const classroom = await getClassroomByJoinCode(cleanJoinCode);
  if (!classroom) {
    throw new TenantAccessError('ไม่พบรหัสห้องเรียนนี้ กรุณาตรวจสอบรหัสกับคุณครูอีกครั้ง', 404);
  }
  if (!classroom.isActive) {
    throw new TenantAccessError('ห้องเรียนนี้ปิดรับนักเรียนใหม่ชั่วคราว', 403);
  }

  const school = await getSchoolById(classroom.schoolId);
  if (!school) {
    throw new TenantAccessError('ไม่พบข้อมูลโรงเรียนของห้องเรียนนี้', 404);
  }
  assertSchoolActive(school);

  const normalizedKey = cleanName.toLowerCase().replace(/\s+/g, '_');
  const uid = `cls-s${school.id}-${normalizedKey}`;

  const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existing[0]) {
    const row = existing[0];
    if (row.passwordHash && !verifyClassroomPassword(params.password, row.passwordHash)) {
      throw new Error(
        'รหัสผ่านไม่ถูกต้อง หรือมีเพื่อนในโรงเรียนใช้ชื่อนี้แล้ว (ลองเติมเลขที่ต่อท้ายชื่อ เช่น น้องภูมิ12)'
      );
    }
    const updated = await db
      .update(users)
      .set({
        schoolId: school.id,
        classroomId: classroom.id,
        classroom: classroom.name,
        displayName: cleanName,
        passwordHash: row.passwordHash || hashClassroomPassword(params.password),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();

    return mapDbUserToProfile(updated[0], school);
  }

  // Enforce student quota strictly before creating a new student in this school
  const [{ value: studentCount }] = await db
    .select({ value: count() })
    .from(users)
    .where(and(eq(users.schoolId, school.id), eq(users.role, 'student')));

  if (isQuotaExceeded(Number(studentCount), school.maxStudents)) {
    throw new QuotaExceededError(
      `จำนวนนักเรียนของ ${school.name} เต็มโควต้าแพ็คเกจ (${school.maxStudents} คน) กรุณาแจ้งคุณครูผู้ดูแลเพื่ออัปเกรดแพ็คเกจ`
    );
  }

  const [inserted] = await db
    .insert(users)
    .values({
      uid,
      schoolId: school.id,
      classroomId: classroom.id,
      isSchoolAdmin: false,
      email: `${normalizedKey}@${school.code.toLowerCase()}.local`,
      displayName: cleanName,
      passwordHash: hashClassroomPassword(params.password),
      role: 'student',
      classroom: classroom.name,
    })
    .returning();

  return mapDbUserToProfile(inserted, school);
}

export async function authenticateWithSchoolCode(params: {
  schoolCode?: string;
  username: string;
  password: string;
  classroom: string;
  role: 'student' | 'teacher';
}): Promise<UserProfile> {
  const cleanName = params.username.trim().slice(0, 50);
  if (cleanName.length < 2) {
    throw new Error('กรุณาตั้งชื่ออย่างน้อย 2 ตัวอักษร');
  }
  if (!params.password || params.password.length < 4) {
    throw new Error('กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร');
  }

  const school = params.schoolCode?.trim()
    ? await getSchoolByCode(params.schoolCode)
    : await ensureDefaultDemoSchool();

  if (!school) {
    throw new TenantAccessError(
      'ไม่พบรหัสโรงเรียนนี้ กรุณาตรวจสอบรหัสโรงเรียน (เช่น DEMO-01 หรือ SCH-XXXX)',
      404
    );
  }
  assertSchoolActive(school);

  const normalizedKey = cleanName.toLowerCase().replace(/\s+/g, '_');
  const safeRole = params.role === 'teacher' ? 'teacher' : 'student';
  const safeClass = (params.classroom || 'ม.1/1').slice(0, 30);

  // Check both tenant-scoped UID and legacy demo UID (for backwards-compatible DEMO-01 accounts)
  const scopedUid = `cls-s${school.id}-${normalizedKey}`;
  const legacyUid = school.code === 'DEMO-01' ? `cls-${normalizedKey}` : null;

  let existing = await db.select().from(users).where(eq(users.uid, scopedUid)).limit(1);
  if (!existing[0] && legacyUid) {
    existing = await db.select().from(users).where(eq(users.uid, legacyUid)).limit(1);
  }

  if (existing[0]) {
    const userRow = existing[0];
    if (
      userRow.passwordHash &&
      !verifyClassroomPassword(params.password, userRow.passwordHash)
    ) {
      throw new Error(
        'รหัสผ่านไม่ถูกต้อง หรือมีผู้ใช้ชื่อนี้แล้วในโรงเรียน (หากเป็นผู้ใช้ใหม่ ลองเติมเลขที่ต่อท้ายชื่อ)'
      );
    }

    const updated = await db
      .update(users)
      .set({
        schoolId: school.id,
        displayName: cleanName,
        classroom: safeClass,
        passwordHash: userRow.passwordHash || hashClassroomPassword(params.password),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, userRow.uid))
      .returning();

    return mapDbUserToProfile(updated[0], school);
  }

  // Enforce plan quotas before registering a new user
  const [{ value: roleCount }] = await db
    .select({ value: count() })
    .from(users)
    .where(and(eq(users.schoolId, school.id), eq(users.role, safeRole)));

  const quotaLimit = safeRole === 'teacher' ? school.maxTeachers : school.maxStudents;
  if (isQuotaExceeded(Number(roleCount), quotaLimit)) {
    throw new QuotaExceededError(
      safeRole === 'teacher'
        ? `จำนวนบัญชีครูของ ${school.name} เต็มโควต้าแพ็คเกจ (${quotaLimit} คน) กรุณาอัปเกรดแพ็คเกจ`
        : `จำนวนนักเรียนของ ${school.name} เต็มโควต้าแพ็คเกจ (${quotaLimit} คน) กรุณาอัปเกรดแพ็คเกจ`
    );
  }

  const [inserted] = await db
    .insert(users)
    .values({
      uid: scopedUid,
      schoolId: school.id,
      isSchoolAdmin: safeRole === 'teacher' && Number(roleCount) === 0,
      email: `${normalizedKey}@${school.code.toLowerCase()}.local`,
      displayName: cleanName,
      passwordHash: hashClassroomPassword(params.password),
      role: safeRole,
      classroom: safeClass,
    })
    .returning();

  return mapDbUserToProfile(inserted, school);
}

// ============================================================================
// Super Admin Auth (First-Run Claim + ENV Override) & Platform Management
// ============================================================================

export async function getSuperAdminAuthStatus(): Promise<{
  configured: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
}> {
  if (process.env.SUPER_ADMIN_SECRET && process.env.SUPER_ADMIN_SECRET.trim().length >= 6) {
    return { configured: true, mode: 'env' };
  }
  const rows = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, SUPER_ADMIN_HASH_KEY))
    .limit(1);
  if (rows[0]?.value) {
    return { configured: true, mode: 'claimed' };
  }
  return { configured: false, mode: 'unclaimed' };
}

export async function claimSuperAdminPassword(password: string): Promise<void> {
  if (process.env.SUPER_ADMIN_SECRET && process.env.SUPER_ADMIN_SECRET.trim().length >= 6) {
    throw new TenantAccessError(
      'ระบบกำหนดรหัส Super Admin ผ่าน Environment Variable แล้ว กรุณาเข้าสู่ระบบด้วยรหัสดังกล่าว',
      409
    );
  }
  if (!password || password.length < 8) {
    throw new Error('กรุณาตั้งรหัสผ่าน Super Admin อย่างน้อย 8 ตัวอักษร');
  }
  const hashed = hashClassroomPassword(password);
  const inserted = await db
    .insert(systemSettings)
    .values({
      key: SUPER_ADMIN_HASH_KEY,
      value: hashed,
    })
    .onConflictDoNothing()
    .returning();

  if (!inserted[0]) {
    throw new TenantAccessError(
      'รหัสผ่าน Super Admin ถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบด้วยรหัสเดิม',
      409
    );
  }
}

export async function verifySuperAdminPassword(password: string): Promise<boolean> {
  const envSecret = process.env.SUPER_ADMIN_SECRET?.trim();
  if (envSecret && envSecret.length >= 6) {
    return timingSafeSecretEquals(password, envSecret);
  }
  const rows = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, SUPER_ADMIN_HASH_KEY))
    .limit(1);
  if (!rows[0]?.value) return false;
  return verifyClassroomPassword(password, rows[0].value);
}

export async function listAllSchoolsWithStats(): Promise<SchoolRecord[]> {
  await ensureDefaultDemoSchool();
  const allSchools = await db.select().from(schools).orderBy(desc(schools.createdAt));
  const allRooms = await db
    .select({ schoolId: schoolClassrooms.schoolId })
    .from(schoolClassrooms);
  const allUsers = await db
    .select({ schoolId: users.schoolId, role: users.role })
    .from(users);

  const roomCountBySchool = new Map<number, number>();
  const studentCountBySchool = new Map<number, number>();
  const teacherCountBySchool = new Map<number, number>();

  for (const r of allRooms) {
    roomCountBySchool.set(r.schoolId, (roomCountBySchool.get(r.schoolId) ?? 0) + 1);
  }
  for (const u of allUsers) {
    if (!u.schoolId) continue;
    if (u.role === 'teacher') {
      teacherCountBySchool.set(u.schoolId, (teacherCountBySchool.get(u.schoolId) ?? 0) + 1);
    } else {
      studentCountBySchool.set(u.schoolId, (studentCountBySchool.get(u.schoolId) ?? 0) + 1);
    }
  }

  return allSchools.map((s) =>
    mapDbSchool(s, {
      classroomCount: roomCountBySchool.get(s.id) ?? 0,
      studentCount: studentCountBySchool.get(s.id) ?? 0,
      teacherCount: teacherCountBySchool.get(s.id) ?? 0,
    })
  );
}

export async function updateSchoolByAdmin(
  schoolId: number,
  updates: {
    name?: string;
    planTier?: SchoolPlanTier;
    maxClassrooms?: number;
    maxStudents?: number;
    maxTeachers?: number;
    status?: 'active' | 'suspended';
    expiresAt?: string | null;
  }
): Promise<SchoolRecord> {
  const patch: Partial<typeof schools.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (updates.name && updates.name.trim().length >= 2) {
    patch.name = updates.name.trim().slice(0, 100);
  }
  if (updates.planTier && isValidPlanTier(updates.planTier)) {
    const plan = getPlanDefinition(updates.planTier);
    patch.planTier = plan.tier;
    patch.maxClassrooms = updates.maxClassrooms ?? plan.maxClassrooms;
    patch.maxStudents = updates.maxStudents ?? plan.maxStudents;
    patch.maxTeachers = updates.maxTeachers ?? plan.maxTeachers;
  } else {
    if (typeof updates.maxClassrooms === 'number') patch.maxClassrooms = updates.maxClassrooms;
    if (typeof updates.maxStudents === 'number') patch.maxStudents = updates.maxStudents;
    if (typeof updates.maxTeachers === 'number') patch.maxTeachers = updates.maxTeachers;
  }
  if (updates.status === 'active' || updates.status === 'suspended') {
    patch.status = updates.status;
  }
  if (updates.expiresAt === null) {
    patch.expiresAt = null;
  } else if (typeof updates.expiresAt === 'string' && updates.expiresAt.trim()) {
    const parsedDate = new Date(updates.expiresAt);
    if (!Number.isNaN(parsedDate.getTime())) {
      patch.expiresAt = parsedDate;
    }
  }

  const [updated] = await db
    .update(schools)
    .set(patch)
    .where(eq(schools.id, schoolId))
    .returning();

  if (!updated) {
    throw new TenantAccessError('ไม่พบโรงเรียนที่ต้องการแก้ไข', 404);
  }
  return mapDbSchool(updated);
}

export async function createSchoolInquiry(params: {
  schoolName: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  requestedPlan?: string;
  estimatedClassrooms?: number;
  message?: string;
}): Promise<SchoolInquiry> {
  const schoolName = params.schoolName.trim().slice(0, 100);
  const contactName = params.contactName.trim().slice(0, 80);
  const contactEmail = params.contactEmail.trim().slice(0, 120);
  if (schoolName.length < 2 || contactName.length < 2 || !contactEmail.includes('@')) {
    throw new Error('กรุณากรอกชื่อโรงเรียน ชื่อผู้ติดต่อ และอีเมลให้ถูกต้อง');
  }

  const requestedPlan = isValidPlanTier(params.requestedPlan)
    ? params.requestedPlan
    : 'school';

  const [inserted] = await db
    .insert(schoolInquiries)
    .values({
      schoolName,
      contactName,
      contactEmail,
      contactPhone: (params.contactPhone ?? '').trim().slice(0, 30),
      requestedPlan,
      estimatedClassrooms: Math.max(1, Math.min(500, Number(params.estimatedClassrooms ?? 5))),
      message: (params.message ?? '').trim().slice(0, 600),
      status: 'new',
    })
    .returning();

  return mapDbInquiry(inserted);
}

export async function listSchoolInquiries(): Promise<SchoolInquiry[]> {
  const rows = await db
    .select()
    .from(schoolInquiries)
    .orderBy(desc(schoolInquiries.createdAt))
    .limit(100);
  return rows.map(mapDbInquiry);
}

export async function updateSchoolInquiryStatus(
  inquiryId: number,
  status: 'new' | 'contacted' | 'approved' | 'closed'
): Promise<SchoolInquiry> {
  const [updated] = await db
    .update(schoolInquiries)
    .set({ status })
    .where(eq(schoolInquiries.id, inquiryId))
    .returning();
  if (!updated) {
    throw new TenantAccessError('ไม่พบคำขอใบเสนอราคานี้', 404);
  }
  return mapDbInquiry(updated);
}
