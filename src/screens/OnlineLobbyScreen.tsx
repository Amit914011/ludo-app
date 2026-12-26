import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Animated, BackHandler, Image, Modal, ScrollView, Share, StyleSheet,
  Text, TouchableOpacity, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import TournamentsScreen from './TournamentsScreen';
import ArcadeBackButton from '../components/ArcadeBackButton';
import { useToast } from '../components/ArenaToast';
import OnlinePlayersPanel from '../components/OnlinePlayersPanel';
import QuickMatchPanel, { MatchmakingScreen, type PlayerCount } from '../components/QuickMatchPanel';
import PrivateRoomPanel, { RoomLobby } from '../components/PrivateRoomPanel';
import TokenColorModal, { TOKEN_COLORS } from '../components/TokenColorModal';
import { FONTS } from '../theme/typography';
import {
  fetchModesConfig, fetchTiersConfig, type GameModeConfig, type MatchTierConfig,
} from '../services/walletApi';
import {
  realtimeClient, type MatchStartEvent, type OnlinePlayerSummary,
  type QueueStatusEvent, type QuickMatchInviteSession, type RoomColor, type RoomUpdateEvent,
} from '../services/realtimeClient';

const BACKGROUND = require('../assets/background.png');
const CROWN_IMG = require('../assets/crown.png');
const FallbackInsetsContext = createContext<{ top?: number; bottom?: number; left?: number; right?: number } | null>(null);

