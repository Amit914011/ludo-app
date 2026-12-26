/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ToastProvider } from '../src/components/ArenaToast';
import OnlineLobbyScreen from '../src/screens/OnlineLobbyScreen';
import { realtimeClient } from '../src/services/realtimeClient';

jest.setTimeout(15000);

jest.mock('../src/services/walletApi', () => ({
  fetchTiersConfig: jest.fn().mockResolvedValue({
    liveCoinTiersEnabled: false,
    tiers: [
      {
        id: 'free',
        name: 'Free Practice',
        entryFee: 0,
        feePercent: 0,
        enabled: true,
        payouts2p: [0],
        payouts4p: [0, 0],
      },
      {
        id: 'bronze',
        name: 'Bronze Table',
        entryFee: 100,
        feePercent: 10,
        enabled: true,
        payouts2p: [180],
        payouts4p: [250, 110],
      },
    ],
  }),
  fetchModesConfig: jest.fn().mockResolvedValue({
    modes: [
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
    ],
  }),
}));

jest.mock('../src/services/realtimeClient', () => {
  const queueListeners = new Set();
  const roomListeners = new Set();
  const kickedListeners = new Set();
  const inviteUpdListeners = new Set();

  return {
    realtimeClient: {
      joinQueue: jest.fn(),
      cancelQueue: jest.fn(),
      fetchOnlinePlayers: jest.fn().mockResolvedValue({ ok: true, players: [] }),
      sendQuickMatchInvite: jest.fn(),
      respondQuickMatchInvite: jest.fn(),
      cancelQuickMatchInvite: jest.fn(),
      createRoom: jest.fn(),
      joinRoom: jest.fn(),
      setRoomReady: jest.fn(),
      setRoomPlayers: jest.fn(),
      kickFromRoom: jest.fn(),
      leaveRoom: jest.fn(),
      startRoom: jest.fn(),
      onQueueStatus: jest.fn((fn: unknown) => {
        queueListeners.add(fn);
        return () => queueListeners.delete(fn);
      }),
      onRoomUpdate: jest.fn((fn: unknown) => {
        roomListeners.add(fn);
        return () => roomListeners.delete(fn);
      }),
      onRoomKicked: jest.fn((fn: unknown) => {
        kickedListeners.add(fn);
        return () => kickedListeners.delete(fn);
      }),
      onMatchStart: jest.fn(() => () => {}),
      onQuickMatchInviteUpdated: jest.fn((fn: unknown) => {
        inviteUpdListeners.add(fn);
        return () => inviteUpdListeners.delete(fn);
      }),
      __listeners: {
        queueListeners,
        roomListeners,
        kickedListeners,
        inviteUpdListeners,
      },
    },
  };
});

type MockedClient = typeof realtimeClient & {
  __listeners: {
    queueListeners: Set<(evt: unknown) => void>;
    roomListeners: Set<(evt: unknown) => void>;
    kickedListeners: Set<(evt: unknown) => void>;
    inviteUpdListeners: Set<(evt: unknown) => void>;
  };
};

const mockClient = realtimeClient as MockedClient;

