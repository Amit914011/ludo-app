/**
 * @format
 */

import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import OnlineGameScreen from '../src/screens/OnlineGameScreen';
import {
  realtimeClient,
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
  DICE_LAND_MS: 750,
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
      onChatMessage: jest.fn(() => () => {}),
      onVoiceOffer: jest.fn(() => () => {}),
      onVoiceAnswer: jest.fn(() => () => {}),
      onVoiceIce: jest.fn(() => () => {}),
      onVoiceState: jest.fn(() => () => {}),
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
    turnListeners: Set<(evt: unknown) => void>;
  };
};

const client = realtimeClient as MockedClient;

function makeMatch(
  activeColors: ('red' | 'green' | 'yellow' | 'blue')[],
  myColor: 'red' | 'green' | 'yellow' | 'blue' = 'red',
  turnIdx = 0,
): MatchStartEvent {
  return {
    matchId: `match_${activeColors.length}p`,
    seat: 0,
    rulesetId: 'classic',
    seq: 1,
    turnId: 'turn_1',
    turnDeadline: Date.now() + 30000,
    color: myColor,
    players: activeColors.map((c, idx) => ({
      userId: `u_${c}`,
      playerId: `p_${c}`,
      displayName: `Player ${c}`,
      avatar: 'default',
      profileImageUrl: c === 'red' ? '/uploads/avatars/u_red.png' : c === 'yellow' ? '/uploads/avatars/u_yellow.png' : null,
      color: c,
      seat: idx,
      connected: true,
      left: false,
      coins: 1000 + idx * 100,
      level: idx + 1,
    })),
    state: {
      activeColors,
      turnIdx,
      dice: 1,
      phase: 'roll',
      tokens: {
        red: [0, 0, 0, 0],
        green: [0, 0, 0, 0],
        yellow: [0, 0, 0, 0],
        blue: [0, 0, 0, 0],
      },
      winners: [],
      validMoves: [],
      sixes: 0,
    },
  };
}

function getDiceInCard(
  root: ReactTestRenderer.ReactTestInstance,
  color: string,
  isSelf: boolean,
) {
  const card = root.findByProps({ testID: `online-player-card-${color}` });
  const btn = card.findByProps({
    testID: isSelf ? 'online-roll-btn' : `online-dice-${color}`,
  });
  const dice = btn.findByType('Dice3D' as unknown as React.ComponentType<any>);
  return { btn, dice };
}

