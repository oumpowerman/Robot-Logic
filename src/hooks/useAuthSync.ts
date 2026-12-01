import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import type { StageProgressRecord, UserProfile } from '../types/game.ts';

const DEFAULT_GUEST_PROFILE: UserProfile = {
  uid: 'local-student-demo',
  email: '',
  displayName: 'นักเรียน',
  role: 'student',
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
  isCloudSynced: false,
};

const LOCAL_PROFILE_KEY = 'robologic_student_profile_v1';
const LOCAL_PROGRESS_KEY = 'robologic_stage_progress_v1';

function getSavedGuestProfile(): UserProfile {
  if (typeof window === 'undefined') return DEFAULT_GUEST_PROFILE;
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return DEFAULT_GUEST_PROFILE;
    return { ...DEFAULT_GUEST_PROFILE, ...JSON.parse(raw), isCloudSynced: false };
  } catch {
    return DEFAULT_GUEST_PROFILE;
  }
}

function getSavedGuestProgress(): Record<number, StageProgressRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<number, StageProgressRecord>) : {};
  } catch {
    return {};
  }
}

function buildLocalGuestSnapshot() {
  const localProfile = getSavedGuestProfile();
  const localProgressMap = getSavedGuestProgress();
  const progressList = Object.values(localProgressMap);
  const hasAnyProgress =
    progressList.length > 0 ||
    localProfile.highestStage > 1 ||
    localProfile.totalScore > 0 ||
    localProfile.coins > 0 ||
    localProfile.dailyStreak > 0;

  if (!hasAnyProgress) return null;
  return {
    highestStage: localProfile.highestStage,
    totalScore: localProfile.totalScore,
    coins: localProfile.coins,
    dailyStreak: localProfile.dailyStreak,
    lastDailyDate: localProfile.lastDailyDate,
    unlockedItems: localProfile.unlockedItems,
    robotConfig: localProfile.robotConfig,
    progress: progressList,
  };
}

function clearSavedGuestProgress() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LOCAL_PROFILE_KEY);
    localStorage.removeItem(LOCAL_PROGRESS_KEY);
  } catch {}
}

