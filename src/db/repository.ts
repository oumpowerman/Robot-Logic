import { desc, eq, and, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chatMessages,
  dailyCompletions,
  homeworkAssignments,
  homeworkSubmissions,
  rewardRedemptions,
  schools,
  stageProgress,
  users,
} from './schema.ts';
import type { RobotCosmetics, SchoolPlanTier, UserProfile } from '../types/game.ts';
import { isValidPlanTier } from '../shared/schoolPlans.ts';
import { ensureDefaultDemoSchool } from './schoolRepository.ts';

const DEFAULT_ROBOT: RobotCosmetics = {
  chassis: 'mint',
  hat: 'none',
  visor: 'happy',
  trail: 'spark',
};

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapDbUserToProfile(
  row: typeof users.$inferSelect,
  school?: typeof schools.$inferSelect | null
): UserProfile {
  const planTier: SchoolPlanTier | undefined = school
    ? isValidPlanTier(school.planTier)
      ? school.planTier
      : 'trial'
    : undefined;

  return {
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    role: row.role === 'teacher' ? 'teacher' : 'student',
    classroom: row.classroom,
    totalScore: row.totalScore,
    coins: row.coins,
    highestStage: row.highestStage,
    totalStars: row.totalStars,
    dailyStreak: row.dailyStreak,
    lastDailyDate: row.lastDailyDate ?? null,
    duelWins: row.duelWins,
    robotConfig: safeParseJson<RobotCosmetics>(row.robotConfig, DEFAULT_ROBOT),
    unlockedItems: safeParseJson<string[]>(row.unlockedItems, [
      'chassis_mint',
      'visor_happy',
      'trail_spark',
    ]),
    isCloudSynced: true,
    schoolId: row.schoolId ?? school?.id ?? undefined,
    schoolCode: school?.code,
    schoolName: school?.name,
    planTier,
    classroomId: row.classroomId ?? null,
    isSchoolAdmin: row.isSchoolAdmin ?? false,
  };
}

async function fetchSchoolForUser(schoolId?: number | null) {
  if (!schoolId) return null;
  const rows = await db
    .select()
    .from(schools)
    .where(eq(schools.id, schoolId))
    .limit(1);
  return rows[0] ?? null;
}

export async function resolveUserSchoolContext(uid: string): Promise<{
  userRow: typeof users.$inferSelect;
  schoolRow: typeof schools.$inferSelect;
  profile: UserProfile;
} | null> {
  const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  const userRow = rows[0];
  if (!userRow) return null;

  let schoolRow = await fetchSchoolForUser(userRow.schoolId);
  if (!schoolRow) {
    schoolRow = await ensureDefaultDemoSchool();
    if (schoolRow) {
      await db
        .update(users)
        .set({ schoolId: schoolRow.id })
        .where(eq(users.uid, uid));
      userRow.schoolId = schoolRow.id;
    }
  }
  if (!schoolRow) return null;

  return {
    userRow,
    schoolRow,
    profile: mapDbUserToProfile(userRow, schoolRow),
  };
}

export async function upsertUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  schoolId?: number;
}) {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      let schoolId = existing[0].schoolId ?? params.schoolId ?? null;
      if (!schoolId) {
        const demo = await ensureDefaultDemoSchool();
        schoolId = demo?.id ?? null;
      }
      const updated = await db
        .update(users)
        .set({
          email: params.email,
          schoolId,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, params.uid))
        .returning();
      const schoolRow = await fetchSchoolForUser(updated[0].schoolId);
      return mapDbUserToProfile(updated[0], schoolRow);
    }

    let targetSchoolId = params.schoolId ?? null;
    if (!targetSchoolId) {
      const demo = await ensureDefaultDemoSchool();
      targetSchoolId = demo?.id ?? null;
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        schoolId: targetSchoolId,
        email: params.email,
        displayName:
          params.displayName || params.email.split('@')[0] || 'นักโค้ดรุ่นใหม่',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: params.email, updatedAt: new Date() },
      })
      .returning();
    const schoolRow = await fetchSchoolForUser(inserted[0].schoolId);
    return mapDbUserToProfile(inserted[0], schoolRow);
  } catch (error) {
    console.error('Database upsertUserProfile failed:', error);
    throw new Error('ไม่สามารถซิงค์ข้อมูลบัญชีผู้ใช้ได้ในขณะนี้', { cause: error });
  }
}

