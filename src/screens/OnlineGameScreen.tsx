import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  Easing,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useToast } from '../components/ArenaToast';
import ConnectionLostModal from '../components/ConnectionLostModal';
import ExitConfirmationModal from '../components/ExitConfirmationModal';
import { DICE_LAND_MS, DICE_SPIN_MS } from '../components/Dice';
import { useReducedMotion } from '../components/HomeAnimations';
import LudoBoard from '../components/LudoBoard';
import OnlineReferencePanel from '../components/OnlineReferencePanel';
import TeamCommsPanel from '../components/TeamCommsPanel';
import type { VoiceMicStatus } from '../services/teamVoiceSession';
import {
  BoardToken,
  type TokenAnim,
  TokenSelectionRing,
} from '../components/Token';
import TokenFinishBurst, {
  type TokenFinishEvent,
} from '../components/TokenFinishBurst';
import LevelUpOverlay from '../components/LevelUpOverlay';
import WinnerScreen from './WinnerScreen';
import { isSafeAt, ORDER, PColor, tokenXY } from '../game/gameLogic';
import { GOLD } from '../game/ludoTheme';
import { FONTS } from '../theme/typography';
import { getUserProfileRequest, type AuthUser } from '../services/serviceApi';

const FallbackInsetsContext = createContext<{
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
} | null>(null);

const BACKGROUND = require('../assets/background.png');
import {
  realtimeClient,
  type MatchFinishedEvent,
  type MatchPlayerInfo,
  type MatchRankingEntry,
  type MatchStartEvent,
  type MatchStateSnapshot,
  type RealtimeConnectionState,
} from '../services/realtimeClient';
import { leaveMatchHttpRequest } from '../services/serviceApi';
import { trackAnalyticsEvent, useSettings } from '../services/settingsStorage';
import {
  isValidMatchSnapshot,
  normalizeDiceEvent,
  normalizeMoveEvent,
} from '../utils/realtimeValidation';
import { safeVibrate } from '../utils/safeVibrate';
import {
  playDiceRollSound,
  playGameplaySfx,
  stopDiceRollSound,
  stopGameplaySfx,
} from '../utils/soundEffects';

export type OnlineGameScreenProps = {
  initialMatch: MatchStartEvent;
  currentUserId: string;
  accessToken?: string | null;
  onExit: () => void;
  onRematch?: () => void;
};

const ROLL_MS = DICE_SPIN_MS;
const NO_MOVE_HOLD_MS = 1000;
const CONNECTION_POPUP_GRACE_MS = 2500;
const RECONNECT_WAIT_TIMEOUT_MS = 5000;
const SLOTS: PColor[] = ['green', 'yellow', 'blue', 'red']; // clockwise from top-left

