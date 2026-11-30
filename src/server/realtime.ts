import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { DuelRoomState, RobotCosmetics } from '../types/game.ts';
import { getDuelQuestions } from '../game/quizzes.ts';
import { recordDuelWin, saveGroupChatMessage } from '../db/repository.ts';

interface ClientSession {
  ws: WebSocket;
  uid: string;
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
  private presenceTimer: ReturnType<typeof setTimeout> | null = null;
  private leaderboardTimer: ReturnType<typeof setTimeout> | null = null;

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

  public getOnlineCount(): number {
    return this.clients.size;
  }

  public getOpenDuelRooms(): Array<{
    roomCode: string;
    hostName: string;
    classroom: string;
    playerCount: number;
    status: DuelRoomState['status'];
  }> {
    return Array.from(this.duelRooms.values())
      .filter((r) => r.status !== 'finished')
      .map((r) => ({
        roomCode: r.roomCode,
        hostName: r.players[0]?.displayName ?? 'นักเรียน',
        classroom: r.players[0]?.classroom ?? 'ม.1/1',
        playerCount: r.players.length,
        status: r.status,
      }));
  }

  public broadcastLeaderboardUpdated() {
    if (this.leaderboardTimer) return;
    this.leaderboardTimer = setTimeout(() => {
      this.leaderboardTimer = null;
      this.broadcastAll({ type: 'leaderboard:updated', timestamp: Date.now() });
    }, 180);
  }

  public broadcastChatMessage(groupId: string, msg: unknown) {
    const raw = JSON.stringify({ type: 'chat:message', message: msg });
    for (const session of this.clients.values()) {
      if (session.ws.readyState === WebSocket.OPEN && session.chatGroup === groupId) {
        session.ws.send(raw);
      }
    }
  }

  private broadcastAll(payload: unknown) {
    const raw = JSON.stringify(payload);
    for (const session of this.clients.values()) {
      if (session.ws.readyState === WebSocket.OPEN) {
        session.ws.send(raw);
      }
    }
  }

  private broadcastPresence() {
    if (this.presenceTimer) return;
    this.presenceTimer = setTimeout(() => {
      this.presenceTimer = null;
      const onlineUids = Array.from(this.clients.values()).map((c) => c.uid);
      this.broadcastAll({
        type: 'presence:update',
        onlineCount: this.clients.size,
        onlineUids,
        openDuels: this.getOpenDuelRooms(),
      });
    }, 120);
  }

  private broadcastDuelRoom(room: DuelRoomState) {
    const payload = JSON.stringify({ type: 'duel:state', room });
    for (const session of this.clients.values()) {
      if (
        session.ws.readyState === WebSocket.OPEN &&
        session.duelRoomCode === room.roomCode
      ) {
        session.ws.send(payload);
      }
    }
    this.broadcastPresence();
  }

  private handleConnection(ws: WebSocket) {
    const session: ClientSession = {
      ws,
      uid: `guest-${Math.random().toString(36).slice(2, 8)}`,
      displayName: 'นักเรียนใหม่',
      classroom: 'ม.1/1',
      role: 'student',
      chatGroup: 'm1-group',
      duelRoomCode: null,
    };
    this.clients.set(ws, session);
    this.broadcastPresence();

    ws.on('message', async (raw) => {
      try {
        const data = JSON.parse(raw.toString()) as Record<string, unknown>;
        await this.handleEvent(session, data);
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      if (session.duelRoomCode) {
        const room = this.duelRooms.get(session.duelRoomCode);
        if (room && room.status === 'waiting') {
          this.duelRooms.delete(session.duelRoomCode);
        }
      }
      this.clients.delete(ws);
      this.broadcastPresence();
    });
  }

  private async handleEvent(session: ClientSession, data: Record<string, unknown>) {
    const type = String(data.type ?? '');

    if (type === 'presence:identify') {
      if (typeof data.uid === 'string') session.uid = data.uid.slice(0, 80);
      if (typeof data.displayName === 'string') {
        session.displayName = data.displayName.slice(0, 60);
      }
      if (typeof data.classroom === 'string') session.classroom = data.classroom.slice(0, 20);
      if (data.role === 'teacher' || data.role === 'student') session.role = data.role;
      this.broadcastPresence();
      return;
    }

    if (type === 'chat:join') {
      if (typeof data.groupId === 'string') {
        session.chatGroup = data.groupId.slice(0, 40);
      }
      return;
    }

    if (type === 'chat:send') {
      const groupId = String(data.groupId ?? session.chatGroup).slice(0, 40);
      const text = String(data.message ?? '').trim().slice(0, 400);
      if (!text) return;

      const msgObj = {
        id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId,
        senderUid: session.uid,
        senderName: session.displayName,
        senderRole: session.role,
        message: text,
        createdAt: new Date().toISOString(),
      };

      // Persist to Cloud SQL if authenticated (non-guest) or broadcast live immediately
      if (!session.uid.startsWith('guest-')) {
        try {
          const saved = await saveGroupChatMessage({
            groupId,
            senderUid: session.uid,
            senderName: session.displayName,
            senderRole: session.role,
            message: text,
          });
          this.broadcastChatMessage(groupId, saved);
          return;
        } catch {
          // Fall through to live broadcast if DB transient error
        }
      }
      this.broadcastChatMessage(groupId, msgObj);
      return;
    }

    if (type === 'duel:create') {
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      const robotConfig = (data.robotConfig as RobotCosmetics) ?? DEFAULT_ROBOT;
      const room: DuelRoomState = {
        roomCode: code,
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
      const code = String(data.roomCode ?? '').trim().toUpperCase();
      const room = this.duelRooms.get(code);
      if (!room) {
        session.ws.send(
          JSON.stringify({ type: 'duel:error', error: 'ไม่พบรหัสห้องประลองนี้' })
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
      if (!room || room.status !== 'active') return;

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
            this.broadcastLeaderboardUpdated();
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