export async function updateUserSettings(
  uid: string,
  updates: Partial<{
    displayName: string;
    classroom: string;
    role: 'student' | 'teacher';
    robotConfig: RobotCosmetics;
  }>
) {
  try {
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (updates.displayName) patch.displayName = updates.displayName.slice(0, 60);
    if (updates.classroom) patch.classroom = updates.classroom.slice(0, 30);
    // Role changes are only allowed within demo school or by existing teachers; students cannot self-escalate in paid schools
    if (updates.robotConfig) patch.robotConfig = JSON.stringify(updates.robotConfig);

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!existing[0]) throw new Error('ไม่พบบัญชีผู้ใช้');

    const schoolRow = await fetchSchoolForUser(existing[0].schoolId);
    if (
      (updates.role === 'student' || updates.role === 'teacher') &&
      (existing[0].role === 'teacher' || schoolRow?.code === 'DEMO-01')
    ) {
      patch.role = updates.role;
    }

    const rows = await db
      .update(users)
      .set(patch)
      .where(eq(users.uid, uid))
      .returning();
    if (!rows[0]) throw new Error('ไม่พบบัญชีผู้ใช้');
    return mapDbUserToProfile(rows[0], schoolRow);
  } catch (error) {
    console.error('Database updateUserSettings failed:', error);
    throw new Error('ไม่สามารถบันทึกการตั้งค่าบัญชีได้', { cause: error });
  }
}

export async function getUserStageProgress(uid: string) {
  try {
    return await db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.userUid, uid));
  } catch (error) {
    console.error('Database getUserStageProgress failed:', error);
    throw new Error('ไม่สามารถโหลดความก้าวหน้าด่านได้', { cause: error });
  }
}

export async function applyQuizPenaltyRollback(params: {
  uid: string;
  rollbackStage: number;
}) {
  try {
    const safeRollback = Math.max(1, Math.min(100, Math.floor(params.rollbackStage)));

    await db
      .delete(stageProgress)
      .where(
        and(
          eq(stageProgress.userUid, params.uid),
          gte(stageProgress.stageNumber, safeRollback)
        )
      );

    const remainingProgress = await db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.userUid, params.uid));

    const remainingStars = remainingProgress.reduce((sum, r) => sum + r.stars, 0);

    const updatedUsers = await db
      .update(users)
      .set({
        highestStage: safeRollback,
        totalStars: remainingStars,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, params.uid))
      .returning();

    if (!updatedUsers[0]) {
      throw new Error('ไม่พบบัญชีผู้ใช้');
    }
    const schoolRow = await fetchSchoolForUser(updatedUsers[0].schoolId);

    return {
      profile: mapDbUserToProfile(updatedUsers[0], schoolRow),
      progress: remainingProgress,
    };
  } catch (error) {
    console.error('Database applyQuizPenaltyRollback failed:', error);
    throw new Error('ไม่สามารถรีเซ็ตด่านหลังตอบคำถามผิดได้', { cause: error });
  }
}