const LobbyBoltIcon = ({ color, size = 16 }: { color: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M13 2 L4 14 H11 L10 22 L20 10 H13 Z" fill={color} />
  </Svg>
);

const LobbyShieldIcon = ({ color, size = 16 }: { color: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 2 L4 5.5 V11.5 C4 16.8 7.4 21.4 12 22.8 C16.6 21.4 20 16.8 20 11.5 V5.5 L12 2 Z" fill={color} />
  </Svg>
);

export type OnlineLobbyMode = 'quickMatch' | 'privateRoom';

export type OnlineLobbyScreenProps = {
  initialMode: OnlineLobbyMode;
  currentUserId: string;
  userCoins?: number;
  accessToken?: string | null;
  exitedMatchIds?: string[];
  onBack: () => void;
  onMatchStart?: (match: MatchStartEvent) => void;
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
  COLOR_TAKEN: 'That token color is already taken in this room. Please choose another.',
  INVALID_COLOR: 'Please select a valid token color.',
  NO_COLORS_AVAILABLE: 'No unique token colors remain in this room.',
};

const CLASSIC_MODE: GameModeConfig = {
  id: 'classic@1',
  name: 'Classic',
  description: 'Traditional 4-token Ludo rules.',
  enabled: true,
  tokensPerPlayer: 4,
  timeLimitSeconds: null,
  xpMultiplier: 1,
  rewardMultiplier: 1,
};

export default function OnlineLobbyScreen({
  initialMode,
  currentUserId,
  userCoins = 0,
  accessToken = null,
  exitedMatchIds = [],
  onBack,
  onMatchStart,
}: OnlineLobbyScreenProps) {
  const { width, height } = useWindowDimensions();
  const rawInsets = useContext(SafeAreaInsetsContext ?? FallbackInsetsContext);
  const insets = {
    top: rawInsets?.top ?? 0,
    left: rawInsets?.left ?? 0,
    right: rawInsets?.right ?? 0,
  };
  const sidePad = Math.max(16, insets.left + 12, insets.right + 12);
  const bgW = Math.max(width, height * (756 / 1344));
  const bgH = Math.max(height, width * (1344 / 756));

  const [tab, setTab] = useState<OnlineLobbyMode>(initialMode);
  const [tabBarW, setTabBarW] = useState(0);
  const tabSlide = useRef(new Animated.Value(initialMode === 'quickMatch' ? 0 : 1)).current;

  useEffect(() => {
    Animated.spring(tabSlide, {
      toValue: tab === 'quickMatch' ? 0 : 1,
      friction: 8,
      tension: 110,
      useNativeDriver: true,
    }).start();
  }, [tab, tabSlide]);

  const [showTournaments, setShowTournaments] = useState(false);
  const [playerCount, setPlayerCount] = useState<PlayerCount>(2);
  const [tiers, setTiers] = useState<MatchTierConfig[]>([]);
  const [modes, setModes] = useState<GameModeConfig[]>([CLASSIC_MODE]);
  const [selectedModeId, setSelectedModeId] = useState('classic@1');
  const [liveTiersEnabled, setLiveTiersEnabled] = useState(false);
  const [tiersLoading, setTiersLoading] = useState(false);
  const [selectedTierId, setSelectedTierId] = useState('free');
  const [showEntryConfirm, setShowEntryConfirm] = useState(false);
  const [showLowCoinsModal, setShowLowCoinsModal] = useState(false);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [queueState, setQueueState] = useState<QueueStatusEvent | null>(null);
  const [room, setRoom] = useState<RoomUpdateEvent | null>(null);
  const { showToast, hideToast } = useToast();
  const [isBusy, setIsBusy] = useState(false);

  const notifyError = useCallback(
    (message: string) => {
      showToast({
        variant: 'error',
        title: 'Quick Match',
        message,
        durationMs: 4200,
      });
    },
    [showToast],
  );

  const notifyInfo = useCallback(
    (message: string) => {
      showToast({
        variant: 'info',
        title: 'Quick Match',
        message,
        durationMs: 2800,
      });
    },
    [showToast],
  );

  const notifySuccess = useCallback(
    (message: string) => {
      showToast({
        variant: 'success',
        title: 'Quick Match',
        message,
        durationMs: 2600,
      });
    },
    [showToast],
  );

  useEffect(() => () => hideToast(), [hideToast]);
  const [showOnlinePlayers, setShowOnlinePlayers] = useState(false);
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerSummary[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [selectedOpponents, setSelectedOpponents] = useState<string[]>([]);
  const [activeInvite, setActiveInvite] = useState<QuickMatchInviteSession | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<QuickMatchInviteSession | null>(null);
  const [roomColor, setRoomColor] = useState<RoomColor | null>(null);
  const [colorModalMode, setColorModalMode] = useState<'create' | 'join' | null>(null);
  const [unavailableRoomColors, setUnavailableRoomColors] = useState<RoomColor[]>([]);
  const actionLockRef = useRef(false);
  const backLockRef = useRef(false);
  const showOnlinePlayersRef = useRef(false);
  showOnlinePlayersRef.current = showOnlinePlayers;
  const activeInviteRef = useRef<QuickMatchInviteSession | null>(null);
  activeInviteRef.current = activeInvite;
  const incomingInviteRef = useRef<QuickMatchInviteSession | null>(null);
  incomingInviteRef.current = incomingInvite;
  const selectedOpponentsRef = useRef<string[]>([]);
  selectedOpponentsRef.current = selectedOpponents;
  const dismissedMatchIdsRef = useRef<Set<string>>(new Set(exitedMatchIds));
  useEffect(() => {
    for (const id of exitedMatchIds) {
      dismissedMatchIdsRef.current.add(id);
    }
  }, [exitedMatchIds]);

  const mapError = useCallback((code?: string, fallback?: string) => {
    if (code && FRIENDLY_ERROR[code]) return FRIENDLY_ERROR[code];
    return fallback || 'Something went wrong. Please try again.';
  }, []);

  useEffect(() => {
    const offQueue = realtimeClient.onQueueStatus(evt => {
      setQueueState(evt);
      if (evt.state === 'timeout') {
        notifyError(evt.message || 'No opponents found. Queue timed out.');
      } else if (evt.state === 'cancelled') {
        notifyInfo('Matchmaking cancelled.');
      } else if (evt.state === 'matched') {
        hideToast();
      }
    });
    const offRoom = realtimeClient.onRoomUpdate(evt => {
      setRoom(evt);
      if (evt.state === 'expired') notifyError('Private room expired due to inactivity.');
    });
    const offKicked = realtimeClient.onRoomKicked(evt => {
      setRoom(null);
      notifyError(evt.reason || `Removed from room ${evt.code}.`);
    });
    const offMatchStart = realtimeClient.onMatchStart(evt => {
      if (evt?.matchId && dismissedMatchIdsRef.current.has(evt.matchId)) {
        return;
      }
      onMatchStart?.(evt);
    });
    const offInviteRecv = realtimeClient.onQuickMatchInviteReceived?.(inv => {
      setIncomingInvite(inv);
    });
    const offInviteUpd = realtimeClient.onQuickMatchInviteUpdated?.(inv => {
      const prevActive = activeInviteRef.current;
      if (prevActive?.inviteId === inv.inviteId || inv.hostId === currentUserId) {
        if (inv.state === 'pending') {
          setActiveInvite(inv);
        } else if (inv.state === 'started') {
          setActiveInvite(null);
        } else {
          setActiveInvite(null);
          notifyError(inv.reason || 'Invitation ended. Please select opponents again.');
        }
      }
      const prevIncoming = incomingInviteRef.current;
      if (prevIncoming?.inviteId === inv.inviteId) {
        if (inv.state === 'pending') {
          setIncomingInvite(inv);
        } else {
          setIncomingInvite(null);
          if (inv.state !== 'started' && inv.reason) {
            notifyInfo(inv.reason);
          }
        }
      }
    });
    return () => {
      offQueue();
      offRoom();
      offKicked();
      offMatchStart();
      offInviteRecv?.();
      offInviteUpd?.();
    };
  }, [currentUserId, hideToast, notifyError, notifyInfo, onMatchStart]);

  useEffect(() => {
    realtimeClient
      .fetchPendingQuickInvite?.()
      .then(res => {
        if (!res?.ok || !res.invite || res.invite.state !== 'pending') return;
        const inv = res.invite;
        const myOpp = inv.opponents.find(o => o.userId === currentUserId);
        if (myOpp && myOpp.status === 'pending') {
          setIncomingInvite(inv);
        } else {
          setActiveInvite(inv);
          setShowOnlinePlayers(true);
        }
      })
      .catch(() => {});
  }, [currentUserId]);

  useEffect(() => {
    let active = true;
    setTiersLoading(true);
    fetchTiersConfig()
      .then(cfg => {
        if (!active) return;
        setTiers(cfg.tiers || []);
        setLiveTiersEnabled(Boolean(cfg.liveCoinTiersEnabled));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setTiersLoading(false);
      });
    fetchModesConfig()
      .then(cfg => {
        if (active && cfg?.modes?.length) setModes(cfg.modes);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadOnlinePlayers = useCallback(async () => {
    if (!realtimeClient.fetchOnlinePlayers) return;
    setLoadingPlayers(true);
    try {
      const res = await realtimeClient.fetchOnlinePlayers();
      if (!res.ok) {
        notifyError(mapError(res.code, res.message));
        return;
      }
      const nextList = (res.players || []).filter(p => p.userId !== currentUserId);
      setOnlinePlayers(nextList);
      const availIds = new Set(
        nextList.filter(p => p.online && p.availability === 'available').map(p => p.userId),
      );
      const prevSelected = selectedOpponentsRef.current;
      const filtered = prevSelected.filter(id => availIds.has(id));
      if (filtered.length < prevSelected.length) {
        setSelectedOpponents(filtered);
        notifyInfo('A selected player is no longer available and was removed.');
      }
    } catch {
      notifyError('Unable to load online players. Please try again.');
    } finally {
      setLoadingPlayers(false);
    }
  }, [currentUserId, mapError, notifyError, notifyInfo]);

  useEffect(() => {
    const offPresence = realtimeClient.onPresencePlayersChanged?.(() => {
      if (showOnlinePlayersRef.current) {
        void loadOnlinePlayers();
      }
    });
    const offConn = realtimeClient.onConnectionStateChange?.(state => {
      if (state === 'connected' && showOnlinePlayersRef.current) {
        void loadOnlinePlayers();
      }
    });
    return () => {
      offPresence?.();
      offConn?.();
    };
  }, [loadOnlinePlayers]);

  const handleBackPress = useCallback(async () => {
    if (colorModalMode !== null) {
      setColorModalMode(null);
      return;
    }
    if (incomingInvite) {
      const invId = incomingInvite.inviteId;
      setIncomingInvite(null);
      void realtimeClient.respondQuickMatchInvite?.({ inviteId: invId, accept: false });
      return;
    }
    if (showEntryConfirm) {
      setShowEntryConfirm(false);
      return;
    }
    if (showLowCoinsModal) {
      setShowLowCoinsModal(false);
      return;
    }
    if (activeInvite && activeInvite.state === 'pending') {
      const invId = activeInvite.inviteId;
      setActiveInvite(null);
      void realtimeClient.cancelQuickMatchInvite?.({ inviteId: invId });
      return;
    }
    if (showOnlinePlayers && tab === 'quickMatch' && !room) {
      setShowOnlinePlayers(false);
      setSelectedOpponents([]);
      hideToast();
      return;
    }
    if (actionLockRef.current || backLockRef.current) return;
    backLockRef.current = true;
    try {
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
    } catch {
      actionLockRef.current = false;
      backLockRef.current = false;
    }
  }, [activeInvite, colorModalMode, hideToast, incomingInvite, onBack, queueState?.state, room, showEntryConfirm, showLowCoinsModal, showOnlinePlayers, tab]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showTournaments) {
        return false;
      }
      void handleBackPress();
      return true;
    });
    return () => sub.remove();
  }, [handleBackPress, showTournaments]);

  const runLocked = async (fn: () => Promise<void>) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setIsBusy(true);
    hideToast();
    try {
      await fn();
    } finally {
      actionLockRef.current = false;
      setIsBusy(false);
    }
  };

  const selectedTier = tiers.find(t => t.id === selectedTierId);

  const selectedMode = modes.find(m => m.id === selectedModeId);

  const executeSendQuickInvite = () =>
    runLocked(async () => {
      const required = playerCount - 1;
      const uniqueIds = Array.from(new Set(selectedOpponents)).filter(
        id => id !== currentUserId,
      );
      if (uniqueIds.length !== required) {
        notifyError(`Please select exactly ${required} opponent(s).`);
        return;
      }
      const res = await realtimeClient.sendQuickMatchInvite({
        opponentIds: uniqueIds,
        players: playerCount,
        tier: selectedTierId || 'free',
        rulesetId: selectedModeId,
      });
      if (!res.ok) {
        if (res.code === 'INSUFFICIENT_COINS') {
          setShowLowCoinsModal(true);
        }
        notifyError(mapError(res.code, res.message));
        void loadOnlinePlayers();
        return;
      }
      setActiveInvite(res.invite);
    });

  const handleFindMatch = () => {
    hideToast();
    if (selectedTier && selectedTier.entryFee > 0) {
      if (!liveTiersEnabled) {
        notifyError('Paid coin tables are currently disabled.');
        return;
      }
      if (userCoins < selectedTier.entryFee) {
        setShowLowCoinsModal(true);
        return;
      }
    }
    setSelectedOpponents([]);
    setActiveInvite(null);
    setShowOnlinePlayers(true);
    void loadOnlinePlayers();
  };

  const handleConfirmOpponents = () => {
    const required = playerCount - 1;
    if (selectedOpponents.length !== required) {
      notifyError(`Select ${required} opponent(s) to continue.`);
      return;
    }
    if (selectedTier && selectedTier.entryFee > 0) {
      setShowEntryConfirm(true);
      return;
    }
    void executeSendQuickInvite();
  };

  const handleToggleOpponent = (uid: string) => {
    if (uid === currentUserId) return;
    const required = playerCount - 1;
    hideToast();
    setSelectedOpponents(prev => {
      if (prev.includes(uid)) {
        return prev.filter(id => id !== uid);
      }
      if (prev.length >= required) {
        return prev;
      }
      return [...prev, uid];
    });
  };

  const handleCancelQueue = () =>
    runLocked(async () => {
      const res = await realtimeClient.cancelQueue();
      if (!res.ok) {
        notifyError(mapError(res.code, res.message));
        return;
      }
      setQueueState({ state: 'cancelled', waitedMs: 0, playersFound: 0 });
    });

  const handleCreateRoom = (colorOverride?: RoomColor) => {
    const chosen = colorOverride ?? roomColor;
    if (!chosen) {
      setUnavailableRoomColors([]);
      setColorModalMode('create');
      return;
    }
    void runLocked(async () => {
      const res = await realtimeClient.createRoom({
        players: playerCount === 2 ? 2 : 4,
        rulesetId: selectedModeId,
        preferredColor: chosen,
      });
      if (!res.ok) {
        notifyError(mapError(res.code, res.message));
        return;
      }
      setColorModalMode(null);
      setRoom(res.room);
    });
  };

  const handleJoinRoom = (colorOverride?: RoomColor) =>
    runLocked(async () => {
      const code = roomCodeInput.trim().toUpperCase();
      if (code.length < 4) {
        notifyError('Enter a valid room code.');
        return;
      }
      const chosen = colorOverride ?? roomColor ?? undefined;
      const res = await realtimeClient.joinRoom({
        code,
        ...(chosen ? { preferredColor: chosen } : {}),
      });
      if (!res.ok) {
        if (res.code === 'COLOR_TAKEN') {
          const rErr = res as { availableColors?: RoomColor[] };
          const avail = new Set(rErr.availableColors ?? []);
          setUnavailableRoomColors(
            TOKEN_COLORS.map(c => c.key).filter(k => !avail.has(k)),
          );
          setRoomColor(null);
          setColorModalMode('join');
        }
        notifyError(mapError(res.code, res.message));
        return;
      }
      setColorModalMode(null);
      setRoom(res.room);
    });

  const handleToggleReady = () => {
    if (!room) return;
    const me = room.players.find(p => p.userId === currentUserId);
    void runLocked(async () => {
      const res = await realtimeClient.setRoomReady({ code: room.code, ready: !(me?.ready ?? false) });
      if (!res.ok) {
        notifyError(mapError(res.code, res.message));
        return;
      }
      setRoom(res.room);
    });
  };

  const handleSetRoomPlayers = (nextCount: PlayerCount) => {
    if (!room) return;
    const seats: 2 | 4 = nextCount === 2 ? 2 : 4;
    if (room.maxPlayers === seats) {
      setPlayerCount(nextCount);
      return;
    }
    void runLocked(async () => {
      const res = await realtimeClient.setRoomPlayers({ code: room.code, players: seats });
      if (!res.ok) {
        notifyError(mapError(res.code, res.message));
        return;
      }
      setPlayerCount(nextCount);
      setRoom(res.room);
    });
  };

  const handleKick = (targetUserId: string) => {
    if (!room) return;
    void runLocked(async () => {
      const res = await realtimeClient.kickFromRoom({ code: room.code, userId: targetUserId });
      if (!res.ok) {
        notifyError(mapError(res.code, res.message));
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
        notifyError(mapError(res.code, res.message));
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
        notifyError(mapError(res.code, res.message));
        return;
      }
      setRoom(null);
      notifySuccess('Left the room.');
    });
  };

  const handleShareCode = async () => {
    if (!room) return;
    try {
      await Share.share({ message: `Join my Ludo Dice private room! Code: ${room.code}` });
    } catch {
      // User dismissed the share sheet
    }
  };

  const selectTab = (next: OnlineLobbyMode) => {
    hideToast();
    setTab(next);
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


  return (
    <View style={styles.root}>
      <View pointerEvents="none" style={styles.bgWrap}>
        <Image testID="lobby-bg-image" source={BACKGROUND} resizeMode="cover" style={{ width: bgW, height: bgH }} />
      </View>
      <View pointerEvents="none" style={styles.bgShade} />

      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 14), paddingHorizontal: sidePad }]}>
        <Text style={styles.title} numberOfLines={1}>
          {tab === 'quickMatch' ? 'Quick Match' : 'Private Room'}
        </Text>
        {accessToken ? (
          <TouchableOpacity
            accessibilityLabel="Open Tournaments"
            style={styles.tournamentBtn}
            onPress={() => setShowTournaments(true)}
          >
            <Image source={CROWN_IMG} resizeMode="contain" style={styles.crown} />
            <Text style={styles.tournamentText}>TOURNAMENTS</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {!room && !isSearching && (
        <View style={styles.tabWrap}>
          <View style={styles.tabRow} onLayout={e => setTabBarW(e.nativeEvent.layout.width)}>
            {tabBarW > 12 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.tabPill,
                  {
                    width: (tabBarW - 14) / 2,
                    transform: [
                      {
                        translateX: tabSlide.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0, (tabBarW - 14) / 2 + 6],
                        }),
                      },
                    ],
                  },
                ]}
              />
            )}
            <TouchableOpacity testID="tab-quick-match" style={styles.tabBtn} onPress={() => selectTab('quickMatch')}>
              <LobbyBoltIcon color={tab === 'quickMatch' ? '#FFC21A' : '#93C5FD'} />
              <Text style={styles.tabText}>QUICK MATCH</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="tab-private-room" style={styles.tabBtn} onPress={() => selectTab('privateRoom')}>
              <LobbyShieldIcon color={tab === 'privateRoom' ? '#FFC21A' : '#93C5FD'} />
              <Text style={styles.tabText}>PRIVATE ROOM</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: sidePad }]}
        showsVerticalScrollIndicator={false}
      >
        {room ? (
          <RoomLobby
            room={room}
            currentUserId={currentUserId}
            busy={isBusy}
            target={playerCount}
            onShare={() => void handleShareCode()}
            onSize={handleSetRoomPlayers}
            onKick={handleKick}
            onReady={handleToggleReady}
            onStart={handleStartRoom}
            onLeave={handleLeaveRoom}
          />
        ) : isSearching ? null : tab === 'quickMatch' ? (
          showOnlinePlayers ? (
            <OnlinePlayersPanel
              currentUserId={currentUserId}
              playerCount={playerCount}
              modeName={selectedMode?.name || 'Classic'}
              tierName={selectedTier?.name || 'Free Table'}
              players={onlinePlayers}
              selectedIds={selectedOpponents}
              loading={loadingPlayers}
              busy={isBusy}
              invite={activeInvite}
              onToggleSelect={handleToggleOpponent}
              onRefresh={() => void loadOnlinePlayers()}
              onConfirm={handleConfirmOpponents}
              onCancelInvite={() => {
                if (!activeInvite) return;
                const invId = activeInvite.inviteId;
                setActiveInvite(null);
                void realtimeClient.cancelQuickMatchInvite?.({ inviteId: invId });
              }}
              onChangeSetup={() => {
                setShowOnlinePlayers(false);
                setSelectedOpponents([]);
              }}
            />
          ) : (
            <QuickMatchPanel
              playerCount={playerCount}
              onPlayerCount={setPlayerCount}
              modes={modes}
              selectedModeId={selectedModeId}
              onMode={setSelectedModeId}
              tiers={tiers}
              selectedTierId={selectedTierId}
              onTier={setSelectedTierId}
              tiersLoading={tiersLoading}
              liveTiersEnabled={liveTiersEnabled}
              userCoins={userCoins}
              busy={isBusy}
              onGo={handleFindMatch}
            />
          )
        ) : (
          <PrivateRoomPanel
            roomSize={playerCount}
            onRoomSize={n => {
              setPlayerCount(n);
              setUnavailableRoomColors([]);
              setColorModalMode('create');
            }}
            selectedColor={roomColor}
            onOpenColorModal={() => {
              setUnavailableRoomColors([]);
              setColorModalMode('create');
            }}
            code={roomCodeInput}
            onCode={setRoomCodeInput}
            busy={isBusy}
            onCreate={() => handleCreateRoom()}
            onJoin={() => void handleJoinRoom()}
          />
        )}
      </ScrollView>

      <MatchmakingScreen
        visible={isSearching || (isBusy && tab === 'quickMatch' && !room)}
        found={queueState?.state === 'searching' ? queueState.playersFound ?? 1 : 1}
        needed={queueState?.state === 'searching' ? queueState.playersNeeded ?? playerCount : playerCount}
        busy={isBusy}
        onCancel={handleCancelQueue}
      />

      <Modal
        visible={showEntryConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEntryConfirm(false)}
      >
        <View style={styles.backdrop}>
          <View testID="entry-confirm-modal" style={styles.modalCard}>
            <Text style={styles.modalTitle}>CONFIRM ENTRY</Text>
            <Text style={styles.modalText}>
              {selectedTier?.name} ({playerCount} Players) reserves {selectedTier?.entryFee ?? 0} coins on queue join.
              Released if cancelled before start.
            </Text>
            <View style={styles.row}>
              <TouchableOpacity style={[styles.blueBtn, styles.flex]} onPress={() => setShowEntryConfirm(false)}>
                <Text style={styles.btnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="confirm-paid-join-btn"
                style={[styles.goldBtn, styles.flex]}
                onPress={() => {
                  setShowEntryConfirm(false);
                  void executeSendQuickInvite();
                }}
              >
                <Text style={styles.goldText}>JOIN</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showLowCoinsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLowCoinsModal(false)}
      >
        <View style={styles.backdrop}>
          <View testID="insufficient-coins-modal" style={styles.modalCard}>
            <Text style={styles.modalTitle}>NOT ENOUGH COINS</Text>
            <Text style={styles.modalText}>
              You need {selectedTier?.entryFee ?? 0} coins for {selectedTier?.name}. Play Free Practice or earn coins
              from Daily Rewards, Spin, and Missions.
            </Text>
            <TouchableOpacity
              style={styles.goldBtn}
              onPress={() => {
                setShowLowCoinsModal(false);
                setSelectedTierId('free');
              }}
            >
              <Text style={styles.goldText}>SWITCH TO FREE TABLE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={incomingInvite !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!incomingInvite) return;
          const invId = incomingInvite.inviteId;
          setIncomingInvite(null);
          void realtimeClient.respondQuickMatchInvite?.({ inviteId: invId, accept: false });
        }}
      >
        <View style={styles.backdrop}>
          <View testID="incoming-invite-modal" style={styles.modalCard}>
            <Text style={styles.modalTitle}>MATCH INVITATION</Text>
            <Text style={styles.modalText}>
              {incomingInvite?.hostName} invited you to a {incomingInvite?.players}-player Quick Match ({incomingInvite?.tier === 'free' ? 'Free Table' : incomingInvite?.tier}).
            </Text>
            <View style={styles.row}>
              <TouchableOpacity
                testID="decline-invite-btn"
                style={[styles.redBtn, styles.flex]}
                onPress={() => {
                  if (!incomingInvite) return;
                  const invId = incomingInvite.inviteId;
                  setIncomingInvite(null);
                  void realtimeClient.respondQuickMatchInvite?.({ inviteId: invId, accept: false });
                }}
              >
                <Text style={styles.btnText}>DECLINE</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="accept-invite-btn"
                style={[styles.goldBtn, styles.flex]}
                onPress={() => {
                  if (!incomingInvite) return;
                  const invId = incomingInvite.inviteId;
                  setIncomingInvite(null);
                  void runLocked(async () => {
                    const res = await realtimeClient.respondQuickMatchInvite?.({
                      inviteId: invId,
                      accept: true,
                    });
                    if (res && !res.ok) {
                      notifyError(mapError(res.code, res.message));
                    } else if (res?.ok && res.invite?.state === 'pending') {
                      setActiveInvite(res.invite);
                      setShowOnlinePlayers(true);
                    }
                  });
                }}
              >
                <Text style={styles.goldText}>ACCEPT</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TokenColorModal
        visible={colorModalMode !== null}
        selectedColor={roomColor}
        unavailableColors={unavailableRoomColors}
        busy={isBusy}
        confirmLabel={
          colorModalMode === 'join' ? 'Confirm & Join' : 'Confirm & Create'
        }
        onSelect={setRoomColor}
        onCancel={() => setColorModalMode(null)}
        onConfirm={() => {
          if (!roomColor) return;
          if (colorModalMode === 'join') {
            void handleJoinRoom(roomColor);
          } else {
            handleCreateRoom(roomColor);
          }
        }}
      />

      <ArcadeBackButton testID="lobby-back-btn" onPress={() => void handleBackPress()} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#040F2D' },
  bgWrap: { ...StyleSheet.absoluteFill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  bgShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(3,10,28,0.6)' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8 },
  title: { flex: 1, color: '#FFFFFF', fontFamily: FONTS.display, fontSize: 20 },
  tournamentBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1.5, borderColor: '#FFC21A', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6, backgroundColor: 'rgba(6,22,56,0.85)' },
  crown: { width: 15, height: 14 },
  tournamentText: { color: '#FFE26A', fontFamily: FONTS.bold, fontSize: 11 },
  tabWrap: { paddingHorizontal: 16, paddingTop: 10, alignItems: 'center' },
  tabRow: { width: '100%', maxWidth: 520, flexDirection: 'row', gap: 6, padding: 4, borderRadius: 16, borderWidth: 1.5, borderColor: 'rgba(186,220,255,0.25)', backgroundColor: 'rgba(5,18,52,0.86)' },
  tabPill: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: 12, borderWidth: 1.5, borderColor: '#FFC21A', backgroundColor: '#1449A8' },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  tabText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 12.5 },
  content: { paddingTop: 14, paddingBottom: 96, gap: 14 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goldBtn: { backgroundColor: '#FFC21A', borderRadius: 14, borderWidth: 1.5, borderColor: '#FFE26A', paddingVertical: 13, alignItems: 'center' },
  goldText: { color: '#061638', fontFamily: FONTS.display, fontSize: 15 },
  blueBtn: { backgroundColor: '#1452B3', borderRadius: 12, borderWidth: 1.5, borderColor: '#D4AF37', paddingVertical: 12, alignItems: 'center' },
  redBtn: { backgroundColor: '#8E1825', borderRadius: 12, borderWidth: 1.5, borderColor: '#E57373', paddingVertical: 12, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 13 },
  backdrop: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(2,10,28,0.78)' },
  modalCard: { gap: 12, padding: 18, borderRadius: 16, borderWidth: 2, borderColor: '#F5C542', backgroundColor: '#0B3F8F' },
  modalTitle: { color: '#FFE49E', fontFamily: FONTS.display, fontSize: 16, textAlign: 'center' },
  modalText: { color: '#E0F2FE', fontFamily: FONTS.medium, fontSize: 13, textAlign: 'center' },
});