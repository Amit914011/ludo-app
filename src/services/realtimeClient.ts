import { io, type Socket } from 'socket.io-client';
import { SOCKET_BASE_URL } from './api';

export type RealtimeConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error';

export type RealtimeErrorPayload = {
  code?: string;
  message?: string;
  actionId?: string;
};

export type RoomColor = 'red' | 'green' | 'yellow' | 'blue';

export type QueueStatusEvent = {
  state: 'searching' | 'matched' | 'cancelled' | 'timeout';
  waitedMs: number;
  playersFound: number;
  playersNeeded?: number;
  tier?: string;
  rulesetId?: string;
  code?: string;
  matchId?: string;
  message?: string;
};

export type RoomPlayer = {
  userId: string;
  username: string;
  displayName: string;
  playerId: string | null;
  seat: number;
  color: RoomColor;
  ready: boolean;
  connected: boolean;
};

export type RoomUpdateEvent = {
  code: string;
  kind: 'quick_match' | 'private';
  tier: string;
  rulesetId: string;
  maxPlayers: 2 | 4;
  hostId: string;
  state: 'waiting' | 'started' | 'expired';
  matchId: string | null;
  expiresAt: number | null;
  seq: number;
  players: RoomPlayer[];
};

export type RoomKickedEvent = {
  code: string;
  reason: string;
};

export type ChatQuickEvent = {
  matchId: string;
  userId: string;
  displayName: string;
  id: string;
  messageId: string;
  text: string;
  ts: number;
};

export type ChatEmojiEvent = {
  matchId: string;
  userId: string;
  displayName: string;
  id: string;
  emojiId: string;
  emoji: string;
  ts: number;
};

export type RoomInviteEvent = {
  roomCode: string;
  maxPlayers: 2 | 4;
  tier: string;
  fromUser: {
    userId: string;
    username: string;
    displayName: string;
    playerId: string | null;
  };
  ts: number;
};

export type MatchStateSnapshot = {
  activeColors: RoomColor[];
  tokens: Record<RoomColor, number[]>;
  turnIdx: number;
  phase: 'roll' | 'move' | 'over';
  dice: number | null;
  validMoves: number[];
  sixes: number;
  winners: RoomColor[];
  rulesetId?: string;
  homeLaneUnlocked?: Record<RoomColor, boolean>;
  capturesByColor?: Record<RoomColor, number>;
  matchDeadline?: number | null;
};

export type MatchPlayerInfo = {
  userId: string;
  displayName: string;
  playerId: string | null;
  seat: number;
  color: RoomColor;
  connected: boolean;
  left?: boolean;
};

export type MatchStartEvent = {
  matchId: string;
  seat: number;
  color: RoomColor;
  players: MatchPlayerInfo[];
  rulesetId: string;
  state: MatchStateSnapshot;
  seq: number;
  turnId: string;
  turnDeadline: number;
};

export type MatchDiceRolledEvent = {
  matchId: string;
  seq: number;
  userId: string;
  color: RoomColor;
  value: number;
  legalMoves: number[];
  turnId: string;
  threeSixesForfeit?: boolean;
  auto?: boolean;
  state: MatchStateSnapshot;
};

export type MatchTokenMovedEvent = {
  matchId: string;
  seq: number;
  userId: string;
  color: RoomColor;
  tokenIndex: number;
  from: number;
  to: number;
  steps: number[];
  captured: { color: RoomColor; tokenIndex: number }[];
  extraTurn: boolean;
  auto?: boolean;
  turnId: string;
  state: MatchStateSnapshot;
};

export type MatchTurnChangedEvent = {
  matchId: string;
  seq: number;
  userId: string | null;
  color: RoomColor;
  turnId: string;
  turnDeadline: number;
};

export type MatchRankingEntry = {
  rank: number;
  color: RoomColor;
  userId: string | null;
  displayName: string;
  playerId: string | null;
};

export type MatchResyncStateEvent = {
  matchId: string;
  seq: number;
  turnId: string;
  turnDeadline: number;
  state: MatchStateSnapshot;
  players: MatchPlayerInfo[];
  ranking: MatchRankingEntry[] | null;
};

export type MatchFinishedEvent = {
  matchId: string;
  seq: number;
  ranking: MatchRankingEntry[];
  rewards: unknown[];
  xp: unknown[];
};

