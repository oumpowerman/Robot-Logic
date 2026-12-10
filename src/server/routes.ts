import express from 'express';
import {
  clearClassroomSessionCookie,
  clearSuperAdminSessionCookie,
  extractClassroomCookieToken,
  extractSuperAdminCookieToken,
  requireAuth,
  requireSuperAdmin,
  setClassroomSessionCookie,
  setSuperAdminSessionCookie,
  signClassroomSessionToken,
  signSuperAdminToken,
  verifyClassroomSessionToken,
  verifySuperAdminToken,
  type AuthRequest,
} from '../middleware/auth.ts';
import {
  applyQuizPenaltyRollback,
  createAssignment,
  getGroupChatHistory,
  getHomeworkBundle,
  getLeaderboardEntries,
  getTeacherAnalytics,
  gradeSubmission,
  purchaseShopItem,
  recordDailyChallenge,
  recordStageCompletion,
  resolveUserSchoolContext,
  saveGroupChatMessage,
  submitStudentHomework,
  updateUserSettings,
  upsertUserProfile,
} from '../db/repository.ts';
import {
  assertSchoolActive,
  authenticateOrJoinByClassroomCode,
  authenticateWithSchoolCode,
  claimSuperAdminPassword,
  createClassroomForSchool,
  createSchoolInquiry,
  createSchoolWithAdmin,
  ensureDefaultDemoSchool,
  getSchoolQuotaSummary,
  getSuperAdminAuthStatus,
  listAllSchoolsWithStats,
  listSchoolInquiries,
  mapDbSchool,
  QuotaExceededError,
  TenantAccessError,
  updateClassroomForSchool,
  updateSchoolByAdmin,
  updateSchoolInquiryStatus,
  verifySuperAdminPassword,
} from '../db/schoolRepository.ts';
import {
  getClassroomSessionBundle,
  mergeLocalGuestSnapshot,
  type LocalGuestSnapshot,
} from '../db/guestMigration.ts';
import { SHOP_ITEMS } from '../game/shopCatalog.ts';
import { SCHOOL_PLAN_LIST, isValidPlanTier } from '../shared/schoolPlans.ts';
import { getDatabaseProvider, hasDatabaseConfig } from '../db/index.ts';
import type { DuelRoomState } from '../types/game.ts';

export interface RealtimeNotifier {
  getOnlineCount(schoolId?: number | null): number;
  getOpenDuelRooms(schoolId?: number | null): Array<{
    roomCode: string;
    hostName: string;
    classroom: string;
    playerCount: number;
    status: DuelRoomState['status'];
  }>;
  broadcastLeaderboardUpdated(schoolId?: number | null): void;
  broadcastChatMessage(schoolId: number | null, groupId: string, msg: unknown): void;
}

function getHttpStatusForError(error: unknown, fallback = 500): number {
  if (error instanceof QuotaExceededError) return 403;
  if (error instanceof TenantAccessError) return error.statusCode;
  return fallback;
}