export async function recordStageCompletion(params: {
  uid: string;
  stageNumber: number;
  stars: number;
  blocksUsed: number;
  scoreEarned: number;
  coinsEarned: number;
}) {
  try {
    const existing = await db
      .select()
      .from(stageProgress)
      .where(
        and(
          eq(stageProgress.userUid, params.uid),
          eq(stageProgress.stageNumber, params.stageNumber)
        )
      )
      .limit(1);

    let scoreDelta = params.scoreEarned;
    let coinsDelta = params.coinsEarned;
    let starsDelta = params.stars;

    if (existing.length > 0) {
      const prev = existing[0];
      const bestStars = Math.max(prev.stars, params.stars);
      const bestBlocks = Math.min(prev.bestBlocks, params.blocksUsed);
      const bestScore = Math.max(prev.bestScore, params.scoreEarned);
      scoreDelta = Math.max(0, bestScore - prev.bestScore);
      starsDelta = Math.max(0, bestStars - prev.stars);
      coinsDelta = starsDelta > 0 ? Math.round(params.coinsEarned / 2) : 5;

      await db
        .update(stageProgress)
        .set({
          stars: bestStars,
          bestBlocks,
          bestScore,
          attempts: prev.attempts + 1,
          completedAt: new Date(),
        })
        .where(eq(stageProgress.id, prev.id));
    } else {
      await db.insert(stageProgress).values({
        userUid: params.uid,
        stageNumber: params.stageNumber,
        stars: params.stars,
        bestBlocks: params.blocksUsed,
        bestScore: params.scoreEarned,
        attempts: 1,
      });
    }

    const updatedUsers = await db
      .update(users)
      .set({
        totalScore: sql`${users.totalScore} + ${scoreDelta}`,
        coins: sql`${users.coins} + ${coinsDelta}`,
        totalStars: sql`${users.totalStars} + ${starsDelta}`,
        highestStage: sql`GREATEST(${users.highestStage}, ${Math.min(100, params.stageNumber + 1)})`,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, params.uid))
      .returning();

    const schoolRow = updatedUsers[0]
      ? await fetchSchoolForUser(updatedUsers[0].schoolId)
      : null;

    return {
      profile: updatedUsers[0] ? mapDbUserToProfile(updatedUsers[0], schoolRow) : null,
      scoreDelta,
      coinsDelta,
    };
  } catch (error) {
    console.error('Database recordStageCompletion failed:', error);
    throw new Error('ไม่สามารถบันทึกผลการผ่านด่านลงคลาวด์ได้', { cause: error });
  }
}

export async function recordDailyChallenge(params: {
  uid: string;
  challengeDate: string;
  score: number;
  blocksUsed: number;
  coinsEarned: number;
}) {
  try {
    const existing = await db
      .select()
      .from(dailyCompletions)
      .where(
        and(
          eq(dailyCompletions.userUid, params.uid),
          eq(dailyCompletions.challengeDate, params.challengeDate)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const userRow = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);
      const schoolRow = userRow[0] ? await fetchSchoolForUser(userRow[0].schoolId) : null;
      return {
        alreadyCompleted: true,
        profile: userRow[0] ? mapDbUserToProfile(userRow[0], schoolRow) : null,
      };
    }

    await db.insert(dailyCompletions).values({
      userUid: params.uid,
      challengeDate: params.challengeDate,
      score: params.score,
      blocksUsed: params.blocksUsed,
      quizCorrect: true,
    });

    const updatedUsers = await db
      .update(users)
      .set({
        totalScore: sql`${users.totalScore} + ${params.score}`,
        coins: sql`${users.coins} + ${params.coinsEarned}`,
        dailyStreak: sql`${users.dailyStreak} + 1`,
        lastDailyDate: params.challengeDate,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, params.uid))
      .returning();

    const schoolRow = updatedUsers[0]
      ? await fetchSchoolForUser(updatedUsers[0].schoolId)
      : null;

    return {
      alreadyCompleted: false,
      profile: updatedUsers[0] ? mapDbUserToProfile(updatedUsers[0], schoolRow) : null,
    };
  } catch (error) {
    console.error('Database recordDailyChallenge failed:', error);
    throw new Error('ไม่สามารถบันทึกชาเลนจ์รายวันได้', { cause: error });
  }
}

