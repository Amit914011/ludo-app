import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Line, Path } from 'react-native-svg';
import PlayerAvatar from './PlayerAvatar';
import {
  realtimeClient,
  type MatchPlayerInfo,
  type TeamChatMessage,
} from '../services/realtimeClient';
import { useTeamVoiceSession } from '../services/teamVoiceSession';
import { FONTS } from '../theme/typography';

const GOLD = '#FFC21A';
const FallbackInsetsContext = createContext<{ top?: number; bottom?: number } | null>(null);
const QUICK_TEAM_MESSAGES = ['Good luck!', 'Nice move!', 'Roll fast', '👍', '🔥'];
const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];
const SWIPE_REPLY_THRESHOLD = 44;

function SwipeableChatRow({
  message,
  onSwipeReply,
  children,
}: {
  message: TeamChatMessage;
  onSwipeReply: (msg: TeamChatMessage) => void;
  children: React.ReactNode;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const onSwipeRef = useRef(onSwipeReply);
  onSwipeRef.current = onSwipeReply;
  const messageRef = useRef(message);
  messageRef.current = message;
  const triggeredRef = useRef(false);

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gs) =>
        gs.dx > 10 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
      onPanResponderGrant: () => {
        triggeredRef.current = false;
      },
      onPanResponderMove: (_evt, gs) => {
        const clamped = Math.max(0, Math.min(64, gs.dx));
        translateX.setValue(clamped);
        if (clamped >= SWIPE_REPLY_THRESHOLD && !triggeredRef.current) {
          triggeredRef.current = true;
        }
      },
      onPanResponderRelease: (_evt, gs) => {
        if (gs.dx >= SWIPE_REPLY_THRESHOLD || triggeredRef.current) {
          onSwipeRef.current(messageRef.current);
        }
        Animated.spring(translateX, {
          toValue: 0,
          friction: 7,
          tension: 110,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          friction: 7,
          tension: 110,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  return (
    <View
      testID={`team-chat-swipe-${message.id}`}
      style={styles.swipeRowOuter}
      {...responder.panHandlers}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swipeReplyIcon,
          {
            opacity: translateX.interpolate({
              inputRange: [0, 16, SWIPE_REPLY_THRESHOLD],
              outputRange: [0, 0.4, 1],
              extrapolate: 'clamp',
            }),
            transform: [
              {
                scale: translateX.interpolate({
                  inputRange: [0, SWIPE_REPLY_THRESHOLD],
                  outputRange: [0.6, 1.05],
                  extrapolate: 'clamp',
                }),
              },
            ],
          },
        ]}
      >
        <Text style={styles.swipeReplyArrow}>↩</Text>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX }] }}>
        {children}
      </Animated.View>
    </View>
  );
}

