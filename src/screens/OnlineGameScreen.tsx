import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  BackHandler,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  useWindowDimensions,
  View,
} from 'react-native';
import ExitConfirmationModal from '../components/ExitConfirmationModal';
import LudoBoard from '../components/LudoBoard';
import { BoardToken, type TokenAnim } from '../components/Token';
import TokenFinishBurst, {
  type TokenFinishEvent,
} from '../components/TokenFinishBurst';
import { Dice3D } from '../components/Dice';
import LevelUpOverlay from '../components/LevelUpOverlay';
import WinnerScreen from './WinnerScreen';
import { ORDER, PColor, tokenXY } from '../game/gameLogic';
import {
  realtimeClient,
  type ChatEmojiEvent,
  type ChatQuickEvent,
  type MatchFinishedEvent,
  type MatchPlayerInfo,
  type MatchRankingEntry,
  type MatchStartEvent,
  type MatchStateSnapshot,
  type RealtimeConnectionState,
} from '../services/realtimeClient';
import { blockUser, submitAbuseReport } from '../services/socialApi';
import { trackAnalyticsEvent, useSettings } from '../services/settingsStorage';

export type OnlineGameScreenProps = {
  initialMatch: MatchStartEvent;
  currentUserId: string;
  accessToken?: string | null;
  onExit: () => void;
  onRematch?: () => void;
};

const QUICK_CHATS = [
  { id: 'qc_gl', label: 'Good luck!' },
  { id: 'qc_nice', label: 'Nice!' },
  { id: 'qc_oops', label: 'Oops!' },
  { id: 'qc_hurry', label: 'Hurry!' },
  { id: 'qc_gg', label: 'GG!' },
];

const QUICK_EMOJIS = [
  { id: 'em_clap', emoji: '👏' },
  { id: 'em_fire', emoji: '🔥' },
  { id: 'em_laugh', emoji: '😂' },
  { id: 'em_crown', emoji: '👑' },
];

const COLOR_HEX: Record<PColor, string> = {
  red: '#E02424',
  green: '#16A34A',
  yellow: '#EAB308',
  blue: '#2563EB',
};

