/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import OnlineGameScreen from '../src/screens/OnlineGameScreen';
import {
  realtimeClient,
  type MatchFinishedEvent,
  type MatchStartEvent,
} from '../src/services/realtimeClient';

jest.setTimeout(30000);

jest.mock('../src/components/LudoBoard', () => 'LudoBoard');
jest.mock('../src/components/Dice', () => {
  const actual = jest.requireActual('../src/components/Dice');
  return {
    __esModule: true,
    default: 'Dice3D',
    Dice3D: 'Dice3D',
    DICE_BORDER: 3,
    DICE_SVG: 44,
    DICE_TILE: 50,
    DICE_SPIN_MS: actual.DICE_SPIN_MS,
    DICE_LAND_MS: actual.DICE_LAND_MS,
  };
});
jest.mock('../src/components/Token', () => ({
  __esModule: true,
  default: 'BoardToken',
  BoardToken: 'BoardToken',
  TokenPin: 'TokenPin',
  TokenSelectionRing: 'TokenSelectionRing',
}));
jest.mock('../src/components/TokenFinishBurst', () => 'TokenFinishBurst');
jest.mock('../src/components/ExitConfirmationModal', () => 'ExitConfirmationModal');
jest.mock('../src/screens/WinnerScreen', () => 'WinnerScreen');

jest.mock('../src/services/realtimeClient', () => {
  const diceListeners = new Set();
  const moveListeners = new Set();
  const turnListeners = new Set();
  const stateListeners = new Set();
  const finishListeners = new Set();
  const statusListeners = new Set();
  const connListeners = new Set();
  const voiceStatusListeners = new Set();
  const voicePeerLeftListeners = new Set();

  return {
    realtimeClient: {
      getState: jest.fn(() => 'connected'),
      reconnect: jest.fn(() => true),
      rollMatchDice: jest.fn(),
      moveMatchToken: jest.fn(),
      resyncMatch: jest.fn(),
      leaveMatch: jest.fn(),
      onChatQuick: jest.fn(() => () => {}),
      onChatEmoji: jest.fn(() => () => {}),
      sendQuickChat: jest.fn(() => Promise.resolve({ ok: true })),
      sendEmojiReaction: jest.fn(() => Promise.resolve({ ok: true })),
      onConnectionStateChange: jest.fn((fn: unknown) => {
        connListeners.add(fn);
        return () => connListeners.delete(fn);
      }),
      onMatchDiceRolled: jest.fn((fn: unknown) => {
        diceListeners.add(fn);
        return () => diceListeners.delete(fn);
      }),
      onMatchTokenMoved: jest.fn((fn: unknown) => {
        moveListeners.add(fn);
        return () => moveListeners.delete(fn);
      }),
      onMatchTurnChanged: jest.fn((fn: unknown) => {
        turnListeners.add(fn);
        return () => turnListeners.delete(fn);
      }),
      onMatchState: jest.fn((fn: unknown) => {
        stateListeners.add(fn);
        return () => stateListeners.delete(fn);
      }),
      onMatchFinished: jest.fn((fn: unknown) => {
        finishListeners.add(fn);
        return () => finishListeners.delete(fn);
      }),
      onMatchPlayerStatus: jest.fn((fn: unknown) => {
        statusListeners.add(fn);
        return () => statusListeners.delete(fn);
      }),
      joinTeamVoice: jest.fn(() =>
        Promise.resolve({
          ok: true,
          matchId: 'match-1',
          team: 'match_all',
          iceServers: [],
          peers: ['u2'],
          peerStatuses: { u2: 'disconnected' },
        }),
      ),
      leaveTeamVoice: jest.fn(() => Promise.resolve({ ok: true })),
      sendTeamVoiceOffer: jest.fn(() => Promise.resolve({ ok: true })),
      sendTeamVoiceAnswer: jest.fn(() => Promise.resolve({ ok: true })),
      sendTeamVoiceIceCandidate: jest.fn(() => Promise.resolve({ ok: true })),
      sendTeamVoiceStatus: jest.fn(() => Promise.resolve({ ok: true })),
      onTeamVoiceStatus: jest.fn((fn: unknown) => {
        voiceStatusListeners.add(fn);
        return () => voiceStatusListeners.delete(fn);
      }),
      onTeamVoicePeerLeft: jest.fn((fn: unknown) => {
        voicePeerLeftListeners.add(fn);
        return () => voicePeerLeftListeners.delete(fn);
      }),
      __listeners: {
        diceListeners,
        moveListeners,
        turnListeners,
        stateListeners,
        finishListeners,
        statusListeners,
        connListeners,
        voiceStatusListeners,
        voicePeerLeftListeners,
      },
    },
  };
});