describe('OnlinePlayBoard per-player dice & mapping', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    client.__listeners.diceListeners.clear();
    client.__listeners.turnListeners.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('maps 2P, 3P, and 4P active player cards and renders each active player dice', async () => {
    for (const activeColors of [
      ['red', 'yellow'] as ('red' | 'yellow')[],
      ['red', 'green', 'yellow'] as ('red' | 'green' | 'yellow')[],
      ['red', 'green', 'yellow', 'blue'] as (
        | 'red'
        | 'green'
        | 'yellow'
        | 'blue'
      )[],
    ]) {
      let renderer!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => {
        renderer = ReactTestRenderer.create(
          <OnlineGameScreen
            initialMatch={makeMatch(activeColors, 'red', 0)}
            currentUserId="u_red"
            onExit={jest.fn()}
          />,
        );
      });

      const root = renderer.root;
      // Red is always placed on the bottom-left (myColor), so its active turn arrow points left ('◀') toward its card
      const redArrow = root.findByProps({ testID: 'online-turn-arrow-red' });
      expect(redArrow.findByType('Text' as unknown as React.ComponentType<any>).props.children).toBe('◀');
      for (const c of ['red', 'green', 'yellow', 'blue'] as const) {
        const cards = root.findAllByProps({
          testID: `online-player-card-${c}`,
        });
        if (activeColors.includes(c)) {
          expect(cards.length).toBeGreaterThanOrEqual(1);
          const { dice } = getDiceInCard(root, c, c === 'red');
          expect(dice.props.value).toBe(1);
          expect(dice.props.rolling).toBe(false);
        } else {
          expect(cards).toHaveLength(0);
        }
      }

      await act(async () => {
        renderer.unmount();
      });
    }
  });

  it('isolates dice rolling and final value to the rolling player card across turns and preserves no-move roll animations', async () => {
    const initial = makeMatch(['red', 'green', 'yellow', 'blue'], 'red', 1); // green's turn
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineGameScreen
          initialMatch={initial}
          currentUserId="u_red"
          onExit={jest.fn()}
        />,
      );
    });

    const root = renderer.root;

    // Emit match:diceRolled for green (value 5, no legal moves -> turn advances to yellow in state)
    const nextStateAfterNoMove = {
      ...initial.state,
      turnIdx: 2, // yellow
      dice: 5,
      phase: 'roll' as const,
      validMoves: [],
    };

    await act(async () => {
      client.__listeners.diceListeners.forEach(fn =>
        fn({
          matchId: initial.matchId,
          seq: 2,
          turnId: 'turn_2',
          userId: 'u_green',
          color: 'green',
          value: 5,
          validMoves: [],
          state: nextStateAfterNoMove,
        }),
      );
      // Backend emits turnChanged at the same seq=2 on no-move rolls
      client.__listeners.turnListeners.forEach(fn =>
        fn({
          matchId: initial.matchId,
          seq: 2,
          turnId: 'turn_2',
          userId: 'u_yellow',
          color: 'yellow',
        }),
      );
    });

    // Green must still be rolling (not cancelled by same-seq turnChanged!), others not rolling
    expect(getDiceInCard(root, 'green', false).dice.props.rolling).toBe(true);
    expect(getDiceInCard(root, 'red', true).dice.props.rolling).toBe(false);
    expect(getDiceInCard(root, 'yellow', false).dice.props.rolling).toBe(false);
    expect(getDiceInCard(root, 'blue', false).dice.props.rolling).toBe(false);

    // Advance past ROLL_MS (380ms): green lands on 5, others stay at 1
    await act(async () => {
      jest.advanceTimersByTime(420);
    });

    expect(getDiceInCard(root, 'green', false).dice.props.rolling).toBe(false);
    expect(getDiceInCard(root, 'green', false).dice.props.value).toBe(5);
    expect(getDiceInCard(root, 'red', true).dice.props.value).toBe(1);
    expect(getDiceInCard(root, 'yellow', false).dice.props.value).toBe(1);
    expect(getDiceInCard(root, 'blue', false).dice.props.value).toBe(1);

    // Complete Dice3D landing callback on green; green holds settled 5 for ~1s presentation before passing turn to yellow
    await act(async () => {
      getDiceInCard(root, 'green', false).dice.props.onRollComplete?.(5);
    });

    expect(getDiceInCard(root, 'green', false).dice.props.value).toBe(5);
    // During the 1s presentation window, yellow is not yet active
    expect(root.findAllByProps({ testID: 'online-turn-arrow-yellow' })).toHaveLength(0);

    await act(async () => {
      jest.advanceTimersByTime(1050);
    });

    expect(getDiceInCard(root, 'green', false).dice.props.value).toBe(5);
    // Yellow is on the right side (top-right), so its turn arrow must point right ('▶') toward its card
    const yellowArrow = root.findByProps({ testID: 'online-turn-arrow-yellow' });
    expect(yellowArrow.findByType('Text' as unknown as React.ComponentType<any>).props.children).toBe('▶');

    // Duplicate/stale seq=2 or wrong matchId must be ignored
    await act(async () => {
      client.__listeners.diceListeners.forEach(fn =>
        fn({
          matchId: initial.matchId,
          seq: 2,
          turnId: 'turn_2',
          userId: 'u_yellow',
          color: 'yellow',
          value: 6,
          validMoves: [],
          state: nextStateAfterNoMove,
        }),
      );
      client.__listeners.diceListeners.forEach(fn =>
        fn({
          matchId: 'other_match',
          seq: 99,
          turnId: 'turn_99',
          userId: 'u_yellow',
          color: 'yellow',
          value: 6,
          validMoves: [],
          state: nextStateAfterNoMove,
        }),
      );
    });

    expect(getDiceInCard(root, 'yellow', false).dice.props.value).toBe(1);
    expect(getDiceInCard(root, 'yellow', false).dice.props.rolling).toBe(false);

    await act(async () => {
      renderer.unmount();
    });
  });

  it('displays each player seat real profileImageUrl, coins, and level mapped by userId/color with fallback on error', async () => {
    const initial = makeMatch(['red', 'green', 'yellow', 'blue'], 'red', 0);
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <OnlineGameScreen
          initialMatch={initial}
          currentUserId="u_red"
          onExit={jest.fn()}
        />,
      );
    });

    const root = renderer.root;

    // Red (seat 0): photo /uploads/avatars/u_red.png, coins 1,000, Lvl 1
    const redImg = root
      .findAllByProps({ testID: 'online-player-photo-red' })
      .find(n => Boolean(n.props?.source?.uri));
    expect(redImg?.props.source.uri).toContain('/uploads/avatars/u_red.png');
    expect(
      root
        .findByProps({ testID: 'online-player-coins-red' })
        .findByType('Text' as unknown as React.ComponentType<any>).props.children,
    ).toBe('1,000');

    // Yellow (seat 2): photo /uploads/avatars/u_yellow.png, coins 1,200, Lvl 3
    const yellowImg = root
      .findAllByProps({ testID: 'online-player-photo-yellow' })
      .find(n => Boolean(n.props?.source?.uri));
    expect(yellowImg?.props.source.uri).toContain('/uploads/avatars/u_yellow.png');
    expect(
      root
        .findByProps({ testID: 'online-player-coins-yellow' })
        .findByType('Text' as unknown as React.ComponentType<any>).props.children,
    ).toBe('1,200');

    // Green (seat 1): profileImageUrl is null -> falls back to SVG (no Image node), coins 1,100
    expect(
      root
        .findAllByProps({ testID: 'online-player-photo-green' })
        .filter(n => Boolean(n.props?.source?.uri)),
    ).toHaveLength(0);
    expect(
      root
        .findByProps({ testID: 'online-player-coins-green' })
        .findByType('Text' as unknown as React.ComponentType<any>).props.children,
    ).toBe('1,100');

    // Broken image URL on Yellow falls back cleanly to SVG
    await act(async () => {
      yellowImg!.props.onError();
    });
    expect(
      root
        .findAllByProps({ testID: 'online-player-photo-yellow' })
        .filter(n => Boolean(n.props?.source?.uri)),
    ).toHaveLength(0);

    await act(async () => {
      renderer.unmount();
    });
  });

  it('counter-rotates the center crown to stay upright for every seat orientation', async () => {
    const cases: { color: 'red' | 'yellow' | 'green' | 'blue'; expectedDeg: number }[] = [
      { color: 'red', expectedDeg: 0 },
      { color: 'blue', expectedDeg: -90 },
      { color: 'yellow', expectedDeg: -180 },
      { color: 'green', expectedDeg: -270 },
    ];
    for (const { color, expectedDeg } of cases) {
      let renderer!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => {
        renderer = ReactTestRenderer.create(
          <OnlineGameScreen
            initialMatch={makeMatch(['red', 'green', 'yellow', 'blue'], color, 0)}
            currentUserId={`u_${color}`}
            onExit={jest.fn()}
          />,
        );
      });
      const board = renderer.root.findByType(
        'LudoBoard' as unknown as React.ComponentType<any>,
      );
      expect(board.props.centerEmblemRotateDeg).toBe(expectedDeg);
      await act(async () => {
        renderer.unmount();
      });
    }
  });
});