export async function purchaseShopItem(params: {
  uid: string;
  schoolId: number;
  itemId: string;
  itemName: string;
  category: string;
  price: number;
  bonusScore?: number;
}) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.uid, params.uid), eq(users.schoolId, params.schoolId)))
      .limit(1);
    const userRow = rows[0];
    if (!userRow) throw new Error('ไม่พบข้อมูลผู้ใช้');

    const schoolRow = await fetchSchoolForUser(userRow.schoolId);
    const unlocked = safeParseJson<string[]>(userRow.unlockedItems, []);
    if (params.category !== 'reward' && unlocked.includes(params.itemId)) {
      return mapDbUserToProfile(userRow, schoolRow);
    }

    if (userRow.coins < params.price) {
      throw new Error('เหรียญดาวไม่เพียงพอสำหรับการปลดล็อกไอเทมนี้');
    }

    const nextUnlocked = unlocked.includes(params.itemId)
      ? unlocked
      : [...unlocked, params.itemId];

    const updated = await db
      .update(users)
      .set({
        coins: userRow.coins - params.price,
        totalScore: userRow.totalScore + (params.bonusScore ?? 0),
        unlockedItems: JSON.stringify(nextUnlocked),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, params.uid))
      .returning();

    if (params.category === 'reward') {
      await db.insert(rewardRedemptions).values({
        schoolId: params.schoolId,
        userUid: params.uid,
        userName: userRow.displayName,
        rewardId: params.itemId,
        rewardTitle: params.itemName,
        costCoins: params.price,
      });
    }

    return mapDbUserToProfile(updated[0], schoolRow);
  } catch (error) {
    console.error('Database purchaseShopItem failed:', error);
    if (error instanceof Error && error.message.includes('เหรียญ')) throw error;
    throw new Error('ไม่สามารถทำรายการแลกไอเทมได้', { cause: error });
  }
}

export async function getLeaderboardEntries(schoolId: number, limit = 100) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.schoolId, schoolId), eq(users.role, 'student')))
      .orderBy(desc(users.totalScore), desc(users.highestStage))
      .limit(limit);

    return rows.map((row) => ({
      uid: row.uid,
      displayName: row.displayName,
      classroom: row.classroom,
      totalScore: row.totalScore,
      highestStage: row.highestStage,
      totalStars: row.totalStars,
      duelWins: row.duelWins,
      dailyStreak: row.dailyStreak,
      robotConfig: safeParseJson<RobotCosmetics>(row.robotConfig, DEFAULT_ROBOT),
    }));
  } catch (error) {
    console.error('Database getLeaderboardEntries failed:', error);
    throw new Error('ไม่สามารถโหลดกระดานผู้นำได้', { cause: error });
  }
}

export async function getHomeworkBundle(schoolId: number) {
  try {
    const assignments = await db
      .select()
      .from(homeworkAssignments)
      .where(eq(homeworkAssignments.schoolId, schoolId))
      .orderBy(desc(homeworkAssignments.createdAt))
      .limit(50);

    const submissions = await db
      .select()
      .from(homeworkSubmissions)
      .where(eq(homeworkSubmissions.schoolId, schoolId))
      .orderBy(desc(homeworkSubmissions.submittedAt))
      .limit(150);

    return { assignments, submissions };
  } catch (error) {
    console.error('Database getHomeworkBundle failed:', error);
    throw new Error('ไม่สามารถโหลดรายการการบ้านได้', { cause: error });
  }
}

export async function createAssignment(params: {
  schoolId: number;
  title: string;
  description: string;
  classroom: string;
  targetStage: number;
  maxBlocks: number;
  dueDate: string;
  teacherUid: string;
  teacherName: string;
}) {
  try {
    const inserted = await db
      .insert(homeworkAssignments)
      .values(params)
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database createAssignment failed:', error);
    throw new Error('ไม่สามารถสร้างใบงานการบ้านได้', { cause: error });
  }
}

