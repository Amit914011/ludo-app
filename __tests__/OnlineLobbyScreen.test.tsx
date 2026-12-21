/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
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

  return {
    realtimeClient: {
      joinQueue: jest.fn(),
      cancelQueue: jest.fn(),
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
      __listeners: { queueListeners, roomListeners, kickedListeners },
    },
  };
});

type MockedClient = typeof realtimeClient & {
  __listeners: {
    queueListeners: Set<(evt: unknown) => void>;
    roomListeners: Set<(evt: unknown) => void>;
    kickedListeners: Set<(evt: unknown) => void>;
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

  test('Quick Match: searching, duplicate-tap guard, cancel, and listener cleanup on unmount', async () => {
    let resolveJoin!: (val: unknown) => void;
    (mockClient.joinQueue as jest.Mock).mockImplementation(
      () =>
        new Promise(resolve => {
          resolveJoin = resolve;
        }),
    );
    (mockClient.cancelQueue as jest.Mock).mockResolvedValue({
      ok: true,
      status: 'cancelled',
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

    const findBtn = renderer.root.findByProps({ testID: 'find-match-btn' });

    // Rapid double tap -> only one joinQueue call
    await act(async () => {
      findBtn.props.onPress();
      findBtn.props.onPress();
    });
    expect(mockClient.joinQueue).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveJoin({
        ok: true,
        status: 'searching',
        playersFound: 1,
        playersNeeded: 2,
      });
    });

    const cancelBtn = renderer.root.findByProps({ testID: 'cancel-queue-btn' });
    await act(async () => {
      cancelBtn.props.onPress();
    });
    expect(mockClient.cancelQueue).toHaveBeenCalledTimes(1);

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
        <OnlineLobbyScreen
          initialMode="privateRoom"
          currentUserId="u1"
          onBack={jest.fn()}
        />,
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

    const errBanner = renderer.root.findByProps({
      testID: 'lobby-error-banner',
    });
    expect(errBanner).toBeTruthy();

    const createBtn = renderer.root.findByProps({ testID: 'create-room-btn' });
    await act(async () => {
      createBtn.props.onPress();
    });

    const roomCode = renderer.root.findByProps({ testID: 'room-code-display' });
    expect(roomCode.props.children).toBe('ABCD23');

    await act(async () => {
      renderer.unmount();
    });
  });
});
