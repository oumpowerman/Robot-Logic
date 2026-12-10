import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { DuelRoomState, RobotCosmetics } from '../types/game.ts';
import { getDuelQuestions } from '../game/quizzes.ts';
import {
  recordDuelWin,
  resolveUserSchoolContext,
  saveGroupChatMessage,
} from '../db/repository.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyClassroomSessionToken } from '../middleware/auth.ts';

interface ClientSession {
  ws: WebSocket;
  uid: string;
  schoolId: number | null;
  displayName: string;
  classroom: string;
  role: 'student' | 'teacher';
  chatGroup: string;
  duelRoomCode: string | null;
}

const DEFAULT_ROBOT: RobotCosmetics = {
  chassis: 'mint',
  hat: 'none',
  visor: 'happy',
  trail: 'spark',
};

export class RealtimeHub {
  private wss: WebSocketServer;
  private clients = new Map<WebSocket, ClientSession>();
  private duelRooms = new Map<string, DuelRoomState>();
  private presenceTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private leaderboardTimers = new Map<number, ReturnType<typeof setTimeout>>();

  constructor(server: HttpServer) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.wss.on('connection', (ws) => this.handleConnection(ws));

    const pingInterval = setInterval(() => {
      for (const ws of this.clients.keys()) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.ping();
        }
      }
    }, 25000);
    pingInterval.unref?.();
  }

  public getOnlineCount(schoolId?: number | null): number {
    if (typeof schoolId === 'number') {
      let n = 0;
      for (const c of this.clients.values()) {
        if (c.schoolId === schoolId) n += 1;
      }
      return Math.max(1, n);
    }
    return this.clients.size;
  }

  public getOpenDuelRooms(schoolId?: number | null): Array<{
    roomCode: string;
    hostName: string;
    classroom: string;
    playerCount: number;
    status: DuelRoomState['status'];
  }> {
    return Array.from(this.duelRooms.values())
      .filter((r) => {
        if (r.status === 'finished') return false;
        if (typeof schoolId === 'number') {
          return r.schoolId === schoolId;
        }
        return r.schoolId === undefined;
      })
      .map((r) => ({
        roomCode: r.roomCode,
        hostName: r.players[0]?.displayName ?? 'นักเรียน',
        classroom: r.players[0]?.classroom ?? 'ม.1/1',
        playerCount: r.players.length,
        status: r.status,
      }));
  }

  public broadcastLeaderboardUpdated(schoolId?: number | null) {
    if (typeof schoolId !== 'number') return;
    if (this.leaderboardTimers.has(schoolId)) return;
    const timer = setTimeout(() => {
      this.leaderboardTimers.delete(schoolId);
      this.broadcastToSchool(schoolId, {
        type: 'leaderboard:updated',
        timestamp: Date.now(),
      });
    }, 180);
    this.leaderboardTimers.set(schoolId, timer);
  }

  public broadcastChatMessage(schoolId: number | null, groupId: string, msg: unknown) {
    const raw = JSON.stringify({ type: 'chat:message', message: msg });
    for (const session of this.clients.values()) {
      if (
        session.ws.readyState === WebSocket.OPEN &&
        session.schoolId === schoolId &&
        session.chatGroup === groupId
      ) {
        session.ws.send(raw);
      }
    }
  }

  private broadcastToSchool(schoolId: number | null, payload: unknown) {
    const raw = JSON.stringify(payload);
    for (const session of this.clients.values()) {
      if (session.ws.readyState === WebSocket.OPEN && session.schoolId === schoolId) {
        session.ws.send(raw);
      }
    }
  }

  private broadcastPresence(schoolId: number | null) {
    const bucketKey = schoolId === null ? 'guest' : String(schoolId);
    if (this.presenceTimers.has(bucketKey)) return;
    const timer = setTimeout(() => {
      this.presenceTimers.delete(bucketKey);
      const matching = Array.from(this.clients.values()).filter(
        (c) => c.schoolId === schoolId
      );
      const onlineUids = schoolId === null ? [] : matching.map((c) => c.uid);
      this.broadcastToSchool(schoolId, {
        type: 'presence:update',
        onlineCount: Math.max(1, matching.length),
        onlineUids,
        openDuels: schoolId === null ? [] : this.getOpenDuelRooms(schoolId),
      });
    }, 120);
    this.presenceTimers.set(bucketKey, timer);
  }

  private broadcastDuelRoom(room: DuelRoomState) {
    const payload = JSON.stringify({ type: 'duel:state', room });
    for (const session of this.clients.values()) {
      if (
        session.ws.readyState === WebSocket.OPEN &&
        session.duelRoomCode === room.roomCode &&
        session.schoolId === (room.schoolId ?? null)
      ) {
        session.ws.send(payload);
      }
    }
    this.broadcastPresence(room.schoolId ?? null);
  }

  private handleConnection(ws: WebSocket) {
    const session: ClientSession = {
      ws,
      uid: `guest-${Math.random().toString(36).slice(2, 8)}`,
      schoolId: null,
      displayName: 'ผู้เยี่ยมชม',
      classroom: 'โหมดสาธิต',
      role: 'student',
      chatGroup: 'm1-group',
      duelRoomCode: null,
    };
    this.clients.set(ws, session);

    ws.on('message', async (raw) => {
      try {
        const data = JSON.parse(raw.toString()) as Record<string, unknown>;
        await this.handleEvent(session, data);
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      const prevSchoolId = session.schoolId;
      if (session.duelRoomCode) {
        const room = this.duelRooms.get(session.duelRoomCode);
        if (room && room.status === 'waiting') {
          this.duelRooms.delete(session.duelRoomCode);
        }
      }
      this.clients.delete(ws);
      this.broadcastPresence(prevSchoolId);
    });
  }

  private async handleEvent(session: ClientSession, data: Record<string, unknown>) {
    const type = String(data.type ?? '');

    if (type === 'presence:identify') {
      const prevSchoolId = session.schoolId;
      let verifiedUid: string | null = null;

      if (typeof data.token === 'string' && data.token.trim().length > 0) {
        const rawToken = data.token.trim();
        if (rawToken.startsWith('cls.')) {
          const verified = verifyClassroomSessionToken(rawToken);
          if (verified) verifiedUid = verified.uid;
        } else {
          try {
            const decoded = await adminAuth.verifyIdToken(rawToken);
            verifiedUid = decoded.uid;
          } catch {
            verifiedUid = null;
          }
        }
      }

      if (verifiedUid) {
        const ctx = await resolveUserSchoolContext(verifiedUid);
        if (ctx && ctx.schoolRow.status === 'active') {
          session.uid = ctx.userRow.uid;
          session.schoolId = ctx.schoolRow.id;
          session.displayName = ctx.userRow.displayName;
          session.classroom = ctx.userRow.classroom;
          session.role = ctx.userRow.role === 'teacher' ? 'teacher' : 'student';
        } else {
          session.schoolId = null;
        }
      } else {
        session.schoolId = null;
        if (typeof data.displayName === 'string') {
          session.displayName = data.displayName.slice(0, 60);
        }
      }

      if (prevSchoolId !== session.schoolId) {
        this.broadcastPresence(prevSchoolId);
      }
      this.broadcastPresence(session.schoolId);
      return;
    }

    if (type === 'chat:join') {
      if (typeof data.groupId === 'string') {
        session.chatGroup = data.groupId.slice(0, 40);
      }
      return;
    }

    if (type === 'chat:send') {
      // Only authenticated school members may broadcast persisted group chat
      if (session.schoolId === null || session.uid.startsWith('guest-')) {
        return;
      }
      const groupId = String(data.groupId ?? session.chatGroup).slice(0, 40);
      const text = String(data.message ?? '').trim().slice(0, 400);
      if (!text) return;

      try {
        const saved = await saveGroupChatMessage({
          schoolId: session.schoolId,
          groupId,
          senderUid: session.uid,
          senderName: session.displayName,
          senderRole: session.role,
          message: text,
        });
        this.broadcastChatMessage(session.schoolId, groupId, saved);
      } catch (err) {
        console.error('WS chat persist error:', err);
      }
      return;
    }

    if (type === 'duel:create') {
      if (session.schoolId === null) {
        session.ws.send(
          JSON.stringify({
            type: 'duel:error',
            error: 'กรุณาเข้าสู่ระบบโรงเรียนด้วยรหัสห้องเรียนก่อนสร้างห้องประลอง 1v1',
          })
        );
        return;
      }
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      const robotConfig = (data.robotConfig as RobotCosmetics) ?? DEFAULT_ROBOT;
      const room: DuelRoomState = {
        roomCode: code,
        schoolId: session.schoolId,
        status: 'waiting',
        players: [
          {
            uid: session.uid,
            displayName: session.displayName,
            classroom: session.classroom,
            score: 0,
            roundIndex: 0,
            answeredCurrent: false,
            robotConfig,
          },
        ],
        currentRound: 0,
        totalRounds: 5,
        questions: getDuelQuestions(Date.now(), 5),
        winnerUid: null,
        createdAt: Date.now(),
      };
      this.duelRooms.set(code, room);
      session.duelRoomCode = code;
      this.broadcastDuelRoom(room);
      return;
    }

    if (type === 'duel:join') {
      if (session.schoolId === null) {
        session.ws.send(
          JSON.stringify({
            type: 'duel:error',
            error: 'กรุณาเข้าสู่ระบบโรงเรียนก่อนเข้าร่วมห้องประลอง',
          })
        );
        return;
      }
      const code = String(data.roomCode ?? '').trim().toUpperCase();
      const room = this.duelRooms.get(code);
      if (!room || room.schoolId !== session.schoolId) {
        session.ws.send(
          JSON.stringify({
            type: 'duel:error',
            error: 'ไม่พบรหัสห้องประลองนี้ในโรงเรียนของคุณ',
          })
        );
        return;
      }
      if (room.players.length >= 2 && !room.players.some((p) => p.uid === session.uid)) {
        session.ws.send(
          JSON.stringify({ type: 'duel:error', error: 'ห้องประลองนี้มีผู้เล่นครบ 2 คนแล้ว' })
        );
        return;
      }
      session.duelRoomCode = code;
      if (!room.players.some((p) => p.uid === session.uid)) {
        const robotConfig = (data.robotConfig as RobotCosmetics) ?? DEFAULT_ROBOT;
        room.players.push({
          uid: session.uid,
          displayName: session.displayName,
          classroom: session.classroom,
          score: 0,
          roundIndex: 0,
          answeredCurrent: false,
          robotConfig,
        });
      }
      if (room.players.length === 2 && room.status === 'waiting') {
        room.status = 'active';
      }
      this.broadcastDuelRoom(room);
      return;
    }

    if (type === 'duel:answer') {
      const code = String(data.roomCode ?? session.duelRoomCode ?? '').toUpperCase();
      const room = this.duelRooms.get(code);
      if (!room || room.status !== 'active' || room.schoolId !== session.schoolId) return;

      const player = room.players.find((p) => p.uid === session.uid);
      if (!player || player.answeredCurrent) return;

      const question = room.questions[room.currentRound];
      const optionIndex = Number(data.optionIndex);
      const isCorrect = question && optionIndex === question.correctIndex;

      player.answeredCurrent = true;
      if (isCorrect) {
        const speedBonus = room.players.every((p) => !p.answeredCurrent || p.uid === player.uid)
          ? 30
          : 15;
        player.score += 100 + speedBonus;
      }

      if (room.players.every((p) => p.answeredCurrent)) {
        if (room.currentRound + 1 >= room.totalRounds) {
          room.status = 'finished';
          const sorted = [...room.players].sort((a, b) => b.score - a.score);
          room.winnerUid =
            sorted.length >= 2 && sorted[0].score === sorted[1].score
              ? null
              : sorted[0]?.uid ?? null;
          if (room.winnerUid && !room.winnerUid.startsWith('guest-')) {
            await recordDuelWin(room.winnerUid);
            this.broadcastLeaderboardUpdated(room.schoolId);
          }
        } else {
          room.currentRound += 1;
          for (const p of room.players) {
            p.answeredCurrent = false;
            p.roundIndex = room.currentRound;
          }
        }
      }

      this.broadcastDuelRoom(room);
    }
  }
}
