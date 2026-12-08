import express from 'express';
import {
  clearClassroomSessionCookie,
  extractClassroomCookieToken,
  requireAuth,
  setClassroomSessionCookie,
  signClassroomSessionToken,
  verifyClassroomSessionToken,
  type AuthRequest,
} from '../middleware/auth.ts';
import {
  applyQuizPenaltyRollback,
  authenticateOrRegisterClassroomUser,
  createAssignment,
  getGroupChatHistory,
  getHomeworkBundle,
  getLeaderboardEntries,
  getTeacherAnalytics,
  gradeSubmission,
  purchaseShopItem,
  recordDailyChallenge,
  recordStageCompletion,
  saveGroupChatMessage,
  submitStudentHomework,
  updateUserSettings,
  upsertUserProfile,
} from '../db/repository.ts';
import {
  getClassroomSessionBundle,
  mergeLocalGuestSnapshot,
  type LocalGuestSnapshot,
} from '../db/guestMigration.ts';
import { SHOP_ITEMS } from '../game/shopCatalog.ts';
import { hasDatabaseConfig } from '../db/index.ts';
import type { DuelRoomState } from '../types/game.ts';

export interface RealtimeNotifier {
  getOnlineCount(): number;
  getOpenDuelRooms(): Array<{
    roomCode: string;
    hostName: string;
    classroom: string;
    playerCount: number;
    status: DuelRoomState['status'];
  }>;
  broadcastLeaderboardUpdated(): void;
  broadcastChatMessage(groupId: string, msg: unknown): void;
}

