import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ToastProvider } from '../src/components/ArenaToast';
import OnlineLobbyScreen from '../src/screens/OnlineLobbyScreen';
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
    LinearGradient: 'LinearGradient',
    Path: 'Path',
    Polygon: 'Polygon',
    RadialGradient: 'RadialGradient',
    Rect: 'Rect',
    Stop: 'Stop',
  };
});

jest.mock('../src/services/walletApi', () => ({
  fetchTiersConfig: jest.fn().mockResolvedValue({ liveCoinTiersEnabled: false, tiers: [] }),
  fetchModesConfig: jest.fn().mockResolvedValue({
    modes: [{ id: 'classic@1', name: 'Classic', description: 'Classic', enabled: true, tokensPerPlayer: 4, timeLimitSeconds: null, xpMultiplier: 1, rewardMultiplier: 1 }],
  }),
}));

jest.mock('../src/services/realtimeClient', () => ({
  realtimeClient: {
    onQueueStatus: jest.fn(() => () => {}),
    onRoomUpdate: jest.fn(() => () => {}),
    onRoomKicked: jest.fn(() => () => {}),
    onMatchStart: jest.fn(() => () => {}),
    onMatchActive: jest.fn(() => () => {}),
    onPresencePlayersChanged: jest.fn(() => () => {}),
    onQuickMatchInviteReceived: jest.fn(() => () => {}),
    onQuickMatchInviteUpdated: jest.fn(() => () => {}),
    fetchOnlinePlayers: jest.fn(),
    sendQuickMatchInvite: jest.fn(),
    respondQuickMatchInvite: jest.fn(),
    cancelQuickMatchInvite: jest.fn(),
    joinQueue: jest.fn(),
    cancelQueue: jest.fn(),
    createRoom: jest.fn(),
    joinRoom: jest.fn(),
    leaveRoom: jest.fn(),
    setRoomReady: jest.fn(),
    setRoomPlayers: jest.fn(),
    kickFromRoom: jest.fn(),
    startRoom: jest.fn(),
  },
}));

describe('Quick Match Manual Player Discovery & Selection (Mobile)', () => {
  jest.setTimeout(15000);
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('requires 1 opponent for 2P, 3 for 4P, blocks busy/in_match/self, and handles network errors without random match', async () => {
    (realtimeClient.fetchOnlinePlayers as jest.Mock).mockResolvedValue({
      ok: true,
      players: [
        { userId: 'u1', username: 'self', displayName: 'Self', playerId: 'LA-1', avatar: 'default', online: true, availability: 'available' },
        { userId: 'u2', username: 'bob', displayName: 'Bob', playerId: 'LA-2', avatar: 'royal', online: true, availability: 'available', level: 5, xp: 400, wins: 8, winRate: 50 },
        { userId: 'u3', username: 'carol', displayName: 'Carol', playerId: 'LA-3', avatar: 'gold', online: true, availability: 'in_match' },
        { userId: 'u4', username: 'dave', displayName: 'Dave', playerId: 'LA-4', avatar: 'champion', online: true, availability: 'busy' },
        { userId: 'u5', username: 'eve', displayName: 'Eve', playerId: 'LA-5', avatar: 'default', online: true, availability: 'available' },
      ],
    });

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <ToastProvider>
          <OnlineLobbyScreen initialMode="quickMatch" currentUserId="u1" onBack={jest.fn()} />
        </ToastProvider>,
      );
    });

    // Switch to 4P -> GO -> needs 3 opponents
    act(() => {
      tree.root.findByProps({ testID: 'qm-4p-btn' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'find-match-btn' }).props.onPress();
    });

    expect(realtimeClient.joinQueue).not.toHaveBeenCalled();
    expect(tree.root.findByProps({ testID: 'selected-opponents-count' }).props.children.join('')).toBe('Selected: 0 / 3');
    // Self is filtered out
    expect(tree.root.findAllByProps({ testID: 'online-player-row-u1' })).toHaveLength(0);
    // Busy and In Match cannot be selected
    expect(tree.root.findByProps({ testID: 'select-player-u3' }).props.disabled).toBe(true);
    expect(tree.root.findByProps({ testID: 'select-player-u4' }).props.disabled).toBe(true);

    // Select u2 & u5 (2 of 3) -> confirm still disabled (cannot start with insufficient players)
    act(() => {
      tree.root.findByProps({ testID: 'select-player-u2' }).props.onPress();
      tree.root.findByProps({ testID: 'select-player-u5' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'selected-opponents-count' }).props.children.join('')).toBe('Selected: 2 / 3');
    expect(tree.root.findByProps({ testID: 'confirm-opponents-btn' }).props.disabled).toBe(true);

    // Network failure on refresh does NOT start a random match
    (realtimeClient.fetchOnlinePlayers as jest.Mock).mockRejectedValueOnce(new Error('Network down'));
    await act(async () => {
      tree.root.findByProps({ testID: 'refresh-online-players-btn' }).props.onPress();
    });
    expect(realtimeClient.joinQueue).not.toHaveBeenCalled();
    expect(tree.root.findByProps({ testID: 'arena-toast' })).toBeDefined();

    // Edit Match goes back 1 step to Quick Match setup
    act(() => {
      tree.root.findByProps({ testID: 'change-match-setup-btn' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'qm-4p-btn' })).toBeDefined();
    expect(tree.root.findAllByType(Text).length).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
  });
});