function useTurnDice(activeColor: PColor, initialValue: number) {
  const [values, setValues] = useState<Record<PColor, number>>(() => ({
    red: initialValue,
    green: initialValue,
    yellow: initialValue,
    blue: initialValue,
  }));
  const [held, setHeld] = useState<{ color: PColor; rolling: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdAfterRef = useRef(0);
  const roll = useRef({ on: false, at: 0, color: activeColor, id: 0 });
  const active = useRef(activeColor);
  active.current = activeColor;

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const start = useCallback((color?: PColor) => {
    const targetColor = color ?? active.current;
    if (roll.current.on && roll.current.color === targetColor) return;
    clear();
    roll.current = {
      on: true,
      at: Date.now(),
      color: targetColor,
      id: roll.current.id + 1,
    };
    setHeld({ color: targetColor, rolling: true });
  }, [clear]);
  const complete = useCallback(() => {
    clear();
    stopDiceRollSound();
    roll.current.on = false;
    const extraHold = holdAfterRef.current;
    holdAfterRef.current = 0;
    if (extraHold > 0) {
      const expectedId = roll.current.id;
      const holdColor = roll.current.color;
      setHeld({ color: holdColor, rolling: false });
      timer.current = setTimeout(() => {
        if (roll.current.id === expectedId) {
          setHeld(null);
        }
      }, extraHold);
      return;
    }
    setHeld(null);
  }, [clear]);
  const finish = useCallback((result: number, color?: PColor, holdAfterLandMs = 0) => {
    const targetColor = color ?? (roll.current.on ? roll.current.color : active.current);
    holdAfterRef.current = holdAfterLandMs;
    start(targetColor);
    clear();
    const expectedId = roll.current.id;
    const rollColor = roll.current.color;
    timer.current = setTimeout(() => {
      if (roll.current.id !== expectedId) return;
      roll.current.on = false;
      setValues(prev =>
        prev[rollColor] === result ? prev : { ...prev, [rollColor]: result },
      );
      setHeld({ color: rollColor, rolling: false });
      // Fallback unlock if Dice3D is mocked or unmounted before onRollComplete fires
      timer.current = setTimeout(() => {
        if (roll.current.id === expectedId) {
          stopDiceRollSound();
          holdAfterRef.current = 0;
          setHeld(null);
        }
      }, DICE_LAND_MS + holdAfterLandMs + 150);
    }, Math.max(0, ROLL_MS - (Date.now() - roll.current.at)));
  }, [clear, start]);
  const syncValue = useCallback((color: PColor, result: number) => {
    setValues(prev =>
      prev[color] === result ? prev : { ...prev, [color]: result },
    );
  }, []);
  const cancel = useCallback(() => {
    clear();
    stopDiceRollSound();
    roll.current.on = false;
    roll.current.id += 1;
    holdAfterRef.current = 0;
    setHeld(null);
  }, [clear]);
  useEffect(
    () => () => {
      clear();
      stopDiceRollSound();
    },
    [clear],
  );

  return useMemo(
    () => ({
      color: held?.color ?? activeColor,
      rolling: Boolean(held?.rolling),
      busy: held !== null,
      values,
      start,
      finish,
      syncValue,
      complete,
      cancel,
    }),
    [activeColor, cancel, complete, finish, held, start, syncValue, values],
  );
}

export default function OnlineGameScreen({
  initialMatch,
  currentUserId,
  accessToken = null,
  onExit,
  onRematch,
}: OnlineGameScreenProps) {
  const { width, height } = useWindowDimensions();
  const rawInsets = useContext(SafeAreaInsetsContext ?? FallbackInsetsContext);
  const insets = useMemo(
    () => ({
      top: rawInsets?.top ?? 0,
      bottom: rawInsets?.bottom ?? 0,
      left: rawInsets?.left ?? 0,
      right: rawInsets?.right ?? 0,
    }),
    [rawInsets?.top, rawInsets?.bottom, rawInsets?.left, rawInsets?.right],
  );
  const [voiceStatuses, setVoiceStatuses] = useState<
    Record<string, VoiceMicStatus>
  >({});
  const toggleMicRef = useRef<(() => void) | null>(null);
  const registerVoiceToggle = useCallback((fn: () => void) => {
    toggleMicRef.current = fn;
  }, []);
  const handleToggleLocalMic = useCallback(() => {
    toggleMicRef.current?.();
  }, []);
  const isLandscape = width > height;
  const availW = Math.max(240, width - insets.left - insets.right - 20);
  const availH = Math.max(360, height - insets.top - insets.bottom - 16);
  const boardSize = isLandscape
    ? Math.max(200, Math.min(availH - 16, availW * 0.48, 420))
    : Math.max(210, Math.min(availW, availH * 0.46, 420));
  const panelWidth = isLandscape
    ? Math.min(156, Math.max(122, Math.floor((availW - boardSize - 32) / 2)))
    : Math.min(166, Math.max(132, Math.floor((availW - 22) / 2)));
  const unit = boardSize / 15;
  const pinW = unit * 0.95;
  const pinH = pinW * 1.25;
  const tipOffset = -pinH * 0.82 + pinH * 0.94;
  const ringR = unit * 0.45;

  const [matchState, setMatchState] = useState<MatchStateSnapshot>(
    initialMatch.state,
  );
  const [players, setPlayers] = useState<
    (MatchPlayerInfo & { autoplay?: boolean })[]
  >(initialMatch.players);

  useEffect(() => {
    if (!accessToken || !currentUserId) return;
    let active = true;
    getUserProfileRequest(accessToken)
      .then(res => {
        if (!active) return;
        type ProfileUser = AuthUser & {
          level?: number;
          wallet?: { coins?: number };
        };
        const payload = res?.data as
          | { user?: ProfileUser }
          | ProfileUser
          | undefined;
        const me: ProfileUser | undefined =
          payload && typeof payload === 'object' && 'user' in payload
            ? payload.user
            : (payload as ProfileUser | undefined);
        if (!me) return;
        setPlayers(prev =>
          prev.map(p =>
            p.userId === currentUserId
              ? {
                  ...p,
                  displayName: me.displayName || me.username || p.displayName,
                  avatar: me.avatar || p.avatar,
                  profileImageUrl:
                    me.profileImageUrl !== undefined
                      ? me.profileImageUrl
                      : p.profileImageUrl,
                  ...(typeof me.level === 'number' ? { level: me.level } : {}),
                  ...(typeof me.wallet?.coins === 'number'
                    ? { coins: me.wallet.coins }
                    : {}),
                }
              : p,
          ),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [accessToken, currentUserId]);
  const [tokenFinishEvt, setTokenFinishEvt] =
    useState<TokenFinishEvent | null>(null);
  const [turnId, setTurnId] = useState<string>(initialMatch.turnId);
  const [connState, setConnState] = useState<RealtimeConnectionState>(() =>
    realtimeClient.getState?.() ?? 'connected',
  );
  const [showConnectionPopup, setShowConnectionPopup] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [reconnectError, setReconnectError] = useState<string | null>(null);
  const connGraceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectWaitCleanupRef = useRef<(() => void) | null>(null);
  const reconnectLockRef = useRef(false);
  const mountedRef = useRef(true);
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { showToast, hideToast } = useToast();
  const [isPending, setIsPending] = useState(false);
  const [isTokenMoving, setIsTokenMoving] = useState(false);
  const [ranking, setRanking] = useState<MatchRankingEntry[] | null>(null);

  const notifyError = useCallback(
    (message: string) => {
      showToast({
        variant: 'error',
        title: 'Match Error',
        message,
        durationMs: 4200,
      });
    },
    [showToast],
  );

  useEffect(() => () => hideToast(), [hideToast]);
  const [onlineRewards, setOnlineRewards] = useState<{
    coins?: number;
    xp?: number;
    refunded?: boolean;
  } | null>(null);
  const [levelUpInfo, setLevelUpInfo] = useState<{
    newLevel: number;
    xpGained: number;
  } | null>(null);
  const [showExitModal, setShowExitModal] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const exitLockRef = useRef(false);

  const actionLockRef = useRef(false);
  const seqRef = useRef(initialMatch.seq);
  const lastDiceRollSeqRef = useRef(0);
  const lastMoveSeqRef = useRef(0);
  const pendingRankingRef = useRef<MatchRankingEntry[] | null>(null);
  const victorySoundPlayedRef = useRef<string | null>(null);
  const soundEnabledRef = useRef(true);
  const stepSoundTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearStepSoundTimers = useCallback(() => {
    stepSoundTimersRef.current.forEach(t => clearTimeout(t));
    stepSoundTimersRef.current = [];
  }, []);
  const isTokenMovingRef = useRef(false);
  const animatingTokenRef = useRef<string | null>(null);
  const activeStepAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const tokenPulse = useRef(new Animated.Value(1)).current;
  const ringSpin = useRef(new Animated.Value(0)).current;
  const arrowAnim = useRef(new Animated.Value(0)).current;
  const reducedMotion = useReducedMotion();

  const myColor = initialMatch.color;
  const activeTurnColor = matchState.activeColors[matchState.turnIdx];
  const dice = useTurnDice(activeTurnColor, initialMatch.state.dice ?? 1);
  const {
    start: diceStart,
    finish: diceFinish,
    syncValue: diceSyncValue,
    cancel: diceCancel,
  } = dice;
  const turns = (3 - SLOTS.indexOf(myColor) + 4) % 4;
  const slotOf = (c: PColor) => SLOTS[(SLOTS.indexOf(c) + turns) % 4];
  const colorAt = (slot: PColor) => SLOTS[(SLOTS.indexOf(slot) - turns + 4) % 4];
  const seatXY = useCallback(
    (c: PColor, i: number, p: number): [number, number] => {
      let [x, y] = tokenXY(c, i, p);
      for (let n = 0; n < turns; n++) [x, y] = [15 - y, x];
      return [x, y];
    },
    [turns],
  );
  const isMyTurn =
    matchState.phase !== 'over' && activeTurnColor === myColor;

  // Build persistent Animated.Value refs in board-unit coordinates (matching GameScreen)
  const tokenAnims = useMemo(() => {
    const map = {} as Record<PColor, TokenAnim[]>;
    for (const c of ORDER) {
      map[c] = [0, 1, 2, 3].map(idx => {
        const [bx, by] = seatXY(c, idx, initialMatch.state.tokens[c][idx]);
        const xVal = new Animated.Value(bx);
        const yVal = new Animated.Value(by);
        const hopVal = new Animated.Value(0);
        return {
          x: xVal,
          y: yVal,
          hop: hopVal,
          tx: bx,
          ty: by,
          u: 0,
          tX: xVal,
          tY: yVal,
        };
      });
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMatch.matchId]);

  const placedTokens = useMemo(() => {
    const drawn: { color: PColor; i: number; x: number; y: number; z: number }[] = [];
    const groups: Record<string, number> = {};
    matchState.activeColors.forEach(c =>
      matchState.tokens[c].forEach((p, i) => {
        const [x, y] = seatXY(c, i, p);
        const gk = p === 0 || p === 57 ? `${c}${i}` : `${x},${y}`;
        groups[gk] = (groups[gk] || 0) + 1;
        drawn.push({ color: c, i, x, y, z: y });
      }),
    );
    const seen: Record<string, number> = {};
    return drawn
      .map(t => {
        const p = matchState.tokens[t.color][t.i];
        const gk = p === 0 || p === 57 ? `${t.color}${t.i}` : `${t.x},${t.y}`;
        const total = groups[gk];
        const idx = seen[gk] || 0;
        seen[gk] = idx + 1;
        const dx = total > 1 ? (idx - (total - 1) / 2) * 0.32 : 0;
        return { ...t, x: t.x + dx };
      })
      .sort((a, b) => a.z - b.z);
  }, [matchState.activeColors, matchState.tokens, seatXY]);

  // Synchronize animated token coordinates & pixel interpolation whenever state or boardSize updates
  useEffect(() => {
    for (const t of placedTokens) {
      const anim = tokenAnims[t.color][t.i];
      if (anim.u !== unit) {
        anim.u = unit;
        anim.tX = anim.x.interpolate({
          inputRange: [0, 1],
          outputRange: [-pinW / 2, unit - pinW / 2],
        });
        anim.tY = Animated.add(
          anim.y.interpolate({
            inputRange: [0, 1],
            outputRange: [-pinH * 0.82, unit - pinH * 0.82],
          }),
          anim.hop,
        );
      }
      if (animatingTokenRef.current === `${t.color}-${t.i}`) continue;
      anim.tx = t.x;
      anim.ty = t.y;
      anim.x.setValue(t.x);
      anim.y.setValue(t.y);
    }
  }, [pinH, pinW, placedTokens, tokenAnims, unit]);

  useEffect(() => {
    return () => {
      activeStepAnimRef.current?.stop();
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
      animatingTokenRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      tokenPulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(tokenPulse, {
          toValue: 1.15,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(tokenPulse, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, tokenPulse]);

  useEffect(() => {
    if (
      reducedMotion ||
      !isMyTurn ||
      matchState.phase !== 'move' ||
      matchState.validMoves.length === 0 ||
      isPending ||
      dice.busy ||
      Boolean(ranking)
    ) {
      ringSpin.stopAnimation();
      ringSpin.setValue(0);
      return;
    }
    ringSpin.stopAnimation();
    ringSpin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(ringSpin, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [
    dice.busy,
    isMyTurn,
    isPending,
    matchState.phase,
    matchState.validMoves.length,
    ranking,
    reducedMotion,
    ringSpin,
  ]);

  useEffect(() => {
    if (reducedMotion || matchState.phase === 'over' || Boolean(ranking)) {
      arrowAnim.stopAnimation();
      arrowAnim.setValue(0);
      return;
    }
    arrowAnim.stopAnimation();
    arrowAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(arrowAnim, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.timing(arrowAnim, {
          toValue: 0,
          duration: 450,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [activeTurnColor, arrowAnim, matchState.phase, ranking, reducedMotion]);

  const ringRotate = useMemo(
    () =>
      ringSpin.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
      }),
    [ringSpin],
  );

  const applySeqUpdate = useCallback(
    (
      incomingSeq: number,
      nextState?: MatchStateSnapshot,
      nextTurnId?: string,
    ) => {
      if (incomingSeq < seqRef.current) return false;
      seqRef.current = incomingSeq;
      if (nextState) {
        setMatchState(nextState);
      }
      if (nextTurnId) {
        setTurnId(nextTurnId);
      }
      return true;
    },
    [],
  );

  // AppState foreground resync + connection state recovery
  useEffect(() => {
    mountedRef.current = true;
    const clearGraceTimer = () => {
      if (connGraceTimerRef.current) {
        clearTimeout(connGraceTimerRef.current);
        connGraceTimerRef.current = null;
      }
    };

    const scheduleLostPopup = () => {
      if (ranking || AppState.currentState === 'background') return;
      if (connGraceTimerRef.current || showConnectionPopup) return;
      connGraceTimerRef.current = setTimeout(() => {
        connGraceTimerRef.current = null;
        if (!mountedRef.current || ranking) return;
        if (AppState.currentState === 'background') return;
        const cur = realtimeClient.getState();
        if (cur === 'disconnected' || cur === 'error') {
          setShowConnectionPopup(true);
        }
      }, CONNECTION_POPUP_GRACE_MS);
    };

    const offConn = realtimeClient.onConnectionStateChange?.(next => {
      if (!mountedRef.current) return;
      setConnState(next);
      if (next === 'connected') {
        clearGraceTimer();
        if (!ranking) {
          void realtimeClient
            .resyncMatch({
              matchId: initialMatch.matchId,
              lastSeq: seqRef.current,
            })
            .then(res => {
              if (!mountedRef.current) return;
              if (res?.ok) {
                applySeqUpdate(res.seq, res.state, res.turnId);
                setPlayers(res.players);
                if (res.ranking) {
                  setRanking(res.ranking);
                }
                setShowConnectionPopup(false);
                setReconnectError(null);
              }
            })
            .catch(() => {});
        } else {
          setShowConnectionPopup(false);
          setReconnectError(null);
        }
      } else if (next === 'disconnected' || next === 'error') {
        scheduleLostPopup();
      }
    });

    const appSub = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') {
        clearGraceTimer();
        return;
      }
      if (!ranking) {
        const cur = realtimeClient.getState();
        if (cur === 'disconnected' || cur === 'error') {
          scheduleLostPopup();
        }
        void realtimeClient.resyncMatch({
          matchId: initialMatch.matchId,
          lastSeq: seqRef.current,
        });
      }
    });

    return () => {
      mountedRef.current = false;
      clearGraceTimer();
      reconnectWaitCleanupRef.current?.();
      reconnectWaitCleanupRef.current = null;
      offConn?.();
      appSub.remove();
    };
  }, [applySeqUpdate, initialMatch.matchId, ranking, showConnectionPopup]);

  useEffect(() => {
    const offDice = realtimeClient.onMatchDiceRolled(rawEvt => {
      const parsed = normalizeDiceEvent(rawEvt);
      if (!parsed.ok) {
        void realtimeClient.resyncMatch({
          matchId: initialMatch.matchId,
          lastSeq: seqRef.current,
        });
        return;
      }
      const evt = parsed.evt;
      if (evt.matchId !== initialMatch.matchId) return;
      if (evt.seq <= lastDiceRollSeqRef.current) return;
      lastDiceRollSeqRef.current = evt.seq;

      const isNoMovePass =
        evt.legalMoves.length === 0 || evt.state?.phase === 'roll';
      diceStart(evt.color);
      diceFinish(evt.value, evt.color, isNoMovePass ? NO_MOVE_HOLD_MS : 0);
      // Apply authoritative state and turnId immediately so subsequent turnChanged events cannot drop it
      applySeqUpdate(evt.seq, evt.state, evt.turnId);
      
    });

    const offMove = realtimeClient.onMatchTokenMoved(rawEvt => {
      const parsed = normalizeMoveEvent(rawEvt);
      if (!parsed.ok) {
        void realtimeClient.resyncMatch({
          matchId: initialMatch.matchId,
          lastSeq: seqRef.current,
        });
        return;
      }
      const evt = parsed.evt;
      if (evt.matchId !== initialMatch.matchId) return;
      if (evt.seq <= lastMoveSeqRef.current) return;
      lastMoveSeqRef.current = evt.seq;

      const triggerFinishIfNeeded = () => {
        const isMatchEnding = Boolean(
          pendingRankingRef.current && pendingRankingRef.current.length > 0,
        );
        const hasCapture = Array.isArray(evt.captured)
          ? evt.captured.length > 0
          : Boolean(evt.captured);
        if (hasCapture) {
          playGameplaySfx(
            'collide',
            soundEnabledRef.current,
            `${initialMatch.matchId}:move:${evt.seq}:collide`,
          );
        } else if (evt.to !== evt.from && isSafeAt(evt.color, evt.to)) {
          playGameplaySfx(
            'safe_spot',
            soundEnabledRef.current,
            `${initialMatch.matchId}:move:${evt.seq}:safe`,
          );
        }
        if (evt.to === 57) {
          if (!isMatchEnding) {
            playGameplaySfx(
              'home_win',
              soundEnabledRef.current,
              `${initialMatch.matchId}:move:${evt.seq}:home`,
            );
          }
          setTokenFinishEvt({
            id: evt.seq,
            color: evt.color,
            tokenIndex: evt.tokenIndex,
          });
        }
        if (pendingRankingRef.current) {
          const r = pendingRankingRef.current;
          pendingRankingRef.current = null;
          setRanking(r);
        }
      };

      if (evt.steps && evt.steps.length > 0) {
        const key = `${evt.color}-${evt.tokenIndex}`;
        const anim = tokenAnims[evt.color]?.[evt.tokenIndex];
        if (anim) {
          clearStepSoundTimers();
          activeStepAnimRef.current?.stop();
          animatingTokenRef.current = key;
          isTokenMovingRef.current = true;
          setIsTokenMoving(true);

          const isYardExit = evt.from === 0 && evt.steps.length === 1;
          playGameplaySfx(
            'pile_move',
            soundEnabledRef.current,
            `${initialMatch.matchId}:move:${evt.seq}:step:0`,
          );
          if (!isYardExit && evt.steps.length > 1) {
            for (let idx = 1; idx < evt.steps.length; idx++) {
              const timer = setTimeout(() => {
                if (!mountedRef.current) return;
                playGameplaySfx(
                  'pile_move',
                  soundEnabledRef.current,
                  `${initialMatch.matchId}:move:${evt.seq}:step:${idx}`,
                );
              }, idx * 235);
              stepSoundTimersRef.current.push(timer);
            }
          }
          const stepAnims: Animated.CompositeAnimation[] = isYardExit
            ? (() => {
                const [bx, by] = seatXY(evt.color, evt.tokenIndex, evt.steps[0]);
                return [
                  Animated.parallel([
                    Animated.timing(anim.x, {
                      toValue: bx,
                      duration: 320,
                      easing: Easing.out(Easing.cubic),
                      useNativeDriver: true,
                    }),
                    Animated.timing(anim.y, {
                      toValue: by,
                      duration: 320,
                      easing: Easing.out(Easing.cubic),
                      useNativeDriver: true,
                    }),
                    Animated.sequence([
                      Animated.timing(anim.hop, {
                        toValue: -unit * 0.4,
                        duration: 160,
                        easing: Easing.out(Easing.quad),
                        useNativeDriver: true,
                      }),
                      Animated.timing(anim.hop, {
                        toValue: 0,
                        duration: 160,
                        easing: Easing.in(Easing.quad),
                        useNativeDriver: true,
                      }),
                    ]),
                  ]),
                ];
              })()
            : evt.steps.flatMap((stepPos, idx) => {
                const [bx, by] = seatXY(evt.color, evt.tokenIndex, stepPos);
                const stepMove = Animated.parallel([
                  Animated.timing(anim.x, {
                    toValue: bx,
                    duration: 190,
                    easing: Easing.inOut(Easing.quad),
                    useNativeDriver: true,
                  }),
                  Animated.timing(anim.y, {
                    toValue: by,
                    duration: 190,
                    easing: Easing.inOut(Easing.quad),
                    useNativeDriver: true,
                  }),
                  Animated.sequence([
                    Animated.timing(anim.hop, {
                      toValue: -unit * 0.28,
                      duration: 95,
                      useNativeDriver: true,
                    }),
                    Animated.timing(anim.hop, {
                      toValue: 0,
                      duration: 95,
                      useNativeDriver: true,
                    }),
                  ]),
                ]);
                return idx < evt.steps.length - 1
                  ? [stepMove, Animated.delay(45)]
                  : [stepMove];
              });

          const seqAnim = Animated.sequence(stepAnims);
          activeStepAnimRef.current = seqAnim;
          seqAnim.start(({ finished }) => {
            clearStepSoundTimers();
            if (animatingTokenRef.current === key) {
              animatingTokenRef.current = null;
            }
            isTokenMovingRef.current = false;
            setIsTokenMoving(false);
            if (finished) {
              triggerFinishIfNeeded();
            }
          });
        } else {
          playGameplaySfx(
            'pile_move',
            soundEnabledRef.current,
            `${initialMatch.matchId}:move:${evt.seq}:step:0`,
          );
          triggerFinishIfNeeded();
        }
      } else {
        triggerFinishIfNeeded();
      }

      applySeqUpdate(evt.seq, evt.state, evt.turnId);
    });

    const offTurn = realtimeClient.onMatchTurnChanged(evt => {
      if (evt.matchId !== initialMatch.matchId) return;
      if (evt.seq < seqRef.current) return;
      // Only cancel an in-flight dice roll if this is an out-of-band turn advance
      // (e.g. timeout/autoplay/leave at a higher seq). Same-seq turnChanged follows
      // match:diceRolled on no-move rolls and must let the dice animation finish.
      if (evt.seq > seqRef.current) {
        diceCancel();
      }
      seqRef.current = evt.seq;
      setTurnId(evt.turnId);
      setMatchState(prev => {
        const nextIdx = prev.activeColors.indexOf(evt.color);
        if (nextIdx < 0) return prev;
        return {
          ...prev,
          turnIdx: nextIdx,
          phase: 'roll',
          validMoves: [],
        };
      });
    });

    const offState = realtimeClient.onMatchState(evt => {
      if (evt.matchId !== initialMatch.matchId) return;
      if (evt.state && !isValidMatchSnapshot(evt.state)) {
        return;
      }
      const applied = applySeqUpdate(evt.seq, evt.state, evt.turnId);
      if (
        applied &&
        evt.state &&
        evt.state.phase === 'move' &&
        typeof evt.state.dice === 'number'
      ) {
        const turnColor = evt.state.activeColors[evt.state.turnIdx];
        if (turnColor) {
          diceSyncValue(turnColor, evt.state.dice);
        }
      }
      setPlayers(evt.players);
      if (evt.ranking) {
        setRanking(evt.ranking);
      }
    });

    const offFinish = realtimeClient.onMatchFinished((evt: MatchFinishedEvent) => {
      if (evt.matchId !== initialMatch.matchId) return;
      applySeqUpdate(evt.seq);
      const myReward = (evt.rewards as { userId?: string; coins?: number; refunded?: boolean }[] | undefined)?.find(
        r => r.userId === currentUserId,
      );
      const myXp = (
        evt.xp as
          | {
              userId?: string;
              xpGained?: number;
              leveledUp?: boolean;
              newLevel?: number;
            }[]
          | undefined
      )?.find(x => x.userId === currentUserId);
      if (myReward || myXp) {
        setOnlineRewards({
          coins: myReward?.coins,
          refunded: myReward?.refunded,
          xp: myXp?.xpGained,
        });
      }
      if (myXp?.leveledUp && typeof myXp.newLevel === 'number') {
        setLevelUpInfo({
          newLevel: myXp.newLevel,
          xpGained: myXp.xpGained ?? 0,
        });
      }
      if (isTokenMovingRef.current) {
        pendingRankingRef.current = evt.ranking;
      } else {
        setRanking(evt.ranking);
      }
    });

    const offPlayerStatus = realtimeClient.onMatchPlayerStatus(evt => {
      if (evt.matchId !== initialMatch.matchId) return;
      setPlayers(prev =>
        prev.map(p =>
          p.userId === evt.userId
            ? {
                ...p,
                connected: evt.status === 'online',
                autoplay: evt.status === 'autoplay',
                left: evt.status === 'left' ? true : p.left,
              }
            : p,
        ),
      );
    });

    return () => {
      clearStepSoundTimers();
      activeStepAnimRef.current?.stop();
      offDice();
      offMove();
      offTurn();
      offState();
      offFinish();
      offPlayerStatus();
    };
  }, [applySeqUpdate, clearStepSoundTimers, currentUserId, diceCancel, diceFinish, diceStart, diceSyncValue, initialMatch.matchId, seatXY, tokenAnims, unit]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showExitModal) {
        setShowExitModal(false);
        return true;
      }
      if (matchState.phase === 'over' || ranking) {
        onExit();
        return true;
      }
      setShowExitModal(true);
      return true;
    });
    return () => sub.remove();
  }, [matchState.phase, onExit, ranking, showExitModal]);

  const handleRoll = async () => {
    if (
      actionLockRef.current ||
      dice.busy ||
      isTokenMoving ||
      !isMyTurn ||
      matchState.phase !== 'roll'
    ) {
      return;
    }
    actionLockRef.current = true;
    setIsPending(true);
    dice.start(myColor);
    playDiceRollSound(settings.soundEnabled);
    hideToast();
    try {
      const res = await realtimeClient.rollMatchDice({
        matchId: initialMatch.matchId,
        turnId,
      });
      if (!res.ok) {
        stopDiceRollSound();
        diceCancel();
        notifyError(res.message);
        if (res.code === 'STALE_TURN') {
          await realtimeClient.resyncMatch({
            matchId: initialMatch.matchId,
            lastSeq: seqRef.current,
          });
        }
        return;
      }
      safeVibrate(25, settings.vibrationEnabled);
      if (res.seq > lastDiceRollSeqRef.current) {
        lastDiceRollSeqRef.current = res.seq;
        const isNoMovePass =
          res.legalMoves.length === 0 || res.state?.phase === 'roll';
        dice.finish(res.value, myColor, isNoMovePass ? NO_MOVE_HOLD_MS : 0);
        applySeqUpdate(res.seq, res.state, res.turnId);
      }
    } catch {
      stopDiceRollSound();
      diceCancel();
    } finally {
      actionLockRef.current = false;
      setIsPending(false);
    }
  };

  const handleTokenPress = async (color: PColor, tokenIndex: number) => {
    if (
      actionLockRef.current ||
      dice.busy ||
      !isMyTurn ||
      matchState.phase !== 'move' ||
      color !== myColor ||
      !matchState.validMoves.includes(tokenIndex)
    ) {
      return;
    }

    actionLockRef.current = true;
    setIsPending(true);
    hideToast();
    const key = `${color}-${tokenIndex}`;
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    animatingTokenRef.current = key; // server reply par token jump na kare
    try {
      const res = await realtimeClient.moveMatchToken({
        matchId: initialMatch.matchId,
        turnId,
        tokenIndex,
      });
      if (!res.ok) {
        animatingTokenRef.current = null;
        notifyError(res.message);
        if (res.code === 'STALE_TURN') {
          await realtimeClient.resyncMatch({
            matchId: initialMatch.matchId,
            lastSeq: seqRef.current,
          });
        }
        return;
      }
      applySeqUpdate(res.seq, res.state, res.turnId);
      // Snap token to its target position if no move event arrives
      snapTimerRef.current = setTimeout(() => {
        const pos = res.state?.tokens?.[color]?.[tokenIndex];
        if (animatingTokenRef.current !== key || pos == null) return;
        animatingTokenRef.current = null;
        const [x, y] = seatXY(color, tokenIndex, pos);
        tokenAnims[color][tokenIndex].x.setValue(x);
        tokenAnims[color][tokenIndex].y.setValue(y);
      }, 1500);
      if (res.ranking) {
        void trackAnalyticsEvent(accessToken, 'match_finish', {
          matchId: initialMatch.matchId,
        });
        setRanking(res.ranking);
      }
    } finally {
      actionLockRef.current = false;
      setIsPending(false);
    }
  };

  const handleResync = async () => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setIsPending(true);
    hideToast();
    try {
      const res = await realtimeClient.resyncMatch({
        matchId: initialMatch.matchId,
        lastSeq: seqRef.current,
      });
      if (!res.ok) {
        notifyError(res.message);
        return;
      }
      applySeqUpdate(res.seq, res.state, res.turnId);
      setPlayers(res.players);
      if (res.ranking) {
        setRanking(res.ranking);
      }
    } finally {
      actionLockRef.current = false;
      setIsPending(false);
    }
  };

  const handleManualReconnect = async () => {
    if (reconnectLockRef.current || isReconnecting) return;
    reconnectLockRef.current = true;
    setIsReconnecting(true);
    setReconnectError(null);
    hideToast();

    try {
      if (realtimeClient.getState() !== 'connected') {
        realtimeClient.reconnect?.();
        const connected = await new Promise<boolean>(resolve => {
          if (realtimeClient.getState() === 'connected') {
            resolve(true);
            return;
          }
          let done = false;
          let timer: ReturnType<typeof setTimeout> | null = null;
          let offConn: (() => void) | undefined;

          const finish = (ok: boolean) => {
            if (done) return;
            done = true;
            if (timer) clearTimeout(timer);
            offConn?.();
            reconnectWaitCleanupRef.current = null;
            resolve(ok);
          };

          reconnectWaitCleanupRef.current = () => finish(false);
          offConn = realtimeClient.onConnectionStateChange?.(state => {
            if (state === 'connected') {
              finish(true);
            } else if (state === 'error') {
              finish(false);
            }
          });
          timer = setTimeout(() => {
            finish(realtimeClient.getState() === 'connected');
          }, RECONNECT_WAIT_TIMEOUT_MS);
        });

        if (!mountedRef.current) return;
        if (!connected) {
          setReconnectError('Unable to reach game server. Please try again.');
          return;
        }
      }

      const res = await realtimeClient.resyncMatch({
        matchId: initialMatch.matchId,
        lastSeq: seqRef.current,
      });
      if (!mountedRef.current) return;
      if (!res || !res.ok) {
        setReconnectError(
          res?.message || 'Unable to restore match state. Please try again.',
        );
        return;
      }

      applySeqUpdate(res.seq, res.state, res.turnId);
      setPlayers(res.players);
      if (res.ranking) {
        setRanking(res.ranking);
      }
      setShowConnectionPopup(false);
      setReconnectError(null);
    } catch {
      if (mountedRef.current) {
        setReconnectError('Reconnection failed. Please try again.');
      }
    } finally {
      reconnectLockRef.current = false;
      if (mountedRef.current) {
        setIsReconnecting(false);
      }
    }
  };

  const confirmLeave = async () => {
    if (exitLockRef.current || isExiting) return;
    exitLockRef.current = true;
    setIsExiting(true);
    hideToast();
    try {
      const res = await realtimeClient.leaveMatch({
        matchId: initialMatch.matchId,
      });
      if (accessToken) {
        await leaveMatchHttpRequest(accessToken, initialMatch.matchId).catch(
          () => {},
        );
      }
      if (!res.ok && res.code !== 'NOT_IN_MATCH') {
        if (accessToken) {
          setShowExitModal(false);
          onExit();
          return;
        }
        setShowExitModal(false);
        notifyError(res.message || 'Unable to exit match. Please try again.');
        return;
      }
      setShowExitModal(false);
      onExit();
    } catch {
      if (accessToken) {
        try {
          await leaveMatchHttpRequest(accessToken, initialMatch.matchId);
          setShowExitModal(false);
          onExit();
          return;
        } catch {
          // Fall through to error message
        }
      }
      setShowExitModal(false);
      notifyError('Network error while exiting match. Please retry.');
    } finally {
      exitLockRef.current = false;
      setIsExiting(false);
    }
  };

  const { settings } = useSettings(accessToken);
  soundEnabledRef.current = settings.soundEnabled;

  useEffect(() => {
    if (
      ranking &&
      ranking.length > 0 &&
      victorySoundPlayedRef.current !== initialMatch.matchId
    ) {
      victorySoundPlayedRef.current = initialMatch.matchId;
      playGameplaySfx(
        'cheer',
        soundEnabledRef.current,
        `${initialMatch.matchId}:cheer`,
      );
    }
  }, [initialMatch.matchId, ranking]);

  useEffect(() => {
    return () => {
      clearStepSoundTimers();
      stopGameplaySfx();
    };
  }, [clearStepSoundTimers]);

  if (ranking && ranking.length > 0) {
    return (
      <>
        <WinnerScreen
          mode="local"
          rankings={ranking.map(r => ({
            color: r.color,
            name: r.displayName,
            isWinner: r.rank === 1,
            isHuman: true,
          }))}
          onlineRewards={onlineRewards}
          onPlayAgain={onRematch ?? onExit}
          onHome={onExit}
        />
        <LevelUpOverlay
          visible={levelUpInfo !== null}
          newLevel={levelUpInfo?.newLevel ?? 1}
          xpGained={levelUpInfo?.xpGained ?? 0}
          onClose={() => setLevelUpInfo(null)}
        />
      </>
    );
  }

  const homeLabelStyle = (color: PColor) => {
    const ox = color === 'green' || color === 'red' ? 0 : 9;
    const oy = color === 'green' || color === 'yellow' ? 0 : 9;
    const top =
      color === 'green' || color === 'yellow'
        ? (oy + 0.14) * unit
        : (oy + 5.22) * unit;
    return {
      position: 'absolute' as const,
      left: ox * unit,
      top,
      width: 6 * unit,
      height: 0.64 * unit,
      paddingHorizontal: unit * 0.25,
      textAlign: 'center' as const,
      textAlignVertical: 'center' as const,
      color: '#FFFFFF',
      fontFamily: FONTS.bold,
      fontSize: Math.min(15, Math.max(9, unit * 0.46)),
      lineHeight: unit * 0.56,
      includeFontPadding: false,
      textShadowColor: 'rgba(0,0,0,0.55)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 2,
    };
  };

  const renderOnlinePanel = (
    slot: PColor,
    side: 'left' | 'right',
    position: 'top' | 'bottom' = 'top',
  ) => {
    const color = colorAt(slot);
    const player = players.find(p => p.color === color);
    const active =
      matchState.activeColors.includes(color) && Boolean(player);
    const rankIdx = matchState.winners.indexOf(color);
    const finishRank = rankIdx >= 0 ? rankIdx + 1 : 0;
    const playerDone = finishRank > 0;
    const isTurn =
      !playerDone &&
      dice.color === color &&
      matchState.phase !== 'over';
    const isSelf = player?.userId === currentUserId;
    const statusLabel = player?.left
      ? 'Left'
      : player?.autoplay
        ? 'Auto'
        : player && !player.connected
          ? 'Reconn'
          : undefined;
    const displayName = player
      ? isSelf
        ? 'You'
        : player.displayName
      : color.toUpperCase();

    const canRoll =
      active &&
      !playerDone &&
      isTurn &&
      isSelf &&
      matchState.phase === 'roll' &&
      !isPending &&
      !dice.busy &&
      !isTokenMoving &&
      !ranking;

    return (
      <OnlineReferencePanel
        color={color}
        side={side}
        position={position}
        active={active}
        displayName={displayName}
        avatarId={player?.avatar || 'default'}
        profileImageUrl={player?.profileImageUrl ?? null}
        coins={player?.coins}
        level={player?.level}
        isTurn={isTurn}
        isSelf={isSelf}
        canRoll={canRoll}
        diceValue={dice.values[color]}
        diceRolling={isTurn && dice.rolling}
        onRoll={() => void handleRoll()}
        onRollComplete={dice.complete}
        finishRank={finishRank}
        statusLabel={statusLabel}
        voiceStatus={
          active && player && !player.left
            ? (voiceStatuses[player.userId] ?? 'disconnected')
            : undefined
        }
        onToggleMic={isSelf ? handleToggleLocalMic : undefined}
        arrowAnim={arrowAnim}
        panelWidth={panelWidth}
      />
    );
  };

  const topHud =
    connState === 'disconnected' || connState === 'error' ? (
      <View style={styles.topHudWrap}>
        <View pointerEvents="box-none" style={styles.topOverlay}>
          <View
            testID="online-reconnecting-banner"
            style={styles.reconnectingRow}
          >
            <Text style={styles.reconnectingText}>
              Connection lost — reconnecting...
            </Text>
            <TouchableOpacity
              testID="online-retry-sync-btn"
              style={styles.retryBtn}
              disabled={isPending}
              onPress={() => void handleResync()}
            >
              <Text style={styles.retryBtnText}>RETRY</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    ) : null;

  const boardNode = (
    <View style={styles.boardCenter}>
      <View style={{ width: boardSize, height: boardSize }}>
        <View style={{ transform: [{ rotate: `${turns * 90}deg` }] }}>
          <LudoBoard
            size={boardSize}
            usePlayboardImage={true}
            centerEmblemRotateDeg={turns === 0 ? 0 : -turns * 90}
          />
        </View>
        {matchState.activeColors.map(c => {
          const p = players.find(pl => pl.color === c);
          const label = p
            ? p.userId === currentUserId
              ? 'You'
              : p.displayName
            : c.toUpperCase();
          return (
            <Text
              key={`home-lbl-${c}`}
              pointerEvents="none"
              style={homeLabelStyle(slotOf(c))}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {label}
            </Text>
          );
        })}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {placedTokens
            .filter(
              t =>
                isMyTurn &&
                matchState.phase === 'move' &&
                !isPending &&
                !dice.busy &&
                t.color === myColor &&
                matchState.validMoves.includes(t.i),
            )
            .map(t => (
              <TokenSelectionRing
                key={`ring-${t.color}-${t.i}`}
                x={t.x}
                y={t.y}
                unit={unit}
                tipOffset={tipOffset}
                ringRadius={ringR}
                ringRotate={ringRotate}
              />
            ))}
        </View>
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {placedTokens.map(t => {
            const movable =
              isMyTurn &&
              matchState.phase === 'move' &&
              !isPending &&
              !dice.busy &&
              t.color === myColor &&
              matchState.validMoves.includes(t.i);
            return (
              <BoardToken
                key={`${t.color}-${t.i}`}
                color={t.color}
                tokenIndex={t.i}
                anim={tokenAnims[t.color][t.i]}
                width={pinW}
                height={pinH}
                zIndex={Math.round(t.z * 10) + (movable ? 500 : 0)}
                movable={movable}
                canTap={movable}
                tokenPulse={tokenPulse}
                onPress={(col, ti) => void handleTokenPress(col, ti)}
              />
            );
          })}
        </View>
        {tokenFinishEvt && (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${turns * 90}deg` }] }]}
          >
            <TokenFinishBurst
              event={tokenFinishEvt}
              unit={unit}
              onComplete={() => setTokenFinishEvt(null)}
            />
          </View>
        )}
      </View>
    </View>
  );

  const bottomHud = (
    <View style={styles.bottomHudWrap}>
      {ranking && ranking.length === 0 ? (
        <View testID="online-match-abandoned" style={styles.resultsCard}>
          <Text style={styles.resultsTitle}>MATCH ABANDONED</Text>
          <Text style={styles.infoText}>
            All active players disconnected. No winner was declared.
          </Text>
          <TouchableOpacity
            testID="online-abandoned-home-btn"
            style={styles.rollBtn}
            onPress={() => {
              playGameplaySfx('ui', soundEnabledRef.current);
              stopGameplaySfx();
              onExit();
            }}
          >
            <Text style={styles.rollBtnText}>BACK TO HOME</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {(initialMatch.rulesetId === 'master@1' ||
          matchState.rulesetId === 'master@1') &&
        matchState.homeLaneUnlocked ? (
        <View style={styles.modeBanner}>
          <Text style={styles.modeBannerText}>
            {matchState.homeLaneUnlocked[myColor]
              ? '🔓 HOME LANE UNLOCKED'
              : '🔒 Capture a token to unlock Home Lane'}
          </Text>
        </View>
      ) : null}

      <TeamCommsPanel
        matchId={initialMatch.matchId}
        currentUserId={currentUserId}
        isTeamMode={players.length >= 2}
        players={players}
        onVoiceStatusesChange={setVoiceStatuses}
        onRegisterVoiceToggle={registerVoiceToggle}
      />
    </View>
  );

  return (
    <View
      style={[
        styles.root,
        isLandscape && styles.rootLandscape,
        {
          paddingTop: Math.max(10, insets.top + 6),
          paddingBottom: Math.max(10, insets.bottom + 6),
          paddingLeft: Math.max(10, insets.left + 8),
          paddingRight: Math.max(10, insets.right + 8),
        },
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
        ]}
      >
        <Image
          source={BACKGROUND}
          resizeMode="cover"
          style={{
            width: Math.max(width, height * (756 / 1344)),
            height: Math.max(height, width * (1344 / 756)),
          }}
        />
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: 'rgba(8,40,110,0.28)' },
        ]}
      />

      {isLandscape ? (
        <View style={styles.landscapeMain}>
          <View style={styles.landscapeBody}>
            <View style={[styles.landscapeSideCol, { height: boardSize }]}>
              {renderOnlinePanel('green', 'left', 'top')}
              {renderOnlinePanel('red', 'left', 'bottom')}
            </View>
            {boardNode}
            <View style={[styles.landscapeSideCol, { height: boardSize }]}>
              {renderOnlinePanel('yellow', 'right', 'top')}
              <TeamCommsPanel
                matchId={initialMatch.matchId}
                currentUserId={currentUserId}
                isTeamMode={players.length >= 2}
                players={players}
              />
              {renderOnlinePanel('blue', 'right', 'bottom')}
            </View>
          </View>
        </View>
      ) : (
        <>
          {topHud}
          <View style={styles.panelRow}>
            {renderOnlinePanel('green', 'left', 'top')}
            {renderOnlinePanel('yellow', 'right', 'top')}
          </View>
          {boardNode}
          <View style={styles.panelRow}>
            {renderOnlinePanel('red', 'left', 'bottom')}
            {renderOnlinePanel('blue', 'right', 'bottom')}
          </View>
          {bottomHud}
        </>
      )}

      <ExitConfirmationModal
        visible={showExitModal}
        title="Leave Match?"
        message="Do you want to stay in this match or exit and return to Quick Match?"
        cancelText="Stay in Match"
        confirmText="Exit Match"
        busy={isExiting}
        onCancel={() => {
          if (!isExiting) {
            playGameplaySfx('ui', soundEnabledRef.current);
            setShowExitModal(false);
          }
        }}
        onConfirm={() => {
          playGameplaySfx('ui', soundEnabledRef.current);
          stopGameplaySfx();
          void confirmLeave();
        }}
      />

      <ConnectionLostModal
        visible={showConnectionPopup && !ranking}
        reconnecting={isReconnecting}
        errorMessage={reconnectError}
        onReconnect={() => {
          playGameplaySfx('ui', soundEnabledRef.current);
          void handleManualReconnect();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#071E54',
    paddingTop: 14,
    paddingHorizontal: 10,
    justifyContent: 'space-between',
    paddingBottom: 14,
  },
  rootLandscape: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  landscapeBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  landscapeSide: {
    flex: 1,
    height: '100%',
    justifyContent: 'space-between',
  },
  turnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#05153D',
    borderWidth: 1.5,
    borderColor: '#F5C542',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 8,
  },
  turnDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  turnText: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 13,
  },
  playersStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B3F8F',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2B6FC9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
    maxWidth: '46%',
  },
  playerChipActive: {
    borderColor: '#F5C542',
    backgroundColor: '#1452B3',
  },
  chipDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  chipText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },
  boardCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topHudWrap: {
    position: 'relative',
    zIndex: 20,
  },
  topOverlay: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 4,
    gap: 4,
    zIndex: 30,
  },
  bottomHudWrap: {
    gap: 4,
  },
  landscapeMain: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  bottomDiceBar: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    paddingVertical: 4,
  },
  seatCard: {
    backgroundColor: '#0D52B8',
    borderColor: GOLD,
    borderWidth: 2,
    height: undefined,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 7,
  },
  seatCardRight: { alignItems: 'flex-end' },
  seatRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  seatRowRight: { flexDirection: 'row-reverse' },
  seatCardTurn: { borderColor: '#FFF3B0', elevation: 8 },
  seatMeta: { alignItems: 'center', flex: 0, alignSelf: 'stretch' },
  diceEmptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  diceEmpty: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#E9DDEB',
    borderWidth: 1.5,
    borderColor: GOLD,
  },
  diceDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  diceIndicatorDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#1E3A8A',
    borderWidth: 0.5,
    borderColor: '#60A5FA',
  },
  diceIndicatorDotActive: {
    backgroundColor: '#22C55E',
    borderColor: '#86EFAC',
  },
  cornerSpacer: {
    flex: 1,
    maxWidth: 162,
    height: 54,
  },
  cornerPlayerCard: {
    flex: 1,
    maxWidth: 162,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(6, 22, 62, 0.78)',
    borderWidth: 1.5,
    borderColor: 'rgba(43, 111, 201, 0.7)',
  },
  cornerPlayerCardRight: {
    justifyContent: 'flex-end',
  },
  cornerPlayerCardActive: {
    borderColor: GOLD,
    backgroundColor: 'rgba(13, 47, 118, 0.92)',
  },
  cornerAvatarFrame: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 2,
    backgroundColor: '#0B3F8F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cornerMeta: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  cornerMetaRight: {
    alignItems: 'flex-end',
  },
  cornerName: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  cornerColorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cornerColorRowRight: {
    justifyContent: 'flex-end',
  },
  cornerColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  cornerTurnBadge: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: GOLD,
  },
  cornerRankText: {
    color: GOLD,
    fontFamily: FONTS.display,
    fontSize: 11,
  },
  cornerStatusTag: {
    position: 'absolute',
    bottom: -5,
    backgroundColor: '#061638',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 5,
    paddingHorizontal: 3,
  },
  cornerStatusText: {
    color: '#E0F2FE',
    fontSize: 8,
    fontFamily: FONTS.bold,
  },
  cornerArrowWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 14,
  },
  cornerArrowText: {
    color: GOLD,
    fontSize: 13,
    fontWeight: '900',
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B3F8F',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  diceWrap: {
    width: 62,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rollBtn: {
    flex: 1,
    backgroundColor: '#F5C542',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFF0B8',
  },
  rollBtnDisabled: {
    opacity: 0.55,
  },
  rollBtnText: {
    color: '#071E54',
    fontWeight: '900',
    fontSize: 14,
  },
  seqLabel: {
    color: '#B8D0F5',
    fontSize: 10,
    fontWeight: '700',
  },
  resultsCard: {
    backgroundColor: '#0B3F8F',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#F5C542',
    padding: 14,
    gap: 8,
  },
  resultsTitle: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 16,
    textAlign: 'center',
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#072C68',
    padding: 8,
    borderRadius: 8,
  },
  rankText: {
    color: '#F5C542',
    fontWeight: '900',
    fontSize: 14,
    width: 28,
  },
  rankName: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  reconnectingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#69131D',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F87171',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  reconnectingText: {
    color: '#FEE2E2',
    fontWeight: '700',
    fontSize: 12,
    flex: 1,
  },
  retryBtn: {
    backgroundColor: '#F5C542',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retryBtnText: {
    color: '#071E54',
    fontWeight: '900',
    fontSize: 11,
  },
  infoBanner: {
    backgroundColor: '#0C4663',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#38BDF8',
    padding: 8,
  },
  infoText: {
    color: '#E0F2FE',
    fontWeight: '700',
    fontSize: 12,
    textAlign: 'center',
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 34,
    gap: 6,
    marginTop: 2,
  },
  chatButtonsWrap: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    flexWrap: 'nowrap',
  },
  chatChip: {
    backgroundColor: '#0B2B78',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chatChipText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '800',
  },
  chatBubble: {
    flex: 1,
    backgroundColor: '#1E3A8A',
    borderWidth: 1,
    borderColor: '#F5C542',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chatBubbleText: {
    color: '#FFF3B0',
    fontSize: 12,
    fontWeight: '800',
  },
  chatMuteBtn: {
    backgroundColor: '#0A286E',
    borderWidth: 1,
    borderColor: '#D4AF37',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  chatMuteText: {
    color: '#FFE49E',
    fontSize: 10,
    fontWeight: '900',
  },
  modeBanner: {
    backgroundColor: '#0A286E',
    borderWidth: 1,
    borderColor: '#F5C542',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'center',
    marginTop: 2,
  },
  modeBannerText: {
    color: '#FFE49E',
    fontSize: 11,
    fontWeight: '900',
  },
  panelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  landscapeSideCol: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  turnHintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(6, 22, 62, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.5)',
  },
  turnHintText: {
    color: '#FFE49E',
    fontFamily: FONTS.bold,
    fontSize: 12,
    flex: 1,
  },
});