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
jest.mock('../src/components/Dice', () => ({
  __esModule: true,
  default: 'Dice3D',
  Dice3D: 'Dice3D',
  DICE_BORDER: 3,
  DICE_SVG: 44,
  DICE_TILE: 50,
}));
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

  return {
    realtimeClient: {
      getState: jest.fn(() => 'connected'),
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
      __listeners: {
        diceListeners,
        moveListeners,
        turnListeners,
        stateListeners,
        finishListeners,
        statusListeners,
        connListeners,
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
});
