import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import TournamentsScreen from './TournamentsScreen';
import {
  fetchModesConfig,
  fetchTiersConfig,
  type GameModeConfig,
  type MatchTierConfig,
} from '../services/walletApi';
import {
  realtimeClient,
  type MatchStartEvent,
  type QueueStatusEvent,
  type RoomColor,
  type RoomUpdateEvent,
} from '../services/realtimeClient';

export type OnlineLobbyMode = 'quickMatch' | 'privateRoom';

export type OnlineLobbyScreenProps = {
  initialMode: OnlineLobbyMode;
  currentUserId: string;
  userCoins?: number;
  accessToken?: string | null;
  onBack: () => void;
  onMatchStart?: (match: MatchStartEvent) => void;
};

const COLOR_HEX: Record<RoomColor, string> = {
  red: '#E02424',
  green: '#16A34A',
  yellow: '#EAB308',
  blue: '#2563EB',
};

const FRIENDLY_ERROR: Record<string, string> = {
  ROOM_FULL: 'This room is already full.',
  ROOM_NOT_FOUND: 'Room not found. Please check the code and try again.',
  ROOM_EXPIRED: 'This private room has expired.',
  ALREADY_IN_MATCH: 'You are already in an active queue or room.',
  INSUFFICIENT_PLAYERS: 'At least 2 players are required to start.',
  PLAYERS_NOT_READY: 'All players must be ready before starting.',
  UNAUTHORIZED: 'Only the room host can perform that action.',
  CONNECTION_ERROR: 'Not connected to the game server. Please try again.',
  INSUFFICIENT_COINS: 'Not enough coins for this table.',
  FEATURE_DISABLED: 'Paid coin tables are currently disabled.',
};

