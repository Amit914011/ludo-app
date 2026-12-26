import React from 'react';
import { Animated, PanResponder, PermissionsAndroid, Platform, StyleSheet, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import TeamCommsPanel from '../src/components/TeamCommsPanel';
import { realtimeClient } from '../src/services/realtimeClient';

jest.mock('react-native-svg', () => {
  const MockSvg = 'Svg';
  return {
    __esModule: true,
    default: MockSvg,
    Circle: 'Circle',
    Defs: 'Defs',
    Ellipse: 'Ellipse',
    G: 'G',
    Line: 'Line',
    LinearGradient: 'LinearGradient',
    Path: 'Path',
    Polygon: 'Polygon',
    RadialGradient: 'RadialGradient',
    Rect: 'Rect',
    Stop: 'Stop',
    Text: 'Text',
  };
});

jest.mock('../src/services/realtimeClient', () => {
  let msgCb: ((evt: unknown) => void) | null = null;
  let reactCb: ((evt: unknown) => void) | null = null;
  let typingCb: ((evt: unknown) => void) | null = null;
  let voicePeerJoinedCb: ((evt: unknown) => void) | null = null;
  let voicePeerLeftCb: ((evt: unknown) => void) | null = null;
  let voiceOfferCb: ((evt: unknown) => void) | null = null;
  let voiceAnswerCb: ((evt: unknown) => void) | null = null;
  let voiceIceCb: ((evt: unknown) => void) | null = null;
  let connStateCb: ((state: string) => void) | null = null;
  return {
    realtimeClient: {
      joinTeamChat: jest.fn().mockResolvedValue({ ok: true, team: 'team_a', history: [] }),
      sendTeamChat: jest.fn().mockResolvedValue({ ok: true }),
      reactTeamChat: jest.fn().mockResolvedValue({ ok: true, messageId: 'm1', reactions: {} }),
      sendTeamChatTyping: jest.fn().mockResolvedValue({ ok: true }),
      leaveTeamChat: jest.fn().mockResolvedValue({ ok: true }),
      onTeamChatMessage: jest.fn((fn: (evt: unknown) => void) => {
        msgCb = fn;
        return () => {
          msgCb = null;
        };
      }),
      onTeamChatReactionUpdated: jest.fn((fn: (evt: unknown) => void) => {
        reactCb = fn;
        return () => {
          reactCb = null;
        };
      }),
      onTeamChatTyping: jest.fn((fn: (evt: unknown) => void) => {
        typingCb = fn;
        return () => {
          typingCb = null;
        };
      }),
      joinTeamVoice: jest.fn().mockResolvedValue({ ok: true, team: 'team_a', iceServers: [], peers: [] }),
      leaveTeamVoice: jest.fn().mockResolvedValue({ ok: true }),
      sendTeamVoiceOffer: jest.fn().mockResolvedValue({ ok: true }),
      sendTeamVoiceAnswer: jest.fn().mockResolvedValue({ ok: true }),
      sendTeamVoiceIceCandidate: jest.fn().mockResolvedValue({ ok: true }),
      onTeamVoicePeerJoined: jest.fn((fn: (evt: unknown) => void) => {
        voicePeerJoinedCb = fn;
        return () => {
          voicePeerJoinedCb = null;
        };
      }),
      onTeamVoicePeerLeft: jest.fn((fn: (evt: unknown) => void) => {
        voicePeerLeftCb = fn;
        return () => {
          voicePeerLeftCb = null;
        };
      }),
      onTeamVoiceOffer: jest.fn((fn: (evt: unknown) => void) => {
        voiceOfferCb = fn;
        return () => {
          voiceOfferCb = null;
        };
      }),
      onTeamVoiceAnswer: jest.fn((fn: (evt: unknown) => void) => {
        voiceAnswerCb = fn;
        return () => {
          voiceAnswerCb = null;
        };
      }),
      onTeamVoiceIceCandidate: jest.fn((fn: (evt: unknown) => void) => {
        voiceIceCb = fn;
        return () => {
          voiceIceCb = null;
        };
      }),
      onConnectionStateChange: jest.fn((fn: (state: string) => void) => {
        connStateCb = fn;
        return () => {
          connStateCb = null;
        };
      }),
      __emitTeamMsg: (evt: unknown) => msgCb?.(evt),
      __emitTeamReact: (evt: unknown) => reactCb?.(evt),
      __emitTeamTyping: (evt: unknown) => typingCb?.(evt),
      __emitVoicePeerJoined: (evt: unknown) => voicePeerJoinedCb?.(evt),
      __emitVoicePeerLeft: (evt: unknown) => voicePeerLeftCb?.(evt),
      __emitVoiceOffer: (evt: unknown) => voiceOfferCb?.(evt),
      __emitVoiceAnswer: (evt: unknown) => voiceAnswerCb?.(evt),
      __emitVoiceIce: (evt: unknown) => voiceIceCb?.(evt),
      __emitConnState: (state: string) => connStateCb?.(state),
    },
  };
});

const PLAYERS_4P = [
  { userId: 'u1', displayName: 'Alice', playerId: 'LA-1', avatar: 'default', seat: 0, color: 'red' as const, connected: true },
  { userId: 'u2', displayName: 'BobOpp', playerId: 'LA-2', avatar: 'royal', seat: 1, color: 'green' as const, connected: true },
  { userId: 'u3', displayName: 'CarolMate', playerId: 'LA-3', avatar: 'gold', seat: 2, color: 'yellow' as const, connected: true },
  { userId: 'u4', displayName: 'DaveOpp', playerId: 'LA-4', avatar: 'champion', seat: 3, color: 'blue' as const, connected: true },
];

describe('TeamCommsPanel (Mobile Text Chat & WebRTC Voice)', () => {
  jest.setTimeout(15000);
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows Team Chat & Team Voice Chat controls and explains 2v2 requirement in 2P', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel matchId="m_2p" currentUserId="u1" isTeamMode={false} />,
      );
    });
    expect(tree.root.findByProps({ accessibilityLabel: 'Team Chat' })).toBeDefined();
    expect(tree.root.findByProps({ testID: 'team-voice-mute-btn' }).props.disabled).toBe(true);
    expect(realtimeClient.joinTeamVoice).not.toHaveBeenCalled();
    act(() => {
      tree.root.findByProps({ testID: 'team-chat-open-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'team-comms-disabled' })).toBeDefined();
    expect(realtimeClient.joinTeamChat).not.toHaveBeenCalled();
    await act(async () => {
      tree.unmount();
    });
  });

  it('shows only teammates, updates unread badge, sends messages, and handles voice mute/leave/permission denial', async () => {
    jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(
      PermissionsAndroid.RESULTS.GRANTED,
    );
    Platform.OS = 'android';

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel
          matchId="m_4p"
          currentUserId="u1"
          isTeamMode={true}
          players={PLAYERS_4P}
        />,
      );
    });

    expect(realtimeClient.joinTeamChat).toHaveBeenCalledWith('m_4p');

    // Incoming message while closed -> increments unread badge
    act(() => {
      (realtimeClient as unknown as { __emitTeamMsg: (e: unknown) => void }).__emitTeamMsg({
        id: 'tc_1',
        matchId: 'm_4p',
        team: 'team_a',
        userId: 'u3',
        displayName: 'CarolMate',
        text: 'Roll 6!',
        ts: Date.now(),
      });
    });
    expect(tree.root.findByProps({ testID: 'team-chat-unread-badge' })).toBeDefined();

    // Open chat -> clears unread badge, shows teammate (CarolMate) and never opponents (BobOpp/DaveOpp)
    act(() => {
      tree.root.findByProps({ testID: 'team-chat-open-btn' }).props.onPress();
    });
    expect(tree.root.findAllByProps({ testID: 'team-chat-unread-badge' })).toHaveLength(0);
    expect(tree.root.findByProps({ testID: 'teammate-chip-u3' })).toBeDefined();
    expect(tree.root.findAllByProps({ testID: 'teammate-chip-u2' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'teammate-chip-u4' })).toHaveLength(0);
    expect(tree.root.findAllByType(Text).some(t => t.props.children === 'Roll 6!')).toBe(true);

    // Send message
    act(() => {
      tree.root.findByProps({ testID: 'team-chat-input' }).props.onChangeText('On it');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'team-chat-send-btn' }).props.onPress();
    });
    expect(realtimeClient.sendTeamChat).toHaveBeenCalledWith('m_4p', 'On it');

    // Voice auto-joined on mount without tapping mic; starts muted by default and mic button toggles unmute/mute
    expect(realtimeClient.joinTeamVoice).toHaveBeenCalledWith('m_4p');
    expect(tree.root.findAllByProps({ testID: 'team-voice-status' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'team-voice-join-btn' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'team-voice-leave-btn' })).toHaveLength(0);
    expect(tree.root.findByProps({ accessibilityLabel: 'Unmute Team Voice' })).toBeDefined();
    act(() => {
      tree.root.findByProps({ testID: 'team-voice-mute-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ accessibilityLabel: 'Mute Team Voice' })).toBeDefined();
    act(() => {
      tree.root.findByProps({ testID: 'team-voice-mute-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ accessibilityLabel: 'Unmute Team Voice' })).toBeDefined();

    await act(async () => {
      tree.unmount();
    });
    expect(realtimeClient.leaveTeamVoice).toHaveBeenCalledWith('m_4p');

    // Permission denied on auto-join -> shows actionable error, does not crash
    (PermissionsAndroid.request as jest.Mock).mockResolvedValueOnce(
      PermissionsAndroid.RESULTS.DENIED,
    );
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel
          matchId="m_4p_perm"
          currentUserId="u1"
          isTeamMode={true}
          players={PLAYERS_4P}
        />,
      );
    });
    expect(tree.root.findByProps({ testID: 'team-voice-error' })).toBeDefined();

    await act(async () => {
      tree.unmount();
    });
  });

  test('shows tappable notification for incoming teammate message, sends quick message, and resets on match change', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel
          matchId="m_notif_1"
          currentUserId="u1"
          isTeamMode={true}
          players={[
            { userId: 'u1', displayName: 'Alice', playerId: 'LA-1', seat: 0, color: 'red', connected: true },
            { userId: 'u3', displayName: 'Cara', playerId: 'LA-3', seat: 2, color: 'yellow', connected: true },
          ]}
        />,
      );
    });

    // Incoming teammate message while chat closed -> shows tappable notification
    act(() => {
      (
        realtimeClient as unknown as { __emitTeamMsg: (e: unknown) => void }
      ).__emitTeamMsg({
        id: 'msg_notif_1',
        matchId: 'm_notif_1',
        team: 'team_a',
        userId: 'u3',
        displayName: 'Cara',
        text: 'Your turn next!',
        ts: Date.now(),
      });
    });

    const notif = tree.root.findByProps({ testID: 'team-chat-notification' });
    expect(notif).toBeDefined();
    // Notification overlay must be absolute-positioned so it never shifts the playboard
    const notifOverlay = tree.root.findByProps({
      testID: 'team-chat-notification-overlay',
    });
    expect(StyleSheet.flatten(notifOverlay.props.style).position).toBe('absolute');

    // Tapping notification opens chat and clears notification + unread badge
    act(() => {
      notif.props.onPress();
    });
    const chatCard = tree.root.findByProps({ testID: 'team-chat-modal' });
    expect(chatCard).toBeDefined();
    expect(StyleSheet.flatten(chatCard.props.style).backgroundColor).toContain('rgba(');
    expect(StyleSheet.flatten(chatCard.props.style).flex).toBe(1);
    const msgList = tree.root.findByProps({ testID: 'team-chat-msg-list' });
    expect(StyleSheet.flatten(msgList.props.style).flex).toBe(1);
    expect(StyleSheet.flatten(msgList.props.style).minHeight).toBe(0);
    expect(tree.root.findAllByProps({ testID: 'team-chat-notification' })).toHaveLength(0);

    // Quick message chip sends via realtimeClient
    await act(async () => {
      tree.root.findByProps({ testID: 'team-quick-msg-0' }).props.onPress();
    });
    expect(realtimeClient.sendTeamChat).toHaveBeenCalledWith('m_notif_1', 'Good luck!');

    // Switching matchId clears previous messages and closes modal
    await act(async () => {
      tree.update(
        <TeamCommsPanel
          matchId="m_notif_2"
          currentUserId="u1"
          isTeamMode={true}
          players={[
            { userId: 'u1', displayName: 'Alice', playerId: 'LA-1', seat: 0, color: 'red', connected: true },
            { userId: 'u3', displayName: 'Cara', playerId: 'LA-3', seat: 2, color: 'yellow', connected: true },
          ]}
        />,
      );
    });
    expect(
      tree.root.findAllByProps({ testID: 'team-chat-modal' }),
    ).toHaveLength(0);

    await act(async () => {
      tree.unmount();
    });
  });

  test('enables Match Chat and Voice for 2-player and 3-player matches without 2v2 restriction', async () => {
    for (const players of [
      [
        { userId: 'u1', displayName: 'Alice', playerId: 'LA-1', seat: 0, color: 'red' as const, connected: true },
        { userId: 'u2', displayName: 'Bob', playerId: 'LA-2', seat: 1, color: 'yellow' as const, connected: true },
      ],
      [
        { userId: 'u1', displayName: 'Alice', playerId: 'LA-1', seat: 0, color: 'red' as const, connected: true },
        { userId: 'u2', displayName: 'Bob', playerId: 'LA-2', seat: 1, color: 'green' as const, connected: true },
        { userId: 'u3', displayName: 'Cara', playerId: 'LA-3', seat: 2, color: 'yellow' as const, connected: true },
      ],
    ]) {
      let tree!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => {
        tree = ReactTestRenderer.create(
          <TeamCommsPanel
            matchId={`m_${players.length}p`}
            currentUserId="u1"
            isTeamMode={true}
            players={players}
          />,
        );
      });

      const voiceBtn = tree.root.findByProps({ testID: 'team-voice-mute-btn' });
      expect(voiceBtn.props.disabled).toBe(false);
      expect(realtimeClient.joinTeamVoice).toHaveBeenCalledWith(`m_${players.length}p`);

      act(() => {
        tree.root.findByProps({ testID: 'team-chat-open-btn' }).props.onPress();
      });
      expect(tree.root.findAllByProps({ testID: 'team-comms-disabled' })).toHaveLength(0);
      expect(tree.root.findByProps({ testID: 'team-chat-input' })).toBeDefined();

      await act(async () => {
        tree.unmount();
      });
    }
  });

  test('supports long-press action menu, emoji reactions, and reply-to-message flow', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel
          matchId="m_react_1"
          currentUserId="u1"
          isTeamMode={true}
          players={PLAYERS_4P}
        />,
      );
    });

    act(() => {
      tree.root.findByProps({ testID: 'team-chat-open-btn' }).props.onPress();
    });

    act(() => {
      (
        realtimeClient as unknown as { __emitTeamMsg: (e: unknown) => void }
      ).__emitTeamMsg({
        id: 'msg_target_1',
        matchId: 'm_react_1',
        team: 'team_a',
        userId: 'u3',
        displayName: 'CarolMate',
        text: 'Roll a six!',
        ts: Date.now(),
        reactions: {},
      });
    });

    // Long press opens action menu; tapping 🔥 calls reactTeamChat
    act(() => {
      tree.root
        .findByProps({ testID: 'team-chat-msg-msg_target_1' })
        .props.onLongPress();
    });
    expect(
      tree.root.findByProps({ testID: 'team-chat-action-menu' }),
    ).toBeDefined();

    await act(async () => {
      tree.root.findByProps({ testID: 'team-chat-react-🔥' }).props.onPress();
    });
    expect(realtimeClient.reactTeamChat).toHaveBeenCalledWith(
      'm_react_1',
      'msg_target_1',
      '🔥',
    );

    // Reaction update event renders reaction pill beneath bubble
    act(() => {
      (
        realtimeClient as unknown as { __emitTeamReact: (e: unknown) => void }
      ).__emitTeamReact({
        matchId: 'm_react_1',
        team: 'team_a',
        messageId: 'msg_target_1',
        reactions: { '🔥': ['u1', 'u3'] },
      });
    });
    expect(
      tree.root.findByProps({
        testID: 'team-chat-reaction-pill-msg_target_1-🔥',
      }),
    ).toBeDefined();

    // Long press -> Reply -> preview shown -> send passes replyToMessageId
    act(() => {
      tree.root
        .findByProps({ testID: 'team-chat-msg-msg_target_1' })
        .props.onLongPress();
    });
    act(() => {
      tree.root.findByProps({ testID: 'team-chat-reply-action' }).props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'team-chat-reply-preview' }),
    ).toBeDefined();

    act(() => {
      tree.root
        .findByProps({ testID: 'team-chat-input' })
        .props.onChangeText('Trying!');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'team-chat-send-btn' }).props.onPress();
    });
    expect(realtimeClient.sendTeamChat).toHaveBeenCalledWith(
      'm_react_1',
      'Trying!',
      'msg_target_1',
    );

    await act(async () => {
      tree.unmount();
    });
  });

  test('renders animated three-green-dot typing indicator and throttles typing events', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel
          matchId="m_typ_1"
          currentUserId="u1"
          isTeamMode={true}
          players={PLAYERS_4P}
        />,
      );
    });

    act(() => {
      tree.root.findByProps({ testID: 'team-chat-open-btn' }).props.onPress();
    });

    // Local user types -> emits typing start once (throttled) and stops on clear
    act(() => {
      tree.root
        .findByProps({ testID: 'team-chat-input' })
        .props.onChangeText('H');
      tree.root
        .findByProps({ testID: 'team-chat-input' })
        .props.onChangeText('Hi');
    });
    expect(realtimeClient.sendTeamChatTyping).toHaveBeenCalledWith('m_typ_1', true);
    expect(realtimeClient.sendTeamChatTyping).toHaveBeenCalledTimes(1);

    act(() => {
      tree.root
        .findByProps({ testID: 'team-chat-input' })
        .props.onChangeText('');
    });
    expect(realtimeClient.sendTeamChatTyping).toHaveBeenCalledWith('m_typ_1', false);

    // Remote participant typing -> shows 3 green dots and label; multiple typists combined
    act(() => {
      (
        realtimeClient as unknown as { __emitTeamTyping: (e: unknown) => void }
      ).__emitTeamTyping({
        matchId: 'm_typ_1',
        team: 'team_a',
        userId: 'u3',
        displayName: 'CarolMate',
        isTyping: true,
      });
    });
    const ind1 = tree.root.findByProps({ testID: 'team-chat-typing-indicator' });
    expect(ind1).toBeDefined();
    expect(tree.root.findByProps({ testID: 'typing-dot-0' })).toBeDefined();
    expect(tree.root.findByProps({ testID: 'typing-dot-1' })).toBeDefined();
    expect(tree.root.findByProps({ testID: 'typing-dot-2' })).toBeDefined();
    expect(ind1.findByType(Text).props.children).toBe('CarolMate is typing…');

    // Second typist joins
    act(() => {
      (
        realtimeClient as unknown as { __emitTeamTyping: (e: unknown) => void }
      ).__emitTeamTyping({
        matchId: 'm_typ_1',
        team: 'team_a',
        userId: 'u2',
        displayName: 'Bob',
        isTyping: true,
      });
    });
    expect(
      tree.root
        .findByProps({ testID: 'team-chat-typing-indicator' })
        .findByType(Text).props.children,
    ).toBe('CarolMate and Bob are typing…');

    // Typing stops -> indicator disappears once all typists stop
    act(() => {
      (
        realtimeClient as unknown as { __emitTeamTyping: (e: unknown) => void }
      ).__emitTeamTyping({
        matchId: 'm_typ_1',
        team: 'team_a',
        userId: 'u3',
        displayName: 'CarolMate',
        isTyping: false,
      });
      (
        realtimeClient as unknown as { __emitTeamTyping: (e: unknown) => void }
      ).__emitTeamTyping({
        matchId: 'm_typ_1',
        team: 'team_a',
        userId: 'u2',
        displayName: 'Bob',
        isTyping: false,
      });
    });
    expect(
      tree.root.findAllByProps({ testID: 'team-chat-typing-indicator' }),
    ).toHaveLength(0);

    await act(async () => {
      tree.unmount();
    });
  });

  test('swipe-to-reply activates reply preview and tapping quoted block handles navigation safely', async () => {
    let capturedConfig: Parameters<typeof PanResponder.create>[0] | null = null;
    const origCreate = PanResponder.create;
    const panSpy = jest
      .spyOn(PanResponder, 'create')
      .mockImplementation(cfg => {
        capturedConfig = cfg;
        return origCreate(cfg);
      });
    const springSpy = jest.spyOn(Animated, 'spring');

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel
          matchId="m_swipe_1"
          currentUserId="u1"
          isTeamMode={true}
          players={PLAYERS_4P}
        />,
      );
    });

    act(() => {
      tree.root.findByProps({ testID: 'team-chat-open-btn' }).props.onPress();
    });

    act(() => {
      (
        realtimeClient as unknown as { __emitTeamMsg: (e: unknown) => void }
      ).__emitTeamMsg({
        id: 'msg_orig_1',
        matchId: 'm_swipe_1',
        team: 'team_a',
        userId: 'u3',
        displayName: 'CarolMate',
        text: 'Watch red token!',
        ts: Date.now(),
      });
    });

    expect(capturedConfig).toBeTruthy();
    // Vertical scroll should NOT claim PanResponder
    expect(
      capturedConfig!.onMoveShouldSetPanResponder?.({} as any, { dx: 2, dy: 25 } as any),
    ).toBe(false);
    // Horizontal right-swipe claims PanResponder
    expect(
      capturedConfig!.onMoveShouldSetPanResponder?.({} as any, { dx: 20, dy: 2 } as any),
    ).toBe(true);

    // Horizontal swipe past threshold activates reply preview
    act(() => {
      capturedConfig!.onPanResponderGrant?.({} as any, {} as any);
      capturedConfig!.onPanResponderMove?.({} as any, { dx: 52, dy: 0 } as any);
      capturedConfig!.onPanResponderRelease?.({} as any, { dx: 52, dy: 0 } as any);
    });
    expect(
      tree.root.findByProps({ testID: 'team-chat-reply-preview' }),
    ).toBeDefined();
    expect(springSpy).toHaveBeenCalled();

    // Cancel reply removes preview
    act(() => {
      tree.root.findByProps({ testID: 'team-chat-cancel-reply' }).props.onPress();
    });
    expect(
      tree.root.findAllByProps({ testID: 'team-chat-reply-preview' }),
    ).toHaveLength(0);

    // Tapping a quoted block whose original message is missing does not crash
    act(() => {
      (
        realtimeClient as unknown as { __emitTeamMsg: (e: unknown) => void }
      ).__emitTeamMsg({
        id: 'msg_rep_missing',
        matchId: 'm_swipe_1',
        team: 'team_a',
        userId: 'u3',
        displayName: 'CarolMate',
        text: 'Replying to old message',
        replyTo: {
          messageId: 'msg_deleted_or_old',
          userId: 'u1',
          displayName: 'Alice',
          text: 'Old text',
        },
        ts: Date.now(),
      });
    });
    act(() => {
      tree.root
        .findByProps({ testID: 'team-chat-quote-msg_rep_missing' })
        .props.onPress();
    });

    panSpy.mockRestore();
    springSpy.mockRestore();

    await act(async () => {
      tree.unmount();
    });
  });

  test('establishes two-way WebRTC audio, handles offer/answer/ICE/glare, mute, and peer leave cleanly', async () => {
    const webrtc = require('react-native-webrtc');
    const localTrack = { enabled: true, stop: jest.fn() };
    (webrtc.mediaDevices.getUserMedia as jest.Mock).mockResolvedValueOnce({
      getAudioTracks: () => [localTrack],
      getTracks: () => [localTrack],
    });

    const createdPcs: any[] = [];
    (webrtc.RTCPeerConnection as jest.Mock).mockImplementation(() => {
      const pc: any = {
        addTrack: jest.fn(),
        createOffer: jest.fn().mockResolvedValue({ type: 'offer', sdp: 'offer-sdp-1' }),
        createAnswer: jest.fn().mockResolvedValue({ type: 'answer', sdp: 'answer-sdp-1' }),
        setLocalDescription: jest.fn().mockResolvedValue(undefined),
        setRemoteDescription: jest.fn().mockResolvedValue(undefined),
        addIceCandidate: jest.fn().mockResolvedValue(undefined),
        close: jest.fn(),
        signalingState: 'stable',
        remoteDescription: null,
        iceConnectionState: 'new',
        connectionState: 'new',
        onicecandidate: null,
        ontrack: null,
        onconnectionstatechange: null,
        oniceconnectionstatechange: null,
      };
      createdPcs.push(pc);
      return pc;
    });

    jest.spyOn(PermissionsAndroid, 'request').mockResolvedValueOnce(
      PermissionsAndroid.RESULTS.GRANTED,
    );
    (realtimeClient.joinTeamVoice as jest.Mock).mockResolvedValueOnce({
      ok: true,
      matchId: 'm_voice_live',
      team: 'team_a',
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      peers: ['u3'],
    });

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel
          matchId="m_voice_live"
          isTeamMode
          players={PLAYERS_4P}
          currentUserId="u1"
        />,
      );
    });

    // Auto-initialized on mount without tapping mic button
    expect(realtimeClient.joinTeamVoice).toHaveBeenCalledWith('m_voice_live');
    expect(tree.root.findAllByProps({ testID: 'team-voice-status' })).toHaveLength(0);
    expect(webrtc.mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: {
        googEchoCancellation: true,
        googNoiseSuppression: true,
        googAutoGainControl: true,
      },
      video: false,
    });
    expect(createdPcs).toHaveLength(1);
    const pc = createdPcs[0];
    expect(pc.addTrack).toHaveBeenCalledWith(localTrack, expect.any(Object));
    expect(realtimeClient.sendTeamVoiceOffer).toHaveBeenCalledWith(
      'm_voice_live',
      'u3',
      { type: 'offer', sdp: 'offer-sdp-1' },
    );

    // Remote track arrives and connection becomes connected
    const remoteTrack = { enabled: false };
    await act(async () => {
      pc.ontrack?.({
        track: remoteTrack,
        streams: [{ getAudioTracks: () => [remoteTrack] }],
      });
      pc.remoteDescription = { type: 'answer', sdp: 'answer-remote' };
      await (realtimeClient as any).__emitVoiceAnswer({
        matchId: 'm_voice_live',
        fromUserId: 'u3',
        sdp: { type: 'answer', sdp: 'answer-remote' },
      });
      await (realtimeClient as any).__emitVoiceIce({
        matchId: 'm_voice_live',
        fromUserId: 'u3',
        candidate: { candidate: 'cand-1', sdpMid: '0', sdpMLineIndex: 0 },
      });
      pc.connectionState = 'connected';
      pc.onconnectionstatechange?.();
    });

    expect(remoteTrack.enabled).toBe(true);
    expect(pc.addIceCandidate).toHaveBeenCalledTimes(1);

    // Starts muted by default; Unmute/Mute toggles actual local audio track enabled state without muting remote track
    expect(localTrack.enabled).toBe(false);
    expect(remoteTrack.enabled).toBe(true);
    act(() => {
      tree.root.findByProps({ testID: 'team-voice-mute-btn' }).props.onPress();
    });
    expect(localTrack.enabled).toBe(true);
    expect(remoteTrack.enabled).toBe(true);
    act(() => {
      tree.root.findByProps({ testID: 'team-voice-mute-btn' }).props.onPress();
    });
    expect(localTrack.enabled).toBe(false);

    // Incoming glare offer while in have-local-offer triggers rollback + answer
    pc.signalingState = 'have-local-offer';
    await act(async () => {
      await (realtimeClient as any).__emitVoiceOffer({
        matchId: 'm_voice_live',
        fromUserId: 'u3',
        sdp: { type: 'offer', sdp: 'glare-offer' },
      });
    });
    expect(pc.setLocalDescription).toHaveBeenCalledWith({ type: 'rollback' });
    expect(realtimeClient.sendTeamVoiceAnswer).toHaveBeenCalledWith(
      'm_voice_live',
      'u3',
      { type: 'answer', sdp: 'answer-sdp-1' },
    );

    // Peer leaves -> closes only that peer's connection
    act(() => {
      (realtimeClient as any).__emitVoicePeerLeft({
        matchId: 'm_voice_live',
        userId: 'u3',
      });
    });
    expect(pc.close).toHaveBeenCalled();

    // Unmount stops local mic track and leaves voice room
    await act(async () => {
      tree.unmount();
    });
    expect(localTrack.stop).toHaveBeenCalled();
    expect(realtimeClient.leaveTeamVoice).toHaveBeenCalledWith('m_voice_live');
  });

  test('triggers bounded ICE restart on failure and re-negotiates with refreshed TURN config on socket reconnect', async () => {
    const webrtc = require('react-native-webrtc');
    const localTrack = { enabled: true, stop: jest.fn(), readyState: 'live' };
    (webrtc.mediaDevices.getUserMedia as jest.Mock).mockResolvedValueOnce({
      getAudioTracks: () => [localTrack],
      getTracks: () => [localTrack],
    });

    const createdPcs: any[] = [];
    (webrtc.RTCPeerConnection as jest.Mock).mockImplementation(() => {
      const pc: any = {
        addTrack: jest.fn(),
        getSenders: jest.fn(() => []),
        restartIce: jest.fn(),
        getStats: jest.fn().mockResolvedValue(
          new Map([
            ['lc1', { id: 'lc1', type: 'local-candidate', candidateType: 'relay', protocol: 'tcp' }],
            ['rc1', { id: 'rc1', type: 'remote-candidate', candidateType: 'srflx' }],
            ['cp1', { id: 'cp1', type: 'candidate-pair', selected: true, nominated: true, state: 'succeeded', localCandidateId: 'lc1', remoteCandidateId: 'rc1' }],
          ]),
        ),
        createOffer: jest.fn().mockResolvedValue({ type: 'offer', sdp: 'offer-restart-sdp' }),
        createAnswer: jest.fn().mockResolvedValue({ type: 'answer', sdp: 'answer-sdp' }),
        setLocalDescription: jest.fn().mockResolvedValue(undefined),
        setRemoteDescription: jest.fn().mockResolvedValue(undefined),
        addIceCandidate: jest.fn().mockResolvedValue(undefined),
        close: jest.fn(),
        signalingState: 'stable',
        remoteDescription: null,
        iceConnectionState: 'new',
        connectionState: 'new',
        onicecandidate: null,
        ontrack: null,
        onconnectionstatechange: null,
        oniceconnectionstatechange: null,
      };
      createdPcs.push(pc);
      return pc;
    });

    jest.spyOn(PermissionsAndroid, 'request').mockResolvedValueOnce(
      PermissionsAndroid.RESULTS.GRANTED,
    );
    (realtimeClient.joinTeamVoice as jest.Mock).mockResolvedValueOnce({
      ok: true,
      matchId: 'm_ice_recover',
      team: 'match_all',
      iceServers: [
        { urls: ['stun:stun.example.org:80'] },
        { urls: ['turn:turn.example.org:443?transport=tcp'], username: 'u', credential: 'c' },
      ],
      peers: ['u2'],
    });

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <TeamCommsPanel
          matchId="m_ice_recover"
          isTeamMode
          players={[
            { userId: 'u1', displayName: 'Alice', playerId: 'LA-1', avatar: 'default', seat: 0, color: 'red', connected: true },
            { userId: 'u2', displayName: 'Bob', playerId: 'LA-2', avatar: 'royal', seat: 1, color: 'yellow', connected: true },
          ]}
          currentUserId="u1"
        />,
      );
    });

    const pc = createdPcs[0];
    expect(pc).toBeDefined();

    // Connected -> inspects getStats() for relay vs direct diagnostics
    await act(async () => {
      pc.connectionState = 'connected';
      pc.onconnectionstatechange?.();
    });
    expect(pc.getStats).toHaveBeenCalled();

    // Failed -> triggers bounded ICE restart
    await act(async () => {
      pc.connectionState = 'failed';
      pc.onconnectionstatechange?.();
    });
    expect(pc.restartIce).toHaveBeenCalledTimes(1);
    expect(pc.createOffer).toHaveBeenCalledWith({ iceRestart: true });

    // Socket disconnect -> reconnect refreshes ICE servers and restarts non-connected peer
    (realtimeClient.joinTeamVoice as jest.Mock).mockResolvedValueOnce({
      ok: true,
      matchId: 'm_ice_recover',
      team: 'match_all',
      iceServers: [
        { urls: ['turn:turn.example.org:443?transport=tcp'], username: 'u', credential: 'c' },
      ],
      peers: ['u2'],
    });
    await act(async () => {
      (realtimeClient as any).__emitConnState('disconnected');
      (realtimeClient as any).__emitConnState('connected');
    });
    expect(realtimeClient.joinTeamVoice).toHaveBeenCalledTimes(2);
    expect(pc.restartIce).toHaveBeenCalledTimes(2);

    await act(async () => {
      tree.unmount();
    });
  });
});