export async function submitStudentHomework(params: {
  schoolId: number;
  assignmentId: number;
  studentUid: string;
  studentName: string;
  classroom: string;
  stageNumber: number;
  blocksJson: string;
  blocksCount: number;
  note: string;
}) {
  try {
    // Verify assignment belongs strictly to the same school
    const assignment = await db
      .select({ id: homeworkAssignments.id })
      .from(homeworkAssignments)
      .where(
        and(
          eq(homeworkAssignments.id, params.assignmentId),
          eq(homeworkAssignments.schoolId, params.schoolId)
        )
      )
      .limit(1);

    if (!assignment[0]) {
      throw new Error('ไม่พบใบงานการบ้านนี้ในโรงเรียนของคุณ');
    }

    const inserted = await db
      .insert(homeworkSubmissions)
      .values({
        ...params,
        status: 'submitted',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database submitStudentHomework failed:', error);
    if (error instanceof Error && error.message.includes('ไม่พบใบงาน')) throw error;
    throw new Error('ไม่สามารถส่งการบ้านได้', { cause: error });
  }
}

export async function gradeSubmission(params: {
  schoolId: number;
  submissionId: number;
  grade: number;
  teacherFeedback: string;
}) {
  try {
    const updated = await db
      .update(homeworkSubmissions)
      .set({
        grade: params.grade,
        teacherFeedback: params.teacherFeedback,
        status: 'graded',
      })
      .where(
        and(
          eq(homeworkSubmissions.id, params.submissionId),
          eq(homeworkSubmissions.schoolId, params.schoolId)
        )
      )
      .returning();

    if (!updated[0]) {
      throw new Error('ไม่พบงานที่ส่งนี้ในโรงเรียนของคุณ');
    }
    return updated[0];
  } catch (error) {
    console.error('Database gradeSubmission failed:', error);
    if (error instanceof Error && error.message.includes('ไม่พบงาน')) throw error;
    throw new Error('ไม่สามารถบันทึกคะแนนตรวจการบ้านได้', { cause: error });
  }
}

export async function getGroupChatHistory(
  schoolId: number,
  groupId: string,
  limit = 60
) {
  try {
    const rows = await db
      .select()
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.schoolId, schoolId),
          eq(chatMessages.groupId, groupId)
        )
      )
      .orderBy(desc(chatMessages.createdAt))
      .limit(limit);
    return rows.reverse();
  } catch (error) {
    console.error('Database getGroupChatHistory failed:', error);
    throw new Error('ไม่สามารถโหลดข้อความแชทกลุ่มได้', { cause: error });
  }
}

export async function saveGroupChatMessage(params: {
  schoolId: number;
  groupId: string;
  senderUid: string;
  senderName: string;
  senderRole: 'student' | 'teacher';
  message: string;
}) {
  try {
    const inserted = await db.insert(chatMessages).values(params).returning();
    return inserted[0];
  } catch (error) {
    console.error('Database saveGroupChatMessage failed:', error);
    throw new Error('ไม่สามารถบันทึกข้อความแชทได้', { cause: error });
  }
}

export async function recordDuelWin(uid: string) {
  try {
    await db
      .update(users)
      .set({
        duelWins: sql`${users.duelWins} + 1`,
        totalScore: sql`${users.totalScore} + 120`,
        coins: sql`${users.coins} + 45`,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid));
  } catch (error) {
    console.error('Database recordDuelWin failed:', error);
  }
}

export async function getTeacherAnalytics(schoolId: number) {
  try {
    const schoolRow = await fetchSchoolForUser(schoolId);
    const students = await db
      .select()
      .from(users)
      .where(and(eq(users.schoolId, schoolId), eq(users.role, 'student')))
      .orderBy(desc(users.totalScore));

    const redemptions = await db
      .select()
      .from(rewardRedemptions)
      .where(eq(rewardRedemptions.schoolId, schoolId))
      .orderBy(desc(rewardRedemptions.redeemedAt))
      .limit(30);

    const { assignments, submissions } = await getHomeworkBundle(schoolId);

    return {
      students: students.map((row) => mapDbUserToProfile(row, schoolRow)),
      assignments,
      submissions,
      redemptions,
    };
  } catch (error) {
    console.error('Database getTeacherAnalytics failed:', error);
    throw new Error('ไม่สามารถโหลดแดชบอร์ดสรุปผลคุณครูได้', { cause: error });
  }
}