export function useAuthSync() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile>(getSavedGuestProfile);
  const [stageProgressMap, setStageProgressMap] = useState<
    Record<number, StageProgressRecord>
  >(getSavedGuestProgress);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile.isCloudSynced && typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
      } catch {}
    }
  }, [profile]);

  useEffect(() => {
    if (!profile.isCloudSynced && typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(stageProgressMap));
      } catch {}
    }
  }, [stageProgressMap, profile.isCloudSynced]);

  // Keep auth Bearer token strictly in memory (never in localStorage or sessionStorage)
  const idTokenRef = useRef<string | null>(null);

  const getToken = useCallback(async (): Promise<string | null> => {
    if (idTokenRef.current && idTokenRef.current.startsWith('cls.')) {
      return idTokenRef.current;
    }
    if (!auth.currentUser) return idTokenRef.current;
    const token = await auth.currentUser.getIdToken();
    idTokenRef.current = token;
    return token;
  }, []);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const token = await getToken();
      if (!token) throw new Error('ยังไม่ได้เข้าสู่ระบบคลาวด์');
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
      }
      return data;
    },
    [getToken]
  );

  // Restore active classroom HttpOnly cookie session across page refreshes / PWA relaunches
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/session');
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!data.active || cancelled || auth.currentUser) return;
        if (typeof data.token === 'string') {
          idTokenRef.current = data.token;
        }
        if (data.profile) {
          setProfile(data.profile);
        }
        if (Array.isArray(data.progress)) {
          const nextMap: Record<number, StageProgressRecord> = {};
          for (const p of data.progress) {
            nextMap[p.stageNumber] = {
              stageNumber: p.stageNumber,
              stars: p.stars,
              bestBlocks: p.bestBlocks,
              bestScore: p.bestScore,
              attempts: p.attempts,
            };
          }
          setStageProgressMap(nextMap);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        if (!idTokenRef.current?.startsWith('cls.')) {
          idTokenRef.current = null;
        }
        return;
      }
      setAuthLoading(true);
      setAuthError(null);
      try {
        const token = await user.getIdToken();
        idTokenRef.current = token;
        const localSnapshot = buildLocalGuestSnapshot();
        const res = await fetch('/api/auth/sync', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            displayName: user.displayName || undefined,
            localSnapshot,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (localSnapshot) {
            clearSavedGuestProgress();
          }
          if (data.profile) setProfile(data.profile);
          if (Array.isArray(data.progress)) {
            const nextMap: Record<number, StageProgressRecord> = {};
            for (const p of data.progress) {
              nextMap[p.stageNumber] = {
                stageNumber: p.stageNumber,
                stars: p.stars,
                bestBlocks: p.bestBlocks,
                bestScore: p.bestScore,
                attempts: p.attempts,
              };
            }
            setStageProgressMap(nextMap);
          }
        }
      } catch (err) {
        console.error('Auth sync error:', err);
        setAuthError('เชื่อมต่อคลาวด์ไม่สำเร็จ ระบบยังใช้งานโหมดห้องเรียนต่อได้');
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: unknown) {
      const rawMsg = err instanceof Error ? err.message : '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      let msg = 'ไม่สามารถเข้าสู่ระบบ Google ได้ในขณะนี้ — แนะนำให้เข้าสู่ระบบด้วย "ตั้งชื่อ + รหัสผ่าน" แทนได้ทันที';
      if (rawMsg.includes('popup-closed')) {
        msg = 'ปิดหน้าต่างเข้าสู่ระบบก่อนเสร็จสิ้น';
      } else if (rawMsg.includes('unauthorized-domain')) {
        msg = `ลิงก์ Deploy นี้ (${host}) ยังไม่ได้เพิ่มใน Firebase Authorized Domains — นักเรียนสามารถเข้าออนไลน์ด้วยช่อง "ตั้งชื่อ + รหัสผ่าน" ด้านบนได้ทันที (หรือครูเพิ่มโดเมน ${host} ใน Firebase Console -> Authentication -> Settings -> Authorized domains)`;
      } else if (rawMsg.includes('popup-blocked')) {
        msg = 'เบราว์เซอร์บล็อกป๊อปอัป Google — แนะนำให้เข้าออนไลน์ด้วยช่อง "ตั้งชื่อ + รหัสผ่าน" แทนได้ทันที';
      }
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signInWithClassroom = useCallback(
    async (params: {
      username: string;
      password: string;
      classroom: string;
      role: 'student' | 'teacher';
    }): Promise<UserProfile> => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const localSnapshot = buildLocalGuestSnapshot();
        const res = await fetch('/api/auth/classroom', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...params,
            localSnapshot,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'ไม่สามารถเข้าสู่ระบบด้วยชื่อและรหัสผ่านได้');
        }
        if (localSnapshot) {
          clearSavedGuestProgress();
        }
        if (typeof data.token === 'string') {
          idTokenRef.current = data.token;
        }
        if (data.profile) {
          setProfile(data.profile);
        }
        if (Array.isArray(data.progress)) {
          const nextMap: Record<number, StageProgressRecord> = {};
          for (const p of data.progress) {
            nextMap[p.stageNumber] = {
              stageNumber: p.stageNumber,
              stars: p.stars,
              bestBlocks: p.bestBlocks,
              bestScore: p.bestScore,
              attempts: p.attempts,
            };
          }
          setStageProgressMap(nextMap);
        }
        return data.profile as UserProfile;
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบด้วยชื่อและรหัสผ่านได้';
        setAuthError(msg);
        throw err;
      } finally {
        setAuthLoading(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    if (auth.currentUser) {
      await signOut(auth);
    }
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    idTokenRef.current = null;
    clearSavedGuestProgress();
    setProfile(DEFAULT_GUEST_PROFILE);
    setStageProgressMap({});
  }, []);

  return {
    firebaseUser,
    profile,
    setProfile,
    stageProgressMap,
    setStageProgressMap,
    authLoading,
    authError,
    signInWithGoogle,
    signInWithClassroom,
    logout,
    authFetch,
  };
}
