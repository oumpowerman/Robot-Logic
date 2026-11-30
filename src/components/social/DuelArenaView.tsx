import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Swords, Users, PlusCircle, LogIn, Bot, Trophy, CheckCircle2, XCircle } from 'lucide-react';
import type { DuelRoomState, QuizQuestion, UserProfile } from '../../types/game.ts';
import type { OpenDuelSummary } from '../../hooks/useRealtimeSocket.ts';
import { getDuelQuestions } from '../../game/quizzes.ts';
import { RobotSprite } from '../game/RobotSprite.tsx';
import { soundEngine } from '../../game/sound.ts';

interface DuelArenaViewProps {
  profile: UserProfile;
  openDuels: OpenDuelSummary[];
  activeRoom: DuelRoomState | null;
  duelError: string | null;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onAnswerRoom: (code: string, optionIndex: number) => void;
  onLeaveRoom: () => void;
  onPracticeWin: (score: number) => void;
}

export const DuelArenaView: React.FC<DuelArenaViewProps> = ({
  profile,
  openDuels,
  activeRoom,
  duelError,
  onCreateRoom,
  onJoinRoom,
  onAnswerRoom,
  onLeaveRoom,
  onPracticeWin,
}) => {
  const [joinCode, setJoinCode] = useState('');

  // Solo Practice Match state (when testing or warming up before a live friend joins)
  const [practiceActive, setPracticeActive] = useState(false);
  const [practiceQuestions, setPracticeQuestions] = useState<QuizQuestion[]>([]);
  const [practiceRound, setPracticeRound] = useState(0);
  const [myScore, setMyScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [practiceFinished, setPracticeFinished] = useState(false);

  const startPractice = () => {
    soundEngine.playClick();
    setPracticeQuestions(getDuelQuestions(Date.now(), 5));
    setPracticeRound(0);
    setMyScore(0);
    setBotScore(0);
    setLastFeedback(null);
    setPracticeFinished(false);
    setPracticeActive(true);
  };

  const answerPractice = (optionIndex: number) => {
    const q = practiceQuestions[practiceRound];
    if (!q || lastFeedback) return;
    const isCorrect = optionIndex === q.correctIndex;
    const nextMyScore = myScore + (isCorrect ? 120 : 0);
    const botGotRight = (practiceRound + q.id.length) % 3 !== 0;
    const nextBotScore = botScore + (botGotRight ? 100 : 0);

    if (isCorrect) soundEngine.playCollect();
    else soundEngine.playBump();

    setMyScore(nextMyScore);
    setBotScore(nextBotScore);
    setLastFeedback({
      correct: isCorrect,
      text: isCorrect ? `ถูกต้อง! +120 แต้ม · ${q.explanation}` : `เฉลย: ${q.explanation}`,
    });

    window.setTimeout(() => {
      setLastFeedback(null);
      if (practiceRound + 1 >= practiceQuestions.length) {
        setPracticeFinished(true);
        if (nextMyScore >= nextBotScore) {
          soundEngine.playVictory();
          onPracticeWin(nextMyScore);
        }
      } else {
        setPracticeRound((r) => r + 1);
      }
    }, 1100);
  };

  // Active Live WebSocket 1v1 Room View
  if (activeRoom) {
    const me = activeRoom.players.find((p) => p.uid === profile.uid);
    const currentQ = activeRoom.questions[activeRoom.currentRound];

    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-white rounded-3xl border border-[#E2E8F5] p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">
              ห้องกิจกรรมประลอง 1v1 เรียลไทม์ · รหัสห้อง
            </div>
            <div className="font-mono-num text-2xl font-bold text-[#5658E5] tracking-wider">
              {activeRoom.roomCode}
            </div>
          </div>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="px-4 py-2.5 rounded-xl bg-[#F1F5FD] hover:bg-[#E4ECFA] text-slate-700 text-sm font-semibold min-h-[44px]"
          >
            ออกจากห้องประลอง
          </button>
        </div>

        {/* Players Comparison Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {activeRoom.players.map((p) => (
            <div
              key={p.uid}
              className="bg-white rounded-3xl border border-[#E2E8F5] p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <RobotSprite config={p.robotConfig} size={56} />
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 truncate">{p.displayName}</div>
                  <div className="text-xs text-slate-500">
                    {p.classroom} · {p.answeredCurrent ? 'ตอบแล้ว' : 'กำลังคิดคำตอบ'}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-display text-2xl font-bold text-[#5658E5] tabular-nums">
                  {p.score}
                </div>
                <div className="text-xs text-slate-500">คะแนน</div>
              </div>
            </div>
          ))}
          {activeRoom.players.length < 2 && (
            <div className="bg-[#FAFBFD] rounded-3xl border-2 border-dashed border-[#D6E0F2] p-4 flex items-center justify-center text-sm text-slate-500 text-center">
              กำลังรอเพื่อนกรอกรหัส <strong className="mx-1 font-mono-num text-[#5658E5]">{activeRoom.roomCode}</strong> เพื่อเริ่มประลอง...
            </div>
          )}
        </div>

        {activeRoom.status === 'active' && currentQ && (
          <div className="bg-white rounded-3xl border border-[#E2E8F5] p-6 space-y-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>หัวข้อ: {currentQ.topic} ({currentQ.gradeLevel})</span>
              <span className="font-mono-num">
                ข้อที่ {activeRoom.currentRound + 1} / {activeRoom.totalRounds}
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-800 leading-relaxed">
              {currentQ.question}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQ.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={me?.answeredCurrent}
                  onClick={() => {
                    soundEngine.playClick();
                    onAnswerRoom(activeRoom.roomCode, idx);
                  }}
                  className="text-left px-4 py-3.5 rounded-2xl border border-[#E2E8F5] bg-[#FAFBFD] hover:bg-[#EEF2FF] hover:border-[#8B93F2] disabled:opacity-60 text-sm font-medium text-slate-800 transition-colors min-h-[52px]"
                >
                  <strong className="mr-2 font-mono-num text-[#5658E5]">
                    {['ก.', 'ข.', 'ค.', 'ง.'][idx]}
                  </strong>
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeRoom.status === 'finished' && (
          <div className="bg-[#FFFDF4] rounded-3xl border border-[#FDE68A] p-6 text-center space-y-3">
            <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
            <h3 className="text-xl font-bold text-slate-800">
              {activeRoom.winnerUid === profile.uid
                ? 'คุณคือผู้ชนะในการประลอง 1v1! (+120 แต้ม, +45 เหรียญ)'
                : activeRoom.winnerUid === null
                  ? 'เสมอกันอย่างสูสี!'
                  : 'จบการประลองแล้ว ฝึกฝนและท้าแข่งใหม่ได้เสมอ!'}
            </h3>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="px-6 py-3 rounded-2xl bg-[#5658E5] text-white font-bold text-sm min-h-[44px]"
            >
              กลับสู่ล็อบบี้ห้องประลอง
            </button>
          </div>
        )}
      </div>
    );
  }

  // Solo Practice Match View
  if (practiceActive) {
    const q = practiceQuestions[practiceRound];
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-white rounded-3xl border border-[#E2E8F5] p-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-800">สนามซ้อมประลอง 1v1 (กับหุ่นยนต์คู่ซ้อม)</h2>
            <p className="text-xs text-slate-500">ตอบคำถามวิทยาการคำนวณ ม.1–ม.5 ให้ไวและแม่นยำกว่าคู่แข่ง</p>
          </div>
          <button
            type="button"
            onClick={() => setPracticeActive(false)}
            className="px-4 py-2 rounded-xl bg-[#F1F5FD] text-slate-700 text-sm font-semibold min-h-[44px]"
          >
            กลับล็อบบี้
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div className="bg-[#EEF2FF] rounded-2xl sm:rounded-3xl border border-[#C7D2FE] p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <RobotSprite config={profile.robotConfig} size={46} />
              <div className="min-w-0">
                <div className="font-bold text-slate-800 text-sm sm:text-base truncate">{profile.displayName}</div>
                <div className="text-xs text-slate-500">คุณ</div>
              </div>
            </div>
            <div className="font-display text-2xl font-bold text-[#5658E5] tabular-nums shrink-0">{myScore}</div>
          </div>

          <div className="bg-[#FFF1F5] rounded-2xl sm:rounded-3xl border border-[#FBCFE8] p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <RobotSprite
                config={{ chassis: 'rose', hat: 'headphones', visor: 'cyber', trail: 'spark' }}
                size={46}
              />
              <div className="min-w-0">
                <div className="font-bold text-slate-800 text-sm sm:text-base truncate">RoboBot คู่ซ้อม</div>
                <div className="text-xs text-slate-500">คู่แข่งฝึกซ้อม</div>
              </div>
            </div>
            <div className="font-display text-2xl font-bold text-[#E11D48] tabular-nums shrink-0">{botScore}</div>
          </div>
        </div>

        {practiceFinished ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl border border-[#E2E8F5] p-6 text-center space-y-4"
          >
            <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
            <h3 className="text-xl font-bold text-slate-800">
              {myScore >= botScore
                ? 'เยี่ยมมาก! คุณเอาชนะคู่ซ้อมได้สำเร็จ (+80 แต้ม, +30 เหรียญ)'
                : 'สู้ได้ดีมาก! ลองฝึกอีกนิดเพื่อคว้าชัยชนะ'}
            </h3>
            <p className="text-sm text-slate-600 font-mono-num">
              คะแนนของคุณ {myScore} · คะแนนคู่ซ้อม {botScore}
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={startPractice}
                className="px-6 py-3 rounded-2xl bg-[#5658E5] text-white font-bold text-sm min-h-[44px]"
              >
                ซ้อมแข่งอีกรอบ
              </button>
              <button
                type="button"
                onClick={() => setPracticeActive(false)}
                className="px-5 py-3 rounded-2xl bg-[#F1F5FD] text-slate-700 font-semibold text-sm min-h-[44px]"
              >
                กลับล็อบบี้
              </button>
            </div>
          </motion.div>
        ) : (
          q && (
            <div className="bg-white rounded-3xl border border-[#E2E8F5] p-6 space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>{q.topic} · {q.gradeLevel}</span>
                <span className="font-mono-num">ข้อที่ {practiceRound + 1} / 5</span>
              </div>
              <h3 className="text-lg font-bold text-slate-800 leading-relaxed">{q.question}</h3>

              {lastFeedback && (
                <div
                  className={`p-3.5 rounded-2xl border text-sm font-medium flex items-center gap-2 ${
                    lastFeedback.correct
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                      : 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
                  }`}
                >
                  {lastFeedback.correct ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0" />
                  )}
                  <span>{lastFeedback.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {q.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(lastFeedback)}
                    onClick={() => answerPractice(idx)}
                    className="text-left px-4 py-3.5 rounded-2xl border border-[#E2E8F5] bg-[#FAFBFD] hover:bg-[#EEF2FF] hover:border-[#8B93F2] disabled:opacity-60 text-sm font-medium text-slate-800 transition-colors min-h-[52px]"
                  >
                    <strong className="mr-2 font-mono-num text-[#5658E5]">
                      {['ก.', 'ข.', 'ค.', 'ง.'][idx]}
                    </strong>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )
        )}
      </div>
    );
  }

  // Lobby View
  return (
    <div className="max-w-5xl mx-auto space-y-3.5 sm:space-y-5">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-center">
        <div className="lg:col-span-2 space-y-2">
          <div className="text-xs font-semibold text-[#5658E5]">
            ห้องกิจกรรมประลองความรู้เรียลไทม์ (รองรับห้องเรียนพร้อมกัน 50+ คน)
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800">
            โหมดประลองตรรกะตัวต่อตัว (1v1 Duel)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            สร้างห้องแล้วแชร์รหัส 6 หลักให้เพื่อนร่วมห้องเข้ามาดวลคำถามวิทยาการคำนวณ 5 ข้อแบบสดๆ
            หรือกดซ้อมประลองกับคู่ซ้อมเพื่อเก็บแต้มสะสมได้ทันที
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onCreateRoom();
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#5658E5] hover:bg-[#4648CC] text-white font-bold text-sm min-h-[48px]"
            >
              <PlusCircle className="w-4 h-4" />
              สร้างห้องประลอง 1v1
            </button>
            <button
              type="button"
              onClick={startPractice}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0] font-bold text-sm min-h-[48px]"
            >
              <Bot className="w-4 h-4" />
              ซ้อมประลองทันที (5 ข้อ)
            </button>
          </div>
        </div>

        <div className="bg-[#F8FAFF] rounded-2xl border border-[#E2E8F5] p-3.5 sm:p-4 space-y-3">
          <label htmlFor="duel-room-code" className="block text-xs font-bold text-slate-700">
            เข้าร่วมด้วยรหัสห้องเพื่อน
          </label>
          <div className="flex gap-2">
            <input
              id="duel-room-code"
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="เช่น AB12CD"
              maxLength={8}
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-[#D6E0F2] text-sm font-mono-num uppercase focus:outline-none focus:ring-2 focus:ring-[#5658E5]"
            />
            <button
              type="button"
              onClick={() => joinCode.trim() && onJoinRoom(joinCode.trim())}
              disabled={!joinCode.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#5658E5] text-white text-sm font-bold disabled:opacity-45 min-h-[44px] shrink-0"
            >
              <LogIn className="w-4 h-4" />
              เข้าห้อง
            </button>
          </div>
          {duelError && (
            <p className="text-xs font-medium text-rose-600">{duelError}</p>
          )}
        </div>
      </div>

      {/* Live Open Rooms Lobby */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Swords className="w-5 h-5 text-[#5658E5]" />
            ห้องประลองที่เปิดรออยู่ในขณะนี้
          </h3>
          <span className="text-xs text-slate-500 font-mono-num">
            {openDuels.length} ห้องกำลังเปิด
          </span>
        </div>

        {openDuels.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 bg-[#FAFBFD] rounded-2xl border border-dashed border-[#DCE4F5]">
            ยังไม่มีห้องที่เปิดรออยู่ กดปุ่ม &ldquo;สร้างห้องประลอง 1v1&rdquo; เพื่อเป็นหัวหน้าห้องคนแรกได้เลย
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {openDuels.map((room) => (
              <div
                key={room.roomCode}
                className="p-4 rounded-2xl border border-[#E2E8F5] bg-[#FAFBFD] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono-num font-bold text-[#5658E5]">{room.roomCode}</div>
                  <div className="text-sm font-semibold text-slate-800 truncate">{room.hostName}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {room.classroom} · {room.playerCount}/2 คน
                  </div>
                </div>
                <button
                  type="button"
                  disabled={room.playerCount >= 2}
                  onClick={() => onJoinRoom(room.roomCode)}
                  className="px-3.5 py-2 rounded-xl bg-[#5658E5] text-white text-xs font-bold disabled:opacity-45 min-h-[40px]"
                >
                  {room.playerCount >= 2 ? 'กำลังแข่ง' : 'ท้าดวล'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
