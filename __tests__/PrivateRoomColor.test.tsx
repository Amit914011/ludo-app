import React from 'react';
import { Dimensions } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import OnlineGameScreen from '../src/screens/OnlineGameScreen';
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

jest.mock('../src/services/walletApi', () => ({
  fetchTiersConfig: jest.fn().mockResolvedValue({ liveCoinTiersEnabled: false, tiers: [] }),
  fetchModesConfig: jest.fn().mockResolvedValue({
    modes: [{ id: 'classic@1', name: 'Classic', description: 'Classic', enabled: true, tokensPerPlayer: 4, timeLimitSeconds: null, xpMultiplier: 1, rewardMultiplier: 1 }],
  }),
}));

jest.mock('../src/services/realtimeClient', () => ({
  realtimeClient: {
    getState: jest.fn(() => 'connected'),
    onConnectionStateChange: jest.fn(() => () => {}),
    onQueueStatus: jest.fn(() => () => {}),
    onRoomUpdate: jest.fn(() => () => {}),
    onRoomKicked: jest.fn(() => () => {}),
    onMatchStart: jest.fn(() => () => {}),
    onMatchActive: jest.fn(() => () => {}),
    onMatchDiceRolled: jest.fn(() => () => {}),
    onMatchTokenMoved: jest.fn(() => () => {}),
    onMatchTurnChanged: jest.fn(() => () => {}),
    onMatchState: jest.fn(() => () => {}),
    onMatchFinished: jest.fn(() => () => {}),
    onMatchPlayerStatus: jest.fn(() => () => {}),
    onChatQuick: jest.fn(() => () => {}),
    onChatEmoji: jest.fn(() => () => {}),
    onPresencePlayersChanged: jest.fn(() => () => {}),
    onQuickMatchInviteReceived: jest.fn(() => () => {}),
    onQuickMatchInviteUpdated: jest.fn(() => () => {}),
    createRoom: jest.fn(),
    joinRoom: jest.fn(),
    cancelQueue: jest.fn(),
    leaveRoom: jest.fn(),
  },
}));

describe('Private Room Token Color Selection & Board Mapping (Mobile)', () => {
  jest.setTimeout(15000);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens color popup on player count select, blocks create without confirm, sends preferredColor, guards double taps, and works in landscape', async () => {
    (realtimeClient.createRoom as jest.Mock).mockResolvedValue({
      ok: true,
      room: {
        code: 'CLR123',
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
          { userId: 'u1', username: 'alice', displayName: 'Alice', playerId: 'LA-1', seat: 0, color: 'blue', ready: true, connected: true },
        ],
      },
    });

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <OnlineLobbyScreen initialMode="privateRoom" currentUserId="u1" onBack={jest.fn()} />,
      );
    });

    // Tapping Create room without confirming color opens popup instead of creating
    await act(async () => {
      tree.root.findByProps({ testID: 'create-room-btn' }).props.onPress();
    });
    expect(realtimeClient.createRoom).not.toHaveBeenCalled();
    expect(tree.root.findByProps({ testID: 'confirm-color-btn' }).props.disabled).toBe(true);

    // Select Blue in landscape too
    act(() => {
      Dimensions.set({ window: { width: 800, height: 360, scale: 2, fontScale: 1 }, screen: { width: 800, height: 360, scale: 2, fontScale: 1 } });
      tree.root.findByProps({ testID: 'token-color-option-blue' }).props.onPress();
    });
    expect(tree.root.findByProps({ testID: 'selected-color-label' }).props.children).toBe('Selected Color: Blue');
    expect(tree.root.findByProps({ testID: 'confirm-color-btn' }).props.disabled).toBe(false);

    // Rapid confirm taps -> only 1 createRoom call with preferredColor: 'blue'
    await act(async () => {
      const btn = tree.root.findByProps({ testID: 'confirm-color-btn' });
      btn.props.onPress();
      btn.props.onPress();
    });
    expect(realtimeClient.createRoom).toHaveBeenCalledTimes(1);
    expect(realtimeClient.createRoom).toHaveBeenCalledWith(
      expect.objectContaining({ preferredColor: 'blue' }),
    );
    expect(tree.root.findByProps({ testID: 'room-code-display' }).props.children).toBe('CLR123');

    await act(async () => {
      tree.unmount();
    });
  });

  it('OnlineGameScreen renders board tokens in the creator selected color (blue & green)', async () => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <OnlineGameScreen
          currentUserId="u1"
          onExit={jest.fn()}
          initialMatch={{
            matchId: 'm_color_1',
            seat: 0,
            color: 'blue',
            rulesetId: 'classic@1',
            seq: 1,
            turnId: 't1',
            turnDeadline: Date.now() + 30000,
            players: [
              { userId: 'u1', displayName: 'Alice', playerId: 'LA-1', seat: 0, color: 'blue', connected: true },
              { userId: 'u2', displayName: 'Bob', playerId: 'LA-2', seat: 1, color: 'green', connected: true },
            ],
            state: {
              activeColors: ['blue', 'green'],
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
          }}
        />,
      );
    });

    const blueTokens = tree.root.findAllByProps({ color: 'blue' });
    const greenTokens = tree.root.findAllByProps({ color: 'green' });
    expect(blueTokens.length).toBeGreaterThan(0);
    expect(greenTokens.length).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
  });
});