export default function OnlineGameScreen({
  initialMatch,
  currentUserId,
  accessToken = null,
  onExit,
  onRematch,
}: OnlineGameScreenProps) {
  const { width, height } = useWindowDimensions();
  const boardSize = Math.min(width - 20, height * 0.56, 420);
  const unit = boardSize / 15;
  const tokSize = unit * 0.92;

  const [matchState, setMatchState] = useState<MatchStateSnapshot>(
    initialMatch.state,
  );
  const [players, setPlayers] = useState<
    (MatchPlayerInfo & { autoplay?: boolean })[]
  >(initialMatch.players);
  const [tokenFinishEvt, setTokenFinishEvt] =
    useState<TokenFinishEvent | null>(null);
  const [turnId, setTurnId] = useState<string>(initialMatch.turnId);
  const [turnDeadline, setTurnDeadline] = useState<number>(
    initialMatch.turnDeadline,
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    Math.max(0, Math.ceil((initialMatch.turnDeadline - Date.now()) / 1000)),
  );
  const [connState, setConnState] = useState<RealtimeConnectionState>(() =>
    realtimeClient.getState?.() ?? 'connected',
  );
  const [seq, setSeq] = useState<number>(initialMatch.seq);
  const [diceValue, setDiceValue] = useState<number>(
    initialMatch.state.dice ?? 1,
  );
  const [isRolling, setIsRolling] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [ranking, setRanking] = useState<MatchRankingEntry[] | null>(null);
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

  const actionLockRef = useRef(false);
  const seqRef = useRef(initialMatch.seq);
  const animatingTokenRef = useRef<string | null>(null);
  const activeStepAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const tokenPulse = useRef(new Animated.Value(1)).current;

  const myColor = initialMatch.color;
  const activeTurnColor = matchState.activeColors[matchState.turnIdx];
  const isMyTurn =
    matchState.phase !== 'over' && activeTurnColor === myColor;

  // Build persistent Animated.ValueXY/Value refs for all 16 tokens
  const tokenAnims = useMemo(() => {
    const map = {} as Record<PColor, TokenAnim[]>;
    for (const c of ORDER) {
      map[c] = [0, 1, 2, 3].map(idx => {
        const [bx, by] = tokenXY(c, idx, initialMatch.state.tokens[c][idx]);
        const px = bx * unit - tokSize / 2;
        const py = by * unit - tokSize / 2;
        const xVal = new Animated.Value(px);
        const yVal = new Animated.Value(py);
        return {
          x: xVal,
          y: yVal,
          hop: new Animated.Value(0),
          tx: bx,
          ty: by,
          u: unit,
          tX: xVal,
          tY: yVal,
        };
      });
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMatch.matchId]);

  // Synchronize animated token coordinates whenever authoritative state or boardSize updates
  useEffect(() => {
    for (const c of ORDER) {
      for (let i = 0; i < 4; i += 1) {
        if (animatingTokenRef.current === `${c}-${i}`) continue;
        const [bx, by] = tokenXY(c, i, matchState.tokens[c][i]);
        const anim = tokenAnims[c][i];
        anim.tx = bx;
        anim.ty = by;
        anim.u = unit;
        anim.x.setValue(bx * unit - tokSize / 2);
        anim.y.setValue(by * unit - tokSize / 2);
      }
    }
  }, [matchState.tokens, tokSize, tokenAnims, unit]);

  useEffect(() => {
    return () => {
      activeStepAnimRef.current?.stop();
      animatingTokenRef.current = null;
    };
  }, []);

  useEffect(() => {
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
  }, [tokenPulse]);

  const applySeqUpdate = useCallback(
    (
      incomingSeq: number,
      nextState?: MatchStateSnapshot,
      nextTurnId?: string,
      nextDeadline?: number,
    ) => {
      if (incomingSeq < seqRef.current) return false;
      seqRef.current = incomingSeq;
      setSeq(incomingSeq);
      if (nextState) {
        setMatchState(nextState);
        if (nextState.dice != null) {
          setDiceValue(nextState.dice);
        }
      }
      if (nextTurnId) {
        setTurnId(nextTurnId);
      }
      if (typeof nextDeadline === 'number') {
        setTurnDeadline(nextDeadline);
      }
      return true;
    },
    [],
  );

  // Authoritative turn timer countdown
  useEffect(() => {
    if (matchState.phase === 'over' || ranking) return;
    const update = () => {
      setRemainingSeconds(
        Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000)),
      );
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [matchState.phase, ranking, turnDeadline]);

  // AppState foreground resync + connection state recovery
  useEffect(() => {
    const offConn = realtimeClient.onConnectionStateChange?.(next => {
      setConnState(next);
      if (next === 'connected' && !ranking) {
        void realtimeClient.resyncMatch({
          matchId: initialMatch.matchId,
          lastSeq: seqRef.current,
        });
      }
    });

    const appSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active' && !ranking) {
        void realtimeClient.resyncMatch({
          matchId: initialMatch.matchId,
          lastSeq: seqRef.current,
        });
      }
    });

    return () => {
      offConn?.();
      appSub.remove();
    };
  }, [initialMatch.matchId, ranking]);

  useEffect(() => {
    const offDice = realtimeClient.onMatchDiceRolled(evt => {
      if (evt.matchId !== initialMatch.matchId) return;
      setIsRolling(false);
      setDiceValue(evt.value);
      applySeqUpdate(evt.seq, evt.state, evt.turnId);
      if (evt.threeSixesForfeit) {
        setStatusBanner(
          `${evt.color.toUpperCase()} rolled three 6s — turn forfeited.`,
        );
      } else if (evt.auto) {
        setStatusBanner(
          `${evt.color.toUpperCase()} timed out — auto-rolled ${evt.value}.`,
        );
      } else if (evt.legalMoves.length === 0) {
        setStatusBanner(
          `${evt.color.toUpperCase()} rolled ${evt.value} — no legal moves.`,
        );
      } else {
        setStatusBanner(null);
      }
    });

    const offMove = realtimeClient.onMatchTokenMoved(evt => {
      if (evt.matchId !== initialMatch.matchId) return;

      if (evt.steps && evt.steps.length > 0) {
        const key = `${evt.color}-${evt.tokenIndex}`;
        const anim = tokenAnims[evt.color]?.[evt.tokenIndex];
        if (anim) {
          activeStepAnimRef.current?.stop();
          animatingTokenRef.current = key;
          const stepAnims = evt.steps.map(stepPos => {
            const [bx, by] = tokenXY(evt.color, evt.tokenIndex, stepPos);
            return Animated.parallel([
              Animated.timing(anim.x, {
                toValue: bx * unit - tokSize / 2,
                duration: 140,
                useNativeDriver: true,
              }),
              Animated.timing(anim.y, {
                toValue: by * unit - tokSize / 2,
                duration: 140,
                useNativeDriver: true,
              }),
              Animated.sequence([
                Animated.timing(anim.hop, {
                  toValue: 1,
                  duration: 70,
                  useNativeDriver: true,
                }),
                Animated.timing(anim.hop, {
                  toValue: 0,
                  duration: 70,
                  useNativeDriver: true,
                }),
              ]),
            ]);
          });
          const seqAnim = Animated.sequence(stepAnims);
          activeStepAnimRef.current = seqAnim;
          seqAnim.start(() => {
            if (animatingTokenRef.current === key) {
              animatingTokenRef.current = null;
            }
          });
        }
      }

      if (evt.to === 57) {
        setTokenFinishEvt({
          id: Date.now(),
          color: evt.color,
          tokenIndex: evt.tokenIndex,
        });
      }

      applySeqUpdate(evt.seq, evt.state, evt.turnId);
      if (evt.auto) {
        setStatusBanner(`${evt.color.toUpperCase()} auto-moved on timeout.`);
      } else if (evt.captured.length > 0) {
        setStatusBanner(`${evt.color.toUpperCase()} captured an opponent!`);
      } else if (evt.extraTurn) {
        setStatusBanner(`${evt.color.toUpperCase()} earned an extra turn!`);
      } else {
        setStatusBanner(null);
      }
    });

    const offTurn = realtimeClient.onMatchTurnChanged(evt => {
      if (evt.matchId !== initialMatch.matchId) return;
      applySeqUpdate(evt.seq, undefined, evt.turnId, evt.turnDeadline);
    });

    const offState = realtimeClient.onMatchState(evt => {
      if (evt.matchId !== initialMatch.matchId) return;
      applySeqUpdate(evt.seq, evt.state, evt.turnId, evt.turnDeadline);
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
      setRanking(evt.ranking);
    });

    const offPlayerStatus = realtimeClient.onMatchPlayerStatus(evt => {
      if (evt.matchId !== initialMatch.matchId) return;
      if (evt.status === 'autoplay') {
        setStatusBanner('A player went AFK — auto-play enabled.');
      }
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
      offDice();
      offMove();
      offTurn();
      offState();
      offFinish();
      offPlayerStatus();
    };
  }, [applySeqUpdate, currentUserId, initialMatch.matchId, tokSize, tokenAnims, unit]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (matchState.phase === 'over' || ranking) {
        onExit();
        return true;
      }
      setShowExitModal(true);
      return true;
    });
    return () => sub.remove();
  }, [matchState.phase, onExit, ranking]);

  const handleRoll = async () => {
    if (actionLockRef.current || !isMyTurn || matchState.phase !== 'roll') {
      return;
    }
    actionLockRef.current = true;
    setIsPending(true);
    setIsRolling(true);
    setErrorMsg(null);
    try {
      const res = await realtimeClient.rollMatchDice({
        matchId: initialMatch.matchId,
        turnId,
      });
      if (!res.ok) {
        setIsRolling(false);
        setErrorMsg(res.message);
        if (res.code === 'STALE_TURN') {
          await realtimeClient.resyncMatch({
            matchId: initialMatch.matchId,
            lastSeq: seqRef.current,
          });
        }
        return;
      }
      setIsRolling(false);
      if (settings.vibrationEnabled) {
        Vibration.vibrate(25);
      }
      setDiceValue(res.value);
      applySeqUpdate(res.seq, res.state, res.turnId);
    } finally {
      actionLockRef.current = false;
      setIsPending(false);
      setIsRolling(false);
    }
  };

  const handleTokenPress = async (color: PColor, tokenIndex: number) => {
    if (
      actionLockRef.current ||
      !isMyTurn ||
      matchState.phase !== 'move' ||
      color !== myColor ||
      !matchState.validMoves.includes(tokenIndex)
    ) {
      return;
    }

    actionLockRef.current = true;
    setIsPending(true);
    setErrorMsg(null);
    try {
      const res = await realtimeClient.moveMatchToken({
        matchId: initialMatch.matchId,
        turnId,
        tokenIndex,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
        if (res.code === 'STALE_TURN') {
          await realtimeClient.resyncMatch({
            matchId: initialMatch.matchId,
            lastSeq: seqRef.current,
          });
        }
        return;
      }
      applySeqUpdate(res.seq, res.state, res.turnId);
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
    setErrorMsg(null);
    try {
      const res = await realtimeClient.resyncMatch({
        matchId: initialMatch.matchId,
        lastSeq: seqRef.current,
      });
      if (!res.ok) {
        setErrorMsg(res.message);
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

  const confirmLeave = async () => {
    setShowExitModal(false);
    await realtimeClient.leaveMatch({ matchId: initialMatch.matchId });
    onExit();
  };

  const [chatMuted, setChatMuted] = useState(false);
  const { settings } = useSettings(accessToken);
  const [chatBanner, setChatBanner] = useState<string | null>(null);
  const [matchRemainingSec, setMatchRemainingSec] = useState<number | null>(
    matchState.matchDeadline
      ? Math.max(0, Math.ceil((matchState.matchDeadline - Date.now()) / 1000))
      : null,
  );
  const chatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!matchState.matchDeadline) {
      setMatchRemainingSec(null);
      return;
    }
    const update = () => {
      setMatchRemainingSec(
        Math.max(0, Math.ceil(((matchState.matchDeadline ?? 0) - Date.now()) / 1000)),
      );
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [matchState.matchDeadline]);

  useEffect(() => {
    const showBubble = (msg: string) => {
      if (chatMuted) return;
      setChatBanner(msg);
      if (chatTimerRef.current) clearTimeout(chatTimerRef.current);
      chatTimerRef.current = setTimeout(() => setChatBanner(null), 3200);
    };
    const u1 = realtimeClient.onChatQuick((evt: ChatQuickEvent) => {
      if (evt.matchId !== initialMatch.matchId) return;
      showBubble(`${evt.displayName}: ${evt.text}`);
    });
    const u2 = realtimeClient.onChatEmoji((evt: ChatEmojiEvent) => {
      if (evt.matchId !== initialMatch.matchId) return;
      showBubble(`${evt.displayName}: ${evt.emoji}`);
    });
    return () => {
      u1();
      u2();
      if (chatTimerRef.current) clearTimeout(chatTimerRef.current);
    };
  }, [chatMuted, initialMatch.matchId]);

  const handleReportOpponent = () => {
    const opp = players.find(p => p.userId !== currentUserId);
    if (!opp || !accessToken) {
      Alert.alert('Report', 'Unable to report opponent right now.');
      return;
    }
    Alert.alert(
      'Moderate Opponent',
      `Report or block ${opp.displayName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Report',
          onPress: async () => {
            try {
              await submitAbuseReport(accessToken, {
                targetUserId: opp.userId,
                matchId: initialMatch.matchId,
                reason: 'In-match misconduct',
              });
              Alert.alert('Reported', 'Thank you. Our moderation team will review this match.');
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Report failed.');
            }
          },
        },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            try {
              await blockUser(accessToken, opp.userId, 'Blocked from match');
              Alert.alert('Blocked', `${opp.displayName} has been blocked.`);
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Block failed.');
            }
          },
        },
      ],
    );
  };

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

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <TouchableOpacity
          testID="online-game-back-btn"
          style={styles.topBtn}
          onPress={() => {
            if (matchState.phase === 'over' || ranking) {
              onExit();
            } else {
              setShowExitModal(true);
            }
          }}
        >
          <Text style={styles.topBtnText}>
            {matchState.phase === 'over' || ranking ? 'EXIT' : 'FORFEIT'}
          </Text>
        </TouchableOpacity>
        <View style={styles.turnPill}>
          <View
            style={[
              styles.turnDot,
              { backgroundColor: COLOR_HEX[activeTurnColor] },
            ]}
          />
          <Text testID="online-turn-label" style={styles.turnText}>
            {isMyTurn
              ? `YOUR TURN • ${remainingSeconds}s`
              : `${activeTurnColor.toUpperCase()}'S TURN • ${remainingSeconds}s`}
          </Text>
        </View>
        <TouchableOpacity
          testID="online-resync-btn"
          style={styles.topBtn}
          disabled={isPending}
          onPress={() => void handleResync()}
        >
          <Text style={styles.topBtnText}>SYNC</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.playersStrip}>
        {players.map(p => {
          const active = p.color === activeTurnColor;
          return (
            <View
              key={p.userId}
              style={[styles.playerChip, active && styles.playerChipActive]}
            >
              <View
                style={[styles.chipDot, { backgroundColor: COLOR_HEX[p.color] }]}
              />
              <Text style={styles.chipText} numberOfLines={1}>
                {p.userId === currentUserId ? 'You' : p.displayName}
                {p.left
                  ? ' (Left)'
                  : p.autoplay
                    ? ' (Auto)'
                    : !p.connected
                      ? ' (Reconn)'
                      : ''}
              </Text>
            </View>
          );
        })}
      </View>

      {(connState === 'disconnected' || connState === 'error') && (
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
      )}

      {errorMsg && (
        <View testID="online-game-error" style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}

      {statusBanner && !errorMsg && (
        <View style={styles.infoBanner}>
          <Text style={styles.infoText}>{statusBanner}</Text>
        </View>
      )}

      <View style={styles.boardCenter}>
        <View style={{ width: boardSize, height: boardSize }}>
          <LudoBoard size={boardSize} />
          {matchState.activeColors.map(c =>
            [0, 1, 2, 3].map(idx => {
              const movable =
                isMyTurn &&
                matchState.phase === 'move' &&
                c === myColor &&
                matchState.validMoves.includes(idx);
              return (
                <BoardToken
                  key={`${c}-${idx}`}
                  color={c}
                  tokenIndex={idx}
                  anim={tokenAnims[c][idx]}
                  width={tokSize}
                  height={tokSize}
                  zIndex={movable ? 20 : 10}
                  movable={movable}
                  canTap={movable && !isPending}
                  tokenPulse={tokenPulse}
                  onPress={(col, ti) => void handleTokenPress(col, ti)}
                />
              );
            }),
          )}
          {tokenFinishEvt && (
            <TokenFinishBurst
              event={tokenFinishEvt}
              unit={unit}
              onComplete={() => setTokenFinishEvt(null)}
            />
          )}
        </View>
      </View>

      {ranking && ranking.length === 0 ? (
        <View testID="online-match-abandoned" style={styles.resultsCard}>
          <Text style={styles.resultsTitle}>MATCH ABANDONED</Text>
          <Text style={styles.infoText}>
            All active players disconnected. No winner was declared.
          </Text>
          <TouchableOpacity
            testID="online-abandoned-home-btn"
            style={styles.rollBtn}
            onPress={onExit}
          >
            <Text style={styles.rollBtnText}>BACK TO HOME</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.controlsBar}>
          <View style={styles.diceWrap}>
            <Dice3D value={diceValue} rolling={isRolling} size={58} />
          </View>
          <TouchableOpacity
            testID="online-roll-btn"
            style={[
              styles.rollBtn,
              (!isMyTurn || matchState.phase !== 'roll' || isPending) &&
                styles.rollBtnDisabled,
            ]}
            disabled={!isMyTurn || matchState.phase !== 'roll' || isPending}
            onPress={() => void handleRoll()}
          >
            <Text style={styles.rollBtnText}>
              {isPending
                ? 'WAIT...'
                : !isMyTurn
                  ? 'OPPONENT TURN'
                  : matchState.phase === 'move'
                    ? `PICK TOKEN (${diceValue})`
                    : 'ROLL DICE'}
            </Text>
          </TouchableOpacity>
          <Text style={styles.seqLabel}>seq #{seq}</Text>
        </View>
      )}

      {matchRemainingSec !== null ? (
        <View style={styles.modeBanner}>
          <Text style={styles.modeBannerText}>
            QUICK MODE • {Math.floor(matchRemainingSec / 60)}:
            {String(matchRemainingSec % 60).padStart(2, '0')} LEFT
          </Text>
        </View>
      ) : (initialMatch.rulesetId === 'master@1' ||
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

      <View style={styles.chatRow}>
        {chatBanner ? (
          <View style={styles.chatBubble}>
            <Text style={styles.chatBubbleText} numberOfLines={1}>
              {chatBanner}
            </Text>
          </View>
        ) : (
          <View style={styles.chatButtonsWrap}>
            {QUICK_CHATS.slice(0, 3).map(qc => (
              <TouchableOpacity
                key={qc.id}
                style={styles.chatChip}
                onPress={() =>
                  void realtimeClient.sendQuickChat({
                    matchId: initialMatch.matchId,
                    messageId: qc.id,
                  })
                }
              >
                <Text style={styles.chatChipText}>{qc.label}</Text>
              </TouchableOpacity>
            ))}
            {QUICK_EMOJIS.slice(0, 3).map(em => (
              <TouchableOpacity
                key={em.id}
                style={styles.chatChip}
                onPress={() =>
                  void realtimeClient.sendEmojiReaction({
                    matchId: initialMatch.matchId,
                    emojiId: em.id,
                  })
                }
              >
                <Text style={styles.chatChipText}>{em.emoji}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        <TouchableOpacity
          style={styles.chatMuteBtn}
          onPress={() => setChatMuted(m => !m)}
        >
          <Text style={styles.chatMuteText}>{chatMuted ? 'UNMUTE' : 'MUTE'}</Text>
        </TouchableOpacity>
        {accessToken ? (
          <TouchableOpacity
            style={styles.chatMuteBtn}
            onPress={handleReportOpponent}
          >
            <Text style={styles.chatMuteText}>REPORT</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <ExitConfirmationModal
        visible={showExitModal}
        title="Leave Online Match?"
        message="Leaving an active online match counts as a forfeit. Are you sure?"
        confirmText="Forfeit"
        cancelText="Stay"
        onCancel={() => setShowExitModal(false)}
        onConfirm={() => void confirmLeave()}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBtn: {
    backgroundColor: '#0B3F8F',
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  topBtnText: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 12,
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
    alignItems: 'center',
    justifyContent: 'center',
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
  errorBanner: {
    backgroundColor: '#69131D',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F87171',
    padding: 8,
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
  errorText: {
    color: '#FEE2E2',
    fontWeight: '700',
    fontSize: 12,
    textAlign: 'center',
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
    gap: 6,
    marginTop: 4,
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
});