export function createApiRouter(hub: RealtimeNotifier) {
  const router = express.Router();

  // Tenant-keyed short cache for school bootstrap data
  const schoolBootstrapCache = new Map<
    number,
    { data: Record<string, unknown>; cachedAt: number }
  >();

  const invalidateSchoolCache = (schoolId?: number | null) => {
    if (typeof schoolId === 'number') {
      schoolBootstrapCache.delete(schoolId);
    }
  };

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      databaseConfigured: hasDatabaseConfig(),
      databaseProvider: getDatabaseProvider(),
    });
  });

  // Public non-PII catalog endpoint (zero cross-school leakage)
  router.get('/public/bootstrap', async (_req, res) => {
    try {
      await ensureDefaultDemoSchool();
      return res.json({
        plans: SCHOOL_PLAN_LIST,
        demoSchoolCode: 'DEMO-01',
        demoJoinCode: 'DEMO01',
        leaderboard: [],
        assignments: [],
        submissions: [],
        chatByGroup: {},
        onlineCount: 1,
        openDuels: [],
      });
    } catch (error) {
      console.error('Public bootstrap error:', error);
      return res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลแพ็คเกจเริ่มต้นได้' });
    }
  });

  // Authenticated, strictly tenant-scoped classroom bootstrap
  router.get('/school/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) {
        return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้ในโรงเรียน' });
      }
      assertSchoolActive(ctx.schoolRow);

      const schoolId = ctx.schoolRow.id;
      const now = Date.now();
      const cached = schoolBootstrapCache.get(schoolId);
      if (cached && now - cached.cachedAt < 1000) {
        return res.json({
          ...cached.data,
          onlineCount: hub.getOnlineCount(schoolId),
          openDuels: hub.getOpenDuelRooms(schoolId),
        });
      }

      const [leaderboard, homework, m1Chat, m2Chat, m3Chat, clinicChat] =
        await Promise.all([
          getLeaderboardEntries(schoolId, 100),
          getHomeworkBundle(schoolId),
          getGroupChatHistory(schoolId, 'm1-group', 40),
          getGroupChatHistory(schoolId, 'm2-group', 40),
          getGroupChatHistory(schoolId, 'm3-group', 40),
          getGroupChatHistory(schoolId, 'teacher-clinic', 40),
        ]);

      const bundle = {
        school: mapDbSchool(ctx.schoolRow),
        leaderboard,
        assignments: homework.assignments,
        submissions: homework.submissions,
        chatByGroup: {
          'm1-group': m1Chat,
          'm2-group': m2Chat,
          'm3-group': m3Chat,
          'teacher-clinic': clinicChat,
        },
      };

      schoolBootstrapCache.set(schoolId, { data: bundle, cachedAt: now });
      return res.json({
        ...bundle,
        onlineCount: hub.getOnlineCount(schoolId),
        openDuels: hub.getOpenDuelRooms(schoolId),
      });
    } catch (error) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'ไม่สามารถโหลดข้อมูลโรงเรียนได้';
      return res.status(status).json({ error: msg });
    }
  });

  // Self-serve 30-day Free Trial School Registration from Landing Page
  router.post('/schools/trial-signup', async (req, res) => {
    try {
      const result = await createSchoolWithAdmin({
        schoolName: String(req.body?.schoolName ?? ''),
        contactName: String(req.body?.contactName ?? ''),
        contactEmail: String(req.body?.contactEmail ?? ''),
        contactPhone: String(req.body?.contactPhone ?? ''),
        planTier: 'trial',
        firstClassroomName: String(req.body?.firstClassroomName ?? 'ม.1/1'),
        gradeLevel: String(req.body?.gradeLevel ?? 'ม.1'),
        adminUsername: String(req.body?.adminUsername ?? ''),
        adminPassword: String(req.body?.adminPassword ?? ''),
      });

      const token = signClassroomSessionToken({
        uid: result.adminProfile.uid,
        email: result.adminProfile.email,
        name: result.adminProfile.displayName,
        schoolId: result.school.id,
        role: 'teacher',
      });

      setClassroomSessionCookie(res, token);
      return res.status(201).json({
        token,
        school: result.school,
        classroom: result.classroom,
        profile: result.adminProfile,
        progress: [],
      });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'สร้างบัญชีทดลองใช้โรงเรียนไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  // Public B2B Quote or Upgrade Inquiry Form
  router.post('/schools/inquiries', async (req, res) => {
    try {
      const inquiry = await createSchoolInquiry({
        schoolName: String(req.body?.schoolName ?? ''),
        contactName: String(req.body?.contactName ?? ''),
        contactEmail: String(req.body?.contactEmail ?? ''),
        contactPhone: String(req.body?.contactPhone ?? ''),
        requestedPlan: String(req.body?.requestedPlan ?? 'school'),
        estimatedClassrooms: Number(req.body?.estimatedClassrooms ?? 5),
        message: String(req.body?.message ?? ''),
      });
      return res.status(201).json({ inquiry });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'ส่งคำขอใบเสนอราคาไม่สำเร็จ';
      return res.status(400).json({ error: msg });
    }
  });

  // Student Join by 6-Character Classroom Join Code (strict school isolation + student quota check)
  router.post('/auth/join-classroom', async (req, res) => {
    try {
      const joinCode = String(req.body?.joinCode ?? '').trim();
      const username = String(req.body?.username ?? '').trim();
      const password = String(req.body?.password ?? '');
      const localSnapshot = (req.body?.localSnapshot ?? null) as LocalGuestSnapshot | null;

      const baseProfile = await authenticateOrJoinByClassroomCode({
        joinCode,
        username,
        password,
      });

      const { profile, progress } = await mergeLocalGuestSnapshot(
        baseProfile.uid,
        baseProfile,
        localSnapshot
      );

      const token = signClassroomSessionToken({
        uid: profile.uid,
        email: profile.email,
        name: profile.displayName,
        schoolId: profile.schoolId,
        role: profile.role,
      });

      setClassroomSessionCookie(res, token);
      invalidateSchoolCache(profile.schoolId);
      hub.broadcastLeaderboardUpdated(profile.schoolId);
      return res.json({ token, profile, progress });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'เข้าร่วมห้องเรียนไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  // School Code + Username + Password login/register (Teacher or Student)
  router.post('/auth/classroom', async (req, res) => {
    try {
      const schoolCode = req.body?.schoolCode ? String(req.body.schoolCode).trim() : undefined;
      const username = String(req.body?.username ?? '').trim();
      const password = String(req.body?.password ?? '');
      const classroom = String(req.body?.classroom ?? 'ม.1/1').trim();
      const role = req.body?.role === 'teacher' ? 'teacher' : 'student';
      const localSnapshot = (req.body?.localSnapshot ?? null) as LocalGuestSnapshot | null;

      const baseProfile = await authenticateWithSchoolCode({
        schoolCode,
        username,
        password,
        classroom,
        role,
      });
      const { profile, progress } = await mergeLocalGuestSnapshot(
        baseProfile.uid,
        baseProfile,
        localSnapshot
      );
      const token = signClassroomSessionToken({
        uid: profile.uid,
        email: profile.email,
        name: profile.displayName,
        schoolId: profile.schoolId,
        role: profile.role,
      });

      setClassroomSessionCookie(res, token);
      invalidateSchoolCache(profile.schoolId);
      hub.broadcastLeaderboardUpdated(profile.schoolId);
      return res.json({ token, profile, progress });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'เข้าสู่ระบบโรงเรียนไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.get('/auth/session', async (req, res) => {
    const authHeader = req.headers.authorization;
    const headerToken =
      authHeader && authHeader.startsWith('Bearer cls.')
        ? authHeader.slice('Bearer '.length).trim()
        : null;
    const token = headerToken || extractClassroomCookieToken(req);

    if (!token) {
      return res.json({ active: false });
    }
    const sessionUser = verifyClassroomSessionToken(token);
    if (!sessionUser) {
      clearClassroomSessionCookie(res);
      return res.json({ active: false });
    }
    const bundle = await getClassroomSessionBundle(sessionUser);
    if (!bundle) {
      clearClassroomSessionCookie(res);
      return res.json({ active: false });
    }
    return res.json({
      active: true,
      token,
      profile: bundle.profile,
      progress: bundle.progress,
    });
  });

  router.post('/auth/logout', (_req, res) => {
    clearClassroomSessionCookie(res);
    return res.json({ ok: true });
  });

  router.post('/auth/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? `${uid}@student.local`;
      const displayName =
        (req.body?.displayName as string | undefined) ||
        req.user!.name ||
        email.split('@')[0];
      const localSnapshot = (req.body?.localSnapshot ?? null) as LocalGuestSnapshot | null;

      const baseProfile = await upsertUserProfile({ uid, email, displayName });
      const { profile, progress } = await mergeLocalGuestSnapshot(
        uid,
        baseProfile,
        localSnapshot
      );
      invalidateSchoolCache(profile.schoolId);
      hub.broadcastLeaderboardUpdated(profile.schoolId);
      res.json({ profile, progress });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'ซิงค์บัญชีไม่สำเร็จ';
      res.status(500).json({ error: msg });
    }
  });

  router.patch('/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const { displayName, classroom, role, robotConfig } = req.body ?? {};
      const profile = await updateUserSettings(uid, {
        displayName,
        classroom,
        role,
        robotConfig,
      });
      invalidateSchoolCache(profile.schoolId);
      hub.broadcastLeaderboardUpdated(profile.schoolId);
      res.json({ profile });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'บันทึกการตั้งค่าไม่สำเร็จ';
      res.status(500).json({ error: msg });
    }
  });

  // School Classroom & Quota Management (Teacher / School Admin)
  router.get('/school/classrooms', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลโรงเรียน' });
      assertSchoolActive(ctx.schoolRow);

      const summary = await getSchoolQuotaSummary(ctx.schoolRow.id);
      return res.json(summary);
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'โหลดข้อมูลห้องเรียนไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/school/classrooms', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลโรงเรียน' });
      assertSchoolActive(ctx.schoolRow);

      if (ctx.userRow.role !== 'teacher') {
        return res.status(403).json({ error: 'เฉพาะคุณครูผู้สอนเท่านั้นที่สามารถสร้างห้องเรียนได้' });
      }

      const classroom = await createClassroomForSchool({
        schoolId: ctx.schoolRow.id,
        name: String(req.body?.name ?? ''),
        gradeLevel: String(req.body?.gradeLevel ?? 'ม.1'),
        teacherUid: ctx.userRow.uid,
      });

      const summary = await getSchoolQuotaSummary(ctx.schoolRow.id);
      return res.status(201).json({ classroom, summary });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'สร้างห้องเรียนไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.patch('/school/classrooms/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลโรงเรียน' });
      assertSchoolActive(ctx.schoolRow);

      if (ctx.userRow.role !== 'teacher') {
        return res.status(403).json({ error: 'เฉพาะคุณครูผู้สอนเท่านั้นที่แก้ไขห้องเรียนได้' });
      }

      const classroomId = Number(req.params.id);
      if (!Number.isInteger(classroomId) || classroomId <= 0) {
        return res.status(400).json({ error: 'รหัสห้องเรียนไม่ถูกต้อง' });
      }

      const updated = await updateClassroomForSchool({
        schoolId: ctx.schoolRow.id,
        classroomId,
        isActive: typeof req.body?.isActive === 'boolean' ? req.body.isActive : undefined,
        name: typeof req.body?.name === 'string' ? req.body.name : undefined,
      });

      return res.json({ classroom: updated });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'แก้ไขห้องเรียนไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/progress/stage', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
      assertSchoolActive(ctx.schoolRow);

      const stageNumber = Number(req.body?.stageNumber);
      const stars = Math.max(1, Math.min(3, Number(req.body?.stars ?? 1)));
      const blocksUsed = Math.max(1, Math.min(100, Number(req.body?.blocksUsed ?? 5)));
      const scoreEarned = Math.max(10, Math.min(500, Number(req.body?.scoreEarned ?? 90)));
      const coinsEarned = Math.max(5, Math.min(200, Number(req.body?.coinsEarned ?? 30)));

      if (!Number.isInteger(stageNumber) || stageNumber < 1 || stageNumber > 100) {
        return res.status(400).json({ error: 'หมายเลขด่านไม่ถูกต้อง' });
      }

      const result = await recordStageCompletion({
        uid: ctx.userRow.uid,
        stageNumber,
        stars,
        blocksUsed,
        scoreEarned,
        coinsEarned,
      });

      invalidateSchoolCache(ctx.schoolRow.id);
      hub.broadcastLeaderboardUpdated(ctx.schoolRow.id);
      return res.json(result);
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'บันทึกความก้าวหน้าไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/progress/quiz-penalty', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
      assertSchoolActive(ctx.schoolRow);

      const rollbackStage = Number(req.body?.rollbackStage);
      if (!Number.isInteger(rollbackStage) || rollbackStage < 1 || rollbackStage > 100) {
        return res.status(400).json({ error: 'หมายเลขด่านที่ถอยกลับไม่ถูกต้อง' });
      }

      const result = await applyQuizPenaltyRollback({
        uid: ctx.userRow.uid,
        rollbackStage,
      });

      invalidateSchoolCache(ctx.schoolRow.id);
      hub.broadcastLeaderboardUpdated(ctx.schoolRow.id);
      return res.json(result);
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'ไม่สามารถบันทึกการถอยกลับด่านได้';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/progress/daily', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
      assertSchoolActive(ctx.schoolRow);

      const challengeDate = String(req.body?.challengeDate ?? '').slice(0, 12);
      const score = Math.max(50, Math.min(400, Number(req.body?.score ?? 200)));
      const blocksUsed = Math.max(1, Math.min(100, Number(req.body?.blocksUsed ?? 8)));
      const coinsEarned = Math.max(20, Math.min(150, Number(req.body?.coinsEarned ?? 80)));

      if (!/^\d{4}-\d{2}-\d{2}$/.test(challengeDate)) {
        return res.status(400).json({ error: 'รูปแบบวันที่ชาเลนจ์ไม่ถูกต้อง' });
      }

      const result = await recordDailyChallenge({
        uid: ctx.userRow.uid,
        challengeDate,
        score,
        blocksUsed,
        coinsEarned,
      });

      invalidateSchoolCache(ctx.schoolRow.id);
      hub.broadcastLeaderboardUpdated(ctx.schoolRow.id);
      return res.json(result);
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'บันทึกชาเลนจ์รายวันไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/shop/purchase', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
      assertSchoolActive(ctx.schoolRow);

      const itemId = String(req.body?.itemId ?? '');
      const catalogItem = SHOP_ITEMS.find((item) => item.id === itemId);
      if (!catalogItem) {
        return res.status(404).json({ error: 'ไม่พบไอเทมนี้ในร้านค้า' });
      }

      const bonusScore = catalogItem.id === 'reward_hint_pack' ? 100 : 0;
      const profile = await purchaseShopItem({
        uid: ctx.userRow.uid,
        schoolId: ctx.schoolRow.id,
        itemId: catalogItem.id,
        itemName: catalogItem.name,
        category: catalogItem.category,
        price: catalogItem.price,
        bonusScore,
      });

      invalidateSchoolCache(ctx.schoolRow.id);
      if (bonusScore > 0) hub.broadcastLeaderboardUpdated(ctx.schoolRow.id);
      return res.json({ profile });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'แลกไอเทมไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/homework', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
      assertSchoolActive(ctx.schoolRow);

      if (ctx.userRow.role !== 'teacher') {
        return res.status(403).json({ error: 'เฉพาะคุณครูผู้สอนเท่านั้นที่สามารถสร้างใบงานการบ้านได้' });
      }

      const title = String(req.body?.title ?? '').trim().slice(0, 120);
      const description = String(req.body?.description ?? '').trim().slice(0, 500);
      const classroom = String(req.body?.classroom ?? 'ทุกห้อง').slice(0, 30);
      const targetStage = Math.max(1, Math.min(100, Number(req.body?.targetStage ?? 1)));
      const maxBlocks = Math.max(3, Math.min(30, Number(req.body?.maxBlocks ?? 10)));
      const dueDate = String(req.body?.dueDate ?? '2026-12-30').slice(0, 20);

      if (!title || !description) {
        return res.status(400).json({ error: 'กรุณากรอกชื่อและรายละเอียดการบ้าน' });
      }

      const created = await createAssignment({
        schoolId: ctx.schoolRow.id,
        title,
        description,
        classroom,
        targetStage,
        maxBlocks,
        dueDate,
        teacherUid: ctx.userRow.uid,
        teacherName: ctx.userRow.displayName,
      });

      invalidateSchoolCache(ctx.schoolRow.id);
      return res.status(201).json({ assignment: created });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'สร้างการบ้านไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/homework/:id/submit', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
      assertSchoolActive(ctx.schoolRow);

      const assignmentId = Number(req.params.id);
      if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
        return res.status(400).json({ error: 'รหัสการบ้านไม่ถูกต้อง' });
      }

      const stageNumber = Math.max(1, Math.min(100, Number(req.body?.stageNumber ?? 1)));
      const blocksJson = String(req.body?.blocksJson ?? '[]').slice(0, 4000);
      const blocksCount = Math.max(1, Math.min(100, Number(req.body?.blocksCount ?? 1)));
      const note = String(req.body?.note ?? '').trim().slice(0, 300);

      const submission = await submitStudentHomework({
        schoolId: ctx.schoolRow.id,
        assignmentId,
        studentUid: ctx.userRow.uid,
        studentName: ctx.userRow.displayName,
        classroom: ctx.userRow.classroom,
        stageNumber,
        blocksJson,
        blocksCount,
        note,
      });

      invalidateSchoolCache(ctx.schoolRow.id);
      return res.status(201).json({ submission });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'ส่งการบ้านไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.patch(
    '/homework/submissions/:id/grade',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const ctx = await resolveUserSchoolContext(req.user!.uid);
        if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
        assertSchoolActive(ctx.schoolRow);

        if (ctx.userRow.role !== 'teacher') {
          return res.status(403).json({ error: 'เฉพาะคุณครูผู้สอนเท่านั้นที่ตรวจการบ้านได้' });
        }

        const submissionId = Number(req.params.id);
        const grade = Math.max(0, Math.min(100, Number(req.body?.grade ?? 100)));
        const teacherFeedback = String(req.body?.teacherFeedback ?? '').trim().slice(0, 400);

        if (!Number.isInteger(submissionId) || submissionId <= 0) {
          return res.status(400).json({ error: 'รหัสงานที่ส่งไม่ถูกต้อง' });
        }

        const updated = await gradeSubmission({
          schoolId: ctx.schoolRow.id,
          submissionId,
          grade,
          teacherFeedback,
        });
        invalidateSchoolCache(ctx.schoolRow.id);
        return res.json({ submission: updated });
      } catch (error: unknown) {
        const status = getHttpStatusForError(error, 500);
        const msg = error instanceof Error ? error.message : 'ตรวจการบ้านไม่สำเร็จ';
        return res.status(status).json({ error: msg });
      }
    }
  );

  router.post('/chat/:groupId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
      assertSchoolActive(ctx.schoolRow);

      const groupId = String(req.params.groupId ?? 'm1-group').slice(0, 40);
      const message = String(req.body?.message ?? '').trim().slice(0, 400);

      if (!message) {
        return res.status(400).json({ error: 'กรุณาพิมพ์ข้อความก่อนส่ง' });
      }

      const saved = await saveGroupChatMessage({
        schoolId: ctx.schoolRow.id,
        groupId,
        senderUid: ctx.userRow.uid,
        senderName: ctx.userRow.displayName,
        senderRole: ctx.userRow.role === 'teacher' ? 'teacher' : 'student',
        message,
      });

      invalidateSchoolCache(ctx.schoolRow.id);
      hub.broadcastChatMessage(ctx.schoolRow.id, groupId, saved);
      return res.status(201).json({ message: saved });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'ส่งข้อความไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.get('/teacher/analytics', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ctx = await resolveUserSchoolContext(req.user!.uid);
      if (!ctx) return res.status(401).json({ error: 'ไม่พบข้อมูลบัญชีผู้ใช้' });
      assertSchoolActive(ctx.schoolRow);

      if (ctx.userRow.role !== 'teacher') {
        return res.status(403).json({ error: 'เฉพาะคุณครูผู้สอนเท่านั้นที่เข้าถึงรายงานนี้ได้' });
      }

      const analytics = await getTeacherAnalytics(ctx.schoolRow.id);
      return res.json(analytics);
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 500);
      const msg = error instanceof Error ? error.message : 'โหลดแดชบอร์ดครูไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  // ==========================================================================
  // Super Admin Authentication & Multi-School Management Console API
  // ==========================================================================

  router.get('/admin/auth/status', async (req, res) => {
    try {
      const status = await getSuperAdminAuthStatus();
      const authHeader = req.headers.authorization;
      const bearer =
        authHeader && authHeader.startsWith('Bearer sup.')
          ? authHeader.slice('Bearer '.length).trim()
          : null;
      const cookie = extractSuperAdminCookieToken(req);
      const token = bearer || cookie || '';
      const authenticated = Boolean(token && verifySuperAdminToken(token));
      return res.json({ ...status, authenticated });
    } catch (error) {
      console.error('Admin status error:', error);
      return res.status(500).json({ error: 'ไม่สามารถตรวจสอบสถานะผู้ดูแลระบบได้' });
    }
  });

  router.post('/admin/auth/claim', async (req, res) => {
    try {
      const password = String(req.body?.password ?? '');
      await claimSuperAdminPassword(password);
      const token = signSuperAdminToken();
      setSuperAdminSessionCookie(res, token);
      return res.status(201).json({ token, authenticated: true });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'ตั้งรหัส Super Admin ไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/admin/auth/login', async (req, res) => {
    try {
      const password = String(req.body?.password ?? '');
      const valid = await verifySuperAdminPassword(password);
      if (!valid) {
        return res.status(401).json({ error: 'รหัสผ่าน Super Admin ไม่ถูกต้อง' });
      }
      const token = signSuperAdminToken();
      setSuperAdminSessionCookie(res, token);
      return res.json({ token, authenticated: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'เข้าสู่ระบบ Super Admin ไม่สำเร็จ';
      return res.status(500).json({ error: msg });
    }
  });

  router.post('/admin/auth/logout', (_req, res) => {
    clearSuperAdminSessionCookie(res);
    return res.json({ ok: true });
  });

  router.get('/admin/schools', requireSuperAdmin, async (_req, res) => {
    try {
      const [schoolsList, inquiriesList] = await Promise.all([
        listAllSchoolsWithStats(),
        listSchoolInquiries(),
      ]);
      return res.json({
        schools: schoolsList,
        inquiries: inquiriesList,
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'โหลดรายชื่อโรงเรียนไม่สำเร็จ';
      return res.status(500).json({ error: msg });
    }
  });

  router.post('/admin/schools', requireSuperAdmin, async (req, res) => {
    try {
      const planTier = isValidPlanTier(req.body?.planTier) ? req.body.planTier : 'starter';
      const result = await createSchoolWithAdmin({
        schoolName: String(req.body?.schoolName ?? ''),
        contactName: String(req.body?.contactName ?? ''),
        contactEmail: String(req.body?.contactEmail ?? ''),
        contactPhone: String(req.body?.contactPhone ?? ''),
        planTier,
        firstClassroomName: String(req.body?.firstClassroomName ?? 'ม.1/1'),
        gradeLevel: String(req.body?.gradeLevel ?? 'ม.1'),
        adminUsername: String(req.body?.adminUsername ?? ''),
        adminPassword: String(req.body?.adminPassword ?? ''),
        customMaxClassrooms:
          req.body?.maxClassrooms !== undefined ? Number(req.body.maxClassrooms) : undefined,
        customMaxStudents:
          req.body?.maxStudents !== undefined ? Number(req.body.maxStudents) : undefined,
        customMaxTeachers:
          req.body?.maxTeachers !== undefined ? Number(req.body.maxTeachers) : undefined,
      });
      return res.status(201).json(result);
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'สร้างโรงเรียนใหม่ไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.patch('/admin/schools/:id', requireSuperAdmin, async (req, res) => {
    try {
      const schoolId = Number(req.params.id);
      if (!Number.isInteger(schoolId) || schoolId <= 0) {
        return res.status(400).json({ error: 'รหัสโรงเรียนไม่ถูกต้อง' });
      }
      const updated = await updateSchoolByAdmin(schoolId, {
        name: typeof req.body?.name === 'string' ? req.body.name : undefined,
        planTier: isValidPlanTier(req.body?.planTier) ? req.body.planTier : undefined,
        maxClassrooms:
          req.body?.maxClassrooms !== undefined ? Number(req.body.maxClassrooms) : undefined,
        maxStudents:
          req.body?.maxStudents !== undefined ? Number(req.body.maxStudents) : undefined,
        maxTeachers:
          req.body?.maxTeachers !== undefined ? Number(req.body.maxTeachers) : undefined,
        status:
          req.body?.status === 'active' || req.body?.status === 'suspended'
            ? req.body.status
            : undefined,
        expiresAt:
          req.body?.expiresAt === null || typeof req.body?.expiresAt === 'string'
            ? req.body.expiresAt
            : undefined,
      });
      invalidateSchoolCache(schoolId);
      return res.json({ school: updated });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'อัปเดตข้อมูลโรงเรียนไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.patch('/admin/inquiries/:id', requireSuperAdmin, async (req, res) => {
    try {
      const inquiryId = Number(req.params.id);
      const rawStatus = String(req.body?.status ?? '');
      if (
        !Number.isInteger(inquiryId) ||
        !['new', 'contacted', 'approved', 'closed'].includes(rawStatus)
      ) {
        return res.status(400).json({ error: 'ข้อมูลสถานะคำขอไม่ถูกต้อง' });
      }
      const updated = await updateSchoolInquiryStatus(
        inquiryId,
        rawStatus as 'new' | 'contacted' | 'approved' | 'closed'
      );
      return res.json({ inquiry: updated });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'อัปเดตสถานะคำขอไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  router.post('/admin/inquiries/:id/approve', requireSuperAdmin, async (req, res) => {
    try {
      const inquiryId = Number(req.params.id);
      if (!Number.isInteger(inquiryId) || inquiryId <= 0) {
        return res.status(400).json({ error: 'รหัสคำขอไม่ถูกต้อง' });
      }

      const planTier = isValidPlanTier(req.body?.planTier) ? req.body.planTier : 'school';
      const created = await createSchoolWithAdmin({
        schoolName: String(req.body?.schoolName ?? ''),
        contactName: String(req.body?.contactName ?? ''),
        contactEmail: String(req.body?.contactEmail ?? ''),
        contactPhone: String(req.body?.contactPhone ?? ''),
        planTier,
        firstClassroomName: String(req.body?.firstClassroomName ?? 'ม.1/1'),
        adminUsername: String(req.body?.adminUsername ?? ''),
        adminPassword: String(req.body?.adminPassword ?? ''),
      });
      const inquiry = await updateSchoolInquiryStatus(inquiryId, 'approved');
      return res.status(201).json({ ...created, inquiry });
    } catch (error: unknown) {
      const status = getHttpStatusForError(error, 400);
      const msg = error instanceof Error ? error.message : 'อนุมัติคำขอและสร้างโรงเรียนไม่สำเร็จ';
      return res.status(status).json({ error: msg });
    }
  });

  return router;
}