export default function OnlineLobbyScreen({
  initialMode,
  currentUserId,
  userCoins = 0,
  accessToken = null,
  onBack,
  onMatchStart,
}: OnlineLobbyScreenProps) {
  const [tab, setTab] = useState<OnlineLobbyMode>(initialMode);
  const [showTournaments, setShowTournaments] = useState(false);
  const [playerCount, setPlayerCount] = useState<2 | 4>(2);
  const [tiers, setTiers] = useState<MatchTierConfig[]>([]);
  const [modes, setModes] = useState<GameModeConfig[]>([
    {
      id: 'classic@1',
      name: 'Classic',
      description: 'Traditional 4-token Ludo rules.',
      enabled: true,
      tokensPerPlayer: 4,
      timeLimitSeconds: null,
      xpMultiplier: 1,
      rewardMultiplier: 1,
    },
  ]);
  const [selectedModeId, setSelectedModeId] = useState<string>('classic@1');
  const [liveTiersEnabled, setLiveTiersEnabled] = useState(false);
  const [tiersLoading, setTiersLoading] = useState(false);
  const [selectedTierId, setSelectedTierId] = useState<string>('free');
  const [showEntryConfirm, setShowEntryConfirm] = useState(false);
  const [showLowCoinsModal, setShowLowCoinsModal] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [queueState, setQueueState] = useState<QueueStatusEvent | null>(null);
  const [room, setRoom] = useState<RoomUpdateEvent | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const actionLockRef = useRef(false);

  const mapError = useCallback((code?: string, fallback?: string) => {
    if (code && FRIENDLY_ERROR[code]) {
      return FRIENDLY_ERROR[code];
    }
    return fallback || 'Something went wrong. Please try again.';
  }, []);

  useEffect(() => {
    const offQueue = realtimeClient.onQueueStatus(evt => {
      setQueueState(evt);
      if (evt.state === 'timeout') {
        setErrorMsg(evt.message || 'No opponents found. Queue timed out.');
      } else if (evt.state === 'cancelled') {
        setInfoMsg('Matchmaking cancelled.');
      } else if (evt.state === 'matched') {
        setErrorMsg(null);
      }
    });

    const offRoom = realtimeClient.onRoomUpdate(evt => {
      setRoom(evt);
      if (evt.state === 'expired') {
        setErrorMsg('Private room expired due to inactivity.');
      }
    });

    const offKicked = realtimeClient.onRoomKicked(evt => {
      setRoom(null);
      setErrorMsg(evt.reason || `Removed from room ${evt.code}.`);
    });

    const offMatchStart = realtimeClient.onMatchStart(evt => {
      onMatchStart?.(evt);
    });

    return () => {
      offQueue();
      offRoom();
      offKicked();
      offMatchStart();
    };
  }, [onMatchStart]);

  useEffect(() => {
    let active = true;
    setTiersLoading(true);
    fetchTiersConfig()
      .then(cfg => {
        if (!active) return;
        setTiers(cfg.tiers || []);
        setLiveTiersEnabled(Boolean(cfg.liveCoinTiersEnabled));
      })
      .catch(() => {
        // Keep free tier available even if tier config fetch fails
      })
      .finally(() => {
        if (active) setTiersLoading(false);
      });
    fetchModesConfig()
      .then(cfg => {
        if (!active || !cfg?.modes?.length) return;
        setModes(cfg.modes);
      })
      .catch(() => {
        // Keep Classic fallback when offline/unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const handleBackPress = useCallback(async () => {
    if (actionLockRef.current) return;
    if (queueState?.state === 'searching') {
      actionLockRef.current = true;
      await realtimeClient.cancelQueue();
      actionLockRef.current = false;
    }
    if (room && room.state === 'waiting') {
      actionLockRef.current = true;
      await realtimeClient.leaveRoom({ code: room.code });
      actionLockRef.current = false;
    }
    onBack();
  }, [onBack, queueState?.state, room]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void handleBackPress();
      return true;
    });
    return () => sub.remove();
  }, [handleBackPress]);

  const runLocked = async (fn: () => Promise<void>) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await fn();
    } finally {
      actionLockRef.current = false;
      setIsBusy(false);
    }
  };

  const selectedTier = tiers.find(t => t.id === selectedTierId);

  const executeJoinQueue = (tierId: string) =>
    runLocked(async () => {
      const res = await realtimeClient.joinQueue({
        players: playerCount,
        tier: tierId,
        rulesetId: selectedModeId,
      });
      if (!res.ok) {
        if (res.code === 'INSUFFICIENT_COINS') {
          setShowLowCoinsModal(true);
        }
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      if (res.status === 'matched' && res.room) {
        setRoom(res.room);
      } else {
        setQueueState({
          state: 'searching',
          waitedMs: 0,
          playersFound: res.playersFound ?? 1,
          playersNeeded: res.playersNeeded ?? playerCount,
        });
      }
    });

  const handleFindMatch = () => {
    if (selectedTier && selectedTier.entryFee > 0) {
      if (!liveTiersEnabled) {
        setErrorMsg('Paid coin tables are currently disabled.');
        return;
      }
      if (userCoins < selectedTier.entryFee) {
        setShowLowCoinsModal(true);
        return;
      }
      setShowEntryConfirm(true);
      return;
    }
    void executeJoinQueue(selectedTierId || 'free');
  };

  const handleCancelQueue = () =>
    runLocked(async () => {
      const res = await realtimeClient.cancelQueue();
      if (!res.ok) {
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      setQueueState({
        state: 'cancelled',
        waitedMs: 0,
        playersFound: 0,
      });
    });

  const handleCreateRoom = () =>
    runLocked(async () => {
      const res = await realtimeClient.createRoom({
        players: playerCount,
        rulesetId: selectedModeId,
      });
      if (!res.ok) {
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      setRoom(res.room);
    });

  const handleJoinRoom = () =>
    runLocked(async () => {
      const code = roomCodeInput.trim().toUpperCase();
      if (code.length < 4) {
        setErrorMsg('Enter a valid room code.');
        return;
      }
      const res = await realtimeClient.joinRoom({ code });
      if (!res.ok) {
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      setRoom(res.room);
    });

  const handleToggleReady = () => {
    if (!room) return;
    const me = room.players.find(p => p.userId === currentUserId);
    const nextReady = !(me?.ready ?? false);
    void runLocked(async () => {
      const res = await realtimeClient.setRoomReady({
        code: room.code,
        ready: nextReady,
      });
      if (!res.ok) {
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      setRoom(res.room);
    });
  };

  const handleSetRoomPlayers = (nextCount: 2 | 4) => {
    if (!room) return;
    void runLocked(async () => {
      const res = await realtimeClient.setRoomPlayers({
        code: room.code,
        players: nextCount,
      });
      if (!res.ok) {
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      setRoom(res.room);
    });
  };

  const handleKick = (targetUserId: string) => {
    if (!room) return;
    void runLocked(async () => {
      const res = await realtimeClient.kickFromRoom({
        code: room.code,
        userId: targetUserId,
      });
      if (!res.ok) {
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      setRoom(res.room);
    });
  };

  const handleStartRoom = () => {
    if (!room) return;
    void runLocked(async () => {
      const res = await realtimeClient.startRoom({ code: room.code });
      if (!res.ok) {
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      setRoom(res.room);
    });
  };

  const handleLeaveRoom = () => {
    if (!room) return;
    void runLocked(async () => {
      const res = await realtimeClient.leaveRoom({ code: room.code });
      if (!res.ok) {
        setErrorMsg(mapError(res.code, res.message));
        return;
      }
      setRoom(null);
      setInfoMsg('Left the room.');
    });
  };

  const handleShareCode = async () => {
    if (!room) return;
    try {
      await Share.share({
        message: `Join my Ludo Arena private room! Code: ${room.code}`,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const isSearching = queueState?.state === 'searching';

  if (showTournaments && accessToken) {
    return (
      <TournamentsScreen
        accessToken={accessToken}
        currentUserId={currentUserId}
        onBack={() => setShowTournaments(false)}
      />
    );
  }
  const meInRoom = room?.players.find(p => p.userId === currentUserId) ?? null;
  const isHost = room?.hostId === currentUserId;
  const allReady =
    Boolean(room) &&
    room!.players.length >= 2 &&
    room!.players.every(p => p.ready);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="lobby-back-btn"
          style={styles.backBtn}
          onPress={() => void handleBackPress()}
          activeOpacity={0.8}
        >
          <Text style={styles.backBtnText}>BACK</Text>
        </TouchableOpacity>
        <Text style={styles.title}>
          {tab === 'quickMatch' ? 'QUICK MATCH' : 'PRIVATE ROOM'}
        </Text>
        {accessToken ? (
          <TouchableOpacity
            accessibilityLabel="Open Tournaments"
            style={styles.smallGoldBtn}
            onPress={() => setShowTournaments(true)}
          >
            <Text style={styles.smallGoldBtnText}>TOURNAMENTS</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {!room && !isSearching && (
        <View style={styles.tabRow}>
          <TouchableOpacity
            testID="tab-quick-match"
            style={[styles.tabBtn, tab === 'quickMatch' && styles.tabBtnActive]}
            onPress={() => {
              setErrorMsg(null);
              setInfoMsg(null);
              setTab('quickMatch');
            }}
          >
            <Text style={styles.tabText}>QUICK MATCH</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="tab-private-room"
            style={[styles.tabBtn, tab === 'privateRoom' && styles.tabBtnActive]}
            onPress={() => {
              setErrorMsg(null);
              setInfoMsg(null);
              setTab('privateRoom');
            }}
          >
            <Text style={styles.tabText}>PRIVATE ROOM</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.content}>
        {errorMsg && (
          <View testID="lobby-error-banner" style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        {infoMsg && !errorMsg && (
          <View style={styles.infoBanner}>
            <Text style={styles.infoText}>{infoMsg}</Text>
          </View>
        )}

        {room ? (
          <View testID="room-card" style={styles.card}>
            <View style={styles.roomHeaderRow}>
              <View>
                <Text style={styles.cardLabel}>
                  {room.kind === 'quick_match'
                    ? 'QUICK MATCH ROOM'
                    : 'PRIVATE ROOM (FREE PLAY)'}
                </Text>
                <Text testID="room-code-display" style={styles.roomCodeText}>
                  {room.code}
                </Text>
              </View>
              {room.kind === 'private' && room.state === 'waiting' && (
                <TouchableOpacity
                  testID="share-room-btn"
                  style={styles.smallGoldBtn}
                  onPress={() => void handleShareCode()}
                >
                  <Text style={styles.smallGoldBtnText}>SHARE</Text>
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.statusSubText}>
              Status: {room.state.toUpperCase()} • Players:{' '}
              {room.players.length}/{room.maxPlayers}
            </Text>

            {room.kind === 'private' &&
              isHost &&
              room.state === 'waiting' && (
                <View style={styles.countRow}>
                  <Text style={styles.sectionLabel}>Room Size:</Text>
                  <TouchableOpacity
                    testID="room-size-2"
                    style={[
                      styles.pillBtn,
                      room.maxPlayers === 2 && styles.pillBtnActive,
                    ]}
                    disabled={isBusy || room.players.length > 2}
                    onPress={() => handleSetRoomPlayers(2)}
                  >
                    <Text style={styles.pillText}>2P</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    testID="room-size-4"
                    style={[
                      styles.pillBtn,
                      room.maxPlayers === 4 && styles.pillBtnActive,
                    ]}
                    disabled={isBusy}
                    onPress={() => handleSetRoomPlayers(4)}
                  >
                    <Text style={styles.pillText}>4P</Text>
                  </TouchableOpacity>
                </View>
              )}

            <View style={styles.playersList}>
              {room.players.map(p => (
                <View key={p.userId} style={styles.playerRow}>
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: COLOR_HEX[p.color] },
                    ]}
                  />
                  <View style={styles.playerMeta}>
                    <Text style={styles.playerName}>
                      {p.displayName}
                      {p.userId === room.hostId ? ' (Host)' : ''}
                      {p.userId === currentUserId ? ' • You' : ''}
                    </Text>
                    <Text style={styles.playerSub}>
                      {p.color.toUpperCase()} •{' '}
                      {p.ready ? 'READY' : 'NOT READY'}
                      {!p.connected ? ' • RECONNECTING' : ''}
                    </Text>
                  </View>
                  {isHost &&
                    room.kind === 'private' &&
                    room.state === 'waiting' &&
                    p.userId !== currentUserId && (
                      <TouchableOpacity
                        testID={`kick-${p.userId}`}
                        style={styles.kickBtn}
                        disabled={isBusy}
                        onPress={() => handleKick(p.userId)}
                      >
                        <Text style={styles.kickBtnText}>KICK</Text>
                      </TouchableOpacity>
                    )}
                </View>
              ))}
            </View>

            {room.state === 'started' && (
              <View testID="match-ready-banner" style={styles.matchedBanner}>
                <Text style={styles.matchedTitle}>MATCH READY</Text>
                <Text style={styles.matchedSub}>
                  Match ID: {room.matchId} • Online board sync arrives in Phase
                  6.
                </Text>
              </View>
            )}

            {room.kind === 'private' && room.state === 'waiting' && (
              <View style={styles.actionsStack}>
                {meInRoom && (
                  <TouchableOpacity
                    testID="toggle-ready-btn"
                    style={styles.secondaryBtn}
                    disabled={isBusy}
                    onPress={handleToggleReady}
                  >
                    <Text style={styles.secondaryBtnText}>
                      {meInRoom.ready ? 'SET NOT READY' : 'MARK READY'}
                    </Text>
                  </TouchableOpacity>
                )}

                {isHost && (
                  <TouchableOpacity
                    testID="start-room-btn"
                    style={[
                      styles.primaryBtn,
                      (!allReady || isBusy) && styles.btnDisabled,
                    ]}
                    disabled={isBusy}
                    onPress={handleStartRoom}
                  >
                    <Text style={styles.primaryBtnText}>START MATCH</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  testID="leave-room-btn"
                  style={styles.dangerBtn}
                  disabled={isBusy}
                  onPress={handleLeaveRoom}
                >
                  <Text style={styles.dangerBtnText}>LEAVE ROOM</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : isSearching ? (
          <View testID="searching-card" style={styles.card}>
            <ActivityIndicator size="large" color="#F5C542" />
            <Text style={styles.searchingTitle}>SEARCHING FOR PLAYERS...</Text>
            <Text testID="searching-count" style={styles.statusSubText}>
              Players found: {queueState?.playersFound ?? 1}/
              {queueState?.playersNeeded ?? playerCount}
            </Text>
            <TouchableOpacity
              testID="cancel-queue-btn"
              style={styles.dangerBtn}
              disabled={isBusy}
              onPress={handleCancelQueue}
            >
              <Text style={styles.dangerBtnText}>CANCEL SEARCH</Text>
            </TouchableOpacity>
          </View>
        ) : tab === 'quickMatch' ? (
          <View testID="quick-match-card" style={styles.card}>
            <Text style={styles.cardLabel}>SELECT PLAYERS</Text>
            <View style={styles.countRow}>
              <TouchableOpacity
                testID="qm-2p-btn"
                style={[
                  styles.pillBtn,
                  playerCount === 2 && styles.pillBtnActive,
                ]}
                onPress={() => setPlayerCount(2)}
              >
                <Text style={styles.pillText}>2 PLAYERS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="qm-4p-btn"
                style={[
                  styles.pillBtn,
                  playerCount === 4 && styles.pillBtnActive,
                ]}
                onPress={() => setPlayerCount(4)}
              >
                <Text style={styles.pillText}>4 PLAYERS</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.cardLabel}>GAME MODE</Text>
            <View style={styles.tiersWrap}>
              {modes.map(m => {
                const active = selectedModeId === m.id;
                const chip = m.timeLimitSeconds
                  ? `${m.tokensPerPlayer} tokens · ${Math.round(m.timeLimitSeconds / 60)} min`
                  : `${m.tokensPerPlayer} tokens`;
                return (
                  <TouchableOpacity
                    key={m.id}
                    testID={`mode-card-${m.id}`}
                    accessibilityLabel={`Select ${m.name} mode`}
                    disabled={!m.enabled}
                    style={[
                      styles.tierCard,
                      active && styles.tierCardActive,
                      !m.enabled && styles.tierCardLocked,
                    ]}
                    onPress={() => setSelectedModeId(m.id)}
                  >
                    <View style={styles.tierTopRow}>
                      <Text style={styles.tierName}>{m.name}</Text>
                      <Text style={styles.tierFee}>
                        {m.enabled ? chip : 'DISABLED'}
                      </Text>
                    </View>
                    <Text style={styles.tierSub}>{m.description}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.cardLabel}>SELECT TABLE</Text>
            {tiersLoading ? (
              <ActivityIndicator size="small" color="#F5C542" />
            ) : (
              <View style={styles.tiersWrap}>
                {tiers.map(tier => {
                  const isPaid = tier.entryFee > 0;
                  const shortCoins = isPaid && userCoins < tier.entryFee;
                  const locked = isPaid && (!liveTiersEnabled || shortCoins);
                  const active = selectedTierId === tier.id;
                  const prizePreview =
                    playerCount === 2
                      ? `Winner: ${tier.payouts2p[0] ?? 0}`
                      : `1st: ${tier.payouts4p[0] ?? 0} • 2nd: ${tier.payouts4p[1] ?? 0}`;
                  return (
                    <TouchableOpacity
                      key={tier.id}
                      testID={`tier-card-${tier.id}`}
                      accessibilityLabel={`Select ${tier.name}`}
                      style={[
                        styles.tierCard,
                        active && styles.tierCardActive,
                        locked && styles.tierCardLocked,
                      ]}
                      onPress={() => setSelectedTierId(tier.id)}
                    >
                      <View style={styles.tierTopRow}>
                        <Text style={styles.tierName}>{tier.name}</Text>
                        <Text style={styles.tierFee}>
                          {tier.entryFee === 0
                            ? 'FREE'
                            : `${tier.entryFee} COINS`}
                        </Text>
                      </View>
                      <Text style={styles.tierSub}>
                        {tier.entryFee === 0 ? 'XP Only • No Stake' : prizePreview}
                        {!liveTiersEnabled && isPaid
                          ? ' • Disabled'
                          : shortCoins
                            ? ' • Insufficient Coins'
                            : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              testID="find-match-btn"
              style={[styles.primaryBtn, isBusy && styles.btnDisabled]}
              disabled={isBusy}
              onPress={handleFindMatch}
            >
              <Text style={styles.primaryBtnText}>
                {isBusy ? 'STARTING...' : 'FIND MATCH'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View testID="private-room-setup" style={styles.card}>
            <Text style={styles.cardLabel}>CREATE PRIVATE ROOM (FREE)</Text>
            <View style={styles.countRow}>
              <TouchableOpacity
                testID="pr-2p-btn"
                style={[
                  styles.pillBtn,
                  playerCount === 2 && styles.pillBtnActive,
                ]}
                onPress={() => setPlayerCount(2)}
              >
                <Text style={styles.pillText}>2 PLAYERS</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="pr-4p-btn"
                style={[
                  styles.pillBtn,
                  playerCount === 4 && styles.pillBtnActive,
                ]}
                onPress={() => setPlayerCount(4)}
              >
                <Text style={styles.pillText}>4 PLAYERS</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              testID="create-room-btn"
              style={[styles.primaryBtn, isBusy && styles.btnDisabled]}
              disabled={isBusy}
              onPress={handleCreateRoom}
            >
              <Text style={styles.primaryBtnText}>CREATE ROOM</Text>
            </TouchableOpacity>

            <View style={styles.divider} />

            <Text style={styles.cardLabel}>JOIN BY ROOM CODE</Text>
            <TextInput
              testID="room-code-input"
              style={styles.codeInput}
              value={roomCodeInput}
              onChangeText={t => setRoomCodeInput(t.toUpperCase())}
              placeholder="ENTER 6-CHAR CODE"
              placeholderTextColor="#8AA8DB"
              autoCapitalize="characters"
              maxLength={6}
            />
            <TouchableOpacity
              testID="join-room-btn"
              style={[styles.secondaryBtn, isBusy && styles.btnDisabled]}
              disabled={isBusy}
              onPress={handleJoinRoom}
            >
              <Text style={styles.secondaryBtnText}>JOIN ROOM</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <Modal visible={showEntryConfirm} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View testID="entry-confirm-modal" style={styles.modalCard}>
            <Text style={styles.modalTitle}>CONFIRM ENTRY</Text>
            <Text style={styles.modalText}>
              {selectedTier?.name} ({playerCount} Players) reserves{' '}
              {selectedTier?.entryFee ?? 0} coins on queue join. Released if
              cancelled before start.
            </Text>
            <View style={styles.countRow}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setShowEntryConfirm(false)}
              >
                <Text style={styles.secondaryBtnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="confirm-paid-join-btn"
                style={styles.primaryBtn}
                onPress={() => {
                  setShowEntryConfirm(false);
                  void executeJoinQueue(selectedTierId);
                }}
              >
                <Text style={styles.primaryBtnText}>JOIN</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showLowCoinsModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View testID="insufficient-coins-modal" style={styles.modalCard}>
            <Text style={styles.modalTitle}>NOT ENOUGH COINS</Text>
            <Text style={styles.modalText}>
              You need {selectedTier?.entryFee ?? 0} coins for{' '}
              {selectedTier?.name}. Play Free Practice or earn coins from Daily
              Rewards, Spin, and Missions.
            </Text>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => {
                setShowLowCoinsModal(false);
                setSelectedTierId('free');
              }}
            >
              <Text style={styles.primaryBtnText}>SWITCH TO FREE TABLE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#071E54',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#D4AF37',
    backgroundColor: '#05153D',
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#D4AF37',
    backgroundColor: '#0B3F8F',
  },
  backBtnText: {
    color: '#FFE49E',
    fontWeight: '800',
    fontSize: 12,
  },
  title: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 18,
    letterSpacing: 1,
  },
  headerSpacer: {
    width: 60,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#1F6FD6',
    backgroundColor: '#0B3F8F',
    alignItems: 'center',
  },
  tabBtnActive: {
    borderColor: '#F5C542',
    backgroundColor: '#124DA8',
  },
  tabText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: '#0B3F8F',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#D4AF37',
    padding: 18,
    gap: 14,
  },
  cardLabel: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 0.8,
  },
  sectionLabel: {
    color: '#D6E6FF',
    fontWeight: '700',
    fontSize: 13,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pillBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#2B6FC9',
    backgroundColor: '#072C68',
    alignItems: 'center',
  },
  pillBtnActive: {
    borderColor: '#F5C542',
    backgroundColor: '#1B5AC2',
  },
  pillText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: '#F5C542',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFF0B8',
  },
  primaryBtnText: {
    color: '#071E54',
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 0.8,
  },
  secondaryBtn: {
    backgroundColor: '#1452B3',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#D4AF37',
  },
  secondaryBtnText: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 14,
  },
  dangerBtn: {
    backgroundColor: '#8E1825',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E57373',
  },
  dangerBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 14,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  codeInput: {
    backgroundColor: '#052256',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#2B6FC9',
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 18,
    letterSpacing: 3,
    textAlign: 'center',
    paddingVertical: 12,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(212, 175, 55, 0.35)',
    marginVertical: 4,
  },
  searchingTitle: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 6,
  },
  statusSubText: {
    color: '#D6E6FF',
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
  },
  roomHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roomCodeText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 28,
    letterSpacing: 4,
    marginTop: 2,
  },
  smallGoldBtn: {
    backgroundColor: '#F5C542',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  smallGoldBtnText: {
    color: '#071E54',
    fontWeight: '900',
    fontSize: 12,
  },
  playersList: {
    gap: 8,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#072C68',
    borderRadius: 10,
    padding: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: '#1F6FD6',
  },
  colorDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  playerMeta: {
    flex: 1,
  },
  playerName: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  playerSub: {
    color: '#B8D0F5',
    fontWeight: '700',
    fontSize: 11,
    marginTop: 2,
  },
  kickBtn: {
    backgroundColor: '#8E1825',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  kickBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 11,
  },
  actionsStack: {
    gap: 10,
    marginTop: 4,
  },
  matchedBanner: {
    backgroundColor: '#125B3A',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#4ADE80',
    padding: 12,
    gap: 4,
  },
  matchedTitle: {
    color: '#DCFCE7',
    fontWeight: '900',
    fontSize: 14,
  },
  matchedSub: {
    color: '#BBF7D0',
    fontWeight: '600',
    fontSize: 12,
  },
  errorBanner: {
    backgroundColor: '#69131D',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#F87171',
    padding: 12,
  },
  errorText: {
    color: '#FEE2E2',
    fontWeight: '700',
    fontSize: 13,
  },
  infoBanner: {
    backgroundColor: '#0C4663',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    padding: 12,
  },
  infoText: {
    color: '#E0F2FE',
    fontWeight: '700',
    fontSize: 13,
  },
  tiersWrap: {
    gap: 8,
  },
  tierCard: {
    backgroundColor: '#072C68',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#2B6FC9',
    padding: 10,
  },
  tierCardActive: {
    borderColor: '#F5C542',
    backgroundColor: '#1452B3',
  },
  tierCardLocked: {
    opacity: 0.72,
  },
  tierTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tierName: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  tierFee: {
    color: '#F5C542',
    fontWeight: '900',
    fontSize: 13,
  },
  tierSub: {
    color: '#B8D0F5',
    fontWeight: '600',
    fontSize: 11,
    marginTop: 3,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 28, 0.78)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#0B3F8F',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#F5C542',
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    color: '#FFE49E',
    fontWeight: '900',
    fontSize: 16,
    textAlign: 'center',
  },
  modalText: {
    color: '#E0F2FE',
    fontWeight: '600',
    fontSize: 13,
    textAlign: 'center',
  },
});