export type MatchPlayerStatusEvent = {
  matchId: string;
  seq: number;
  userId: string;
  status: 'online' | 'reconnecting' | 'autoplay' | 'left';
};

export type RealtimeActionResult<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; code: string; message: string; actionId?: string };

export type RealtimeCallbacks = {
  onStateChange?: (state: RealtimeConnectionState) => void;
  onAuthError?: (code: string) => void;
  onServerError?: (err: RealtimeErrorPayload) => void;
};

export function generateActionId(): string {
  return `act-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

type SocketFactory = (
  url: string,
  opts: Record<string, unknown>,
) => Socket;

const HEARTBEAT_INTERVAL_MS = 20000;

export class RealtimeClient {
  private socket: Socket | null = null;
  private activeToken: string | null = null;
  private state: RealtimeConnectionState = 'disconnected';
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private callbacks: RealtimeCallbacks = {};
  private readonly queueStatusListeners = new Set<
    (evt: QueueStatusEvent) => void
  >();
  private readonly roomUpdateListeners = new Set<
    (evt: RoomUpdateEvent) => void
  >();
  private readonly roomKickedListeners = new Set<
    (evt: RoomKickedEvent) => void
  >();
  private readonly matchStartListeners = new Set<
    (evt: MatchStartEvent) => void
  >();
  private readonly matchDiceRolledListeners = new Set<
    (evt: MatchDiceRolledEvent) => void
  >();
  private readonly matchTokenMovedListeners = new Set<
    (evt: MatchTokenMovedEvent) => void
  >();
  private readonly matchTurnChangedListeners = new Set<
    (evt: MatchTurnChangedEvent) => void
  >();
  private readonly matchStateListeners = new Set<
    (evt: MatchResyncStateEvent) => void
  >();
  private readonly matchFinishedListeners = new Set<
    (evt: MatchFinishedEvent) => void
  >();
  private readonly matchPlayerStatusListeners = new Set<
    (evt: MatchPlayerStatusEvent) => void
  >();
  private readonly chatQuickListeners = new Set<
    (evt: ChatQuickEvent) => void
  >();
  private readonly chatEmojiListeners = new Set<
    (evt: ChatEmojiEvent) => void
  >();
  private readonly roomInviteListeners = new Set<
    (evt: RoomInviteEvent) => void
  >();
  private readonly stateListeners = new Set<
    (state: RealtimeConnectionState) => void
  >();
  private readonly createSocket: SocketFactory;

  constructor(createSocket?: SocketFactory) {
    this.createSocket =
      createSocket ??
      ((url, opts) => io(url, opts as Parameters<typeof io>[1]));
  }

  setCallbacks(callbacks: RealtimeCallbacks) {
    this.callbacks = callbacks;
  }

  getState(): RealtimeConnectionState {
    return this.state;
  }

  private setState(next: RealtimeConnectionState) {
    this.state = next;
    this.callbacks.onStateChange?.(next);
    this.stateListeners.forEach(fn => fn(next));
  }

  onConnectionStateChange(
    listener: (state: RealtimeConnectionState) => void,
  ): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.socket?.connected) {
        this.socket.emit('presence:ping', {});
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  connect(token: string) {
    const cleanToken = token.trim();
    if (!cleanToken) {
      return;
    }

    if (
      this.socket &&
      this.activeToken === cleanToken &&
      (this.state === 'connecting' || this.state === 'connected')
    ) {
      return;
    }

    this.disconnect();

    this.activeToken = cleanToken;
    this.setState('connecting');

    const socket = this.createSocket(`${SOCKET_BASE_URL}/game`, {
      transports: ['websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 10000,
      auth: { token: cleanToken },
    });

    this.socket = socket;

    socket.on('connect', () => {
      if (this.socket !== socket) return;
      this.setState('connected');
      this.startHeartbeat();
    });

    socket.on('disconnect', () => {
      if (this.socket !== socket) return;
      this.stopHeartbeat();
      this.setState('disconnected');
    });

    socket.on('connect_error', (err: Error) => {
      if (this.socket !== socket) return;
      this.stopHeartbeat();
      const msg = err?.message || 'CONNECTION_ERROR';
      if (msg === 'AUTH_REQUIRED' || msg === 'SESSION_EXPIRED') {
        this.disconnect();
        this.callbacks.onAuthError?.(msg);
        return;
      }
      this.setState('error');
    });

    socket.on('error', (payload: RealtimeErrorPayload) => {
      if (this.socket !== socket) return;
      if (
        payload?.code === 'SESSION_EXPIRED' ||
        payload?.code === 'AUTH_REQUIRED'
      ) {
        this.disconnect();
        this.callbacks.onAuthError?.(payload.code);
        return;
      }
      this.callbacks.onServerError?.(payload);
    });

    socket.on('queue:status', (payload: QueueStatusEvent) => {
      if (this.socket !== socket) return;
      this.queueStatusListeners.forEach(fn => fn(payload));
    });

    socket.on('room:update', (payload: RoomUpdateEvent) => {
      if (this.socket !== socket) return;
      this.roomUpdateListeners.forEach(fn => fn(payload));
    });

    socket.on('room:kicked', (payload: RoomKickedEvent) => {
      if (this.socket !== socket) return;
      this.roomKickedListeners.forEach(fn => fn(payload));
    });

    socket.on('chat:quick', (payload: ChatQuickEvent) => {
      if (this.socket !== socket) return;
      this.chatQuickListeners.forEach(fn => fn(payload));
    });

    socket.on('chat:emoji', (payload: ChatEmojiEvent) => {
      if (this.socket !== socket) return;
      this.chatEmojiListeners.forEach(fn => fn(payload));
    });

    socket.on('room:invite', (payload: RoomInviteEvent) => {
      if (this.socket !== socket) return;
      this.roomInviteListeners.forEach(fn => fn(payload));
    });

    socket.on('match:rematchInvite', (payload: RoomInviteEvent) => {
      if (this.socket !== socket) return;
      this.roomInviteListeners.forEach(fn => fn(payload));
    });

    socket.on('match:start', (payload: MatchStartEvent) => {
      if (this.socket !== socket) return;
      this.matchStartListeners.forEach(fn => fn(payload));
    });

    socket.on('match:diceRolled', (payload: MatchDiceRolledEvent) => {
      if (this.socket !== socket) return;
      this.matchDiceRolledListeners.forEach(fn => fn(payload));
    });

    socket.on('match:tokenMoved', (payload: MatchTokenMovedEvent) => {
      if (this.socket !== socket) return;
      this.matchTokenMovedListeners.forEach(fn => fn(payload));
    });

    socket.on('match:turnChanged', (payload: MatchTurnChangedEvent) => {
      if (this.socket !== socket) return;
      this.matchTurnChangedListeners.forEach(fn => fn(payload));
    });

    socket.on('match:state', (payload: MatchResyncStateEvent) => {
      if (this.socket !== socket) return;
      this.matchStateListeners.forEach(fn => fn(payload));
    });

    socket.on('match:finished', (payload: MatchFinishedEvent) => {
      if (this.socket !== socket) return;
      this.matchFinishedListeners.forEach(fn => fn(payload));
    });

    socket.on('match:playerStatus', (payload: MatchPlayerStatusEvent) => {
      if (this.socket !== socket) return;
      this.matchPlayerStatusListeners.forEach(fn => fn(payload));
    });
  }

  onQueueStatus(listener: (evt: QueueStatusEvent) => void): () => void {
    this.queueStatusListeners.add(listener);
    return () => {
      this.queueStatusListeners.delete(listener);
    };
  }

  onRoomUpdate(listener: (evt: RoomUpdateEvent) => void): () => void {
    this.roomUpdateListeners.add(listener);
    return () => {
      this.roomUpdateListeners.delete(listener);
    };
  }

  onRoomKicked(listener: (evt: RoomKickedEvent) => void): () => void {
    this.roomKickedListeners.add(listener);
    return () => {
      this.roomKickedListeners.delete(listener);
    };
  }

  onMatchStart(listener: (evt: MatchStartEvent) => void): () => void {
    this.matchStartListeners.add(listener);
    return () => {
      this.matchStartListeners.delete(listener);
    };
  }

  onMatchDiceRolled(
    listener: (evt: MatchDiceRolledEvent) => void,
  ): () => void {
    this.matchDiceRolledListeners.add(listener);
    return () => {
      this.matchDiceRolledListeners.delete(listener);
    };
  }

  onMatchTokenMoved(
    listener: (evt: MatchTokenMovedEvent) => void,
  ): () => void {
    this.matchTokenMovedListeners.add(listener);
    return () => {
      this.matchTokenMovedListeners.delete(listener);
    };
  }

  onMatchTurnChanged(
    listener: (evt: MatchTurnChangedEvent) => void,
  ): () => void {
    this.matchTurnChangedListeners.add(listener);
    return () => {
      this.matchTurnChangedListeners.delete(listener);
    };
  }

  onMatchState(listener: (evt: MatchResyncStateEvent) => void): () => void {
    this.matchStateListeners.add(listener);
    return () => {
      this.matchStateListeners.delete(listener);
    };
  }

  onMatchFinished(listener: (evt: MatchFinishedEvent) => void): () => void {
    this.matchFinishedListeners.add(listener);
    return () => {
      this.matchFinishedListeners.delete(listener);
    };
  }

  onMatchPlayerStatus(
    listener: (evt: MatchPlayerStatusEvent) => void,
  ): () => void {
    this.matchPlayerStatusListeners.add(listener);
    return () => {
      this.matchPlayerStatusListeners.delete(listener);
    };
  }

  rollMatchDice(params: {
    matchId: string;
    turnId: string;
    actionId?: string;
  }) {
    return this.emitAction<{
      matchId: string;
      seq: number;
      value: number;
      legalMoves: number[];
      turnId: string;
      state: MatchStateSnapshot;
    }>('match:roll', {
      matchId: params.matchId,
      turnId: params.turnId,
      actionId: params.actionId ?? generateActionId(),
    });
  }

  moveMatchToken(params: {
    matchId: string;
    turnId: string;
    tokenIndex: number;
    actionId?: string;
  }) {
    return this.emitAction<{
      matchId: string;
      seq: number;
      turnId: string;
      state: MatchStateSnapshot;
      ranking: MatchRankingEntry[] | null;
    }>('match:move', {
      matchId: params.matchId,
      turnId: params.turnId,
      tokenIndex: params.tokenIndex,
      actionId: params.actionId ?? generateActionId(),
    });
  }

  resyncMatch(params: { matchId: string; lastSeq: number }) {
    return this.emitAction<MatchResyncStateEvent>('match:resync', {
      matchId: params.matchId,
      lastSeq: params.lastSeq,
    });
  }

  leaveMatch(params: { matchId: string; actionId?: string }) {
    return this.emitAction<{ matchId: string }>('match:leave', {
      matchId: params.matchId,
      actionId: params.actionId ?? generateActionId(),
    });
  }

  private emitAction<T = Record<string, unknown>>(
    event: string,
    payload: Record<string, unknown>,
  ): Promise<RealtimeActionResult<T>> {
    if (!this.socket?.connected) {
      return Promise.resolve({
        ok: false,
        code: 'CONNECTION_ERROR',
        message: 'Not connected to game server.',
      });
    }

    return new Promise(resolve => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve({
          ok: false,
          code: 'TIMEOUT',
          message: 'Server request timed out. Please try again.',
        });
      }, 8000);

      this.socket!.emit(
        event,
        payload,
        (res: RealtimeActionResult<T> | undefined) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (!res) {
            resolve({
              ok: false,
              code: 'INVALID_RESPONSE',
              message: 'Empty response from server.',
            });
            return;
          }
          resolve(res);
        },
      );
    });
  }

  joinQueue(params: {
    players: 2 | 4;
    tier?: string;
    rulesetId?: string;
    preferredColor?: RoomColor;
    actionId?: string;
  }) {
    return this.emitAction<{
      status: 'searching' | 'matched';
      code?: string;
      matchId?: string;
      room?: RoomUpdateEvent;
      playersFound?: number;
      playersNeeded?: number;
    }>('queue:join', {
      players: params.players,
      tier: params.tier ?? 'free',
      rulesetId: params.rulesetId ?? 'classic@1',
      ...(params.preferredColor
        ? { preferredColor: params.preferredColor }
        : {}),
      actionId: params.actionId ?? generateActionId(),
    });
  }

  cancelQueue(actionId?: string) {
    return this.emitAction<{ status: 'cancelled' }>('queue:cancel', {
      actionId: actionId ?? generateActionId(),
    });
  }

  createRoom(params: {
    players: 2 | 4;
    rulesetId?: string;
    preferredColor?: RoomColor;
    actionId?: string;
  }) {
    return this.emitAction<{ room: RoomUpdateEvent }>('room:create', {
      players: params.players,
      rulesetId: params.rulesetId ?? 'classic@1',
      ...(params.preferredColor
        ? { preferredColor: params.preferredColor }
        : {}),
      actionId: params.actionId ?? generateActionId(),
    });
  }

  joinRoom(params: {
    code: string;
    preferredColor?: RoomColor;
    actionId?: string;
  }) {
    return this.emitAction<{ room: RoomUpdateEvent }>('room:join', {
      code: params.code.trim().toUpperCase(),
      ...(params.preferredColor
        ? { preferredColor: params.preferredColor }
        : {}),
      actionId: params.actionId ?? generateActionId(),
    });
  }

  setRoomReady(params: { code?: string; ready: boolean; actionId?: string }) {
    return this.emitAction<{ room: RoomUpdateEvent }>('room:ready', {
      ...(params.code ? { code: params.code } : {}),
      ready: params.ready,
      actionId: params.actionId ?? generateActionId(),
    });
  }

  setRoomPlayers(params: {
    code: string;
    players: 2 | 4;
    actionId?: string;
  }) {
    return this.emitAction<{ room: RoomUpdateEvent }>('room:setPlayers', {
      code: params.code,
      players: params.players,
      actionId: params.actionId ?? generateActionId(),
    });
  }

  kickFromRoom(params: { code: string; userId: string; actionId?: string }) {
    return this.emitAction<{ room: RoomUpdateEvent }>('room:kick', {
      code: params.code,
      userId: params.userId,
      actionId: params.actionId ?? generateActionId(),
    });
  }

  leaveRoom(params: { code: string; actionId?: string }) {
    return this.emitAction<{ closed?: boolean; room?: RoomUpdateEvent }>(
      'room:leave',
      {
        code: params.code,
        actionId: params.actionId ?? generateActionId(),
      },
    );
  }

  startRoom(params: { code: string; actionId?: string }) {
    return this.emitAction<{ room: RoomUpdateEvent }>('room:start', {
      code: params.code,
      actionId: params.actionId ?? generateActionId(),
    });
  }

  onChatQuick(listener: (evt: ChatQuickEvent) => void): () => void {
    this.chatQuickListeners.add(listener);
    return () => {
      this.chatQuickListeners.delete(listener);
    };
  }

  onChatEmoji(listener: (evt: ChatEmojiEvent) => void): () => void {
    this.chatEmojiListeners.add(listener);
    return () => {
      this.chatEmojiListeners.delete(listener);
    };
  }

  onRoomInvite(listener: (evt: RoomInviteEvent) => void): () => void {
    this.roomInviteListeners.add(listener);
    return () => {
      this.roomInviteListeners.delete(listener);
    };
  }

  sendQuickChat(params: { matchId: string; messageId: string }) {
    return this.emitAction<ChatQuickEvent>('chat:quick', {
      matchId: params.matchId,
      messageId: params.messageId,
      actionId: generateActionId(),
    });
  }

  sendEmojiReaction(params: { matchId: string; emojiId: string }) {
    return this.emitAction<ChatEmojiEvent>('chat:emoji', {
      matchId: params.matchId,
      emojiId: params.emojiId,
      actionId: generateActionId(),
    });
  }

  sendRoomInvite(params: { targetUserId: string; roomCode: string }) {
    return this.emitAction<{ delivered: boolean; roomCode: string }>(
      'room:invite',
      {
        targetUserId: params.targetUserId,
        roomCode: params.roomCode,
        actionId: generateActionId(),
      },
    );
  }

  sendPing(ack?: (res: unknown) => void) {
    if (!this.socket?.connected) {
      return false;
    }
    this.socket.emit('presence:ping', {}, ack);
    return true;
  }

  disconnect() {
    this.stopHeartbeat();
    this.activeToken = null;
    if (this.socket) {
      const old = this.socket;
      this.socket = null;
      old.removeAllListeners();
      old.disconnect();
    }
    if (this.state !== 'disconnected') {
      this.setState('disconnected');
    }
  }
}

export const realtimeClient = new RealtimeClient();