function TypingDotsIndicator({ label }: { label: string }) {
  const dot0 = useRef(new Animated.Value(0.35)).current;
  const dot1 = useRef(new Animated.Value(0.35)).current;
  const dot2 = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const anims = [dot0, dot1, dot2].map(d =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(d, {
            toValue: 1,
            duration: 320,
            useNativeDriver: true,
          }),
          Animated.timing(d, {
            toValue: 0.35,
            duration: 320,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    const timers: ReturnType<typeof setTimeout>[] = [];
    anims.forEach((a, idx) => {
      const t = setTimeout(() => a.start(), idx * 160);
      timers.push(t);
    });
    return () => {
      timers.forEach(clearTimeout);
      anims.forEach(a => a.stop());
    };
  }, [dot0, dot1, dot2]);

  return (
    <View testID="team-chat-typing-indicator" style={styles.typingRow}>
      <View style={styles.typingDotsWrap}>
        {[dot0, dot1, dot2].map((d, i) => (
          <Animated.View
            key={i}
            testID={`typing-dot-${i}`}
            style={[
              styles.typingDot,
              {
                opacity: d,
                transform: [
                  {
                    scale: d.interpolate({
                      inputRange: [0.35, 1],
                      outputRange: [0.85, 1.2],
                    }),
                  },
                ],
              },
            ]}
          />
        ))}
      </View>
      <Text style={styles.typingLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const ChatBubbleIcon = ({ color = '#FFFFFF', size = 16 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 5.5 C4 4.1 5.1 3 6.5 3 H17.5 C18.9 3 20 4.1 20 5.5 V14.5 C20 15.9 18.9 17 17.5 17 H9 L4.5 21 V17 C4.2 16.5 4 15.5 4 14.5 Z"
      fill={color}
    />
  </Svg>
);

const MicIcon = ({
  color = '#FFFFFF',
  muted = false,
  size = 16,
}: {
  color?: string;
  muted?: boolean;
  size?: number;
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2.5 C10.3 2.5 9 3.8 9 5.5 V11.5 C9 13.2 10.3 14.5 12 14.5 C13.7 14.5 15 13.2 15 11.5 V5.5 C15 3.8 13.7 2.5 12 2.5 Z"
      fill={color}
    />
    <Path
      d="M6.5 11.5 C6.5 14.5 9 17 12 17 C15 17 17.5 14.5 17.5 11.5 M12 17 V20.5 M8.5 20.5 H15.5"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
    {muted && (
      <Line
        x1={4}
        y1={4}
        x2={20}
        y2={20}
        stroke="#FCA5A5"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    )}
  </Svg>
);

type Props = {
  matchId: string;
  currentUserId: string;
  isTeamMode: boolean;
  players?: MatchPlayerInfo[];
};

const formatTime = (ts: number) => {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export default function TeamCommsPanel({
  matchId,
  currentUserId,
  isTeamMode,
  players = [],
}: Props) {
  const [chatOpen, setChatOpen] = useState(false);
  const chatOpenRef = useRef(false);
  chatOpenRef.current = chatOpen;

  const [messages, setMessages] = useState<TeamChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [latestNotification, setLatestNotification] =
    useState<TeamChatMessage | null>(null);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<TeamChatMessage | null>(null);
  const [replyTarget, setReplyTarget] = useState<TeamChatMessage | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const rawInsets = useContext(SafeAreaInsetsContext ?? FallbackInsetsContext);
  const safeTop = Math.max(rawInsets?.top ?? 0, 12);
  const safeBottom = Math.max(rawInsets?.bottom ?? 0, 10);

  const notifTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentAtRef = useRef(0);
  const isTypingSentRef = useRef(false);
  const msgLayoutsRef = useRef<Record<string, number>>({});
  const msgScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const isNearBottomRef = useRef(true);
  const needsInitialBottomScrollRef = useRef(false);
  const notifAnim = useRef(new Animated.Value(0)).current;
  const unreadPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!latestNotification || chatOpen) {
      notifAnim.setValue(0);
      return;
    }
    notifAnim.setValue(0);
    Animated.spring(notifAnim, {
      toValue: 1,
      friction: 7,
      tension: 110,
      useNativeDriver: true,
    }).start();
  }, [chatOpen, latestNotification, notifAnim]);

  useEffect(() => {
    if (unreadCount <= 0 || chatOpen) {
      unreadPulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(unreadPulse, {
          toValue: 1.18,
          duration: 420,
          useNativeDriver: true,
        }),
        Animated.timing(unreadPulse, {
          toValue: 1,
          duration: 420,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [chatOpen, unreadCount, unreadPulse]);

  useEffect(() => {
    setMessages([]);
    setUnreadCount(0);
    setLatestNotification(null);
    setInputText('');
    setChatError(null);
    setChatOpen(false);
    setShowJumpToLatest(false);
    setSelectedMsg(null);
    setReplyTarget(null);
    setHighlightedMsgId(null);
    setTypingUsers({});
    Object.values(typingTimersRef.current).forEach(clearTimeout);
    typingTimersRef.current = {};
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    isTypingSentRef.current = false;
    lastTypingSentAtRef.current = 0;
    msgLayoutsRef.current = {};
    isNearBottomRef.current = true;
    needsInitialBottomScrollRef.current = false;
    if (notifTimerRef.current) {
      clearTimeout(notifTimerRef.current);
      notifTimerRef.current = null;
    }
  }, [matchId]);

  const isFourPlayerTeam = players.length === 4;
  const teammates = useMemo(() => {
    if (!isTeamMode || players.length < 2) return [];
    const me = players.find(p => p.userId === currentUserId);
    if (!me) return [];
    if (players.length === 4) {
      return players.filter(
        p => p.userId !== currentUserId && p.seat % 2 === me.seat % 2 && !p.left,
      );
    }
    return players.filter(p => p.userId !== currentUserId && !p.left);
  }, [currentUserId, isTeamMode, players]);

  const [selectedTeammateId, setSelectedTeammateId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (teammates.length > 0 && !teammates.some(t => t.userId === selectedTeammateId)) {
      setSelectedTeammateId(teammates[0].userId);
    }
  }, [selectedTeammateId, teammates]);

  const {
    isMuted,
    voiceError,
    toggleMute,
  } = useTeamVoiceSession(matchId, isTeamMode);

  useEffect(() => {
    if (chatOpen) {
      isNearBottomRef.current = true;
      needsInitialBottomScrollRef.current = true;
      setShowJumpToLatest(false);
    } else {
      setSelectedMsg(null);
    }
  }, [chatOpen]);

  const handleMsgScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const nearBottom =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - 36;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowJumpToLatest(false);
    }
  };

  const handleMsgContentSizeChange = () => {
    if (!chatOpen) return;
    if (needsInitialBottomScrollRef.current) {
      needsInitialBottomScrollRef.current = false;
      msgScrollRef.current?.scrollToEnd({ animated: false });
      return;
    }
    if (isNearBottomRef.current) {
      msgScrollRef.current?.scrollToEnd({ animated: true });
    }
  };

  const jumpToLatest = () => {
    isNearBottomRef.current = true;
    setShowJumpToLatest(false);
    msgScrollRef.current?.scrollToEnd({ animated: true });
  };

  useEffect(() => {
    if (!isTeamMode) return;
    let active = true;
    setLoadingHistory(true);

    realtimeClient
      .joinTeamChat?.(matchId)
      .then(res => {
        if (!active) return;
        if (res?.ok && Array.isArray(res.history)) {
          setMessages(res.history);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    const offMsg = realtimeClient.onTeamChatMessage?.(msg => {
      if (msg.matchId !== matchId) return;
      if (typingTimersRef.current[msg.userId]) {
        clearTimeout(typingTimersRef.current[msg.userId]);
        delete typingTimersRef.current[msg.userId];
      }
      setTypingUsers(prev => {
        if (!(msg.userId in prev)) return prev;
        const next = { ...prev };
        delete next[msg.userId];
        return next;
      });
      setMessages(prev => {
        if (prev.some(m => m.id === msg.id)) return prev;
        if (!chatOpenRef.current && msg.userId !== currentUserId) {
          setUnreadCount(c => c + 1);
          setLatestNotification(msg);
          if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
          notifTimerRef.current = setTimeout(() => {
            setLatestNotification(null);
          }, 4500);
        } else if (chatOpenRef.current && !isNearBottomRef.current && msg.userId !== currentUserId) {
          setShowJumpToLatest(true);
        }
        return [...prev, msg];
      });
    });

    const offReact = realtimeClient.onTeamChatReactionUpdated?.(evt => {
      if (evt.matchId !== matchId) return;
      setMessages(prev =>
        prev.map(m =>
          m.id === evt.messageId ? { ...m, reactions: evt.reactions } : m,
        ),
      );
    });

    const offTyping = realtimeClient.onTeamChatTyping?.(evt => {
      if (evt.matchId !== matchId || evt.userId === currentUserId) return;
      if (typingTimersRef.current[evt.userId]) {
        clearTimeout(typingTimersRef.current[evt.userId]);
        delete typingTimersRef.current[evt.userId];
      }
      if (!evt.isTyping) {
        setTypingUsers(prev => {
          if (!(evt.userId in prev)) return prev;
          const next = { ...prev };
          delete next[evt.userId];
          return next;
        });
        return;
      }
      setTypingUsers(prev => ({
        ...prev,
        [evt.userId]: evt.displayName,
      }));
      typingTimersRef.current[evt.userId] = setTimeout(() => {
        delete typingTimersRef.current[evt.userId];
        setTypingUsers(prev => {
          if (!(evt.userId in prev)) return prev;
          const next = { ...prev };
          delete next[evt.userId];
          return next;
        });
      }, 2500);
    });

    return () => {
      active = false;
      offMsg?.();
      offReact?.();
      offTyping?.();
      if (notifTimerRef.current) {
        clearTimeout(notifTimerRef.current);
        notifTimerRef.current = null;
      }
      if (highlightTimerRef.current) {
        clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
      Object.values(typingTimersRef.current).forEach(clearTimeout);
      typingTimersRef.current = {};
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
      if (isTypingSentRef.current) {
        isTypingSentRef.current = false;
        void realtimeClient.sendTeamChatTyping?.(matchId, false)?.catch?.(() => {});
      }
      void realtimeClient.leaveTeamChat?.(matchId).catch(() => {});
    };
  }, [currentUserId, isTeamMode, matchId]);

  const stopTypingNow = () => {
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    if (isTypingSentRef.current) {
      isTypingSentRef.current = false;
      void realtimeClient.sendTeamChatTyping?.(matchId, false)?.catch?.(() => {});
    }
  };

  const handleInputChange = (nextText: string) => {
    setInputText(nextText);
    if (!isTeamMode) return;
    if (!nextText.trim()) {
      stopTypingNow();
      return;
    }
    const now = Date.now();
    if (!isTypingSentRef.current || now - lastTypingSentAtRef.current >= 1200) {
      isTypingSentRef.current = true;
      lastTypingSentAtRef.current = now;
      void realtimeClient.sendTeamChatTyping?.(matchId, true)?.catch?.(() => {});
    }
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = setTimeout(() => {
      stopTypingNow();
    }, 2000);
  };

  const handleSendText = async (rawText: string, clearInput = false) => {
    const clean = rawText.trim();
    if (!clean || sending || !isTeamMode) return;
    stopTypingNow();
    setSending(true);
    setChatError(null);
    try {
      const res = replyTarget?.id
        ? await realtimeClient.sendTeamChat?.(matchId, clean, replyTarget.id)
        : await realtimeClient.sendTeamChat?.(matchId, clean);
      if (!res?.ok) {
        setChatError(res?.message || 'Unable to send message.');
        return;
      }
      if (clearInput) {
        setInputText('');
      }
      setReplyTarget(null);
    } catch {
      setChatError('Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    setSelectedMsg(null);
    if (!isTeamMode) return;
    try {
      const res = await realtimeClient.reactTeamChat?.(matchId, messageId, emoji);
      if (!res?.ok) {
        setChatError(res?.message || 'Unable to update reaction.');
      }
    } catch {
      setChatError('Unable to update reaction.');
    }
  };

  const scrollToOriginalMessage = (targetId: string) => {
    const y = msgLayoutsRef.current[targetId];
    if (typeof y === 'number') {
      msgScrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
      setHighlightedMsgId(targetId);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => {
        setHighlightedMsgId(null);
      }, 2400);
    } else {
      setChatError('Original message is no longer in loaded history.');
    }
  };

  const handleSend = () => handleSendText(inputText, true);

  const openChatFromNotification = () => {
    if (notifTimerRef.current) {
      clearTimeout(notifTimerRef.current);
      notifTimerRef.current = null;
    }
    setLatestNotification(null);
    setUnreadCount(0);
    setChatOpen(true);
  };

  // Normal gameplay shows only the mic mute/unmute state (no connection-status text).

  return (
    <View style={styles.outerWrap}>
      {latestNotification && !chatOpen ? (
        <Animated.View
          testID="team-chat-notification-overlay"
          pointerEvents="box-none"
          style={[
            styles.notifOverlay,
            {
              opacity: notifAnim,
              transform: [
                {
                  translateY: notifAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [8, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <TouchableOpacity
            testID="team-chat-notification"
            accessibilityRole="button"
            accessibilityLabel={`New team message from ${latestNotification.displayName}`}
            activeOpacity={0.88}
            onPress={openChatFromNotification}
            style={styles.notifBanner}
          >
            <PlayerAvatar
              id={
                players.find(p => p.userId === latestNotification.userId)?.avatar ||
                latestNotification.avatar ||
                'default'
              }
              imageUrl={
                players.find(p => p.userId === latestNotification.userId)
                  ?.profileImageUrl ?? null
              }
              size={22}
            />
            <View style={styles.notifTextCol}>
              <Text style={styles.notifSender} numberOfLines={1}>
                {latestNotification.displayName}
              </Text>
              <Text style={styles.notifMsg} numberOfLines={1}>
                {latestNotification.text}
              </Text>
            </View>
            <Text style={styles.notifHint}>Tap</Text>
          </TouchableOpacity>
        </Animated.View>
      ) : null}

      <View testID="team-comms-bar" style={styles.bar}>
      <TouchableOpacity
        testID="team-chat-open-btn"
        accessibilityRole="button"
        accessibilityLabel="Team Chat"
        activeOpacity={0.85}
        style={[
          styles.pillBtn,
          chatOpen && styles.pillActive,
          !isTeamMode && styles.dimBtn,
        ]}
        onPress={openChatFromNotification}
      >
        <ChatBubbleIcon color={chatOpen ? '#061638' : '#FFFFFF'} size={15} />
        <Text style={[styles.pillText, chatOpen && styles.darkText]}>
          {isFourPlayerTeam ? 'Team Chat' : 'Match Chat'}
        </Text>
        {unreadCount > 0 && (
          <Animated.View
            testID="team-chat-unread-badge"
            style={[
              styles.unreadBadge,
              { transform: [{ scale: unreadPulse }] },
            ]}
          >
            <Text style={styles.unreadText}>
              {unreadCount > 9 ? '9+' : unreadCount}
            </Text>
          </Animated.View>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        testID="team-voice-mute-btn"
        accessibilityRole="button"
        accessibilityLabel={isMuted ? 'Unmute Team Voice' : 'Mute Team Voice'}
        activeOpacity={0.85}
        disabled={!isTeamMode}
        style={[
          styles.voiceBtn,
          isMuted && styles.mutedBtn,
          !isTeamMode && styles.dimBtn,
        ]}
        onPress={toggleMute}
      >
        <MicIcon color="#FFFFFF" muted={isMuted} size={15} />
        <Text style={styles.voiceText}>{isMuted ? 'Unmute' : 'Mute'}</Text>
      </TouchableOpacity>

      {voiceError ? (
        <Text testID="team-voice-error" style={styles.errorText} numberOfLines={2}>
          {voiceError}
        </Text>
      ) : null}

      <Modal
        visible={chatOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setChatOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View
            testID="team-chat-modal"
            style={[
              styles.modalCard,
              { paddingTop: safeTop, paddingBottom: safeBottom },
            ]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {isFourPlayerTeam ? 'TEAM-ONLY CHAT' : 'MATCH CHAT'}
                </Text>
                <Text style={styles.modalSub}>
                  Match #{matchId.slice(-6)}
                </Text>
              </View>
              <TouchableOpacity
                testID="team-chat-close-btn"
                accessibilityRole="button"
                accessibilityLabel="Close chat"
                hitSlop={10}
                onPress={() => {
                  stopTypingNow();
                  setChatOpen(false);
                }}
                style={styles.closeIconBtn}
              >
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M6 6 L18 18 M18 6 L6 18"
                    stroke="#EF4444"
                    strokeWidth={2.8}
                    strokeLinecap="round"
                  />
                </Svg>
              </TouchableOpacity>
            </View>

            {!isTeamMode ? (
              <View testID="team-comms-disabled" style={styles.unavailableBox}>
                <Text style={styles.emptyText}>
                  Chat and Voice require an active online match.
                </Text>
              </View>
            ) : (
              <>
                {teammates.length > 0 && (
                  <View style={styles.teammateRow}>
                    {teammates.map(tm => {
                      const active = tm.userId === selectedTeammateId;
                      return (
                        <TouchableOpacity
                          key={tm.userId}
                          testID={`teammate-chip-${tm.userId}`}
                          onPress={() => setSelectedTeammateId(tm.userId)}
                          style={[
                            styles.teammateChip,
                            active && styles.teammateChipOn,
                          ]}
                        >
                          <PlayerAvatar
                            id={tm.avatar || 'default'}
                            imageUrl={tm.profileImageUrl ?? null}
                            size={24}
                          />
                          <View>
                            <Text style={styles.teammateName} numberOfLines={1}>
                              {tm.displayName}
                            </Text>
                            <Text style={styles.teammateStatus}>
                              {tm.connected ? 'Online' : 'Reconnecting'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                <ScrollView
                  ref={msgScrollRef}
                  testID="team-chat-msg-list"
                  style={styles.msgList}
                  contentContainerStyle={styles.msgListContent}
                  keyboardShouldPersistTaps="handled"
                  scrollEventThrottle={16}
                  onScroll={handleMsgScroll}
                  onContentSizeChange={handleMsgContentSizeChange}
                >
                  {loadingHistory && messages.length === 0 ? (
                    <Text style={styles.emptyText}>Loading team messages…</Text>
                  ) : messages.length === 0 ? (
                    <Text style={styles.emptyText}>
                      {isFourPlayerTeam
                        ? 'No team messages yet. Messages here are visible only to your teammate.'
                        : 'No messages yet. Say hello to the table!'}
                    </Text>
                  ) : (
                    messages.map(m => {
                      const mine = m.userId === currentUserId;
                      const isSelected = selectedMsg?.id === m.id;
                      const isHighlighted = highlightedMsgId === m.id;
                      const reactionEntries = Object.entries(m.reactions || {}).filter(
                        ([, uids]) => Array.isArray(uids) && uids.length > 0,
                      );
                      return (
                        <SwipeableChatRow
                          key={m.id}
                          message={m}
                          onSwipeReply={msg => {
                            setSelectedMsg(null);
                            setReplyTarget(msg);
                          }}
                        >
                          <View
                            onLayout={e => {
                              msgLayoutsRef.current[m.id] = e.nativeEvent.layout.y;
                            }}
                            style={[
                              styles.msgRowWrap,
                              mine ? styles.msgRowMine : styles.msgRowOther,
                            ]}
                          >
                            <Pressable
                              testID={`team-chat-msg-${m.id}`}
                              delayLongPress={260}
                              onLongPress={() => setSelectedMsg(m)}
                              onPress={() => {
                                if (selectedMsg) setSelectedMsg(null);
                              }}
                              style={[
                                styles.msgBubble,
                                mine && styles.msgMine,
                                isSelected && styles.msgSelected,
                                isHighlighted && styles.msgHighlighted,
                              ]}
                            >
                              <View style={styles.msgMetaRow}>
                                <Text style={styles.msgSender}>
                                  {mine ? 'You' : m.displayName}
                                </Text>
                                <Text style={styles.msgTime}>
                                  {formatTime(m.ts)}
                                </Text>
                              </View>
                              {m.replyTo ? (
                                <TouchableOpacity
                                  testID={`team-chat-quote-${m.id}`}
                                  activeOpacity={0.8}
                                  onPress={() =>
                                    scrollToOriginalMessage(m.replyTo!.messageId)
                                  }
                                  style={styles.quoteBlock}
                                >
                                  <Text style={styles.quoteSender} numberOfLines={1}>
                                    {m.replyTo.displayName}
                                  </Text>
                                  <Text style={styles.quoteText} numberOfLines={1}>
                                    {m.replyTo.text}
                                  </Text>
                                </TouchableOpacity>
                              ) : null}
                              <Text style={styles.msgBody}>{m.text}</Text>
                            </Pressable>

                            {reactionEntries.length > 0 ? (
                              <View style={styles.reactionsRow}>
                                {reactionEntries.map(([emoji, uids]) => {
                                  const reactedByMe = uids.includes(currentUserId);
                                  return (
                                    <TouchableOpacity
                                      key={emoji}
                                      testID={`team-chat-reaction-pill-${m.id}-${emoji}`}
                                      onPress={() => void handleReact(m.id, emoji)}
                                      style={[
                                        styles.reactionPill,
                                        reactedByMe && styles.reactionPillMine,
                                      ]}
                                    >
                                      <Text style={styles.reactionPillText}>
                                        {emoji} {uids.length}
                                      </Text>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            ) : null}
                          </View>
                        </SwipeableChatRow>
                      );
                    })
                  )}
                  {(() => {
                    const typists = Object.values(typingUsers);
                    if (typists.length === 0) return null;
                    const label =
                      typists.length === 1
                        ? `${typists[0]} is typing…`
                        : typists.length === 2
                          ? `${typists[0]} and ${typists[1]} are typing…`
                          : `${typists.length} players are typing…`;
                    return <TypingDotsIndicator label={label} />;
                  })()}
                </ScrollView>

                {showJumpToLatest ? (
                  <TouchableOpacity
                    testID="team-chat-jump-latest"
                    onPress={jumpToLatest}
                    style={styles.jumpLatestBtn}
                  >
                    <Text style={styles.jumpLatestText}>New messages ↓</Text>
                  </TouchableOpacity>
                ) : null}

                {chatError ? (
                  <Text style={styles.errorText}>{chatError}</Text>
                ) : null}

                {selectedMsg ? (
                  <Pressable
                    testID="team-chat-action-backdrop"
                    onPress={() => setSelectedMsg(null)}
                    style={styles.actionOverlay}
                  >
                    <View
                      testID="team-chat-action-menu"
                      style={styles.actionMenu}
                    >
                      <View style={styles.emojiPickerRow}>
                        {REACTION_EMOJIS.map(emoji => {
                          const active =
                            selectedMsg.reactions?.[emoji]?.includes(
                              currentUserId,
                            ) ?? false;
                          return (
                            <TouchableOpacity
                              key={emoji}
                              testID={`team-chat-react-${emoji}`}
                              onPress={() =>
                                void handleReact(selectedMsg.id, emoji)
                              }
                              style={[
                                styles.emojiChoice,
                                active && styles.emojiChoiceActive,
                              ]}
                            >
                              <Text style={styles.emojiChoiceText}>{emoji}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <TouchableOpacity
                        testID="team-chat-reply-action"
                        onPress={() => {
                          setReplyTarget(selectedMsg);
                          setSelectedMsg(null);
                        }}
                        style={styles.replyActionBtn}
                      >
                        <Text style={styles.replyActionText}>Reply</Text>
                      </TouchableOpacity>
                    </View>
                  </Pressable>
                ) : null}

                {replyTarget ? (
                  <View
                    testID="team-chat-reply-preview"
                    style={styles.replyPreviewBar}
                  >
                    <View style={styles.replyPreviewAccent} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.quoteSender} numberOfLines={1}>
                        Replying to {replyTarget.displayName}
                      </Text>
                      <Text style={styles.quoteText} numberOfLines={1}>
                        {replyTarget.text}
                      </Text>
                    </View>
                    <TouchableOpacity
                      testID="team-chat-cancel-reply"
                      hitSlop={8}
                      onPress={() => setReplyTarget(null)}
                    >
                      <Text style={styles.cancelReplyText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.quickScroll}
                  contentContainerStyle={styles.quickRow}
                >
                  {QUICK_TEAM_MESSAGES.map((qm, idx) => (
                    <TouchableOpacity
                      key={qm}
                      testID={`team-quick-msg-${idx}`}
                      disabled={sending}
                      onPress={() => void handleSendText(qm)}
                      style={styles.quickChip}
                    >
                      <Text style={styles.quickChipText}>{qm}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View style={styles.inputRow}>
                  <TextInput
                    testID="team-chat-input"
                    style={styles.input}
                    value={inputText}
                    onChangeText={handleInputChange}
                    placeholder={
                      isFourPlayerTeam ? 'Message teammate…' : 'Message players…'
                    }
                    placeholderTextColor="#8AA8DB"
                    maxLength={500}
                  />
                  <TouchableOpacity
                    testID="team-chat-send-btn"
                    accessibilityRole="button"
                    accessibilityLabel="Send team message"
                    disabled={sending || !inputText.trim()}
                    onPress={() => void handleSend()}
                    style={[
                      styles.sendBtn,
                      (sending || !inputText.trim()) && styles.dim,
                    ]}
                  >
                    <Text style={styles.sendText}>
                      {sending ? '…' : 'SEND'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'relative',
    alignItems: 'center',
  },
  notifOverlay: {
    position: 'absolute',
    bottom: '100%',
    marginBottom: 6,
    zIndex: 30,
    alignItems: 'center',
  },
  notifBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: 300,
    backgroundColor: 'rgba(8, 32, 84, 0.88)',
    borderWidth: 1.5,
    borderColor: GOLD,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  notifTextCol: {
    flex: 1,
    minWidth: 100,
  },
  notifSender: {
    color: GOLD,
    fontFamily: FONTS.bold,
    fontSize: 10.5,
  },
  notifMsg: {
    color: '#FFFFFF',
    fontFamily: FONTS.medium,
    fontSize: 11.5,
  },
  notifHint: {
    color: '#7DD3FC',
    fontFamily: FONTS.bold,
    fontSize: 10,
  },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0B3F8F',
    borderWidth: 1.5,
    borderColor: GOLD,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 6,
    minHeight: 34,
  },
  pillActive: { backgroundColor: GOLD },
  dimBtn: { opacity: 0.55 },
  pillText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 11.5 },
  darkText: { color: '#061638' },
  unreadBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  unreadText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 10 },
  voiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#166534',
    borderWidth: 1.5,
    borderColor: '#4ADE80',
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 6,
    minHeight: 34,
  },
  mutedBtn: { backgroundColor: '#7F1D1D', borderColor: '#FCA5A5' },
  errorBtn: { backgroundColor: '#7F1D1D', borderColor: '#F87171' },
  voiceText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 11.5 },
  voiceControls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  voiceStatusText: { color: '#86EFAC', fontFamily: FONTS.bold, fontSize: 11 },
  leaveVoiceBtn: {
    backgroundColor: '#8E1825',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 32,
    justifyContent: 'center',
  },
  leaveVoiceText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 11 },
  errorText: { color: '#FCA5A5', fontFamily: FONTS.medium, fontSize: 11 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 10, 28, 0.16)',
  },
  modalCard: {
    flex: 1,
    backgroundColor: 'rgba(7, 28, 78, 0.72)',
    paddingHorizontal: 14,
    gap: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { color: GOLD, fontFamily: FONTS.display, fontSize: 15 },
  modalSub: { color: '#93C5FD', fontFamily: FONTS.medium, fontSize: 11 },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
  },
  teammateRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  teammateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#0A286E',
    borderWidth: 1,
    borderColor: 'rgba(147,197,253,0.35)',
  },
  teammateChipOn: { borderColor: GOLD, backgroundColor: '#1449A8' },
  teammateName: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 12 },
  teammateStatus: { color: '#86EFAC', fontFamily: FONTS.medium, fontSize: 10 },
  unavailableBox: { paddingVertical: 16 },
  msgList: { flex: 1, minHeight: 0 },
  msgListContent: { gap: 8, paddingVertical: 6, flexGrow: 1, justifyContent: 'flex-end' },
  jumpLatestBtn: {
    alignSelf: 'center',
    backgroundColor: GOLD,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  jumpLatestText: { color: '#061638', fontFamily: FONTS.bold, fontSize: 11 },
  emptyText: {
    color: '#B8D0F5',
    fontFamily: FONTS.medium,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 14,
  },
  msgBubble: {
    backgroundColor: 'rgba(11, 43, 120, 0.76)',
    borderRadius: 12,
    padding: 8,
    gap: 2,
  },
  msgMine: { backgroundColor: 'rgba(20, 73, 168, 0.8)' },
  msgRowWrap: { maxWidth: '85%', gap: 3 },
  msgRowMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  msgRowOther: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  msgSelected: { borderWidth: 1.5, borderColor: GOLD },
  msgHighlighted: { borderWidth: 2, borderColor: '#38BDF8', backgroundColor: 'rgba(56, 189, 248, 0.25)' },
  swipeRowOuter: { position: 'relative', width: '100%' },
  swipeReplyIcon: {
    position: 'absolute',
    left: 6,
    top: '50%',
    marginTop: -12,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 194, 26, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeReplyArrow: { color: GOLD, fontSize: 13, fontWeight: '900' },
  quoteBlock: {
    borderLeftWidth: 3,
    borderLeftColor: GOLD,
    backgroundColor: 'rgba(4, 18, 52, 0.55)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
    marginBottom: 2,
  },
  quoteSender: { color: GOLD, fontFamily: FONTS.bold, fontSize: 10 },
  quoteText: { color: '#CBD5E1', fontFamily: FONTS.medium, fontSize: 11 },
  reactionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  reactionPill: {
    backgroundColor: 'rgba(8, 28, 80, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.45)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  reactionPillMine: {
    borderColor: GOLD,
    backgroundColor: 'rgba(255, 194, 26, 0.2)',
  },
  reactionPillText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 11 },
  actionOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(2, 8, 24, 0.35)',
    zIndex: 40,
  },
  actionMenu: {
    backgroundColor: 'rgba(6, 22, 62, 0.96)',
    borderWidth: 1.5,
    borderColor: GOLD,
    borderRadius: 16,
    padding: 10,
    gap: 8,
    alignItems: 'center',
  },
  emojiPickerRow: { flexDirection: 'row', gap: 6 },
  emojiChoice: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 73, 168, 0.5)',
  },
  emojiChoiceActive: { borderWidth: 1.5, borderColor: GOLD, backgroundColor: 'rgba(255, 194, 26, 0.25)' },
  emojiChoiceText: { fontSize: 17 },
  replyActionBtn: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(147, 197, 253, 0.25)',
  },
  replyActionText: { color: '#E0F2FE', fontFamily: FONTS.bold, fontSize: 12.5 },
  replyPreviewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(8, 32, 84, 0.88)',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  replyPreviewAccent: { width: 3, height: 26, borderRadius: 2, backgroundColor: GOLD },
  cancelReplyText: { color: '#EF4444', fontFamily: FONTS.bold, fontSize: 14, paddingHorizontal: 4 },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(11, 43, 120, 0.72)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  typingDotsWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  typingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  typingLabel: {
    color: '#86EFAC',
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    fontStyle: 'italic',
  },
  msgMetaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  msgSender: { color: GOLD, fontFamily: FONTS.bold, fontSize: 10.5 },
  msgTime: { color: '#93C5FD', fontFamily: FONTS.medium, fontSize: 10 },
  msgBody: { color: '#FFFFFF', fontFamily: FONTS.medium, fontSize: 13 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: 'rgba(4, 22, 61, 0.74)',
    borderWidth: 1.5,
    borderColor: 'rgba(59, 130, 246, 0.8)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontFamily: FONTS.medium,
    fontSize: 13,
  },
  sendBtn: {
    backgroundColor: GOLD,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  sendText: { color: '#061638', fontFamily: FONTS.display, fontSize: 12.5 },
  quickScroll: { flexGrow: 0, flexShrink: 0 },
  quickRow: { gap: 6, paddingVertical: 2 },
  quickChip: {
    backgroundColor: '#0B3F8F',
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.45)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  quickChipText: { color: '#E0F2FE', fontFamily: FONTS.bold, fontSize: 11 },
  dim: { opacity: 0.5 },
});
