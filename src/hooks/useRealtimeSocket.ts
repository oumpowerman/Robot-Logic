import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, DuelRoomState, RobotCosmetics } from '../types/game.ts';
import { wsUrl } from '../lib/apiBase.ts';

export interface OpenDuelSummary {
  roomCode: string;
  hostName: string;
  classroom: string;
  playerCount: number;
  status: DuelRoomState['status'];
}

interface UseRealtimeOptions {
  uid: string;
  displayName: string;
  classroom: string;
  role: 'student' | 'teacher';
  sessionToken?: string | null;
  schoolId?: number;
  onLeaderboardUpdated: () => void;
  onChatMessage: (msg: ChatMessage) => void;
}

export function useRealtimeSocket(opts: UseRealtimeOptions) {
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [onlineUids, setOnlineUids] = useState<string[]>([]);
  const [openDuels, setOpenDuels] = useState<OpenDuelSummary[]>([]);
  const [activeDuelRoom, setActiveDuelRoom] = useState<DuelRoomState | null>(null);
  const [duelError, setDuelError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const sendPayload = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;
    let fallbackPollTimer: number | null = null;
    let hasEverOpened = false;
    let consecutiveFailures = 0;

    const startFallbackPolling = () => {
      if (fallbackPollTimer || closed) return;
      fallbackPollTimer = window.setInterval(() => {
        if (!closed && document.visibilityState === 'visible') {
          optsRef.current.onLeaderboardUpdated();
        }
      }, 15000);
    };

    const connect = () => {
      if (closed) return;
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl('/ws'));
      } catch {
        startFallbackPolling();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        hasEverOpened = true;
        consecutiveFailures = 0;
        if (fallbackPollTimer) {
          window.clearInterval(fallbackPollTimer);
          fallbackPollTimer = null;
        }
        setConnected(true);
        ws.send(
          JSON.stringify({
            type: 'presence:identify',
            uid: optsRef.current.uid,
            token: optsRef.current.sessionToken ?? undefined,
            displayName: optsRef.current.displayName,
            classroom: optsRef.current.classroom,
            role: optsRef.current.role,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'presence:update') {
            setOnlineCount(Number(data.onlineCount ?? 1));
            setOnlineUids(Array.isArray(data.onlineUids) ? data.onlineUids : []);
            setOpenDuels(Array.isArray(data.openDuels) ? data.openDuels : []);
          } else if (data.type === 'leaderboard:updated') {
            optsRef.current.onLeaderboardUpdated();
          } else if (data.type === 'chat:message' && data.message) {
            optsRef.current.onChatMessage(data.message as ChatMessage);
          } else if (data.type === 'duel:state' && data.room) {
            setDuelError(null);
            setActiveDuelRoom(data.room as DuelRoomState);
          } else if (data.type === 'duel:error') {
            setDuelError(String(data.error || 'เกิดข้อผิดพลาดในห้องประลอง'));
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {}
      };

      ws.onclose = () => {
        setConnected(false);
        if (closed) return;
        consecutiveFailures += 1;
        if (!hasEverOpened && consecutiveFailures >= 2) {
          startFallbackPolling();
          return;
        }
        reconnectTimer = window.setTimeout(connect, hasEverOpened ? 2500 : 4000);
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (fallbackPollTimer) window.clearInterval(fallbackPollTimer);
      wsRef.current?.close();
    };
  }, []);

  useEffect(() => {
    sendPayload({
      type: 'presence:identify',
      uid: opts.uid,
      token: opts.sessionToken ?? undefined,
      displayName: opts.displayName,
      classroom: opts.classroom,
      role: opts.role,
    });
  }, [
    opts.uid,
    opts.sessionToken,
    opts.schoolId,
    opts.displayName,
    opts.classroom,
    opts.role,
    sendPayload,
  ]);

  const joinChatGroup = useCallback(
    (groupId: string) => {
      sendPayload({ type: 'chat:join', groupId });
    },
    [sendPayload]
  );

  const sendLiveChat = useCallback(
    (groupId: string, message: string) => {
      return sendPayload({ type: 'chat:send', groupId, message });
    },
    [sendPayload]
  );

  const createDuelRoom = useCallback(
    (robotConfig: RobotCosmetics) => {
      setDuelError(null);
      sendPayload({ type: 'duel:create', robotConfig });
    },
    [sendPayload]
  );

  const joinDuelRoom = useCallback(
    (roomCode: string, robotConfig: RobotCosmetics) => {
      setDuelError(null);
      sendPayload({ type: 'duel:join', roomCode, robotConfig });
    },
    [sendPayload]
  );

  const submitDuelAnswer = useCallback(
    (roomCode: string, optionIndex: number) => {
      sendPayload({ type: 'duel:answer', roomCode, optionIndex });
    },
    [sendPayload]
  );

  const leaveDuelRoom = useCallback(() => {
    setActiveDuelRoom(null);
    setDuelError(null);
  }, []);

  return {
    connected,
    onlineCount,
    onlineUids,
    openDuels,
    activeDuelRoom,
    duelError,
    joinChatGroup,
    sendLiveChat,
    createDuelRoom,
    joinDuelRoom,
    submitDuelAnswer,
    leaveDuelRoom,
  };
}