type MockedClient = typeof realtimeClient & {
  __listeners: {
    diceListeners: Set<(evt: unknown) => void>;
    moveListeners: Set<(evt: unknown) => void>;
    turnListeners: Set<(evt: unknown) => void>;
    stateListeners: Set<(evt: unknown) => void>;
    finishListeners: Set<(evt: unknown) => void>;
    statusListeners: Set<(evt: unknown) => void>;
    connListeners: Set<(state: string) => void>;
    voiceStatusListeners: Set<(evt: unknown) => void>;
    voicePeerLeftListeners: Set<(evt: unknown) => void>;
  };
};

const mockClient = realtimeClient as MockedClient;

const baseMatch: MatchStartEvent = {
  matchId: 'match-1',
  seat: 0,
  color: 'red',
  rulesetId: 'classic@1',
  seq: 1,
  turnId: 'turn-1',
  turnDeadline: Date.now() + 30000,
  players: [
    {
      userId: 'u1',
      displayName: 'Alice',
      playerId: 'LA-1',
      seat: 0,
      color: 'red',
      connected: true,
    },
    {
      userId: 'u2',
      displayName: 'Bob',
      playerId: 'LA-2',
      seat: 1,
      color: 'yellow',
      connected: true,
    },
  ],
  state: {
    activeColors: ['red', 'yellow'],
    tokens: {
      red: [0, 0, 0, 0],
      green: [0, 0, 0, 0],
      yellow: [0, 0, 0, 0],
      blue: [0, 0, 0, 0],
    },
    turnIdx: 0,
    phase: 'roll',
    dice: null,
    validMoves: [],
    sixes: 0,
    winners: [],
  },
};

