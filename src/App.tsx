import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppScreenMode,
  ChatMessage,
  GameShellState,
  HomeworkAssignment,
  HomeworkSubmission,
  LeaderboardEntry,
  RobotCosmetics,
  ShopItem,
} from './types/game.ts';
import { getDailyChallengeStage, getStage, getTodayDateKey } from './game/stages.ts';
import { soundEngine } from './game/sound.ts';
import { isAdFreePlan } from './shared/schoolPlans.ts';
import { useAuthSync } from './hooks/useAuthSync.ts';
import { useRealtimeSocket } from './hooks/useRealtimeSocket.ts';
import { useStageExecution } from './hooks/useStageExecution.ts';
import { SchoolLandingPage } from './components/marketing/SchoolLandingPage.tsx';
import { SuperAdminConsole } from './components/admin/SuperAdminConsole.tsx';
import { SchoolAuthModal } from './components/modals/SchoolAuthModal.tsx';
import { TitleScreen } from './components/game/TitleScreen.tsx';
import { GameHudBar, MobileBottomNav } from './components/game/GameHudBar.tsx';
import { PlayScreenView } from './components/game/PlayScreenView.tsx';
import { StageMapModal } from './components/modals/StageMapModal.tsx';
import { QuizGateModal } from './components/modals/QuizGateModal.tsx';
import { OutcomeModal } from './components/modals/OutcomeModal.tsx';
import { ProfileModal } from './components/modals/ProfileModal.tsx';
import { DuelArenaView } from './components/social/DuelArenaView.tsx';
import { LeaderboardView } from './components/social/LeaderboardView.tsx';
import { RobotShopView } from './components/social/RobotShopView.tsx';
import { ClassroomHubView } from './components/social/ClassroomHubView.tsx';
import { TeacherDashboardView } from './components/teacher/TeacherDashboardView.tsx';
import { EndlessSandboxView } from './components/sandbox/EndlessSandboxView.tsx';
import { TapFeedbackLayer } from './components/common/TapFeedbackLayer.tsx';
import { OfflineIndicator } from './components/common/PWAInstallButton.tsx';

function getInitialShellState(): GameShellState {
  if (typeof window === 'undefined') return 'landing';
  const params = new URLSearchParams(window.location.search);
  if (params.get('admin') === '1' || window.location.pathname === '/admin') {
    return 'super_admin';
  }
  if (params.get('autostart') === '1') {
    return 'playing';
  }
  return 'landing';
}