export function createApiRouter(hub: RealtimeNotifier) {
  const router = express.Router();

  let cachedBootstrapData: Record<string, unknown> | null = null;
  let cachedBootstrapAt = 0;
  let inFlightBootstrap: Promise<Record<string, unknown>> | null = null;

  const invalidateBootstrapCache = () => {
    cachedBootstrapData = null;
    cachedBootstrapAt = 0;
  };

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      onlineCount: hub.getOnlineCount(),
      databaseConfigured: hasDatabaseConfig(),
    });
  });

  // Public read-only classroom showcase data (coalesced single-flight cache for 40-50 concurrent users)
  router.get('/public/bootstrap', async (_req, res) => {
    try {
      const now = Date.now();
      if (cachedBootstrapData && now - cachedBootstrapAt < 1000) {
        return res.json({
          ...cachedBootstrapData,
          onlineCount: hub.getOnlineCount(),
          openDuels: hub.getOpenDuelRooms(),
        });
      }

      if (!inFlightBootstrap) {
        inFlightBootstrap = (async () => {
          const [leaderboard, homework, m1Chat, m2Chat, m3Chat, clinicChat] =
            await Promise.all([
              getLeaderboardEntries(100),
              getHomeworkBundle(),
              getGroupChatHistory('m1-group', 40),
              getGroupChatHistory('m2-group', 40),
              getGroupChatHistory('m3-group', 40),
              getGroupChatHistory('teacher-clinic', 40),
            ]);
          const bundle = {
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
          cachedBootstrapData = bundle;
          cachedBootstrapAt = Date.now();
          return bundle;
        })().finally(() => {
          inFlightBootstrap = null;
        });
      }

      const bundle = await inFlightBootstrap;
      return res.json({
        ...bundle,
        onlineCount: hub.getOnlineCount(),
        openDuels: hub.getOpenDuelRooms(),
      });
    } catch (error) {
      console.error('Bootstrap fetch error:', error);
      return res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลห้องเรียนเริ่มต้นได้' });
    }
  });

  // Classroom username + password login/register (no Google account required)
  router.post('/auth/classroom', async (req, res) => {
    try {
      const username = String(req.body?.username ?? '').trim();
      const password = String(req.body?.password ?? '');
      const classroom = String(req.body?.classroom ?? 'ม.1/1').trim();
      const role = req.body?.role === 'teacher' ? 'teacher' : 'student';
      const localSnapshot = (req.body?.localSnapshot ?? null) as LocalGuestSnapshot | null;

      const baseProfile = await authenticateOrRegisterClassroomUser({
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
      });

      setClassroomSessionCookie(res, token);
      invalidateBootstrapCache();
      hub.broadcastLeaderboardUpdated();
      return res.json({ token, profile, progress });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'เข้าสู่ระบบห้องเรียนไม่สำเร็จ';
      return res.status(400).json({ error: msg });
    }
  });

  router.get('/auth/session', async (req, res) => {
    const cookieToken = extractClassroomCookieToken(req);
    if (!cookieToken) {
      return res.json({ active: false });
    }
    const sessionUser = verifyClassroomSessionToken(cookieToken);
    if (!sessionUser) {
      clearClassroomSessionCookie(res);
      return res.json({ active: false });
    }
    const bundle = await getClassroomSessionBundle(sessionUser);
    if (!bundle) {
      return res.json({ active: false });
    }
    return res.json({
      active: true,
      token: cookieToken,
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
      invalidateBootstrapCache();
      hub.broadcastLeaderboardUpdated();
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
      invalidateBootstrapCache();
      hub.broadcastLeaderboardUpdated();
      res.json({ profile });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'บันทึกการตั้งค่าไม่สำเร็จ';
      res.status(500).json({ error: msg });
    }
  });

  router.post('/progress/stage', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const stageNumber = Number(req.body?.stageNumber);
      const stars = Math.max(1, Math.min(3, Number(req.body?.stars ?? 1)));
      const blocksUsed = Math.max(1, Math.min(100, Number(req.body?.blocksUsed ?? 5)));
      const scoreEarned = Math.max(10, Math.min(500, Number(req.body?.scoreEarned ?? 90)));
      const coinsEarned = Math.max(5, Math.min(200, Number(req.body?.coinsEarned ?? 30)));

      if (!Number.isInteger(stageNumber) || stageNumber < 1 || stageNumber > 100) {
        return res.status(400).json({ error: 'หมายเลขด่านไม่ถูกต้อง' });
      }

      const result = await recordStageCompletion({
        uid,
        stageNumber,
        stars,
        blocksUsed,
        scoreEarned,
        coinsEarned,
      });

      invalidateBootstrapCache();
      hub.broadcastLeaderboardUpdated();
      return res.json(result);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'บันทึกความก้าวหน้าไม่สำเร็จ';
      return res.status(500).json({ error: msg });
    }
  });

  router.post('/progress/quiz-penalty', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const rollbackStage = Number(req.body?.rollbackStage);
      if (!Number.isInteger(rollbackStage) || rollbackStage < 1 || rollbackStage > 100) {
        return res.status(400).json({ error: 'หมายเลขด่านที่ถอยกลับไม่ถูกต้อง' });
      }

      const result = await applyQuizPenaltyRollback({
        uid,
        rollbackStage,
      });

      invalidateBootstrapCache();
      hub.broadcastLeaderboardUpdated();
      return res.json(result);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'ไม่สามารถบันทึกการถอยกลับด่านได้';
      return res.status(500).json({ error: msg });
    }
  });

  router.post('/progress/daily', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const challengeDate = String(req.body?.challengeDate ?? '').slice(0, 12);
      const score = Math.max(50, Math.min(400, Number(req.body?.score ?? 200)));
      const blocksUsed = Math.max(1, Math.min(100, Number(req.body?.blocksUsed ?? 8)));
      const coinsEarned = Math.max(20, Math.min(150, Number(req.body?.coinsEarned ?? 80)));

      if (!/^\d{4}-\d{2}-\d{2}$/.test(challengeDate)) {
        return res.status(400).json({ error: 'รูปแบบวันที่ชาเลนจ์ไม่ถูกต้อง' });
      }

      const result = await recordDailyChallenge({
        uid,
        challengeDate,
        score,
        blocksUsed,
        coinsEarned,
      });

      invalidateBootstrapCache();
      hub.broadcastLeaderboardUpdated();
      return res.json(result);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'บันทึกชาเลนจ์รายวันไม่สำเร็จ';
      return res.status(500).json({ error: msg });
    }
  });

  router.post('/shop/purchase', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const itemId = String(req.body?.itemId ?? '');
      const catalogItem = SHOP_ITEMS.find((item) => item.id === itemId);
      if (!catalogItem) {
        return res.status(404).json({ error: 'ไม่พบไอเทมนี้ในร้านค้า' });
      }

      const bonusScore = catalogItem.id === 'reward_hint_pack' ? 100 : 0;
      const profile = await purchaseShopItem({
        uid,
        itemId: catalogItem.id,
        itemName: catalogItem.name,
        category: catalogItem.category,
        price: catalogItem.price,
        bonusScore,
      });

      invalidateBootstrapCache();
      if (bonusScore > 0) hub.broadcastLeaderboardUpdated();
      return res.json({ profile });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'แลกไอเทมไม่สำเร็จ';
      return res.status(400).json({ error: msg });
    }
  });

  router.post('/homework', requireAuth, async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title ?? '').trim().slice(0, 120);
      const description = String(req.body?.description ?? '').trim().slice(0, 500);
      const classroom = String(req.body?.classroom ?? 'ทุกห้อง').slice(0, 20);
      const targetStage = Math.max(1, Math.min(100, Number(req.body?.targetStage ?? 1)));
      const maxBlocks = Math.max(3, Math.min(30, Number(req.body?.maxBlocks ?? 10)));
      const dueDate = String(req.body?.dueDate ?? '2026-12-30').slice(0, 20);
      const teacherName = String(req.body?.teacherName ?? req.user!.name ?? 'คุณครูผู้สอน').slice(0, 60);

      if (!title || !description) {
        return res.status(400).json({ error: 'กรุณากรอกชื่อและรายละเอียดการบ้าน' });
      }

      const created = await createAssignment({
        title,
        description,
        classroom,
        targetStage,
        maxBlocks,
        dueDate,
        teacherUid: req.user!.uid,
        teacherName,
      });

      invalidateBootstrapCache();
      return res.status(201).json({ assignment: created });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'สร้างการบ้านไม่สำเร็จ';
      return res.status(500).json({ error: msg });
    }
  });

  router.post('/homework/:id/submit', requireAuth, async (req: AuthRequest, res) => {
    try {
      const assignmentId = Number(req.params.id);
      if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
        return res.status(400).json({ error: 'รหัสการบ้านไม่ถูกต้อง' });
      }

      const studentName = String(req.body?.studentName ?? req.user!.name ?? 'นักเรียน').slice(0, 60);
      const classroom = String(req.body?.classroom ?? 'ม.1/1').slice(0, 20);
      const stageNumber = Math.max(1, Math.min(100, Number(req.body?.stageNumber ?? 1)));
      const blocksJson = String(req.body?.blocksJson ?? '[]').slice(0, 4000);
      const blocksCount = Math.max(1, Math.min(100, Number(req.body?.blocksCount ?? 1)));
      const note = String(req.body?.note ?? '').trim().slice(0, 300);

      const submission = await submitStudentHomework({
        assignmentId,
        studentUid: req.user!.uid,
        studentName,
        classroom,
        stageNumber,
        blocksJson,
        blocksCount,
        note,
      });

      invalidateBootstrapCache();
      return res.status(201).json({ submission });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'ส่งการบ้านไม่สำเร็จ';
      return res.status(500).json({ error: msg });
    }
  });

  router.patch(
    '/homework/submissions/:id/grade',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        const submissionId = Number(req.params.id);
        const grade = Math.max(0, Math.min(100, Number(req.body?.grade ?? 100)));
        const teacherFeedback = String(req.body?.teacherFeedback ?? '').trim().slice(0, 400);

        if (!Number.isInteger(submissionId) || submissionId <= 0) {
          return res.status(400).json({ error: 'รหัสงานที่ส่งไม่ถูกต้อง' });
        }

        const updated = await gradeSubmission({
          submissionId,
          grade,
          teacherFeedback,
        });
        invalidateBootstrapCache();
        return res.json({ submission: updated });
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'ตรวจการบ้านไม่สำเร็จ';
        return res.status(500).json({ error: msg });
      }
    }
  );

  router.post('/chat/:groupId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const groupId = String(req.params.groupId ?? 'm1-group').slice(0, 40);
      const message = String(req.body?.message ?? '').trim().slice(0, 400);
      const senderName = String(req.body?.senderName ?? req.user!.name ?? 'นักเรียน').slice(0, 60);
      const senderRole = req.body?.senderRole === 'teacher' ? 'teacher' : 'student';

      if (!message) {
        return res.status(400).json({ error: 'กรุณาพิมพ์ข้อความก่อนส่ง' });
      }

      const saved = await saveGroupChatMessage({
        groupId,
        senderUid: req.user!.uid,
        senderName,
        senderRole,
        message,
      });

      hub.broadcastChatMessage(groupId, saved);
      return res.status(201).json({ message: saved });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'ส่งข้อความไม่สำเร็จ';
      return res.status(500).json({ error: msg });
    }
  });

  router.get('/teacher/analytics', requireAuth, async (_req: AuthRequest, res) => {
    try {
      const analytics = await getTeacherAnalytics();
      return res.json(analytics);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'โหลดแดชบอร์ดครูไม่สำเร็จ';
      return res.status(500).json({ error: msg });
    }
  });

  return router;
}