describe('OnlineLobbyScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockClient.__listeners.queueListeners.clear();
    mockClient.__listeners.roomListeners.clear();
    mockClient.__listeners.kickedListeners.clear();
  });

  test('Quick Match: opens online players, guards duplicate invite taps, cancels invite, and cleans up listeners', async () => {
    (mockClient.fetchOnlinePlayers as jest.Mock).mockResolvedValue({
      ok: true,
      players: [
        { userId: 'u2', username: 'bob', displayName: 'Bob', playerId: 'LA-2', avatar: 'royal', online: true, availability: 'available', level: 3, xp: 120 },
      ],
    });
    let resolveInvite!: (val: unknown) => void;
    (mockClient.sendQuickMatchInvite as jest.Mock).mockImplementation(
      () =>
        new Promise(resolve => {
          resolveInvite = resolve;
        }),
    );
    (mockClient.cancelQuickMatchInvite as jest.Mock).mockResolvedValue({
      ok: true,
      invite: { inviteId: 'qinv_1', state: 'cancelled' },
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineLobbyScreen
          initialMode="quickMatch"
          currentUserId="u1"
          onBack={jest.fn()}
        />,
      );
    });

    expect(mockClient.__listeners.queueListeners.size).toBe(1);
    expect(mockClient.__listeners.roomListeners.size).toBe(1);
    expect(mockClient.__listeners.kickedListeners.size).toBe(1);

    await act(async () => {
      renderer.root.findByProps({ testID: 'find-match-btn' }).props.onPress();
    });
    expect(mockClient.joinQueue).not.toHaveBeenCalled();
    expect(mockClient.fetchOnlinePlayers).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.root.findByProps({ testID: 'select-player-u2' }).props.onPress();
    });

    const confirmBtn = renderer.root.findByProps({ testID: 'confirm-opponents-btn' });
    await act(async () => {
      confirmBtn.props.onPress();
      confirmBtn.props.onPress();
    });
    expect(mockClient.sendQuickMatchInvite).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveInvite({
        ok: true,
        invite: {
          inviteId: 'qinv_1',
          hostId: 'u1',
          hostName: 'U1',
          hostPlayerId: null,
          players: 2,
          tier: 'free',
          rulesetId: 'classic@1',
          state: 'pending',
          reason: null,
          expiresAt: Date.now() + 45000,
          opponents: [{ userId: 'u2', username: 'bob', displayName: 'Bob', playerId: 'LA-2', status: 'pending' }],
        },
      });
    });

    const cancelBtn = renderer.root.findByProps({ testID: 'cancel-invite-btn' });
    await act(async () => {
      cancelBtn.props.onPress();
    });
    expect(mockClient.cancelQuickMatchInvite).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.unmount();
    });

    expect(mockClient.__listeners.queueListeners.size).toBe(0);
    expect(mockClient.__listeners.roomListeners.size).toBe(0);
    expect(mockClient.__listeners.kickedListeners.size).toBe(0);
  });

  test('Private Room: create room, display code, and show ROOM_FULL error on failed join', async () => {
    (mockClient.joinRoom as jest.Mock).mockResolvedValue({
      ok: false,
      code: 'ROOM_FULL',
      message: 'Room is full.',
    });
    (mockClient.createRoom as jest.Mock).mockResolvedValue({
      ok: true,
      room: {
        code: 'ABCD23',
        kind: 'private',
        tier: 'free',
        rulesetId: 'classic@1',
        maxPlayers: 2,
        hostId: 'u1',
        state: 'waiting',
        matchId: null,
        expiresAt: null,
        seq: 1,
        players: [
          {
            userId: 'u1',
            username: 'alice',
            displayName: 'Alice',
            playerId: 'LA-1',
            seat: 0,
            color: 'red',
            ready: true,
            connected: true,
          },
        ],
      },
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <OnlineLobbyScreen
            initialMode="privateRoom"
            currentUserId="u1"
            onBack={jest.fn()}
          />
        </ToastProvider>,
      );
    });

    const codeInput = renderer.root.findByProps({ testID: 'room-code-input' });
    const joinBtn = renderer.root.findByProps({ testID: 'join-room-btn' });

    await act(async () => {
      codeInput.props.onChangeText('FULL99');
    });
    await act(async () => {
      joinBtn.props.onPress();
    });

    const errToast = renderer.root.findByProps({
      testID: 'arena-toast',
    });
    expect(errToast).toBeTruthy();

    const createBtn = renderer.root.findByProps({ testID: 'create-room-btn' });
    await act(async () => {
      createBtn.props.onPress();
    });
    await act(async () => {
      renderer.root.findByProps({ testID: 'token-color-option-green' }).props.onPress();
    });
    await act(async () => {
      renderer.root.findByProps({ testID: 'confirm-color-btn' }).props.onPress();
    });

    const roomCode = renderer.root.findByProps({ testID: 'room-code-display' });
    expect(roomCode.props.children).toBe('ABCD23');

    await act(async () => {
      renderer.unmount();
    });
  });

  test('renders bottom-left arcade back button and navigates back on press', async () => {
    const onBack = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineLobbyScreen
          initialMode="quickMatch"
          currentUserId="u1"
          onBack={onBack}
        />,
      );
    });

    const backBtn = renderer.root.findByProps({
      accessibilityLabel: 'Go back',
    });
    expect(backBtn.props.testID).toBe('lobby-back-btn');
    expect(backBtn.props.style.position).toBe('absolute');
    expect(backBtn.props.style.left).toBeGreaterThan(0);
    expect(backBtn.props.style.bottom).toBeGreaterThan(0);

    await act(async () => {
      backBtn.props.onPress();
    });
    expect(onBack).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer.unmount();
    });
  });

  test('does not update ToastProvider during render on invite updates or unavailable opponent removal', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    (mockClient.fetchOnlinePlayers as jest.Mock).mockResolvedValueOnce({
      ok: true,
      players: [
        {
          userId: 'u2',
          username: 'bob',
          displayName: 'Bob',
          playerId: 'LA-2',
          avatar: 'default',
          online: true,
          availability: 'available',
          wins: 5,
          level: 2,
        },
      ],
    });
    (mockClient.sendQuickMatchInvite as jest.Mock).mockResolvedValue({
      ok: true,
      invite: {
        inviteId: 'inv_toast_1',
        hostId: 'u1',
        hostName: 'Alice',
        players: 2,
        tier: 'free',
        rulesetId: 'classic@1',
        state: 'pending',
        opponents: [{ userId: 'u2', displayName: 'Bob', status: 'pending' }],
        createdAt: Date.now(),
        expiresAt: Date.now() + 30000,
      },
    });

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ToastProvider>
          <OnlineLobbyScreen
            initialMode="quickMatch"
            currentUserId="u1"
            onBack={jest.fn()}
          />
        </ToastProvider>,
      );
    });

    // Open online players, select u2, send invite
    await act(async () => {
      renderer.root.findByProps({ testID: 'find-match-btn' }).props.onPress();
    });
    await act(async () => {
      renderer.root.findByProps({ testID: 'select-player-u2' }).props.onPress();
    });
    await act(async () => {
      renderer.root.findByProps({ testID: 'confirm-opponents-btn' }).props.onPress();
    });

    // Simulate invite declined/ended via socket listener
    await act(async () => {
      mockClient.__listeners.inviteUpdListeners.forEach(fn =>
        fn({
          inviteId: 'inv_toast_1',
          hostId: 'u1',
          hostName: 'Alice',
          players: 2,
          tier: 'free',
          rulesetId: 'classic@1',
          state: 'declined',
          reason: 'Bob declined the invitation.',
          opponents: [{ userId: 'u2', displayName: 'Bob', status: 'declined' }],
          createdAt: Date.now(),
          expiresAt: Date.now() + 30000,
        }),
      );
    });

    expect(renderer.root.findByProps({ testID: 'arena-toast' })).toBeTruthy();

    // Simulate refreshing online players where u2 is now unavailable
    (mockClient.fetchOnlinePlayers as jest.Mock).mockResolvedValueOnce({
      ok: true,
      players: [],
    });
    await act(async () => {
      renderer.root.findByProps({ testID: 'refresh-online-players-btn' }).props.onPress();
    });

    expect(renderer.root.findByProps({ testID: 'arena-toast' })).toBeTruthy();

    const setStateInRenderErrors = errorSpy.mock.calls.filter(args =>
      args.some(
        arg =>
          typeof arg === 'string' &&
          arg.includes('Cannot update a component'),
      ),
    );
    expect(setStateInRenderErrors).toHaveLength(0);
    errorSpy.mockRestore();

    await act(async () => {
      renderer.unmount();
    });
  });
});
