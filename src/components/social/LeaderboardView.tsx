import React, { useMemo, useState } from 'react';
import { Flame, Star, Swords, Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '../../types/game.ts';
import { RobotSprite } from '../game/RobotSprite.tsx';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  currentUid: string;
  onlineCount: number;
  onlineUids: string[];
}

const GRADE_FILTERS = ['ทุกห้อง', 'ม.1', 'ม.2', 'ม.3'] as const;

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  entries,
  currentUid,
  onlineCount,
  onlineUids,
}) => {
  const [gradeFilter, setGradeFilter] = useState<(typeof GRADE_FILTERS)[number]>('ทุกห้อง');
  const onlineSet = useMemo(() => new Set(onlineUids), [onlineUids]);

  const filtered = useMemo(() => {
    if (gradeFilter === 'ทุกห้อง') return entries;
    return entries.filter((e) => e.classroom.startsWith(gradeFilter));
  }, [entries, gradeFilter]);

  const topThree = filtered.slice(0, 3);

  return (
    <div className="max-w-5xl mx-auto space-y-3.5 sm:space-y-5">
      {/* Header & Grade Filter */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="text-lg sm:text-2xl font-bold text-slate-800">
            กระดานผู้นำห้องเรียนเรียลไทม์
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
            อัปเดตคะแนนทันทีทุกครั้งที่ผ่านด่าน · ออนไลน์ขณะนี้ {onlineCount} คน
          </p>
        </div>

        <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 bg-[#F3F6FD] rounded-2xl border border-[#E2E8F5] w-full sm:w-auto">
          {GRADE_FILTERS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors text-center truncate min-h-[38px] ${
                gradeFilter === g
                  ? 'bg-white text-[#5658E5] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Top 3 Pastel Podium */}
      {topThree.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {topThree.map((entry, idx) => {
            const bgMap = ['#FFFBEB', '#F4F6FF', '#FFF4EE'];
            const borderMap = ['#FDE68A', '#C7D2FE', '#FED7AA'];
            const rankLabels = ['อันดับ 1 แชมป์ประจำห้อง', 'อันดับ 2 รองแชมป์', 'อันดับ 3 ดาวรุ่ง'];
            return (
              <div
                key={entry.uid}
                className="rounded-2xl sm:rounded-3xl border p-4 sm:p-5 flex flex-col items-center text-center gap-1.5 sm:gap-2"
                style={{
                  backgroundColor: bgMap[idx],
                  borderColor: borderMap[idx],
                }}
              >
                <span className="text-xs font-bold text-slate-600">{rankLabels[idx]}</span>
                <RobotSprite config={entry.robotConfig} size={64} />
                <div className="font-bold text-slate-800 text-sm sm:text-base truncate max-w-full">{entry.displayName}</div>
                <div className="text-xs text-slate-500">
                  {entry.classroom} · ด่าน {entry.highestStage}/100
                </div>
                <div className="font-display text-xl sm:text-2xl font-bold text-[#5658E5] tabular-nums">
                  {entry.totalScore.toLocaleString()} แต้ม
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-8 sm:p-12 text-center text-slate-400">
          <Trophy className="w-12 h-12 mx-auto text-slate-300 mb-2.5" />
          <p className="text-base font-semibold text-slate-700">ยังไม่มีคะแนนบนกระดานผู้นำ</p>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            เริ่มเล่นและพิชิตด่านเพื่อเป็นอันดับหนึ่งของห้องเรียน!
          </p>
        </div>
      ) : (
        /* Tabular Ranking Section - Mobile Responsive List + Desktop Table */
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] overflow-hidden">
          {/* Mobile View: Clean Card Rows with Zero Horizontal Scroll */}
          <div className="md:hidden divide-y divide-[#F1F5FA]">
          {filtered.map((entry, idx) => {
            const isMe = entry.uid === currentUid;
            const isOnline = onlineSet.has(entry.uid);
            return (
              <div
                key={entry.uid}
                className={`p-3.5 flex items-center justify-between gap-3 ${
                  isMe ? 'bg-[#EEF2FF]/70' : 'hover:bg-[#FAFBFD]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="font-mono-num font-bold text-slate-700 text-xs w-6 shrink-0">
                    #{idx + 1}
                  </span>
                  <RobotSprite config={entry.robotConfig} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="text-slate-800 font-semibold text-xs sm:text-sm truncate">
                      {entry.displayName} {isMe ? '(คุณ)' : ''}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {entry.classroom} · ด่าน {entry.highestStage}/100 {isOnline ? '· ออนไลน์' : ''}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-display font-bold text-[#5658E5] text-sm tabular-nums">
                    {entry.totalScore.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-amber-600 flex items-center justify-end gap-0.5">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span>{entry.totalStars}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tablet / Desktop View: Full Data Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EEF2FA] bg-[#FAFBFD] text-xs font-semibold text-slate-500">
                <th className="py-3.5 px-4">อันดับ</th>
                <th className="py-3.5 px-4">นักเรียน</th>
                <th className="py-3.5 px-4">ห้องเรียน</th>
                <th className="py-3.5 px-4 text-right">ด่านสูงสุด</th>
                <th className="py-3.5 px-4 text-right">ดาวสะสม</th>
                <th className="py-3.5 px-4 text-right">ชนะ 1v1</th>
                <th className="py-3.5 px-4 text-right">สถิติรายวัน</th>
                <th className="py-3.5 px-4 text-right">คะแนนรวม</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5FA] text-sm">
              {filtered.map((entry, idx) => {
                const isMe = entry.uid === currentUid;
                const isOnline = onlineSet.has(entry.uid);
                return (
                  <tr
                    key={entry.uid}
                    className={isMe ? 'bg-[#EEF2FF]/70 font-semibold' : 'hover:bg-[#FAFBFD]'}
                  >
                    <td className="py-3 px-4 font-mono-num font-bold text-slate-700">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <RobotSprite config={entry.robotConfig} size={38} />
                        <div>
                          <div className="text-slate-800 font-semibold">
                            {entry.displayName} {isMe ? '(คุณ)' : ''}
                          </div>
                          {isOnline && (
                            <div className="text-[11px] text-emerald-600 font-medium">
                              กำลังเรียนออนไลน์
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{entry.classroom}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-700">
                      {entry.highestStage}/100
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-amber-600">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {entry.totalStars}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-slate-700">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <Swords className="w-3.5 h-3.5 text-[#5658E5]" />
                        {entry.duelWins}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-orange-600">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <Flame className="w-3.5 h-3.5" />
                        {entry.dailyStreak} วัน
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-display font-bold text-[#5658E5] tabular-nums">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <Trophy className="w-3.5 h-3.5" />
                        {entry.totalScore.toLocaleString()}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};