export default function App() {
  const {
    profile,
    setProfile,
    stageProgressMap,
    setStageProgressMap,
    authLoading,
    authError,
    sessionToken,
    signInWithGoogle,
    joinByClassroomCode,
    signInWithClassroom,
    registerTrialSchool,
    logout,
    authFetch,
  } = useAuthSync();

  const [shellState, setShellState] = useState<GameShellState>(getInitialShellState);
  const [screenMode, setScreenMode] = useState<AppScreenMode>('play');
  const [currentStageNumber, setCurrentStageNumber] = useState<number>(
    () => profile.highestStage || 1
  );
  const lastUidRef = useRef<string>(profile.uid);
  const didInitialCloudSyncRef = useRef<boolean>(Boolean(profile.isCloudSynced));

  useEffect(() => {
    const uidChanged = lastUidRef.current !== profile.uid;
    const justHydratedCloud =
      !didInitialCloudSyncRef.current && Boolean(profile.isCloudSynced);

    if (uidChanged || justHydratedCloud) {
      lastUidRef.current = profile.uid;
      didInitialCloudSyncRef.current = Boolean(profile.isCloudSynced);
      setCurrentStageNumber(profile.highestStage || 1);
      return;
    }

    if (
      profile.role !== 'teacher' &&
      currentStageNumber > (profile.highestStage || 1)
    ) {
      setCurrentStageNumber(profile.highestStage || 1);
    }
  }, [
    profile.uid,
    profile.isCloudSynced,
    profile.highestStage,
    profile.role,
    currentStageNumber,
  ]);

  const [muted, setMuted] = useState(false);

  // Modals
  const [stageMapOpen, setStageMapOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [schoolAuthOpen, setSchoolAuthOpen] = useState(false);
  const [schoolAuthInitialTab, setSchoolAuthInitialTab] = useState<'student' | 'school'>(
    'student'
  );
  const [outcomeMode, setOutcomeMode] = useState<'victory' | 'failed' | 'paused' | null>(null);
  const [quizModalOpen, setQuizModalOpen] = useState(false);

  // Active Stage & Execution State
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const activeStage = useMemo(
    () =>
      screenMode === 'daily'
        ? getDailyChallengeStage(todayKey)
        : getStage(currentStageNumber),
    [screenMode, todayKey, currentStageNumber]
  );

  const {
    program,
    setProgram,
    fn1Program,
    setFn1Program,
    isRunning,
    activeBlockId,
    robotRow,
    robotCol,
    robotDir,
    collectedCrystals,
    switchesPressed,
    doorsOpened,
    unlockedQuizGates,
    statusEvent,
    liveMessage,
    lastResult,
    resetBoardToStage,
    executeSimulation,
    handleQuizSolved,
    handleQuizFailed,
    loadTeacherSolution,
  } = useStageExecution({
    activeStage,
    profile,
    setProfile,
    stageProgressMap,
    setStageProgressMap,
    authFetch,
    setShellState,
    setOutcomeMode,
    setQuizModalOpen,
    onRollbackStage: (targetStage) => {
      setCurrentStageNumber(targetStage);
      setScreenMode('play');
    },
  });

  const mainRef = useRef<HTMLElement | null>(null);

  // Tenant-Isolated Classroom & Cloud Data (Empty when unauthenticated / demo mode!)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [assignments, setAssignments] = useState<HomeworkAssignment[]>([]);
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>([]);
  const [chatByGroup, setChatByGroup] = useState<Record<string, ChatMessage[]>>({});
  const [activeChatGroup, setActiveChatGroup] = useState('m1-group');

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = shellState;
  }, [shellState]);

  // Global keyboard shortcuts (Esc Pause, M Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'm' || e.key === 'M') {
        setMuted((prev) => {
          soundEngine.setMuted(!prev);
          return !prev;
        });
      } else if (
        (e.key === 'Escape' || e.key === 'p' || e.key === 'P') &&
        shellState === 'playing' &&
        !stageMapOpen &&
        !profileOpen &&
        !schoolAuthOpen &&
        !quizModalOpen &&
        !outcomeMode
      ) {
        setShellState('paused');
        setOutcomeMode('paused');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shellState, stageMapOpen, profileOpen, schoolAuthOpen, quizModalOpen, outcomeMode]);

  // Load strictly school-scoped bootstrap data ONLY when authenticated to a school
  const fetchSchoolBootstrapData = useCallback(async () => {
    if (!profile.isCloudSynced) {
      setLeaderboard([]);
      setAssignments([]);
      setSubmissions([]);
      setChatByGroup({});
      return;
    }
    try {
      const data = await authFetch('/api/school/bootstrap');
      if (Array.isArray(data.leaderboard)) setLeaderboard(data.leaderboard);
      if (Array.isArray(data.assignments)) setAssignments(data.assignments);
      if (Array.isArray(data.submissions)) setSubmissions(data.submissions);
      if (data.chatByGroup && typeof data.chatByGroup === 'object') {
        setChatByGroup(data.chatByGroup);
      }
    } catch (err) {
      console.error('School bootstrap error:', err);
    }
  }, [authFetch, profile.isCloudSynced]);

  useEffect(() => {
    void fetchSchoolBootstrapData();
  }, [fetchSchoolBootstrapData, profile.schoolId]);

  const handleIncomingChat = useCallback((msg: ChatMessage) => {
    setChatByGroup((prev) => {
      const list = prev[msg.groupId] ?? [];
      if (list.some((m) => String(m.id) === String(msg.id))) return prev;
      return { ...prev, [msg.groupId]: [...list, msg] };
    });
  }, []);

  const realtime = useRealtimeSocket({
    uid: profile.uid,
    displayName: profile.displayName,
    classroom: profile.classroom,
    role: profile.role,
    sessionToken,
    schoolId: profile.schoolId,
    onLeaderboardUpdated: fetchSchoolBootstrapData,
    onChatMessage: handleIncomingChat,
  });

  // Merge local profile into school leaderboard display
  const combinedLeaderboard = useMemo(() => {
    const exists = leaderboard.some((e) => e.uid === profile.uid);
    const list = exists
      ? leaderboard.map((e) =>
          e.uid === profile.uid
            ? {
                ...e,
                displayName: profile.displayName,
                classroom: profile.classroom,
                totalScore: profile.totalScore,
                highestStage: profile.highestStage,
                totalStars: profile.totalStars,
                duelWins: profile.duelWins,
                dailyStreak: profile.dailyStreak,
                robotConfig: profile.robotConfig,
              }
            : e
        )
      : profile.role === 'student' && (profile.totalScore > 0 || profile.isCloudSynced)
        ? [
            ...leaderboard,
            {
              uid: profile.uid,
              displayName: profile.displayName,
              classroom: profile.classroom,
              totalScore: profile.totalScore,
              highestStage: profile.highestStage,
              totalStars: profile.totalStars,
              duelWins: profile.duelWins,
              dailyStreak: profile.dailyStreak,
              robotConfig: profile.robotConfig,
            },
          ]
        : leaderboard;
    return [...list].sort((a, b) => b.totalScore - a.totalScore);
  }, [leaderboard, profile]);

  const handleJoinByCode = useCallback(
    async (params: { joinCode: string; username: string; password: string }) => {
      const synced = await joinByClassroomCode(params);
      if (synced.highestStage >= 1) setCurrentStageNumber(synced.highestStage);
      return synced;
    },
    [joinByClassroomCode]
  );

  const handleClassroomSignIn = useCallback(
    async (params: {
      schoolCode?: string;
      username: string;
      password: string;
      classroom: string;
      role: 'student' | 'teacher';
    }) => {
      const synced = await signInWithClassroom(params);
      if (synced.highestStage >= 1) setCurrentStageNumber(synced.highestStage);
      return synced;
    },
    [signInWithClassroom]
  );

  const handleBuyOrEquipItem = async (item: ShopItem) => {
    const owned = item.price === 0 || profile.unlockedItems.includes(item.id);
    if (!owned && profile.coins < item.price) {
      throw new Error('เหรียญดาวไม่เพียงพอ ลองผ่านด่านหรือทำชาเลนจ์รายวันเพิ่มนะ!');
    }

    const nextConfig: RobotCosmetics = { ...profile.robotConfig };
    if (item.category === 'chassis') nextConfig.chassis = item.value as RobotCosmetics['chassis'];
    if (item.category === 'hat') nextConfig.hat = item.value as RobotCosmetics['hat'];
    if (item.category === 'visor') nextConfig.visor = item.value as RobotCosmetics['visor'];

    if (profile.isCloudSynced) {
      if (!owned || item.category === 'reward') {
        const res = await authFetch('/api/shop/purchase', {
          method: 'POST',
          body: JSON.stringify({ itemId: item.id }),
        });
        if (res.profile) setProfile(res.profile);
      }
      if (item.category !== 'reward') {
        const res = await authFetch('/api/me', {
          method: 'PATCH',
          body: JSON.stringify({ robotConfig: nextConfig }),
        });
        if (res.profile) setProfile(res.profile);
      }
      return;
    }

    setProfile((prev) => ({
      ...prev,
      coins: owned && item.category !== 'reward' ? prev.coins : prev.coins - item.price,
      totalScore:
        item.id === 'reward_hint_pack' ? prev.totalScore + 100 : prev.totalScore,
      unlockedItems: prev.unlockedItems.includes(item.id)
        ? prev.unlockedItems
        : [...prev.unlockedItems, item.id],
      robotConfig: item.category === 'reward' ? prev.robotConfig : nextConfig,
    }));
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    classroom: string;
    role: 'student' | 'teacher';
  }) => {
    if (profile.isCloudSynced) {
      const res = await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      if (res.profile) setProfile(res.profile);
      return;
    }
    setProfile((prev) => ({ ...prev, ...updates }));
  };

  const handleSendChat = async (groupId: string, text: string) => {
    if (profile.isCloudSynced) {
      await authFetch(`/api/chat/${groupId}`, {
        method: 'POST',
        body: JSON.stringify({
          message: text,
        }),
      });
      return;
    }
    handleIncomingChat({
      id: `local-${Date.now()}`,
      groupId,
      senderUid: profile.uid,
      senderName: profile.displayName,
      senderRole: profile.role,
      message: text,
      createdAt: new Date().toISOString(),
    });
  };

  const handleSubmitHomework = async (payload: {
    assignmentId: number;
    stageNumber: number;
    blocksJson: string;
    blocksCount: number;
    note: string;
  }) => {
    if (profile.isCloudSynced) {
      const res = await authFetch(`/api/homework/${payload.assignmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.submission) {
        setSubmissions((prev) => [res.submission, ...prev]);
      }
      return;
    }

    const localSub: HomeworkSubmission = {
      id: Date.now(),
      assignmentId: payload.assignmentId,
      studentUid: profile.uid,
      studentName: profile.displayName,
      classroom: profile.classroom,
      stageNumber: payload.stageNumber,
      blocksJson: payload.blocksJson,
      blocksCount: payload.blocksCount,
      note: payload.note,
      status: 'submitted',
      grade: null,
      teacherFeedback: '',
      submittedAt: new Date().toISOString(),
    };
    setSubmissions((prev) => [localSub, ...prev]);
  };

  const handleCreateAssignment = async (payload: {
    title: string;
    description: string;
    classroom: string;
    targetStage: number;
    maxBlocks: number;
    dueDate: string;
  }) => {
    if (profile.isCloudSynced) {
      const res = await authFetch('/api/homework', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.assignment) setAssignments((prev) => [res.assignment, ...prev]);
      return;
    }

    const localHw: HomeworkAssignment = {
      id: Date.now(),
      ...payload,
      teacherUid: profile.uid,
      teacherName: profile.displayName,
      createdAt: new Date().toISOString(),
    };
    setAssignments((prev) => [localHw, ...prev]);
  };

  const handleGradeSubmission = async (payload: {
    submissionId: number;
    grade: number;
    teacherFeedback: string;
  }) => {
    if (profile.isCloudSynced) {
      const res = await authFetch(
        `/api/homework/submissions/${payload.submissionId}/grade`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            grade: payload.grade,
            teacherFeedback: payload.teacherFeedback,
          }),
        }
      );
      if (res.submission) {
        setSubmissions((prev) =>
          prev.map((s) => (s.id === res.submission.id ? res.submission : s))
        );
      }
      return;
    }

    setSubmissions((prev) =>
      prev.map((s) =>
        s.id === payload.submissionId
          ? {
              ...s,
              status: 'graded',
              grade: payload.grade,
              teacherFeedback: payload.teacherFeedback,
            }
          : s
      )
    );
  };

  const handleLogoutAndReset = async () => {
    await logout();
    setLeaderboard([]);
    setAssignments([]);
    setSubmissions([]);
    setChatByGroup({});
    setShellState('landing');
  };

  // Super Admin Console Shell
  if (shellState === 'super_admin') {
    return (
      <SuperAdminConsole
        onBackToLanding={() => {
          setShellState('landing');
        }}
      />
    );
  }

  // Commercial B2B School Landing Page Shell
  if (shellState === 'landing') {
    return (
      <>
        <SchoolLandingPage
          profile={profile}
          authLoading={authLoading}
          onEnterDemo={() => {
            soundEngine.playClick();
            setScreenMode('play');
            setShellState('playing');
          }}
          onOpenSchoolLogin={(initialTab = 'student') => {
            setSchoolAuthInitialTab(initialTab);
            setSchoolAuthOpen(true);
          }}
          onRegisterTrialSchool={registerTrialSchool}
          onEnterSchoolDashboard={() => {
            soundEngine.playClick();
            setScreenMode(profile.role === 'teacher' ? 'teacher' : 'play');
            setShellState('playing');
          }}
          onOpenSuperAdmin={() => {
            setShellState('super_admin');
          }}
        />
        <SchoolAuthModal
          isOpen={schoolAuthOpen}
          initialTab={schoolAuthInitialTab}
          authLoading={authLoading}
          authError={authError}
          onClose={() => setSchoolAuthOpen(false)}
          onJoinByCode={handleJoinByCode}
          onSignInSchool={handleClassroomSignIn}
          onSignInGoogle={signInWithGoogle}
          onSuccess={(loggedInProfile) => {
            setScreenMode(loggedInProfile.role === 'teacher' ? 'teacher' : 'play');
            setShellState('playing');
          }}
        />
      </>
    );
  }

  // Render Title Screen (when returning from game pause)
  if (shellState === 'title') {
    return (
      <TitleScreen
        profile={profile}
        onlineCount={realtime.onlineCount}
        authLoading={authLoading}
        authError={authError}
        onStart={(targetMode) => {
          soundEngine.playClick();
          setScreenMode(targetMode === 'teacher' ? 'teacher' : 'play');
          setShellState('playing');
        }}
        onSignInGoogle={signInWithGoogle}
        onSignInClassroom={handleClassroomSignIn}
        onSwitchRole={(role) => setProfile((prev) => ({ ...prev, role }))}
      />
    );
  }

  const handleChangeMode = (next: AppScreenMode) => {
    soundEngine.playClick();
    setScreenMode(next);
    if (next === 'classroom') realtime.joinChatGroup(activeChatGroup);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  };

  const paidSchoolAdFree = profile.isCloudSynced && isAdFreePlan(profile.planTier);

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#F7F9FF] overflow-hidden pt-safe">
      {/* Unified Perimeter Game Shell Dock */}
      <GameHudBar
        mode={screenMode}
        profile={profile}
        currentStage={currentStageNumber}
        onlineCount={realtime.onlineCount}
        muted={muted}
        onChangeMode={handleChangeMode}
        onOpenStageMap={() => setStageMapOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onToggleMute={() => {
          setMuted((prev) => {
            soundEngine.setMuted(!prev);
            return !prev;
          });
        }}
        onPause={() => {
          setShellState('paused');
          setOutcomeMode('paused');
        }}
      />

      {/* Active Workspace Viewport */}
      <main
        ref={mainRef}
        className={`flex-1 min-h-0 ${
          screenMode === 'play' || screenMode === 'daily'
            ? 'overflow-hidden p-1.5 sm:p-3 lg:p-4'
            : 'overflow-y-auto overflow-x-hidden scroll-touch p-2.5 sm:p-4 lg:p-5'
        }`}
      >
        {(screenMode === 'play' || screenMode === 'daily') && (
          <PlayScreenView
            stage={activeStage}
            robotRow={robotRow}
            robotCol={robotCol}
            robotDir={robotDir}
            robotConfig={profile.robotConfig}
            collectedCrystals={collectedCrystals}
            switchesPressed={switchesPressed}
            doorsOpened={doorsOpened}
            unlockedQuizGates={unlockedQuizGates}
            statusEvent={statusEvent}
            liveMessage={liveMessage}
            program={program}
            fn1Program={fn1Program}
            isRunning={isRunning}
            activeBlockId={activeBlockId}
            onChangeProgram={setProgram}
            onChangeFn1Program={setFn1Program}
            onRun={() => executeSimulation(unlockedQuizGates)}
            onReset={() => resetBoardToStage(activeStage, false)}
            isTeacher={profile.role === 'teacher'}
            isAdFree={paidSchoolAdFree}
            onLoadTeacherSolution={() =>
              loadTeacherSolution(activeStage.isDaily ? 'daily' : activeStage.stageNumber)
            }
          />
        )}

        {screenMode === 'sandbox' && (
          <EndlessSandboxView
            robotConfig={profile.robotConfig}
            isTeacher={profile.role === 'teacher'}
          />
        )}

        {screenMode === 'duel' && (
          <DuelArenaView
            profile={profile}
            openDuels={realtime.openDuels}
            activeRoom={realtime.activeDuelRoom}
            duelError={realtime.duelError}
            onCreateRoom={() => realtime.createDuelRoom(profile.robotConfig)}
            onJoinRoom={(code) => realtime.joinDuelRoom(code, profile.robotConfig)}
            onAnswerRoom={(code, optIdx) => realtime.submitDuelAnswer(code, optIdx)}
            onLeaveRoom={realtime.leaveDuelRoom}
            onPracticeWin={() =>
              setProfile((prev) => ({
                ...prev,
                totalScore: prev.totalScore + 80,
                coins: prev.coins + 30,
                duelWins: prev.duelWins + 1,
              }))
            }
          />
        )}

        {screenMode === 'leaderboard' && (
          <LeaderboardView
            entries={combinedLeaderboard}
            currentUid={profile.uid}
            onlineCount={realtime.onlineCount}
            onlineUids={realtime.onlineUids}
          />
        )}

        {screenMode === 'shop' && (
          <RobotShopView profile={profile} onBuyOrEquip={handleBuyOrEquipItem} />
        )}

        {screenMode === 'classroom' && (
          <ClassroomHubView
            profile={profile}
            assignments={assignments}
            submissions={submissions}
            chatByGroup={chatByGroup}
            currentStage={currentStageNumber}
            currentProgram={program}
            activeGroup={activeChatGroup}
            onSelectGroup={(g) => {
              setActiveChatGroup(g);
              realtime.joinChatGroup(g);
            }}
            onSendMessage={handleSendChat}
            onSubmitHomework={handleSubmitHomework}
            onJumpToStage={(stageNum) => {
              setCurrentStageNumber(stageNum);
              setScreenMode('play');
            }}
          />
        )}

        {screenMode === 'teacher' && (
          <TeacherDashboardView
            profile={profile}
            authFetch={authFetch}
            students={combinedLeaderboard}
            assignments={assignments}
            submissions={submissions}
            onlineCount={realtime.onlineCount}
            onCreateAssignment={handleCreateAssignment}
            onGradeSubmission={handleGradeSubmission}
            onLoadStageSolution={(target) => {
              loadTeacherSolution(target);
              if (target === 'daily') {
                setScreenMode('daily');
              } else {
                setCurrentStageNumber(target);
                setScreenMode('play');
              }
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <MobileBottomNav mode={screenMode} onChangeMode={handleChangeMode} />

      {/* Portal-Rendered Modals */}
      <StageMapModal
        isOpen={stageMapOpen}
        onClose={() => setStageMapOpen(false)}
        currentStage={currentStageNumber}
        highestStage={profile.highestStage}
        isTeacher={profile.role === 'teacher'}
        progressMap={stageProgressMap}
        onSelectStage={(stageNum) => {
          setCurrentStageNumber(stageNum);
          setScreenMode('play');
        }}
      />

      <QuizGateModal
        isOpen={quizModalOpen}
        question={activeStage.quizQuestion ?? null}
        stageNumber={activeStage.stageNumber}
        isDaily={activeStage.isDaily}
        onClose={() => setQuizModalOpen(false)}
        onSolved={handleQuizSolved}
        onFailed={handleQuizFailed}
      />

      <OutcomeModal
        mode={outcomeMode}
        stageNumber={activeStage.stageNumber}
        isDaily={activeStage.isDaily}
        result={lastResult}
        onClose={() => {
          setOutcomeMode(null);
          setShellState('playing');
        }}
        onRetry={() => resetBoardToStage(activeStage, false)}
        onNextStage={() => {
          setCurrentStageNumber((s) => Math.min(100, s + 1));
          setScreenMode('play');
        }}
        onGoTitle={() => {
          setOutcomeMode(null);
          setShellState('landing');
        }}
        onOpenHomeworkSubmit={() => {
          setOutcomeMode(null);
          setShellState('playing');
          setScreenMode('classroom');
        }}
      />

      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={profile}
        authLoading={authLoading}
        authError={authError}
        onSaveProfile={handleSaveProfile}
        onOpenSchoolLogin={() => {
          setSchoolAuthInitialTab('student');
          setSchoolAuthOpen(true);
        }}
        onGoLanding={() => setShellState('landing')}
        onLogout={handleLogoutAndReset}
      />

      <SchoolAuthModal
        isOpen={schoolAuthOpen}
        initialTab={schoolAuthInitialTab}
        authLoading={authLoading}
        authError={authError}
        onClose={() => setSchoolAuthOpen(false)}
        onJoinByCode={handleJoinByCode}
        onSignInSchool={handleClassroomSignIn}
        onSignInGoogle={signInWithGoogle}
        onSuccess={(loggedInProfile) => {
          setScreenMode(loggedInProfile.role === 'teacher' ? 'teacher' : 'play');
          setShellState('playing');
        }}
      />

      <TapFeedbackLayer />
      <OfflineIndicator />
    </div>
  );
}