describe('OnlineGameScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    Object.values(mockClient.__listeners).forEach(set => set.clear());
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('renders authoritative turn, sends roll request, handles STALE_TURN resync, and cleans up listeners', async () => {
    (mockClient.rollMatchDice as jest.Mock)
      .mockResolvedValueOnce({
        ok: true,
        matchId: 'match-1',
        seq: 2,
        value: 6,
        legalMoves: [0, 1, 2, 3],
        turnId: 'turn-2',
        state: {
          ...baseMatch.state,
          phase: 'move',
          dice: 6,
          validMoves: [0, 1, 2, 3],
          sixes: 1,
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        code: 'STALE_TURN',
        message: 'Turn reference is stale.',
      });

    (mockClient.resyncMatch as jest.Mock).mockResolvedValue({
      ok: true,
      matchId: 'match-1',
      seq: 3,
      turnId: 'turn-3',
      turnDeadline: Date.now() + 30000,
      players: baseMatch.players,
      state: baseMatch.state,
      ranking: null,
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineGameScreen
          initialMatch={baseMatch}
          currentUserId="u1"
          onExit={jest.fn()}
        />,
      );
    });

    expect(renderer.root.findByProps({ testID: 'online-turn-arrow-red' })).toBeTruthy();
    expect(renderer.root.findAllByProps({ testID: 'online-turn-arrow-yellow' }).length).toBe(0);
    expect(renderer.root.findAllByProps({ testID: 'online-dice-pulse-border' }).length).toBe(0);

    // Simulate socket disconnect -> reconnecting banner + retry button shown; reconnect -> resyncMatch triggered
    await act(async () => {
      mockClient.__listeners.connListeners.forEach(fn => fn('disconnected'));
    });
    expect(
      renderer.root.findByProps({ testID: 'online-reconnecting-banner' }),
    ).toBeTruthy();
    const retryBtn = renderer.root.findByProps({
      testID: 'online-retry-sync-btn',
    });
    await act(async () => {
      retryBtn.props.onPress();
    });
    expect(mockClient.resyncMatch).toHaveBeenCalledTimes(1);

    await act(async () => {
      mockClient.__listeners.connListeners.forEach(fn => fn('connected'));
    });
    expect(mockClient.resyncMatch).toHaveBeenCalledTimes(2);

    // Out-of-order stale seq event is ignored (does not overwrite newer seq)
    await act(async () => {
      mockClient.__listeners.turnListeners.forEach(fn =>
        fn({
          matchId: 'match-1',
          seq: 1,
          userId: 'u2',
          color: 'yellow',
          turnId: 'turn-stale',
          turnDeadline: Date.now() + 30000,
        }),
      );
    });
    expect(renderer.root.findByProps({ testID: 'online-turn-arrow-red' })).toBeTruthy();
    expect(renderer.root.findAllByProps({ testID: 'online-turn-arrow-yellow' }).length).toBe(0);

    const rollBtn = renderer.root.findByProps({ testID: 'online-roll-btn' });
    await act(async () => {
      rollBtn.props.onPress();
    });

    expect(mockClient.rollMatchDice).toHaveBeenCalledWith({
      matchId: 'match-1',
      turnId: 'turn-3',
    });

    // Simulate match:finished broadcast
    const finishedEvt: MatchFinishedEvent = {
      matchId: 'match-1',
      seq: 10,
      ranking: [
        {
          rank: 1,
          color: 'red',
          userId: 'u1',
          displayName: 'Alice',
          playerId: 'LA-1',
        },
        {
          rank: 2,
          color: 'yellow',
          userId: 'u2',
          displayName: 'Bob',
          playerId: 'LA-2',
        },
      ],
      rewards: [],
      xp: [],
    };

    await act(async () => {
      mockClient.__listeners.finishListeners.forEach(fn => fn(finishedEvt));
    });

    const winnerScreen = renderer.root.findByType('WinnerScreen' as never);
    expect(winnerScreen.props.rankings).toEqual([
      { color: 'red', name: 'Alice', isWinner: true, isHuman: true },
      { color: 'yellow', name: 'Bob', isWinner: false, isHuman: true },
    ]);

    await act(async () => {
      renderer.unmount();
    });

    Object.values(mockClient.__listeners).forEach(set => {
      expect(set.size).toBe(0);
    });
  });

  test('displays real-time voice status icons on every active player card and isolates updates per match', async () => {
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
        createOffer: jest.fn().mockResolvedValue({ type: 'offer', sdp: 'sdp-1' }),
        createAnswer: jest.fn().mockResolvedValue({ type: 'answer', sdp: 'sdp-2' }),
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

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineGameScreen
          initialMatch={baseMatch}
          currentUserId="u1"
          onExit={jest.fn()}
        />,
      );
    });

    // Before WebRTC connects, both player cards show disconnected (never unmuted)
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-red' }).props
        .accessibilityLabel,
    ).toBe('You voice disconnected');
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-yellow' }).props
        .accessibilityLabel,
    ).toBe('Bob voice disconnected');

    // WebRTC connects -> local player is default-muted (not disconnected), remote status updates via teamVoice:status
    const pc = createdPcs[0];
    await act(async () => {
      pc.connectionState = 'connected';
      pc.onconnectionstatechange?.();
    });
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-red' }).props
        .accessibilityLabel,
    ).toBe('You voice muted');
    expect(localTrack.enabled).toBe(false);
    expect(
      renderer.root.findAllByProps({ testID: 'team-voice-mute-btn' }),
    ).toHaveLength(0);

    // Tapping local player's mic icon unmutes real audio track & broadcasts unmuted; tapping again mutes
    act(() => {
      renderer.root.findByProps({ testID: 'online-voice-status-red' }).props.onPress();
    });
    expect(localTrack.enabled).toBe(true);
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-red' }).props
        .accessibilityLabel,
    ).toBe('You voice unmuted');
    expect(mockClient.sendTeamVoiceStatus).toHaveBeenLastCalledWith('match-1', 'unmuted');

    act(() => {
      renderer.root.findByProps({ testID: 'online-voice-status-red' }).props.onPress();
    });
    expect(localTrack.enabled).toBe(false);
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-red' }).props
        .accessibilityLabel,
    ).toBe('You voice muted');
    expect(mockClient.sendTeamVoiceStatus).toHaveBeenLastCalledWith('match-1', 'muted');

    // Remote player's icon is non-interactive (no onPress)
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-yellow' }).props
        .onPress,
    ).toBeUndefined();

    // Remote player unmutes -> mutes -> disconnects; another match's event is ignored
    await act(async () => {
      mockClient.__listeners.voiceStatusListeners.forEach(fn =>
        fn({ matchId: 'other-match', team: 'match_all', userId: 'u2', status: 'unmuted' }),
      );
    });
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-yellow' }).props
        .accessibilityLabel,
    ).toBe('Bob voice disconnected');

    await act(async () => {
      mockClient.__listeners.voiceStatusListeners.forEach(fn =>
        fn({ matchId: 'match-1', team: 'match_all', userId: 'u2', status: 'unmuted' }),
      );
    });
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-yellow' }).props
        .accessibilityLabel,
    ).toBe('Bob voice unmuted');

    await act(async () => {
      mockClient.__listeners.voiceStatusListeners.forEach(fn =>
        fn({ matchId: 'match-1', team: 'match_all', userId: 'u2', status: 'muted' }),
      );
    });
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-yellow' }).props
        .accessibilityLabel,
    ).toBe('Bob voice muted');

    await act(async () => {
      mockClient.__listeners.voicePeerLeftListeners.forEach(fn =>
        fn({ matchId: 'match-1', team: 'match_all', userId: 'u2' }),
      );
    });
    expect(
      renderer.root.findByProps({ testID: 'online-voice-status-yellow' }).props
        .accessibilityLabel,
    ).toBe('Bob voice disconnected');

    await act(async () => {
      renderer.unmount();
    });
  });

  test('ConnectionLostModal ignores brief/voice-only failures, shows on sustained disconnect, prevents duplicate reconnects, and recovers match state', async () => {
    jest.useFakeTimers();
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
        createOffer: jest.fn().mockResolvedValue({ type: 'offer', sdp: 'sdp-1' }),
        createAnswer: jest.fn().mockResolvedValue({ type: 'answer', sdp: 'sdp-2' }),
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

    (mockClient.getState as jest.Mock).mockReturnValue('connected');
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineGameScreen
          initialMatch={baseMatch}
          currentUserId="u1"
          onExit={jest.fn()}
        />,
      );
    });

    // 1. Healthy connection -> popup hidden
    expect(
      renderer.root.findAllByProps({ testID: 'online-connection-lost-modal' }),
    ).toHaveLength(0);

    // 2. Voice-only WebRTC failure does NOT trigger game connection popup
    if (createdPcs[0]) {
      await act(async () => {
        createdPcs[0].connectionState = 'failed';
        createdPcs[0].onconnectionstatechange?.();
      });
    }
    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(
      renderer.root.findAllByProps({ testID: 'online-connection-lost-modal' }),
    ).toHaveLength(0);

    // 3. Brief disconnect (< 2500ms) recovers without showing popup
    (mockClient.getState as jest.Mock).mockReturnValue('disconnected');
    await act(async () => {
      mockClient.__listeners.connListeners.forEach(fn => fn('disconnected'));
    });
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    (mockClient.getState as jest.Mock).mockReturnValue('connected');
    (mockClient.resyncMatch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      matchId: 'match-1',
      seq: 1,
      turnId: 'turn-1',
      players: baseMatch.players,
      state: baseMatch.state,
      ranking: null,
    });
    await act(async () => {
      mockClient.__listeners.connListeners.forEach(fn => fn('connected'));
    });
    act(() => {
      jest.advanceTimersByTime(2500);
    });
    expect(
      renderer.root.findAllByProps({ testID: 'online-connection-lost-modal' }),
    ).toHaveLength(0);

    // 4. Sustained disconnect (>= 2500ms) -> shows Connection Lost! popup (repeated disconnect does not duplicate)
    (mockClient.getState as jest.Mock).mockReturnValue('disconnected');
    await act(async () => {
      mockClient.__listeners.connListeners.forEach(fn => fn('disconnected'));
      mockClient.__listeners.connListeners.forEach(fn => fn('error'));
    });
    act(() => {
      jest.advanceTimersByTime(2600);
    });
    expect(
      renderer.root.findByProps({ testID: 'online-connection-lost-modal' }),
    ).toBeTruthy();

    // 5. Failed reconnect shows error and allows retry; loading prevents duplicate calls
    let resolveResync!: (v: unknown) => void;
    (mockClient.resyncMatch as jest.Mock).mockImplementation(
      () =>
        new Promise(res => {
          resolveResync = res;
        }),
    );
    (mockClient.reconnect as jest.Mock).mockImplementationOnce(() => {
      (mockClient.getState as jest.Mock).mockReturnValue('connected');
      return true;
    });

    const btn = renderer.root.findByProps({
      testID: 'online-connection-reconnect-btn',
    });
    await act(async () => {
      btn.props.onPress();
      btn.props.onPress();
    });
    expect(mockClient.reconnect).toHaveBeenCalledTimes(1);
    expect(
      renderer.root.findByProps({
        testID: 'online-connection-reconnect-btn',
      }).props.disabled,
    ).toBe(true);

    await act(async () => {
      resolveResync({ ok: false, message: 'Server busy' });
    });
    expect(
      renderer.root.findByProps({ testID: 'online-connection-error' }).props
        .children,
    ).toBe('Server busy');
    expect(
      renderer.root.findByProps({ testID: 'online-connection-lost-modal' }),
    ).toBeTruthy();

    // 6. Successful retry restores state and dismisses popup
    (mockClient.resyncMatch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      matchId: 'match-1',
      seq: 5,
      turnId: 'turn-5',
      players: baseMatch.players,
      state: { ...baseMatch.state, turnIdx: 1 },
      ranking: null,
    });
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'online-connection-reconnect-btn' })
        .props.onPress();
    });
    expect(
      renderer.root.findAllByProps({ testID: 'online-connection-lost-modal' }),
    ).toHaveLength(0);

    jest.useRealTimers();
    await act(async () => {
      renderer.unmount();
    });
    Object.values(mockClient.__listeners).forEach(set => {
      expect(set.size).toBe(0);
    });
  });

  test('plays dice-roll sound on local online roll without replaying on remote dice events or reconnects', async () => {
    const { NativeModules, Platform } = require('react-native');
    const { DICE_LAND_MS, DICE_SPIN_MS } = require('../src/components/Dice');
    const { resetDiceRollSoundDebounceForTests } = require('../src/utils/soundEffects');
    expect(DICE_SPIN_MS + DICE_LAND_MS).toBe(1100);
    Platform.OS = 'android';
    const onlinePlayMock = jest.fn().mockResolvedValue(true);
    const onlineStopMock = jest.fn();
    NativeModules.SoundEffectsModule = {
      playDiceRoll: onlinePlayMock,
      stopDiceRoll: onlineStopMock,
    };
    resetDiceRollSoundDebounceForTests();

    (mockClient.getState as jest.Mock).mockReturnValue('connected');
    (mockClient.rollMatchDice as jest.Mock).mockReset();
    (mockClient.rollMatchDice as jest.Mock).mockResolvedValueOnce({
      ok: true,
      matchId: 'match-1',
      seq: 2,
      value: 4,
      legalMoves: [0],
      turnId: 'turn-1',
      state: { ...baseMatch.state, phase: 'move', dice: 4, validMoves: [0] },
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineGameScreen
          initialMatch={baseMatch}
          currentUserId="u1"
          onExit={jest.fn()}
        />,
      );
    });

    // Local roll starts sound immediately at 0% once per valid roll
    await act(async () => {
      renderer.root.findByProps({ testID: 'online-roll-btn' }).props.onPress();
    });
    expect(onlinePlayMock).toHaveBeenCalledTimes(1);

    // Remote dice event and reconnect resync do NOT replay local sound
    await act(async () => {
      mockClient.__listeners.diceListeners.forEach(fn =>
        fn({
          matchId: 'match-1',
          seq: 3,
          userId: 'u2',
          color: 'yellow',
          value: 5,
          legalMoves: [0],
          turnId: 'turn-2',
          state: { ...baseMatch.state, turnIdx: 1, phase: 'move', dice: 5, validMoves: [0] },
        }),
      );
      mockClient.__listeners.connListeners.forEach(fn => fn('connected'));
    });
    expect(onlinePlayMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.unmount();
    });
    expect(onlineStopMock).toHaveBeenCalled();
  });

  test('plays authoritative Online gameplay SFX for yard exit, safe spot, capture, home finish, and victory without duplicates or reconnect replay', async () => {
    const { Animated, NativeModules, Platform } = require('react-native');
    const { resetDiceRollSoundDebounceForTests } = require('../src/utils/soundEffects');

    Platform.OS = 'android';
    const playSfxMock = jest.fn().mockResolvedValue(true);
    const stopGameplaySfxMock = jest.fn();
    NativeModules.SoundEffectsModule = {
      playSfx: playSfxMock,
      stopAllGameplaySfx: stopGameplaySfxMock,
    };
    resetDiceRollSoundDebounceForTests();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineGameScreen
          initialMatch={baseMatch}
          currentUserId="u1"
          onExit={jest.fn()}
        />,
      );
    });

    // 1. Yard exit (seq 2): plays pile_move once; duplicate seq 2 is ignored
    await act(async () => {
      const evtYard = {
        matchId: 'match-1',
        seq: 2,
        userId: 'u1',
        color: 'red',
        tokenIndex: 0,
        from: 0,
        to: 1,
        steps: [],
        captured: false,
        state: { ...baseMatch.state, tokens: { ...baseMatch.state.tokens, red: [1, 0, 0, 0] } },
      };
      // note: steps: [1] triggers yard exit
      mockClient.__listeners.moveListeners.forEach(fn =>
        fn({ ...evtYard, steps: [1] }),
      );
      mockClient.__listeners.moveListeners.forEach(fn =>
        fn({ ...evtYard, steps: [1] }),
      );
    });
    expect(playSfxMock.mock.calls.filter((c: unknown[]) => c[0] === 'pile_move')).toHaveLength(1);

    const loopSpy = jest.spyOn(Animated, 'loop').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as typeof Animated.CompositeAnimation,
    );
    const seqSpy = jest.spyOn(Animated, 'sequence').mockImplementation(
      () =>
        ({
          start: (cb?: (res: { finished: boolean }) => void) => {
            setTimeout(() => cb?.({ finished: true }), 900);
          },
          stop: jest.fn(),
          reset: jest.fn(),
          _isUsingNativeDriver: () => true,
        }) as unknown as typeof Animated.CompositeAnimation,
    );
    const flushAnim = () => {
      jest.advanceTimersByTime(1000);
    };

    // 2. Passing over safe spot (1->10, red trackIndex(9)=8 is safe, to=10 is NOT safe): no safe_spot
    await act(async () => {
      mockClient.__listeners.moveListeners.forEach(fn =>
        fn({
          matchId: 'match-1',
          seq: 3,
          userId: 'u1',
          color: 'red',
          tokenIndex: 0,
          from: 7,
          to: 10,
          steps: [8, 9, 10],
          captured: false,
          state: { ...baseMatch.state, tokens: { ...baseMatch.state.tokens, red: [10, 0, 0, 0] } },
        }),
      );
      flushAnim();
    });
    expect(playSfxMock.mock.calls.filter((c: unknown[]) => c[0] === 'safe_spot')).toHaveLength(0);

    // 3. Landing on safe spot (red to=9 -> trackIndex 8): plays safe_spot once
    await act(async () => {
      mockClient.__listeners.moveListeners.forEach(fn =>
        fn({
          matchId: 'match-1',
          seq: 4,
          userId: 'u2',
          color: 'red',
          tokenIndex: 1,
          from: 5,
          to: 9,
          steps: [6, 7, 8, 9],
          captured: false,
          state: { ...baseMatch.state, tokens: { ...baseMatch.state.tokens, red: [10, 9, 0, 0] } },
        }),
      );
      flushAnim();
    });
    expect(playSfxMock.mock.calls.filter((c: unknown[]) => c[0] === 'safe_spot')).toHaveLength(1);
    // Yard exit (1 step) + 3-step move + 4-step move = 1 + 3 + 4 = 8 pile_move cell jumps
    expect(playSfxMock.mock.calls.filter((c: unknown[]) => c[0] === 'pile_move')).toHaveLength(8);

    // 4. Confirmed capture (seq 5): plays collide once
    await act(async () => {
      mockClient.__listeners.moveListeners.forEach(fn =>
        fn({
          matchId: 'match-1',
          seq: 5,
          userId: 'u1',
          color: 'red',
          tokenIndex: 0,
          from: 10,
          to: 12,
          steps: [11, 12],
          captured: [{ color: 'yellow', tokenIndex: 0 }],
          state: { ...baseMatch.state, tokens: { ...baseMatch.state.tokens, red: [12, 9, 0, 0] } },
        }),
      );
      flushAnim();
    });
    expect(playSfxMock.mock.calls.filter((c: unknown[]) => c[0] === 'collide')).toHaveLength(1);

    // 5. Token home finish (seq 6, not match ending): plays home_win once
    await act(async () => {
      mockClient.__listeners.moveListeners.forEach(fn =>
        fn({
          matchId: 'match-1',
          seq: 6,
          userId: 'u1',
          color: 'red',
          tokenIndex: 0,
          from: 54,
          to: 57,
          steps: [55, 56, 57],
          captured: false,
          state: { ...baseMatch.state, tokens: { ...baseMatch.state.tokens, red: [57, 9, 0, 0] } },
        }),
      );
      flushAnim();
    });
    expect(playSfxMock.mock.calls.filter((c: unknown[]) => c[0] === 'home_win')).toHaveLength(1);

    // 6. Match victory (match:finished): plays cheer once; reconnect/resync does NOT replay cheer
    await act(async () => {
      mockClient.__listeners.finishListeners.forEach(fn =>
        fn({
          matchId: 'match-1',
          seq: 7,
          ranking: [
            { rank: 1, color: 'red', userId: 'u1', displayName: 'Alice', playerId: 'LA-1' },
            { rank: 2, color: 'yellow', userId: 'u2', displayName: 'Bob', playerId: 'LA-2' },
          ],
          rewards: [],
        }),
      );
      mockClient.__listeners.connListeners.forEach(fn => fn('connected'));
    });
    expect(playSfxMock.mock.calls.filter((c: unknown[]) => c[0] === 'cheer')).toHaveLength(1);

    loopSpy.mockRestore();
    seqSpy.mockRestore();
    await act(async () => {
      renderer.unmount();
    });
    expect(stopGameplaySfxMock).toHaveBeenCalled();
  });
});
