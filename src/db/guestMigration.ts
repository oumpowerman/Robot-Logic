import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { stageProgress, users } from './schema.ts';
import { mapDbUserToProfile } from './repository.ts';
import type { RobotCosmetics, UserProfile } from '../types/game.ts';

export interface LocalGuestSnapshot {
  highestStage?: number;
  totalScore?: number;
  coins?: number;
  dailyStreak?: number;
  lastDailyDate?: string | null;
  unlockedItems?: string[];
  robotConfig?: RobotCosmetics;
  progress?: Array<{
    stageNumber: number;
    stars: number;
    bestBlocks: number;
    bestScore: number;
    attempts?: number;
  }>;
}

export async function mergeLocalGuestSnapshot(
  uid: string,
  currentProfile: UserProfile,
  snapshot?: LocalGuestSnapshot | null
): Promise<{
  profile: UserProfile;
  progress: Array<{
    stageNumber: number;
    stars: number;
    bestBlocks: number;
    bestScore: number;
    attempts: number;
  }>;
}> {
  const localStages = Array.isArray(snapshot?.progress)
    ? snapshot!.progress
        .filter(
          (item) =>
            Number.isInteger(item.stageNumber) &&
            item.stageNumber >= 1 &&
            item.stageNumber <= 100
        )
        .map((item) => ({
          stageNumber: Math.max(1, Math.min(100, Math.floor(item.stageNumber))),
          stars: Math.max(1, Math.min(3, Math.floor(item.stars || 1))),
          bestBlocks: Math.max(1, Math.min(100, Math.floor(item.bestBlocks || 5))),
          bestScore: Math.max(10, Math.min(500, Math.floor(item.bestScore || 90))),
          attempts: Math.max(1, Math.min(500, Math.floor(item.attempts || 1))),
        }))
    : [];

  const safeLocalHighest = Math.max(
    1,
    Math.min(100, Math.floor(snapshot?.highestStage ?? 1))
  );
  const safeLocalScore = Math.max(
    0,
    Math.min(100000, Math.floor(snapshot?.totalScore ?? 0))
  );
  const safeLocalCoins = Math.max(
    0,
    Math.min(50000, Math.floor(snapshot?.coins ?? 0))
  );
  const safeLocalStreak = Math.max(
    0,
    Math.min(3650, Math.floor(snapshot?.dailyStreak ?? 0))
  );

  const hasLocalCustomRobot =
    snapshot?.robotConfig &&
    (snapshot.robotConfig.chassis !== 'mint' ||
      snapshot.robotConfig.hat !== 'none' ||
      snapshot.robotConfig.visor !== 'happy' ||
      snapshot.robotConfig.trail !== 'spark');

  const hasLocalProfileGain =
    safeLocalHighest > 1 ||
    safeLocalScore > 0 ||
    safeLocalCoins > 0 ||
    safeLocalStreak > 0 ||
    Boolean(hasLocalCustomRobot) ||
    (Array.isArray(snapshot?.unlockedItems) && snapshot!.unlockedItems.length > 4) ||
    localStages.length > 0;

  try {
    const existingProgress = await db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.userUid, uid));

    if (!hasLocalProfileGain) {
      return { profile: currentProfile, progress: existingProgress };
    }

    const existingMap = new Map<number, typeof stageProgress.$inferSelect>();
    for (const row of existingProgress) {
      existingMap.set(row.stageNumber, row);
    }

    let addedScoreDelta = 0;
    let addedCoinsDelta = 0;

    for (const item of localStages) {
      const prev = existingMap.get(item.stageNumber);
      if (prev) {
        const nextStars = Math.max(prev.stars, item.stars);
        const nextBlocks = Math.min(prev.bestBlocks, item.bestBlocks);
        const nextScore = Math.max(prev.bestScore, item.bestScore);
        const starsDelta = Math.max(0, nextStars - prev.stars);
        const scoreDelta = Math.max(0, nextScore - prev.bestScore);
        addedScoreDelta += scoreDelta;
        addedCoinsDelta += starsDelta * 15;

        if (
          nextStars > prev.stars ||
          nextBlocks < prev.bestBlocks ||
          nextScore > prev.bestScore
        ) {
          await db
            .update(stageProgress)
            .set({
              stars: nextStars,
              bestBlocks: nextBlocks,
              bestScore: nextScore,
              attempts: Math.max(prev.attempts, item.attempts),
              completedAt: new Date(),
            })
            .where(eq(stageProgress.id, prev.id));
        }
      } else {
        addedScoreDelta += item.bestScore;
        addedCoinsDelta += item.stars * 15;
        await db.insert(stageProgress).values({
          userUid: uid,
          stageNumber: item.stageNumber,
          stars: item.stars,
          bestBlocks: item.bestBlocks,
          bestScore: item.bestScore,
          attempts: item.attempts,
        });
      }
    }

    const mergedProgress = await db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.userUid, uid));

    const totalStars = mergedProgress.reduce((sum, r) => sum + r.stars, 0);
    const stageScoreSum = mergedProgress.reduce((sum, r) => sum + r.bestScore, 0);
    const maxCompletedStage = mergedProgress.reduce(
      (max, r) => Math.max(max, r.stageNumber),
      0
    );

    const nextHighestStage = Math.max(
      currentProfile.highestStage,
      safeLocalHighest,
      maxCompletedStage > 0 ? Math.min(100, maxCompletedStage + 1) : 1
    );
    const nextTotalScore = Math.max(
      currentProfile.totalScore + addedScoreDelta,
      safeLocalScore,
      stageScoreSum
    );
    const nextCoins = Math.max(
      currentProfile.coins + addedCoinsDelta,
      safeLocalCoins
    );
    const nextDailyStreak = Math.max(currentProfile.dailyStreak, safeLocalStreak);
    const nextLastDailyDate =
      currentProfile.lastDailyDate || snapshot?.lastDailyDate || null;

    const mergedUnlocked = Array.from(
      new Set([
        ...currentProfile.unlockedItems,
        ...(Array.isArray(snapshot?.unlockedItems) ? snapshot!.unlockedItems : []),
      ])
    );

    const isCloudRobotDefault =
      currentProfile.robotConfig.chassis === 'mint' &&
      currentProfile.robotConfig.hat === 'none' &&
      currentProfile.robotConfig.visor === 'happy' &&
      currentProfile.robotConfig.trail === 'spark';

    const nextRobotConfig =
      isCloudRobotDefault && hasLocalCustomRobot && snapshot?.robotConfig
        ? snapshot.robotConfig
        : currentProfile.robotConfig;

    const updatedUsers = await db
      .update(users)
      .set({
        highestStage: nextHighestStage,
        totalStars,
        totalScore: nextTotalScore,
        coins: nextCoins,
        dailyStreak: nextDailyStreak,
        lastDailyDate: nextLastDailyDate,
        robotConfig: JSON.stringify(nextRobotConfig),
        unlockedItems: JSON.stringify(mergedUnlocked),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();

    return {
      profile: updatedUsers[0] ? mapDbUserToProfile(updatedUsers[0]) : currentProfile,
      progress: mergedProgress,
    };
  } catch (error) {
    console.error('Database mergeLocalGuestSnapshot fallback to memory:', error);
    const totalStars = localStages.reduce((sum, r) => sum + r.stars, 0);
    const maxCompletedStage = localStages.reduce(
      (max, r) => Math.max(max, r.stageNumber),
      0
    );
    const fallbackProfile: UserProfile = {
      ...currentProfile,
      highestStage: Math.max(
        currentProfile.highestStage,
        safeLocalHighest,
        maxCompletedStage > 0 ? Math.min(100, maxCompletedStage + 1) : 1
      ),
      totalStars: Math.max(currentProfile.totalStars, totalStars),
      totalScore: Math.max(currentProfile.totalScore, safeLocalScore),
      coins: Math.max(currentProfile.coins, safeLocalCoins),
      dailyStreak: Math.max(currentProfile.dailyStreak, safeLocalStreak),
      lastDailyDate: currentProfile.lastDailyDate || snapshot?.lastDailyDate || null,
      robotConfig:
        hasLocalCustomRobot && snapshot?.robotConfig
          ? snapshot.robotConfig
          : currentProfile.robotConfig,
      unlockedItems: Array.from(
        new Set([
          ...currentProfile.unlockedItems,
          ...(Array.isArray(snapshot?.unlockedItems) ? snapshot!.unlockedItems : []),
        ])
      ),
      isCloudSynced: true,
    };
    return {
      profile: fallbackProfile,
      progress: localStages,
    };
  }
}

export async function getClassroomSessionBundle(params: {
  uid: string;
  email?: string;
  name?: string;
}) {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (!existing[0]) {
      return null;
    }

    const progress = await db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.userUid, params.uid));

    return {
      profile: mapDbUserToProfile(existing[0]),
      progress,
    };
  } catch (error) {
    console.error('getClassroomSessionBundle fallback:', error);
    return {
      profile: {
        uid: params.uid,
        email: params.email ?? `${params.uid}@classroom.local`,
        displayName: params.name ?? 'นักเรียน',
        role: 'student' as const,
        classroom: 'ม.1/1',
        totalScore: 0,
        coins: 0,
        highestStage: 1,
        totalStars: 0,
        dailyStreak: 0,
        lastDailyDate: null,
        duelWins: 0,
        robotConfig: {
          chassis: 'mint',
          hat: 'none',
          visor: 'happy',
          trail: 'spark',
        },
        unlockedItems: ['chassis_mint', 'hat_none', 'visor_happy', 'trail_spark'],
        isCloudSynced: true,
      },
      progress: [],
    };
  }
}
